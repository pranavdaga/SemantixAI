const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ── Chat / Text Generation (Gemini) ─────────────────────────────────

const chatModel = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

/**
 * Retry wrapper for Gemini API calls with exponential backoff.
 * Handles 429 (rate limit) and 503 (service unavailable) errors.
 */
async function withRetry(fn, maxRetries = 4, baseDelay = 6000) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (err) {
            const status = err.status || err.httpCode;
            if ((status === 429 || status === 503) && attempt < maxRetries) {
                const delay = baseDelay * Math.pow(1.5, attempt);
                console.log(`Gemini rate limited (${status}). Retrying in ${Math.round(delay / 1000)}s... (attempt ${attempt + 1}/${maxRetries})`);
                await new Promise((r) => setTimeout(r, delay));
            } else {
                throw err;
            }
        }
    }
}

/**
 * Generate a chat response given a user message and optional context.
 * @param {string} userMessage
 * @param {string} [context]
 * @returns {Promise<string>}
 */
async function generateChatResponse(userMessage, context = "") {
    const systemPrompt = context
        ? `You are Semantix, an AI document assistant. Answer the user's question based on the following document context. If the answer is not in the context, say so honestly.\n\n--- DOCUMENT CONTEXT ---\n${context}\n--- END CONTEXT ---`
        : `You are Semantix, an AI assistant. Help the user with their question.`;

    return withRetry(async () => {
        const result = await chatModel.generateContent([
            { text: systemPrompt },
            { text: userMessage },
        ]);
        return result.response.text();
    });
}

module.exports = { generateChatResponse };
