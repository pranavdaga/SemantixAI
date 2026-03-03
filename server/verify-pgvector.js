const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testPgVectorSimilarity() {
    console.log('── Diagnostic: pgvector Similarity Search ──\n');

    try {
        // Test query: a dummy 384-dim vector (all 0.1s for simplicity)
        const dummyVector = Array(384).fill(0.1);
        const queryVectorSql = `[${dummyVector.join(",")}]`;

        console.log('Running Raw SQL Vector Search...');

        // This query tests the native <-> (L2) or <=> (Cosine) distance
        const results = await prisma.$queryRawUnsafe(`
            SELECT "id", "content", "chunkIndex", 
                   (1 - (embedding <=> $1::vector)) as score
            FROM "DocumentChunk"
            ORDER BY score DESC
            LIMIT 3
        `, queryVectorSql);

        console.log('✓ Query executed successfully.');
        console.log('Results Count:', results.length);

        if (results.length > 0) {
            console.log('Top Match Content Preview:', results[0].content.substring(0, 50) + '...');
            console.log('Top Match Score:', results[0].score);
        } else {
            console.log('⚠ No results found (ensure you have uploaded documents recently).');
        }

    } catch (err) {
        console.error('❌ pgvector test failed:', err.message);
        if (err.stack) console.error(err.stack);
    } finally {
        await prisma.$disconnect();
    }
}

testPgVectorSimilarity();
