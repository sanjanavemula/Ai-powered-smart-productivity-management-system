const mongoose = require("mongoose");

const pomodoroSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
    durationMinutes: { type: Number, default: 25 },
    status: { type: String, enum: ["running", "completed", "abandoned"], default: "running" },
    completed: { type: Boolean, default: false }, // kept for backward compatibility with existing data/queries
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PomodoroSession", pomodoroSessionSchema);
