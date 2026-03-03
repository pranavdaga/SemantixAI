/**
 * Embedding Service
 * Uses a local transformer model to generate semantic vector representations of text.
 * Model: Xenova/all-MiniLM-L6-v2 (Lightweight, ~80MB, excellent for local RAG)
 */

class EmbeddingService {
    constructor() {
        this.pipe = null;
        this.modelName = 'Xenova/all-MiniLM-L6-v2';
    }

    async getPipe() {
        if (this.pipe) return this.pipe;
        if (!this.loadingPromise) {
            this.loadingPromise = (async () => {
                console.log(`── Loading Local Embedding Model (${this.modelName}) ──`);
                if (!process.env.HOME) {
                    process.env.HOME = process.env.USERPROFILE || 'C:\\Users\\Default';
                }
                const { pipeline, env } = await import('@xenova/transformers');
                env.allowLocalModels = false;
                env.cacheDir = './.cache';
                const pipe = await pipeline('feature-extraction', this.modelName);
                console.log(`✓ Model Loaded Successfully`);
                return pipe;
            })();
        }
        this.pipe = await this.loadingPromise;
        return this.pipe;
    }

    /**
     * Generates a normalized embedding vector for the given text.
     * @param {string} text 
     * @returns {Promise<number[]>}
     */
    async generateEmbedding(text) {
        try {
            const pipe = await this.getPipe();

            // Generate raw features
            const output = await pipe(text, { pooling: 'mean', normalize: true });

            // Convert to a plain array of numbers
            return Array.from(output.data);
        } catch (err) {
            console.error('Embedding generation failed:', err.message);
            throw err;
        }
    }
}

// Singleton export
module.exports = new EmbeddingService();
