const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../lib/prisma");

const router = express.Router();

// ── Helpers ──────────────────────────────────────────────────────────
function generateAccessToken(user) {
    return jwt.sign(
        { userId: user.id, email: user.email },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: process.env.ACCESS_TOKEN_EXPIRY || "15m" }
    );
}

function generateRefreshToken(user) {
    return jwt.sign(
        { userId: user.id, email: user.email },
        process.env.REFRESH_TOKEN_SECRET,
        { expiresIn: process.env.REFRESH_TOKEN_EXPIRY || "7d" }
    );
}

function setTokenCookies(res, accessToken, refreshToken) {
    res.cookie("accessToken", accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 15 * 60 * 1000, // 15 min
    });
    res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
}

// ── POST /api/auth/signup ────────────────────────────────────────────
router.post("/signup", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ error: "Name, email, and password are required." });
        }

        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
            return res.status(409).json({ error: "Email already registered." });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const user = await prisma.user.create({
            data: { name, email, passwordHash },
        });

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        await prisma.user.update({
            where: { id: user.id },
            data: { refreshToken },
        });

        setTokenCookies(res, accessToken, refreshToken);

        res.status(201).json({
            user: { id: user.id, name: user.name, email: user.email },
            accessToken,
        });
    } catch (err) {
        console.error("Signup error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

// ── POST /api/auth/login ─────────────────────────────────────────────
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required." });
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            return res.status(401).json({ error: "Invalid credentials." });
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
            return res.status(401).json({ error: "Invalid credentials." });
        }

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        await prisma.user.update({
            where: { id: user.id },
            data: { refreshToken },
        });

        setTokenCookies(res, accessToken, refreshToken);

        res.json({
            user: { id: user.id, name: user.name, email: user.email },
            accessToken,
        });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

// ── POST /api/auth/refresh ───────────────────────────────────────────
router.post("/refresh", async (req, res) => {
    try {
        const token = req.cookies?.refreshToken || req.body.refreshToken;
        if (!token) {
            return res.status(401).json({ error: "Refresh token required." });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
        } catch {
            return res.status(403).json({ error: "Invalid refresh token." });
        }

        const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
        if (!user || user.refreshToken !== token) {
            return res.status(403).json({ error: "Invalid refresh token." });
        }

        const accessToken = generateAccessToken(user);
        const newRefreshToken = generateRefreshToken(user);

        await prisma.user.update({
            where: { id: user.id },
            data: { refreshToken: newRefreshToken },
        });

        setTokenCookies(res, accessToken, newRefreshToken);

        res.json({ accessToken });
    } catch (err) {
        console.error("Refresh error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

// ── POST /api/auth/logout ────────────────────────────────────────────
router.post("/logout", async (req, res) => {
    try {
        const token = req.cookies?.refreshToken;
        if (token) {
            try {
                const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
                await prisma.user.update({
                    where: { id: decoded.userId },
                    data: { refreshToken: null },
                });
            } catch {
                // Token invalid — still clear cookies
            }
        }

        res.clearCookie("accessToken");
        res.clearCookie("refreshToken");
        res.json({ message: "Logged out successfully." });
    } catch (err) {
        console.error("Logout error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

// ── GET /api/auth/me ─────────────────────────────────────────────────
const { authenticateToken } = require("../middleware/auth");

router.get("/me", authenticateToken, async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: { id: true, name: true, email: true, createdAt: true },
        });
        if (!user) return res.status(404).json({ error: "User not found." });
        res.json({ user });
    } catch (err) {
        console.error("Me error:", err);
        res.status(500).json({ error: "Internal server error." });
    }
});

module.exports = router;
