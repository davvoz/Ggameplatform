/**
 * What the "Share on Steem" window says and allows, worked out from plain
 * data (no DOM, no requests).
 */

/** Coins a post costs (SteemPostService.POST_COST_COINS on the server). */
export const POST_COST = 500;
export const MAX_IMAGES = 10;
/** Hours between two posts (checked on the server). */
export const COOLDOWN_HOURS = 48;

/**
 * Split picked files into the ones to upload and the reasons the others were
 * skipped. `free` is how many more images fit; `isSizeOk(file)` and `maxMb`
 * come from the upload service.
 */
export function sortPickedFiles(files, { free, isSizeOk, maxMb }) {
    const accepted = [];
    const rejected = [];
    let slots = free;
    for (const file of files) {
        if (!String(file.type).startsWith('image/')) {
            rejected.push(`"${file.name}" is not an image.`);
        } else if (!isSizeOk(file)) {
            rejected.push(`"${file.name}" is over ${maxMb} MB.`);
        } else if (slots <= 0) {
            rejected.push(`"${file.name}" skipped: ${MAX_IMAGES} images at most.`);
        } else {
            accepted.push(file);
            slots--;
        }
    }
    return { accepted, rejected };
}

/** The line under the thumbnails: { text, tone } with tone 'busy', 'done' or ''. */
export function imagesStatus(images) {
    const total = images.length;
    if (total === 0) return { text: '', tone: '' };
    const pending = images.filter((image) => image.status === 'uploading').length;
    if (pending > 0) return { text: `Uploading ${pending} of ${total}…`, tone: 'busy' };
    return { text: `${total} of ${MAX_IMAGES} images ready`, tone: 'done' };
}

/** The uploaded images as Markdown, in the order they were picked ('' if none). */
export function imagesMarkdown(images) {
    return images
        .filter((image) => image.url)
        .map((image) => `![](${image.url})\n\n`)
        .join('');
}

/** Prepend the images to the post body (and to Keychain's copy of it). */
export function withImages(postData, markdown) {
    if (!markdown) return postData;
    const post = { ...postData, body: markdown + postData.body };
    const operation = postData.keychain_operations?.[0];
    if (operation?.[1]) {
        post.keychain_operations = [
            [operation[0], { ...operation[1], body: markdown + operation[1].body }],
            ...postData.keychain_operations.slice(1),
        ];
    }
    return post;
}

/** Whether the server's post has what publishing needs. */
export function isCompletePost(postData) {
    return Boolean(postData?.title && postData?.body && postData?.tags);
}

/** null while the balance is unknown. */
export function canAfford(balance) {
    return balance === null || balance >= POST_COST;
}

/** The cost line; `format` turns a number into its display text. */
export function costLine(balance, format) {
    const cost = `Costs ${format(POST_COST)} coins`;
    if (balance === null) return cost;
    if (balance < POST_COST) return `${cost}. You have ${format(balance)}.`;
    return `${cost} · You have ${format(balance)}`;
}

/** The line under "Posted on Steem"; `recorded` is false when the platform missed the post. */
export function publishedLine(recorded) {
    if (recorded) return `Your stats are live. You can post again in ${COOLDOWN_HOURS} hours.`;
    return 'Your stats are live, but the platform could not record the post. Your coins may not have been taken yet.';
}
