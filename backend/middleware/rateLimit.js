const rateLimit = require("express-rate-limit");

// Slows down brute-force login/registration attempts without affecting normal use.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 attempts per IP per window across register/login/forgot-password
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please wait a few minutes and try again." },
});

module.exports = { authLimiter };
