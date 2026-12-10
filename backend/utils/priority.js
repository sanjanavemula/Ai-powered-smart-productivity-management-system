// Rule-based AI prioritization engine.
// This runs fully offline (no external API needed) so the project works out of the box.
// If ANTHROPIC_API_KEY is set, routes/ai.js will optionally enrich this with a real LLM call.

const PRIORITY_WEIGHT = { low: 10, medium: 35, high: 65, urgent: 90 };

/**
 * Computes a 0-100 urgency score for a task based on:
 * - stated priority
 * - how close the deadline is
 * - whether it's already overdue
 */
function computeAiPriorityScore(task) {
  const base = PRIORITY_WEIGHT[task.priority] ?? 35;

  if (!task.deadline) return base;

  const now = Date.now();
  const due = new Date(task.deadline).getTime();
  const hoursLeft = (due - now) / (1000 * 60 * 60);

  let deadlineBoost = 0;
  if (hoursLeft < 0) deadlineBoost = 40; // overdue
  else if (hoursLeft < 6) deadlineBoost = 35;
  else if (hoursLeft < 24) deadlineBoost = 25;
  else if (hoursLeft < 72) deadlineBoost = 12;
  else if (hoursLeft < 168) deadlineBoost = 5;

  return Math.max(0, Math.min(100, Math.round(base * 0.6 + (base + deadlineBoost) * 0.4)));
}

/**
 * Sorts tasks by urgency (highest first) and returns them enriched with aiPriorityScore.
 */
function rankTasks(tasks) {
  return tasks
    .map((t) => ({ task: t, score: computeAiPriorityScore(t) }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Produces short, human-readable suggestions from a ranked task list.
 */
function buildSuggestions(rankedTasks) {
  const suggestions = [];
  const top = rankedTasks.filter((r) => r.score >= 70).slice(0, 3);
  const low = rankedTasks.filter((r) => r.score <= 20).slice(0, 3);

  top.forEach((r) =>
    suggestions.push(`"${r.task.title}" looks urgent — consider tackling it next.`)
  );
  if (low.length) {
    suggestions.push(
      `Low-impact right now: ${low.map((r) => `"${r.task.title}"`).join(", ")}. Safe to defer.`
    );
  }
  return suggestions;
}

module.exports = { computeAiPriorityScore, rankTasks, buildSuggestions };
