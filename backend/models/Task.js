const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    category: { type: String, default: "General" },
    status: { type: String, enum: ["pending", "in-progress", "completed"], default: "pending" },
    priority: { type: String, enum: ["low", "medium", "high", "urgent"], default: "medium" },
    aiPriorityScore: { type: Number, default: 0 }, // 0-100, computed by the AI prioritization engine
    deadline: { type: Date },
    completedAt: { type: Date },
    reminderSentAt: { type: Date },
    snoozedUntil: { type: Date },
  },
  { timestamps: true }
);

taskSchema.index({ user: 1, status: 1 });
taskSchema.index({ user: 1, deadline: 1 });

module.exports = mongoose.model("Task", taskSchema);
