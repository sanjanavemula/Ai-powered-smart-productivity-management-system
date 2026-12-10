// Holiday & festival data for the Calendar page.
//
// India's national holidays (Republic Day, Independence Day, Gandhi Jayanti,
// New Year, Christmas) fall on fixed Gregorian dates every year, so they can
// be generated for any year. Most of the other well-known festivals (Holi,
// Diwali, Eid, Navratri, etc.) follow the lunar/lunisolar Hindu and Islamic
// calendars, so their Gregorian dates shift every year and can't be derived
// with a simple formula. For those we ship a curated table for the years we
// have verified official/panchang-based dates for; outside that range we
// still surface the fixed-date holidays and mark the rest as "not yet
// available" rather than guessing.
//
// `type`: "public" (gazetted national holiday) | "festival" (widely observed,
// may not be a gazetted holiday everywhere) | "observance".
// `predicted`: true for movable/lunar-calendar festivals whose date was
// sourced from published panchang/Islamic-calendar projections rather than a
// fixed rule — i.e. best-available prediction, not a guarantee (Islamic
// dates in particular can shift by a day depending on local moon sighting).

function fixedHolidaysForYear(year) {
  return [
    { date: `${year}-01-01`, name: "New Year's Day", type: "observance", predicted: false },
    { date: `${year}-01-26`, name: "Republic Day", type: "public", predicted: false },
    { date: `${year}-08-15`, name: "Independence Day", type: "public", predicted: false },
    { date: `${year}-10-02`, name: "Gandhi Jayanti", type: "public", predicted: false },
    { date: `${year}-12-25`, name: "Christmas Day", type: "public", predicted: false },
  ];
}

// Verified/curated movable festival dates by year.
const MOVABLE_FESTIVALS = {
  2026: [
    { date: "2026-01-14", name: "Makar Sankranti / Pongal", type: "festival" },
    { date: "2026-03-04", name: "Holi", type: "festival" },
    { date: "2026-03-20", name: "Eid al-Fitr", type: "festival", note: "Date depends on moon sighting; may shift ±1 day." },
    { date: "2026-03-26", name: "Ram Navami", type: "festival" },
    { date: "2026-03-31", name: "Mahavir Jayanti", type: "festival" },
    { date: "2026-04-03", name: "Good Friday", type: "public" },
    { date: "2026-04-14", name: "Ambedkar Jayanti", type: "public" },
    { date: "2026-04-21", name: "Akshaya Tritiya", type: "festival" },
    { date: "2026-05-28", name: "Eid al-Adha (Bakrid)", type: "festival", note: "Date depends on moon sighting; may shift ±1 day." },
    { date: "2026-08-25", name: "Janmashtami", type: "festival" },
    { date: "2026-09-14", name: "Ganesh Chaturthi", type: "festival" },
    { date: "2026-10-11", name: "Navratri begins", type: "festival" },
    { date: "2026-10-20", name: "Dussehra / Vijayadashami", type: "festival" },
    { date: "2026-11-08", name: "Diwali", type: "festival" },
    { date: "2026-11-24", name: "Guru Nanak Jayanti", type: "festival" },
  ],
  2027: [
    { date: "2027-01-14", name: "Makar Sankranti / Pongal", type: "festival" },
    { date: "2027-03-09", name: "Eid al-Fitr", type: "festival", note: "Date depends on moon sighting; may shift ±1 day." },
    { date: "2027-03-22", name: "Holi", type: "festival" },
    { date: "2027-04-19", name: "Mahavir Jayanti", type: "festival" },
    { date: "2027-09-30", name: "Navratri begins", type: "festival" },
    { date: "2027-10-29", name: "Diwali", type: "festival" },
    { date: "2027-11-14", name: "Guru Nanak Jayanti", type: "festival" },
  ],
};

/**
 * Returns holidays & festivals for a given year (optionally filtered to a month, 1-12).
 * Movable festivals are only returned for years we have curated data for; a
 * `coverage` flag tells the frontend whether that data is available so it can
 * show an honest message instead of silently under-reporting.
 */
function getHolidays(year, month) {
  const fixed = fixedHolidaysForYear(year).map((h) => ({ ...h, predicted: false }));
  const movable = (MOVABLE_FESTIVALS[year] || []).map((h) => ({ ...h, predicted: true }));

  let all = [...fixed, ...movable].sort((a, b) => a.date.localeCompare(b.date));
  if (month) {
    all = all.filter((h) => Number(h.date.slice(5, 7)) === Number(month));
  }

  return {
    holidays: all,
    movableFestivalsAvailable: Boolean(MOVABLE_FESTIVALS[year]),
  };
}

module.exports = { getHolidays };
