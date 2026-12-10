import React, { useEffect, useState } from "react";
import api, { getErrorMessage } from "../api";
import { useToast } from "../context/ToastContext.jsx";

function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function daysInMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }
function parseIsoDateLocal(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export default function Calendar() {
  const { showToast } = useToast();
  const [cursor, setCursor] = useState(new Date());
  const [tasks, setTasks] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [movableFestivalsAvailable, setMovableFestivalsAvailable] = useState(true);

  useEffect(() => {
    const from = startOfMonth(cursor);
    const to = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59);
    api
      .get("/tasks/meta/calendar", { params: { from: from.toISOString(), to: to.toISOString() } })
      .then((res) => setTasks(res.data.tasks))
      .catch((err) => showToast(getErrorMessage(err, "Couldn't load calendar tasks."), "error"));

    api
      .get("/calendar/holidays", { params: { year: cursor.getFullYear(), month: cursor.getMonth() + 1 } })
      .then((res) => {
        setHolidays(res.data.holidays);
        setMovableFestivalsAvailable(res.data.movableFestivalsAvailable);
      })
      .catch(() => {
        setHolidays([]);
      });
  }, [cursor]); // eslint-disable-line react-hooks/exhaustive-deps

  function holidaysForDay(day) {
    return holidays.filter((h) => Number(h.date.slice(8, 10)) === day);
  }

  const firstDow = startOfMonth(cursor).getDay();
  const totalDays = daysInMonth(cursor);
  const cells = [...Array(firstDow).fill(null), ...Array(totalDays).keys()].map((v) => (v === null ? null : v + 1));
  const today = new Date();

  function tasksForDay(day) {
    return tasks.filter((t) => new Date(t.deadline).getDate() === day);
  }

  async function rescheduleTask(taskId, day) {
    try {
      const newDate = new Date(cursor.getFullYear(), cursor.getMonth(), day, 12, 0);
      await api.patch(`/tasks/${taskId}`, { deadline: newDate.toISOString() });
      const from = startOfMonth(cursor);
      const to = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59);
      const res = await api.get("/tasks/meta/calendar", { params: { from: from.toISOString(), to: to.toISOString() } });
      setTasks(res.data.tasks);
      showToast("Task rescheduled.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Couldn't reschedule that task."), "error");
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ fontSize: 24 }}>Calendar</h1>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button className="btn btn-outline btn-sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>‹</button>
          <strong style={{ minWidth: 160, textAlign: "center", fontSize: 14 }}>
            {cursor.toLocaleString(undefined, { month: "long", year: "numeric" })}
          </strong>
          <button className="btn btn-outline btn-sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>›</button>
        </div>
      </div>

      <div className="calendar-legend" style={{ marginBottom: 12 }}>
        <span><span className="calendar-legend-dot" style={{ background: "#F5E3C4", border: "2px solid var(--amber)" }} />Today</span>
        <span><span className="calendar-legend-dot" style={{ background: "var(--paper)", border: "1px solid var(--line)" }} />Weekend</span>
        <span><span className="calendar-legend-dot" style={{ background: "#F1DAD2" }} />Public holiday</span>
        <span><span className="calendar-legend-dot" style={{ background: "#F1E6D2" }} />Festival</span>
        <span className="helper-text">Drag a task's card between days to reschedule it.</span>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <div className="calendar-weekday-row">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
            <div key={d} className={`calendar-weekday${i === 0 || i === 6 ? " is-weekend" : ""}`}>{d}</div>
          ))}
        </div>
        <div className="calendar-grid">
          {cells.map((day, i) => {
            if (!day) return <div key={i} className="calendar-cell is-empty" />;
            const dow = (firstDow + day - 1) % 7;
            const isWeekend = dow === 0 || dow === 6;
            const isToday =
              day === today.getDate() && cursor.getMonth() === today.getMonth() && cursor.getFullYear() === today.getFullYear();
            return (
              <div
                key={i}
                className={`calendar-cell${isWeekend ? " is-weekend" : ""}${isToday ? " is-today" : ""}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const taskId = e.dataTransfer.getData("text/plain");
                  if (taskId) rescheduleTask(taskId, day);
                }}
              >
                <div className={`calendar-day-number${isToday ? " is-today" : ""}`}>{day}</div>
                {holidaysForDay(day).map((h) => (
                  <div
                    key={h.name}
                    title={h.note || h.name}
                    className={`calendar-holiday-chip is-${h.type === "public" ? "public" : "festival"}`}
                  >
                    🎉 {h.name}
                  </div>
                ))}
                {tasksForDay(day).map((t) => (
                  <div
                    key={t._id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", t._id)}
                    className={`badge badge-${t.priority} calendar-task-chip`}
                    title={t.title}
                  >
                    {t.title}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <strong style={{ fontSize: 14 }}>Holidays &amp; festivals this month</strong>
        {holidays.length === 0 && (
          <p className="helper-text" style={{ marginTop: 8 }}>Nothing on record for this month.</p>
        )}
        {holidays.length > 0 && (
          <ul style={{ marginTop: 10, paddingLeft: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
            {holidays.map((h) => (
              <li key={h.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                <span>🎉 {h.name}</span>
                <span className="helper-text">
                  {parseIsoDateLocal(h.date).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
                  {h.predicted ? " · predicted" : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
        {!movableFestivalsAvailable && (
          <p className="helper-text" style={{ marginTop: 12 }}>
            National holidays are shown for every year. Festival dates that shift with the lunar calendar
            (Diwali, Holi, Eid, etc.) are only available for years we've verified in advance — check back
            closer to the date for this year.
          </p>
        )}
        {movableFestivalsAvailable && (
          <p className="helper-text" style={{ marginTop: 12 }}>
            Festival dates marked "predicted" follow published lunar-calendar projections and can shift by
            a day depending on regional moon sighting.
          </p>
        )}
      </div>
    </div>
  );
}
