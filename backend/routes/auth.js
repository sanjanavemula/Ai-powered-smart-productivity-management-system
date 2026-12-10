const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function simpleDeviceLabel(userAgent = "") {
  if (/mobile/i.test(userAgent)) return "Mobile device";
  if (/mac os/i.test(userAgent)) return "Mac";
  if (/windows/i.test(userAgent)) return "Windows PC";
  if (/linux/i.test(userAgent)) return "Linux PC";
  return "Unknown device";
}

async function issueSession(user, req, res) {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: user._id.toString(), jti }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

  const userAgent = req.headers["user-agent"] || "";
  user.sessions.push({
    tokenId: jti,
    userAgent,
    device: simpleDeviceLabel(userAgent),
    ip: req.ip,
  });
  user.loginHistory.unshift({ ip: req.ip, userAgent, device: simpleDeviceLabel(userAgent), success: true });
  user.loginHistory = user.loginHistory.slice(0, 25); // keep last 25 entries
  await user.save();

  res.cookie("token", token, COOKIE_OPTS);
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarColor: user.avatarColor,
    createdAt: user.createdAt,
  };
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ message: "An account with that email already exists" });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email: email.toLowerCase(), passwordHash });

    await issueSession(user, req, res);
    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: "Registration failed", error: err.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(401).json({ message: "Invalid email or password" });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      user.loginHistory.unshift({
        ip: req.ip,
        userAgent: req.headers["user-agent"] || "",
        device: simpleDeviceLabel(req.headers["user-agent"]),
        success: false,
      });
      await user.save();
      return res.status(401).json({ message: "Invalid email or password" });
    }

    await issueSession(user, req, res);
    res.json({ user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: "Login failed", error: err.message });
  }
});

// POST /api/auth/logout — revokes only the current session/device
router.post("/logout", requireAuth, async (req, res) => {
  req.user.sessions = req.user.sessions.filter((s) => s.tokenId !== req.jti);
  await req.user.save();
  res.clearCookie("token", COOKIE_OPTS);
  res.json({ message: "Logged out" });
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// PATCH /api/auth/me — update personal info (name, email, avatar color)
router.patch("/me", requireAuth, async (req, res) => {
  try {
    const { name, email, avatarColor } = req.body;

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ message: "Name can't be empty" });
      req.user.name = name.trim();
    }

    if (email !== undefined) {
      const normalized = email.trim().toLowerCase();
      if (!normalized) return res.status(400).json({ message: "Email can't be empty" });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
        return res.status(400).json({ message: "That doesn't look like a valid email" });
      }
      if (normalized !== req.user.email) {
        const existing = await User.findOne({ email: normalized, _id: { $ne: req.user._id } });
        if (existing) return res.status(409).json({ message: "Another account already uses that email" });
        req.user.email = normalized;
      }
    }

    if (avatarColor !== undefined) {
      if (!/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(avatarColor)) {
        return res.status(400).json({ message: "Avatar color must be a hex value like #E8944A" });
      }
      req.user.avatarColor = avatarColor;
    }

    await req.user.save();
    res.json({ user: publicUser(req.user) });
  } catch (err) {
    console.error("[auth] profile update failed:", err);
    res.status(500).json({ message: "Couldn't update your profile. Please try again." });
  }
});

// POST /api/auth/change-password — requires the current password, and signs
// out every other device (keeping the session that made this request) so a
// stolen password stops being useful the moment it's changed.
router.post("/change-password", requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current and new password are both required" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: "New password must be at least 8 characters" });
    }

    const match = await bcrypt.compare(currentPassword, req.user.passwordHash);
    if (!match) return res.status(401).json({ message: "Current password is incorrect" });

    req.user.passwordHash = await bcrypt.hash(newPassword, 12);
    req.user.sessions = req.user.sessions.filter((s) => s.tokenId === req.jti); // keep this device only
    await req.user.save();

    res.json({ message: "Password updated. You've been signed out of other devices." });
  } catch (err) {
    console.error("[auth] change-password failed:", err);
    res.status(500).json({ message: "Couldn't change your password. Please try again." });
  }
});

// GET /api/auth/sessions — device management: list active sessions
router.get("/sessions", requireAuth, async (req, res) => {
  const sessions = req.user.sessions.map((s) => ({
    id: s.tokenId,
    device: s.device,
    ip: s.ip,
    createdAt: s.createdAt,
    lastSeenAt: s.lastSeenAt,
    current: s.tokenId === req.jti,
  }));
  res.json({ sessions });
});

// DELETE /api/auth/sessions/:id — revoke a specific device/session
router.delete("/sessions/:id", requireAuth, async (req, res) => {
  req.user.sessions = req.user.sessions.filter((s) => s.tokenId !== req.params.id);
  await req.user.save();
  res.json({ message: "Session revoked" });
});

// GET /api/auth/login-history
router.get("/login-history", requireAuth, async (req, res) => {
  res.json({ history: req.user.loginHistory });
});

// POST /api/auth/forgot-password — generates a reset token.
// NOTE: sending the email requires an SMTP provider (e.g. SendGrid/SES); wire that
// in here. For now the token is returned in the response so you can test the flow.
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: (email || "").toLowerCase() });
  if (!user) return res.json({ message: "If that email exists, a reset link has been generated" });

  const resetToken = crypto.randomBytes(32).toString("hex");
  user.resetToken = crypto.createHash("sha256").update(resetToken).digest("hex");
  user.resetTokenExpires = Date.now() + 60 * 60 * 1000; // 1 hour
  await user.save();

  res.json({
    message: "Reset token generated. Hook up an email provider to send this link instead of returning it.",
    devOnlyResetToken: resetToken,
  });
});

// POST /api/auth/reset-password
router.post("/reset-password", async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword || newPassword.length < 8) {
    return res.status(400).json({ message: "A valid token and an 8+ character password are required" });
  }
  const hashed = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({ resetToken: hashed, resetTokenExpires: { $gt: Date.now() } });
  if (!user) return res.status(400).json({ message: "Reset token is invalid or expired" });

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.resetToken = undefined;
  user.resetTokenExpires = undefined;
  user.sessions = []; // force re-login everywhere after a password reset
  await user.save();

  res.json({ message: "Password updated. Please log in again." });
});

module.exports = router;
