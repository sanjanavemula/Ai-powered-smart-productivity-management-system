const jwt = require("jsonwebtoken");
const User = require("../models/User");

/**
 * Verifies the JWT (sent as an httpOnly cookie "token"), confirms the session
 * (jti) hasn't been revoked (e.g. via "log out this device"), and attaches
 * req.user to the request.
 */
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ message: "Not authenticated" });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: "User no longer exists" });

    const sessionStillValid = user.sessions.some((s) => s.tokenId === payload.jti);
    if (!sessionStillValid) {
      return res.status(401).json({ message: "Session expired or revoked. Please log in again." });
    }

    req.user = user;
    req.jti = payload.jti;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

module.exports = { requireAuth };
