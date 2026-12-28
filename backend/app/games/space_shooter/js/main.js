import Game from './Game.obf.js';
/**
 * Main entry point
 */

// Track if game session has been started
let sessionStarted = false;
let platformBalance = 0;
const CONTINUE_COST = 50;
const BALANCE_TIMEOUT_MS = 5000;
const BALANCE_RETRY_MS = [1000, 2000, 4000, 8000, 15000, 30000];
let balanceKnown = false;
let balanceRetryTimer = null;

// Get parent origin for secure postMessage
function getParentOrigin() {
    try {
        if (document.referrer) {
            return new URL(document.referrer).origin;
        }
    } catch (e) {
        console.warn('[main] Could not determine parent origin:', e);
    }
    return null;
}
const parentOrigin = getParentOrigin();

// Load user's coin balance. null means "could not be read", which is not the same as 0 coins
async function loadUserBalance() {
    let userId = globalThis.platformConfig?.userId;
    
    if (!userId && typeof PlatformSDK !== 'undefined' && typeof PlatformSDK.getConfig === 'function') {
        userId = PlatformSDK.getConfig()?.userId;
    }

    // The platform answered and nobody is signed in: there are no coins to wait for
    if (!userId) return globalThis.platformConfig ? 0 : null;

    try {
        const response = await fetch(`/api/coins/${userId}/balance`, {
            credentials: 'include',
            signal: AbortSignal.timeout(BALANCE_TIMEOUT_MS)
        });
        if (!response.ok) return null;
        const data = await response.json();
        return Number.isFinite(data.balance) ? data.balance : null;
    } catch (e) {
        console.error('Failed to load balance:', e);
        return null;
    }
}

// Initialize Platform SDK
async function initSDK() {
    if (typeof PlatformSDK !== 'undefined') {
        try {
            await PlatformSDK.init({
                onStart: () => { },
                onPause: () => {
                    if (globalThis.game?.state === 'playing') {
                        globalThis.game.togglePause();
                    }
                },
                onResume: () => {
                    if (globalThis.game?.state === 'paused') {
                        globalThis.game.togglePause();
                    }
                }
            });

        } catch (error) {
            console.error('⚠️ Failed to initialize Platform SDK:', error);
        }
    }
}

// Start game session (call when actual gameplay begins)
function startGameSession() {
    if (sessionStarted) return;
    sessionStarted = true;
    
    if (typeof PlatformSDK !== 'undefined' && parentOrigin) {
        try {
            window.parent.postMessage({
                type: 'gameStarted',
                payload: {},
                timestamp: Date.now(),
                protocolVersion: '1.0.0'
            }, parentOrigin);

        } catch (error) {
            console.error('⚠️ Failed to start game session:', error);
        }
    }
}

// Send score to platform (call on game over)
function sendScoreToPlatform(finalScore, extraData = {}) {
    if (typeof PlatformSDK !== 'undefined') {
        try {
            PlatformSDK.gameOver(finalScore, {
                extra_data: {
                    level: globalThis.game?.level || 1,
                    wave: globalThis.game?.waveNumber || 0,
                    ...extraData
                }
            });

        } catch (error) {
            console.error('⚠️ Failed to send score:', error);
        }
    }
    // Reset session for next game
    sessionStarted = false;
}

// Show XP banner (exposed globally for platform)
function showXPBanner(xpAmount, extraData = null) {
    if (globalThis.game && typeof globalThis.game.showXPBanner === 'function') {
        globalThis.game.showXPBanner(xpAmount, extraData);
    }
}

// Show stats banner (exposed globally for platform)
function showStatsBanner(stats) {
    if (globalThis.game && typeof globalThis.game.showStatsBanner === 'function') {
        globalThis.game.showStatsBanner(stats);
    }
}

// Show level up notification (exposed globally for platform)
function showLevelUpNotification(levelUpData) {
    if (globalThis.game && typeof globalThis.game.showLevelUpNotification === 'function') {
        globalThis.game.showLevelUpNotification(levelUpData);
    }
}

// Export functions for Game.js to use
globalThis.startGameSession = startGameSession;
globalThis.sendScoreToPlatform = sendScoreToPlatform;
globalThis.showXPBanner = showXPBanner;
globalThis.showStatsBanner = showStatsBanner;
globalThis.showLevelUpNotification = showLevelUpNotification;

// ========== CONTINUE SYSTEM ==========

async function handleContinueGame() {
    if (typeof PlatformSDK === 'undefined') return;

    if (platformBalance < CONTINUE_COST) {
        console.warn('[Space Shooter] Not enough coins to continue');
        return;
    }

    try {
        // Get userId
        let userId = null;
        if (globalThis.platformConfig?.userId) {
            userId = globalThis.platformConfig.userId;
        } else if (typeof PlatformSDK !== 'undefined' && PlatformSDK.getConfig && typeof PlatformSDK.getConfig === 'function') {
            const config = PlatformSDK.getConfig();
            if (config?.userId) {
                userId = config.userId;
            }
        }

        if (!userId) {
            console.error('[Space Shooter] No userId available for spending');
            return;
        }

        // Spend coins via platform API
        const response = await fetch(`/api/coins/${userId}/spend`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                amount: CONTINUE_COST,
                transaction_type: 'game_continue',
                source_id: 'space-shooter',
                description: `Space Shooter continue: ${CONTINUE_COST} coins`
            })
        });

        if (!response.ok) {
            console.error('[Space Shooter] Failed to spend coins:', response.status);
            return;
        }

        // Update balance
        platformBalance -= CONTINUE_COST;
        globalThis.platformBalance = platformBalance;

        // Reset session for new continue segment
        sessionStarted = false;

        // Resume game
        if (globalThis.game) {
            globalThis.game.resumeAfterContinue();
        }

    } catch (error) {
        console.error('[Space Shooter] Error during continue:', error);
    }
}

globalThis.handleContinueGame = handleContinueGame;

// ========== PRE-GAME SHOP SYSTEM ==========

const SHOP_UPGRADE_COST = 50;
const BALANCE_LOADING_TEXT = 'Loading your coins…';

async function handleShopUpgradePurchase(cost) {
    if (typeof PlatformSDK === 'undefined') return false;

    if (platformBalance < cost) {
        console.warn('[Space Shooter] Not enough coins for shop upgrade');
        return false;
    }

    try {
        let userId = null;
        if (globalThis.platformConfig?.userId) {
            userId = globalThis.platformConfig.userId;
        } else if (typeof PlatformSDK !== 'undefined' && PlatformSDK.getConfig && typeof PlatformSDK.getConfig === 'function') {
            const config = PlatformSDK.getConfig();
            if (config?.userId) {
                userId = config.userId;
            }
        }

        if (!userId) {
            console.error('[Space Shooter] No userId available for shop purchase');
            return false;
        }

        const response = await fetch(`/api/coins/${userId}/spend`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                amount: cost,
                transaction_type: 'pregame_upgrade',
                source_id: 'space-shooter',
                description: `Space Shooter pre-game upgrade: ${cost} coins`
            })
        });

        if (!response.ok) {
            console.error('[Space Shooter] Failed to spend coins for shop:', response.status);
            return false;
        }

        platformBalance -= cost;
        globalThis.platformBalance = platformBalance;
        return true;

    } catch (error) {
        console.error('[Space Shooter] Error during shop purchase:', error);
        return false;
    }
}

globalThis.handleShopUpgradePurchase = handleShopUpgradePurchase;

// Refresh balance from server (used before showing shop on restart).
// A failed read keeps the last known balance and tries again in the background.
async function refreshPlatformBalance(attempt = 0) {
    clearTimeout(balanceRetryTimer);
    const balance = await loadUserBalance();
    if (balance !== null) {
        platformBalance = balance;
        globalThis.platformBalance = balance;
        balanceKnown = true;
        return;
    }
    if (attempt < BALANCE_RETRY_MS.length) {
        clearTimeout(balanceRetryTimer);
        balanceRetryTimer = setTimeout(() => retryBalance(attempt + 1), BALANCE_RETRY_MS[attempt]);
    }
}

async function retryBalance(attempt) {
    const wasKnown = balanceKnown;
    await refreshPlatformBalance(attempt);
    // The shop or the continue button may be open with no balance: draw them again
    if (wasKnown || !balanceKnown) return;
    const game = globalThis.game;
    if (game?.state === 'shop') game.updateShopUI();
    else if (game?.state === 'gameover') game.updateContinueUI();
}

// Until the balance is read, the shop and the continue button must not say "0 coins"
function showUnknownBalance(game) {
    const updateShopUI = game.updateShopUI.bind(game);
    game.updateShopUI = () => {
        updateShopUI();
        if (balanceKnown) return;
        if (game.shopBalanceEl) game.shopBalanceEl.textContent = '…';
        const message = document.querySelector('#pregame-shop .shop-insufficient-msg');
        if (message) message.textContent = BALANCE_LOADING_TEXT;
    };
    const updateContinueUI = game.updateContinueUI.bind(game);
    game.updateContinueUI = async () => {
        await updateContinueUI();
        if (!balanceKnown && game.continueBalanceEl) game.continueBalanceEl.textContent = BALANCE_LOADING_TEXT;
    };
}

globalThis.refreshPlatformBalance = refreshPlatformBalance;

document.addEventListener('DOMContentLoaded', async () => {
    const canvas = document.getElementById('gameCanvas');
    const fullscreenBtn = document.getElementById('fullscreen-btn');
    
    if (!canvas) {
        console.error('Canvas element not found!');
        return;
    }
    
    // Initialize SDK first
    await initSDK();
    
    // Load user balance for continue system
    await refreshPlatformBalance();
    
    // Prevent default touch behaviors (exclude fullscreen button)
    document.body.addEventListener('touchstart', (e) => {
        if (e.target.closest('#game-container') && !e.target.closest('#fullscreen-btn')) {
            e.preventDefault();
        }
    }, { passive: false });
    
    document.body.addEventListener('touchmove', (e) => {
        if (e.target.closest('#game-container') && !e.target.closest('#fullscreen-btn')) {
            e.preventDefault();
        }
    }, { passive: false });
    
    // Initialize game
    const game = await Game.create(canvas);
    
    // Expose game instance for debugging
    globalThis.game = game;
    showUnknownBalance(game);
    
    // Fullscreen button - use click event (works for both mouse and touch)
    if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', toggleFullscreen);
    }

    // Update icon when fullscreen changes
    document.addEventListener('fullscreenchange', updateFullscreenIcon);
    document.addEventListener('webkitfullscreenchange', updateFullscreenIcon);
    document.addEventListener('mozfullscreenchange', updateFullscreenIcon);
    document.addEventListener('MSFullscreenChange', updateFullscreenIcon);

    updateFullscreenIcon();


});

// ===== FULLSCREEN FUNCTIONALITY =====
function toggleFullscreen() {
    // Prefer Platform SDK if available (works on iOS!)
    if (globalThis.PlatformSDK && typeof globalThis.PlatformSDK.toggleFullscreen === 'function') {
        globalThis.PlatformSDK.toggleFullscreen();
        return;
    }

    // Use game-container for Android compatibility
    const elem = document.getElementById('game-container') || document.documentElement;
    
    // iOS/iPadOS detection
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !globalThis.MSStream;
    const isIPadOS = navigator.userAgentData?.platform === 'macOS' && navigator.maxTouchPoints > 1;
    const fullscreenSupported = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    
    if ((isIOS || isIPadOS) && !fullscreenSupported) {
        // iOS doesn't support Fullscreen API - use CSS workaround
        toggleIOSFullscreen();
        return;
    }
    
    const fsElement = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;

    if (fsElement) {
        // Exit fullscreen
        exitFullscreen();
       
    } else {
         // Enter fullscreen
        const requestFs = elem.requestFullscreen || elem.webkitRequestFullscreen || elem.mozRequestFullScreen || elem.msRequestFullscreen;
        if (requestFs) {
            const promise = requestFs.call(elem);
            if (promise?.then) {
                promise.then(() => {
                    enterFullscreenMode();
                }).catch((err) => {
                    // Fallback to iOS method if native fails
                    toggleIOSFullscreen();
                });
            } else {
                document.body.classList.add('game-fullscreen');
                setTimeout(() => { try { globalThis.game?.resize(); } catch(e){
                    console.warn('Error resizing game after fullscreen change:', e);
                } }, 100);
            }
        } else {
            // Fallback to iOS method
            toggleIOSFullscreen();
        }
    }

    function enterFullscreenMode() {
        document.body.classList.add('game-fullscreen');
        setTimeout(() => {
            try { globalThis.game?.resize(); } catch (e) {
                console.warn('Error resizing game after fullscreen change:', e);
            }
        }, 100);
        updateFullscreenIcon();
    }

    function exitFullscreen() {
        const exitFs = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
        if (exitFs) {
            const promise = exitFs.call(document);
            if (promise?.then) {
                promise.then(() => {
                    document.body.classList.remove('game-fullscreen');
                    setTimeout(() => { try { globalThis.game?.resize(); } catch (e) { console.warn('Error resizing game after fullscreen change:', e); } }, 100);
                    updateFullscreenIcon();
                }).catch(() => { });
            } else {
                document.body.classList.remove('game-fullscreen');
                setTimeout(() => { try { globalThis.game?.resize(); } catch (e) { console.warn('Error resizing game after fullscreen change:', e); } }, 100);
            }
        }
    }
}

// iOS Fullscreen CSS workaround (since iOS Safari doesn't support Fullscreen API)
function toggleIOSFullscreen() {
    const isFullscreen = document.body.classList.contains('ios-game-fullscreen');
    
    if (isFullscreen) {
        // Exit fullscreen
        document.documentElement.classList.remove('ios-game-fullscreen');
        document.body.classList.remove('ios-game-fullscreen', 'game-fullscreen');
        document.body.style.overflow = '';
        const exitBtn = document.getElementById('ios-fs-exit');
        if (exitBtn) exitBtn.remove();
        updateFullscreenIcon();
        setTimeout(() => { try { globalThis.game?.resize(); } catch(e){ console.warn('Error resizing game after fullscreen change:', e); } }, 100);
    } else {
        // Enter fullscreen
        injectIOSFullscreenStyles();
        document.documentElement.classList.add('ios-game-fullscreen');
        document.body.classList.add('ios-game-fullscreen', 'game-fullscreen');
        document.body.style.overflow = 'hidden';
        createIOSExitButton();
        updateFullscreenIcon();
        // Scroll to hide address bar on iOS
        setTimeout(() => {
            window.scrollTo(0, 1);
            try { globalThis.game?.resize(); } catch(e){ console.warn('Error resizing game after fullscreen change:', e); }
        }, 100);
        // Try again after a short delay
        setTimeout(() => {
            window.scrollTo(0, 1);
        }, 300);
    }
}

function injectIOSFullscreenStyles() {
    if (document.getElementById('ios-fullscreen-styles')) return;
    const style = document.createElement('style');
    style.id = 'ios-fullscreen-styles';
    style.textContent = `
        html.ios-game-fullscreen,
        html.ios-game-fullscreen body {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            width: 100% !important;
            height: 100% !important;
            overflow: hidden !important;
            -webkit-overflow-scrolling: auto !important;
        }
        html.ios-game-fullscreen body {
            min-height: 100vh !important;
            min-height: 100dvh !important;
            min-height: -webkit-fill-available !important;
        }
        .ios-game-fullscreen #game-container {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            height: 100dvh !important;
            height: -webkit-fill-available !important;
            z-index: 999999 !important;
            background: #000 !important;
        }
        .ios-game-fullscreen #gameCanvas {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            height: 100dvh !important;
            height: -webkit-fill-available !important;
        }
        .ios-game-fullscreen #fullscreen-btn {
            position: fixed !important;
            top: max(10px, env(safe-area-inset-top)) !important;
            right: max(10px, env(safe-area-inset-right)) !important;
            z-index: 9999998 !important;
        }
        .ios-game-fullscreen #touch-controls,
        .ios-game-fullscreen #start-screen,
        .ios-game-fullscreen #game-over-screen,
        .ios-game-fullscreen #settings-popup {
            z-index: 1000000 !important;
        }
        #ios-fs-exit {
            position: fixed !important;
            top: max(10px, env(safe-area-inset-top)) !important;
            right: max(60px, calc(env(safe-area-inset-right) + 50px)) !important;
            z-index: 9999999 !important;
            background: rgba(0,0,0,0.7) !important;
            color: white !important;
            border: none !important;
            border-radius: 50% !important;
            width: 44px !important;
            height: 44px !important;
            font-size: 24px !important;
            cursor: pointer !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            -webkit-tap-highlight-color: transparent;
        }
    `;
    document.head.appendChild(style);
}

function createIOSExitButton() {
    if (document.getElementById('ios-fs-exit')) return;
    const btn = document.createElement('button');
    btn.id = 'ios-fs-exit';
    btn.innerHTML = '✕';
    btn.setAttribute('aria-label', 'Exit fullscreen');
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleIOSFullscreen();
    });
    document.body.appendChild(btn);
}

function updateFullscreenIcon() {
    const btn = document.getElementById('fullscreen-btn');
    if (!btn) return;
    // Check both native fullscreen and iOS CSS fullscreen
    const isFs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || document.body.classList.contains('ios-game-fullscreen');
    btn.innerHTML = isFs
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>
         </svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
         </svg>`;
}
