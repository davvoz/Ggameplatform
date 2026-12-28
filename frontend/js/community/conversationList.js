/**
 * The private conversation list: newest conversation first, and the line
 * under each name previewing the last message. Pure: data in, data out.
 *
 * A conversation is a connection from /api/private-messages/connections:
 * { peer_id, updated_at, unread_count, last_message: { message_id, sender_id, text, timestamp } | null }
 */

import { toPlainText } from './markdown.js';

function lastActivity(conversation) {
    return conversation.last_message?.timestamp ?? 0;
}

/** Newest message first; conversations with no messages after, newest connection first. */
export function sortConversations(conversations) {
    return [...conversations].sort((a, b) =>
        (lastActivity(b) - lastActivity(a))
        || String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')));
}

/** The other person in a message, seen from myId. */
export function peerOf(message, myId) {
    return message.sender_id === myId ? message.receiver_id : message.sender_id;
}

/** The list after a message was sent or received: new preview, moved to the top. */
export function withNewMessage(conversations, message, myId) {
    const peerId = peerOf(message, myId);
    if (!conversations.some((c) => c.peer_id === peerId)) return conversations;
    const last = {
        message_id: message.message_id,
        sender_id: message.sender_id,
        text: message.text ?? '',
        timestamp: message.timestamp,
    };
    return sortConversations(conversations.map((c) => (c.peer_id === peerId ? { ...c, last_message: last } : c)));
}

/** The list after a message was edited: the preview follows when it is the last message. */
export function withEditedMessage(conversations, messageId, text) {
    return conversations.map((c) => (c.last_message?.message_id === messageId
        ? { ...c, last_message: { ...c.last_message, text } }
        : c));
}

/** The preview line: "You: see you there" or the other person's text, without markdown. */
export function previewLine(conversation, myId) {
    const last = conversation.last_message;
    if (!last) return 'No messages yet';
    const body = toPlainText(last.text) || 'Message';
    return last.sender_id === myId ? `You: ${body}` : body;
}

/** Badge text: 1…99, then "99+". */
export function badgeCount(count) {
    return count > 99 ? '99+' : String(count);
}
