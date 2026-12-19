const channels = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

/** A colour between two: 0 is the first, 1 the second. */
export function mix(from, to, amount) {
    const end = channels(to);
    const parts = channels(from).map((value, i) => Math.round(value + (end[i] - value) * amount));
    return `#${parts.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}
