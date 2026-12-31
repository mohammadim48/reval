import { weekResult } from "./intro";
import { Grip } from "./grip";
import { Clock } from "./chrome";
import Stack from "./stack";
import { useState } from "react";
import { Button, Icon } from "./controls";
export { Button, Icon };
import { toggleTask } from "./session";
import {
  num,
  fa,
  week,
  add,
  icons,
  names,
  plan,
  task,
  record,
  keep,
} from "./planner";
const done = (list) => list.filter((e) => e.task.done).length,
  percent = (list) =>
    list.length ? Math.round((100 * done(list)) / list.length) : 0;
const short = (d) => fa(d, { day: "numeric", month: "short" });
export const filters = ["همه کارها", "باقی‌مانده", "انجام‌شده"];
export function Rows({ list, ctx }) {
  const { page, day, today, open, filter, update, db } = ctx;
  const inbox = page === "inbox";
  const projects = page === "projects";
  const visible = list.filter((e) => !filter || e.task.done === (filter === 2));
  function tick(entry) {
    toggleTask(
      entry,
      !projects && !inbox && day < today
        ? day
        : !entry.scheduled
          ? undefined
          : entry.scheduled < today
            ? today
            : entry.scheduled,
    );
    update();
  }
  return (
    <>
      <div className="line tools">
        <h2>
          {projects
            ? ctx.project
              ? "کارهای پروژه"
              : "همهٔ کارها"
            : inbox
              ? "یادداشت‌ها"
              : day === today
                ? "امروز"
                : short(day)}
        </h2>
        <span className="count">{num(list.length)}</span>
        <div className="push" />
        <button className="pick" onClick={() => open("filter")}>
          <Icon n="list-filter" s={17} />
          {filters[filter]}
        </button>
      </div>
      {!visible.length && (
        <div className="empty">
          <Icon n={inbox ? "inbox" : "circle-check-big"} s={36} />
          {filter
            ? "کاری با این وضعیت وجود ندارد."
            : projects
              ? "هنوز کاری ثبت نشده."
              : inbox
                ? "صندوق خالی است. هر چیزی که می‌خواهی بعداً به آن فکر کنی اینجا بنویس."
                : "برای این روز کاری ثبت نشده."}
        </div>
      )}
      {visible.map((e, i) => {
        const { task: t, important, state, misses, late, destination } = e;
        const project = db.projects?.find((p) => p.id === t.projectId);
        const suggested = !projects && !i && !t.done && !inbox && day === today;
        const info = [
          projects && e.scheduled && short(e.scheduled),
          e.routine && "هر روز",
          !state &&
            !t.done &&
            (e.carriedFrom || e.move) &&
            "منتقل‌شده از " + short(e.carriedFrom || e.move.from),
          suggested && "پیشنهاد بعدی",
          !state && !t.done && late > 0 && num(late) + " روز تأخیر",
          !state && !t.done && misses >= 2 && num(misses) + " نوبت انجام نشده",
        ].filter(Boolean);
        return (
          <div
            key={t.id}
            data-motion={t.bankId || t.id}
            data-task={t.id}
            className={"row " + (t.done ? "done" : state ? "past-open" : "")}
          >
            <Button
              n="check"
              cls="check"
              label={t.done ? "بازگرداندن کار" : "انجام شد"}
              click={() => tick(e)}
            />
            <button className="task" onClick={() => open("edit", e)}>
              <span>
                {state ? (
                  <span className={"past-state " + state}>
                    {destination
                      ? "منتقل‌شده به " + short(destination)
                      : state === "skipped"
                        ? "ردشده"
                        : "انجام نشد"}
                  </span>
                ) : (
                  important && <span className="urgent">مهم</span>
                )}
                {project && (
                  <span className="project-note">
                    <i style={{ background: project.color }} />
                    {project.title}
                  </span>
                )}
                {t.basePriority === 9 && (
                  <span className="urgent">اولویت بالا </span>
                )}
                {t.basePriority === 3 && (
                  <span className="muted">اولویت پایین </span>
                )}
                {t.title}{" "}
                {t.alarm && !t.done && (
                  <small dir="ltr">
                    <Icon n="bell" s={14} /> {num(t.alarm)}
                  </small>
                )}
                {!!info.length && (
                  <span className={"reason " + (suggested ? "suggested" : "")}>
                    {info.join(" · ")}
                  </span>
                )}
              </span>
            </button>
            <span className={"tag " + t.cat}>
              <Icon n={icons[t.cat]} s={15} />
              {inbox && e.scheduled
                ? short(e.scheduled)
                : t.cat === "inbox"
                  ? "صندوق"
                  : names[t.cat]}
            </span>
            <span className="duration">
              {!!t.min && (
                <>
                  <Icon n="clock-3" s={15} />
                  {num(t.min)} دقیقه
                </>
              )}
            </span>
            {!t.done && !e.extra && !state ? (
              <Grip ctx={ctx} entry={e} />
            ) : (
              <Button
                n="ellipsis"
                label="جزئیات و ویرایش"
                click={() => open("edit", e)}
              />
            )}
          </div>
        );
      })}
      <button className="addline" onClick={() => open("edit")}>
        <Icon n="plus" />
        افزودن کار
      </button>
    </>
  );
}
export function Today({ ctx }) {
  const { db, day, today, setDay, update, filter, go } = ctx;
  const [tab, setTab] = useState("featured");
  const { active, choices, columns, level, later } = plan(db, day, today);
  const current = day === today;
  const power = (n) => {
    record(db, day).energy = n;
    update(true);
  };
  const pick = (t) => {
    const r = record(db, day),
      newTask = { ...t, id: crypto.randomUUID(), done: false };
    r.t.push(newTask);
    if (current && level < 50) keep(r, newTask.id);
    update(true);
  };
  const labels = {
    featured: "منتخب روز",
    focus: "تمرکز",
    life: "روزمره",
    rest: "استراحت",
    all: "همه",
  };
  return (
    <>
      <section className="hero">
        <div className="intro">
          <div className="eyebrow">
            {current
              ? db.name
                ? "سلام، " + db.name
                : "امروز"
              : day === add(today, 1)
                ? "فردا"
                : "برنامهٔ روز"}
            <i />
            <Clock />
          </div>
          <h1 key={day}>
            {fa(day, { weekday: "long", day: "numeric", month: "long" })}{" "}
            <span>{fa(day, { year: "numeric" })}</span>
          </h1>
          <div className="progress">
            <div className="line">
              <span>
                {num(done(active))} از {num(active.length)} کار انجام شده
              </span>
              <b className="push">{num(percent(active))}٪</b>
            </div>
            <div className="track">
              <div style={{ width: percent(active) + "%" }} />
            </div>
          </div>
        </div>
        {current && (
          <section
            className="energy"
            style={{ "--power": level + "%" }}
            data-band={level < 34 ? "low" : level > 74 ? "high" : "normal"}
          >
            <div className="energy-reading">
              <label htmlFor="energy">انرژی امروز</label>
              <strong>
                <span>{num(level)}</span>
                <small>٪</small>
              </strong>
            </div>
            <div className="energy-scale" dir="ltr">
              <div className="battery">
                <span className="charge" />
                <input
                  id="energy"
                  type="range"
                  min="0"
                  max="100"
                  value={level}
                  onChange={(e) => power(+e.target.value)}
                />
              </div>
              <div className="presets">
                {[15, 50, 100].map((n, i) => (
                  <button key={n} onClick={() => power(n)}>
                    {num(n)}٪ {["کم", "معمولی", "کامل"][i]}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
        <Stack level={level} />
      </section>
      <div className="week">
        <Button
          n="chevron-right"
          label="هفته قبل"
          click={() => setDay(add(day, -7))}
        />
        {week(day).map((d, i) => (
          <button
            key={d}
            data-day={d}
            title={fa(d)}
            aria-pressed={d === day}
            onClick={() => setDay(d)}
            className={
              "day " + (d === day ? "on " : "") + (d === today ? "now" : "")
            }
          >
            <span className="weekday">
              {
                [
                  "شنبه",
                  "یکشنبه",
                  "دوشنبه",
                  "سه‌شنبه",
                  "چهارشنبه",
                  "پنجشنبه",
                  "جمعه",
                ][i]
              }
            </span>
            <span className="weekday-short">{"شیدسچپج"[i]}</span>
            <b>{fa(d, { day: "numeric" })}</b>
          </button>
        ))}
        <Button
          n="chevron-left"
          label="هفته بعد"
          click={() => setDay(add(day, 7))}
        />
      </div>
      {!current ? (
        <>
          <Rows list={active} ctx={ctx} />
          <button className="quiet" onClick={() => go("today")}>
            برگشت به امروز
          </button>
        </>
      ) : (
        <>
          <div id="schedule">
            <div className="energy-head">
              <div className="line">
                <h2>برنامه امروز</h2>
                <span className="count">{num(active.length)}</span>
              </div>
              <button
                className="focus-launch"
                onClick={() => ctx.open("focus")}
              >
                <span aria-hidden="true" />
                حالت تمرکز
              </button>
              <span className="energy-summary" aria-live="polite">
                {later.length
                  ? num(later.length) + " کار منتقل شد"
                  : num(
                      active.reduce(
                        (s, e) => s + (e.task.done ? 0 : e.task.min),
                        0,
                      ),
                    ) + " دقیقه باقی‌مانده"}
              </span>
            </div>
            <div className="board">
              <section className="active-day">
                <Rows list={active} ctx={ctx} />
              </section>
              {filter !== 2 && (
                <section className="forecast">
                  <div className="forecast-caption">
                    <Icon n="calendar-days" s={18} />
                    روزهای بعد <small>کارهای منتقل‌شده و پیشنهادی</small>
                  </div>
                  <div className="forecast-grid">
                    {columns.map((col, i) => {
                      const d = add(day, i + 1);
                      return (
                        <div key={d} className="future-day">
                          <button
                            className="forecast-heading"
                            onClick={() => setDay(d)}
                          >
                            {i ? fa(d, { weekday: "long" }) : "فردا"}{" "}
                            <span>{fa(d, { day: "numeric" })}</span>
                          </button>
                          {col.map(({ task: t, extra }) => (
                            <button
                              key={t.id}
                              data-motion={t.bankId || t.id}
                              title={
                                extra ? "افزودن به امروز" : "برگرداندن به امروز"
                              }
                              className={
                                "future-card " +
                                t.cat +
                                (extra ? "" : " deferred")
                              }
                              onClick={() => {
                                if (extra) pick(t);
                                else {
                                  keep(record(db, day), t.id);
                                  update(true);
                                }
                              }}
                            >
                              <span>{t.title}</span>
                              {!extra && (
                                <span className="moved-mark">منتقل‌شده</span>
                              )}
                              <small>
                                <Icon n={icons[t.cat]} s={13} />
                                {t.min ? num(t.min) + " دقیقه" : names[t.cat]}
                              </small>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </div>
        </>
      )}
      {day >= today && filter !== 2 && (
        <section className="bank">
          <div className="line">
            <h2>پیشنهادهای بیشتر</h2>
            <span className="count">{num(choices.length)}</span>
          </div>
          <p className="muted">
            هر کدام را که انتخاب کنی، به برنامهٔ همین روز اضافه می‌شود.
          </p>
          <div className="bank-tabs">
            {Object.entries(labels).map(([id, label]) => (
              <button
                key={id}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="bank-grid">
            {choices
              .filter(
                (t, i) =>
                  tab === "all" ||
                  tab === t.cat ||
                  (tab === "featured" &&
                    choices.findIndex((x) => x.cat === t.cat) === i),
              )
              .map((t) => (
                <article key={t.bankId}>
                  <div className="bank-copy">
                    <div className="bank-meta">
                      <Icon n={icons[t.cat]} s={15} />
                      {names[t.cat]} · {num(t.min)} دقیقه
                    </div>
                    <h3>{t.title}</h3>
                    <p>{t.note}</p>
                  </div>
                  <button className="bank-add" onClick={() => pick(t)}>
                    <Icon n="plus" s={17} />
                    افزودن
                  </button>
                </article>
              ))}
          </div>
        </section>
      )}
    </>
  );
}
export function Report({ ctx: { db, day, today, setDay } }) {
  const days = week(day);
  const cache = new Map();
  const tasks = (d) => {
    if (!cache.has(d)) cache.set(d, plan(db, d, today).active);
    return cache.get(d);
  };
  function stats(d) {
    const history = (db.focusHistory || []).filter((item) =>
      week(d).includes(item.day),
    );
    const all = week(d).flatMap(tasks),
      completed = all.filter((e) => e.task.done);
    return [
      num(completed.length),
      num(completed.reduce((s, e) => s + e.task.min, 0)),
      num(completed.filter((e) => e.routine).length),
      num(percent(all)) + "٪",
      num(history.length),
      num(Math.round(history.reduce((total, t) => total + t.seconds, 0) / 60)),
    ];
  }
  const result = weekResult(db, today);
  const curr = stats(day),
    prev = stats(add(day, -7));
  return (
    <>
      <div className="section-title">
        <span className="eyebrow">{curr[0]} کار انجام‌شده</span>
        <h1>گزارش هفتگی</h1>
      </div>
      {result && (
        <aside className="first-week">
          <strong>هفتهٔ اولت در روال</strong>
          <p>
            از {num(result.target)} دقیقه‌ای که برای هفتهٔ اول در نظر گرفتی،{" "}
            {num(result.minutes)} دقیقه تمرکز ثبت کردی.
          </p>
          <progress
            aria-label="پیشرفت هفتهٔ اول"
            max="100"
            value={Math.min(100, result.percent)}
          />{" "}
          {num(result.percent)}٪
        </aside>
      )}
      <div className="line range">
        <Button
          n="chevron-right"
          label="هفته قبل"
          click={() => setDay(add(day, -7))}
        />
        {short(days[0])} تا {short(days[6])}
        <Button
          n="chevron-left"
          label="هفته بعد"
          click={() => setDay(add(day, 7))}
        />
      </div>
      <div className="report-grid">
        <div className="panel">
          <h3>کارهای انجام‌شده</h3>
          <div className="bars">
            {days.map((d, i) => (
              <div key={d} title={fa(d) + " · " + num(percent(tasks(d))) + "٪"}>
                {num(done(tasks(d)))}
                <i
                  style={{
                    height: percent(tasks(d)) + "px",
                    opacity: done(tasks(d)) ? 1 : 0,
                  }}
                />
                <span className="weekday">{fa(d, { weekday: "long" })}</span>
                <span className="weekday-short">{"شیدسچپج"[i]}</span>
              </div>
            ))}
          </div>
          <small>ارتفاع ستون، درصد تکمیل کارهای همان روز است.</small>
        </div>
        <div className="comparison">
          <div className="stat">
            <b>شاخص</b>
            <b>این هفته</b>
            <b>هفته قبل</b>
          </div>
          {[
            "کار انجام‌شده",
            "مدت کارهای انجام‌شده (دقیقه)",
            "تکرارهای انجام‌شده",
            "درصد تکمیل",
            "نوبت‌های تمرکز",
            "تمرکز (دقیقه)",
          ].map((s, i) => (
            <div className="stat" key={s}>
              <span>{s}</span>
              <b>{curr[i]}</b>
              <span>{prev[i]}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
