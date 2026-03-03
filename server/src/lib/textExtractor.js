const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

/**
 * Clean extracted text:
 * - Collapse multiple spaces/tabs into a single space
 * - Collapse 3+ newlines into 2
 * - Trim leading/trailing whitespace per line
 * - Trim overall result
 */
function cleanText(raw) {
    return raw
        .replace(/\t/g, " ")
        .replace(/[^\S\n]+/g, " ")          // collapse horizontal whitespace
        .split("\n")
        .map((line) => line.trim())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")         // collapse excessive blank lines
        .trim();
}

/**
 * Extract text from a PDF file.
 */
async function extractFromPdf(filePath) {
    const buffer = fs.readFileSync(filePath);
    const data = await pdfParse(buffer);
    return cleanText(data.text);
}

/**
 * Extract text from a DOCX file.
 */
async function extractFromDocx(filePath) {
    const result = await mammoth.extractRawText({ path: filePath });
    return cleanText(result.value);
}

/**
 * Extract text based on mimetype. Returns the cleaned text or null if
 * the file type is unsupported.
 */
async function extractText(filePath, mimetype) {
    try {
        if (mimetype === "application/pdf") {
            return await extractFromPdf(filePath);
        }

        if (
            mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
            mimetype === "application/msword"
        ) {
            return await extractFromDocx(filePath);
        }

        return null;
    } catch (err) {
        console.error(`Text extraction failed for ${path.basename(filePath)}:`, err.message);
        return null; // Non-fatal — upload still succeeds
    }
}

module.exports = { extractText };
