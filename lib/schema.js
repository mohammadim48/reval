import { marks } from "../app/organize.js";
import { styles, photoPattern } from "../app/profile-data.js";
import { z } from "zod";
const day = z.iso.date();
const id = z.string().min(1).max(100);
const minutes = z.int().min(0).max(1440);
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/);
const task = z.looseObject({
  id,
  projectId: id.optional(),
  basePriority: z.int().min(1).max(10).optional(),
  title: z.string().min(1).max(250),
  note: z.string().max(50000),
  min: minutes,
  cat: z.enum(["general", "focus", "life", "rest", "inbox"]),
  done: z.boolean(),
  alarm: clock.optional(),
  date: day.or(z.literal("")).optional(),
  completedOn: day.optional(),
});
const daily = task.extend({
  start: day,
  until: day.optional(),
  checks: z.record(day, z.boolean()),
});
const entry = z.looseObject({
  t: z.array(task),
  energy: z.int().min(0).max(100).optional(),
  energyKeep: z.array(id).optional(),
  energyHidden: z.array(id).optional(),
  moves: z
    .array(z.looseObject({ id, source: day, to: day, from: day }))
    .optional(),
});
const timer = z
  .looseObject({
    day,
    index: z.int().min(0),
    queue: z
      .array(
        z.object({ id, title: z.string().max(250), min: minutes.positive() }),
      )
      .nonempty(),
    duration: z.int().positive(),
    end: z.int().positive(),
    paused: z.int().nonnegative().nullable(),
  })
  .refine((t) => t.index < t.queue.length);
export const plannerSchema = z.strictObject({
  version: z.literal(1),
  firstWeek: z
    .strictObject({ start: day, goal: minutes.positive() })
    .optional(),
  onboarded: z.boolean().optional(),
  projects: z
    .array(
      z.strictObject({
        id,
        title: z.string().trim().min(1).max(48),
        color: z.string().regex(/^#[a-f0-9]{6}$/i),
        icon: z.enum(marks),
      }),
    )
    .optional(),
  name: z.string().max(18),
  profile: z
    .strictObject({
      avatar: z.union([
        z.enum(styles),
        z.string().max(160000).regex(photoPattern),
      ]),
      bio: z.string().max(120),
      goal: z.int().min(1).max(1440),
    })
    .optional(),
  days: z.record(day, entry),
  items: z.array(task),
  routines: z.array(daily),
  focus: timer.optional(),
  focusHistory: z
    .array(
      z.object({
        day,
        id,
        title: z.string().max(250),
        seconds: z.int().nonnegative(),
        finishedAt: z.int().positive(),
      }),
    )
    .optional(),
  reminders: z.object({
    morning: clock,
    night: clock,
    weekly: z.boolean(),
    desktop: z.boolean().optional(),
  }),
});
export const writeSchema = z.strictObject({
  revision: z.int().min(0).max(2147483646),
  data: plannerSchema,
});
