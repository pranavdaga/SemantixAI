/**
 * Response Formatter Service
 * Handles structured output and local summarization fallback.
 */

/**
 * Generates a bulleted summary of document chunks when Gemini is offline.
 */
function generateLocalSummary(chunks, query) {
    if (!chunks || chunks.length === 0) {
        return "I couldn't find any relevant information in the document to answer your question.";
    }

    const summaryPoints = chunks.slice(0, 3).map(chunk => {
        // Clean up the text: remove excess whitespace/newlines
        let text = chunk.content.replace(/\s+/g, ' ').trim();
        // Truncate if too long
        if (text.length > 250) text = text.substring(0, 247) + "...";
        return `• ${text}`;
    });

    return `I'm currently in Offline Mode. Based on the most relevant parts of your document, here is what I found:\n\n${summaryPoints.join("\n")}\n\n*Note: This is a direct extraction as the AI is temporarily unavailable.*`;
}

/**
 * Formats the final response with explainability metadata.
 */
function formatStructuredResponse(reply, scoredChunks, isOffline = false) {
    // Top sources for UI highlight
    const sources = scoredChunks.slice(0, 3).map(c => ({
        index: c.index,
        score: parseFloat(c.score.toFixed(4)),
        snippet: c.content.substring(0, 150) + "..."
    }));

    return {
        reply,
        metadata: {
            isOffline,
            confidenceScore: scoredChunks.length > 0 ? scoredChunks[0].score : 0,
            sources,
            timestamp: new Date().toISOString()
        }
    };
}

module.exports = {
    generateLocalSummary,
    formatStructuredResponse
};
