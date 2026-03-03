const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const prisma = require("../lib/prisma");
const { authenticateToken } = require("../middleware/auth");
const { extractText } = require("../lib/textExtractor");
const { chunkText } = require("../utils/chunkText");
const embeddingService = require("../services/embeddingService");

const router = express.Router();

// ── Multer config ────────────────────────────────────────────────────
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        const dir = path.join(__dirname, "../../uploads");
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (_req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        const ext = path.extname(file.originalname);
        cb(null, `${uniqueSuffix}${ext}`);
    },
});

const fileFilter = (_req, file, cb) => {
    const allowedMimes = [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Only PDF and DOC/DOCX files are allowed."), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

// ── POST /api/documents/upload ───────────────────────────────────────
router.post("/upload", authenticateToken, upload.single("file"), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No file uploaded." });
        }

        // Extract text from the uploaded file (non-fatal on failure)
        const content = await extractText(req.file.path, req.file.mimetype);

        // Create the document record first
        const document = await prisma.document.create({
            data: {
                title: req.body.title || req.file.originalname,
                filename: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size,
                path: req.file.path,
                content,
                userId: req.user.id,
            },
        });

        // Chunk + store (only if content was extracted)
        if (content) {
            try {
                const chunks = chunkText(content);
                console.log(`── Generating Semantic Embeddings for ${chunks.length} chunks ──`);

                for (let i = 0; i < chunks.length; i++) {
                    const embedding = await embeddingService.generateEmbedding(chunks[i]);
                    // Prisma Unsupported("vector") needs raw SQL for insertion
                    const embeddingSql = `[${embedding.join(",")}]`;

                    await prisma.$executeRaw`
                        INSERT INTO "DocumentChunk" ("id", "content", "embedding", "chunkIndex", "documentId", "createdAt")
                        VALUES (
                            ${Math.random().toString(36).substring(7)}, 
                            ${chunks[i]}, 
                            ${embeddingSql}::vector, 
                            ${i}, 
                            ${document.id}, 
                            NOW()
                        )
                    `;
                }

                console.log(`✓ Stored ${chunks.length} chunks with native pgvector vectors`);
            } catch (chunkErr) {
                console.error("Embedding/Chunk storage failed:", chunkErr.message);
            }
        }

        // Return document with chunk count
        const docWithChunks = await prisma.document.findUnique({
            where: { id: document.id },
            include: { _count: { select: { chunks: true } } },
        });

        res.status(201).json({ document: docWithChunks });

    } catch (err) {
        console.error("Upload error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

// ── GET /api/documents ───────────────────────────────────────────────
router.get("/", authenticateToken, async (req, res) => {
    try {
        const documents = await prisma.document.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: "desc" },
        });
        res.json({ documents });
    } catch (err) {
        console.error("Fetch documents error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

// ── DELETE /api/documents/:id ────────────────────────────────────────
router.delete("/:id", authenticateToken, async (req, res) => {
    try {
        const document = await prisma.document.findUnique({
            where: { id: req.params.id },
        });

        if (!document) {
            return res.status(404).json({ error: "Document not found." });
        }
        if (document.userId !== req.user.id) {
            return res.status(403).json({ error: "Access denied." });
        }

        // Delete the physical file
        if (fs.existsSync(document.path)) {
            fs.unlinkSync(document.path);
        }

        await prisma.document.delete({ where: { id: document.id } });

        res.json({ message: "Document deleted successfully." });
    } catch (err) {
        console.error("Delete error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

module.exports = router;
