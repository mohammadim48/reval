import Priority from "./priority.js";
export function toggleTask({ task, routine, source, move }, completedOn) {
  if (move) move.locked = !task.done;
  if (routine) {
    if (task.done) delete routine.checks[source];
    else routine.checks[source] = true;
  } else {
    task.done = !task.done;
    if (task.done) task.completedOn = completedOn;
    else delete task.completedOn;
  }
}
export function startTimer(session, minutes, now = Date.now()) {
  const duration = minutes * 60000;
  return { ...session, duration, end: now + duration, paused: null };
}
export const remaining = (session, now = Date.now()) =>
  Math.max(0, session.paused ?? session.end - now);
export function pauseTimer(session, now = Date.now()) {
  return session.paused == null
    ? { ...session, paused: remaining(session, now) }
    : { ...session, end: now + session.paused, paused: null };
}
export function finishTask(db) {
  const { queue, day, index } = db.focus;
  // Resolve the original occurrence, even if midnight passed during a session.
  const entry = Priority.plan(db, day, day, false, true).find(
    (e) => e.task.id === queue[index].id,
  );
  if (!entry) return false;
  if (!entry.task.done) {
    toggleTask(entry, day);
    const { duration = 0, elapsed = 0 } = db.focus;
    (db.focusHistory ??= []).push({
      day,
      id: entry.task.id,
      title: entry.task.title,
      finishedAt: Date.now(),
      seconds: Math.max(
        0,
        Math.round((elapsed + duration - (remaining(db.focus) || 0)) / 1000),
      ),
    });
  }
  return true;
}
