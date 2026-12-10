const express = require("express");
const Goal = require("../models/Goal");
const Notification = require("../models/Notification");
const { requireAuth } = require("../middleware/auth");
const { predictGoal } = require("../utils/goalPrediction");

const router = express.Router();
router.use(requireAuth);

function withPrediction(goal) {
  const json = goal.toJSON();
  json.prediction = predictGoal(goal);
  return json;
}

router.get("/", async (req, res) => {
  const { period } = req.query;
  const filter = { user: req.user._id };
  if (period) filter.period = period;
  const goals = await Goal.find(filter).sort({ createdAt: -1 });
  res.json({ goals: goals.map(withPrediction) });
});

router.post("/", async (req, res) => {
  const { title, period, targetValue, dueDate } = req.body;
  if (!title || !period) return res.status(400).json({ message: "Title and period are required" });
  const goal = await Goal.create({ user: req.user._id, title, period, targetValue: targetValue || 1, dueDate });
  res.status(201).json({ goal: withPrediction(goal) });
});

router.patch("/:id", async (req, res) => {
  const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
  if (!goal) return res.status(404).json({ message: "Goal not found" });

  ["title", "period", "targetValue", "currentValue", "dueDate"].forEach((f) => {
    if (f in req.body) goal[f] = req.body[f];
  });

  const wasCompleted = goal.completed;
  if (goal.currentValue >= goal.targetValue) goal.completed = true;
  await goal.save();

  if (goal.completed && !wasCompleted) {
    await Notification.create({
      user: req.user._id,
      type: "goal_achieved",
      message: `Goal achieved: "${goal.title}"`,
    });
  }

  res.json({ goal: withPrediction(goal) });
});

router.delete("/:id", async (req, res) => {
  const goal = await Goal.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!goal) return res.status(404).json({ message: "Goal not found" });
  res.json({ message: "Goal deleted" });
});

module.exports = router;
