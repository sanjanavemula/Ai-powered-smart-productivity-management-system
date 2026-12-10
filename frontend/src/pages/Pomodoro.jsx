import React, { useEffect, useRef, useState, useCallback } from "react";
import api, { getErrorMessage } from "../api";
import { useToast } from "../context/ToastContext.jsx";

function remainingSeconds(session) {
  const elapsedMs = Date.now() - new Date(session.startedAt).getTime();
  const totalMs = session.durationMinutes * 60 * 1000;
  return Math.max(0, Math.round((totalMs - elapsedMs) / 1000));
}

export default function Pomodoro() {
  const { showToast } = useToast();
  const [duration, setDuration] = useState(25);
  const [taskId, setTaskId] = useState("");
  const [tasks, setTasks] = useState([]);
  const [session, setSession] = useState(null); // active session from the server, or null
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [completedToday, setCompletedToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef(null);

  const refreshToday = useCallback(async () => {
    try {
      const res = await api.get("/pomodoro/today");
      setCompletedToday(res.data.completedCount);
    } catch {
      // non-critical — silently skip, the count just won't update this time
    }
  }, []);

  // On mount: load open tasks for the selector, and ask the server whether a
  // session is already running — this is what makes the timer survive a page
  // refresh or navigating to another tab instead of resetting to zero.
  useEffect(() => {
    (async () => {
      try {
        const [taskRes, activeRes] = await Promise.all([
          api.get("/tasks", { params: { status: "pending" } }),
          api.get("/pomodoro/active"),
        ]);
        setTasks(taskRes.data.tasks);

        if (activeRes.data.session) {
          const s = activeRes.data.session;
          setSession(s);
          setDuration(s.durationMinutes);
          setTaskId(s.task?._id || "");
          setSecondsLeft(remainingSeconds(s));
        } else {
          setSecondsLeft(duration * 60);
        }
      } catch (err) {
        showToast(getErrorMessage(err, "Couldn't load the timer."), "error");
      } finally {
        setLoading(false);
      }
    })();
    refreshToday();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown recomputed from real timestamps every second (not a naive decrement),
  // so it stays accurate even if the browser throttles a background tab.
  useEffect(() => {
    if (!session) return;
    intervalRef.current = setInterval(() => {
      const left = remainingSeconds(session);
      setSecondsLeft(left);
      if (left <= 0) {
        clearInterval(intervalRef.current);
        finishSession(session);
      }
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  async function start() {
    try {
      const res = await api.post("/pomodoro/start", { durationMinutes: duration, task: taskId || undefined });
      setSession(res.data.session);
      setSecondsLeft(duration * 60);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't start the timer."), "error");
    }
  }

  async function finishSession(activeSession) {
    try {
      await api.patch(`/pomodoro/${activeSession._id}/complete`);
      showToast("Focus session complete — nice work!", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't record the finished session."), "error");
    } finally {
      setSession(null);
      setSecondsLeft(duration * 60);
      refreshToday();
    }
  }

  async function cancelSession() {
    if (!session) return;
    try {
      await api.patch(`/pomodoro/${session._id}/cancel`);
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't cancel the session."), "error");
    } finally {
      setSession(null);
      setSecondsLeft(duration * 60);
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const linkedTaskTitle = session?.task?.title;

  return (
    <div>
      <h1 style={{ fontSize: 24, marginBottom: 20 }}>Pomodoro timer</h1>
      <div className="card" style={{ maxWidth: 420, textAlign: "center", padding: 32 }}>
        <div style={{ fontFamily: "var(--font-mono)", fontSize: 56, letterSpacing: 2 }}>{mm}:{ss}</div>
        <div className="spectrum-bar wide" style={{ marginTop: 16, marginBottom: 20 }} />

        {!session && (
          <>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 16 }}>
              {[15, 25, 45].map((m) => (
                <button
                  key={m}
                  className={`btn btn-sm ${duration === m ? "btn-primary" : "btn-outline"}`}
                  onClick={() => { setDuration(m); setSecondsLeft(m * 60); }}
                >
                  {m} min
                </button>
              ))}
            </div>

            <div className="field" style={{ textAlign: "left", marginBottom: 20 }}>
              <label>Focus on a task (optional)</label>
              <select value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                <option value="">No specific task</option>
                {tasks.map((t) => (
                  <option key={t._id} value={t._id}>{t.title}</option>
                ))}
              </select>
            </div>
          </>
        )}

        {session && (
          <p style={{ fontSize: 13.5, color: "var(--slate)", marginBottom: 20 }}>
            {linkedTaskTitle ? <>Focusing on <strong>{linkedTaskTitle}</strong></> : "Focus session in progress"}
          </p>
        )}

        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          {!session && !loading && <button className="btn btn-accent" onClick={start}>Start</button>}
          {session && <button className="btn btn-outline" onClick={cancelSession}>Cancel session</button>}
        </div>

        <p className="helper-text" style={{ marginTop: 20 }}>
          Focus sessions completed today: {completedToday}
        </p>
        <p className="helper-text" style={{ marginTop: 4 }}>
          A running session is tracked on the server, so it keeps counting down even if you switch
          pages or close this tab and come back later.
        </p>
      </div>
    </div>
  );
}
