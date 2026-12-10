const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Predicts whether a goal is on track, based on a simple linear projection:
 * "progress per day so far" extrapolated forward to the target value.
 * This is intentionally simple (no external data needed) but gives a useful,
 * honest signal rather than a black-box guess.
 */
function predictGoal(goal) {
  if (goal.completed) {
    return { status: "completed", message: "Goal already completed — nice work!" };
  }

  const now = new Date();
  const created = new Date(goal.createdAt || now);
  const daysElapsed = Math.max(1, (now - created) / DAY_MS);
  const pacePerDay = goal.currentValue / daysElapsed;

  if (goal.currentValue <= 0 || pacePerDay <= 0) {
    return {
      status: "no-data",
      message: "No progress logged yet — add some progress to get a completion estimate.",
    };
  }

  const remaining = Math.max(0, goal.targetValue - goal.currentValue);
  if (remaining === 0) {
    return { status: "completed", message: "Target reached — mark it complete!" };
  }

  const daysNeeded = remaining / pacePerDay;
  const predictedCompletionDate = new Date(now.getTime() + daysNeeded * DAY_MS);

  if (goal.dueDate) {
    const due = new Date(goal.dueDate);
    const onTrack = predictedCompletionDate <= due;
    return {
      status: onTrack ? "on-track" : "at-risk",
      predictedCompletionDate,
      message: onTrack
        ? `On track — at your current pace you'll hit the target around ${predictedCompletionDate.toDateString()}, ahead of the ${due.toDateString()} deadline.`
        : `At risk — at your current pace you won't reach the target until around ${predictedCompletionDate.toDateString()}, after the ${due.toDateString()} deadline. Consider picking up the pace or adjusting the due date.`,
    };
  }

  return {
    status: "projected",
    predictedCompletionDate,
    message: `At your current pace, you're projected to hit the target around ${predictedCompletionDate.toDateString()}.`,
  };
}

module.exports = { predictGoal };
