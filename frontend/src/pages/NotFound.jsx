import React from "react";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="page" style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div className="spectrum-bar" style={{ margin: "0 auto 20px" }} />
        <h1 style={{ fontSize: 28, marginBottom: 8 }}>Page not found</h1>
        <p className="helper-text" style={{ marginBottom: 20 }}>That page doesn't exist, or you don't have access to it.</p>
        <Link to="/home" className="btn btn-primary">Back to dashboard</Link>
      </div>
    </div>
  );
}
