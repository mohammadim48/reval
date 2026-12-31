"use client";
import { useEffect, useState, useLayoutEffect, useRef } from "react";
import { num, key, now, sync, task, plan, keep, date } from "./planner";
import Priority from "./priority";
import { Button, Icon, Rows, Today, Report } from "./views";
import { Header } from "./chrome";
import { Account } from "./account";
import { catalog, relocate } from "./organize";
import { Calendar, Projects, Panels, DropTray } from "./organizer";
import "./organizer.css";
import { hasWork, usePlanner } from "./cloud";
import "./account.css";
import "./header.css";
import Modal from "./modal";
import Focus from "./focus";
import "./focus.css";
import Intro from "./intro-flow";
import { applyIntro } from "./intro";
function reminders(db, d, alert, owner) {
  const prefs = db.reminders;
  const time = new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Tehran",
  });
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  let seen = {};
  try {
    seen = JSON.parse(localStorage.getItem(key + "-sent-" + owner)) || {};
  } catch {}
  if (seen.date !== d) seen = { date: d };
  const queue = [];
  function due(at, id, text) {
    if (!at || seen[id] || typeof at !== "string") return;
    const diff = minutes(time) - minutes(at);
    if (diff >= 0 && diff < 30) {
      seen[id] = true;
      queue.push(text);
    }
  }
  const list = plan(db, d, d).active.filter((e) => !e.task.done);
  if (list.length) {
    due(
      prefs.morning,
      "morning",
      "برنامه امروز · " + num(list.length) + " کار باقی مانده",
    );
    due(
      prefs.night,
      "night",
      "مرور شب · " + num(list.length) + " کار باقی مانده",
    );
    for (const { task: t } of list)
      due(t.alarm, t.id + "@" + t.alarm, "یادآوری · " + t.title);
  }
  if (prefs.weekly && date(d).getUTCDay() === 5)
    due("20:00", "week", "وقت مرور گزارش هفتگی است.");
  if (!queue.length) return;
  alert(queue.join(" / "));
  try {
    localStorage.setItem(key + "-sent-" + owner, JSON.stringify(seen));
    if (prefs.desktop && Notification.permission === "granted")
      new Notification("برای دیدن یادآورها روال را باز کن.");
  } catch {}
}
export default function Page() {
  const [day, setDay] = useState(""),
    [today, setToday] = useState("");
  const [page, setPage] = useState("today"),
    [filter, setFilter] = useState(0),
    [box, setBox] = useState(null),
    [notice, setNotice] = useState("");
  const cloud = usePlanner(setBox, setNotice, box);
  const { data, setData } = cloud;
  const [project, setProject] = useState(""),
    [drag, setDrag] = useState(null);
  useEffect(() => {
    if (box?.mode === "welcome" && data && (data.onboarded || hasWork(data)))
      setBox(null);
    if (!data || box || data.focus || !today) return;
    if (!data.onboarded && !hasWork(data) && !data.name && !cloud.user) {
      setBox({ mode: "welcome" });
      return;
    }
    function keys(e) {
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.code === "KeyK" || e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        setBox({ mode: "search" });
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [today, data, box, cloud.user]);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    try {
      setDark(localStorage.getItem("ravaal-theme") === "dark");
    } catch {}
  }, []);
  function toggle() {
    setDark(!dark);
    try {
      localStorage.setItem("ravaal-theme", dark ? "light" : "dark");
    } catch {}
  }
  const before = useRef(null);
  useEffect(() => {
    const d = now();
    setToday(d);
    setDay(d);
  }, []);
  useEffect(() => {
    if (!data) return;
    function check() {
      const d = now();
      if (d !== today && !box) {
        const next = structuredClone(data);
        sync(next, d);
        setData(next);
        setToday(d);
        if (day === today) setDay(d);
      } else if (d === today)
        reminders(data, d, setNotice, cloud.user?.id || "guest");
    }
    check();
    const timer = setInterval(check, 15000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [data, day, today, box]);
  function positions() {
    return Array.from(
      document.querySelectorAll("[data-task],.future-card"),
      (el) => [el, el.dataset.motion, el.getBoundingClientRect()],
    );
  }
  useLayoutEffect(() => {
    if (!before.current) return;
    for (const [el, id, b] of positions()) {
      const a = before.current.get(id);
      if (a && b.width && b.height)
        el.animate(
          [
            {
              transform:
                "translate(" + (a.x - b.x) + "px," + (a.y - b.y) + "px)",
            },
            { transform: "none" },
          ],
          { duration: 345, easing: "ease-out" },
        );
    }
    before.current = null;
  }, [data]);
  if (!data || !today)
    return (
      <main className="boot" aria-busy={!data}>
        {cloud.status === "unavailable" ? (
          <button onClick={() => location.reload()}>
            برنامه دریافت نشد. تلاش دوباره
          </button>
        ) : (
          "در حال آماده‌سازی روال…"
        )}
      </main>
    );
  // A single render's event handlers share this draft. Committed state stays immutable.
  const db = structuredClone(data);
  const restore = cloud.actions.commit;
  function update(motion = false) {
    if (motion && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      before.current = new Map(positions().map(([, id, rect]) => [id, rect]));
    sync(db, today);
    restore(db);
  }
  function go(p) {
    setPage(p);
    setFilter(0);
    setDay(today);
    window.scrollTo(0, 0);
  }
  function open(mode, entry) {
    setBox({
      mode,
      id: entry?.task?.id,
      indexed: page === "projects",
      projectId: entry?.projectId,
    });
  }
  const isNew = !db.onboarded && !hasWork(db);
  if (
    !db.focus &&
    isNew &&
    (box?.mode === "welcome" || (!box && !cloud.user && !db.name))
  ) {
    return (
      <Intro
        owner={cloud.user?.id || "guest"}
        name={db.name || cloud.user?.name || ""}
        login={cloud.user ? null : () => open("account")}
        finish={(draft) => {
          applyIntro(db, today, draft);
          update();
          setBox(null);
          go("today");
          if (draft)
            setNotice(
              "به روال خودت خوش اومدی" + (db.name ? "، " + db.name : "") + "!",
            );
        }}
      />
    );
  }
  const inbox = Priority.plan(db, today, today, true);
  const count = inbox.filter((e) => !e.task.done).length;
  function inspect(e) {
    setBox({ mode: "edit", id: e.task.id, indexed: true });
  }
  function drop(id, target) {
    const e = catalog(db, today).find((x) => x.task.id === id);
    if (!e || e.task.done || !target) return;
    if (target.rank) {
      (e.routine || e.task).basePriority = +target.rank;
    } else if (!target.day || !relocate(db, e, target.day, today)) return;
    update(true);
  }
  const ctx = {
    project: db.projects?.some((p) => p.id === project) ? project : "",
    setProject,
    inspect,
    drag,
    setDrag,
    drop,
    cloud,
    db,
    day,
    today,
    setDay,
    go,
    open,
    update,
    page,
    filter,
    setFilter,
  };
  const entry =
    box?.id &&
    (box.indexed
      ? catalog(db, today)
      : page === "inbox"
        ? inbox
        : plan(db, day, today).active
    ).find((e) => e.task.id === box.id);
  function quick(ev) {
    ev.preventDefault();
    const values = new FormData(ev.target),
      title = values.get("title").trim();
    if (!title) return;
    const item = task({ title, cat: "inbox" });
    if (values.has("daily")) {
      db.routines.push({ ...item, start: today, checks: {} });
      if (db.days[today].energy < 50) keep(db.days[today], item.id);
    } else db.items.unshift(item);
    ev.target.reset();
    setFilter(0);
    update();
  }
  return (
    <>
      <div className="shell" data-theme={dark ? "dark" : "light"}>
        <Header ctx={ctx} count={count} dark={dark} toggle={toggle} />
        {cloud.user &&
          ["offline", "conflict", "invalid", "expired"].includes(
            cloud.status,
          ) && (
            <div className="sync-warning" role="status">
              <button onClick={() => open("account")}>
                {cloud.status === "conflict"
                  ? "نسخهٔ جدیدتری از برنامه وجود دارد."
                  : "همگام‌سازی انجام نشد."}{" "}
                بررسی حساب
              </button>
            </div>
          )}
        <main key={page}>
          <div className={"wrap " + page + "-view"}>
            {page === "today" ? (
              <Today ctx={ctx} />
            ) : page === "projects" ? (
              <Projects ctx={ctx} />
            ) : page === "calendar" ? (
              <Calendar ctx={ctx} />
            ) : page === "report" ? (
              <Report ctx={ctx} />
            ) : (
              <>
                <div className="section-title">
                  <span className="eyebrow">{num(count)} یادداشت باز</span>
                  <h1>صندوق ورودی</h1>
                </div>
                <form className="quick line" onSubmit={quick}>
                  <input
                    aria-label="یادداشت سریع"
                    name="title"
                    placeholder="چی توی ذهنته؟"
                    maxLength={250}
                    required
                  />
                  <label>
                    <input type="checkbox" name="daily" />
                    هر روز
                  </label>
                  <button className="primary">
                    <Icon n="plus" s={17} />
                    ثبت
                  </button>
                </form>
                <Rows ctx={ctx} list={inbox} />
              </>
            )}
          </div>
        </main>

        {["account", "profile"].includes(box?.mode) && !db.focus && (
          <Account
            open={open}
            guestMode={box.mode === "profile"}
            cloud={cloud}
            close={() => setBox(null)}
          />
        )}
        {drag && <DropTray ctx={ctx} />}
        {["project", "search"].includes(box?.mode) && !db.focus && (
          <Panels
            key={box.mode}
            box={box}
            ctx={ctx}
            close={() => setBox(null)}
          />
        )}
        {box &&
          ![
            "welcome",
            "project",
            "search",
            "focus",
            "account",
            "profile",
          ].includes(box.mode) &&
          !db.focus && (
            <Modal
              ctx={ctx}
              box={{ ...box, entry }}
              close={() => setBox(null)}
              restore={restore}
            />
          )}
        {notice && (
          <div id="reminder" role="status">
            {notice}
            <Button n="x" label="بستن" click={() => setNotice("")} />
          </div>
        )}
      </div>
      {(db.focus || box?.mode === "focus") && (
        <Focus
          ctx={ctx}
          close={() => setBox(null)}
          create={() => open("edit")}
        />
      )}
    </>
  );
}
