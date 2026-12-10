const mongoose = require("mongoose");

const goalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    period: { type: String, enum: ["daily", "weekly", "monthly", "yearly"], required: true },
    targetValue: { type: Number, default: 1 }, // e.g. "read 5 chapters" -> target 5
    currentValue: { type: Number, default: 0 },
    dueDate: { type: Date },
    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

goalSchema.virtual("progressPct").get(function () {
  if (!this.targetValue) return 0;
  return Math.min(100, Math.round((this.currentValue / this.targetValue) * 100));
});
goalSchema.set("toJSON", { virtuals: true });

module.exports = mongoose.model("Goal", goalSchema);
