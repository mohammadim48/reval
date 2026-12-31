import { add, record, task } from "./planner.js";
import { profileOf } from "./profile-data.js";

export const goals = [
  ["پیشرفت شغلی", "target", "تمرین مهارت شغلی"],
  ["یادگیری", "book-marked", "یادگیری یک مهارت"],
  ["مطالعه", "book-open", "مطالعهٔ کتاب"],
  ["ورزش", "heart-pulse", "ورزش"],
  ["روابط", "sun", "وقت با عزیزان"],
  ["پروژهٔ شخصی", "panels-top-left", "کار روی پروژهٔ شخصی"],
  ["خلاقیت", "feather", "نوشتن یا طراحی"],
  ["استراحت", "clock-3", "استراحت بدون گوشی"],
];
export const sum = (values) => values.reduce((a, b) => a + Number(b), 0);
export const freeMinutes = (times) => 1440 - sum(times);
export function suggest({ picks, goal, job }) {
  const weights = [[1], [2, 1], [3, 2, 1]][picks.length - 1];
  let left = goal;
  return picks.map((id, i) => {
    const min =
      i === picks.length - 1
        ? left
        : Math.min(
            left - (picks.length - i - 1),
            Math.round((goal * weights[i]) / sum(weights)),
          );
    left -= min;
    const title =
      id === 0 && job === 4
        ? "آمادگی برای مصاحبه"
        : id === 1 && [1, 2].includes(job)
          ? "مرور درس امروز"
          : goals[id][2];
    return { id, title, min, daily: false };
  });
}
export function applyIntro(db, day, draft) {
  if (db.onboarded) return;
  db.onboarded = true;
  if (!draft) return;
  const { name, rows } = draft;
  const goal = sum(rows.map((r) => r.min));
  db.name = name.trim() || db.name;
  db.profile = { ...profileOf(db), goal };
  db.firstWeek = { start: day, goal };
  for (const row of rows) {
    const item = task({
      title: row.title.trim(),
      min: Number(row.min),
      cat: "focus",
    });
    if (row.daily) db.routines.push({ ...item, start: day, checks: {} });
    else record(db, day).t.push(item);
  }
}
export function weekResult(db, today) {
  if (!db.firstWeek) return null;
  const { start, goal } = db.firstWeek,
    end = add(start, 7);
  if (today < end) return null;
  const seconds = sum(
    (db.focusHistory || [])
      .filter((s) => s.day >= start && s.day < end)
      .map((s) => s.seconds),
  );
  return {
    minutes: Math.floor(seconds / 60),
    target: goal * 7,
    percent: Math.round((seconds / 60 / (goal * 7)) * 100),
  };
}
