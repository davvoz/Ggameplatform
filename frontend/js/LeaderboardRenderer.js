import { fetchGames,  getGamePreviewUrl } from './api.js';
import { steemAvatarService } from './SteemAvatarService.js';
import LeaderboardAPI from './LeaderboardAPI.js';
import { renderGameCarousel, initGameCarousel } from './GameCarousel.js';
import AuthManager from './auth.js';
import { renderRankRow, renderRankList, rewardChips, formatNumber, escapeHtml } from './leaderboard/rankList.js';
import { formatWeekSpan } from './home/weeklyClock.js';

// Module-level singleton
let leaderboardRenderer = null;

/**
 * Enhanced Leaderboard Renderer
 * Supports Weekly and All-Time leaderboards with rewards display
 */
class LeaderboardRenderer {
    /** @param {string|null} [preferredGameId] - game to open on (#/leaderboard/:id), if it is ranked */
    constructor(preferredGameId = null) {
        this.appContainer = document.getElementById('app');
        this.currentTab = 'weekly'; // 'weekly' or 'alltime' or 'winners'
        this.currentGameId = null; // null = global, string = specific game
        this.preferredGameId = preferredGameId;
        this.weekInfo = null;
        this.rewards = [];
        this.steemEnabled = false; // Whether current game has STEEM rewards enabled
        this.countdownInterval = null;
        this._delegationAttached = false;
        this._boundClickHandler = null;
        this.gameCarousel = null;
    }

    /**
     * Render the leaderboard page
     */
    async render() {
        this.showLoadingState();

        try {
            // Fetch initial data
            let games = await fetchGames();
            
            // Filter only ranked games and sort: STEEM rewards first, then alphabetically
            games = games
                .filter(g => g.status?.status_code === 'ranked')
                .sort((a, b) => {
                    // First priority: STEEM rewards enabled
                    if (a.steem_rewards_enabled !== b.steem_rewards_enabled) {
                        return b.steem_rewards_enabled - a.steem_rewards_enabled;
                    }
                    // Second priority: alphabetical order
                    return a.title.localeCompare(b.title);
                });
            
            // Store games for later use
            this.games = games;
            
            // The game asked for in the link, otherwise the first one
            if (games.length > 0) {
                const preferred = games.find(g => g.game_id === this.preferredGameId);
                this.currentGameId = (preferred || games[0]).game_id;
            }
            
            const [weekInfo, rewardsData] = await Promise.all([
                LeaderboardAPI.getWeekInfo(),
                LeaderboardAPI.getRewardsConfig(this.currentGameId)
            ]);

            this.weekInfo = weekInfo;
            this.rewards = rewardsData.rewards || [];
            this.steemEnabled = rewardsData.steem_rewards_enabled || false;
            
            // Render main UI
            this.renderMainUI(games);
            
            // Load initial leaderboard
            await this.loadLeaderboard();
            
            // Start countdown
            this.startCountdown();

        } catch (error) {
            console.error('Error loading leaderboards:', error);
            this.showErrorState();
        }
    }

    /**
     * Show loading state
     */
    showLoadingState() {
        this.appContainer.innerHTML = `
            <div class="leaderboard-page">
                <div class="loading">Loading leaderboards...</div>
            </div>
        `;
    }

    /**
     * Show error state
     */
    showErrorState() {
        this.appContainer.innerHTML = `
            <div class="leaderboard-page">
                <div class="error-message">
                    Failed to load leaderboards. Please try again later.
                </div>
            </div>
        `;
    }

    /**
     * Render main UI structure
     */
    renderMainUI(games) {
        this.appContainer.innerHTML = `
            <div class="leaderboard-page">
                <!-- Header -->
                <div class="leaderboard-header">
                    <h1>Leaderboards</h1>
                    <p class="leaderboard-subtitle">Compete for prizes every week</p>
                </div>

                <!-- Week Info & Countdown -->
                <div class="week-info-card">
                    <div class="week-dates">
                        <span class="week-label">This week</span>
                        <span class="week-range">${this.formatWeekRange()}</span>
                    </div>
                    <div class="week-countdown">
                        <span class="countdown-label">Ends in</span>
                        <span id="countdownTimer" class="countdown-value">--</span>
                    </div>
                </div>
                <!-- Game Filter -->
                <div class="game-selector">
                    ${renderGameCarousel(games, this.currentGameId, (game) => this.getGameThumbnailUrl(game))}
                </div>
                <!-- Tabs: Weekly / All-Time / Winners -->
                <div class="leaderboard-tabs">
                    <button class="tab-btn active" data-tab="weekly" data-action="switch-tab" data-tab-name="weekly">Weekly</button>
                    <button class="tab-btn" data-tab="alltime" data-action="switch-tab" data-tab-name="alltime">All-time</button>
                    <button class="tab-btn" data-tab="winners" data-action="switch-tab" data-tab-name="winners">Winners</button>
                </div>

                <!-- Leaderboard Content -->
                <div id="leaderboardContent" class="leaderboard-content">
                    <div class="loading">Loading...</div>
                </div>
            </div>
        `;
        
        // Attach click handlers to game cards
        this.attachGameCardHandlers();

        // Arrows + centering of the game carousel
        this.gameCarousel?.destroy();
        this.gameCarousel = initGameCarousel(this.appContainer);
    }

    /**
     * Thumbnail URL of a game for the selector
     */
    getGameThumbnailUrl(game) {
        return game.thumbnail
            ? getGamePreviewUrl(game.game_id, game.thumbnail)
            : './icons/icon-192x192.png';
    }

    /**
     * Attach click handlers to game cards
     */
    attachGameCardHandlers() {
        // Use event delegation on the app container
        this._attachEventDelegation();
    }

    /**
     * Attach event delegation for all leaderboard interactions
     * @private
     */
    _attachEventDelegation() {
        if (this._delegationAttached) return;
        this._delegationAttached = true;

        this._boundClickHandler = (e) => {
            const target = e.target.closest('[data-action]');
            if (!target) return;

            const action = target.dataset.action;

            switch (action) {
                case 'switch-tab':
                    this.switchTab(target.dataset.tabName);
                    break;
                case 'select-game':
                    this.selectGame(target.dataset.gameId);
                    break;
            }
        };

        this.appContainer.addEventListener('click', this._boundClickHandler);
    }

    /**
     * Select a game from the cards
     */
    async selectGame(gameId) {
        if (this.currentGameId === gameId) return;
        
        // Update visual state (and keep the selected game centered)
        this.gameCarousel?.select(gameId);
        
        // Call the existing change handler
        await this.onGameChange(gameId);
    }

    /**
     * Format week range display
     */
    formatWeekRange() {
        if (!this.weekInfo) return '--';
        return formatWeekSpan(this.weekInfo.week_start, this.weekInfo.week_end);
    }

    /**
     * Start countdown timer
     */
    startCountdown() {
        if (this.countdownInterval) clearInterval(this.countdownInterval);
        
        const updateCountdown = () => {
            if (!this.weekInfo) return;
            
            const timerElement = document.getElementById('countdownTimer');
            if (!timerElement) {
                // Element doesn't exist anymore, stop the interval
                if (this.countdownInterval) {
                    clearInterval(this.countdownInterval);
                    this.countdownInterval = null;
                }
                return;
            }
            
            const now = new Date();
            
            // Calculate next Monday at 00:00 UTC (when reset happens)
            const nextReset = new Date(now);
            nextReset.setUTCHours(0, 0, 0, 0);
            
            // Get days until next Monday (1 = Monday, 0 = Sunday)
            const currentDay = now.getUTCDay();
            const daysUntilMonday = currentDay === 0 ? 1 : (8 - currentDay);
            nextReset.setUTCDate(now.getUTCDate() + daysUntilMonday);
            
            const diff = nextReset - now;
            
            if (diff <= 0) {
                timerElement.textContent = '⏰ Resetting...';
                return;
            }
            
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            
            timerElement.textContent = `${days}d ${hours}h ${minutes}m`;
        };
        
        updateCountdown();
        this.countdownInterval = setInterval(updateCountdown, 60000); // Update every minute
    }

    /**
     * Switch between tabs
     */
    async switchTab(tab) {
        this.currentTab = tab;
        
        // Update active tab button
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });

        // Load appropriate content
        if (tab === 'winners') {
            await this.loadWinnersHistory();
        } else {
            await this.loadLeaderboard();
        }
    }

    /**
     * Handle game filter change
     */
    async onGameChange(gameId) {
        this.currentGameId = gameId || null;
        
        // Reload rewards for new game
        try {
            const rewardsData = await LeaderboardAPI.getRewardsConfig(this.currentGameId);
            this.rewards = rewardsData.rewards || [];
            this.steemEnabled = rewardsData.steem_rewards_enabled || false;
        } catch (error) {
            console.error('Error loading rewards:', error);
        }

        // Reload leaderboard
        if (this.currentTab === 'winners') {
            await this.loadWinnersHistory();
        } else {
            await this.loadLeaderboard();
        }
    }

    /**
     * Get the reward config for a given rank
     */
    getRewardForRank(rank) {
        if (!this.rewards || this.rewards.length === 0) return null;
        return this.rewards.find(r => rank >= r.rank_start && rank <= r.rank_end) || null;
    }

    /**
     * Prize chips of a weekly rank (STEEM only where the game pays it)
     */
    renderRankPrize(rank) {
        const reward = this.getRewardForRank(rank);
        if (!reward) return '';
        return rewardChips({ coins: reward.coin_reward, steem: this.steemEnabled ? reward.steem_reward : 0 });
    }

    /**
     * Load and render leaderboard
     */
    async loadLeaderboard() {
        const container = document.getElementById('leaderboardContent');
        container.innerHTML = '<div class="loading">Loading leaderboard...</div>';

        try {
            const data = this.currentTab === 'weekly'
                ? await LeaderboardAPI.getWeeklyLeaderboard(this.currentGameId, 50)
                : await LeaderboardAPI.getAllTimeLeaderboard(this.currentGameId, 50);

            if (!data.success || !data.leaderboard || data.leaderboard.length === 0) {
                container.innerHTML = this.renderEmptyRanking();
                return;
            }

            container.innerHTML = this.renderRanking(data.leaderboard);

        } catch (error) {
            console.error('Error loading leaderboard:', error);
            container.innerHTML = '<div class="error-message">Failed to load leaderboard</div>';
        }
    }

    /**
     * No scores yet: invite to play the selected game
     */
    renderEmptyRanking() {
        const game = this.games?.find(g => g.game_id === this.currentGameId);
        const when = this.currentTab === 'weekly' ? 'this week' : 'yet';
        const play = game
            ? `<a class="lx-empty-play" href="#/game/${encodeURIComponent(game.game_id)}">Play ${escapeHtml(game.title)}</a>`
            : '';
        return `
            <div class="empty-state">
                <p>No scores ${when}. Be the first to play!</p>
                ${play}
            </div>
        `;
    }

    /**
     * One row of a ranking, highlighted when it is the signed-in player
     * @param {Object} entry - leaderboard or winners entry
     * @param {string} details - HTML under the name
     */
    renderEntryRow(entry, details) {
        return renderRankRow({
            rank: entry.rank,
            name: entry.username,
            avatarHTML: steemAvatarService.renderAvatarImg(entry.steem_username || null, {
                size: 'small',
                cssClass: 'lx-rank-img',
                width: 36,
                height: 36
            }),
            score: entry.score ?? entry.total_score,
            userId: entry.user_id || '',
            isMe: Boolean(entry.user_id) && entry.user_id === AuthManager.getUser()?.user_id,
            details
        });
    }

    /**
     * Weekly or all-time ranking: games played (all games view) and weekly prizes under each name
     */
    renderRanking(entries) {
        const showGames = !this.currentGameId;
        const showPrizes = this.currentTab === 'weekly';
        const rows = entries.map(entry => {
            const games = showGames ? `<span class="lx-rank-games">${formatNumber(entry.games_played)} games</span>` : '';
            const prize = showPrizes ? this.renderRankPrize(entry.rank) : '';
            return this.renderEntryRow(entry, games + prize);
        });
        return renderRankList(rows);
    }

    /**
     * Load and render winners history
     */
    async loadWinnersHistory() {
        const container = document.getElementById('leaderboardContent');
        container.innerHTML = '<div class="loading">Loading winners history...</div>';

        try {
            const data = await LeaderboardAPI.getWinnersHistory(100, this.currentGameId);

            if (!data.success || !data.winners || data.winners.length === 0) {
                container.innerHTML = `
                    <div class="empty-state">
                        <p>No winners history yet.</p>
                    </div>
                `;
                return;
            }

            container.innerHTML = this.renderWinnersHistory(data.winners);

        } catch (error) {
            console.error('Error loading winners:', error);
            container.innerHTML = '<div class="error-message">Failed to load winners history</div>';
        }
    }

    /**
     * Render winners history
     */
    renderWinnersHistory(winners) {
        // Group by week
        const weekGroups = {};
        winners.forEach(w => {
            const key = `${w.week_start}_${w.week_end}`;
            if (!weekGroups[key]) {
                weekGroups[key] = {
                    week_start: w.week_start,
                    week_end: w.week_end,
                    winners: []
                };
            }
            weekGroups[key].winners.push(w);
        });

        return `
            <div class="winners-history">
                ${Object.values(weekGroups).map(group => this.renderWeekGroup(group)).join('')}
            </div>
        `;
    }

    /**
     * One past week, folded: the prizes it paid under each winner
     */
    renderWeekGroup(group) {
        const rows = group.winners.map(winner => {
            const paid = winner.reward_sent
                ? `<span class="lx-prize lx-prize--paid" title="${escapeHtml(winner.steem_tx_id || '')}">Paid</span>`
                : '';
            return this.renderEntryRow(winner, rewardChips({ coins: winner.coin_reward, steem: winner.steem_reward }) + paid);
        });
        return `
            <details class="week-group">
                <summary class="week-title">${formatWeekSpan(group.week_start, group.week_end, { withYear: true })}</summary>
                ${renderRankList(rows)}
            </details>
        `;
    }

    destroy() {
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
        }
        this.gameCarousel?.destroy();
        this.gameCarousel = null;
        if (this._boundClickHandler && this.appContainer) {
            this.appContainer.removeEventListener('click', this._boundClickHandler);
            this._boundClickHandler = null;
        }
        this._delegationAttached = false;
    }
}
/**
 * Render the leaderboard page (#/leaderboard, or #/leaderboard/:id on one game)
 * @param {{id?: string}} [params]
 */
export async function renderLeaderboard(params = {}) {
    // Destroy previous instance if exists
    if (leaderboardRenderer) {
        leaderboardRenderer.destroy();
    }
    
    const renderer = new LeaderboardRenderer(params.id || null);
    leaderboardRenderer = renderer;
    await renderer.render();
}
