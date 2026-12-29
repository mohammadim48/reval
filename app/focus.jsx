import { useEffect, useRef, useState } from "react";
import { Icon } from "./views";
import { num, plan } from "./planner";
import { finishTask, startTimer, pauseTimer, remaining } from "./session";
import Orbit from "./orbit";

function Setup({ ctx: { db, today }, save, close, create }) {
  const tasks = plan(db, today, today)
    .active.filter((e) => !e.task.done)
    .map((e) => e.task);
  const [ids, setIds] = useState([]);
  const [minutes, setMinutes] = useState({});
  const queue = ids
    .map((id) => tasks.find((t) => t.id === id))
    .filter(Boolean)
    .map((t) => ({
      id: t.id,
      title: t.title,
      min: Number(minutes[t.id] ?? (t.min || 25)),
    }));
  function select(id) {
    setIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }
  return (
    <form
      className="focus-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (queue.length)
          save(startTimer({ day: today, index: 0, queue }, queue[0].min));
      }}
    >
      <div className="focus-heading">
        <span className="focus-dot" />
        حالت تمرکز
        <button type="button" aria-label="بستن" onClick={close}>
          <Icon n="x" />
        </button>
      </div>
      <h2 id="focus-label">
        {tasks.length ? "روی چی تمرکز می‌کنی؟" : "کاری برای تمرکز نداری"}
      </h2>
      {!!tasks.length ? (
        <>
          <p>کارهای امروز رو به ترتیب انتخاب کن و زمان هر کدوم رو تنظیم کن.</p>
          <div className="focus-list">
            {tasks.map((t) => {
              const order = ids.indexOf(t.id);
              return (
                <div
                  key={t.id}
                  className="focus-option"
                  data-selected={order >= 0}
                >
                  <button
                    type="button"
                    aria-pressed={order >= 0}
                    onClick={() => select(t.id)}
                  >
                    <span>{order >= 0 && num(order + 1)}</span>
                    {t.title}
                  </button>
                  {order >= 0 ? (
                    <label>
                      <input
                        aria-label={"دقیقه برای " + t.title}
                        type="number"
                        min="1"
                        max="1440"
                        required
                        value={minutes[t.id] ?? (t.min || 25)}
                        onChange={(e) =>
                          setMinutes({ ...minutes, [t.id]: e.target.value })
                        }
                      />{" "}
                      دقیقه
                    </label>
                  ) : (
                    <small>{num(t.min || 25)} دقیقه</small>
                  )}
                </div>
              );
            })}
          </div>
          <button className="focus-cta" disabled={!queue.length}>
            <span className="play" />
            شروع تمرکز
            {queue.length > 0 &&
              " · " +
                num(queue.reduce((total, t) => total + t.min, 0)) +
                " دقیقه"}
          </button>
        </>
      ) : (
        <>
          <p>برای شروع، یک کار به برنامهٔ امروز اضافه کن.</p>
          <button className="focus-cta" type="button" onClick={create}>
            افزودن کار
          </button>
        </>
      )}
    </form>
  );
}

function Clock({ ms }) {
  const total = Math.ceil(ms / 1000);
  const digits = [
    Math.floor(total / 3600),
    Math.floor(total / 60) % 60,
    total % 60,
  ]
    .slice(total >= 3600 ? 0 : 1)
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <div
      dir="ltr"
      role="timer"
      className={"focus-clock " + (digits.length > 5 ? "long" : "")}
      aria-label={digits}
    >
      {digits.split("").map((d, i) => (
        <span aria-hidden key={i + d}>
          {d === ":" ? ":" : num(d)}
        </span>
      ))}
    </div>
  );
}

export default function Focus({ ctx, close, create }) {
  const { db, update } = ctx,
    s = db.focus;
  const dialog = useRef(null);
  const [now, setNow] = useState(Date.now);
  const [step, setStep] = useState("");
  const [extra, setExtra] = useState("10");
  const ms = s ? remaining(s, now) : 0;
  const done = ms === 0,
    paused = s?.paused != null,
    current = s?.queue[s.index];
  const screen = step || (done ? "question" : "timer");
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (!s || paused || done || step === "success") return;
    const tick = () => setNow(Date.now());
    const interval = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [s?.end, paused, done, step]);
  useEffect(() => {
    if (!s) return;
    const old = document.title;
    const seconds = Math.ceil(ms / 1000);
    document.title =
      step === "success"
        ? "آفرین! | روال"
        : done
          ? "زمان تموم شد | روال"
          : num(Math.floor(seconds / 60)) +
            ":" +
            num(String(seconds % 60).padStart(2, "0")) +
            " | تمرکز";
    return () => {
      document.title = old;
    };
  }, [!!s, Math.ceil(ms / 1000), step]);
  useEffect(() => {
    if (s) dialog.current.querySelector("h2")?.focus({ preventScroll: true });
  }, [screen, !!s]);
  function save(next) {
    if (next) db.focus = next;
    else delete db.focus;
    setNow(Date.now());
    setStep("");
    close();
    update();
  }
  function exit() {
    if (!s) close();
    else if (step === "success") save(null);
    else setStep(step === "exit" ? "" : "exit");
  }
  function confirmDone() {
    if (!finishTask(db)) {
      setStep("missing");
      return;
    }
    if (s.index + 1 < s.queue.length) {
      const index = s.index + 1;
      save(startTimer({ ...s, index, elapsed: 0 }, s.queue[index].min));
    } else {
      delete db.focus;
      // Keep the celebration local. Reloading must never prompt for this task again.
      ctx.open("focus");
      setStep("success");
      update(true);
    }
  }
  const success = step === "success";
  const full = !!s || success;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="focus-label"
      className={"focus-dialog " + (full ? "immersive" : "")}
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
    >
      {!full ? (
        <Setup ctx={ctx} save={save} close={close} create={create} />
      ) : (
        <div className="focus-room">
          <div className="focus-top">
            <span>
              <i className="focus-dot" />
              حالت تمرکز
            </span>
            {s && (
              <small>
                کار {num(s.index + 1)} از {num(s.queue.length)}
              </small>
            )}
            <button aria-label="خروج از تمرکز" onClick={exit}>
              <Icon n="x" />
            </button>
          </div>
          {screen === "timer" ? (
            <div className="focus-stage">
              <h2 id="focus-label" tabIndex={-1}>
                {current.title}
              </h2>
              <div className="focus-orbit">
                <Orbit frozen={paused} progress={1 - ms / s.duration} />
                <div className="focus-face">
                  <Clock ms={ms} />
                  <span>{paused ? "مکث کردی" : "زمان باقی‌مانده"}</span>
                </div>
              </div>
              <div className="focus-controls">
                <button onClick={() => save(pauseTimer(s))}>
                  {paused ? <span className="play" /> : <i className="pause" />}
                  {paused ? "ادامه" : "مکث"}
                </button>
                <button onClick={() => setStep("question")}>
                  <Icon n="check" />
                  پایان کار
                </button>
              </div>
            </div>
          ) : (
            <div className="focus-prompt" key={screen}>
              <div className="focus-emblem">
                <Icon
                  n={success ? "check" : screen === "exit" ? "x" : "clock-3"}
                  s={38}
                />
              </div>
              {screen === "question" && (
                <>
                  <small>{done ? "زمان تموم شد" : "پایان زودتر از موعد"}</small>
                  <h2 id="focus-label" tabIndex={-1}>
                    این کار رو تموم کردی؟
                  </h2>
                  <p>{current.title}</p>
                  <button className="focus-cta" onClick={confirmDone}>
                    <Icon n="check" />
                    بله، انجام شد
                    {s.index + 1 < s.queue.length ? " · شروع کار بعدی" : ""}
                  </button>
                  <button onClick={() => setStep("extend")}>
                    نه، زمان بیشتری می‌خوام
                  </button>
                  {!done && (
                    <button onClick={() => setStep("")}>برگشت به تایمر</button>
                  )}
                </>
              )}
              {screen === "extend" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const duration = Number(extra) * 60000;
                    const left = remaining(s);
                    save({
                      ...s,
                      paused: null,
                      end: Date.now() + left + duration,
                      elapsed: (s.elapsed || 0) + (left ? 0 : s.duration),
                      duration: left ? s.duration + duration : duration,
                    });
                  }}
                >
                  <h2 id="focus-label" tabIndex={-1}>
                    چند دقیقه بیشتر؟
                  </h2>
                  <p>{current.title}</p>
                  <div className="focus-presets">
                    {[5, 10, 15, 25].map((n) => (
                      <button
                        type="button"
                        key={n}
                        aria-pressed={+extra === n}
                        onClick={() => setExtra(String(n))}
                      >
                        {num(n)}+
                      </button>
                    ))}
                  </div>
                  <label>
                    زمان اضافه (دقیقه)
                    <input
                      autoFocus
                      type="number"
                      min="1"
                      max="1440"
                      required
                      value={extra}
                      onChange={(e) => setExtra(e.target.value)}
                    />
                  </label>
                  <button className="focus-cta">ادامه تمرکز</button>
                  <button type="button" onClick={() => setStep("question")}>
                    بازگشت
                  </button>
                </form>
              )}
              {screen === "exit" && (
                <>
                  <h2 id="focus-label" tabIndex={-1}>
                    از تمرکز خارج می‌شی؟
                  </h2>
                  <p>تایمر متوقف می‌شه و کارهای باقی‌مونده تیک نمی‌خورن.</p>
                  <button className="focus-cta" onClick={() => setStep("")}>
                    برگشت به تمرکز
                  </button>
                  <button onClick={() => save(null)}>خروج بدون ثبت</button>
                </>
              )}
              {success && (
                <>
                  <h2 id="focus-label" tabIndex={-1}>
                    همهٔ کارهای این نوبت انجام شد!
                  </h2>
                  <button className="focus-cta" onClick={() => save(null)}>
                    برگشت به امروز
                  </button>
                </>
              )}
              {screen === "missing" && (
                <>
                  <h2 id="focus-label" tabIndex={-1}>
                    این کار دیگه در برنامه نیست.
                  </h2>
                  <button className="focus-cta" onClick={() => save(null)}>
                    برگشت به امروز
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
