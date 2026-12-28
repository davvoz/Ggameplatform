/**
 * What the "Invite friends" window says, worked out from plain data (no DOM).
 */

const INVITE_BASE_URL = 'https://join.cur8.fun/';

/** Icon names are those of shell/lineIcons.js. */
export const BENEFITS = [
    { icon: 'account', text: 'Your friends get a free Steem account right away' },
    { icon: 'gift', text: 'You get a share of the Steem rewards when they post their stats' },
    { icon: 'community', text: 'Your referral network on cur8 grows' },
];

export function inviteLink(username) {
    return `${INVITE_BASE_URL}${encodeURIComponent(username)}`;
}
