import { add, week, date, record, remove, keep } from "./planner.js";
export const marks = [
  "panels-top-left",
  "book-open",
  "target",
  "heart-pulse",
  "feather",
  "sun",
  "flag",
  "notebook-pen",
];
export const colors = [
  "#fa5b48",
  "#8665e6",
  "#169a84",
  "#3979dd",
  "#dd8e17",
  "#d34888",
];
export const ranks = [
  [9, "بالا"],
  [5, "معمولی"],
  [3, "پایین"],
];
const dayNumber = new Intl.DateTimeFormat("en-US-u-ca-persian", {
  day: "numeric",
  timeZone: "Asia/Tehran",
});
export const first = (d) => add(d, 1 - Number(dayNumber.format(date(d))));
export const stepMonth = (d, n) => first(add(first(d), n < 0 ? -1 : 31));
export function monthDays(d) {
  const start = week(first(d))[0],
    end = stepMonth(d, 1);
  const days = [];
  for (let i = 0; i < 42; i++) {
    const value = add(start, i);
    if (i % 7 === 0 && value >= end) break;
    days.push(value);
  }
  return days;
}
export function catalog(db, today) {
  const moves = new Map();
  for (const d of Object.keys(db.days).sort())
    for (const move of db.days[d].moves || [])
      if (!move.series) moves.set(move.id, move);
  function entry(task, source) {
    const move = moves.get(task.id);
    return {
      task,
      source,
      move,
      scheduled: task.completedOn || move?.to || source,
    };
  }
  return [
    ...db.items.map((t) => entry(t, t.date)),
    ...Object.entries(db.days).flatMap(([d, r]) => r.t.map((t) => entry(t, d))),
    ...db.routines
      .filter((r) => !r.until || r.until > today)
      .map((r) => {
        const source = r.start > today ? r.start : today;
        return {
          task: { ...r, done: !!r.checks[source] },
          source,
          scheduled: source,
          routine: r,
        };
      }),
  ].sort(
    (a, b) =>
      Number(a.task.done) - Number(b.task.done) ||
      (b.task.basePriority ?? 5) - (a.task.basePriority ?? 5) ||
      (a.scheduled || "").localeCompare(b.scheduled || ""),
  );
}
export function unlink(db, id) {
  db.projects = db.projects.filter((p) => p.id !== id);
  for (const t of [
    ...db.items,
    ...db.routines,
    ...Object.values(db.days).flatMap((r) => r.t),
  ])
    if (t.projectId === id) delete t.projectId;
}
export function relocate(db, e, d, today) {
  const t = e.task;
  if (e.routine || t.done || e.extra || (!d && t.cat !== "inbox")) return false;
  remove(db, e, e.source);
  for (const r of Object.values(db.days))
    if (r.energyKeep) r.energyKeep = r.energyKeep.filter((id) => id !== t.id);
  delete t.energySlot;
  delete t.energyAdded;
  delete t.originalDue;
  if (t.cat === "inbox") {
    t.date = d;
    db.items.unshift(t);
  } else record(db, d).t.push(t);
  if (d === today) keep(record(db, today), t.id);
  return true;
}
export function normalized(s) {
  return s
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\s\u200c\u064b-\u065f]/g, "");
}
