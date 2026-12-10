const express = require("express");
const bcrypt = require("bcryptjs");
const Note = require("../models/Note");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

// --- Private notes PIN management -----------------------------------------
// Private notes aren't a separate access-control boundary (all notes already
// belong to one authenticated user) — the PIN is a "shoulder-surfing" lock:
// it keeps a note's content hidden on-screen until unlocked, e.g. if someone
// else is looking at your screen. The PIN is hashed, never stored in plain text.

// GET /api/notes/privacy/status — whether the user has set a PIN yet
router.get("/privacy/status", (req, res) => {
  res.json({ hasPin: Boolean(req.user.notePinHash) });
});

// POST /api/notes/privacy/pin — set or change the PIN
// body: { pin, currentPin? } — currentPin required only if a PIN is already set
router.post("/privacy/pin", async (req, res) => {
  const { pin, currentPin } = req.body;
  if (!pin || !/^\d{4,8}$/.test(pin)) {
    return res.status(400).json({ message: "PIN must be 4-8 digits." });
  }
  const user = await User.findById(req.user._id);
  if (user.notePinHash) {
    if (!currentPin) return res.status(400).json({ message: "Enter your current PIN to change it." });
    const matches = await bcrypt.compare(currentPin, user.notePinHash);
    if (!matches) return res.status(401).json({ message: "Current PIN is incorrect." });
  }
  user.notePinHash = await bcrypt.hash(pin, 10);
  await user.save();
  res.json({ message: "PIN saved." });
});

// POST /api/notes/privacy/verify — check a PIN attempt, used to unlock notes client-side
router.post("/privacy/verify", async (req, res) => {
  const { pin } = req.body;
  const user = await User.findById(req.user._id);
  if (!user.notePinHash) return res.status(400).json({ message: "No PIN has been set yet." });
  const valid = await bcrypt.compare(pin || "", user.notePinHash);
  res.json({ valid });
});

// ---------------------------------------------------------------------------

// GET /api/notes?search=&pinned=
router.get("/", async (req, res) => {
  const { search, pinned } = req.query;
  const filter = { user: req.user._id };
  if (pinned === "true") filter.pinned = true;
  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { content: { $regex: search, $options: "i" } },
    ];
  }
  const notes = await Note.find(filter).sort({ pinned: -1, updatedAt: -1 });
  res.json({ notes });
});

router.post("/", async (req, res) => {
  const { title, content, task, pinned, private: isPrivate } = req.body;
  if (!title) return res.status(400).json({ message: "Title is required" });
  const note = await Note.create({
    user: req.user._id,
    title,
    content,
    task: task || null,
    pinned: !!pinned,
    private: !!isPrivate,
  });
  res.status(201).json({ note });
});

router.patch("/:id", async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
  if (!note) return res.status(404).json({ message: "Note not found" });
  ["title", "content", "task", "pinned", "private"].forEach((f) => {
    if (f in req.body) note[f] = req.body[f];
  });
  await note.save();
  res.json({ note });
});

router.delete("/:id", async (req, res) => {
  const note = await Note.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!note) return res.status(404).json({ message: "Note not found" });
  res.json({ message: "Note deleted" });
});

module.exports = router;
