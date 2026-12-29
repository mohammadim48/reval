import test from "node:test";
import assert from "node:assert/strict";
import { activity, profileOf } from "../app/profile-data.js";
import { fresh, now, add } from "../app/planner.js";
import { plannerSchema } from "../lib/schema.js";
test("legacy planners get defaults and profile settings survive validation", () => {
  const db = fresh();
  assert.equal(profileOf(db).goal, 30);
  db.profile = { avatar: "star", bio: "سلام", goal: 45 };
  assert.deepEqual(plannerSchema.parse(db).profile, db.profile);
  for (const patch of [
    { goal: 0 },
    { goal: 1441 },
    { avatar: "https://example.com/avatar.jpg" },
    { bio: "x".repeat(121) },
  ]) {
    assert.equal(
      plannerSchema.safeParse({ ...db, profile: { ...db.profile, ...patch } })
        .success,
      false,
    );
  }
});
test("focus history totals use the last seven planner dates", () => {
  const day = now(),
    db = fresh();
  db.focusHistory = [0, 0, -6, -7].map((n, i) => ({
    day: add(day, n),
    seconds: 90,
    finishedAt: i + 1,
  }));
  const stats = activity(db, day);
  assert.equal(stats.todaySeconds, 180);
  assert.equal(stats.total, 270);
  assert.equal(stats.history.length, 4);
  assert.equal(stats.days.length, 7);
});
