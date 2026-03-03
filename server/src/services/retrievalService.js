const { preprocess } = require("./preprocessingService");

/**
 * Advanced Retrieval Service
 * Handles TF-IDF ranking, keyword extraction, and context optimization.
 */

/**
 * Computes the cosine similarity between two vectors.
 */
function cosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

/**
 * Calculates a hybrid similarity score using TF-IDF and Semantic Embeddings.
 */
function rankChunks(query, chunks, queryEmbedding = null) {
    const queryTokens = preprocess(query);

    // Count document frequency (how many chunks contain each word)
    const docFreq = {};
    chunks.forEach(chunk => {
        const words = new Set(preprocess(chunk.content));
        words.forEach(word => {
            docFreq[word] = (docFreq[word] || 0) + 1;
        });
    });

    const numDocs = chunks.length;

    const scored = chunks.map(chunk => {
        // 1. Lexical Score (TF-IDF)
        const chunkTokens = preprocess(chunk.content);
        const chunkWords = new Set(chunkTokens);
        let tfidfScore = 0;

        queryTokens.forEach(qToken => {
            if (chunkWords.has(qToken)) {
                const tf = chunkTokens.filter(t => t === qToken).length / chunkTokens.length;
                const df = docFreq[qToken] || 0;
                const idf = Math.log(numDocs / (df + 1)) + 1;
                tfidfScore += tf * idf;
            }
        });

        // 2. Semantic Score (Cosine Similarity)
        let semanticScore = 0;
        if (queryEmbedding && chunk.embedding && chunk.embedding.length > 0) {
            semanticScore = cosineSimilarity(queryEmbedding, chunk.embedding);
        }

        // Hybrid weight: 0.3 TF-IDF + 0.7 Semantic
        let score = (tfidfScore * 0.3) + (semanticScore * 0.7);

        // Penalize very short chunks
        if (chunk.content.length < 50) score *= 0.5;

        return {
            content: chunk.content,
            score,
            id: chunk.id,
            index: chunk.chunkIndex
        };
    });

    return scored.sort((a, b) => b.score - a.score);
}

/**
 * Extracts top keywords from a text.
 */
function extractKeywords(text, count = 5) {
    const tokens = preprocess(text);
    const freq = {};
    tokens.forEach(t => freq[t] = (freq[t] || 0) + 1);

    return Object.entries(freq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, count)
        .map(([word]) => word);
}

/**
 * Limits context size and removes redundancy.
 */
function optimizeContext(scoredChunks, maxTokens = 3000) {
    const topChunks = scoredChunks.slice(0, 5); // Take top 5
    let context = "";

    for (const chunk of topChunks) {
        if ((context.length + chunk.content.length) < maxTokens) {
            context += (context ? "\n\n" : "") + chunk.content;
        } else {
            break;
        }
    }

    return context;
}

module.exports = {
    rankChunks,
    extractKeywords,
    optimizeContext,
    cosineSimilarity
};
