const express = require("express");
const prisma = require("../lib/prisma");
const { authenticateToken } = require("../middleware/auth");
const { generateChatResponse } = require("../services/geminiService");
const { rankChunks, optimizeContext } = require("../services/retrievalService");
const { generateLocalSummary, formatStructuredResponse } = require("../services/responseFormatter");
const { addQuery, getEnrichedQuery } = require("../services/memoryService");
const embeddingService = require("../services/embeddingService");

const router = express.Router();

// ── POST /api/chat ───────────────────────────────────────────────────
router.post("/", authenticateToken, async (req, res) => {
    try {
        const { message, documentId } = req.body;
        const userId = req.user.id;

        if (!message) {
            return res.status(400).json({ error: "Message is required." });
        }

        // 0. Conversational Memory: Enrich Query
        const enrichedQuery = getEnrichedQuery(userId, message);

        // 0.b Semantic Search: Generate query embedding
        let queryEmbedding = null;
        try {
            queryEmbedding = await embeddingService.generateEmbedding(enrichedQuery);
        } catch (embErr) {
            console.warn("Semantic embedding failed, falling back to TF-IDF only.");
        }

        let context = "";
        let topScoredChunks = [];

        // 1. Context Retrieval (RAG) using the enriched query
        if (documentId) {
            try {
                const doc = await prisma.document.findUnique({
                    where: { id: documentId },
                });

                if (doc) {
                    if (queryEmbedding) {
                        // 1.a Semantic Search: DB-level pgvector similarity
                        console.log("🔍 Retrieval Method: pgvector");
                        const queryVectorSql = `[${queryEmbedding.join(",")}]`;
                        const similarChunks = await prisma.$queryRaw`
                            SELECT "id", "content", "chunkIndex", 
                                   (1 - (embedding <=> ${queryVectorSql}::vector)) as score
                            FROM "DocumentChunk"
                            WHERE "documentId" = ${documentId}
                            ORDER BY score DESC
                            LIMIT 5
                        `;

                        topScoredChunks = similarChunks.map(c => ({
                            ...c,
                            index: c.chunkIndex,
                            score: parseFloat(c.score)
                        }));

                        if (topScoredChunks.length > 0) {
                            console.log("🔍 Embedding present: true");
                        }
                    } else {
                        // 1.b Fallback to TF-IDF (Lexical) if no embedding
                        console.log("🔍 Retrieval Method: tfidf");
                        const docWithChunks = await prisma.document.findUnique({
                            where: { id: documentId },
                            include: { chunks: { orderBy: { chunkIndex: "asc" } } },
                        });
                        topScoredChunks = rankChunks(enrichedQuery, docWithChunks.chunks);
                    }
                    context = optimizeContext(topScoredChunks);
                }
            } catch (retrievalErr) {
                console.error("Vector retrieval failed, falling back to basic extraction.", retrievalErr.message);
                // Last resort fallback
                const doc = await prisma.document.findUnique({ where: { id: documentId } });
                if (doc && doc.content) context = doc.content.substring(0, 3000);
            }
        }

        // 2. Response Generation (AI with Fallback)
        try {
            const reply = await generateChatResponse(message, context);
            const structured = formatStructuredResponse(reply, topScoredChunks, false);

            // Add to memory AFTER successful retrieval
            addQuery(userId, message);

            return res.json({
                ...structured,
                metadata: { ...structured.metadata, enriched: enrichedQuery !== message }
            });
        } catch (aiErr) {
            console.warn("Gemini unavailable. Falling back to local summary.", aiErr.message);

            // If AI fails, generate a local extraction/summary
            const reply = generateLocalSummary(topScoredChunks, message);
            const structured = formatStructuredResponse(reply, topScoredChunks, true);

            // Still add to memory for future context
            addQuery(userId, message);

            return res.json({
                ...structured,
                metadata: { ...structured.metadata, enriched: enrichedQuery !== message }
            });
        }

    } catch (err) {
        console.error("Chat error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

module.exports = router;
