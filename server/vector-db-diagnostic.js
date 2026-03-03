const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
const prisma = new PrismaClient();

async function runVectorDbDiagnostic() {
    console.log("Analyzing system state...");

    // 1. Check Schema (via Prisma introspection/definitions)
    const schemaPath = path.join(__dirname, 'prisma/schema.prisma');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    const hasVectorField = schema.includes('Unsupported("vector(384)")');
    const hasPgVectorExt = schema.includes('extensions = [vector]');

    // 2. Check Data
    const chunkWithEmbedding = await prisma.$queryRaw`
        SELECT "id" FROM "DocumentChunk" WHERE "embedding" IS NOT NULL LIMIT 1
    `;
    const embeddingsPopulated = chunkWithEmbedding.length > 0;

    // 3. Check Logic (by analyzing chat.routes.js content)
    const chatRoutesPath = path.join(__dirname, 'src/routes/chat.routes.js');
    const chatRoutes = fs.readFileSync(chatRoutesPath, 'utf8');
    const usesPgVector = chatRoutes.includes('<=>') && chatRoutes.includes('::vector');
    const hasFallback = chatRoutes.includes('rankChunks(enrichedQuery, docWithChunks.chunks)');

    console.log("\n=== VECTOR DB STATUS ===");
    console.log("Embedding column exists: ", hasVectorField && hasPgVectorExt);
    console.log("Embeddings populated:    ", embeddingsPopulated);
    console.log("Using pgvector:          ", usesPgVector);
    console.log("Using fallback (TF-IDF): ", hasFallback);
    console.log("========================\n");

    await prisma.$disconnect();
}

runVectorDbDiagnostic().catch(err => {
    console.error("Diagnostic failed:", err);
    process.exit(1);
});
