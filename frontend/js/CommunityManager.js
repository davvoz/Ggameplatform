import CommunityAPI from './CommunityAPI.js';
import CommunityStatsRenderer from './CommunityStatsRenderer.js';
import { installNavCommunityHandlers, bootCommunityWS, removeCommunityBadge, markCommunityAsSeen } from './nav.js';
import AuthManager from './auth.js';
import { getCommunityWS, setCommunityWS, getCurrentCommunityManager } from './state.js';
import PrivateMessageManager from './PrivateMessageManager.js';
import { config } from './config.js';
import { fillMessageText } from './community/markdownDom.js';
import { toPlainText } from './community/markdown.js';
import { buildTimeline, continuesGroup, startsNewDay, dayLabel } from './community/chatTimeline.js';
import { attachComposer, insertAtCursor, isTouchUi } from './community/chatComposer.js';
import { bindEmojiPicker } from './community/emojiPicker.js';
import { buildActionBar, bindMessageActions, copyText } from './community/messageActions.js';
import { showChatNotice } from './community/chatNotice.js';
import { buildDayDivider, buildTimeLabel, isNearBottom, followLatePictures, jumpToMessage, clip } from './community/chatDom.js';

const MAX_RENDERED = 100;

/** A public chat message as a timeline entry. */
const toEntry = (message) => ({ sender: message.user_id, time: message.timestamp || message.created_at });

/**
 * CommunityManager
 * Main controller for the Community page
 * Follows SOLID principles - Orchestrates chat, users, and UI interactions
 */

class CommunityManager {
    // Services
    communityAPI = null;
    scrollManager = null;
    statsRenderer = null;
    privateMessageManager = null;

    // State
    messages = [];
    currentSection = 'chat';
    isInitialized = false;
    statsLoaded = false;
    messagesLoaded = false;
    stats = {
        onlineUsers: 0,
        totalMessages: 0,
        totalMembers: 0
    };

    // DOM Elements
    elements = {};

    // Typing box, emoji grid and message actions (set up in _setupEventListeners)
    _composer = null;
    _emojiPicker = null;
    _messageActions = null;

    // Edit-in-place state
    _editingMessageId = null;
    _editingOriginalText = null;
    _editingElement = null;

    // Reply-to state: { id, username, text } | null
    _replyTo = null;

    /**
     * @param {Object} options Configuration options
     * @param {HTMLElement} options.container - Main container element
     * @param {Object} options.authManager - Authentication manager instance
     */
    constructor(options = {}) {
        this.container = options.container;
        this.authManager = options.authManager || AuthManager;

        // Bound methods
        this._boundHandlers = {
            onMessage: this._handleNewMessage.bind(this),
            onConnect: this._handleConnect.bind(this),
            onDisconnect: this._handleDisconnect.bind(this),
            onError: this._handleError.bind(this),
            onHistoryLoad: this._handleHistoryLoad.bind(this),
            onStatsUpdate: this._handleStatsUpdate.bind(this),
            onMessageEdited: this._handleMessageEdited.bind(this),
            onMessageDeleted: this._handleMessageDeleted.bind(this)
        };
    }

    /**
     * Initialize the community manager
     * @returns {Promise<void>}
     */
    async init() {
        if (this.isInitialized) return;


        // Cache DOM elements
        this._cacheElements();

        // Setup event listeners
        this._setupEventListeners();

        // Get user info
        const user = this.authManager?.getUser();

        // ── Reuse the global CommunityAPI WebSocket if available ──
        // Also when it is still opening (direct load / refresh on #/community):
        // opening a second socket for the same user used to knock this user
        // out of the online list.
        const globalWS = getCommunityWS();
        const canReuse = globalWS
            && !globalWS.closedByUser
            && (!user?.user_id || globalWS.userId === user.user_id);
        if (canReuse) {
            // Take over the existing connection
            this.communityAPI = globalWS;
            this._ownsWS = false; // we must NOT disconnect on destroy

            // Swap callbacks to the full CommunityManager handlers
            this.communityAPI.onMessage = this._boundHandlers.onMessage;
            this.communityAPI.onConnect = this._boundHandlers.onConnect;
            this.communityAPI.onDisconnect = this._boundHandlers.onDisconnect;
            this.communityAPI.onError = this._boundHandlers.onError;
            this.communityAPI.onHistoryLoad = this._boundHandlers.onHistoryLoad;
            this.communityAPI.onStatsUpdate = this._boundHandlers.onStatsUpdate;
            this.communityAPI.onMessageEdited = this._boundHandlers.onMessageEdited;
            this.communityAPI.onMessageDeleted = this._boundHandlers.onMessageDeleted;


            if (this.communityAPI.isConnected) {
                // Trigger the connect handler manually (WS is already open)
                this._boundHandlers.onConnect();
            } else {
                // Still opening or between retries: onConnect fires on open
                this._updateConnectionStatus('connecting', 'Connecting...');
                this.communityAPI.connect().catch(() => { });
            }
        } else {
            if (globalWS) {
                // Stale socket for another user: close it so it stops retrying
                globalWS.disconnect();
                setCommunityWS(null);
            }
            // Fallback: create a new connection (first visit / not logged in)
            this.communityAPI = new CommunityAPI({
                userId: user?.user_id || `anon_${Date.now()}`,
                username: user?.username || 'Anonymous',
                onMessage: this._boundHandlers.onMessage,
                onConnect: this._boundHandlers.onConnect,
                onDisconnect: this._boundHandlers.onDisconnect,
                onError: this._boundHandlers.onError,
                onHistoryLoad: this._boundHandlers.onHistoryLoad,
                onStatsUpdate: this._boundHandlers.onStatsUpdate,
                onMessageEdited: this._boundHandlers.onMessageEdited,
                onMessageDeleted: this._boundHandlers.onMessageDeleted
            });
            this._ownsWS = true;

            try {
                await this.communityAPI.connect();
                // Store as global so future navigations can reuse it
                setCommunityWS(this.communityAPI);
                this.communityAPI._lastKnownMsgId = null;
            } catch (error) {
                console.error('Failed to connect to community WebSocket:', error);
                this._updateConnectionStatus('disconnected', 'Connection failed');
            }
        }

        this.isInitialized = true;

        // Mark community messages as seen (clears the nav badge)
        markCommunityAsSeen();

        // Check for existing unread PMs → show Messages tab badge
        if (user?.user_id && this.currentSection !== 'messages') {
            const pmBase = config.getApiEndpoint('/api/private-messages');
            fetch(`${pmBase}/unread-summary`)
                .then(r => r.ok ? r.json() : null)
                .then(data => {
                    if (data) {
                        const total = (data.unread_messages || 0) + (data.pending_connections || 0);
                        if (total > 0) {
                            this._showMessagesTabBadge(total);
                        }
                    }
                })
                .catch(() => { /* ignore */ });
        }

        // Restore previously active tab (if any)
        const savedSection = sessionStorage.getItem('community_active_tab');
        if (savedSection && savedSection !== this.currentSection) {
            this._switchSection(savedSection);
        }
    }

    /**
     * Cache DOM elements for quick access
     * @private
     */
    _cacheElements() {
        this.elements = {
            // Navigation tabs
            navTabs: this.container?.querySelectorAll('.community-nav-tab'),
            chatSection: this.container?.querySelector('.community-chat-section'),
            statsSection: this.container?.querySelector('.community-stats-section'),
            messagesSection: this.container?.querySelector('.community-messages-section'),
            chatWrapper: this.container?.querySelector('.chat-wrapper'),
            charCounter: document.getElementById('chatCharCounter'),

            // Header
            headerStatus: document.querySelector('.chat-header-status'),
            statusIndicator: document.getElementById('headerStatusIndicator'),
            statusText: document.getElementById('headerStatusText'),
            onlineCount: document.getElementById('onlineCount'),
            onlineAvatars: document.getElementById('onlineAvatars'),

            // Messages
            chatMessagesArea: document.getElementById('chatMessagesArea'),
            chatMessages: document.getElementById('chatMessages'),

            // Scroll FAB
            scrollBottomFab: document.getElementById('scrollBottomFab'),
            newMessagesBadge: document.getElementById('newMessagesBadge'),

            // Input
            chatInput: document.getElementById('chatInput'),
            sendBtn: document.getElementById('sendBtn'),
            emojiBtn: document.getElementById('emojiBtn'),
            gifBtn: document.getElementById('gifBtn'),
            imageBtn: document.getElementById('imageBtn'),

            // Media preview
            mediaPreviewBar: document.getElementById('mediaPreviewBar'),
            mediaPreviewImg: document.getElementById('mediaPreviewImg'),
            mediaPreviewName: document.getElementById('mediaPreviewName'),
            mediaPreviewRemove: document.getElementById('mediaPreviewRemove'),

            // Reply preview
            replyPreviewBar: document.getElementById('replyPreviewBar'),
            replyPreviewUsername: document.getElementById('replyPreviewUsername'),
            replyPreviewText: document.getElementById('replyPreviewText'),
            replyPreviewCancel: document.getElementById('replyPreviewCancel')
        };
    }

    /**
     * Setup event listeners
     * @private
     */
    _setupEventListeners() {
        // Navigation tabs (Chat / Stats)
        this.elements.navTabs?.forEach(tab => {
            tab.addEventListener('click', () => {
                const section = tab.dataset.section;
                if (section && section !== this.currentSection) {
                    this._switchSection(section);
                }
            });
        });

        // Typing box: grows with the text; Enter sends on a computer
        if (this.elements.chatInput) {
            this._composer = attachComposer(this.elements.chatInput, {
                onSend: () => this._sendMessage(),
                counter: this.elements.charCounter,
            });
        }

        // Send button
        if (this.elements.sendBtn) {
            this.elements.sendBtn.addEventListener('click', () => {
                this._sendMessage();
            });
        }

        // Emoji button
        if (this.elements.emojiBtn && this.elements.chatInput) {
            this._emojiPicker = bindEmojiPicker({
                host: this.container.querySelector('.chat-input-area'),
                trigger: this.elements.emojiBtn,
                onPick: (emoji) => insertAtCursor(this.elements.chatInput, emoji),
            });
        }

        // Reply / Edit / Copy, and jumping to a quoted message
        if (this.elements.chatMessages) {
            this._messageActions = bindMessageActions(this.elements.chatMessages, {
                itemSelector: '.chat-message',
                bubbleSelector: '.message-bubble',
                onAction: (action, item) => this._onMessageAction(action, item),
            });
            this.elements.chatMessages.addEventListener('click', (e) => {
                const quote = e.target.closest('.reply-quote');
                if (quote) jumpToMessage(this.elements.chatMessages, quote.dataset.replyTo);
            });
        }

        // Image button
        if (this.elements.imageBtn) {
            this.elements.imageBtn.addEventListener('click', () => {
                this._handleImageUpload();
            });
        }

        // GIF button - opens file picker for GIF files
        if (this.elements.gifBtn) {
            this.elements.gifBtn.addEventListener('click', () => {
                this._handleGifUpload();
            });
        }

        // Media preview remove button
        if (this.elements.mediaPreviewRemove) {
            this.elements.mediaPreviewRemove.addEventListener('click', () => {
                this._removeMediaPreview();
            });
        }

        // Reply preview cancel button
        if (this.elements.replyPreviewCancel) {
            this.elements.replyPreviewCancel.addEventListener('click', () => {
                this._clearReplyTo();
            });
        }

        // Scroll to bottom FAB
        if (this.elements.scrollBottomFab) {
            this.elements.scrollBottomFab.addEventListener('click', () => {
                this._scrollToBottom();
            });
        }

        // Track scroll position for FAB visibility
        if (this.elements.chatMessagesArea) {
            this.elements.chatMessagesArea.addEventListener('scroll', () => {
                this._handleScroll();
            });
            followLatePictures(this.elements.chatMessagesArea);
        }

        // Private Messages notifications → show/update/hide badge on Messages tab
        this._boundHandlers.onPMNotification = (e) => {
            const count = e.detail?.total ?? 0;
            if (this.currentSection === 'messages' || count <= 0) {
                this._hideMessagesTabBadge();
            } else {
                this._showMessagesTabBadge(count);
            }
        };
        globalThis.addEventListener('pm:notification', this._boundHandlers.onPMNotification);
    }

    /**
     * Handle new message from WebSocket
     * @private
     * @param {Object} message
     */
    _handleNewMessage(message) {

        // Add to messages array (at the end for chronological order)
        this.messages.push(message);

        // Keep only last 100 messages
        if (this.messages.length > 100) {
            this.messages = this.messages.slice(-100);
        }

        // Check if near bottom before adding message
        const wasNearBottom = this._isNearBottom();

        // Render new message
        this.renderNewMessage(message);

        // Auto-scroll or show badge
        this.handleScrollOrBadge(wasNearBottom);

        // Update stats
        this.stats.totalMessages++;
        this._updateStats();

        // If the user is viewing the chat tab, mark as seen immediately.
        // Otherwise (e.g. on Stats tab) show a badge on the Chat tab.
        this.updateLastSeenMessage(message);
    }

    updateLastSeenMessage(message) {
        if (this.currentSection === 'chat') {
            if (message?.id) {
                localStorage.setItem('community_last_seen_msg', message.id);
                if (getCommunityWS()) {
                    getCommunityWS()._lastKnownMsgId = message.id;
                }
            }
        } else {
            this._showChatTabBadge();
        }
    }

    handleScrollOrBadge(wasNearBottom) {
        if (wasNearBottom) {
            this._scrollToBottom();
        } else {
            // Show new message indicator
            this._newMessagesCount = (this._newMessagesCount || 0) + 1;
            if (this.elements.newMessagesBadge) {
                this.elements.newMessagesBadge.style.display = 'flex';
                this.elements.newMessagesBadge.textContent = this._newMessagesCount;
            }
            this._showScrollFab();
        }
    }


    /**
     * Append one live message: under a new day divider when the day changed,
     * joined to the run above when the same person wrote it moments ago.
     * @param {Object} message
     */
    renderNewMessage(message) {
        const list = this.elements.chatMessages;
        if (!list) return;
        list.querySelector(':scope > .chat-empty-state')?.remove();

        const prev = this.messages.at(-2);
        const entry = toEntry(message);
        const prevEntry = prev ? toEntry(prev) : undefined;
        if (startsNewDay(prevEntry, entry)) list.appendChild(buildDayDivider(dayLabel(entry)));
        const grouped = continuesGroup(prevEntry, entry);
        if (grouped) [...list.querySelectorAll('.chat-message')].at(-1)?.classList.remove('is-last');
        list.appendChild(this._renderMessage(message, { first: !grouped, last: true }));
        this._trimRenderedMessages();
    }

    /** Keep the newest MAX_RENDERED messages in the DOM, with no orphan day divider on top. */
    _trimRenderedMessages() {
        const list = this.elements.chatMessages;
        const rendered = list.querySelectorAll('.chat-message');
        for (let i = 0; i < rendered.length - MAX_RENDERED; i++) rendered[i].remove();
        while (list.firstElementChild?.classList.contains('chat-day')
            && !list.firstElementChild.nextElementSibling?.classList.contains('chat-message')) {
            list.firstElementChild.remove();
        }
    }


    /**
     * Check if scroll is near bottom
     * @private
     * @returns {boolean}
     */
    _isNearBottom() {
        return this.elements.chatMessagesArea ? isNearBottom(this.elements.chatMessagesArea, 100) : true;
    }

    /**
     * Handle message history load
     * @private
     * @param {Array} messages
     */
    _handleHistoryLoad(messages) {

        // Messages come from backend newest first, reverse for chronological order (oldest first)
        this.messages = [...messages].reverse();
        this._renderAllMessages();

        // Show empty state if no messages
        if (messages.length === 0) {
            this._showEmptyState();
        }

        // Mark the latest message as seen so the nav badge clears
        if (this.messages.length > 0) {
            const latest = this.messages.at(-1);
            if (latest?.id) {
                localStorage.setItem('community_last_seen_msg', latest.id);
                if (getCommunityWS()) {
                    getCommunityWS()._lastKnownMsgId = latest.id;
                }
            }
        }
        // Remove any existing community badge since we're viewing the page
        removeCommunityBadge();
    }

    /**
     * Handle WebSocket connection
     * @private
     */
    _handleConnect() {
        this._updateConnectionStatus('connected', 'Connected');

        // Request message history
        this.communityAPI.requestHistory(0, 50);

        // Always request fresh stats (needed when reusing existing WebSocket on SPA navigation)
        this.communityAPI.requestStats();
    }

    /**
     * Handle WebSocket disconnection
     * @private
     */
    _handleDisconnect() {
        this._updateConnectionStatus('disconnected', 'Disconnected - Reconnecting...');
    }

    /**
     * Handle WebSocket error
     * @private
     */
    _handleError() {
        this._updateConnectionStatus('disconnected', 'Connection error');
    }

    /**
     * Handle stats update
     * @private
     * @param {Object} stats
     */
    _handleStatsUpdate(stats) {
        this.stats = { ...this.stats, ...stats };
        this._updateStats();
        if (stats.onlineUsersList) {
            this._renderOnlineAvatars(stats.onlineUsersList);
        }
    }

    /**
     * Update connection status UI
     * @private
     * @param {string} status - 'connected', 'disconnected', 'connecting'
     * @param {string} text
     */
    _updateConnectionStatus(status, text) {
        if (this.elements.headerStatus) {
            this.elements.headerStatus.className = `chat-header-status ${status}`;
        }
        if (this.elements.statusText) {
            this.elements.statusText.textContent = text;
        }
    }

    /**
     * Update stats in header
     * @private
     */
    _updateStats() {
        if (this.elements.onlineCount) {
            const count = this.stats.onlineUsers || 0;
            this.elements.onlineCount.textContent = `${count} online`;
        }
    }

    /**
     * Render mini avatars of online users in the chat header
     * @private
     * @param {Array} users - Array of {user_id, username}
     */
    _renderOnlineAvatars(users) {
        const container = this.elements.onlineAvatars;
        if (!container) return;

        container.replaceChildren();
        const MAX_VISIBLE = 8;

        const visible = users.slice(0, MAX_VISIBLE);
        const overflow = users.length - MAX_VISIBLE;

        visible.forEach((user, i) => {
            const steemAvatarUrl = `https://steemitimages.com/u/${encodeURIComponent(user.username || 'anonymous')}/avatar/small`;

            const el = document.createElement('div');
            el.className = 'mini-avatar mini-avatar--clickable';
            el.style.zIndex = MAX_VISIBLE - i;
            el.dataset.userId = user.user_id || '';
            el.setAttribute('role', 'link');
            el.setAttribute('tabindex', '0');
            el.setAttribute('aria-label', `View profile of ${user.username}`);

            const img = document.createElement('img');
            img.src = steemAvatarUrl;
            img.alt = user.username;
            img.className = 'mini-avatar-img';
            el.appendChild(img);

            const tooltip = document.createElement('span');
            tooltip.className = 'mini-avatar-tooltip';
            tooltip.textContent = user.username;
            el.appendChild(tooltip);

            this._bindAvatarNavigation(el);
            container.appendChild(el);
        });

        if (overflow > 0) {
            const more = document.createElement('div');
            more.className = 'mini-avatar-overflow';
            more.textContent = `+${overflow}`;
            container.appendChild(more);
        }
    }

    /**
     * Scroll to bottom of messages
     * @private
     */
    _scrollToBottom() {
        if (this.elements.chatMessagesArea) {
            this.elements.chatMessagesArea.scrollTop = this.elements.chatMessagesArea.scrollHeight;
            this._hideScrollFab();
        }
    }


    /**
     * Handle scroll events for FAB visibility
     * @private
     */
    _handleScroll() {
        if (this._isNearBottom()) {
            this._hideScrollFab();
        } else {
            this._showScrollFab();
        }
    }

    /**
     * Show scroll to bottom FAB
     * @private
     */
    _showScrollFab() {
        if (this.elements.scrollBottomFab) {
            this.elements.scrollBottomFab.style.display = 'flex';
        }
    }

    /**
     * Hide scroll to bottom FAB
     * @private
     */
    _hideScrollFab() {
        if (this.elements.scrollBottomFab) {
            this.elements.scrollBottomFab.style.display = 'none';
        }
        // Reset new messages badge
        if (this.elements.newMessagesBadge) {
            this.elements.newMessagesBadge.style.display = 'none';
            this.elements.newMessagesBadge.textContent = '0';
        }
        this._newMessagesCount = 0;
    }


    /**
     * Send a message
     * @private
     */
    _sendMessage() {
        const text = this.elements.chatInput?.value?.trim() || '';

        // Check for media preview from inline bar
        const mediaUrl = this.elements.mediaPreviewBar?.dataset.mediaUrl || null;
        const isGif = this.elements.mediaPreviewBar?.dataset.isGif === 'true';

        // Must have either text or media
        if (!text && !mediaUrl) return;

        if (text.length > 500) {
            this._showNotification('Message too long (max 500 characters)', 'error');
            return;
        }

        // Sent now, or queued and sent by the API as soon as it reconnects
        const sent = this.communityAPI.sendMessage(text, {
            imageUrl: isGif ? null : mediaUrl,
            gifUrl: isGif ? mediaUrl : null,
            replyToId: this._replyTo?.id || null
        });

        // Clear either way: a queued message is on its way, and pressing
        // Send again would post it twice
        this._composer?.reset();
        this._removeMediaPreview();
        this._clearReplyTo();
        if (sent) {
            this._scrollToBottom();
        } else {
            this._showNotification('Not connected. Your message will be sent when the chat reconnects.', 'warning');
        }
    }


    /**
     * Render a single message
     * @private
     * @param {Object} message
     * @param {{ first?: boolean, last?: boolean }} [group] - place in a run of messages
     * @returns {HTMLElement}
     */
    _renderMessage(message, { first = true, last = true } = {}) {
        const user = this.authManager?.getUser();
        const isOwnMessage = message.user_id === user?.user_id;
        const username = message.username || 'Anonymous';
        const userId = message.user_id || '';

        const messageEl = document.createElement('div');
        messageEl.className = 'chat-message';
        messageEl.classList.toggle('own-message', isOwnMessage);
        messageEl.classList.toggle('is-first', first);
        messageEl.classList.toggle('is-last', last);
        messageEl.dataset.msgId = message.id;

        messageEl.appendChild(this._buildMessageAvatar(message, username, userId));
        messageEl.appendChild(this._buildMessageBubble(message, username));
        messageEl.appendChild(buildActionBar({ canEdit: isOwnMessage && Boolean(message.text), canCopy: Boolean(message.text) }));
        this._bindMessageEvents(messageEl);

        return messageEl;
    }

    _buildMessageAvatar(message, username, userId) {
        const steemAvatarUrl = `https://steemitimages.com/u/${encodeURIComponent(message.username || 'anonymous')}/avatar/small`;

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'message-avatar message-avatar--clickable';
        avatarDiv.dataset.userId = userId;
        avatarDiv.setAttribute('role', 'link');
        avatarDiv.setAttribute('tabindex', '0');
        avatarDiv.setAttribute('aria-label', `View profile of ${username}`);

        const avatarImg = document.createElement('img');
        avatarImg.src = steemAvatarUrl;
        avatarImg.alt = username;
        avatarDiv.appendChild(avatarImg);

        const avatarTooltip = document.createElement('span');
        avatarTooltip.className = 'message-avatar-tooltip';
        avatarTooltip.textContent = username;
        avatarDiv.appendChild(avatarTooltip);

        return avatarDiv;
    }


    _buildMessageBubble(message, username) {
        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';

        const header = document.createElement('div');
        header.className = 'message-header';
        const usernameSpan = document.createElement('span');
        usernameSpan.className = 'message-username';
        usernameSpan.textContent = username;
        header.appendChild(usernameSpan);
        bubble.appendChild(header);

        const replyQuote = this._buildReplyQuote(message);
        if (replyQuote) bubble.appendChild(replyQuote);

        if (message.text) {
            const textDiv = document.createElement('div');
            textDiv.className = 'message-text';
            bubble.appendChild(fillMessageText(textDiv, message.text));
        }

        for (const [url, className, alt] of [[message.image_url, 'message-image', 'Shared image'], [message.gif_url, 'message-gif', 'GIF']]) {
            if (!url) continue;
            const img = document.createElement('img');
            img.className = className;
            img.src = url;
            img.alt = alt;
            img.loading = 'lazy';
            img.dataset.lightbox = 'true';
            bubble.appendChild(img);
        }

        bubble.appendChild(this._buildMessageFooter(message));
        return bubble;
    }


    _buildReplyQuote(message) {
        if (!message.reply_to_id || !message.reply_to_username) return null;

        const replyQuote = document.createElement('button');
        replyQuote.type = 'button';
        replyQuote.className = 'reply-quote';
        replyQuote.dataset.replyTo = message.reply_to_id;
        replyQuote.title = 'Show the original message';

        const replyQuoteUsername = document.createElement('span');
        replyQuoteUsername.className = 'reply-quote-username';
        replyQuoteUsername.textContent = message.reply_to_username;
        replyQuote.appendChild(replyQuoteUsername);

        const plain = toPlainText(message.reply_to_text || '');
        if (plain) {
            const replyQuoteText = document.createElement('span');
            replyQuoteText.className = 'reply-quote-text';
            replyQuoteText.textContent = clip(plain);
            replyQuote.appendChild(replyQuoteText);
        }

        return replyQuote;
    }


    _buildMessageFooter(message) {
        const footer = document.createElement('div');
        footer.className = 'message-footer';

        if (message.is_edited) {
            footer.appendChild(this._buildEditedLabel());
        }
        footer.appendChild(buildTimeLabel('message-time', message.timestamp || message.created_at));
        return footer;
    }

    _buildEditedLabel() {
        const editedSpan = document.createElement('span');
        editedSpan.className = 'message-edited-label';
        editedSpan.textContent = 'edited';
        return editedSpan;
    }


    _bindMessageEvents(messageEl) {
        const avatarEl = messageEl.querySelector('.message-avatar--clickable');
        if (avatarEl) {
            this._bindAvatarNavigation(avatarEl);
        }

        const images = messageEl.querySelectorAll('[data-lightbox="true"]');
        images.forEach(img => {
            img.addEventListener('click', () => this._openLightbox(img.src));
        });
    }

    /**
     * Reply / Edit / Copy chosen on a message.
     * @private
     * @param {string} action
     * @param {HTMLElement} item - the .chat-message element
     */
    _onMessageAction(action, item) {
        const message = this.messages.find(m => String(m.id) === item.dataset.msgId);
        if (!message) return;
        if (action === 'reply') {
            this._setReplyTo({ id: message.id, username: message.username || 'Anonymous', text: message.text || '' });
        } else if (action === 'edit') {
            this._startEditMessage(item, message.id);
        } else if (action === 'copy') {
            void copyText(message.text || '').then((ok) => {
                this._showNotification(ok ? 'Copied' : 'Could not copy', ok ? 'info' : 'error');
            });
        }
    }

    // ========================================================================
    // Reply-to
    // ========================================================================


    _setReplyTo({ id, username, text }) {
        this._replyTo = { id, username, text };
        if (this.elements.replyPreviewUsername) {
            this.elements.replyPreviewUsername.textContent = username;
        }
        if (this.elements.replyPreviewText) {
            this.elements.replyPreviewText.textContent = clip(toPlainText(text));
        }
        if (this.elements.replyPreviewBar) {
            this.elements.replyPreviewBar.style.display = 'flex';
        }
        this.elements.chatInput?.focus();
    }

    _clearReplyTo() {
        this._replyTo = null;
        if (this.elements.replyPreviewBar) {
            this.elements.replyPreviewBar.style.display = 'none';
        }
    }

    // ========================================================================
    // Message Editing
    // ========================================================================


    /**
     * A moderator removed a message: drop it and lay the chat out again,
     * so runs and day dividers stay right. The reading position is kept.
     * @private
     * @param {{ message_id: string }} data
     */
    _handleMessageDeleted(data) {
        const { message_id } = data;
        this.messages = this.messages.filter(m => m.id !== message_id);

        if (this._editingMessageId === message_id) {
            this._finishEditUI();
        }

        const area = this.elements.chatMessagesArea;
        const scrollTop = area?.scrollTop ?? 0;
        this._renderAllMessages({ keepScroll: true });
        if (area) area.scrollTop = scrollTop;
    }


    /**
     * Handle a message_edited broadcast from the server.
     * Updates the in-memory array and the live DOM element for all clients.
     * @private
     * @param {{ message_id: string, text: string, is_edited: boolean, edited_at: number }} data
     */
    _handleMessageEdited(data) {
        const { message_id, text, is_edited, edited_at } = data;

        const msg = this.messages.find(m => m.id === message_id);
        if (msg) {
            Object.assign(msg, { text, is_edited, edited_at });
        }

        // The textarea has replaced .message-text: put the text back first
        if (this._editingMessageId === message_id) {
            this._finishEditUI();
        }

        const msgEl = this.elements.chatMessages?.querySelector(`[data-msg-id="${CSS.escape(message_id)}"]`);
        if (!msgEl) return;

        const textEl = msgEl.querySelector('.message-text');
        if (textEl) fillMessageText(textEl, text);

        const footer = msgEl.querySelector('.message-footer');
        if (is_edited && footer && !footer.querySelector('.message-edited-label')) {
            footer.prepend(this._buildEditedLabel());
        }
    }


    /**
     * Enter edit mode for a message bubble: the markdown as typed, in a textarea.
     * @private
     * @param {HTMLElement} messageEl
     * @param {string} messageId
     */
    _startEditMessage(messageEl, messageId) {
        if (this._editingMessageId) {
            this._cancelEdit();
        }
        const message = this.messages.find(m => m.id === messageId);
        const bubble = messageEl.querySelector('.message-bubble');
        const textEl = bubble?.querySelector('.message-text');
        if (!message || !textEl) return;

        this._editingMessageId = messageId;
        this._editingOriginalText = message.text || '';
        this._editingElement = messageEl;
        messageEl.classList.add('is-editing');

        const textarea = document.createElement('textarea');
        textarea.className = 'message-edit-input';
        textarea.value = this._editingOriginalText;
        textarea.maxLength = 500;
        textarea.rows = Math.min(5, Math.max(1, Math.ceil(textarea.value.length / 40)));
        textEl.replaceWith(textarea);
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);

        const actions = document.createElement('div');
        actions.className = 'message-edit-actions';
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'message-edit-save';
        saveBtn.textContent = 'Save';
        saveBtn.addEventListener('click', () => this._submitEditMessage(messageId, textarea.value));
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'message-edit-cancel';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', () => this._cancelEdit());
        actions.append(saveBtn, cancelBtn);
        bubble.querySelector('.message-footer')?.prepend(actions);
        bubble.classList.add('message-bubble--editing');

        // Enter saves on a computer, Escape cancels
        textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                this._cancelEdit();
            } else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !isTouchUi()) {
                e.preventDefault();
                this._submitEditMessage(messageId, textarea.value);
            }
        });
    }

    /**
     * Submit an edited message to the server.
     * The UI update is deferred to _handleMessageEdited (server echo).
     * @private
     * @param {string} messageId
     * @param {string} newText
     */
    _submitEditMessage(messageId, newText) {
        const trimmed = newText.trim();

        if (!trimmed) {
            this._showNotification('Message cannot be empty', 'error');
            return;
        }
        if (trimmed.length > 500) {
            this._showNotification('Message too long (max 500 characters)', 'error');
            return;
        }
        if (trimmed === this._editingOriginalText) {
            this._cancelEdit();
            return;
        }

        this.communityAPI.sendEditMessage(messageId, trimmed);
        // UI will update via _handleMessageEdited broadcast from server
    }

    /**
     * Cancel the current in-progress edit and restore the original UI.
     * @private
     */
    _cancelEdit() {
        if (!this._editingMessageId) return;
        this._finishEditUI();
    }


    /**
     * Leave edit mode, showing the message as it now is.
     * @private
     */
    _finishEditUI() {
        const messageEl = this._editingElement;
        const message = this.messages.find(m => m.id === this._editingMessageId);

        this._editingMessageId = null;
        this._editingOriginalText = null;
        this._editingElement = null;

        if (!messageEl) return;
        messageEl.classList.remove('is-editing');

        const bubble = messageEl.querySelector('.message-bubble');
        const textarea = bubble?.querySelector('.message-edit-input');
        if (textarea) {
            const textEl = document.createElement('div');
            textEl.className = 'message-text';
            textarea.replaceWith(fillMessageText(textEl, message?.text || ''));
        }
        bubble?.querySelector('.message-edit-actions')?.remove();
        bubble?.classList.remove('message-bubble--editing');
    }


    /**
     * Open image lightbox
     * @private
     * @param {string} imageUrl
     */
    _openLightbox(imageUrl) {
        document.querySelector('.image-lightbox')?.remove();

        const lightbox = document.createElement('div');
        lightbox.className = 'image-lightbox active';

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'image-lightbox-close';
        closeBtn.title = 'Close';
        closeBtn.setAttribute('aria-label', 'Close');
        closeBtn.textContent = '✕';
        lightbox.appendChild(closeBtn);

        const lbImg = document.createElement('img');
        lbImg.src = imageUrl;
        lbImg.alt = 'Full size image';
        lightbox.appendChild(lbImg);

        const close = () => {
            lightbox.remove();
            document.removeEventListener('keydown', handleEsc);
        };
        const handleEsc = (e) => {
            if (e.key === 'Escape') close();
        };
        lightbox.addEventListener('click', (e) => {
            if (e.target === lightbox || e.target === closeBtn) close();
        });
        document.addEventListener('keydown', handleEsc);
        document.body.appendChild(lightbox);
    }


    /**
     * Render all messages, with day dividers and runs
     * @private
     * @param {{ keepScroll?: boolean }} [options] - leave the scroll position alone
     */
    _renderAllMessages({ keepScroll = false } = {}) {
        if (!this.elements.chatMessages) return;

        const fragment = document.createDocumentFragment();
        for (const item of buildTimeline(this.messages.map(toEntry))) {
            fragment.appendChild(item.kind === 'day'
                ? buildDayDivider(item.label)
                : this._renderMessage(this.messages[item.index], item));
        }
        this.elements.chatMessages.replaceChildren(fragment);

        if (!keepScroll) {
            requestAnimationFrame(() => this._scrollToBottom());
        }
    }


    /**
     * Show empty state when no messages
     * @private
     */
    _showEmptyState() {
        if (!this.elements.chatMessages) return;

        const emptyState = document.createElement('div');
        emptyState.className = 'chat-empty-state';

        const emptyTitle = document.createElement('h3');
        emptyTitle.textContent = 'No messages yet';
        emptyState.appendChild(emptyTitle);

        const emptyDesc = document.createElement('p');
        emptyDesc.textContent = 'Be the first to say hello to the community!';
        emptyState.appendChild(emptyDesc);

        this.elements.chatMessages.replaceChildren(emptyState);
    }

    /**
     * Bind click and keyboard navigation to an avatar element.
     * Navigates to the user's public profile.
     * @private
     * @param {HTMLElement} avatarEl - The avatar container with data-user-id
     */
    _bindAvatarNavigation(avatarEl) {
        const userId = avatarEl.dataset.userId;
        if (!userId) {
            return;
        }

        const navigate = () => {
            globalThis.location.hash = `#/user/${encodeURIComponent(userId)}`;
        };

        avatarEl.addEventListener('click', navigate);
        avatarEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigate();
            }
        });
    }

    /**
     * Handle image upload
     * @private
     */
    _handleImageUpload() {
        this._openMediaPicker('image/*', 'image');
    }

    /**
     * Handle GIF upload
     * @private
     */
    _handleGifUpload() {
        this._openMediaPicker('image/gif', 'gif');
    }

    /**
     * Open media file picker
     * @private
     * @param {string} accept - File types to accept
     * @param {string} type - 'image' or 'gif'
     */
    _openMediaPicker(accept, type) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        input.style.display = 'none';

        input.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            // Check file size (max 5MB)
            if (file.size > 5 * 1024 * 1024) {
                this._showNotification('File too large (max 5MB)', 'error');
                input.remove();
                return;
            }

            // Show loading
            this._showNotification(`Uploading ${type}...`, 'info');
            this.elements.sendBtn.disabled = true;

            try {
                const result = await this.communityAPI.uploadMedia(file);

                if (result.success) {
                    this._showMediaPreview(result.url, file.name, result.is_gif);
                } else {
                    this._showNotification(result.error || 'Upload failed', 'error');
                }
            } catch (error) {
                console.error('Upload error:', error);
                this._showNotification('Failed to upload file', 'error');
            } finally {
                this.elements.sendBtn.disabled = false;
                input.remove();
            }
        });

        document.body.appendChild(input);
        input.click();
    }

    /**
     * Show media preview before sending
     * @private
     * @param {string} url
     * @param {string} filename
     * @param {boolean} isGif
     */
    _showMediaPreview(url, filename, isGif = false) {
        // Use the inline preview bar from HTML
        if (this.elements.mediaPreviewBar) {
            this.elements.mediaPreviewBar.style.display = 'flex';
            this.elements.mediaPreviewBar.dataset.mediaUrl = url;
            this.elements.mediaPreviewBar.dataset.isGif = isGif;

            if (this.elements.mediaPreviewImg) {
                this.elements.mediaPreviewImg.src = url;
            }
            if (this.elements.mediaPreviewName) {
                this.elements.mediaPreviewName.textContent = filename;
            }
        }

        this.elements.chatInput?.focus();
    }

    /**
     * Remove media preview
     * @private
     */
    _removeMediaPreview() {
        if (this.elements.mediaPreviewBar) {
            this.elements.mediaPreviewBar.style.display = 'none';
            this.elements.mediaPreviewBar.dataset.mediaUrl = '';
            this.elements.mediaPreviewBar.dataset.isGif = '';

            if (this.elements.mediaPreviewImg) {
                this.elements.mediaPreviewImg.src = '';
            }
            if (this.elements.mediaPreviewName) {
                this.elements.mediaPreviewName.textContent = '';
            }
        }
    }


    /**
     * A short line above the typing box
     * @private
     * @param {string} message
     * @param {string} type - 'info', 'success', 'warning', 'error'
     */
    _showNotification(message, type = 'info') {
        const tone = type === 'error' || type === 'warning' ? 'error' : 'info';
        showChatNotice(this.elements.chatWrapper, message, tone);
    }

    // ========================================================================
    // Section Switching (Chat / Stats)
    // ========================================================================

    /**
     * Show a notification dot on the Chat tab when user is on another tab
     * @private
     */
    _showChatTabBadge() {
        const chatTab = this.container?.querySelector('.community-nav-tab[data-section="chat"]');
        if (!chatTab || chatTab.querySelector('.chat-tab-badge')) return;
        const dot = document.createElement('span');
        dot.className = 'chat-tab-badge';
        chatTab.appendChild(dot);
    }

    /**
     * Remove the Chat tab notification dot
     * @private
     */
    _hideChatTabBadge() {
        this.container?.querySelectorAll('.chat-tab-badge').forEach(b => b.remove());
    }

    /**
     * Show a notification dot on the Messages tab when user is on another tab
     * @private
     */
    _showMessagesTabBadge(count) {
        const msgTab = this.container?.querySelector('.community-nav-tab[data-section="messages"]');
        if (!msgTab) return;
        let badge = msgTab.querySelector('.messages-tab-badge');
        if (badge) {
            if (count != null) badge.textContent = count > 99 ? '99+' : String(count);
            return;
        }
        badge = document.createElement('span');
        badge.className = 'messages-tab-badge';
        let badgeText = '';
        if (count != null && count > 0) {
            badgeText = count > 99 ? '99+' : String(count);
        }
        badge.textContent = badgeText;
        msgTab.appendChild(badge);
    }

    /**
     * Remove the Messages tab notification dot
     * @private
     */
    _hideMessagesTabBadge() {
        this.container?.querySelectorAll('.messages-tab-badge').forEach(b => b.remove());
    }

    /**
     * Switch between chat, stats, and messages sections
     * @param {string} section - 'chat', 'stats', or 'messages'
     * @private
     */
    _switchSection(section) {
        this.currentSection = section;

        // Persist choice for navigation back
        sessionStorage.setItem('community_active_tab', section);

        // Update tab active state
        this.elements.navTabs?.forEach(tab => {
            tab.classList.toggle('active', tab.dataset.section === section);
        });

        // Toggle section visibility
        if (this.elements.chatSection) {
            this.elements.chatSection.classList.toggle('active', section === 'chat');
        }
        if (this.elements.statsSection) {
            this.elements.statsSection.classList.toggle('active', section === 'stats');
        }
        if (this.elements.messagesSection) {
            this.elements.messagesSection.classList.toggle('active', section === 'messages');
        }

        // Lazy-load stats on first switch
        if (section === 'stats' && !this.statsLoaded) {
            void this._initStats();
        }

        // Lazy-load private messages on first switch
        if (section === 'messages' && !this.messagesLoaded) {
            void this._initPrivateMessages();
        }

        // Switching to messages → clear messages tab badge; an open conversation is read now
        if (section === 'messages') {
            this._hideMessagesTabBadge();
            this.privateMessageManager?.onShown();
        }

        // Switching to chat → clear the tab badge and mark messages as seen
        if (section === 'chat') {
            this.clearChatBadgeAndUpdateLastSeen();
        }

    }

    clearChatBadgeAndUpdateLastSeen() {
        this._hideChatTabBadge();
        const latest = this.messages.length > 0 ? this.messages.at(-1) : null;
        if (latest?.id) {
            localStorage.setItem('community_last_seen_msg', latest.id);
            if (getCommunityWS()) {
                getCommunityWS()._lastKnownMsgId = latest.id;
            }
        }
        removeCommunityBadge();
    }

    /**
     * Initialize private messages (lazy, first time only)
     * @private
     */
    async _initPrivateMessages() {
        if (this.messagesLoaded) return;
        this.messagesLoaded = true;

        try {
            this.privateMessageManager = new PrivateMessageManager(this.elements.messagesSection);
            await this.privateMessageManager.init();
        } catch (err) {
            console.error('Failed to initialize private messages:', err);

            if (this.elements.messagesSection) {
                this.elements.messagesSection.replaceChildren(
                    this._buildErrorBlock('Failed to load private messages.')
                );
            }
        }
    }

    /**
     * Initialize the stats renderer (lazy, first time only)
     * @private
     */
    async _initStats() {
        if (this.statsLoaded) return;
        this.statsLoaded = true;

        try {
            this.statsRenderer = new CommunityStatsRenderer();
            await this.statsRenderer.mount(this.elements.statsSection);
        } catch (err) {
            console.error('Failed to initialize community stats:', err);
            if (this.elements.statsSection) {
                this.elements.statsSection.replaceChildren(
                    this._buildErrorBlock('Failed to load community stats.')
                );
            }
        }
    }


    /**
     * Build a DOM error block element
     * @private
     * @param {string} text
     * @returns {HTMLElement}
     */
    _buildErrorBlock(text) {
        const wrapper = document.createElement('div');
        wrapper.className = 'cs-error';

        const p = document.createElement('p');
        p.textContent = text;
        wrapper.appendChild(p);

        return wrapper;
    }

    /**
     * Cleanup and destroy manager
     */
    destroy() {

        // Hand the WebSocket back to the global nav notifier instead of
        // disconnecting it, so we keep receiving messages for the badge.
        if (this.communityAPI) {
            if (this._ownsWS) {
                // Rare fallback path – we created the WS ourselves
                this.communityAPI.disconnect();
                // Clear the global reference so bootCommunityWS can create a fresh one
                if (getCommunityWS() === this.communityAPI) {
                    setCommunityWS(null);
                }
                // Schedule a global WS boot so badge notifications resume
                setTimeout(() => {
                    if (!getCurrentCommunityManager()) {
                        void bootCommunityWS();
                    }
                }, 100);
            } else {
                // Restore lightweight nav handlers (badge-only)
                installNavCommunityHandlers();
            }
            this.communityAPI = null;
        }

        // Typing box listeners live on the template, which stays; the action and emoji listeners go
        this._messageActions?.destroy();
        this._emojiPicker?.close();
        this._messageActions = null;
        this._emojiPicker = null;
        this._composer = null;

        // Destroy scroll manager
        if (this.scrollManager) {
            this.scrollManager.destroy();
            this.scrollManager = null;
        }

        // Destroy stats renderer
        if (this.statsRenderer) {
            this.statsRenderer.destroy();
            this.statsRenderer = null;
        }

        // Destroy private message manager
        if (this.privateMessageManager) {
            this.privateMessageManager.destroy();
            this.privateMessageManager = null;
        }

        // Remove PM notification listener
        if (this._boundHandlers.onPMNotification) {
            globalThis.removeEventListener('pm:notification', this._boundHandlers.onPMNotification);
        }

        // Clear state
        this.messages = [];
        this.isInitialized = false;
        this.statsLoaded = false;
        this.messagesLoaded = false;
        this.elements = {};
    }
}

export default CommunityManager;
