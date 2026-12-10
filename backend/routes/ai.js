const express = require("express");
const Task = require("../models/Task");
const Goal = require("../models/Goal");
const Note = require("../models/Note");
const { requireAuth } = require("../middleware/auth");
const { rankTasks, buildSuggestions, computeAiPriorityScore } = require("../utils/priority");
const { parseAction, executeAction } = require("../utils/assistantActions");

const router = express.Router();
router.use(requireAuth);

// POST /api/ai/prioritize — recompute priority scores for all of the user's open tasks
router.post("/prioritize", async (req, res) => {
  try {
    const tasks = await Task.find({ user: req.user._id, status: { $ne: "completed" } });
    for (const t of tasks) {
      t.aiPriorityScore = computeAiPriorityScore(t);
      await t.save();
    }
    const ranked = rankTasks(tasks);
    res.json({
      order: ranked.map((r) => ({ id: r.task._id, title: r.task.title, score: r.score })),
      suggestions: buildSuggestions(ranked),
    });
  } catch (err) {
    console.error("[ai] /prioritize failed:", err);
    res.status(500).json({ message: "Couldn't re-run prioritization. Please try again." });
  }
});

// POST /api/ai/assistant — chat endpoint for the AI assistant widget.
// Works offline with simple rule-based replies about the user's own tasks.
// If ANTHROPIC_API_KEY is set in .env, it calls the real Claude API instead for open-ended chat.
// Ordered list of intents: each has a `test(lower)` matcher and either a
// static `reply` string or a `reply(ctx)` function for data-driven answers.
// Checked top to bottom; the first match wins, so more specific intents
// (e.g. "create a goal") are listed before generic ones (e.g. "help").
const INTENTS = [
  // ---- Tasks -----------------------------------------------------------
  {
    test: (l) => /(create|add|new)\b.*\btask/.test(l),
    reply:
      'Here\'s how to create a task:\n' +
      '1. Go to "Tasks" in the sidebar.\n' +
      '2. Click "+ New task".\n' +
      '3. Fill in a title (required), and optionally a description, category, priority, and deadline.\n' +
      '4. Click "Create task".\n\n' +
      'The AI scores its priority automatically — use "Re-run AI prioritization" to refresh the ranking anytime.',
  },
  {
    test: (l) => /(edit|update|change)\b.*\btask/.test(l),
    reply:
      'To edit a task: open "Tasks", then click the task row (or its "Edit" button). ' +
      'Update the title, description, category, priority, or deadline, then click "Save changes".',
  },
  { test: (l) => /delete\b.*\btask/.test(l), reply: 'To delete a task, open "Tasks" and click "Delete" next to it — you\'ll be asked to confirm first.' },
  {
    test: (l) => /(complete|mark|done)\b.*\btask/.test(l),
    reply: 'Check the checkbox next to a task on the "Tasks" page to mark it complete. Uncheck it to reopen it.',
  },
  {
    test: (l) => /categor(y|ies)/.test(l),
    reply: 'Tasks have a free-text "category" field (e.g. Work, Personal, Health) — set it when creating or editing a task, then filter by it on the Tasks page.',
  },
  {
    test: (l) => /priorit(y|ies)\b.*(level|mean|work|what)|what.*priorit/.test(l),
    reply: 'Each task has a priority of low, medium, high, or urgent, which you set yourself — it feeds into the AI\'s urgency score alongside your deadline.',
  },

  // ---- Goals -------------------------------------------------------------
  {
    test: (l) => /(create|add|new|set)\b.*\bgoal/.test(l),
    reply:
      'To create a goal:\n' +
      '1. Go to "Goals" in the sidebar.\n' +
      '2. Click "+ New goal".\n' +
      '3. Enter a title, pick a period (daily/weekly/monthly/yearly), a target value, and an optional due date.\n' +
      '4. Click "Create goal".\n\n' +
      'Use the +/- buttons on a goal card to log progress — I\'ll predict whether you\'re on track once you\'ve logged some.',
  },
  {
    test: (l) => /(update|log|track|bump)\b.*\bgoal|progress\b.*\bgoal/.test(l),
    reply: 'Use the "+" and "-" buttons on a goal\'s card on the "Goals" page to log progress toward its target value.',
  },
  { test: (l) => /delete\b.*\bgoal/.test(l), reply: 'Click "Delete" on a goal\'s card on the "Goals" page — you\'ll be asked to confirm.' },
  {
    test: (l) => /predict|forecast|on track|at risk/.test(l) && /goal/.test(l),
    reply:
      'Each goal now shows a prediction based on your logged pace: it projects a likely completion date from your progress so far, ' +
      'and — if you set a due date — flags the goal as "on track" or "at risk" so you can react early.',
  },
  {
    test: (l) => /what is a goal|goals? (page|section|feature)/.test(l),
    reply: 'Goals let you track recurring targets (daily/weekly/monthly/yearly), like "read 5 chapters" or "workout 4 times". Log progress with +/-, and I\'ll predict whether you\'re on pace to hit them.',
  },

  // ---- Notes ---------------------------------------------------------
  {
    test: (l) => /(create|add|new)\b.*\bnote/.test(l),
    reply: 'To add a note: go to "Notes" → "+ New note" → enter a title and content, optionally pin it or mark it private → "Save note".',
  },
  { test: (l) => /delete\b.*\bnote/.test(l), reply: 'Click "Delete" on a note card on the "Notes" page.' },
  { test: (l) => /pin\b.*\bnote|(★|star)/.test(l), reply: 'Click the star icon on a note to pin it — pinned notes always sort to the top.' },
  {
    test: (l) => /private note|note.*private|lock.*note|hide.*note/.test(l),
    reply:
      'Private notes stay hidden on-screen until you unlock them — handy if someone else might glance at your screen. ' +
      'On the "Notes" page, click "Set up private notes" once to create a PIN, then check "Make this note private" when creating a note. ' +
      'Locked notes show a 🔒 and an "Unlock" button that asks for your PIN.',
  },
  {
    test: (l) => /what (are|is) notes|notes? (page|section|feature)/.test(l),
    reply: 'Notes are free-form text you can pin, search, optionally attach to a task, or mark private (hidden behind a PIN).',
  },

  // ---- Pomodoro ------------------------------------------------------
  {
    test: (l) => /what is pomodoro|pomodoro technique|explain pomodoro/.test(l),
    reply:
      'The Pomodoro Technique is a focus method: work in short, timed bursts (traditionally 25 minutes), then take a short break (~5 minutes), ' +
      'repeating a few times before a longer break. It helps you stay focused and avoid burnout.',
  },
  {
    test: (l) => /pomodoro/.test(l),
    reply: 'Use the "Pomodoro" page to start a focus session, optionally linked to a task. It tracks your breaks and daily session count so you can see your focus patterns over time.',
  },

  // ---- Calendar / holidays -------------------------------------------
  {
    test: (l) => /reschedule|drag.*(task|calendar)/.test(l),
    reply: 'On the "Calendar" page, drag a task\'s card from one day and drop it on another to change its deadline.',
  },
  {
    test: (l) => /holiday|festival/.test(l),
    reply:
      'The "Calendar" page now shows national holidays and major festivals for the month you\'re viewing, marked with 🎉 on each day and listed below the grid. ' +
      'Movable/lunar festivals (Diwali, Holi, Eid, etc.) are labeled "predicted" since their exact date depends on the lunar calendar or moon sighting.',
  },

  // ---- Notifications / Reports / Security / Profile -------------------
  {
    test: (l) => /notification/.test(l),
    reply: 'The "Notifications" page lists alerts like deadlines approaching, goals achieved, and weekly reports being ready.',
  },
  {
    test: (l) => /report/.test(l),
    reply: 'The "Reports" page shows your productivity trends — completion rates and patterns over daily/weekly/monthly periods.',
  },
  {
    test: (l) => /login history|session|security|device/.test(l),
    reply: 'Check "Profile & security" to see your login history and active sessions, and to log out other devices.',
  },
  {
    test: (l) => /productivity score/.test(l),
    reply: 'Your productivity score (shown on the Dashboard) reflects the share of your tasks completed — it updates as you complete or add tasks.',
  },

  // ---- General help / fallback ----------------------------------------
  {
    test: (l) => /how do i|how to|get started|^help$|^\?$/.test(l),
    reply:
      "Happy to help you get around TaskFlow AI. A few common things:\n" +
      '• Create a task: "Tasks" → "+ New task".\n' +
      '• Set a goal: "Goals" → "+ New goal" — I\'ll predict if you\'re on pace once you log progress.\n' +
      '• Save a note: "Notes" → "+ New note" (mark it private to hide it behind a PIN).\n' +
      '• Track focus time: "Pomodoro".\n' +
      '• See holidays/festivals: "Calendar".\n' +
      "What would you like to do?",
  },
];

function buildRuleBasedReply(message, tasks, ranked) {
  const lower = message.toLowerCase();

  for (const intent of INTENTS) {
    if (intent.test(lower)) {
      return typeof intent.reply === "function" ? intent.reply({ tasks, ranked }) : intent.reply;
    }
  }

  if (lower.includes("priorit") || lower.includes("what should i") || lower.includes("next")) {
    const top = ranked[0];
    return top
      ? `Based on your deadlines and priority levels, I'd start with "${top.task.title}" (urgency ${top.score}/100).`
      : "You don't have any open tasks right now — nice work staying on top of things!";
  }
  if (lower.includes("overdue")) {
    const overdue = tasks.filter((t) => t.deadline && new Date(t.deadline) < new Date());
    return overdue.length
      ? `You have ${overdue.length} overdue task(s): ${overdue.map((t) => t.title).join(", ")}.`
      : "You have no overdue tasks right now.";
  }
  if (lower.includes("how many") || lower.includes("count")) {
    return `You currently have ${tasks.length} open task(s).`;
  }
  return (
    'I can help with prioritizing tasks, overdue items, your daily summary, or walk you through any feature — ' +
    'tasks, goals (with pace predictions), notes (including private notes), Pomodoro, or the calendar\'s holidays. ' +
    'Try asking something like "how do I create a goal?" or "what is pomodoro?"'
  );
}

router.post("/assistant", async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) return res.status(400).json({ message: "message is required" });

    const tasks = await Task.find({ user: req.user._id, status: { $ne: "completed" } });
    const ranked = rankTasks(tasks);

    // Does this message look like a command ("create a task ...", "delete goal ...",
    // etc.) rather than a question? If so, actually do it instead of just explaining.
    const action = parseAction(message);
    if (action) {
      const [openGoals, notes] = await Promise.all([
        Goal.find({ user: req.user._id, completed: false }),
        Note.find({ user: req.user._id }),
      ]);
      const result = await executeAction(action, req.user._id, { openTasks: tasks, openGoals, notes });
      if (result) {
        return res.json({ reply: result.reply, mode: "action", refresh: result.resource ? [result.resource] : [] });
      }
    }

    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const context = ranked
          .slice(0, 10)
          .map(
            (r) =>
              `- ${r.task.title} (priority ${r.task.priority}, score ${r.score}${
                r.task.deadline ? `, due ${new Date(r.task.deadline).toDateString()}` : ""
              })`
          )
          .join("\n");

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000); // don't hang forever on a flaky network

        const response = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "content-type": "application/json",
            "x-api-key": process.env.ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-sonnet-5", // must be a real, currently-available model string
            max_tokens: 400,
            system:
              "You are a concise productivity assistant inside a task management app called TaskFlow AI. " +
              "Use the user's task list context to give short, practical answers about scheduling, priorities, and productivity. " +
              "You can also explain how to use the app, and should proactively resolve how-to questions rather than giving vague answers. Key flows:\n" +
              '- Create a task: Tasks page → "+ New task" → enter title (required), description, category, priority, deadline → "Create task".\n' +
              '- Edit a task: Tasks page → click the task row or its "Edit" button → change fields → "Save changes".\n' +
              '- Complete a task: check its checkbox on the Tasks page.\n' +
              '- Delete a task: "Delete" button on the task row (asks for confirmation).\n' +
              '- Re-rank by AI: "Re-run AI prioritization" button on the Tasks page.\n' +
              '- Create a goal: Goals page → "+ New goal" → title, period (daily/weekly/monthly/yearly), target value, optional due date.\n' +
              '- Log goal progress: "+"/"-" buttons on a goal card. Each goal shows an AI prediction (projected completion date, and "on track"/"at risk" if a due date is set) based on the user\'s logged pace.\n' +
              '- Notes: Notes page → "+ New note" → title/content, optionally pinned. Notes can be marked "private", which hides their content on-screen behind a PIN the user sets once via "Set up private notes" — this protects against shoulder-surfing, not a separate login.\n' +
              '- Pomodoro: a focus-timer technique (work in short timed bursts with short breaks) — the Pomodoro page runs sessions and tracks daily count.\n' +
              '- Calendar: drag a task card between days to reschedule its deadline; the page also lists national holidays and major Indian festivals for the visible month (movable/lunar festivals are marked "predicted" since exact dates depend on the lunar calendar or moon sighting).\n' +
              "Other pages: Dashboard (overview), Reports, Notifications, Profile & security (login history, sessions).\n" +
              "Keep replies under 120 words, and use numbered steps when explaining how to do something.",
            messages: [
              { role: "user", content: `My current tasks:\n${context || "(none)"}\n\nQuestion: ${message}` },
            ],
          }),
        });
        clearTimeout(timeout);

        if (!response.ok) {
          const errBody = await response.text();
          throw new Error(`Anthropic API responded ${response.status}: ${errBody}`);
        }

        const data = await response.json();
        const text = (data.content || []).map((b) => b.text || "").join("\n").trim();
        return res.json({ reply: text || buildRuleBasedReply(message, tasks, ranked), mode: "llm" });
      } catch (err) {
        console.error("[ai] Anthropic API call failed, falling back to rule-based reply:", err.message);
        // fall through to the offline reply below rather than failing the request
      }
    }

    const reply = buildRuleBasedReply(message, tasks, ranked);
    res.json({ reply, mode: "rule-based" });
  } catch (err) {
    console.error("[ai] /assistant crashed:", err);
    res.status(500).json({ message: "The assistant hit an unexpected error. Please try again." });
  }
});

module.exports = router;
