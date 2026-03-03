/**
 * NLP Preprocessing Service
 * Handles query normalization, tokenization, and stopword removal.
 */

const STOPWORDS = new Set([
    "a", "an", "the", "and", "or", "but", "if", "then", "else", "when", "at",
    "from", "by", "for", "with", "about", "against", "between", "into", "through",
    "during", "before", "after", "above", "below", "to", "up", "down", "in", "out",
    "on", "off", "over", "under", "again", "further", "then", "once", "here",
    "there", "all", "any", "both", "each", "few", "more", "most", "other", "some",
    "such", "no", "nor", "not", "only", "own", "same", "so", "than", "too", "very",
    "s", "t", "can", "will", "just", "don", "should", "now", "i", "me", "my",
    "myself", "we", "our", "ours", "ourselves", "you", "your", "yours", "yourself",
    "yourselves", "he", "him", "his", "himself", "she", "her", "hers", "herself",
    "it", "its", "itself", "they", "them", "their", "theirs", "themselves", "what",
    "which", "who", "whom", "this", "that", "these", "those", "am", "is", "are",
    "was", "were", "be", "been", "being", "have", "has", "had", "having", "do",
    "does", "did", "doing"
]);

/**
 * Normalizes text: lowercase, remove punctuation, remove extra whitespace.
 */
function normalize(text) {
    if (!text) return "";
    return text
        .toLowerCase()
        .replace(/[^\w\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Tokenizes text and removes stopwords.
 */
function preprocess(text) {
    const normalized = normalize(text);
    if (!normalized) return [];

    return normalized
        .split(" ")
        .filter(word => word.length > 2 && !STOPWORDS.has(word));
}

module.exports = {
    normalize,
    preprocess
};
