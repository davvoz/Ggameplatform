import AuthManager from './auth.js';
import { showCur8MultiplierModal } from './profile/MultiplierModal.js';
import { fetchMultiplierBreakdown } from './profile/cur8Support.js';

// The navbar multiplier card opens the same CUR8 multiplier window as the profile

async function onClick() {
    try {
        const user = AuthManager.isLoggedIn() ? AuthManager.getUser() : null;
        if (!user?.user_id) {
            AuthManager.goToSignIn();
            return;
        }
        showCur8MultiplierModal(await fetchMultiplierBreakdown(user.user_id));
    } catch (err) {
        console.error('Failed opening multiplier modal from nav:', err);
    }
}

/**
 * Initialize nav multiplier click handler
 */
export function initNavMultiplier() {
    const card = document.getElementById('multiplierCard');
    if (card) card.addEventListener('click', onClick);
}

export default initNavMultiplier;
