/**
 * Steem Post API Client
 * Handles API calls for Steem post publishing and interaction with Keychain
 */

class SteemPostAPI {
    constructor(baseUrl) {
        this.baseUrl = baseUrl || globalThis.ENV?.API_URL || 'http://localhost:8000';
    }

    /**
     * The post of the signed-in player, ready to publish (coins are spent by confirmPost)
     * @param {string} userMessage - Optional personal message from user
     */
    async createPost(userMessage = null) {
        try {
            const response = await fetch(`${this.baseUrl}/api/steem/create-post`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    user_message: userMessage
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Failed to create post');
            }

            return await response.json();
        } catch (error) {
            console.error('Error creating post:', error);
            throw error;
        }
    }

    /**
     * Confirm successful post publication (updates cooldown timer and deducts coins)
     * @param {string} postUrl - Published post URL
     * @param {string} postTitle - Post title
     * @param {string} publishMethod - 'keychain' or 'posting_key'
     */
    async confirmPost(postUrl, postTitle = 'Gaming milestone post', publishMethod = 'keychain') {
        try {
            const response = await fetch(`${this.baseUrl}/api/steem/confirm-post`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    post_url: postUrl,
                    post_title: postTitle,
                    publish_method: publishMethod
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Failed to confirm post');
            }

            return await response.json();
        } catch (error) {
            console.error('Error confirming post:', error);
            throw error;
        }
    }

    /**
     * Publish post to Steem using Keychain with pre-prepared operations (includes beneficiaries)
     * @param {string} steemUsername - Steem username
     * @param {array} operations - Pre-prepared Keychain operations from backend
     * @param {string} permlink - Post permlink
     * @param {string} title - Post title (for return data)
     */
    async publishViaKeychainOperations(steemUsername, operations, permlink, title) {
        return new Promise((resolve, reject) => {
            if (!globalThis.steem_keychain) {
                reject(new Error('Steem Keychain not found. Please install it first.'));
                return;
            }




            // Request Keychain to broadcast with backend-prepared operations
            globalThis.steem_keychain.requestBroadcast(
                steemUsername,
                operations,
                'Posting',
                (response) => {


                    if (response.success) {
                        resolve({
                            success: true,
                            permlink: permlink,
                            post_url: `https://www.cur8.fun/@${steemUsername}/${permlink}`,
                            post_title: title,
                            transaction_id: response.result?.id
                        });
                    } else {
                        reject(new Error(response.message || 'Post publication cancelled or failed'));
                    }
                }
            );
        });
    }

    /**
     * Publish post on the signed-in player's account using posting key (via backend with beem)
     * @param {string} postingKey - User's posting key
     * @param {string} title - Post title
     * @param {string} body - Post body
     * @param {string[]} tags - Post tags
     * @param {object} metadata - Post metadata
     */
    async publishViaPostingKey(postingKey, title, body, tags, metadata = {}) {
        try {
            const response = await fetch(`${this.baseUrl}/api/steem/publish-with-key`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    posting_key: postingKey,
                    title: title,
                    body: body,
                    tags: tags,
                    metadata: metadata
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Failed to publish post');
            }

            const result = await response.json();

            return {
                success: true,
                permlink: result.permlink,
                post_url: result.post_url,
                transaction_id: null // Backend doesn't return transaction ID from beem
            };

        } catch (error) {
            console.error('Error publishing with posting key:', error);
            throw error;
        }
    }

    /**
     * Check if Steem Keychain is available
     */
    isKeychainAvailable() {
        return typeof globalThis.steem_keychain === 'object' && globalThis.steem_keychain !== null;
    }
}

// ES6 export
export default SteemPostAPI;
