/**
 * Builds DOM from the markdown tree of markdown.js. Text only ever goes in
 * through text nodes and links only through safeHref, so a message cannot
 * add markup, scripts or javascript: links.
 */

import { parseMarkdown, emojiOnlyCount } from './markdown.js';

const INLINE_TAGS = { strong: 'strong', em: 'em', del: 'del' };

function el(doc, tag, className) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    return node;
}

function renderLink(node, doc) {
    const a = el(doc, 'a', 'md-link');
    a.href = node.href;
    if (!node.href.startsWith('#')) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer nofollow';
    }
    appendInline(a, node.children, doc);
    return a;
}

function renderInline(node, doc) {
    if (node.type === 'text') return doc.createTextNode(node.value);
    if (node.type === 'br') return el(doc, 'br');
    if (node.type === 'code') {
        const code = el(doc, 'code', 'md-code');
        code.textContent = node.value;
        return code;
    }
    if (node.type === 'link') return renderLink(node, doc);
    const wrap = el(doc, INLINE_TAGS[node.type] || 'span');
    appendInline(wrap, node.children, doc);
    return wrap;
}

function appendInline(parent, nodes, doc) {
    for (const node of nodes) parent.appendChild(renderInline(node, doc));
}

function renderList(block, doc) {
    const list = el(doc, block.ordered ? 'ol' : 'ul', 'md-list');
    if (block.ordered && block.start !== 1) list.start = block.start;
    for (const item of block.items) {
        const li = el(doc, 'li');
        appendInline(li, item, doc);
        list.appendChild(li);
    }
    return list;
}

function renderBlock(block, doc) {
    switch (block.type) {
        case 'codeblock': {
            const pre = el(doc, 'pre', 'md-pre');
            const code = el(doc, 'code');
            code.textContent = block.value;
            pre.appendChild(code);
            return pre;
        }
        case 'quote': {
            const quote = el(doc, 'blockquote', 'md-quote');
            for (const child of block.children) quote.appendChild(renderBlock(child, doc));
            return quote;
        }
        case 'list':
            return renderList(block, doc);
        case 'heading': {
            const heading = el(doc, 'p', `md-heading md-h${block.level}`);
            appendInline(heading, block.children, doc);
            return heading;
        }
        default: {
            const p = el(doc, 'p', 'md-p');
            appendInline(p, block.children, doc);
            return p;
        }
    }
}

/** Message text → a fragment of formatted blocks. */
export function renderMarkdown(text, doc = document) {
    const fragment = doc.createDocumentFragment();
    for (const block of parseMarkdown(text)) fragment.appendChild(renderBlock(block, doc));
    return fragment;
}

/**
 * Fill a message text element: formatted text, and the "md-jumbo" class
 * when the message is only one to three emoji.
 */
export function fillMessageText(target, text, doc = document) {
    target.replaceChildren(renderMarkdown(text, doc));
    target.classList.toggle('md-jumbo', emojiOnlyCount(text) > 0);
    return target;
}
