/**
 * CUR8 multiplier arithmetic for the breakdown window: what a delegation to
 * @cur8 would add, the slider marks and the tips. Pure functions.
 * The breakdown comes from /users/multiplier-breakdown/:id.
 */

export const MAX_MULTIPLIER = 4;

/** Multiplier added by each delegated SP (0 when the backend gives no way to know). */
export function perSpBonus(breakdown) {
    if (breakdown.delegation_bonus_per_sp !== undefined) {
        return Number(breakdown.delegation_bonus_per_sp);
    }
    if (breakdown.delegation_amount > 0 && breakdown.delegation_bonus !== undefined) {
        return Number(breakdown.delegation_bonus) / Number(breakdown.delegation_amount);
    }
    return 0;
}

/** Most a delegation can add by itself. */
export function delegationCap(breakdown) {
    if (breakdown.max_delegation_bonus !== undefined) {
        return Number(breakdown.max_delegation_bonus);
    }
    return Number(breakdown.witness_bonus) > 0 ? 2.5 : 3;
}

/** Base plus witness bonus: everything but the delegation. */
export function baseWithoutDelegation(breakdown) {
    const base = breakdown.base === undefined
        ? (Number(breakdown.final_multiplier) || 1) - (Number(breakdown.delegation_bonus) || 0)
        : Number(breakdown.base);
    return base + (Number(breakdown.witness_bonus) || 0);
}

/**
 * The multiplier with this many SP delegated.
 * @returns {{bonus: number, total: number}}
 */
export function delegationPreview(breakdown, sp) {
    const amount = Math.max(0, Number(sp) || 0);
    const bonus = Math.min(amount * perSpBonus(breakdown), delegationCap(breakdown));
    const rest = baseWithoutDelegation(breakdown);
    const total = Math.min(rest + bonus, MAX_MULTIPLIER);
    return { bonus: Math.max(0, total - rest), total };
}

/** SP the player could delegate, as far as the breakdown or the cached user know. */
export function availableSpOf(breakdown, userSteemPower = 0) {
    if (breakdown.available_sp !== undefined) return Number(breakdown.available_sp) || 0;
    if (breakdown.available_steem !== undefined) return Number(breakdown.available_steem) || 0;
    return Number(userSteemPower) || 0;
}

/** Slider marks: 0, 10%, 25%, 50%, max and the current delegation. */
export function sliderTicks(max, current = 0) {
    const ticks = [0, Math.floor(max * 0.1), Math.floor(max * 0.25), Math.floor(max * 0.5), max];
    if (current > 0) ticks.push(Math.floor(current));
    return [...new Set(ticks)].filter((n) => Number.isFinite(n));
}

/** Upper end of the slider before the chain is read. */
export function initialSliderMax(breakdown, userSteemPower = 0) {
    const delegated = Number(breakdown.delegation_amount || 0);
    return Math.max(1, Math.floor(Math.max(availableSpOf(breakdown, userSteemPower), delegated)));
}

/** Whether the player votes for cur8.witness. */
export function votesWitness(breakdown, user) {
    if (breakdown?.witness_bonus !== undefined) return Number(breakdown.witness_bonus) > 0;
    return Boolean(user?.votes_cur8_witness);
}

/**
 * What still raises the multiplier; none once it is capped.
 * @returns {string[]} plain text
 */
export function boostTips(breakdown) {
    if (breakdown.is_capped) return [];
    const tips = [];
    if (Number(breakdown.witness_bonus) === 0) tips.push('Vote @cur8.witness: +0.5×');
    if (Number(breakdown.delegation_amount) < 1000) tips.push('Delegate SP to @cur8: +0.1× per 1,000 SP');
    return tips;
}

/** "+0.50×" */
export function formatBonus(value, digits = 2) {
    return `+${(Number(value) || 0).toFixed(digits)}×`;
}
