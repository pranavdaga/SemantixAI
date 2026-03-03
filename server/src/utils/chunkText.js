/**
 * Split text into overlapping chunks of roughly 500–800 words.
 *
 * @param {string} text        — The full document text
 * @param {object} [options]
 * @param {number} [options.minWords=500]  — Minimum words per chunk
 * @param {number} [options.maxWords=800]  — Maximum words per chunk
 * @param {number} [options.overlap=100]   — Overlap words between consecutive chunks
 * @returns {string[]} Array of text chunks
 */
function chunkText(text, options = {}) {
    const { minWords = 500, maxWords = 800, overlap = 100 } = options;

    if (!text || typeof text !== "string") return [];

    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];

    // If total words fit in one chunk, return as-is
    if (words.length <= maxWords) {
        return [words.join(" ")];
    }

    const chunks = [];
    let start = 0;

    while (start < words.length) {
        // Take up to maxWords from current position
        let end = Math.min(start + maxWords, words.length);

        // If remaining words after this chunk would be fewer than minWords,
        // absorb them into this chunk to avoid a tiny trailing fragment
        const remaining = words.length - end;
        if (remaining > 0 && remaining < minWords) {
            end = words.length;
        }

        chunks.push(words.slice(start, end).join(" "));

        // Advance by (chunkSize - overlap) so the next chunk overlaps
        const chunkSize = end - start;
        const step = Math.max(chunkSize - overlap, 1);
        start += step;

        // Stop if we already consumed everything
        if (end >= words.length) break;
    }

    return chunks;
}

module.exports = { chunkText };
