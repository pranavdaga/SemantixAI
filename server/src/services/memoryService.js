/**
 * Memory Service
 * Manages lightweight, in-memory conversational context per user session.
 */

const userMemories = new Map();
const MAX_HISTORY = 4; // Remember last 4 queries

/**
 * Adds a query to a user's session history.
 */
function addQuery(userId, query) {
    if (!userId || !query) return;

    if (!userMemories.has(userId)) {
        userMemories.set(userId, []);
    }

    const history = userMemories.get(userId);
    history.push(query);

    // Maintain size limit
    if (history.length > MAX_HISTORY) {
        history.shift();
    }
}

/**
 * Returns an enriched query by combining current query with previous context.
 * Useful for resolving pronouns (e.g., "it", "they") in follow-up questions.
 */
function getEnrichedQuery(userId, currentQuery) {
    const history = userMemories.get(userId) || [];
    if (history.length === 0) return currentQuery;

    // Build a simple context-enriched string
    // Format: "Context: [Q1, Q2...] Current: [Q]"
    const context = history.join(" ");
    return `${context} ${currentQuery}`;
}

/**
 * Clears history for a user.
 */
function clearHistory(userId) {
    userMemories.delete(userId);
}

module.exports = {
    addQuery,
    getEnrichedQuery,
    clearHistory
};
