/**
 * The emoji grid above the typing box, shared by both chats.
 * Opens and closes on its button; a click outside or Escape closes it.
 */

export const COMMON_EMOJIS = [
    '😀', '😂', '🤣', '😊', '😍', '🥰', '😎', '🤔',
    '😭', '😱', '🔥', '❤️', '💯', '👍', '👎', '👏',
    '🎮', '🎯', '🏆', '⭐', '💎', '🚀', '💪', '🙏',
    '😈', '👀', '🤝', '✌️', '🎉', '🎊', '💥', '⚡',
];

function buildPicker(onPick) {
    const picker = document.createElement('div');
    picker.className = 'emoji-picker-container';
    picker.setAttribute('role', 'dialog');
    picker.setAttribute('aria-label', 'Emoji');

    const grid = document.createElement('div');
    grid.className = 'emoji-grid';
    for (const emoji of COMMON_EMOJIS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'emoji-btn';
        btn.textContent = emoji;
        btn.setAttribute('aria-label', emoji);
        btn.addEventListener('click', () => onPick(emoji));
        grid.appendChild(btn);
    }
    picker.appendChild(grid);
    return picker;
}

/**
 * Wire an emoji button: the grid is created inside host on first open.
 * @param {{ host: HTMLElement, trigger: HTMLElement, onPick: Function }} options
 */
export function bindEmojiPicker({ host, trigger, onPick }) {
    let picker = null;

    const close = () => {
        picker?.classList.remove('active');
        trigger.setAttribute('aria-expanded', 'false');
        document.removeEventListener('pointerdown', onOutside, true);
        document.removeEventListener('keydown', onKey);
    };
    function onOutside(e) {
        if (!picker.contains(e.target) && !trigger.contains(e.target)) close();
    }
    function onKey(e) {
        if (e.key === 'Escape') close();
    }
    const open = () => {
        if (!picker) {
            picker = buildPicker(onPick);
            host.appendChild(picker);
        }
        picker.classList.add('active');
        trigger.setAttribute('aria-expanded', 'true');
        document.addEventListener('pointerdown', onOutside, true);
        document.addEventListener('keydown', onKey);
    };

    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        if (picker?.classList.contains('active')) close();
        else open();
    });
    return { close };
}
