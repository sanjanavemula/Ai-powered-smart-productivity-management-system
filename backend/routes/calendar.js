const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { getHolidays } = require("../data/holidays");

const router = express.Router();
router.use(requireAuth);

// GET /api/calendar/holidays?year=2026&month=11 (month optional, 1-12)
router.get("/holidays", (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const month = req.query.month ? Number(req.query.month) : undefined;
  try {
    const data = getHolidays(year, month);
    res.json(data);
  } catch (err) {
    console.error("[calendar] /holidays failed:", err);
    res.status(500).json({ message: "Couldn't load holidays for that period." });
  }
});

module.exports = router;
