import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  record,
  sync,
  task,
  plan,
  add,
  now,
  remove,
} from "../app/planner.js";
const d = now();
test("a new workspace has no entries or profile", () => {
  const db = fresh();
  sync(db, d);
  assert.equal(db.name, "");
  assert.deepEqual(plan(db, d, d).active, []);
  assert.ok(plan(db, d, d).choices.length);
});
test("changing energy defers and recalls tasks without duplication", () => {
  const db = fresh(),
    r = record(db, d);
  r.t = Array.from({ length: 5 }, (_, i) =>
    task({ cat: "general", title: String(i) }),
  );
  r.energy = 15;
  sync(db, d);
  assert.equal(plan(db, d, d).active.length + r.moves.length, 5);
  for (const move of r.moves)
    assert.ok(plan(db, move.to, d).active.some((e) => e.task.id === move.id));
  r.energy = 50;
  sync(db, d);
  assert.equal(plan(db, d, d).active.length, 5);
  assert.equal(r.moves, undefined);
  r.energy = 100;
  sync(db, d);
  sync(db, d);
  assert.equal(r.t.length, 13);
});
test("ending recurrence keeps previous checkmarks", () => {
  const db = fresh(),
    next = add(d, 1);
  db.routines.push({
    ...task({ cat: "inbox", title: "test" }),
    start: d,
    checks: { [d]: true },
  });
  remove(db, plan(db, next, d).active[0], next);
  assert.equal(plan(db, d, d).active[0].task.done, true);
  assert.equal(plan(db, next, d).active.length, 0);
});
