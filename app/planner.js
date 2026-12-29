import Priority from "./priority.js";
export const key = "ravaal-public-v1";
export const now = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(
    new Date(),
  );
export const date = (d) => new Date(d + "T12:00:00Z"),
  add = (d, n) => new Date(+date(d) + 86400000 * n).toISOString().slice(0, 10);
export const week = (d) =>
  Array.from({ length: 7 }, (_, i) =>
    add(d, i - ((date(d).getUTCDay() + 1) % 7)),
  );
export const fa = (
  d,
  opts = { weekday: "long", day: "numeric", month: "long", year: "numeric" },
) =>
  Object.entries(opts)
    .map(
      ([k, v]) =>
        date(d).toLocaleDateString("fa-IR", {
          [k]: v,
          timeZone: "Asia/Tehran",
        }) + (k === "weekday" && opts.day ? "،" : ""),
    )
    .join(" ");
export const num = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
export const names = {
  calendar: "تقویم",
  projects: "پروژه‌ها",
  today: "امروز",
  inbox: "صندوق ورودی",
  report: "گزارش هفتگی",
  general: "عمومی",
  focus: "تمرکز",
  life: "روزمره",
  rest: "استراحت",
  settings: "تنظیمات",
  alerts: "اعلان‌ها",
  filter: "نمایش کارها",
};
export const icons = {
  calendar: "calendar-days",
  projects: "panels-top-left",
  today: "sun",
  inbox: "inbox",
  report: "chart-no-axes-column",
  general: "list-checks",
  focus: "target",
  life: "calendar-check-2",
  rest: "sun",
};
export const fresh = () => ({
  version: 1,
  name: "",
  days: {},
  items: [],
  routines: [],
  reminders: { morning: "09:30", night: "21:30", weekly: true },
});
export const record = (db, d) => (db.days[d] ??= { t: [] });
export const task = (data) => ({
  id: crypto.randomUUID(),
  done: false,
  min: 0,
  note: "",
  ...data,
});
const options = {
  focus: [
    [
      "انتخاب اولویت امروز",
      5,
      "از بین کارها یک مورد را انتخاب کن و اولین قدمش را بنویس.",
    ],
    ["یک نوبت کار متمرکز", 25, "اعلان‌ها را ببند و روی یک کار مشخص تمرکز کن."],
    ["رسیدگی به پیام‌ها", 10, "به پیام‌هایی که منتظر پاسخ‌اند رسیدگی کن."],
    ["جمع‌بندی روز", 10, "کارهای ناتمام را مرور کن و برای فردا تصمیم بگیر."],
    ["مرتب‌کردن فایل‌ها", 10, "فایل‌های پراکنده را در پوشه‌های مرتبط بگذار."],
    [
      "شروع یک کار عقب‌افتاده",
      15,
      "یک بخش کوچک را انتخاب کن و همان را تمام کن.",
    ],
  ],
  life: [
    ["مرتب‌کردن میز", 5, "وسایل اضافی را از روی میز بردار."],
    ["فهرست خرید", 10, "مواد و وسایل موردنیاز خانه را یادداشت کن."],
    ["آماده‌شدن برای فردا", 10, "وسایل موردنیاز فردا را کنار بگذار."],
    ["تماس با یک دوست", 15, "با کسی که مدتی از او بی‌خبر بودی تماس بگیر."],
    ["رسیدگی به خانه", 15, "یک کشو یا قفسه را مرتب کن."],
    ["مرور تقویم", 5, "زمان قرارهای این هفته را بررسی کن."],
  ],
  rest: [
    ["قدم‌زدن", 15, "یک مسیر کوتاه را با سرعت دلخواه قدم بزن."],
    ["استراحت بین کارها", 5, "چند دقیقه از میز و صفحه‌نمایش فاصله بگیر."],
    ["گوش‌دادن به موسیقی", 10, "قطعه‌ای را که دوست داری با حوصله گوش کن."],
    ["وقت آزاد", 20, "کمی وقت برای سرگرمی مورد علاقه‌ات بگذار."],
    ["مطالعهٔ آزاد", 15, "چند صفحه از یک کتاب یا مجله بخوان."],
    ["یک نوشیدنی", 10, "نوشیدنی دلخواهت را آماده کن و کمی استراحت کن."],
  ],
};
const catalog = Object.entries(options).flatMap(([cat, list], i) =>
  list.map(([title, min, note], slot) => ({
    bankId: cat + slot,
    cat,
    title,
    min,
    note,
    basePriority: 5,
    effort: min > 10 ? 2 : 1,
    slot,
    i,
  })),
);
export function plan(db, d, today) {
  const entries =
    d < today
      ? Priority.history(db, d, today)
      : Priority.plan(db, d, today, false, d === today);
  const used = new Set(entries.map((e) => e.task.bankId));
  const recent = new Set(
    [1, 2].flatMap(
      (n) =>
        db.days[add(d, -n)]?.t.filter((t) => t.done).map((t) => t.bankId) || [],
    ),
  );
  const offset = Math.floor(+date(d) / 86400000);
  const choices = catalog
    .filter((t) => !used.has(t.bankId))
    .map((t) => ({
      ...t,
      rank: 10 - ((t.slot + offset + t.i) % 6) - (recent.has(t.bankId) ? 8 : 0),
    }))
    .sort((a, b) => b.rank - a.rank);
  return {
    choices,
    ...(d === today
      ? Priority.balance(entries, choices, db.days[d] || {}, d)
      : { active: entries }),
  };
}
export function keep(r, id) {
  r.energyKeep ??= [];
  if (!r.energyKeep.includes(id)) r.energyKeep.push(id);
}
export function sync(db, today) {
  const r = record(db, today);
  if (r.energy > 50) {
    let slot = Math.max(0, ...r.t.map((t) => t.energySlot || 0));
    for (const e of plan(db, today, today).active)
      if (e.extra)
        r.t.push({ ...e.task, id: crypto.randomUUID(), energySlot: ++slot });
  }
  Priority.schedule(db, today);
}
export function remove(db, e, d) {
  if (e.routine) {
    if (e.routine.start === d)
      db.routines = db.routines.filter((r) => r !== e.routine);
    else e.routine.until = d;
  } else {
    db.items = db.items.filter((t) => t.id !== e.task.id);
    if (db.days[e.source])
      db.days[e.source].t = db.days[e.source].t.filter(
        (t) => t.id !== e.task.id,
      );
  }
  for (const [day, r] of Object.entries(db.days))
    if (r.moves && (!e.routine || day >= d))
      r.moves = r.moves.filter((m) => m.id !== e.task.id);
}
