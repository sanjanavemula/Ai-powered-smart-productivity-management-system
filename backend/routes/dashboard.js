const express = require("express");
const Task = require("../models/Task");
const Goal = require("../models/Goal");
const { requireAuth } = require("../middleware/auth");
const { rankTasks, buildSuggestions } = require("../utils/priority");

const router = express.Router();
router.use(requireAuth);

// GET /api/dashboard/overview
router.get("/overview", async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const allTasks = await Task.find({ user: userId });

  const todaysTasks = allTasks.filter(
    (t) => t.deadline && t.deadline >= startOfDay && t.deadline <= endOfDay && t.status !== "completed"
  );
  const upcoming = allTasks.filter(
    (t) => t.deadline && t.deadline > endOfDay && t.deadline <= in7Days && t.status !== "completed"
  );
  const overdue = allTasks.filter((t) => t.deadline && t.deadline < now && t.status !== "completed");
  const completed = allTasks.filter((t) => t.status === "completed");

  const productivityScore =
    allTasks.length === 0 ? 0 : Math.round((completed.length / allTasks.length) * 100);

  const goals = await Goal.find({ user: userId }).sort({ createdAt: -1 }).limit(5);

  const ranked = rankTasks(allTasks.filter((t) => t.status !== "completed"));
  const suggestions = buildSuggestions(ranked);

  res.json({
    todaysTasks,
    upcoming,
    overdue,
    productivityScore,
    totalTasks: allTasks.length,
    completedTasks: completed.length,
    goals,
    aiSuggestions: suggestions,
    recommendedOrder: ranked.slice(0, 5).map((r) => ({ id: r.task._id, title: r.task.title, score: r.score })),
  });
});

// GET /api/dashboard/productivity?range=daily|weekly|monthly
router.get("/productivity", async (req, res) => {
  const userId = req.user._id;
  const range = req.query.range || "weekly";
  const now = new Date();
  const daysBack = range === "daily" ? 1 : range === "monthly" ? 30 : 7;
  const from = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);

  const tasks = await Task.find({ user: userId, createdAt: { $gte: from } });
  const completedTasks = tasks.filter((t) => t.status === "completed" && t.completedAt);

  // Hour-of-day distribution of completions -> most/least productive hours
  const hourCounts = new Array(24).fill(0);
  completedTasks.forEach((t) => {
    const h = new Date(t.completedAt).getHours();
    hourCounts[h] += 1;
  });
  const maxCount = Math.max(...hourCounts, 0);
  const minCount = Math.min(...hourCounts.filter((c) => c > 0), 0);
  const mostProductiveHours = hourCounts
    .map((c, h) => ({ hour: h, count: c }))
    .filter((x) => x.count === maxCount && maxCount > 0)
    .map((x) => x.hour);
  const leastProductiveHours = hourCounts
    .map((c, h) => ({ hour: h, count: c }))
    .filter((x) => x.count === minCount && minCount > 0)
    .map((x) => x.hour);

  const completionRate = tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

  const suggestions = [];
  if (completionRate < 50) suggestions.push("Try breaking large tasks into smaller ones to build momentum.");
  if (mostProductiveHours.length) {
    suggestions.push(`You tend to finish the most tasks around ${mostProductiveHours.join(", ")}:00 — schedule deep work then.`);
  }
  if (tasks.filter((t) => t.status !== "completed" && t.deadline && t.deadline < now).length > 0) {
    suggestions.push("You have overdue tasks — consider re-prioritizing or splitting them.");
  }

  res.json({
    range,
    totalTasks: tasks.length,
    completedTasks: completedTasks.length,
    completionRate,
    mostProductiveHours,
    leastProductiveHours,
    suggestions,
  });
});

module.exports = router;
