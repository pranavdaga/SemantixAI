const embeddingService = require('./src/services/embeddingService');
const { cosineSimilarity } = require('./src/services/retrievalService');

async function testSemanticSearch() {
    console.log('── Diagnostic: Local Semantic Search ──\n');

    try {
        const sentences = [
            "The quick brown fox jumps over the lazy dog.",
            "A fast auburn canine leaps above a sleepy hound.",
            "I love eating pizza on Friday nights.",
            "The stock market is experiencing high volatility today."
        ];

        console.log('Generating embeddings...');
        const embeddings = await Promise.all(sentences.map(s => embeddingService.generateEmbedding(s)));
        console.log('✓ Embeddings generated for 4 sentences.\n');

        const query = embeddings[0]; // "The quick brown fox..."

        console.log('Similarity Results (Target: "The quick brown fox...")');
        console.log('------------------------------------------------------');

        sentences.forEach((s, i) => {
            const score = cosineSimilarity(query, embeddings[i]);
            const label = i === 1 ? '(Paraphrase)' : (i === 0 ? '(Self)' : '(Unrelated)');
            console.log(`Score: ${score.toFixed(4)} | ${label.padEnd(12)} | "${s}"`);
        });

        console.log('\nConclusion:');
        const paraphraseScore = cosineSimilarity(embeddings[0], embeddings[1]);
        const unrelatedScore = cosineSimilarity(embeddings[0], embeddings[2]);

        if (paraphraseScore > unrelatedScore && paraphraseScore > 0.6) {
            console.log('✅ PASS: Paraphrase has significantly higher similarity than unrelated text.');
        } else {
            console.log('❌ FAIL: Semantic similarity scores are not discriminating correctly.');
        }

    } catch (err) {
        console.error('Test failed with error:', err);
        if (err.stack) console.error(err.stack);
    }
}

testSemanticSearch();
