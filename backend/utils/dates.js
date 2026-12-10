/**
 * Normalizes a date-ish value coming from the client.
 * Empty strings, undefined, and null all become `null` (clears the field),
 * anything else is validated as a real date before being handed to Mongoose —
 * this prevents silent Mongoose CastErrors on "" that used to abort a save.
 */
function normalizeDate(value) {
  if (value === undefined) return undefined; // field not present in the patch — leave untouched
  if (value === null || value === "") return null; // explicit clear
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    const err = new Error("Invalid date");
    err.status = 400;
    throw err;
  }
  return d;
}

module.exports = { normalizeDate };
