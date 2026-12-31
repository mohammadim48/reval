import test from "node:test";
import assert from "node:assert/strict";
import { fresh, plan, sync } from "../app/planner.js";
import { applyIntro, suggest, sum, weekResult } from "../app/intro.js";
import { plannerSchema } from "../lib/schema.js";
import { finishTask, startTimer } from "../app/session.js";
const day = "2026-12-30";
test("Every slider value gives one to three positive durations with the exact sum", () => {
  for (let goal = 5; goal <= 180; goal += 5)
    for (const picks of [[1], [1, 2], [1, 2, 3]]) {
      const rows = suggest({ goal, picks });
      assert.ok(rows.every((r) => r.min >= 1));
      assert.equal(sum(rows.map((r) => r.min)), goal);
    }
});
test("Daily and one-off work reach focus mode once and can be saved", () => {
  const db = fresh(),
    rows = suggest({ goal: 60, picks: [0, 2, 3], job: 4 });
  rows[0].daily = true;
  for (let i = 0; i < 2; i++)
    applyIntro(db, day, { rows, name: " نمونه ", age: 27 });
  sync(db, day);
  assert.equal(db.profile.goal, 60);
  assert.equal(db.name, "نمونه");
  assert.equal(db.routines.length, 1);
  assert.equal(db.days[day].t.length, 2);
  const queue = plan(db, day, day).active.map(
    ({ task: { id, title, min } }) => ({ id, title, min }),
  );
  assert.equal(queue.length, 3);
  db.focus = startTimer(
    { day, index: 0, queue },
    queue[0].min,
    Date.now() - 3600000,
  );
  plannerSchema.parse(db);
  assert.ok(finishTask(db));
  assert.equal(db.focusHistory[0].seconds, queue[0].min * 60);
  assert.ok(!("age" in db));
});
test("First week uses initial target and only seven days", () => {
  const db = {
    firstWeek: { start: day, goal: 60 },
    profile: { goal: 10 },
    focusHistory: ["2026-12-29", day, "2027-01-05", "2027-01-06"].map(
      (day) => ({ day, seconds: 3600 }),
    ),
  };
  assert.equal(weekResult(db, "2027-01-05"), null);
  assert.deepEqual(weekResult(db, "2027-01-06"), {
    target: 420,
    minutes: 120,
    percent: 29,
  });
});
test("Skipping leaves the planner empty", () => {
  const db = fresh();
  applyIntro(db, day, null);
  assert.deepEqual(db, { ...fresh(), onboarded: true });
});
