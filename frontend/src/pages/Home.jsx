import React from "react";
import { Routes, Route } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import Sidebar from "../components/Sidebar.jsx";
import AIAssistant from "../components/AIAssistant.jsx";

import Dashboard from "./Dashboard.jsx";
import Tasks from "./Tasks.jsx";
import Calendar from "./Calendar.jsx";
import Goals from "./Goals.jsx";
import Notes from "./Notes.jsx";
import Pomodoro from "./Pomodoro.jsx";
import Reports from "./Reports.jsx";
import Notifications from "./Notifications.jsx";
import Profile from "./Profile.jsx";
import NotFound from "./NotFound.jsx";

export default function Home() {
  return (
    <div className="page">
      <Navbar />
      <div style={{ display: "flex", flex: 1 }}>
        <Sidebar />
        <main style={{ flex: 1, padding: 28, maxWidth: 1040 }}>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="goals" element={<Goals />} />
            <Route path="notes" element={<Notes />} />
            <Route path="pomodoro" element={<Pomodoro />} />
            <Route path="reports" element={<Reports />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </div>
      <AIAssistant />
    </div>
  );
}
