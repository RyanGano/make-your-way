// Decides whether tonight's weeknight story run should be booked, from how much of the weekly
// credit limit is used. A scheduled task in the Claude desktop app runs this a few times a day,
// whenever the PC is awake, and books or cancels the cloud run to match (see README.md).
//
//   node tools/credit-check.js <weekly percent used> <when the week resets, ISO time>
//
// Prints one line: "BOOK <UTC time>", "CANCEL <why>" or "LEAVE <why>".
// Each check is also added to credit-log.csv (not in git), for tuning LIMITS.
const fs = require("fs");
const path = require("path");

// Book a run that night if less than this percent of the week is used. Each limit leaves room for
// the run itself (up to about 20%), real work until the reset, and work done after the check.
const LIMITS = { Wed: 25, Thu: 40, Fri: 55 };
const START = 23 * 60 + 3; // 23:03 Pacific

function pacific(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((x) => [x.type, x.value]));
  return { day: p.weekday, mins: Number(p.hour) * 60 + Number(p.minute), label: `${p.weekday} ${p.hour}:${p.minute}` };
}

function decide(used, resetsAt, now = new Date()) {
  const t = pacific(now);
  // Too close to the start to change anything safely: the run may already be going.
  if (t.mins >= START - 10) return "LEAVE it's too late to change tonight's run";
  if (!Number.isFinite(used) || used < 0 || used > 100) return "CANCEL the weekly usage couldn't be read";
  const reset = new Date(resetsAt);
  if (Number.isNaN(reset.getTime())) return "CANCEL the reset time couldn't be read";
  const r = pacific(reset);
  // The limits and the story agent's stop times both assume a Sunday 7:00 reset.
  if (r.day !== "Sun" || Math.abs(r.mins - 7 * 60) > 30) return `CANCEL the week now resets ${r.label} Pacific, not Sunday 07:00, so the limits need updating`;
  const limit = LIMITS[t.day];
  if (limit === undefined) return `CANCEL no weeknight run on ${t.day}`;
  if (used >= limit) return `CANCEL ${used}% used, and ${t.day}'s limit is ${limit}%`;
  const start = new Date(Math.floor(now.getTime() / 60000) * 60000 + (START - t.mins) * 60000);
  return `BOOK ${start.toISOString().replace(".000Z", "Z")}`;
}

module.exports = { decide };
if (require.main === module) {
  const [used, resetsAt] = process.argv.slice(2);
  const answer = decide(used === undefined || used === "" ? NaN : Number(used), resetsAt);
  const log = path.join(__dirname, "..", "credit-log.csv");
  if (!fs.existsSync(log)) fs.writeFileSync(log, "checked_at,pacific,weekly_percent_used,decision\n");
  const now = new Date();
  fs.appendFileSync(log, `${now.toISOString()},${pacific(now).label},${used ?? ""},"${answer}"\n`);
  console.log(answer);
}
