import { add, plan } from "./planner.js";
export const styles = ["sun", "flower", "star", "cloud"];
export const photoPattern = /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/;
export const validPhoto = (s) =>
  typeof s === "string" && s.length <= 160000 && photoPattern.test(s);
export function profileOf(db) {
  const p = db.profile || {};
  return {
    bio: typeof p.bio === "string" ? p.bio.slice(0, 120) : "",
    goal:
      Number.isInteger(p.goal) && p.goal >= 1 && p.goal <= 1440 ? p.goal : 30,
    avatar:
      styles.includes(p.avatar) || validPhoto(p.avatar) ? p.avatar : "sun",
  };
}
export function activity(db, today) {
  const history = [...(db.focusHistory || [])].sort(
    (a, b) => b.finishedAt - a.finishedAt,
  );
  const seconds = new Map();
  for (const s of history)
    seconds.set(s.day, (seconds.get(s.day) || 0) + s.seconds);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = add(today, i - 6);
    return {
      day,
      seconds: seconds.get(day) || 0,
      done: plan(db, day, today).active.filter((e) => e.task.done).length,
    };
  });
  return {
    days,
    history,
    done: days.reduce((a, b) => a + b.done, 0),
    total: days.reduce((a, b) => a + b.seconds, 0),
    todaySeconds: days[6].seconds,
  };
}
