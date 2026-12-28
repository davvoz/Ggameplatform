/**
 * Network side of the wallet page. The balance is required; the stats and the
 * game names resolve to empty values on failure, so they only empty their part.
 */

import CoinAPI from '../coinAPI.js';
import { getCoinAPI, setCoinAPI } from '../state.js';
import { fetchGameIndex } from '../profile/profileData.js';
import { PAGE_SIZE } from './walletView.js';

// Same window as the stats API's daily flow (the last 14 days and today)
const STATS_DAYS = 14;

function coinApi() {
    if (!getCoinAPI()) setCoinAPI(new CoinAPI());
    return getCoinAPI();
}

/**
 * Balance, first page of transactions, the last two weeks and the game names.
 * @returns {Promise<{balance: Object, transactions: Object[], stats: Object|null, games: Map}>}
 */
export async function fetchWallet(userId) {
    const api = coinApi();
    const [balance, transactions, stats, games] = await Promise.all([
        api.getUserBalance(userId),
        api.getUserTransactions(userId, PAGE_SIZE, 0),
        api.getDetailedStats(userId, STATS_DAYS).catch(() => null),
        fetchGameIndex(),
    ]);
    return { balance, transactions: transactions ?? [], stats, games };
}

/** The next page of transactions, newest first. */
export async function fetchTransactions(userId, offset) {
    return (await coinApi().getUserTransactions(userId, PAGE_SIZE, offset)) ?? [];
}
