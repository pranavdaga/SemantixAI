const jwt = require("jsonwebtoken");

function authenticateToken(req, res, next) {
    // Try Authorization header first, then fall back to cookie
    const authHeader = req.headers["authorization"];
    const tokenFromHeader = authHeader && authHeader.split(" ")[1];
    const tokenFromCookie = req.cookies?.accessToken;
    const token = tokenFromHeader || tokenFromCookie;

    if (!token) {
        return res.status(401).json({ error: "Access denied. No token provided." });
    }

    try {
        const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
        req.user = { id: decoded.userId, email: decoded.email };
        next();
    } catch (err) {
        return res.status(403).json({ error: "Invalid or expired token." });
    }
}

module.exports = { authenticateToken };
