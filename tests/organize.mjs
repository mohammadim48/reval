import test from "node:test";
import assert from "node:assert/strict";
import {
  catalog,
  monthDays,
  stepMonth,
  first,
  relocate,
  unlink,
  normalized,
} from "../app/organize.js";
import { fresh, add, plan, task, record, sync } from "../app/planner.js";
import { plannerSchema } from "../lib/schema.js";
const today = "2025-03-21";
test("Persian leap Esfand, Nowruz and Saturday-aligned calendar", () => {
  assert.equal(first("2025-03-20"), "2025-02-19");
  assert.equal(stepMonth(today, -1), "2025-02-19");
  assert.equal(stepMonth("2025-03-20", 1), today);
  assert.equal(stepMonth(today, 1), "2025-04-21");
  const days = monthDays(today);
  assert.equal(days[0], "2025-03-15");
  assert.equal(days.length % 7, 0);
  assert.ok(days.includes("2025-04-20"));
});
test("moving inbox and energy-deferred tasks keeps one source and clears stale deferrals", () => {
  const db = fresh(),
    r = record(db, today);
  r.energy = 0;
  r.t.push(
    task({ title: "one", cat: "general", basePriority: 9 }),
    task({ title: "two", cat: "life", basePriority: 5 }),
  );
  sync(db, today);
  const delayed = catalog(db, today).find((e) => e.move);
  assert.ok(delayed);
  relocate(db, delayed, add(today, 9), today);
  const inbox = task({ cat: "inbox", title: "three" });
  db.items.push(inbox);
  relocate(
    db,
    catalog(db, today).find((e) => e.task.id === inbox.id),
    today,
    today,
  );
  sync(db, today);
  assert.equal(db.items.length, 1);
  assert.equal(db.items[0].date, today);
  assert.equal(catalog(db, today).length, 3);
  assert.ok(plan(db, today, today).active.some((e) => e.task.id === inbox.id));
  assert.equal(
    plan(db, add(today, 9), today).active[0].task.id,
    delayed.task.id,
  );
  assert.ok(!r.moves?.some((m) => m.id === delayed.task.id));
  assert.ok(plannerSchema.safeParse(db).success);
});
test("unlinking a project preserves repeating checks and tasks", () => {
  const db = fresh(),
    projectId = "a";
  db.projects = [
    { title: "کتاب", id: projectId, color: "#fa5b48", icon: "book-open" },
  ];
  const t = task({ title: "خواندن", cat: "focus", projectId });
  db.routines.push({ ...t, start: today, checks: { [today]: true } });
  assert.equal(plan(db, today, today).active[0].task.projectId, projectId);
  assert.equal(
    relocate(db, catalog(db, today)[0], add(today, 1), today),
    false,
  );
  unlink(db, projectId);
  assert.equal(db.routines[0].projectId, undefined);
  assert.equal(db.routines[0].checks[today], true);
  assert.equal(normalized("يادداشت ها"), normalized("یادداشت‌ها"));
});
