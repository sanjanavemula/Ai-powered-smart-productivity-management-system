const express = require("express");
const mongoose = require("mongoose");
const PomodoroSession = require("../models/PomodoroSession");
const Task = require("../models/Task");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

// POST /api/pomodoro/start
router.post("/start", async (req, res) => {
  try {
    const { task, durationMinutes } = req.body;

    let taskId = null;
    if (task) {
      if (!mongoose.Types.ObjectId.isValid(task)) {
        return res.status(400).json({ message: "That task id isn't valid" });
      }
      const owned = await Task.findOne({ _id: task, user: req.user._id });
      if (!owned) return res.status(404).json({ message: "That task wasn't found" });
      taskId = owned._id;
    }

    const session = await PomodoroSession.create({
      user: req.user._id,
      task: taskId,
      durationMinutes: durationMinutes || 25,
    });
    const populated = await session.populate("task", "title");
    res.status(201).json({ session: populated });
  } catch (err) {
    console.error("[pomodoro] start failed:", err);
    res.status(500).json({ message: "Couldn't start the timer. Please try again." });
  }
});

// PATCH /api/pomodoro/:id/complete
router.patch("/:id/complete", async (req, res) => {
  try {
    const session = await PomodoroSession.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { status: "completed", completed: true, endedAt: new Date() },
      { new: true }
    );
    if (!session) return res.status(404).json({ message: "Session not found" });
    res.json({ session });
  } catch (err) {
    console.error("[pomodoro] complete failed:", err);
    res.status(500).json({ message: "Couldn't complete the session. Please try again." });
  }
});

// PATCH /api/pomodoro/:id/cancel — stop a session early without counting it as completed
router.patch("/:id/cancel", async (req, res) => {
  try {
    const session = await PomodoroSession.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { status: "abandoned", completed: false, endedAt: new Date() },
      { new: true }
    );
    if (!session) return res.status(404).json({ message: "Session not found" });
    res.json({ session });
  } catch (err) {
    console.error("[pomodoro] cancel failed:", err);
    res.status(500).json({ message: "Couldn't cancel the session. Please try again." });
  }
});

// GET /api/pomodoro/active — the most recent running session (if any), so the
// timer can resume correctly after a page refresh or navigating away — instead
// of resetting every time the component unmounts.
// A session counts as "stale" once it's run more than 3x its planned duration,
// so a forgotten tab doesn't resume as a multi-hour timer.
router.get("/active", async (req, res) => {
  try {
    const session = await PomodoroSession.findOne({ user: req.user._id, status: "running" })
      .sort({ createdAt: -1 })
      .populate("task", "title");

    if (!session) return res.json({ session: null });

    const ageMinutes = (Date.now() - new Date(session.startedAt).getTime()) / 60000;
    if (ageMinutes > session.durationMinutes * 3) {
      session.status = "abandoned";
      session.endedAt = new Date();
      await session.save();
      return res.json({ session: null });
    }

    res.json({ session });
  } catch (err) {
    console.error("[pomodoro] active lookup failed:", err);
    res.status(500).json({ message: "Couldn't check for an active session." });
  }
});

// GET /api/pomodoro/today
router.get("/today", async (req, res) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const sessions = await PomodoroSession.find({ user: req.user._id, createdAt: { $gte: startOfDay } });
    res.json({ sessions, completedCount: sessions.filter((s) => s.status === "completed").length });
  } catch (err) {
    console.error("[pomodoro] today lookup failed:", err);
    res.status(500).json({ message: "Couldn't load today's sessions." });
  }
});

module.exports = router;
