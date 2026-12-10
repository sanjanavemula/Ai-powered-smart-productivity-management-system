// Lets the AI assistant DO things (create a task/goal/note, complete or delete
// a task/goal/note, log progress on a goal) instead of only explaining how —
// parsed with lightweight regexes so it works fully offline, no LLM required.
//
// Every action type is gated behind an *anchored* trigger regex (the message
// must start with something like "create a task ..."). This matters: a loose
// "does the message mention the words create/task anywhere" check would also
// match plain questions like "how do I create a task?" and silently create a
// junk task titled "how do i create a task" instead of answering the
// question. Anchoring trades a bit of recall (mid-sentence commands like "I
// want you to create a task..." won't match) for avoiding false positives,
// which matters much more for an assistant that can actually write to the
// database.

const Task = require("../models/Task");
const Goal = require("../models/Goal");
const Note = require("../models/Note");
const Notification = require("../models/Notification");
const { computeAiPriorityScore } = require("./priority");

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const PREFIX = "(?:please\\s+)?(?:can you\\s+|could you\\s+|would you\\s+)?";

function addDays(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
function endOfDay(d) {
  const r = new Date(d);
  r.setHours(23, 59, 0, 0);
  return r;
}

/** Resolves a loose date phrase ("tomorrow", "next friday", "in 3 days", "2026-08-01") to a Date, or null. */
function resolveDateString(raw) {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  const now = new Date();

  if (/^today$/.test(s)) return endOfDay(now);
  if (/^tomorrow$/.test(s)) return endOfDay(addDays(now, 1));

  let m;
  if ((m = s.match(/^in\s+(\d+)\s*day/))) return endOfDay(addDays(now, Number(m[1])));
  if ((m = s.match(/^in\s+(\d+)\s*week/))) return endOfDay(addDays(now, Number(m[1]) * 7));

  if ((m = s.match(/^(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/))) {
    const targetDow = WEEKDAYS.indexOf(m[2]);
    let diff = (targetDow - now.getDay() + 7) % 7;
    if (diff === 0 || m[1]) diff = diff === 0 ? 7 : diff;
    return endOfDay(addDays(now, diff));
  }

  const parsed = new Date(raw);
  if (!isNaN(parsed.getTime())) return parsed;
  return null;
}

const PERIOD_PHRASES = [
  { re: /\b(?:every\s+day|daily|today)\b/i, period: "daily" },
  { re: /\b(?:every\s+week|weekly|this\s+week)\b/i, period: "weekly" },
  { re: /\b(?:every\s+month|monthly|this\s+month)\b/i, period: "monthly" },
  { re: /\b(?:every\s+year|yearly|annually|this\s+year)\b/i, period: "yearly" },
];
const TRAILING_DATE_RE = /\s+(today|tomorrow|(?:next\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))\s*$/i;

/** Pulls a trailing bare date phrase ("... tomorrow", "... next friday") off the end of a title, if present. */
function splitTrailingDate(title) {
  const m = title.match(TRAILING_DATE_RE);
  if (!m) return { title, deadline: null };
  return { title: title.slice(0, m.index).trim(), deadline: resolveDateString(m[1]) };
}

function extractQuoted(text) {
  const m = text.match(/["“]([^"”]+)["”]/);
  return m ? m[1].trim() : null;
}

function extractClause(text, keywordsRe) {
  const re = new RegExp(
    `\\b(?:${keywordsRe})\\s+(?:on\\s+|of\\s+|is\\s+|:\\s*)?(.+?)(?=\\s+\\b(?:due|by|deadline|priority|category|target|period)\\b|$)`,
    "i"
  );
  const m = text.match(re);
  return m ? m[1].trim() : null;
}

function stripClauses(text) {
  return text
    .replace(/\b(?:with\s+)?priority\s*(?:is|:)?\s*(low|medium|high|urgent)\b/gi, "")
    .replace(/\b(low|medium|high|urgent)\s*priority\b/gi, "")
    .replace(/\bcategory\s*(?:is|:)?\s*[a-z0-9][a-z0-9 ]*?(?=\s+\b(?:due|by|deadline|priority|target|period)\b|$)/gi, "")
    .replace(/\b(?:due|by|deadline)\s+(?:on\s+)?.+?(?=\s+\b(?:priority|category|target|period)\b|$)/gi, "")
    .replace(/\btarget\s*(?:of|is|:)?\s*\d+\b/gi, "")
    .replace(/\bperiod\s*(?:is|:)?\s*(daily|weekly|monthly|yearly)\b/gi, "")
    .replace(/\b(daily|weekly|monthly|yearly)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["'.:,\-]+|["'.:,\-]+$/g, "")
    .trim();
}

const TASK_TRIGGER = new RegExp(`^${PREFIX}(?:create|add|make)\\s+(?:a\\s+|an\\s+|the\\s+)?(?:new\\s+)?task\\s*(?:called|named|titled|to|for|:)?\\s*`, "i");
const REMIND_TRIGGER = new RegExp(`^${PREFIX}remind me to\\s*`, "i");
const GOAL_TRIGGER = new RegExp(`^${PREFIX}(?:create|add|make|set)\\s+(?:a\\s+|an\\s+|the\\s+)?(?:new\\s+)?goal\\s*(?:called|named|titled|to|for|:)?\\s*`, "i");
const NOTE_TRIGGER = new RegExp(`^${PREFIX}(?:create|add|make|save|write)\\s+(?:a\\s+|an\\s+|the\\s+)?(?:new\\s+)?note\\s*(?:called|named|titled|saying|that says|about|:)?\\s*`, "i");
const COMPLETE_TRIGGER = new RegExp(`^${PREFIX}(?:mark|complete|finish|close)\\s+(?:the\\s+)?(?:task\\s*)?(?:called|named|:)?\\s*`, "i");
const DELETE_TASK_TRIGGER = new RegExp(`^${PREFIX}(?:delete|remove|cancel)\\s+(?:the\\s+)?task\\s*(?:called|named|:)?\\s*`, "i");
const DELETE_GOAL_TRIGGER = new RegExp(`^${PREFIX}(?:delete|remove|cancel)\\s+(?:the\\s+)?goal\\s*(?:called|named|:)?\\s*`, "i");
const DELETE_NOTE_TRIGGER = new RegExp(`^${PREFIX}(?:delete|remove)\\s+(?:the\\s+)?note\\s*(?:called|named|:)?\\s*`, "i");
const BUMP_GOAL_TRIGGER = new RegExp(`^${PREFIX}(?:add|log|record)\\s+`, "i");

/**
 * Parses a chat message into an action the assistant can execute directly.
 * Returns null if the message doesn't look like a command (i.e. it's a
 * question) — the caller should fall back to a normal informational reply.
 */
function parseAction(message) {
  const trimmed = message.trim();

  // --- Create task (or "remind me to ...") -------------------------------
  if (TASK_TRIGGER.test(trimmed) || REMIND_TRIGGER.test(trimmed)) {
    const priorityMatch = /\b(low|medium|high|urgent)\b/i.exec(trimmed);
    const category = extractClause(trimmed, "category");
    const deadlineRaw = extractClause(trimmed, "due|by|deadline");
    let title = extractQuoted(trimmed);
    if (!title) {
      let rest = stripClauses(trimmed);
      rest = REMIND_TRIGGER.test(trimmed) ? rest.replace(REMIND_TRIGGER, "") : rest.replace(TASK_TRIGGER, "");
      title = rest.trim();
    }
    let deadline = deadlineRaw ? resolveDateString(deadlineRaw) : undefined;
    if (!deadline && title) {
      const split = splitTrailingDate(title);
      if (split.deadline) {
        title = split.title;
        deadline = split.deadline;
      }
    }
    if (title && title.length >= 2) {
      return {
        type: "create_task",
        title,
        priority: priorityMatch ? priorityMatch[1].toLowerCase() : undefined,
        category: category || undefined,
        deadline,
      };
    }
    return null; // matched the trigger but couldn't find a usable title — let the caller ask/explain
  }

  // --- Create goal ---------------------------------------------------
  if (GOAL_TRIGGER.test(trimmed)) {
    const dueRaw = extractClause(trimmed, "by|due");
    let title = extractQuoted(trimmed);
    if (!title) {
      title = stripClauses(trimmed).replace(GOAL_TRIGGER, "").trim();
    }

    let period = "weekly";
    for (const { re, period: p } of PERIOD_PHRASES) {
      if (re.test(title)) {
        period = p;
        title = title.replace(re, "").replace(/\s+/g, " ").trim();
        break;
      }
    }

    let targetValue = 1;
    const explicitTarget = title.match(/\btarget\s*(?:of|is|:)?\s*(\d+)\b/i) || title.match(/\b(\d+)\s*(?:times|x)\b/i);
    if (explicitTarget) {
      targetValue = Number(explicitTarget[1]);
      title = title.replace(explicitTarget[0], "").replace(/\s+/g, " ").trim();
    } else {
      const bareNumber = title.match(/\b(\d+)\b/);
      if (bareNumber) {
        targetValue = Number(bareNumber[1]);
        title = title.replace(bareNumber[0], "").replace(/\s+/g, " ").trim();
      }
    }
    title = title.replace(/^(?:of|to)\s+/i, "").trim();

    if (title && title.length >= 2) {
      return {
        type: "create_goal",
        title,
        targetValue,
        period,
        dueDate: dueRaw ? resolveDateString(dueRaw) : undefined,
      };
    }
    return null;
  }

  // --- Create note -----------------------------------------------------
  if (NOTE_TRIGGER.test(trimmed)) {
    let content = extractQuoted(trimmed);
    let title = content;
    if (!content) {
      const rest = trimmed.replace(NOTE_TRIGGER, "").trim();
      const colonSplit = rest.match(/^(.{1,80}?):\s*(.+)$/s);
      if (colonSplit) {
        title = colonSplit[1].trim();
        content = colonSplit[2].trim();
      } else {
        title = rest;
        content = rest;
      }
    }
    if (title && title.length >= 2) {
      return {
        type: "create_note",
        title: title.length > 60 ? title.slice(0, 57) + "…" : title,
        content,
      };
    }
    return null;
  }

  // --- Complete task -----------------------------------------------------
  if (COMPLETE_TRIGGER.test(trimmed)) {
    let rest = trimmed.replace(COMPLETE_TRIGGER, "");
    rest = rest.replace(/\btask\b/gi, "").replace(/\bas\s+done\b|\bdone\b/gi, "").trim();
    if (rest.length >= 2) return { type: "complete_task", titleQuery: rest };
    return null;
  }

  // --- Delete task / goal / note -----------------------------------------
  if (DELETE_TASK_TRIGGER.test(trimmed)) {
    const rest = trimmed.replace(DELETE_TASK_TRIGGER, "").trim();
    if (rest.length >= 2) return { type: "delete_task", titleQuery: rest };
    return null;
  }
  if (DELETE_GOAL_TRIGGER.test(trimmed)) {
    const rest = trimmed.replace(DELETE_GOAL_TRIGGER, "").trim();
    if (rest.length >= 2) return { type: "delete_goal", titleQuery: rest };
    return null;
  }
  if (DELETE_NOTE_TRIGGER.test(trimmed)) {
    const rest = trimmed.replace(DELETE_NOTE_TRIGGER, "").trim();
    if (rest.length >= 2) return { type: "delete_note", titleQuery: rest };
    return null;
  }

  // --- Log progress on a goal, e.g. "add 2 to goal Read books" -----------
  if (BUMP_GOAL_TRIGGER.test(trimmed) && /\bgoal\b/i.test(trimmed) && /\d/.test(trimmed)) {
    const amountMatch = trimmed.match(/\b(\d+)\b/);
    const amount = amountMatch ? Number(amountMatch[1]) : 1;
    const title = trimmed
      .replace(BUMP_GOAL_TRIGGER, "")
      .replace(/\b\d+\b/g, "")
      .replace(/\bprogress\b|\bgoal\b|\bto\b|\bon\b|\bof\b/gi, "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^["'.:,\-]+|["'.:,\-]+$/g, "")
      .trim();
    if (title.length >= 2) return { type: "bump_goal", titleQuery: title, amount };
    return null;
  }

  return null;
}

function findBestMatch(items, query) {
  const q = query.trim().toLowerCase().replace(/^["'.:,\-]+|["'.:,\-]+$/g, "");
  if (!q) return null;
  let match = items.find((i) => i.title.toLowerCase() === q);
  if (!match) match = items.find((i) => i.title.toLowerCase().includes(q) || q.includes(i.title.toLowerCase()));
  return match || null;
}

/** Executes a parsed action for a given user, returning { reply, actionType, resource? }. */
async function executeAction(action, userId, context) {
  const { openTasks = [], openGoals = [], notes = [] } = context || {};

  switch (action.type) {
    case "create_task": {
      const task = await Task.create({
        user: userId,
        title: action.title,
        priority: action.priority || "medium",
        category: action.category || "General",
        deadline: action.deadline || undefined,
      });
      task.aiPriorityScore = computeAiPriorityScore(task);
      await task.save();
      const bits = [];
      if (action.priority) bits.push(`priority ${action.priority}`);
      if (action.category) bits.push(`category ${action.category}`);
      if (action.deadline) bits.push(`due ${action.deadline.toDateString()}`);
      return {
        reply: `✅ Created task "${task.title}"${bits.length ? ` (${bits.join(", ")})` : ""}.`,
        resource: "tasks",
      };
    }

    case "create_goal": {
      const goal = await Goal.create({
        user: userId,
        title: action.title,
        period: action.period,
        targetValue: action.targetValue,
        dueDate: action.dueDate || undefined,
      });
      return {
        reply: `✅ Created ${action.period} goal "${goal.title}" (target ${goal.targetValue})${
          action.dueDate ? `, due ${action.dueDate.toDateString()}` : ""
        }.`,
        resource: "goals",
      };
    }

    case "create_note": {
      const note = await Note.create({ user: userId, title: action.title, content: action.content || "" });
      return { reply: `✅ Saved note "${note.title}".`, resource: "notes" };
    }

    case "complete_task": {
      const match = findBestMatch(openTasks, action.titleQuery);
      if (!match) {
        return { reply: `I couldn't find an open task matching "${action.titleQuery}". Could you check the exact title?` };
      }
      match.status = "completed";
      match.completedAt = new Date();
      await match.save();
      return { reply: `✅ Marked "${match.title}" as complete.`, resource: "tasks" };
    }

    case "delete_task": {
      const match = findBestMatch(openTasks, action.titleQuery);
      if (!match) {
        return { reply: `I couldn't find an open task matching "${action.titleQuery}". Could you check the exact title?` };
      }
      await Task.deleteOne({ _id: match._id });
      return { reply: `🗑️ Deleted task "${match.title}".`, resource: "tasks" };
    }

    case "delete_goal": {
      const match = findBestMatch(openGoals, action.titleQuery);
      if (!match) {
        return { reply: `I couldn't find a goal matching "${action.titleQuery}". Could you check the exact title?` };
      }
      await Goal.deleteOne({ _id: match._id });
      return { reply: `🗑️ Deleted goal "${match.title}".`, resource: "goals" };
    }

    case "delete_note": {
      const match = findBestMatch(notes, action.titleQuery);
      if (!match) {
        return { reply: `I couldn't find a note matching "${action.titleQuery}". Could you check the exact title?` };
      }
      await Note.deleteOne({ _id: match._id });
      return { reply: `🗑️ Deleted note "${match.title}".`, resource: "notes" };
    }

    case "bump_goal": {
      const match = findBestMatch(openGoals, action.titleQuery);
      if (!match) {
        return { reply: `I couldn't find a goal matching "${action.titleQuery}". Could you check the exact title?` };
      }
      const wasCompleted = match.completed;
      match.currentValue = Math.max(0, match.currentValue + action.amount);
      if (match.currentValue >= match.targetValue) match.completed = true;
      await match.save();
      if (match.completed && !wasCompleted) {
        await Notification.create({ user: userId, type: "goal_achieved", message: `Goal achieved: "${match.title}"` });
      }
      return {
        reply: `✅ Logged ${action.amount} toward "${match.title}" (now ${match.currentValue}/${match.targetValue}${match.completed ? " — goal achieved! 🎉" : ""}).`,
        resource: "goals",
      };
    }

    default:
      return null;
  }
}

module.exports = { parseAction, executeAction };
