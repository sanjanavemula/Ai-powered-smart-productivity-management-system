require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const morgan = require("morgan");
const connectDB = require("./config/db");
const { authLimiter } = require("./middleware/rateLimit");

const authRoutes = require("./routes/auth");
const taskRoutes = require("./routes/tasks");
const noteRoutes = require("./routes/notes");
const goalRoutes = require("./routes/goals");
const notificationRoutes = require("./routes/notifications");
const dashboardRoutes = require("./routes/dashboard");
const aiRoutes = require("./routes/ai");
const pomodoroRoutes = require("./routes/pomodoro");
const calendarRoutes = require("./routes/calendar");

// Fail fast with a clear message rather than running with an insecure/missing secret
if (!process.env.JWT_SECRET || process.env.JWT_SECRET === "replace_this_with_a_long_random_secret") {
  console.error(
    "[startup] JWT_SECRET is missing or still set to the placeholder value.\n" +
      "  Set a real secret in backend/.env, e.g.:\n" +
      '  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
  );
  process.exit(1);
}

const app = express();

app.use(helmet());
if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth/register", authLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/forgot-password", authLimiter);
app.use("/api/auth/change-password", authLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/notes", noteRoutes);
app.use("/api/goals", goalRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/pomodoro", pomodoroRoutes);
app.use("/api/calendar", calendarRoutes);

// Unmatched API routes
app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }));

// Fallback error handler — catches anything a route forgot to try/catch
app.use((err, req, res, next) => {
  console.error("[unhandled]", err);
  res.status(err.status || 500).json({ message: err.message || "Something went wrong on the server" });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`[server] TaskFlow AI backend running on http://localhost:${PORT}`));
});
