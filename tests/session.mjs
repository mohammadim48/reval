import test from "node:test";
import assert from "node:assert/strict";
import {
  startTimer,
  remaining,
  pauseTimer,
  finishTask,
} from "../app/session.js";
import { fresh, record, task, now, add } from "../app/planner.js";

test("reload and pause preserve time, resume counts down from the paused value", () => {
  const started = startTimer({}, 1, 1000);
  const saved = JSON.parse(JSON.stringify(started));
  assert.equal(remaining(saved, 6000), 55000);
  const paused = pauseTimer(saved, 6000);
  assert.equal(remaining(paused, 99000), 55000);
  const resumed = pauseTimer(paused, 99000);
  assert.equal(remaining(resumed, 154001), 0);
});
test("confirming twice never unchecks an overdue task", () => {
  const day = now(),
    db = fresh(),
    t = task({ title: "one", cat: "general" });
  record(db, add(day, -1)).t.push(t);
  db.focus = { day, index: 0, queue: [{ id: t.id }] };
  assert.equal(finishTask(db), true);
  assert.equal(finishTask(db), true);
  assert.equal(t.done, true);
  assert.equal(t.completedOn, day);
});
test("daily confirmation checks only the scheduled occurrence", () => {
  const day = now(),
    db = fresh();
  const routine = {
    ...task({ cat: "inbox", title: "daily" }),
    checks: {},
    start: day,
  };
  db.routines.push(routine);
  db.focus = { day, index: 0, queue: [{ id: routine.id }] };
  finishTask(db);
  assert.deepEqual(routine.checks, { [day]: true });
});
