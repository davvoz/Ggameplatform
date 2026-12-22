const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
/** 1 January 1970 was a Thursday: the first Monday came four days later */
const FIRST_MONDAY = 4 * DAY;

/** Time left to the platform's weekly reset, Monday at 00:00 UTC: '2D 5H', then '5H', then '1H' to the end. */
export function weekLeft(now) {
    const left = WEEK - ((now - FIRST_MONDAY) % WEEK);
    const hours = Math.ceil(left / HOUR);
    const days = Math.floor(hours / 24);
    return days > 0 ? `${days}D ${hours % 24}H` : `${hours}H`;
}
