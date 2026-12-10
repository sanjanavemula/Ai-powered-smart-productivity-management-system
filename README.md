# TaskFlow AI

## Changelog (latest update)

**Added:**
- **Edit personal information** — on the Profile page, click "Edit" to change name, email, and
  avatar color (`PATCH /api/auth/me`). Email uniqueness is re-checked on save.
- **Change password** — a separate form on the Profile page (`POST /api/auth/change-password`)
  that requires your current password and automatically signs out every other device once changed,
  so a compromised password stops being useful immediately.


**Fixed:**
- **AI assistant** — the optional real-LLM path used an invalid model string, so if you'd set
  `ANTHROPIC_API_KEY` every request silently failed. Fixed the model name, added a 15s timeout so
  a slow network can't hang the widget forever, and errors now show the real reason in the chat
  bubble instead of a generic message.
- **Task dates** — clearing or leaving a deadline blank sent an empty string to MongoDB, which
  threw a cast error and silently aborted the save. Dates are now validated and normalized
  server-side (`backend/utils/dates.js`), so creating/editing a task with or without a deadline
  always works. Also added a proper **edit modal** (click any task) — previously deadlines could
  only be set at creation, never changed afterwards.
- **Pomodoro "for a specific task"** — this was never actually wired into the UI (only the
  backend supported it). Added a task picker to the timer.
- **Pomodoro resetting** — the timer only lived in React state, so navigating away or refreshing
  reset it to zero. It's now backed by the server (`GET /api/pomodoro/active`) and computed from
  real timestamps, so it resumes correctly after a refresh or switching pages. Also replaced the
  ambiguous "pause" with a clean **Cancel session** action (session model now has an explicit
  `running` / `completed` / `abandoned` status).

**Added (professionalization pass):**
- Toast notifications across Tasks/Notes/Goals/Notifications/Profile/Calendar — actions now give
  visible success/failure feedback instead of failing silently
- Global error boundary + a real 404 page for unmatched routes
- Axios interceptor that redirects to `/login` on an expired session instead of leaving every page broken
- `helmet` for secure HTTP headers, `morgan` for request logging, `express-rate-limit` on
  `/api/auth/*` to slow down brute-force attempts
- Startup check that refuses to boot with a missing/placeholder `JWT_SECRET`
- All backend routes now wrap their logic in try/catch and return clean JSON error messages
  instead of relying on the generic fallback handler
- Overdue tasks are now visually flagged (red, bold) in the task list



An end-to-end AI-assisted task management app: landing page → register/login → dashboard with
tasks, calendar, goals, notes, Pomodoro timer, productivity reports, notifications, and an AI
assistant. Built with **React (Vite)** on the frontend and **Node/Express + MongoDB** on the backend,
using **JWT auth** with bcrypt password hashing, session/device management, and login history.

## 1. Prerequisites

- **Node.js** 18+ and npm — check with `node -v`
- **MongoDB** — either:
  - Install locally ([mongodb.com/try/download/community](https://www.mongodb.com/try/download/community)) and run `mongod`, **or**
  - Use a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) cluster and copy its connection string

## 2. Project structure

```
taskflow-ai/
  backend/     Express API (auth, tasks, notes, goals, notifications, dashboard, AI, pomodoro)
  frontend/    React app (Vite) — landing, register, login, home dashboard
```

## 3. Backend setup

```bash
cd taskflow-ai/backend
npm install
cp .env.example .env
```

Edit `.env`:
- `MONGO_URI` — your local or Atlas connection string
- `JWT_SECRET` — replace with any long random string, e.g. run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` and paste the output
- `ANTHROPIC_API_KEY` — optional. Leave blank and the app works fully offline with a
  rule-based AI prioritization engine and assistant. Add a key to get real Claude-generated
  chat replies from the AI assistant.

Start the API:

```bash
npm run dev      # with nodemon (auto-restart)
# or
npm start
```

You should see:
```
[db] connected: mongodb://127.0.0.1:27017/taskflow-ai
[server] TaskFlow AI backend running on http://localhost:5000
```

## 4. Frontend setup

In a **second terminal**:

```bash
cd taskflow-ai/frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` requests to
`http://localhost:5000`, so both must be running.

## 5. Using the app

1. **Landing page** (`/`) — logo, problem statement, project summary, Register / Log in.
2. **Register** (`/register`) — creates an account (bcrypt-hashed password) and logs you in.
3. **Login** (`/login`) — authenticates and redirects to `/home`.
4. **Home** (`/home`) — sidebar with Dashboard, Tasks, Calendar, Goals, Notes, Pomodoro,
   Productivity reports, Notifications, and Profile & security. Your avatar/profile menu is
   top-right. The floating **✦** button bottom-right opens the AI assistant.

## 6. What's fully working out of the box

- Task CRUD, priority, deadlines, status, search/filter/sort
- Rule-based **AI prioritization** (deadline + priority → urgency score, re-ranked automatically
  when you edit a task) — no external API needed
- AI assistant chat (rule-based by default; upgrades to real Claude replies if you set
  `ANTHROPIC_API_KEY`)
- Monthly calendar view with drag-and-drop rescheduling
- Goals with progress tracking (daily/weekly/monthly/yearly)
- Notes with pin + search
- Pomodoro timer (client-side countdown, sessions logged to the backend)
- Productivity reports (completion rate, most/least productive hours, suggestions)
- In-app notifications feed
- JWT auth, bcrypt hashing, httpOnly secure cookies, per-device session list with revoke,
  login history, password reset flow, role-based access control (`user`/`admin`)

## 7. Integrations that need your own API keys (stubbed, with clear hook points)

These require accounts/credentials that only you can provide, so they're implemented as clearly
marked extension points rather than faked:

| Feature | Where to wire it in | What you'll need |
|---|---|---|
| Google Calendar sync | `backend/routes/tasks.js` (add a new route) | Google OAuth client + Calendar API |
| Outlook Calendar sync | same, new route | Microsoft Graph OAuth app |
| Email reminders / password reset emails | `backend/routes/auth.js` (`forgot-password`) | SMTP provider (SendGrid, SES, etc.) |
| SMS reminders | new route, call from a scheduled job | Twilio or similar |
| Push notifications | new route + service worker on frontend | Firebase Cloud Messaging |
| Real LLM-powered AI assistant | already wired — just set `ANTHROPIC_API_KEY` | Anthropic API key |

## 8. Notes on the AI prioritization

`backend/utils/priority.js` scores each task 0–100 from its stated priority and how close (or
overdue) its deadline is, then ranks tasks by that score. It recomputes automatically whenever a
task's deadline or priority changes, and can be re-run on demand from the Tasks page
("Re-run AI prioritization") or via `POST /api/ai/prioritize`.

## 9. Security summary

- Passwords hashed with bcrypt (12 rounds)
- JWTs stored in httpOnly, sameSite cookies (not accessible to JS — mitigates XSS token theft)
- Each login creates a revocable session record (`sessions[]` on the user); logging out one
  device does not affect others
- Login history (last 25 attempts, success/failure, IP, device) visible on the Profile page
- Role field (`user`/`admin`) enforced via `middleware/role.js` — use `requireRole("admin")`
  on any route you want to lock down
- Password reset uses a hashed, time-limited token (1 hour) — currently returned in the API
  response for local testing; swap in an email provider before production use

## 10. Production notes

This is a fully functional starter, not a production deployment. Before shipping:
- Send reset-password tokens by email instead of returning them in the API response
- Add rate limiting on `/api/auth/*` routes
- Set `NODE_ENV=production` so cookies get `secure: true` (requires HTTPS)
- Consider adding refresh tokens if you want shorter-lived access tokens
