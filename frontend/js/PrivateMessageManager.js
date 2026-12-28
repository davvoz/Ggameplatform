/**
 * PrivateMessageManager
 *
 * Manages private messaging UI: connection list, pending requests,
 * and 1-on-1 chat conversations.
 *
 * Single Responsibility: Handles the "Messages" tab within Community.
 * Open/Closed: Extends community without modifying CommunityManager internals.
 */

import AuthManager from './auth.js';
import { config } from './config.js';
import { getPMWS, setPMWS } from './state.js';
import { confirmDialog } from './shell/confirmDialog.js';
import { formatListTime } from './community/communityFormat.js';
import { fillMessageText } from './community/markdownDom.js';
import { toPlainText } from './community/markdown.js';
import { buildTimeline, continuesGroup, startsNewDay, dayLabel } from './community/chatTimeline.js';
import {
    sortConversations, withNewMessage, withEditedMessage, peerOf, previewLine, badgeCount,
} from './community/conversationList.js';
import { attachComposer, insertAtCursor, isTouchUi } from './community/chatComposer.js';
import { bindEmojiPicker } from './community/emojiPicker.js';
import { buildActionBar, bindMessageActions, copyText } from './community/messageActions.js';
import { SESSION_REQUIRED } from './community/socketCodes.js';
import { showChatNotice } from './community/chatNotice.js';
import { buildDayDivider, buildTimeLabel, isNearBottom, scrollToBottom, followLatePictures, jumpToMessage, clip } from './community/chatDom.js';

// =============================================================================
// PrivateMessageAPI — WebSocket + REST transport layer
// =============================================================================

class PrivateMessageAPI {
    ws = null;
    isConnected = false;
    pingInterval = null;
    closedByUser = false;
    reconnectAttempts = 0;
    reconnectTimer = null;
    _connectPromise = null;

    /**
     * @param {Object} options
     * @param {string} options.userId
     * @param {Function} options.onMessage
     * @param {Function} options.onConnectionRequest
     * @param {Function} options.onError
     */
    constructor(options = {}) {
        this.userId = options.userId || null;
        this.onMessage = options.onMessage || (() => {});
        this.onMessageEdited = options.onMessageEdited || (() => {});
        this.onConnectionRequest = options.onConnectionRequest || (() => {});
        this.onConnectionAccepted = options.onConnectionAccepted || (() => {});
        this.onUnreadSummary = options.onUnreadSummary || (() => {});
        this.onError = options.onError || (() => {});
        this._onWake = () => {
            if (document.visibilityState === 'visible') this._reconnectNow();
        };
    }

    /** @returns {string} REST API base */
    get apiBase() {
        return config.getApiEndpoint('/api/private-messages');
    }

    // ─── WebSocket ───

    async connect() {
        this.closedByUser = false;
        document.addEventListener('visibilitychange', this._onWake);
        globalThis.addEventListener('online', this._onWake);
        globalThis.addEventListener('pageshow', this._onWake);

        if (this.ws?.readyState === WebSocket.OPEN) {
            return;
        }
        if (this.ws?.readyState === WebSocket.CONNECTING && this._connectPromise) {
            return this._connectPromise;
        }
        this._clearReconnectTimer();

        const protocol = globalThis.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = globalThis.ENV?.API_URL
            ? new URL(globalThis.ENV.API_URL).host
            : globalThis.location.host;
        const url = `${protocol}//${host}/ws/private-messages`;

        this._connectPromise = new Promise((resolve, reject) => {
            const ws = new WebSocket(url);
            this.ws = ws;

            // Runs once per socket; covers `error` without `close` and
            // sockets stuck in CONNECTING, which would stall reconnection.
            let closed = false;
            const handleDown = (event) => {
                if (closed) return;
                closed = true;
                clearTimeout(openTimeout);
                if (this.ws !== ws) return;
                this._connectPromise = null;
                this._handleClose(event);
                reject(new Error('PM WebSocket closed'));
            };
            const openTimeout = setTimeout(() => {
                if (ws.readyState !== WebSocket.CONNECTING) return;
                handleDown();
                try { ws.close(); } catch { /* already closing */ }
            }, 10000);

            // Ignore events from a socket that has already been replaced.
            ws.onopen = () => {
                clearTimeout(openTimeout);
                if (this.ws !== ws) return;
                this._connectPromise = null;
                this.isConnected = true;
                this.reconnectAttempts = 0;
                ws.send(JSON.stringify({ type: 'join' })); // the cookie says who we are
                this._startPing();
                resolve();
            };

            ws.onmessage = (event) => {
                if (this.ws === ws) this._handleMessage(event);
            };
            ws.onclose = handleDown;
            ws.onerror = (err) => {
                if (this.ws !== ws) return;
                this.onError(err);
                if (ws.readyState !== WebSocket.OPEN) handleDown();
            };
        });
        return this._connectPromise;
    }

    disconnect() {
        this.closedByUser = true;
        this._clearReconnectTimer();
        this._stopPing();
        this._connectPromise = null;
        document.removeEventListener('visibilitychange', this._onWake);
        globalThis.removeEventListener('online', this._onWake);
        globalThis.removeEventListener('pageshow', this._onWake);
        if (this.ws) {
            const ws = this.ws;
            this.ws = null;
            ws.close();
        }
        this.isConnected = false;
    }

    _reconnectNow() {
        if (this.closedByUser) return;
        // Own state, not readyState: a failed socket can linger in CONNECTING.
        if (this.isConnected || this._connectPromise) return;
        this.reconnectAttempts = 0;
        this.connect().catch(() => {});
    }

    _clearReconnectTimer() {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
    }

    /** @returns {boolean} false when the socket is down and nothing was sent */
    sendMessage(receiverId, text, { replyToId = null } = {}) {
        const payload = {
            type: 'private_message',
            receiver_id: receiverId,
            text: text.trim(),
        };
        if (replyToId) payload.reply_to_id = replyToId;
        return this._send(payload);
    }

    markRead(senderId) {
        this._send({ type: 'mark_read', sender_id: senderId });
    }

    sendEditMessage(messageId, newText) {
        return this._send({
            type: 'edit_message',
            message_id: messageId,
            text: newText.trim(),
        });
    }

    // ─── REST ───

    /** GET that returns `fallback` on failure. */
    async _fetchJson(url, fallback) {
        const res = await fetch(url);
        if (!res.ok) return fallback;
        return res.json();
    }

    /** POST / DELETE that throws on failure. */
    async _mutateJson(url, method, errorLabel) {
        const res = await fetch(url, { method });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.detail || errorLabel);
        }
        return res.json();
    }

    async fetchConnections() {
        return this._fetchJson(`${this.apiBase}/connections`, []);
    }

    async fetchPendingRequests() {
        return this._fetchJson(`${this.apiBase}/connections/pending`, []);
    }

    async fetchConversation(peerId) {
        return this._fetchJson(
            `${this.apiBase}/conversation?peer_id=${encodeURIComponent(peerId)}`, []
        );
    }

    async fetchConnectionStatus(otherId) {
        return this._fetchJson(
            `${this.apiBase}/connections/status?other_id=${encodeURIComponent(otherId)}`,
            { status: 'none' }
        );
    }

    async requestConnection(receiverId) {
        return this._mutateJson(
            `${this.apiBase}/connections/request?receiver_id=${encodeURIComponent(receiverId)}`,
            'POST', 'Request failed'
        );
    }

    async acceptConnection(connectionId) {
        return this._mutateJson(
            `${this.apiBase}/connections/${connectionId}/accept`,
            'POST', 'Accept failed'
        );
    }

    async rejectConnection(connectionId) {
        return this._mutateJson(
            `${this.apiBase}/connections/${connectionId}/reject`,
            'POST', 'Reject failed'
        );
    }

    async disconnectConnection(connectionId) {
        return this._mutateJson(
            `${this.apiBase}/connections/${connectionId}`,
            'DELETE', 'Disconnect failed'
        );
    }

    async fetchUnreadCount() {
        return this._fetchJson(
            `${this.apiBase}/unread-count`,
            { unread: 0 }
        );
    }

    // ─── Private helpers ───

    _send(data) {
        if (this.ws?.readyState !== WebSocket.OPEN) return false;
        this.ws.send(JSON.stringify(data));
        return true;
    }

    _handleMessage(event) {
        try {
            const data = JSON.parse(event.data);
            switch (data.type) {
                case 'private_message':
                    this.onMessage(data.message);
                    break;
                case 'message_edited':
                    this.onMessageEdited(data);
                    break;
                case 'connection_request':
                    this.onConnectionRequest(data.connection);
                    break;
                case 'connection_accepted':
                    this.onConnectionAccepted(data.connection);
                    break;
                case 'unread_summary':
                    this.onUnreadSummary(data);
                    break;
                case 'error':
                    this.onError(data.error);
                    break;
                case 'pong':
                    break;
                default:
                    break;
            }
        } catch {
            // Malformed message — ignore
        }
    }

    _handleClose(event) {
        this.isConnected = false;
        this._stopPing();
        // No login session: retrying cannot help until the user signs in
        if (event?.code === SESSION_REQUIRED) this.closedByUser = true;
        if (this.closedByUser) return;

        // Retry with capped backoff; before this the PM socket stayed dead
        // until a page refresh.
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
        this._clearReconnectTimer();
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.reconnectAttempts++;
            this.connect().catch(() => {});
        }, delay);
    }

    _startPing() {
        this._stopPing();
        this.pingInterval = setInterval(() => {
            if (this.isConnected) {
                this._send({ type: 'ping' });
            }
        }, 30000);
    }

    _stopPing() {
        if (this.pingInterval) {
            clearInterval(this.pingInterval);
            this.pingInterval = null;
        }
    }
}


// =============================================================================
// PrivateMessageManager — UI Controller
// =============================================================================

const SEND_FAILED = 'Not connected. Your message was not sent.';
const NO_CONVERSATIONS = "No conversations yet. Open a player's profile and send a connection request to start one.";

const toEntry = (message) => ({ sender: message.sender_id, time: message.timestamp });

function el(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
}

class PrivateMessageManager {
    api = null;
    connections = [];
    pendingRequests = [];
    unreadCounts = {}; // peer_id -> count
    activePeerId = null;
    activePeerUsername = null;
    activeConnectionId = null;
    messages = [];
    isInitialized = false;
    _replyTo = null;
    _readPending = false; // a message arrived in the open chat while it was hidden
    _composer = null;
    _actions = null;
    _picker = null;
    _editingMessageId = null;
    _editingElement = null;
    _onVisibility = () => this.onShown();

    /**
     * @param {HTMLElement} container - The messages section DOM element
     */
    constructor(container) {
        this.container = container;
    }

    get _myId() {
        return AuthManager.getUser()?.user_id;
    }

    // ─── Public API ───

    async init() {
        if (this.isInitialized) {
            return;
        }
        this.isInitialized = true;

        const user = AuthManager.getUser();
        if (!user || user.is_anonymous) {
            this._renderLoginRequired();
            return;
        }

        this._attachApi(user);
        this._renderLoading();

        if (!this.api.isConnected) {
            try {
                await this.api.connect();
            } catch {
                // WS failed; REST still works
            }
        }

        await this._loadData();
        this._renderMain();
        document.addEventListener('visibilitychange', this._onVisibility);
    }

    /** The Messages tab became visible: a conversation left open is read now. */
    onShown() {
        if (!this._readPending || !this.activePeerId || !this._isVisible()) return;
        this._readPending = false;
        this.api.markRead(this.activePeerId);
        this._clearUnread(this.activePeerId);
    }

    destroy() {
        this._teardownChat();
        document.removeEventListener('visibilitychange', this._onVisibility);
        if (this.api) {
            if (this._ownsWS) {
                // We created this WS — disconnect and clear global
                this.api.disconnect();
                if (getPMWS() === this.api) {
                    setPMWS(null);
                }
                // Reboot global PM WS so nav badges keep working
                void import('./nav.js').then(nav => nav.bootPMWS());
            } else {
                // Hand callbacks back to lightweight nav handlers
                void import('./nav.js').then(nav => nav.installNavPMHandlers());
            }
            this.api = null;
        }
        this.isInitialized = false;
    }

    /**
     * Return total number of unread messages + pending requests.
     * Used externally by CommunityManager / nav.
     * @returns {number}
     */
    getTotalUnreadCount() {
        const msgCount = Object.values(this.unreadCounts).reduce((s, n) => s + n, 0);
        return msgCount + this.pendingRequests.length;
    }

    // ─── Data ───

    /** Reuse the global PM WebSocket if there is one, and take over its callbacks. */
    _attachApi(user) {
        const globalWS = getPMWS();
        if (globalWS) {
            this.api = globalWS;
            this._ownsWS = false;
        } else {
            this.api = new PrivateMessageAPI({ userId: user.user_id });
            setPMWS(this.api);
            this._ownsWS = true;
        }
        this.api.onMessage = (msg) => this._handleIncomingMessage(msg);
        this.api.onMessageEdited = (data) => this._handleMessageEdited(data);
        this.api.onConnectionRequest = (conn) => this._handleConnectionRequest(conn);
        this.api.onConnectionAccepted = () => { void this._reloadConnections(); };
        this.api.onUnreadSummary = () => {}; // already loaded via REST
        this.api.onError = (err) => this._handleServerError(err);
    }

    async _loadData() {
        const [connections, pending] = await Promise.all([
            this.api.fetchConnections(),
            this.api.fetchPendingRequests(),
        ]);
        this.connections = sortConversations(connections);
        this.pendingRequests = [];
        pending.forEach(req => this._addPending(req));

        this.unreadCounts = {};
        for (const conn of this.connections) {
            if (conn.unread_count > 0) {
                this.unreadCounts[conn.peer_id] = conn.unread_count;
            }
        }
    }

    /** The socket also replays pending requests on join: keep each request once. */
    _addPending(request) {
        if (this.pendingRequests.some(r => r.id === request.id)) return false;
        this.pendingRequests.push(request);
        return true;
    }

    async _reloadConnections() {
        await this._loadData();
        if (this.activePeerId) {
            this._refreshConnectionsList();
        } else {
            this._renderMain();
        }
    }

    _isVisible() {
        return document.visibilityState === 'visible' && this.container.classList.contains('active');
    }

    // ─── Rendering: Main View ───

    _renderLoginRequired() {
        this.container.replaceChildren(
            this._buildEmptyState('Log in to use private messages.')
        );
    }

    _renderLoading() {
        this.container.replaceChildren(
            this._buildEmptyState('Loading messages…')
        );
    }

    _renderMain() {
        const pmContainer = el('div', 'pm-container');

        const pendingEl = this._buildPendingSection();
        if (pendingEl) {
            pmContainer.appendChild(pendingEl);
        }

        const connectionsList = el('div', 'pm-connections-list');
        connectionsList.id = 'pmConnectionsList';
        const connTitle = el('h3', 'pm-section-title');
        connTitle.textContent = 'Conversations';
        connectionsList.appendChild(connTitle);
        this._appendConnectionRows(connectionsList);
        pmContainer.appendChild(connectionsList);

        const chatArea = el('div', 'pm-chat-area');
        chatArea.id = 'pmChatArea';
        chatArea.style.display = 'none';
        pmContainer.appendChild(chatArea);

        this.container.replaceChildren(pmContainer);
        this._bindMainEvents();
    }

    _buildPendingSection() {
        if (this.pendingRequests.length === 0) {
            return null;
        }

        const section = el('div', 'pm-pending-section');
        section.id = 'pmPendingSection';

        const title = el('h3', 'pm-section-title');
        title.textContent = 'Connection requests';
        section.appendChild(title);

        this.pendingRequests.forEach(req => section.appendChild(this._buildPendingRow(req)));
        return section;
    }

    _buildPendingRow(req) {
        const item = el('div', 'pm-pending-item');
        item.dataset.connectionId = req.id;

        const info = el('div', 'pm-pending-info');
        info.appendChild(this._buildSteemAvatar(req.requester_username, {
            className: 'pm-pending-avatar',
            profileId: req.requester_id,
        }));
        const name = el('span', 'pm-pending-name');
        name.textContent = req.requester_username || '';
        info.appendChild(name);
        const label = el('span', 'pm-pending-label');
        label.textContent = 'wants to connect';
        info.appendChild(label);
        item.appendChild(info);

        const actions = el('div', 'pm-pending-actions');
        for (const [action, text, variant] of [['accept', 'Accept', 'accept'], ['reject', 'Decline', 'reject']]) {
            const btn = el('button', `pm-btn pm-btn--${variant}`);
            btn.type = 'button';
            btn.dataset.action = action;
            btn.dataset.id = req.id;
            btn.textContent = text;
            actions.appendChild(btn);
        }
        item.appendChild(actions);
        return item;
    }

    _appendConnectionRows(list) {
        if (this.connections.length === 0) {
            list.appendChild(this._buildEmptyState(NO_CONVERSATIONS));
            return;
        }
        const myId = this._myId;
        this.connections.forEach(conn => list.appendChild(this._buildConnectionRow(conn, myId)));
    }

    /** Avatar, name and time on top, last message and unread count below. */
    _buildConnectionRow(conn, myId) {
        const unread = this.unreadCounts[conn.peer_id] || 0;

        const item = el('div', 'pm-connection-item');
        item.classList.toggle('is-unread', unread > 0);
        item.dataset.peerId = conn.peer_id;
        item.dataset.peerUsername = conn.peer_username || '';
        item.dataset.connectionId = conn.id;
        item.setAttribute('role', 'button');
        item.tabIndex = 0;

        item.appendChild(this._buildSteemAvatar(conn.peer_username, {
            className: 'pm-connection-avatar',
            profileId: conn.peer_id,
        }));

        const body = el('div', 'pm-connection-body');
        const top = el('div', 'pm-connection-top');
        const name = el('span', 'pm-connection-name');
        name.textContent = conn.peer_username || '';
        top.appendChild(name);
        const time = el('span', 'pm-connection-time');
        time.textContent = formatListTime(conn.last_message?.timestamp);
        top.appendChild(time);
        body.appendChild(top);

        const bottom = el('div', 'pm-connection-bottom');
        const preview = el('span', 'pm-connection-preview');
        preview.textContent = previewLine(conn, myId);
        bottom.appendChild(preview);
        if (unread > 0) {
            const badge = el('span', 'pm-unread-badge');
            badge.textContent = badgeCount(unread);
            badge.setAttribute('aria-label', `${unread} unread`);
            bottom.appendChild(badge);
        }
        body.appendChild(bottom);
        item.appendChild(body);
        return item;
    }

    /** Rebuild only the rows, e.g. after a new message moved one to the top. */
    _refreshConnectionsList() {
        const list = this.container.querySelector('#pmConnectionsList');
        if (!list) return;
        const title = list.querySelector('.pm-section-title');
        list.replaceChildren(...(title ? [title] : []));
        this._appendConnectionRows(list);
    }

    _bindMainEvents() {
        const pendingSection = this.container.querySelector('#pmPendingSection');
        pendingSection?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            if (!btn) {
                return;
            }
            const connectionId = Number.parseInt(btn.dataset.id, 10);
            if (btn.dataset.action === 'accept') {
                void this._acceptRequest(connectionId);
            } else {
                void this._rejectRequest(connectionId);
            }
        });

        const list = this.container.querySelector('#pmConnectionsList');
        const open = (item) => {
            const connectionId = Number.parseInt(item.dataset.connectionId, 10);
            void this._openChat(item.dataset.peerId, item.dataset.peerUsername, connectionId);
        };
        list?.addEventListener('click', (e) => {
            const item = e.target.closest('.pm-connection-item');
            if (item) open(item);
        });
        list?.addEventListener('keydown', (e) => {
            const item = e.target.closest('.pm-connection-item');
            if (item && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                open(item);
            }
        });
    }

    // ─── Pending Request Actions ───

    async _acceptRequest(connectionId) {
        try {
            await this.api.acceptConnection(connectionId);
            await this._loadData();
            this._renderMain();
            this._fireNotificationEvent('read');
        } catch {
            // Silently handle
        }
    }

    async _rejectRequest(connectionId) {
        try {
            await this.api.rejectConnection(connectionId);
            this.pendingRequests = this.pendingRequests.filter(r => r.id !== connectionId);
            this._renderMain();
            this._fireNotificationEvent('read');
        } catch {
            // Silently handle
        }
    }

    // ─── Disconnect ───

    async _confirmDisconnect() {
        if (!this.activeConnectionId) return;

        const peerName = this.activePeerUsername || 'this player';
        const confirmed = await confirmDialog({
            title: 'Remove connection',
            message: `Remove ${peerName} from your connections? You won't be able to message each other until one of you sends a new request.`,
            confirmText: 'Remove',
        });
        if (!confirmed) {
            return;
        }
        void this._disconnectUser(this.activeConnectionId);
    }

    async _disconnectUser(connectionId) {
        try {
            await this.api.disconnectConnection(connectionId);
            this.connections = this.connections.filter(c => c.id !== connectionId);
            delete this.unreadCounts[this.activePeerId];
            this._closeChat();
        } catch {
            // Silently handle
        }
    }

    // ─── Chat View ───

    async _openChat(peerId, peerUsername, connectionId) {
        this.activePeerId = peerId;
        this.activePeerUsername = peerUsername;
        this.activeConnectionId = connectionId || null;
        this._readPending = false;
        this._clearUnread(peerId);

        const chatArea = this.container.querySelector('#pmChatArea');
        for (const id of ['#pmConnectionsList', '#pmPendingSection']) {
            const section = this.container.querySelector(id);
            if (section) section.style.display = 'none';
        }
        chatArea.style.display = 'flex';
        chatArea.replaceChildren(this._buildChatHeader(peerUsername, peerId), this._buildLoadingArea());

        try {
            this.messages = await this.api.fetchConversation(peerId);
            this.api.markRead(peerId);
        } catch {
            this.messages = [];
        }
        // Back was pressed, or another chat opened, while this one loaded
        if (this.activePeerId !== peerId) return;
        this._renderChat(chatArea, peerUsername, peerId);
    }

    _buildLoadingArea() {
        const messagesArea = el('div', 'pm-chat-messages');
        messagesArea.appendChild(this._buildEmptyState('Loading…'));
        return messagesArea;
    }

    _renderChat(chatArea, peerUsername, peerId) {
        this._teardownChat();
        chatArea.replaceChildren(
            this._buildChatHeader(peerUsername, peerId),
            this._buildMessageList(),
            this._buildInputArea(),
        );
        this._bindChatEvents(chatArea);
        const messagesEl = chatArea.querySelector('#pmChatMessages');
        if (messagesEl) scrollToBottom(messagesEl);
    }

    _buildMessageList() {
        const area = el('div', 'pm-chat-messages');
        area.id = 'pmChatMessages';
        followLatePictures(area);
        if (this.messages.length === 0) {
            area.appendChild(this._buildEmptyState('No messages yet. Say hello!'));
            return area;
        }
        const myId = this._myId;
        for (const item of buildTimeline(this.messages.map(toEntry))) {
            area.appendChild(item.kind === 'day'
                ? buildDayDivider(item.label)
                : this._buildMessageElement(this.messages[item.index], myId, item));
        }
        return area;
    }

    _buildInputArea() {
        const inputArea = el('div', 'pm-chat-input-area');
        inputArea.appendChild(this._buildReplyPreviewBar());

        const inputRow = el('div', 'chat-input-row');
        const actions = el('div', 'chat-input-actions');
        const emojiBtn = el('button', 'chat-action-btn');
        emojiBtn.type = 'button';
        emojiBtn.id = 'pmEmojiBtn';
        emojiBtn.title = 'Emoji';
        emojiBtn.setAttribute('aria-label', 'Emoji');
        emojiBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/>'
            + '<path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8"/><path d="M9 9.5h.01M15 9.5h.01"/></svg>';
        actions.appendChild(emojiBtn);
        inputRow.appendChild(actions);

        const inputField = el('div', 'chat-input-field');
        const input = el('textarea');
        input.id = 'pmChatInput';
        input.rows = 1;
        input.placeholder = 'Message';
        input.maxLength = 500;
        input.autocomplete = 'off';
        input.setAttribute('aria-label', 'Message');
        inputField.appendChild(input);
        const counter = el('span', 'chat-char-counter');
        counter.hidden = true;
        inputField.appendChild(counter);
        inputRow.appendChild(inputField);

        const sendBtn = el('button', 'chat-send-btn');
        sendBtn.type = 'button';
        sendBtn.id = 'pmSendBtn';
        sendBtn.title = 'Send';
        sendBtn.setAttribute('aria-label', 'Send');
        sendBtn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>';
        inputRow.appendChild(sendBtn);

        inputArea.appendChild(inputRow);
        return inputArea;
    }

    _buildReplyPreviewBar() {
        const bar = el('div', 'pm-reply-preview-bar');
        bar.id = 'pmReplyPreviewBar';
        bar.style.display = 'none';

        const info = el('div', 'pm-reply-preview-info');
        const username = el('span', 'pm-reply-preview-username');
        username.id = 'pmReplyPreviewUsername';
        info.appendChild(username);
        const text = el('span', 'pm-reply-preview-text');
        text.id = 'pmReplyPreviewText';
        info.appendChild(text);
        bar.appendChild(info);

        const cancel = el('button', 'pm-reply-preview-cancel');
        cancel.type = 'button';
        cancel.id = 'pmReplyPreviewCancel';
        cancel.title = 'Cancel reply';
        cancel.setAttribute('aria-label', 'Cancel reply');
        cancel.textContent = '✕';
        bar.appendChild(cancel);
        return bar;
    }

    /**
     * @param {Object} message
     * @param {string} currentUserId
     * @param {{ first?: boolean, last?: boolean }} [group] - place in a run of messages
     */
    _buildMessageElement(message, currentUserId, { first = true, last = true } = {}) {
        const isOwn = message.sender_id === currentUserId;

        const msgDiv = el('div', 'pm-message');
        msgDiv.classList.toggle('pm-message--own', isOwn);
        msgDiv.classList.toggle('is-first', first);
        msgDiv.classList.toggle('is-last', last);
        msgDiv.dataset.msgId = message.message_id;

        const bubble = el('div', 'pm-message-bubble');
        const replyQuote = this._buildReplyQuote(message);
        if (replyQuote) bubble.appendChild(replyQuote);

        bubble.appendChild(fillMessageText(el('div', 'pm-message-text'), message.text));
        bubble.appendChild(this._buildMessageFooter(message));

        msgDiv.appendChild(bubble);
        msgDiv.appendChild(buildActionBar({ canEdit: isOwn }));
        return msgDiv;
    }

    _buildMessageFooter(message) {
        const footer = el('div', 'pm-message-footer');
        if (message.is_edited) {
            footer.appendChild(this._buildEditedLabel());
        }
        footer.appendChild(buildTimeLabel('pm-message-time', message.timestamp));
        return footer;
    }

    _buildEditedLabel() {
        const label = el('span', 'pm-message-edited-label');
        label.textContent = 'edited';
        return label;
    }

    _buildReplyQuote(message) {
        if (!message.reply_to_id || !message.reply_to_username) return null;

        const quote = el('button', 'pm-reply-quote');
        quote.type = 'button';
        quote.dataset.replyTo = message.reply_to_id;
        quote.title = 'Show the original message';

        const usernameSpan = el('span', 'pm-reply-quote-username');
        usernameSpan.textContent = message.reply_to_username;
        quote.appendChild(usernameSpan);

        const plain = toPlainText(message.reply_to_text || '');
        if (plain) {
            const textSpan = el('span', 'pm-reply-quote-text');
            textSpan.textContent = clip(plain);
            quote.appendChild(textSpan);
        }
        return quote;
    }

    _bindChatEvents(chatArea) {
        chatArea.querySelector('#pmBackBtn')?.addEventListener('click', () => this._closeChat());
        chatArea.querySelector('#pmDisconnectBtn')?.addEventListener('click', () => this._confirmDisconnect());
        chatArea.querySelector('#pmReplyPreviewCancel')?.addEventListener('click', () => this._clearReplyTo());

        const input = chatArea.querySelector('#pmChatInput');
        this._composer = attachComposer(input, {
            onSend: () => this._sendCurrentMessage(),
            counter: chatArea.querySelector('.chat-char-counter'),
        });
        chatArea.querySelector('#pmSendBtn')?.addEventListener('click', () => this._sendCurrentMessage());

        this._picker = bindEmojiPicker({
            host: chatArea.querySelector('.pm-chat-input-area'),
            trigger: chatArea.querySelector('#pmEmojiBtn'),
            onPick: (emoji) => insertAtCursor(input, emoji),
        });

        const messagesEl = chatArea.querySelector('#pmChatMessages');
        this._actions = bindMessageActions(messagesEl, {
            itemSelector: '.pm-message',
            bubbleSelector: '.pm-message-bubble',
            onAction: (action, item) => this._onMessageAction(action, item),
        });
        messagesEl.addEventListener('click', (e) => {
            const quote = e.target.closest('.pm-reply-quote');
            if (quote) jumpToMessage(messagesEl, quote.dataset.replyTo);
        });

        // On a phone, focusing would pop the keyboard over the conversation
        if (!isTouchUi()) input.focus();
    }

    /** Listeners and state that belong to one open conversation. */
    _teardownChat() {
        this._actions?.destroy();
        this._picker?.close();
        this._actions = null;
        this._picker = null;
        this._composer = null;
        this._editingMessageId = null;
        this._editingElement = null;
    }

    _onMessageAction(action, item) {
        const message = this.messages.find(m => m.message_id === item.dataset.msgId);
        if (!message) return;
        if (action === 'reply') {
            this._setReplyTo({ id: message.message_id, username: this._senderName(message), text: message.text || '' });
        } else if (action === 'edit') {
            this._startEditMessage(item, message.message_id);
        } else if (action === 'copy') {
            void copyText(message.text || '').then((ok) => showChatNotice(this._chatCard(), ok ? 'Copied' : 'Could not copy', ok ? 'info' : 'error'));
        }
    }

    _senderName(message) {
        return message.sender_id === this._myId
            ? (AuthManager.getUser()?.username || '')
            : (this.activePeerUsername || '');
    }

    _chatCard() {
        return this.container.querySelector('#pmChatArea');
    }

    _sendCurrentMessage() {
        const input = this.container.querySelector('#pmChatInput');
        if (!input || !this.activePeerId) {
            return;
        }
        const text = input.value.trim();
        if (!text) {
            return;
        }
        const sent = this.api.sendMessage(this.activePeerId, text, { replyToId: this._replyTo?.id || null });
        if (!sent) {
            // Keep the text so nothing typed is lost
            showChatNotice(this._chatCard(), SEND_FAILED, 'error');
            return;
        }
        this._composer?.reset();
        this._clearReplyTo();
    }

    _handleServerError(error) {
        if (typeof error === 'string' && this.activePeerId) {
            showChatNotice(this._chatCard(), error, 'error');
        }
    }

    _closeChat() {
        this._teardownChat();
        this._replyTo = null;
        this._readPending = false;
        this.activePeerId = null;
        this.activePeerUsername = null;
        this.activeConnectionId = null;
        this.messages = [];
        this._renderMain();
    }

    _setReplyTo({ id, username, text }) {
        this._replyTo = { id, username, text };
        const bar = this.container.querySelector('#pmReplyPreviewBar');
        if (bar) {
            bar.style.display = 'flex';
            const usernameEl = bar.querySelector('#pmReplyPreviewUsername');
            if (usernameEl) usernameEl.textContent = username;
            const textEl = bar.querySelector('#pmReplyPreviewText');
            if (textEl) textEl.textContent = clip(toPlainText(text));
        }
        this.container.querySelector('#pmChatInput')?.focus();
    }

    _clearReplyTo() {
        this._replyTo = null;
        const bar = this.container.querySelector('#pmReplyPreviewBar');
        if (bar) bar.style.display = 'none';
    }

    // ─── Real-time Handlers ───

    _handleIncomingMessage(message) {
        const myId = this._myId;
        this.connections = withNewMessage(this.connections, message, myId);
        const peerId = peerOf(message, myId);

        if (peerId === this.activePeerId) {
            this._appendToOpenChat(message, myId);
        } else if (message.sender_id !== myId) {
            this._countUnread(peerId);
        }
        if (!this.activePeerId) {
            this._refreshConnectionsList();
        }
    }

    /** Add a message to the open conversation, in its run and under its day. */
    _appendToOpenChat(message, myId) {
        if (this.messages.some(m => m.message_id === message.message_id)) return;
        const prev = this.messages.at(-1);
        this.messages.push(message);

        const area = this.container.querySelector('#pmChatMessages');
        if (area) {
            const followNewest = message.sender_id === myId || isNearBottom(area);
            area.querySelector(':scope > .pm-empty-state')?.remove();

            const entry = toEntry(message);
            const prevEntry = prev ? toEntry(prev) : undefined;
            if (startsNewDay(prevEntry, entry)) area.appendChild(buildDayDivider(dayLabel(entry)));
            const grouped = continuesGroup(prevEntry, entry);
            if (grouped) [...area.querySelectorAll('.pm-message')].at(-1)?.classList.remove('is-last');
            area.appendChild(this._buildMessageElement(message, myId, { first: !grouped, last: true }));
            if (followNewest) scrollToBottom(area);
        }
        if (message.sender_id !== myId) this._markReadIfVisible();
    }

    /** Read only when the conversation is really on screen; otherwise it stays unread. */
    _markReadIfVisible() {
        if (this._isVisible()) {
            this.api.markRead(this.activePeerId);
            return;
        }
        this._readPending = true;
        this._countUnread(this.activePeerId);
    }

    _countUnread(peerId) {
        this.unreadCounts[peerId] = (this.unreadCounts[peerId] || 0) + 1;
        this._fireNotificationEvent('message', peerId);
    }

    _clearUnread(peerId) {
        delete this.unreadCounts[peerId];
        this._fireNotificationEvent('read', peerId);
    }

    _handleMessageEdited(data) {
        const { message_id, text, is_edited, edited_at } = data;

        this.connections = withEditedMessage(this.connections, message_id, text);
        if (!this.activePeerId) this._refreshConnectionsList();

        const msg = this.messages.find(m => m.message_id === message_id);
        if (msg) {
            Object.assign(msg, { text, is_edited, edited_at });
        }

        // If we are currently editing this message, tear down edit UI first
        if (this._editingMessageId === message_id) {
            this._finishEditUI();
        }

        const msgEl = this.container.querySelector(`.pm-message[data-msg-id="${CSS.escape(message_id)}"]`);
        if (!msgEl) return;

        const textEl = msgEl.querySelector('.pm-message-text');
        if (textEl) fillMessageText(textEl, text);

        const footer = msgEl.querySelector('.pm-message-footer');
        if (is_edited && footer && !footer.querySelector('.pm-message-edited-label')) {
            footer.prepend(this._buildEditedLabel());
        }
    }

    _handleConnectionRequest(connection) {
        if (!this._addPending(connection)) return;
        this._fireNotificationEvent('connection_request');
        // Only re-render if we're on the main view (no active chat)
        if (!this.activePeerId) {
            this._renderMain();
        }
    }

    // ─── Message Editing ───

    _startEditMessage(messageEl, messageId) {
        if (this._editingMessageId) {
            this._finishEditUI();
        }
        const message = this.messages.find(m => m.message_id === messageId);
        const bubble = messageEl.querySelector('.pm-message-bubble');
        const textEl = bubble?.querySelector('.pm-message-text');
        if (!message || !textEl) return;

        this._editingMessageId = messageId;
        this._editingElement = messageEl;
        messageEl.classList.add('is-editing');

        // The markdown as typed, not the formatted text
        const textarea = el('textarea', 'pm-message-edit-input');
        textarea.value = message.text || '';
        textarea.maxLength = 500;
        textarea.rows = Math.min(5, Math.max(1, Math.ceil(textarea.value.length / 40)));
        textEl.replaceWith(textarea);
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);

        const actions = el('div', 'pm-message-edit-actions');
        const saveBtn = el('button', 'pm-message-edit-save');
        saveBtn.type = 'button';
        saveBtn.textContent = 'Save';
        saveBtn.addEventListener('click', () => this._submitEditMessage(messageId, textarea.value));
        const cancelBtn = el('button', 'pm-message-edit-cancel');
        cancelBtn.type = 'button';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', () => this._finishEditUI());
        actions.append(saveBtn, cancelBtn);
        bubble.querySelector('.pm-message-footer')?.prepend(actions);
        bubble.classList.add('pm-message-bubble--editing');

        textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                this._finishEditUI();
            } else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !isTouchUi()) {
                e.preventDefault();
                this._submitEditMessage(messageId, textarea.value);
            }
        });
    }

    _submitEditMessage(messageId, newText) {
        const trimmed = newText.trim();
        const original = this.messages.find(m => m.message_id === messageId)?.text;
        if (!trimmed || trimmed.length > 500) return;
        if (trimmed === original) {
            this._finishEditUI();
            return;
        }
        if (!this.api.sendEditMessage(messageId, trimmed)) {
            showChatNotice(this._chatCard(), 'Not connected. Your edit was not saved.', 'error');
        }
        // UI update deferred to _handleMessageEdited broadcast
    }

    /** Leave edit mode, showing the message as it now is. */
    _finishEditUI() {
        const messageEl = this._editingElement;
        const message = this.messages.find(m => m.message_id === this._editingMessageId);
        this._editingMessageId = null;
        this._editingElement = null;
        if (!messageEl) return;

        messageEl.classList.remove('is-editing');
        const bubble = messageEl.querySelector('.pm-message-bubble');
        bubble?.classList.remove('pm-message-bubble--editing');
        bubble?.querySelector('.pm-message-edit-input')
            ?.replaceWith(fillMessageText(el('div', 'pm-message-text'), message?.text || ''));
        bubble?.querySelector('.pm-message-edit-actions')?.remove();
    }

    // ─── Notifications ───

    /**
     * Fire a custom event so CommunityManager can show tab / nav badges.
     * @param {string} reason - 'message' | 'connection_request' | 'read'
     * @param {string} [peerId]
     * @private
     */
    _fireNotificationEvent(reason, peerId) {
        globalThis.dispatchEvent(new CustomEvent('pm:notification', {
            detail: { reason, peerId, total: this.getTotalUnreadCount() },
        }));
    }

    // ─── Utilities ───

    /**
     * Build a Steem avatar <img> element.
     * @param {string} username
     * @param {Object} [opts]
     * @param {string} opts.className      - CSS class(es)
     * @param {string} [opts.profileId]    - If set, avatar is clickable and navigates to user profile
     * @returns {HTMLImageElement}
     */
    _buildSteemAvatar(username, { className = '', profileId = null } = {}) {
        const avatar = el('img', className);
        avatar.src = `https://steemitimages.com/u/${encodeURIComponent(username || 'anonymous')}/avatar/small`;
        avatar.alt = username || '';
        // No Steem picture: the grey person disc used across the community page
        avatar.addEventListener('error', () => {
            const fallback = el('span', `${className} pm-avatar-fallback cs-user-avatar--fallback`);
            fallback.setAttribute('aria-hidden', 'true');
            avatar.replaceWith(fallback);
        });
        if (profileId) {
            avatar.classList.add('pm-clickable-avatar');
            avatar.title = `View profile of ${username || ''}`;
            avatar.addEventListener('click', (e) => {
                e.stopPropagation();
                globalThis.location.hash = `#/user/${encodeURIComponent(profileId)}`;
            });
        }
        return avatar;
    }

    _buildEmptyState(text) {
        const wrapper = el('div', 'pm-empty-state');
        const p = el('p');
        p.textContent = text;
        wrapper.appendChild(p);
        return wrapper;
    }

    _buildChatHeader(peerUsername, peerId) {
        const header = el('div', 'pm-chat-header');

        const backBtn = el('button', 'pm-back-btn');
        backBtn.type = 'button';
        backBtn.id = 'pmBackBtn';
        backBtn.textContent = '←';
        backBtn.title = 'Back to conversations';
        backBtn.setAttribute('aria-label', 'Back to conversations');
        header.appendChild(backBtn);

        const profileLink = el('a', 'pm-chat-header-profile');
        profileLink.href = `#/user/${encodeURIComponent(peerId || peerUsername || '')}`;
        profileLink.title = `View profile of ${peerUsername || ''}`;
        profileLink.appendChild(this._buildSteemAvatar(peerUsername, {
            className: 'pm-chat-header-avatar',
        }));
        const name = el('span', 'pm-chat-header-name');
        name.textContent = peerUsername || '';
        profileLink.appendChild(name);
        header.appendChild(profileLink);

        const disconnectBtn = el('button', 'pm-disconnect-btn');
        disconnectBtn.type = 'button';
        disconnectBtn.id = 'pmDisconnectBtn';
        disconnectBtn.title = 'Remove this connection';
        disconnectBtn.textContent = 'Remove';
        header.appendChild(disconnectBtn);

        return header;
    }
}

export default PrivateMessageManager;
export { PrivateMessageAPI };
