const mongoose = require("mongoose");

const loginHistorySchema = new mongoose.Schema(
  {
    ip: String,
    userAgent: String,
    device: String,
    success: { type: Boolean, default: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    tokenId: { type: String, required: true }, // jti stored so it can be revoked
    userAgent: String,
    device: String,
    ip: String,
    createdAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    avatarColor: { type: String, default: "#E8944A" },
    resetToken: String,
    resetTokenExpires: Date,
    notePinHash: { type: String, default: null }, // hashed PIN used to unlock "private" notes
    loginHistory: [loginHistorySchema],
    sessions: [sessionSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
