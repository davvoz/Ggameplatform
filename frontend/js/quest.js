import AuthManager from './auth.js';
import { checkUnclaimedQuests } from './nav.js';
import { showLevelUpModal } from './levelUp/LevelUpDialog.js';
import { hasGame, matchesFilter, isReadyToClaim, xpToClaim, gameTitle, progressText, questPrizeChips, emptyFilterText } from './quests/questView.js';

/** game_id → title, for the game group headings; filled when the page loads */
let gameTitles = new Map();

async function loadGameTitles() {
    try {
        const { fetchGames } = await import('./api.js');
        const games = await fetchGames();
        return new Map(games.map(game => [game.game_id, game.title]));
    } catch {
        // headings fall back to the readable game id
        return new Map();
    }
}

/**
 * Mark the Claimable filter when rewards are waiting
 */
function highlightReadyFilter(quests) {
    const readyFilterBtn = document.querySelector('.quest-filter-btn[data-filter="ready"]');
    readyFilterBtn?.classList.toggle('has-unclaimed', quests.some(isReadyToClaim));
}

/**
 * Handle quest reward claim
 */
async function handleClaimReward(questId, userId) {
    const btn = document.querySelector(`[data-quest-id="${questId}"]`);
    const questCard = btn.closest('.quest-card');

    try {
        // Disable button
        btn.disabled = true;
        btn.classList.add('claiming');
        btn.innerHTML = '<span>Claiming...</span>';

        // Import claimQuestReward from api.js
        const { claimQuestReward } = await import('./api.js');
        const result = await claimQuestReward(questId, userId);



        btn.classList.remove('claiming');
        btn.innerHTML = '<span>Claimed!</span>';

        // Update user XP in header and AuthManager
        if (AuthManager) {
            const user = AuthManager.getUser();
            user.total_xp_earned = result.total_xp;
            AuthManager.setUser(user);
            
            // Update XP display in navigation by asking AuthManager to re-render
            const levelBadgeElement = document.getElementById('levelBadgeContainer');
            if (typeof AuthManager.updateUI === 'function') {
                // updateUI will fetch level info and re-render the badge properly
                AuthManager.updateUI().catch(() => {
                    if (levelBadgeElement) levelBadgeElement.textContent = `⭐ ${Math.floor(result.total_xp)} XP`;
                });
            } else if (levelBadgeElement) {
                levelBadgeElement.textContent = `⭐ ${Math.floor(result.total_xp)} XP`;
            }
        }

        // Check for level up and show the level-up modal
        if (result.level_up && result.level_info) {

            
            // Prepare level up data
            const levelUpData = {
                old_level: result.old_level,
                new_level: result.new_level,
                title: result.level_info.title,
                badge: result.level_info.badge,
                coins_awarded: result.level_up_coins || 0,
                is_milestone: result.level_info.is_milestone || false,
                description: result.level_info.description
            };
            
            // Show level up modal directly (compatible with how games show it)
            showLevelUpModal(levelUpData);
        }

        await reloadQuests(userId);
        checkUnclaimedQuests();

    } catch (error) {
        console.error('Error claiming reward:', error);
        btn.disabled = false;
        btn.classList.remove('claiming');
        btn.textContent = 'Failed, try again';

        // Show error message
        const errorMsg = document.createElement('div');
        errorMsg.className = 'error-message';
        errorMsg.textContent = error.message || 'Failed to claim reward';
        questCard.appendChild(errorMsg);

        setTimeout(() => {
            errorMsg.remove();
            btn.textContent = 'Claim reward';
        }, 3000);
    }
}

/**
 * Reload quests after claim
 */
async function reloadQuests(userId) {
    try {
        const { fetchUserQuests } = await import('./api.js');
        const quests = await fetchUserQuests(userId);



        // Update statistics
        const statistics = new QuestStatistics(quests);
        statistics.render();

        // Update ONLY questsList, not the whole quests container
        const questList = new QuestList(quests, userId);
        questList.render();

        // Reapply current filter
        const activeFilterBtn = document.querySelector('.quest-filter-btn.active');
        const currentFilter = activeFilterBtn ? activeFilterBtn.dataset.filter : 'all';
        const questsList = document.getElementById('questsList');
        if (questsList) {
            applyFilter(currentFilter, questsList);
        }
        
        // Update highlight on ready filter
        highlightReadyFilter(quests);
    } catch (error) {
        console.error('Error reloading quests:', error);
    }
}

function setupQuestFilters(quests) {
    const filterButtons = document.querySelectorAll('.quest-filter-btn');
    const questsList = document.getElementById('questsList');

    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class from all buttons
            filterButtons.forEach(b => b.classList.remove('active'));
            // Add active class to clicked button
            btn.classList.add('active');

            const filter = btn.dataset.filter;
            applyFilter(filter, questsList);
        });
    });

    // Automatically show platform quests on initial load
    applyFilter('platform', questsList);
    
    // Highlight "Da Claimare" filter if there are unclaimed rewards

    highlightReadyFilter(quests);

}

function applyFilter(filter, questsList) {
    const questCards = Array.from(questsList.querySelectorAll('.quest-card'));
    questsList.querySelector('.quests-empty-message')?.remove();

    const shownGames = new Set();
    questCards.forEach(card => {
        const shown = matchesFilter(filter, { status: card.dataset.questStatus, gameId: card.dataset.gameId });
        card.style.display = shown ? 'block' : 'none';
        if (shown) shownGames.add(card.dataset.gameId);
    });

    // Game headings: only under "games", and only over games with a card left
    questsList.querySelectorAll('.quest-group-title').forEach(heading => {
        heading.hidden = filter !== 'games' || !shownGames.has(heading.dataset.gameId);
    });

    if (shownGames.size === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'quests-empty-message';
        emptyMsg.innerHTML = `
            <div class="empty-text">${emptyFilterText(filter)}</div>
            <div class="empty-subtext">Keep playing to unlock new quests!</div>
        `;
        questsList.appendChild(emptyMsg);
    }
}

/**
 * Quest Renderer - Handles quest page rendering
 */
export class QuestRenderer {
    constructor() {
        this.appContainer = document.getElementById('app');
        this.user = null;
    }

    async render() {
        if (!this.validateAuthentication()) {
            return;
        }

        this.renderTemplate();
        await this.loadAndDisplayQuests();
        this.initScrollToTop();
    }

    validateAuthentication() {
        if (!AuthManager.isLoggedIn()) {
            this.renderLoginRequired();
            return false;
        }

        this.user = AuthManager.getUser();

        if (this.user.is_anonymous) {
            this.renderAnonymousWarning();
            return false;
        }

        return true;
    }

    renderLoginRequired() {
        this.appContainer.innerHTML = `
            <div class="lx-message">
                <h1 class="lx-message-title">Login required</h1>
                <p class="lx-message-text">You need to be logged in to view quests.</p>
                <a class="lx-message-btn" href="#/">Go to games</a>
            </div>
        `;
    }

    renderAnonymousWarning() {
        this.appContainer.innerHTML = `
            <div class="lx-message">
                <h1 class="lx-message-title">Quests not available</h1>
                <p class="lx-message-text">Quests are only available for registered users, not for anonymous players.
                    Log in with Steem Keychain to access quests and earn rewards.</p>
                <a class="lx-message-btn lx-message-btn--primary" href="/auth.html">Log in with Keychain</a>
            </div>
        `;
    }

    renderTemplate() {
        const template = document.getElementById('quests-template');
        const questsContent = template.content.cloneNode(true);

        this.appContainer.innerHTML = '';
        this.appContainer.appendChild(questsContent);
    }

    async loadAndDisplayQuests() {
        // Wait for DOM to be fully ready
        await this.waitForDOM();

        const questsList = document.getElementById('questsList');
        if (!questsList) {
            console.error('questsList element not found in DOM');
            return;
        }

        questsList.innerHTML = '<div class="loading">Loading quests...</div>';

        try {
            const { fetchUserQuests } = await import('./api.js');
            const [quests, titles] = await Promise.all([fetchUserQuests(this.user.user_id), loadGameTitles()]);
            gameTitles = titles;

            const statistics = new QuestStatistics(quests);
            statistics.render();

            const questList = new QuestList(quests, this.user.user_id);
            questList.render();


            setupQuestFilters(quests);

        } catch (error) {
            this.handleError(error);
        }
    }

    async waitForDOM() {
        // Wait multiple frames to ensure DOM is stable
        await new Promise(resolve => setTimeout(resolve, 0));
        await new Promise(resolve => requestAnimationFrame(resolve));
        await new Promise(resolve => requestAnimationFrame(resolve));
    }

    handleError(error) {
        console.error('Error loading quests:', error);
        console.error('Error stack:', error.stack);

        const questsList = document.getElementById('questsList');
        const errorMessage = '<div class="error-message">Failed to load quests. Please try again later.</div>';

        if (questsList) {
            questsList.innerHTML = errorMessage;
        } else {
            this.appContainer.innerHTML = errorMessage;
        }
    }

    /**
     * Initialize scroll-to-top button
     */
    initScrollToTop() {
        const scrollBtn = document.getElementById('scrollToTopQuests');
        if (!scrollBtn) {

            return;
        }
        
        const showThreshold = 300;
        
        const toggleVisibility = () => {
            if (window.scrollY > showThreshold) {
                scrollBtn.classList.add('visible');
            } else {
                scrollBtn.classList.remove('visible');
            }
        };
        
        window.addEventListener('scroll', toggleVisibility, { passive: true });
        
        scrollBtn.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
        
        // Initial check
        toggleVisibility();
    }
}
/**
 * Quest Statistics - Calculates and displays quest statistics
 */

class QuestStatistics {
    constructor(quests) {
        this.quests = quests;
        this.activeCount = 0;
        this.readyToClaimCount = 0;
        this.claimedCount = 0;
        this.xpToClaim = xpToClaim(quests);

        this.calculate();
    }

    calculate() {
        this.quests.forEach(quest => {
            const questState = new QuestState(quest);

            if (questState.isClaimed()) {
                this.claimedCount++;
            } else if (questState.isCompleted()) {
                this.readyToClaimCount++;
            } else {
                this.activeCount++;
            }
        });
    }

    render() {
        const values = {
            heroActiveCount: this.activeCount,
            heroReadyCount: this.readyToClaimCount,
            heroClaimedCount: this.claimedCount,
            heroXpToClaim: this.xpToClaim
        };
        for (const [id, value] of Object.entries(values)) {
            const el = document.getElementById(id);
            if (el) el.textContent = Math.floor(value).toLocaleString('en-US');
        }
    }
}
/**
 * Quest State - Encapsulates quest state logic
 */
class QuestState {
    constructor(quest) {
        this.quest = quest;
        this.progress = quest.progress || {};
    }

    isCompleted() {
        return this.progress.is_completed === true;
    }

    isClaimed() {
        return this.progress.is_claimed === true || this.progress.is_claimed === 1;
    }

    getCurrentProgress() {
        return this.progress.current_progress || 0;
    }

    getProgressPercent() {
        const current = this.getCurrentProgress();
        const target = this.quest.target_value;
        return Math.min((current / target) * 100, 100);
    }

    getClaimedDate() {
        return this.progress.claimed_at ? new Date(this.progress.claimed_at) : null;
    }
}
/**
 * Quest List - Renders list of quests
 */
class QuestList {
    constructor(quests, userId) {
        this.quests = this.sortQuests(quests);
        this.userId = userId;
        this.questsList = document.getElementById('questsList');
    }

    sortQuests(quests) {
        // Grouped by game (by title), platform quests last; then quest_type, then target_value
        return quests.sort((a, b) => {
            const gameIdA = a.config?.game_id || '';
            const gameIdB = b.config?.game_id || '';

            if (gameIdA !== gameIdB) {
                if (!gameIdA) return 1;
                if (!gameIdB) return -1;
                return gameTitle(gameIdA, gameTitles).localeCompare(gameTitle(gameIdB, gameTitles));
            }
            
            // If same game_id (or both platform), compare quest types
            if (a.quest_type !== b.quest_type) {
                return a.quest_type.localeCompare(b.quest_type);
            }
            
            // If same type, sort by target_value (ascending)
            return a.target_value - b.target_value;
        });
    }

    render() {
        if (!this.questsList) {
            console.error('questsList element not found');
            return;
        }

        this.questsList.innerHTML = '';

        if (this.quests.length === 0) {
            this.renderEmpty();
            return;
        }

        let previousGame = null;
        this.quests.forEach(quest => {
            const gameId = quest.config?.game_id ?? '';
            if (hasGame(gameId) && gameId !== previousGame) {
                this.questsList.appendChild(this.renderGroupTitle(gameId));
            }
            previousGame = gameId;
            const questCard = new QuestCard(quest, this.userId);
            this.questsList.appendChild(questCard.render());
        });

        this.attachClaimHandlers();
    }

    renderGroupTitle(gameId) {
        const heading = document.createElement('h2');
        heading.className = 'quest-group-title';
        heading.dataset.gameId = gameId;
        heading.textContent = gameTitle(gameId, gameTitles);
        heading.hidden = true;
        return heading;
    }

    renderEmpty() {
        this.questsList.innerHTML = '<p class="text-center">No quests available at the moment.</p>';
    }

    attachClaimHandlers() {
        document.querySelectorAll('.claim-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.preventDefault();
                const questId = Number.parseInt(btn.dataset.questId);
                await handleClaimReward(questId, this.userId);
            });
        });
    }
}
/**
 * Quest Card - Represents a single quest card
 */
class QuestCard {
    constructor(quest, userId) {
        this.quest = quest;
        this.userId = userId;
        this.state = new QuestState(quest);
    }

    render() {
        const questCard = document.createElement('div');
        questCard.className = 'quest-card';
        // Get game_id from config if it exists
        const gameId = this.quest.config?.game_id ?? '';
        questCard.dataset.gameId = gameId;
        questCard.innerHTML = this.buildHTML();

        this.applyStatusClass(questCard);

        return questCard;
    }

    buildHTML() {
        return `
            <div class="quest-header">
                <div class="quest-title-row">
                    <h3 class="quest-title">${this.quest.title}</h3>
                    ${this.renderStatusBadge()}
                </div>
                <p class="quest-description">${this.quest.description}</p>
            </div>
            <div class="quest-body">
                ${this.renderQuestInfo()}
                ${this.renderProgress()}
                ${this.renderRewards()}
                ${this.renderClaimButton()}
            </div>
        `;
    }

    renderStatusBadge() {
        if (this.state.isClaimed()) {
            return '<span class="quest-claimed-badge">Claimed</span>';
        }
        if (this.state.isCompleted()) {
            return '<span class="quest-ready-badge">Ready</span>';
        }
        return '';
    }

    renderQuestInfo() {
        const config = this.quest.config || {};
        const daily = config.reset_period === 'daily' || config.reset_on_complete;
        return daily ? '<div class="quest-info"><span class="quest-daily-badge">Daily</span></div>' : '';
    }

    renderProgress() {
        const current = this.state.getCurrentProgress();
        const target = this.quest.target_value;
        const percent = this.state.getProgressPercent();

        return `
            <div class="quest-progress">
                <div class="progress-info">
                    <span>${progressText(current, target)}</span>
                    <span>${percent.toFixed(0)}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${percent}%"></div>
                </div>
            </div>
        `;
    }

    renderRewards() {
        return `<div class="quest-rewards">${questPrizeChips(this.quest.xp_reward, this.quest.reward_coins)}</div>`;
    }

    renderClaimButton() {
        if (this.state.isClaimed()) {
            return '';
        }

        if (this.state.isCompleted()) {
            return `
                <button class="claim-btn" data-quest-id="${this.quest.quest_id}">Claim reward</button>
            `;
        }

        return '';
    }

    applyStatusClass(questCard) {
        if (this.state.isClaimed()) {
            questCard.classList.add('claimed');
            questCard.dataset.questStatus = 'claimed';
        } else if (this.state.isCompleted()) {
            questCard.classList.add('ready-to-claim');
            questCard.dataset.questStatus = 'ready';
        } else {
            questCard.dataset.questStatus = 'active';
        }
    }
}

// Listen for game session end events to refresh quest progress
globalThis.addEventListener('gameSessionEnded', async () => {

    
    // Only refresh if we're on the quests page
    const questsList = document.getElementById('questsList');
    if (!questsList) {
        return; // Not on quests page
    }
    
    // Get current user
    const user = AuthManager?.getUser();
    if (!user?.user_id) {
        return;
    }
    
    try {
        // Reload quests
        const { fetchUserQuests } = await import('./api.js');
        const quests = await fetchUserQuests(user.user_id);
        
        // Update statistics
        const statistics = new QuestStatistics(quests);
        statistics.render();
        
        // Update quest list
        const questList = new QuestList(quests, user.user_id);
        questList.render();
        
        // Reapply current filter
        const activeFilterBtn = document.querySelector('.quest-filter-btn.active');
        const currentFilter = activeFilterBtn ? activeFilterBtn.dataset.filter : 'all';
        applyFilter(currentFilter, questsList);
        
        // Update highlight on ready filter
        highlightReadyFilter(quests);
        

    } catch (error) {
        console.error('Error refreshing quest progress:', error);
    }
});
