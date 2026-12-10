const express = require("express");
const Task = require("../models/Task");
const Notification = require("../models/Notification");
const { requireAuth } = require("../middleware/auth");
const { computeAiPriorityScore } = require("../utils/priority");
const { normalizeDate } = require("../utils/dates");

const router = express.Router();
router.use(requireAuth);

// GET /api/tasks?status=&priority=&category=&search=&sortBy=&order=
router.get("/", async (req, res) => {
  try {
    const { status, priority, category, search, deadlineBefore, deadlineAfter, sortBy, order } = req.query;
    const filter = { user: req.user._id };
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (category) filter.category = category;
    if (search) filter.title = { $regex: search, $options: "i" };
    if (deadlineBefore || deadlineAfter) {
      filter.deadline = {};
      if (deadlineBefore) filter.deadline.$lte = new Date(deadlineBefore);
      if (deadlineAfter) filter.deadline.$gte = new Date(deadlineAfter);
    }

    const sortField = ["deadline", "priority", "title", "createdAt", "aiPriorityScore"].includes(sortBy)
      ? sortBy
      : "createdAt";
    const sortOrder = order === "asc" ? 1 : -1;

    const tasks = await Task.find(filter).sort({ [sortField]: sortOrder });
    res.json({ tasks });
  } catch (err) {
    console.error("[tasks] list failed:", err);
    res.status(500).json({ message: "Couldn't load tasks. Please try again." });
  }
});

// POST /api/tasks
router.post("/", async (req, res) => {
  try {
    const { title, description, category, priority, deadline } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ message: "Title is required" });

    let normalizedDeadline;
    try {
      normalizedDeadline = normalizeDate(deadline);
    } catch {
      return res.status(400).json({ message: "That deadline isn't a valid date" });
    }

    const task = new Task({
      user: req.user._id,
      title: title.trim(),
      description,
      category,
      priority: priority || "medium",
      deadline: normalizedDeadline || undefined,
    });
    task.aiPriorityScore = computeAiPriorityScore(task);
    await task.save();

    await Notification.create({
      user: req.user._id,
      type: "task_assigned",
      message: `New task created: "${task.title}"`,
    });

    res.status(201).json({ task });
  } catch (err) {
    console.error("[tasks] create failed:", err);
    res.status(500).json({ message: "Couldn't create the task. Please try again." });
  }
});

// PATCH /api/tasks/:id
router.patch("/:id", async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ message: "Task not found" });

    const oldDeadline = task.deadline?.getTime();

    // Text/enum fields copy over as-is
    ["title", "description", "category", "priority", "status"].forEach((field) => {
      if (field in req.body) task[field] = req.body[field];
    });

    // Date fields need normalizing: "" from a cleared date input must become null,
    // not be handed to Mongoose as-is (which throws a CastError and used to abort the whole save).
    try {
      if ("deadline" in req.body) task.deadline = normalizeDate(req.body.deadline);
      if ("snoozedUntil" in req.body) task.snoozedUntil = normalizeDate(req.body.snoozedUntil);
    } catch {
      return res.status(400).json({ message: "That date isn't valid" });
    }

    if (req.body.status === "completed" && !task.completedAt) {
      task.completedAt = new Date();
      await Notification.create({
        user: req.user._id,
        type: "task_completed",
        message: `Task completed: "${task.title}"`,
      });
    }
    if (req.body.status && req.body.status !== "completed") {
      task.completedAt = undefined;
    }

    // Re-prioritize if deadline or priority changed
    const newDeadlineTime = task.deadline?.getTime();
    const deadlineChanged = "deadline" in req.body && newDeadlineTime !== oldDeadline;
    if (deadlineChanged || req.body.priority) {
      task.aiPriorityScore = computeAiPriorityScore(task);
    }

    await task.save();
    res.json({ task });
  } catch (err) {
    console.error("[tasks] update failed:", err);
    res.status(500).json({ message: "Couldn't update the task. Please try again." });
  }
});

// DELETE /api/tasks/:id
router.delete("/:id", async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ message: "Task not found" });
    res.json({ message: "Task deleted" });
  } catch (err) {
    console.error("[tasks] delete failed:", err);
    res.status(500).json({ message: "Couldn't delete the task. Please try again." });
  }
});

// GET /api/tasks/meta/calendar?from=&to=  -> tasks with deadlines in a range, for calendar views
router.get("/meta/calendar", async (req, res) => {
  try {
    const { from, to } = req.query;
    const filter = { user: req.user._id, deadline: { $ne: null } };
    if (from || to) {
      filter.deadline = {};
      if (from) filter.deadline.$gte = new Date(from);
      if (to) filter.deadline.$lte = new Date(to);
    }
    const tasks = await Task.find(filter).sort({ deadline: 1 });
    res.json({ tasks });
  } catch (err) {
    console.error("[tasks] calendar failed:", err);
    res.status(500).json({ message: "Couldn't load calendar tasks. Please try again." });
  }
});

module.exports = router;
