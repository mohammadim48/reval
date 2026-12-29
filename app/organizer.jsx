import { useState, useRef, useEffect } from "react";
import { add, week, fa, num, plan, record, task, keep } from "./planner";
import {
  colors,
  marks,
  catalog,
  first,
  stepMonth,
  monthDays,
  normalized,
  unlink,
  ranks,
} from "./organize";
import { Icon, Button, Rows } from "./views";
import { profileOf } from "./profile-data";
import { Avatar } from "./avatar";
import { Grip } from "./grip";
const compact = (d) => fa(d, { day: "numeric", month: "long" });
const weekdays = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];
function Badge({ p }) {
  return (
    <span className="pr-badge" style={{ "--pr": p.color }}>
      <Icon n={p.icon} s={23} />
    </span>
  );
}
export function Projects({ ctx }) {
  const { db, project, setProject, today, open, setFilter } = ctx;
  const projects = db.projects || [],
    list = catalog(db, today);
  const chosen = projects.find((p) => p.id === project);
  function choose(id) {
    setProject(id);
    setFilter(0);
  }
  return (
    <>
      <div className="org-heading">
        <div>
          <span className="eyebrow">{num(projects.length)} پروژه</span>
          <h1>
            پروژه‌ها<span>.</span>
          </h1>
        </div>
        <button className="primary" onClick={() => open("project")}>
          <Icon n="plus" />
          پروژهٔ جدید
        </button>
      </div>
      <div className="pr-grid">
        {projects.map((p) => {
          const all = list.filter((e) => e.task.projectId === p.id),
            n = all.filter((e) => e.task.done).length;
          return (
            <article
              key={p.id}
              style={{ "--pr": p.color }}
              data-picked={project === p.id}
            >
              <button
                className="pr-card"
                aria-pressed={project === p.id}
                onClick={() => choose(project === p.id ? "" : p.id)}
              >
                <Badge p={p} />
                <strong>{p.title}</strong>
                <small>
                  {num(n)} از {num(all.length)} کار انجام شده
                </small>
                <span className="pr-progress">
                  <i
                    style={{
                      width: (all.length ? (n / all.length) * 100 : 0) + "%",
                    }}
                  />
                </span>
              </button>
              <Button
                n="pencil"
                label={"ویرایش " + p.title}
                click={() => open("project", { projectId: p.id })}
              />
            </article>
          );
        })}
        {!projects.length && (
          <button className="pr-empty" onClick={() => open("project")}>
            <Badge p={{ color: colors[0], icon: marks[0] }} />
            <b>اولین پروژه‌ات رو بساز</b>
            <span>کارهای مرتبط رو با یک رنگ و نشانه کنار هم نگه دار.</span>
          </button>
        )}
      </div>
      {chosen && (
        <button className="outline" onClick={() => choose("")}>
          <Icon n="x" s={16} />
          نمایش همهٔ کارها
        </button>
      )}
      <Rows
        ctx={ctx}
        list={chosen ? list.filter((e) => e.task.projectId === project) : list}
      />
    </>
  );
}
export function Calendar({ ctx }) {
  const { db, day, today, setDay, setFilter } = ctx;
  const [mode, setMode] = useState(2);
  const days = mode === 2 ? monthDays(day) : week(day);
  const begin = first(day),
    end = stepMonth(day, 1);
  const shift = (n) =>
    select(mode === 2 ? stepMonth(day, n) : add(day, mode ? n * 7 : n));
  const select = (d) => {
    setDay(d);
    setFilter(0);
  };
  const active = (d) => plan(db, d, today).active;
  return (
    <>
      <div className="org-heading">
        <div>
          <span className="eyebrow">تقویم شمسی</span>
          <h1>
            {fa(day, { month: "long" })} <em>{fa(day, { year: "numeric" })}</em>
          </h1>
        </div>
        <div className="org-tabs">
          {["روز", "هفته", "ماه"].map((v, i) => (
            <button
              key={v}
              aria-pressed={mode === i}
              onClick={() => setMode(i)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="cal-bar">
        <Button n="chevron-right" label="قبلی" click={() => shift(-1)} />
        <button className="outline" onClick={() => select(today)}>
          امروز
        </button>
        <Button n="chevron-left" label="بعدی" click={() => shift(1)} />
        <strong>
          {fa(day, { weekday: "long", day: "numeric", month: "long" })}
        </strong>
      </div>
      {!!mode && (
        <div className={"cal-grid " + (mode === 1 ? "seven" : "")}>
          {weekdays.map((v, i) => (
            <span key={v}>
              <b>{v}</b>
              <em>{"شیدسچپج"[i]}</em>
            </span>
          ))}
          {days.map((d) => {
            const entries = active(d);
            return (
              <div
                key={d}
                data-day={d}
                data-muted={mode === 2 && (d < begin || d >= end)}
                data-selected={d === day}
              >
                <button
                  className="cal-day"
                  onClick={() => select(d)}
                  aria-label={fa(d) + "، " + num(entries.length) + " کار"}
                  aria-pressed={day === d}
                >
                  <strong className={d === today ? "current" : ""}>
                    {fa(d, { day: "numeric" })}
                  </strong>
                  <span>
                    {entries.slice(0, 4).map(({ task: t }) => (
                      <i
                        key={t.id}
                        style={{
                          background: t.done
                            ? "var(--sub)"
                            : db.projects?.find((p) => p.id === t.projectId)
                                ?.color || "var(--accent)",
                        }}
                      />
                    ))}
                  </span>
                </button>
                {mode === 1 &&
                  entries.map((e) => (
                    <div className="week-item" key={e.task.id}>
                      {!e.task.done && !e.routine && !e.extra && (
                        <Grip
                          entry={e}
                          ctx={{
                            ...ctx,
                            open: (m, item) => {
                              select(d);
                              ctx.open(m, item);
                            },
                          }}
                        />
                      )}
                      <button onClick={() => select(d)}>
                        {e.task.done ? "✓ " : ""}
                        {e.task.title}
                      </button>
                    </div>
                  ))}
              </div>
            );
          })}
        </div>
      )}
      <p className="drag-tip">
        <Icon n="grip" s={16} /> دستهٔ کنار کار را بکش تا روز یا اولویتش را تغییر
        بدهی.
      </p>
      <Rows list={active(day)} ctx={ctx} />
    </>
  );
}
export function DropTray({ ctx: { drag, today } }) {
  return (
    <aside className="drop-tray">
      <strong>{drag.title}</strong>
      {!drag.routine && (
        <div>
          {Array.from({ length: 7 }, (_, i) => add(today, i)).map((d, i) => (
            <span data-day={d} key={d}>
              {i === 0
                ? "امروز"
                : i === 1
                  ? "فردا"
                  : fa(d, { weekday: "short" })}
              <b>{fa(d, { day: "numeric" })}</b>
            </span>
          ))}
        </div>
      )}
      <div>
        {ranks.map(([n, label]) => (
          <span key={n} data-rank={n}>
            اولویت {label}
          </span>
        ))}
      </div>
    </aside>
  );
}
function Search({ ctx, close }) {
  const { db, today, inspect, go, setProject } = ctx;
  const [q, setQ] = useState(""),
    [selected, pick] = useState(0);
  const projects = db.projects || [];
  const results = [
    ...projects.map((p) => ({
      title: p.title,
      p,
      sub: "پروژه",
      run: () => {
        go("projects");
        setProject(p.id);
        close();
      },
    })),
    ...catalog(db, today).map((e) => {
      const p = projects.find((p) => p.id === e.task.projectId);
      return {
        title: e.task.title,
        p,
        note: e.task.note,
        sub: [
          p?.title,
          e.routine ? "هر روز" : e.scheduled ? compact(e.scheduled) : "صندوق",
          e.task.done && "انجام شده",
        ]
          .filter(Boolean)
          .join(" · "),
        run: () => inspect(e),
      };
    }),
  ].filter((item) =>
    normalized([item.title, item.sub, item.note].join(" ")).includes(
      normalized(q),
    ),
  );
  const list = useRef();
  function keys(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      results[selected]?.run();
    }
    if (!results.length || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const next =
      (selected + (e.key === "ArrowUp" ? -1 : 1) + results.length) %
      results.length;
    pick(next);
    list.current.children[next]?.scrollIntoView({ block: "nearest" });
  }
  return (
    <>
      <div className="line">
        <Icon n="search" />
        <input
          autoFocus
          type="search"
          placeholder="کار، یادداشت یا پروژه…"
          aria-label="جست‌وجو"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            pick(0);
          }}
          onKeyDown={keys}
        />
        <Button n="x" label="بستن" click={close} />
      </div>
      <div className="search-results" ref={list}>
        {results.map((item, i) => (
          <button key={i} data-picked={selected === i} onClick={item.run}>
            {item.p ? <Badge p={item.p} /> : <Icon n="list-checks" />}
            <span>
              {item.title}
              <small>{item.sub}</small>
            </span>
          </button>
        ))}
      </div>
      <small>
        {results.length
          ? num(results.length) + " نتیجه · حرکت با ↑ و ↓ و انتخاب با Enter"
          : q
            ? "نتیجه‌ای پیدا نشد."
            : "هنوز کار یا پروژه‌ای نداری."}
      </small>
    </>
  );
}

export function Panels({ ctx, box, close }) {
  const { db, update, setProject, today, setFilter } = ctx;
  const dialog = useRef();
  const welcome = box.mode === "welcome",
    p = db.projects?.find((x) => x.id === box.projectId);
  const [icon, choose] = useState(p?.icon || marks[0]),
    [color, paint] = useState(p?.color || colors[0]);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  function cancel() {
    if (welcome) {
      db.onboarded = true;
      update();
    }
    close();
  }
  function save(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    if (welcome) {
      db.onboarded = true;
      db.name = form.name.trim();
      db.profile = { ...profileOf(db), goal: Number(form.goal) };
      if (form.first.trim()) {
        const t = task({ title: form.first.trim(), cat: "general" });
        record(db, today).t.push(t);
        if (db.days[today].energy < 50) keep(db.days[today], t.id);
      }
    } else {
      const title = form.title.trim();
      if (
        !title ||
        db.projects?.some(
          (x) => x.id !== p?.id && normalized(x.title) === normalized(title),
        )
      )
        return setError("یک نام غیرتکراری برای پروژه بنویس.");
      const item = { id: p?.id || crypto.randomUUID(), title, color, icon };
      if (p) Object.assign(p, item);
      else (db.projects ??= []).push(item);
      setProject(item.id);
      setFilter(0);
    }
    update();
    close();
  }
  function discard() {
    if (!confirm("پروژه حذف شود؟ کارهای آن بدون پروژه باقی می‌مانند.")) return;
    unlink(db, p.id);
    setProject("");
    update();
    close();
  }
  return (
    <dialog
      className={"org-dialog " + box.mode}
      ref={dialog}
      onCancel={cancel}
      aria-label={
        welcome ? "خوش‌آمدگویی" : box.mode === "search" ? "جست‌وجو" : "پروژه"
      }
    >
      {box.mode === "search" ? (
        <Search ctx={ctx} close={close} />
      ) : (
        <form onSubmit={save}>
          {welcome ? (
            <>
              <div className="hello-art">
                <Avatar value={profileOf(db).avatar} />
                <strong>
                  به روال خوش اومدی<span>.</span>
                </strong>
              </div>
              <p>
                دوست داری چطور شروع کنی؟ بعداً می‌تونی این تنظیمات رو تغییر بدی.
              </p>
              <div className="line">
                <label>
                  نام نمایشی
                  <input
                    name="name"
                    placeholder="اختیاری"
                    maxLength={18}
                    defaultValue={db.name}
                  />
                </label>
                <label>
                  هدف تمرکز (دقیقه)
                  <input
                    name="goal"
                    required
                    type="number"
                    min={1}
                    max={1440}
                    defaultValue={profileOf(db).goal}
                  />
                </label>
              </div>
              <label>
                اولین کار امروز
                <input
                  name="first"
                  maxLength={250}
                  placeholder="مثلاً ۲۰ دقیقه مطالعه (اختیاری)"
                />
              </label>
            </>
          ) : (
            <>
              <div className="line">
                <Badge p={{ icon, color }} />
                <h2>{p ? "ویرایش پروژه" : "پروژهٔ جدید"}</h2>
                <span className="push" />
                <Button n="x" label="بستن" click={close} />
              </div>
              <label>
                نام پروژه
                <input
                  required
                  autoFocus
                  name="title"
                  defaultValue={p?.title}
                  maxLength={48}
                  placeholder="مثلاً یادگیری زبان"
                />
              </label>
              <fieldset>
                <legend>رنگ پروژه</legend>
                {colors.map((c, i) => (
                  <button
                    type="button"
                    key={c}
                    aria-label={
                      ["مرجانی", "بنفش", "سبز", "آبی", "نارنجی", "صورتی"][i]
                    }
                    aria-pressed={color === c}
                    style={{ background: c }}
                    onClick={() => paint(c)}
                  >
                    {color === c && <Icon n="check" />}
                  </button>
                ))}
              </fieldset>
              <fieldset>
                <legend>نشانه</legend>
                {marks.map((n, i) => (
                  <button
                    type="button"
                    key={n}
                    aria-label={
                      [
                        "پروژه",
                        "کتاب",
                        "هدف",
                        "سلامت",
                        "نوشتن",
                        "خورشید",
                        "پرچم",
                        "دفتر",
                      ][i]
                    }
                    aria-pressed={icon === n}
                    onClick={() => choose(n)}
                  >
                    <Icon n={n} />
                  </button>
                ))}
              </fieldset>
              {error && <p role="alert">{error}</p>}
            </>
          )}
          <div className="line actions">
            {p && <Button n="trash-2" label="حذف پروژه" click={discard} />}
            <span className="push" />
            <button type="button" className="quiet" onClick={cancel}>
              {welcome ? "فعلاً رد شو" : "انصراف"}
            </button>
            <button className="primary">
              {welcome ? "شروع کنیم" : p ? "ذخیره" : "ساخت پروژه"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
