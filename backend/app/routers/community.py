"""
Community WebSocket Router

Real-time chat functionality for the gaming community.
Stores last 100 messages and broadcasts to all connected users.
Supports image and GIF uploads.
"""

import json
import uuid
import os
import aiofiles
from typing import Annotated, Dict, List, Optional
from datetime import datetime, timezone
from dataclasses import dataclass, asdict
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, UploadFile, File, HTTPException
import logging

from app.user_auth import WS_SESSION_REQUIRED, get_current_user_id, get_socket_user_id

logger = logging.getLogger(__name__)

# WebSocket router for chat
ws_router = APIRouter(prefix="/ws/community", tags=["community-ws"])

# REST router for uploads
rest_router = APIRouter(prefix="/api/community", tags=["community"])

# Configuration
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static", "uploads", "community")
MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5MB
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}

# Ensure upload directory exists
os.makedirs(UPLOAD_DIR, exist_ok=True)


# =============================================================================
# Data Models
# =============================================================================

@dataclass
class ChatMessage:
    """Represents a chat message"""
    id: str
    user_id: str
    username: str
    text: str
    timestamp: int
    image_url: Optional[str] = None
    gif_url: Optional[str] = None
    level: Optional[int] = None
    is_edited: bool = False
    edited_at: Optional[int] = None
    reply_to_id: Optional[str] = None
    reply_to_username: Optional[str] = None
    reply_to_text: Optional[str] = None

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class ConnectedUser:
    """Represents a connected user.

    A user may hold several sockets at once (two tabs, phone + PC, or a
    reconnect that overlaps with the old socket closing). They stay online
    until the last socket is gone.
    """
    user_id: str
    username: str
    websockets: List[WebSocket]
    connected_at: datetime


# =============================================================================
# Community Chat Manager (Singleton)
# =============================================================================

class CommunityChatManager:
    """
    Manages community chat functionality.
    - Stores last 100 messages
    - Broadcasts messages to all connected users
    - Tracks online users
    """
    
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialized = False
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return

        self.connections: Dict[str, ConnectedUser] = {}
        self.messages: List[ChatMessage] = []
        self.max_messages = 100
        self.message_counter = 0
        self._initialized = True

        self._load_messages_from_db()
        logger.info("[CommunityChat] Manager initialized (loaded %d messages from DB)", len(self.messages))
    
    async def connect(self, websocket: WebSocket, user_id: str, username: str):
        """Register a socket for a user (websocket already accepted).

        Extra sockets for the same user are kept side by side. Closing an
        older one used to trigger its cleanup, which then removed the newer
        socket and dropped the user from the online list.
        """
        user = self.connections.get(user_id)
        is_new_user = user is None
        if is_new_user:
            user = ConnectedUser(
                user_id=user_id,
                username=username,
                websockets=[],
                connected_at=datetime.now(timezone.utc)
            )
            self.connections[user_id] = user
        else:
            user.username = username
        user.websockets.append(websocket)

        logger.info(
            f"[CommunityChat] User {username} ({user_id}) connected "
            f"({len(user.websockets)} socket(s)). Online: {len(self.connections)}"
        )

        await self._send_history(websocket)
        await self._send_stats(websocket)

        if is_new_user:
            await self._broadcast_user_event(user_id, username, "join")

    async def disconnect(self, user_id: str, websocket: WebSocket):
        """Remove one socket; the user goes offline when their last socket is gone."""
        user = self.connections.get(user_id)
        if user is None or websocket not in user.websockets:
            return

        user.websockets.remove(websocket)
        if user.websockets:
            return

        del self.connections[user_id]
        logger.info(f"[CommunityChat] User {user.username} ({user_id}) disconnected. Online: {len(self.connections)}")
        await self._broadcast_user_event(user_id, user.username, "leave")

    async def handle_message(self, user_id: str, websocket: WebSocket, data: dict):
        """Handle incoming message from a user; replies go to the sending socket."""
        message_type = data.get("type", "")

        if message_type == "message":
            await self._handle_chat_message(user_id, websocket, data)
        elif message_type == "edit_message":
            await self._handle_edit_message(user_id, websocket, data)
        elif message_type == "history":
            await self._handle_history_request(websocket, data)
        elif message_type == "request_stats":
            await self._send_stats(websocket)
        elif message_type == "ping":
            await self._send_json(websocket, {"type": "pong"})

    async def _handle_edit_message(self, user_id: str, websocket: WebSocket, data: dict):
        """Handle message edit request — only the original author may edit."""
        message_id = data.get("message_id", "").strip()
        new_text = data.get("text", "").strip()

        if not message_id:
            await self._send_error(websocket, "Missing message_id")
            return

        if not new_text:
            await self._send_error(websocket, "Edited message cannot be empty")
            return

        if len(new_text) > 500:
            await self._send_error(websocket, "Message too long (max 500 characters)")
            return

        # Locate message and verify ownership
        target = next((m for m in self.messages if m.id == message_id), None)
        if not target:
            await self._send_error(websocket, "Message not found")
            return

        if target.user_id != user_id:
            await self._send_error(websocket, "Cannot edit another user's message")
            return

        # Update in-memory record
        edited_at_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
        target.text = new_text
        target.is_edited = True
        target.edited_at = edited_at_ms

        # Persist asynchronously (fire-and-forget; errors are logged internally)
        self._persist_message_edit(message_id, new_text, edited_at_ms)

        # Broadcast the update to every connected client
        await self._broadcast({
            "type": "message_edited",
            "message_id": message_id,
            "text": new_text,
            "is_edited": True,
            "edited_at": edited_at_ms,
        })

        logger.debug("[CommunityChat] Message %s edited by %s", message_id, user_id)
    
    def _validate_chat_message(self, text: str, image_url, gif_url) -> Optional[str]:
        """Validate chat message content. Returns error string or None if valid."""
        if not text and not bool(image_url or gif_url):
            return "Message cannot be empty"
        if text and len(text) > 500:
            return "Message too long (max 500 characters)"
        if image_url and not self._is_valid_media_url(image_url):
            return "Invalid image URL"
        if gif_url and not self._is_valid_media_url(gif_url):
            return "Invalid GIF URL"
        return None

    def _resolve_reply_info(self, reply_to_id: Optional[str]):
        """Resolve reply-to preview from in-memory messages."""
        if not reply_to_id:
            return None, None, None
        ref = next((m for m in self.messages if m.id == reply_to_id), None)
        if ref:
            return reply_to_id, ref.username, (ref.text or "")[:100]
        return None, None, None

    async def _handle_chat_message(self, user_id: str, websocket: WebSocket, data: dict):
        """Process and broadcast a chat message"""
        if user_id not in self.connections:
            return

        user = self.connections[user_id]
        text = data.get("text", "").strip()
        image_url = data.get("image_url")
        gif_url = data.get("gif_url")

        error = self._validate_chat_message(text, image_url, gif_url)
        if error:
            await self._send_error(websocket, error)
            return

        self.message_counter += 1
        reply_to_id, reply_to_username, reply_to_text = self._resolve_reply_info(
            data.get("reply_to_id") or None
        )

        message = ChatMessage(
            id=f"msg_{self.message_counter}_{int(datetime.now(timezone.utc).timestamp())}",
            user_id=user_id,
            username=user.username,
            text=text,
            timestamp=int(datetime.now(timezone.utc).timestamp() * 1000),
            image_url=image_url,
            gif_url=gif_url,
            level=data.get("level"),
            reply_to_id=reply_to_id,
            reply_to_username=reply_to_username,
            reply_to_text=reply_to_text,
        )

        self.messages.append(message)
        if len(self.messages) > self.max_messages:
            self.messages = self.messages[-self.max_messages:]

        logger.debug(f"[CommunityChat] Message from {user.username}: {text[:50]}...")

        self._persist_message(message)
        await self._broadcast_message(message)
        self._send_push_to_offline_users(message)

    async def _handle_history_request(self, websocket: WebSocket, data: dict):
        """Handle request for message history"""
        offset = data.get("offset", 0)
        limit = min(data.get("limit", 50), 100)

        # Get messages (newest first)
        messages = list(reversed(self.messages))
        messages = messages[offset:offset + limit]

        await self._send_json(websocket, {
            "type": "history",
            "messages": [m.to_dict() for m in messages]
        })
    
    async def _broadcast_message(self, message: ChatMessage):
        """Broadcast a message to all connected users"""
        payload = {
            "type": "message",
            "message": message.to_dict()
        }
        await self._broadcast(payload)
    
    async def _broadcast_user_event(self, user_id: str, username: str, event_type: str):
        """Broadcast user join/leave event"""
        payload = {
            "type": f"user_{event_type}",
            "user": {
                "user_id": user_id,
                "username": username
            },
            "stats": self._get_stats()
        }
        await self._broadcast(payload)
    
    async def _send_history(self, websocket: WebSocket):
        """Send message history to a specific websocket"""
        # Send last 50 messages (newest first)
        messages = list(reversed(self.messages[-50:]))
        
        await websocket.send_json({
            "type": "history",
            "messages": [m.to_dict() for m in messages]
        })
    
    async def _send_stats(self, websocket: WebSocket):
        """Send current stats to a specific websocket"""
        await websocket.send_json({
            "type": "stats",
            "stats": self._get_stats()
        })
    
    async def _send_error(self, websocket: WebSocket, error: str):
        """Send an error to one socket"""
        await self._send_json(websocket, {
            "type": "error",
            "error": error
        })

    async def _send_json(self, websocket: WebSocket, data: dict):
        """Send data to one socket"""
        try:
            await websocket.send_json(data)
        except Exception as e:
            logger.warning(f"[CommunityChat] Error sending to socket: {e}")

    async def _broadcast(self, data: dict):
        """Broadcast data to every socket of every connected user"""
        # Snapshot first (no awaits inside the comprehension): connect and
        # disconnect can run while we await a send.
        targets = [
            (user.user_id, ws)
            for user in self.connections.values()
            for ws in user.websockets
        ]
        disconnected = []

        for user_id, ws in targets:
            try:
                await ws.send_json(data)
            except Exception as e:
                logger.warning(f"[CommunityChat] Failed to send to {user_id}: {e}")
                disconnected.append((user_id, ws))

        for user_id, ws in disconnected:
            await self.disconnect(user_id, ws)
    
    def _get_stats(self) -> dict:
        """Get current chat statistics"""
        latest_id = self.messages[-1].id if self.messages else None
        return {
            "onlineUsers": len(self.connections),
            "totalMessages": len(self.messages),
            "totalMembers": len(self.connections),  #  Could be enhanced to track unique users
            "latestMessageId": latest_id,
            "onlineUsersList": [
                {"user_id": u.user_id, "username": u.username}
                for u in self.connections.values()
            ]
        }

    # -------------------------------------------------------------------------
    # Persistence helpers
    # -------------------------------------------------------------------------

    def _load_messages_from_db(self) -> None:
        """Populate the in-memory cache from the database on startup."""
        try:
            from app.database import get_db_session
            from app.repositories import CommunityMessageRepository

            with get_db_session() as db:
                repo = CommunityMessageRepository(db)
                rows = repo.get_latest(self.max_messages)
                self.messages = [
                    ChatMessage(
                        id=row.message_id,
                        user_id=row.user_id,
                        username=row.username,
                        text=row.text or "",
                        timestamp=row.timestamp_ms,
                        image_url=row.image_url,
                        gif_url=row.gif_url,
                        level=row.level,
                        is_edited=bool(row.is_edited),
                        edited_at=row.edited_at_ms,
                        reply_to_id=getattr(row, 'reply_to_id', None),
                        reply_to_username=getattr(row, 'reply_to_username', None),
                        reply_to_text=getattr(row, 'reply_to_text', None),
                    )
                    for row in rows
                ]
                if self.messages:
                    # Restore counter so new IDs never collide
                    self.message_counter = max(
                        int(m.id.split("_")[1]) for m in self.messages
                        if m.id.startswith("msg_")
                    )
        except Exception:
            logger.exception("[CommunityChat] Failed to load messages from DB")

    def _persist_message(self, message: ChatMessage) -> None:
        """Persist a chat message to the database and keep the table trimmed."""
        try:
            from app.database import get_db_session
            from app.repositories import CommunityMessageRepository

            with get_db_session() as db:
                repo = CommunityMessageRepository(db)
                repo.save_message(message.to_dict())
        except Exception:
            logger.exception("[CommunityChat] Failed to persist message %s", message.id)

    async def remove_message(self, message_id: str) -> bool:
        """Remove a message from memory and broadcast deletion to all clients."""
        idx = next((i for i, m in enumerate(self.messages) if m.id == message_id), None)
        if idx is None:
            return False
        del self.messages[idx]
        await self._broadcast({
            "type": "message_deleted",
            "message_id": message_id,
        })
        logger.info("[CommunityChat] Message %s removed and broadcast", message_id)
        return True

    def _persist_message_edit(self, message_id: str, new_text: str, edited_at_ms: int) -> None:
        """Persist a message edit to the database."""
        try:
            from app.database import get_db_session
            from app.repositories import CommunityMessageRepository

            with get_db_session() as db:
                repo = CommunityMessageRepository(db)
                repo.update_message_text(message_id, new_text, edited_at_ms)
        except Exception:
            logger.exception("[CommunityChat] Failed to persist edit for %s", message_id)

    def _send_push_to_offline_users(self, message: ChatMessage):

        """Send push notification to users who have subscriptions but are not connected"""
        try:
            from app.database import get_db_session
            from app.models import PushSubscription
            from app.push_notification_service import push_service
            
            # Get list of currently connected user IDs
            connected_user_ids = set(self.connections.keys())
            
            with get_db_session() as db:
                # Get all active push subscriptions for users NOT currently connected
                subscriptions = db.query(PushSubscription).filter(
                    PushSubscription.is_active == 1,
                    ~PushSubscription.user_id.in_(connected_user_ids) if connected_user_ids else True
                ).all()
                
                if not subscriptions:
                    return
                
                # Truncate message text for notification
                text_preview = message.text[:100] + "..." if len(message.text) > 100 else message.text
                if not text_preview and message.image_url:
                    text_preview = "📷 Ha inviato un'immagine"
                elif not text_preview and message.gif_url:
                    text_preview = "🎬 Ha inviato una GIF"
                
                # Build notification
                title = f"💬 {message.username}"
                body = text_preview
                
                # Send to each subscription (async in background to not block chat)
                for sub in subscriptions:
                    try:
                        sub_info = sub.get_subscription_info()
                        result = push_service.send_notification(
                            subscription_info=sub_info,
                            title=title,
                            body=body,
                            url="/#/community",
                            tag=f"chat-{message.user_id}",  # Group by sender
                            ttl=300  # 5 minutes TTL for chat messages
                        )
                        
                        # Mark expired subscriptions
                        if result.get("expired"):
                            sub.is_active = 0
                            sub.updated_at = datetime.now(timezone.utc).isoformat()
                            
                    except Exception as e:
                        logger.warning(f"[CommunityChat] Push failed for {sub.user_id}: {e}")
                
                db.commit()
                
                logger.info(f"[CommunityChat] Sent push notifications to {len(subscriptions)} offline users")
                
        except Exception:
            logger.exception("[CommunityChat] Error sending push notifications")

    def _is_valid_media_url(self, url: str) -> bool:
        """
        Validate media URL for security.
        Allows our own uploads and trusted sources (GIPHY).
        """
        if not url or not isinstance(url, str):
            return False
        
        # Allow our own uploads
        if url.startswith("/static/uploads/") or "/static/uploads/" in url:
            return True
        
        # Allow GIPHY URLs
        trusted_domains = [
            "giphy.com",
            "media.giphy.com",
            "media0.giphy.com",
            "media1.giphy.com",
            "media2.giphy.com",
            "media3.giphy.com",
            "media4.giphy.com",
        ]
        
        try:
            from urllib.parse import urlparse
            parsed = urlparse(url)
            
            # Must be https for external URLs
            if parsed.scheme not in ("http", "https", ""):
                return False
            
            # Check against trusted domains
            domain = parsed.netloc.lower()
            for trusted in trusted_domains:
                if domain == trusted or domain.endswith("." + trusted):
                    return True
            
            return False
        except Exception:
            return False
    
    def get_online_users(self) -> List[dict]:
        """Get list of online users"""
        return [
            {
                "user_id": user.user_id,
                "username": user.username,
                "connected_at": user.connected_at.isoformat()
            }
            for user in self.connections.values()
        ]


# Global instance
chat_manager = CommunityChatManager()


# =============================================================================
# REST Endpoints - Image Upload & GIPHY
# =============================================================================

@rest_router.post(
    "/upload",
    dependencies=[Depends(get_current_user_id)],
    responses={
        401: {"description": "Not logged in"},
        400: {"description": "Invalid file type or file too large"},
        500: {"description": "Failed to save file"},
    },
)
async def upload_media(file: Annotated[UploadFile, File()]):
    """
    Upload an image or GIF for chat.
    Max size: 5MB
    Allowed types: jpg, jpeg, png, gif, webp
    """
    # Validate file extension
    ext = os.path.splitext(file.filename)[1].lower() if file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )
    
    # Read file content
    content = await file.read()
    
    # Validate file size
    if len(content) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=400, 
            detail=f"File too large. Max size: {MAX_IMAGE_SIZE // (1024*1024)}MB"
        )
    
    # Generate unique filename
    unique_id = uuid.uuid4().hex[:12]
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    filename = f"{timestamp}_{unique_id}{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)
    
    # Determine if it's a GIF
    is_gif = ext == ".gif"
    
    # Save file
    try:
        async with aiofiles.open(filepath, "wb") as f:
            await f.write(content)
        
        # Return URL path
        media_url = f"/static/uploads/community/{filename}"
        logger.info(f"[Community] {'GIF' if is_gif else 'Image'} uploaded: {filename}")
        
        return {
            "success": True, 
            "url": media_url, 
            "filename": filename,
            "is_gif": is_gif
        }
    
    except Exception:
        logger.exception("[Community] Upload error")
        raise HTTPException(status_code=500, detail="Failed to save file")


# =============================================================================
# WebSocket Endpoint
# =============================================================================

def _username_of(user_id: str) -> Optional[str]:
    """The name shown in the chat, None when the user does not exist."""
    from app.database import get_db_session
    from app.repositories import UserRepository

    with get_db_session() as db:
        user = UserRepository(db).get_by_id(user_id)
        return (user.username or "Anonymous") if user else None


@ws_router.websocket("")
async def community_websocket(websocket: WebSocket):
    """
    WebSocket endpoint for community chat.
    The user is the owner of the session cookie; without one the socket is closed.
    
    Message Types (Client -> Server):
    - join: { type: "join" }
    - message: { type: "message", text: str, image_url?: str, gif_url?: str }
    - history: { type: "history", offset?: int, limit?: int }
    - ping: { type: "ping" }
    
    Message Types (Server -> Client):
    - message: { type: "message", message: ChatMessage }
    - history: { type: "history", messages: List[ChatMessage] }
    - user_join: { type: "user_join", user: { user_id, username }, stats: Stats }
    - user_leave: { type: "user_leave", user: { user_id, username }, stats: Stats }
    - stats: { type: "stats", stats: Stats }
    - error: { type: "error", error: str }
    - pong: { type: "pong" }
    """
    # Accept connection immediately (like Briscola does)
    await websocket.accept()
    
    user_id = None
    
    try:
        # Wait for join message
        join_data = await websocket.receive_json()
        
        if join_data.get("type") != "join":
            await websocket.close(code=4001, reason="First message must be join")
            return
        
        session_user_id = get_socket_user_id(websocket)
        username = _username_of(session_user_id) if session_user_id else None
        
        if username is None:
            await websocket.close(code=WS_SESSION_REQUIRED, reason="Login required")
            return
        user_id = session_user_id
        
        # Connect user
        await chat_manager.connect(websocket, user_id, username)

        # Handle messages
        while True:
            try:
                data = await websocket.receive_json()
                await chat_manager.handle_message(user_id, websocket, data)
            except WebSocketDisconnect:
                break
            except json.JSONDecodeError:
                logger.warning(f"[CommunityChat] Invalid JSON from {user_id}")
                continue
    
    except WebSocketDisconnect:
        logger.info(f"[CommunityChat] WebSocket disconnected for {user_id}")
    except Exception:
        logger.exception("[CommunityChat] WebSocket error")
    finally:
        if user_id:
            await chat_manager.disconnect(user_id, websocket)


# =============================================================================
# REST Endpoints (Stats - attached to ws_router for backwards compat)
# =============================================================================

@rest_router.get("/stats")
async def get_community_stats():
    """Get current community chat statistics"""
    return chat_manager._get_stats()


@rest_router.get("/online")
async def get_online_users():
    """Get list of online users"""
    return {
        "users": chat_manager.get_online_users(),
        "count": len(chat_manager.connections)
    }


# Combined router export
router = ws_router
