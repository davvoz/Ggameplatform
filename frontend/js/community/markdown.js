/**
 * Chat markdown: the small subset chat apps use (Discord / Telegram style).
 * Pure: text in, a tree of plain objects out. Nothing here builds HTML, so
 * a message can never inject markup; markdownDom.js turns the tree into DOM.
 *
 * Blocks: paragraphs (single newlines kept), ``` code blocks ```, > quotes,
 * - / * / + lists, 1. lists, # / ## / ### headings.
 * Inline: **bold**, __bold__, *italic*, _italic_, ~~strike~~, `code`,
 * [text](https://…), bare https:// links, and \ to escape a symbol.
 */

const FENCE = '```';
const HEADING = /^(#{1,3})\s+(\S.*)$/;
const QUOTE = /^>\s?(.*)$/;
const BULLET = /^\s{0,3}[-*+]\s+(\S.*)$/;
const ORDERED = /^\s{0,3}(\d{1,3})[.)]\s+(\S.*)$/;
const URL_AT = /^https?:\/\/[^\s<>]+/i;
const ESCAPABLE = new Set(['\\', '*', '_', '`', '~', '[', ']', '(', ')', '#', '>', '-', '+', '.', '!', '|']);
const WORD_CHAR = /[\p{L}\p{N}]/u;

// ---------------------------------------------------------------- inline

/** Only web links and the site's own routes may become links. */
export function safeHref(url) {
    const href = String(url ?? '').trim();
    if (/^https?:\/\/[^\s]+$/i.test(href)) return href;
    if (/^#\/[^\s]*$/.test(href)) return href;
    return null;
}

const isSpace = (ch) => ch === undefined || /\s/.test(ch);
const isWord = (ch) => ch !== undefined && WORD_CHAR.test(ch);

function escapeRule(text, i) {
    if (text[i] !== '\\' || !ESCAPABLE.has(text[i + 1])) return null;
    return { node: { type: 'text', value: text[i + 1] }, end: i + 2 };
}

function codeRule(text, i) {
    if (text[i] !== '`') return null;
    let run = 0;
    while (text[i + run] === '`') run += 1;
    const ticks = '`'.repeat(run);
    let close = text.indexOf(ticks, i + run);
    while (close !== -1 && text[close + run] === '`') close = text.indexOf(ticks, close + run + 1);
    if (close === -1) return { node: { type: 'text', value: ticks }, end: i + run };
    const value = text.slice(i + run, close);
    if (!value.trim()) return { node: { type: 'text', value: text.slice(i, close + run) }, end: close + run };
    return { node: { type: 'code', value }, end: close + run };
}

function linkRule(text, i) {
    if (text[i] !== '[') return null;
    const labelEnd = text.indexOf('](', i + 1);
    if (labelEnd <= i + 1) return null;
    const urlEnd = text.indexOf(')', labelEnd + 2);
    if (urlEnd === -1) return null;
    const href = safeHref(text.slice(labelEnd + 2, urlEnd));
    if (!href) return null;
    return { node: { type: 'link', href, children: parseInline(text.slice(i + 1, labelEnd)) }, end: urlEnd + 1 };
}

/** Drop sentence punctuation and an unmatched ")" from the end of a bare URL. */
const URL_TAIL = new Set(['.', ',', '!', '?', ';', ':', "'", '"']);

function trimUrl(url) {
    let out = url;
    while (out && URL_TAIL.has(out.at(-1))) out = out.slice(0, -1);
    const opens = (out.match(/\(/g) || []).length;
    let closes = (out.match(/\)/g) || []).length;
    while (out.endsWith(')') && closes > opens) {
        out = out.slice(0, -1);
        closes -= 1;
    }
    return out;
}

function autolinkRule(text, i) {
    if (text[i] !== 'h' && text[i] !== 'H') return null;
    if (isWord(text[i - 1])) return null;
    const match = URL_AT.exec(text.slice(i));
    if (!match) return null;
    const url = trimUrl(match[0]);
    return { node: { type: 'link', href: url, children: [{ type: 'text', value: url }] }, end: i + url.length };
}

/** "_" and "__" only count at word edges, so snake_case stays as typed. */
function isValidCloser(text, delim, j, from) {
    if (j <= from || isSpace(text[j - 1])) return false;
    if (text[j + delim.length] === delim[0]) return false;
    return !(delim[0] === '_' && isWord(text[j + delim.length]));
}

function findCloser(text, delim, from) {
    let j = text.indexOf(delim, from);
    while (j !== -1 && !isValidCloser(text, delim, j, from)) j = text.indexOf(delim, j + 1);
    return j;
}

function delimiterRule(delim, type) {
    return (text, i) => {
        if (!text.startsWith(delim, i) || isSpace(text[i + delim.length])) return null;
        if (delim[0] === '_' && isWord(text[i - 1])) return null;
        const from = i + delim.length;
        const close = findCloser(text, delim, from);
        if (close === -1) return null;
        return { node: { type, children: parseInline(text.slice(from, close)) }, end: close + delim.length };
    };
}

const INLINE_RULES = [
    escapeRule,
    codeRule,
    linkRule,
    autolinkRule,
    delimiterRule('**', 'strong'),
    delimiterRule('__', 'strong'),
    delimiterRule('~~', 'del'),
    delimiterRule('*', 'em'),
    delimiterRule('_', 'em'),
];

function matchInline(text, i) {
    for (const rule of INLINE_RULES) {
        const hit = rule(text, i);
        if (hit) return hit;
    }
    return null;
}

function pushText(nodes, value) {
    if (!value) return;
    const last = nodes.at(-1);
    if (last?.type === 'text') last.value += value;
    else nodes.push({ type: 'text', value });
}

/** One line (or a few joined by \n) of inline markdown → nodes. */
export function parseInline(text) {
    const source = String(text ?? '');
    const nodes = [];
    let i = 0;
    while (i < source.length) {
        const hit = matchInline(source, i);
        if (!hit) {
            pushText(nodes, source[i]);
            i += 1;
        } else if (hit.node.type === 'text') {
            pushText(nodes, hit.node.value);
            i = hit.end;
        } else {
            nodes.push(hit.node);
            i = hit.end;
        }
    }
    return nodes;
}

/** Lines of a paragraph, joined by line breaks. */
function inlineLines(lines) {
    const nodes = [];
    lines.forEach((line, index) => {
        if (index > 0) nodes.push({ type: 'br' });
        nodes.push(...parseInline(line));
    });
    return nodes;
}

// ---------------------------------------------------------------- blocks

const isBlank = (line) => line.trim() === '';

function readFence(lines, i) {
    const line = lines[i].trim();
    if (!line.startsWith(FENCE)) return null;
    const rest = line.slice(FENCE.length);
    // ```one line```
    if (rest.length > FENCE.length && rest.endsWith(FENCE)) {
        return [{ type: 'codeblock', value: rest.slice(0, -FENCE.length) }, i + 1];
    }
    if (rest && !/^[\w+-]+$/.test(rest)) return null;
    const close = lines.findIndex((l, k) => k > i && l.trim() === FENCE);
    if (close === -1) return null;
    return [{ type: 'codeblock', value: lines.slice(i + 1, close).join('\n') }, close + 1];
}

function readHeading(lines, i) {
    const match = HEADING.exec(lines[i]);
    if (!match) return null;
    return [{ type: 'heading', level: match[1].length, children: parseInline(match[2]) }, i + 1];
}

function readQuote(lines, i) {
    const inner = [];
    let k = i;
    while (k < lines.length && QUOTE.test(lines[k])) {
        inner.push(QUOTE.exec(lines[k])[1]);
        k += 1;
    }
    if (inner.length === 0) return null;
    return [{ type: 'quote', children: parseMarkdown(inner.join('\n')) }, k];
}

function readList(lines, i) {
    const ordered = ORDERED.exec(lines[i]);
    const pattern = ordered ? ORDERED : BULLET;
    if (!ordered && !BULLET.test(lines[i])) return null;
    const items = [];
    let k = i;
    while (k < lines.length && pattern.test(lines[k])) {
        const match = pattern.exec(lines[k]);
        items.push(parseInline(match[match.length - 1]));
        k += 1;
    }
    const block = { type: 'list', ordered: Boolean(ordered), items };
    if (ordered) block.start = Number(ordered[1]);
    return [block, k];
}

const STARTERS = [readFence, readHeading, readQuote, readList];

/**
 * Whether a reader would take line k. Only the line is looked at: reading the
 * whole block here and again in readBlock would double the work at every
 * level of nested quotes, and a short message could freeze the page.
 */
function startsBlock(lines, k) {
    return [HEADING, QUOTE, BULLET, ORDERED].some((pattern) => pattern.test(lines[k])) || readFence(lines, k) !== null;
}

function readParagraph(lines, i) {
    const body = [lines[i]];
    let k = i + 1;
    while (k < lines.length && !isBlank(lines[k]) && !startsBlock(lines, k)) {
        body.push(lines[k]);
        k += 1;
    }
    return [{ type: 'paragraph', children: inlineLines(body) }, k];
}

function readBlock(lines, i) {
    for (const reader of STARTERS) {
        const hit = reader(lines, i);
        if (hit) return hit;
    }
    return readParagraph(lines, i);
}

/** A whole message → blocks. */
export function parseMarkdown(text) {
    const lines = String(text ?? '').replaceAll('\r\n', '\n').split('\n');
    const blocks = [];
    let i = 0;
    while (i < lines.length) {
        if (isBlank(lines[i])) {
            i += 1;
        } else {
            const [block, next] = readBlock(lines, i);
            blocks.push(block);
            i = next;
        }
    }
    return blocks;
}

// ---------------------------------------------------------------- plain text

function plainInline(nodes) {
    return nodes.map((node) => {
        if (node.type === 'text' || node.type === 'code') return node.value;
        if (node.type === 'br') return ' ';
        return plainInline(node.children);
    }).join('');
}

function plainBlock(block) {
    switch (block.type) {
        case 'codeblock': return block.value;
        case 'quote': return block.children.map(plainBlock).join(' ');
        case 'list': return block.items.map(plainInline).join(', ');
        default: return plainInline(block.children);
    }
}

/** The text without markdown symbols, on one line: for previews and quotes. */
export function toPlainText(text) {
    return parseMarkdown(text).map(plainBlock).join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * How many emoji a message is, when it is nothing but one to three emoji
 * (shown large, as chat apps do); 0 otherwise.
 */
export function emojiOnlyCount(text) {
    const compact = String(text ?? '').replace(/\s+/g, '');
    if (!compact || compact.length > 40 || typeof Intl?.Segmenter !== 'function') return 0;
    const parts = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(compact)];
    if (parts.length > 3) return 0;
    return parts.every((p) => /\p{Extended_Pictographic}/u.test(p.segment)) ? parts.length : 0;
}
