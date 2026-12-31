"use client";
import { useEffect, useLayoutEffect, useState, useRef } from "react";
import { num, key } from "./planner";
import { Icon } from "./controls";
import { goals, suggest, freeMinutes, sum } from "./intro";
import "./intro.css";

const format = (n) => n.toLocaleString("fa-IR", { maximumFractionDigits: 1 });
const time = (m) =>
  [
    m >= 60 && num(Math.floor(m / 60)) + " ساعت",
    m % 60 > 0 && num(m % 60) + " دقیقه",
  ]
    .filter(Boolean)
    .join(" و ") || "۰ دقیقه";
const palette = [
  "#48465e",
  "#83819b",
  "#bdabb3",
  "#e7c7b1",
  "#ee6953",
  "#579987",
];
const jobs = [
  "شاغلم",
  "دانشجو هستم",
  "کار و تحصیل",
  "فریلنسرم",
  "دنبال کارم",
  "شرایط دیگه",
];
const issues = [
  "کارها رو عقب می‌ندازم",
  "برنامه‌هام ادامه پیدا نمی‌کنن",
  "نمی‌دونم از کجا شروع کنم",
  "زود حواسم پرت می‌شه",
  "برای علایقم وقت ندارم",
  "ذهنم خیلی شلوغه",
];
const causes = ["شبکه‌های اجتماعی", "ویدیو", "بازی", "سردرگمی", "سایر"];
const units = [
  ["کتاب ۱۰ ساعته", 600, "book-open"],
  ["جلسهٔ ۴۵ دقیقه‌ای ورزش", 45, "heart-pulse"],
  ["دورهٔ آموزشی ۱۰۰ ساعته", 6000, "book-marked"],
  ["ساعت برای علایقت", 60, "feather"],
];
function Counter({ value }) {
  const [v, set] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(value);
      return;
    }
    let id;
    const start = performance.now();
    function tick(t) {
      const p = Math.min(1, Math.max(0, (t - start) / 1250));
      set(value * (1 - (1 - p) ** 4));
      if (p < 1) id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <b className="rv-number">{format(v)}</b>;
}
function Dial() {
  return (
    <div className="rv-art" aria-hidden="true">
      <div className="rv-orbit" />
      <div className="rv-ball" />
      <div className="rv-clock">
        <div className="rv-face">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ transform: "rotate(" + i * 30 + "deg)" }} />
          ))}
          <span />
          <span />
          <span />
          <b />
        </div>
      </div>
      <div className="rv-slip">
        <Icon n="check" s="52%" />
      </div>
      <div className="rv-ticket">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
function Wheel({ age, change }) {
  const list = useRef(null);
  useLayoutEffect(() => {
    list.current.scrollTop = ((age ?? 25) - 1) * 48;
  }, []);
  return (
    <div
      className="rv-wheel"
      role="spinbutton"
      tabIndex={0}
      aria-label="سن"
      aria-valuemin={1}
      aria-valuemax={110}
      aria-valuenow={age ?? 25}
      ref={list}
      onKeyDown={(e) => {
        if (["ArrowUp", "ArrowDown"].includes(e.key)) {
          e.preventDefault();
          list.current.scrollTop += e.key === "ArrowUp" ? -48 : 48;
        }
      }}
      onScroll={(e) =>
        change(
          Math.max(
            1,
            Math.min(110, 1 + Math.round(e.currentTarget.scrollTop / 48)),
          ),
        )
      }
    >
      {Array.from({ length: 110 }, (_, i) => (
        <div
          key={i}
          onClick={() => {
            list.current.scrollTop = i * 48;
            change(i + 1);
          }}
        >
          {num(i + 1)}
        </div>
      ))}
    </div>
  );
}
function Choices({ values, selected, onPick, limit = Infinity, icons }) {
  return (
    <div className="rv-choices">
      {values.map((title, i) => {
        const active = selected.includes(i);
        return (
          <button
            key={title}
            aria-pressed={active}
            disabled={!active && selected.length >= limit}
            onClick={() => onPick(i)}
          >
            {icons && <Icon n={icons[i]} />}
            {title}
            <span>{active && <Icon n="check" s={14} />}</span>
          </button>
        );
      })}
    </div>
  );
}
function Range({ label, value, max, min = 0, step = 15, change }) {
  return (
    <label className="rv-range">
      <span>{label}</span>
      <b>{time(value)}</b>
      <input
        type="range"
        dir="ltr"
        aria-label={label}
        aria-valuetext={time(value)}
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ "--fill": ((value - min) / (max - min || 1)) * 100 + "%" }}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  );
}
function Hold({ finish }) {
  const timer = useRef(null);
  const [down, set] = useState(false);
  const stop = () => {
    clearTimeout(timer.current);
    set(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      <button
        data-down={down}
        className="rv-hold"
        aria-label="ثبت برنامه با نگه داشتن"
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          set(true);
          timer.current = setTimeout(() => {
            navigator.vibrate?.(35);
            finish();
          }, 2000);
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onClick={(e) => {
          if (!e.detail) finish();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Icon n="check" s={40} />
      </button>
      <p>برای ثبت، دو ثانیه نگه دار</p>
    </>
  );
}
function initial(name) {
  return {
    step: 0,
    name: name.slice(0, 18),
    age: null,
    job: null,
    issues: [],
    times: [480, 480, 90, 120],
    lost: 150,
    causes: [],
    picks: [],
    goal: 30,
    rows: [],
  };
}
function readDraft(storage, name) {
  const base = initial(name);
  try {
    const d = JSON.parse(localStorage.getItem(storage));
    if (
      d &&
      Date.now() - d.saved < 86400000 &&
      Number.isInteger(d.step) &&
      d.step >= 0 &&
      d.step <= 14
    )
      return { ...base, ...d };
  } catch {}
  return base;
}
export default function Intro({ owner, name, finish, login }) {
  const storage = key + "-intro-v1-" + owner;
  const [d, set] = useState(() => readDraft(storage, name));
  const [slide, show] = useState(0);
  const committed = useRef(false);
  const heading = useRef(null);
  const { step: s, times, lost, picks, goal, rows } = d;
  const free = freeMinutes(times),
    total = sum(rows.map((r) => r.min));
  const budget = [...times, lost, free - lost];
  const labels = [
    "خواب",
    d.job === 1
      ? "تحصیل"
      : d.job === 2
        ? "کار و تحصیل"
        : d.job === 4
          ? "جست‌وجوی کار"
          : "کار",
    "رفت‌وآمد",
    "کارهای ضروری",
    "زمان قابل تغییر",
    "بقیهٔ روز",
  ];
  const who = d.name.trim() ? d.name.trim() + "، " : "";
  const update = (patch) => set((prev) => ({ ...prev, ...patch }));
  const toggle = (field, i) =>
    update({
      [field]: d[field].includes(i)
        ? d[field].filter((x) => x !== i)
        : [...d[field], i],
      ...(field === "picks" ? { rows: [] } : {}),
    });
  useEffect(() => {
    try {
      localStorage.setItem(
        storage,
        JSON.stringify({ ...d, saved: Date.now() }),
      );
    } catch {}
  }, [d, storage]);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest(".rv-scroll")?.scrollTo(0, 0);
  }, [s]);
  function done(skip = false) {
    if (committed.current) return;
    committed.current = true;
    try {
      localStorage.removeItem(storage);
    } catch {}
    finish(skip ? null : d);
  }
  function next() {
    if (s === 14) return done();
    const patch = { step: s + 1 };
    if (s === 5) {
      patch.lost = Math.min(free, lost);
      if (goal > free) {
        patch.goal = free;
        patch.rows = [];
      }
    }
    if (s === 12 && !rows.length) patch.rows = suggest(d);
    update(patch);
  }
  const disabled =
    (s === 3 && d.job === null) ||
    (s === 11 && !picks.length) ||
    (s === 13 &&
      (!rows.length ||
        total > free ||
        rows.some(
          (r) => !r.title.trim() || !Number.isInteger(+r.min) || +r.min < 1,
        )));
  const titles = [
    <>
      برای چیزهایی که
      <br />
      برات <em>مهمن،</em> وقت بساز.
    </>,
    "چی صدات کنیم؟",
    who + "چند سالته؟",
    "این روزها به چی مشغولی؟",
    "چی بیشتر اذیتت می‌کنه؟",
    "۲۴ ساعتت چطور می‌گذره؟",
    "چقدرش رو دوست داری تغییر بدی؟",
    d.age
      ? "از " + num(d.age) + " تا " + num(d.age + 10) + " سالگی"
      : "ده سال آیندهٔ تو",
    who + "اگه همین‌طور ادامه بدی…",
    "با این زمان چی کار می‌شه کرد؟",
    <>
      از فردا لازم نیست
      <br />
      آدم دیگه‌ای باشی.
    </>,
    "برای چی وقت می‌خوای؟",
    "اگه هر روز کمی وقت بذاری…",
    who + "اولین روالت آماده‌ست.",
    "از امروز شروع می‌کنم.",
  ];
  const [unit, cost, icon] = units[slide];
  const edit = (id, patch) =>
    update({ rows: rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const sub =
    d.issues.includes(3) || d.causes.includes(0)
      ? "برای شروع، گوشی رو کنار بذار و فقط یک کار رو انتخاب کن."
      : d.issues.includes(5)
        ? "لازم نیست همه‌چیز رو توی ذهنت نگه داری. از یک کار شروع کن."
        : "با چند دقیقه برای خودت شروع کن.";
  const equivalent =
    picks[0] === 2 ? 0 : picks[0] === 3 ? 1 : picks[0] === 1 ? 2 : 3;
  return (
    <div className="rv" data-night={s >= 7 && s <= 9} data-step={s}>
      <div className="rv-glow" />
      {s === 14 && <div className="rv-wave" />}
      <div className="rv-bar">
        <strong>
          <i />
          روال
        </strong>
        {s > 0 && (
          <div
            className="rv-track"
            role="progressbar"
            aria-label="پیشرفت"
            aria-valuemin={1}
            aria-valuemax={15}
            aria-valuenow={s + 1}
          >
            <i style={{ width: ((s + 1) / 15) * 100 + "%" }} />
          </div>
        )}
        {s === 0 && login && (
          <button className="rv-login" onClick={login}>
            ورود به حساب
          </button>
        )}
        {s > 0 && (
          <button
            aria-label="شروع از اول"
            title="شروع از اول"
            onClick={() => {
              set(initial(name));
              show(0);
            }}
          >
            <Icon n="history" s={18} />
          </button>
        )}
        <button onClick={() => done(true)}>رد کردن</button>
      </div>
      <div className="rv-scroll">
        <div className="rv-scene" key={s}>
          {s === 0 && <Dial />}
          <div className="rv-copy">
            {s > 0 && (
              <small>
                {num(s + 1)} از ۱۵　 / 　
                {s < 5 ? "آشنایی" : s < 10 ? "زمان تو" : "روال تو"}
              </small>
            )}
            <h1 ref={heading} tabIndex={-1}>
              {titles[s]}
            </h1>
            {s === 0 && (
              <>
                <p>ببین روزت کجا می‌گذره و اولین برنامه‌ات رو بساز.</p>
                <button className="rv-primary" onClick={next}>
                  شروع کنیم <Icon n="chevron-left" />
                </button>
              </>
            )}
            {s === 1 && (
              <>
                <input
                  className="rv-name"
                  aria-label="نام"
                  placeholder="اسمت رو بنویس"
                  value={d.name}
                  maxLength={18}
                  onChange={(e) => update({ name: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") next();
                  }}
                />
                <p>اختیاریه. بعداً هم می‌تونی عوضش کنی.</p>
              </>
            )}
            {s === 2 && (
              <>
                <p>برای نمایش ده سال آینده، سن رو بالا یا پایین بکش.</p>
                <Wheel age={d.age} change={(age) => update({ age })} />
                <button onClick={() => update({ age: null, step: 3 })}>
                  بدون وارد کردن سن ادامه می‌دم
                </button>
              </>
            )}
            {s === 3 && (
              <Choices
                values={jobs}
                selected={[d.job]}
                onPick={(job) =>
                  update({
                    job,
                    rows: [],
                    ...(job !== d.job
                      ? {
                          times: [
                            480,
                            [480, 360, 540, 420, 120, 360][job],
                            job >= 3 ? 30 : 90,
                            120,
                          ],
                        }
                      : {}),
                  })
                }
              />
            )}
            {s === 4 && (
              <>
                <p>هر چند مورد که خواستی انتخاب کن.</p>
                <Choices
                  values={issues}
                  selected={d.issues}
                  onPick={(i) => toggle("issues", i)}
                />
              </>
            )}
            {s === 5 && (
              <div className="rv-time">
                <div
                  className="rv-pie"
                  style={{
                    background:
                      "conic-gradient(" +
                      [...times, free]
                        .map(
                          (v, i) =>
                            [...palette.slice(0, 4), "#ec6b56"][i] +
                            " " +
                            sum(times.slice(0, i)) / 14.4 +
                            "% " +
                            (sum(times.slice(0, i)) + v) / 14.4 +
                            "%",
                        )
                        .join(",") +
                      ")",
                  }}
                >
                  <b>
                    {time(free)}
                    <small>باقی مونده</small>
                  </b>
                </div>
                <div>
                  {times.map((v, i) => (
                    <Range
                      key={i}
                      value={v}
                      label={labels[i]}
                      max={Math.min(1440, v + free - 15)}
                      change={(x) =>
                        update({
                          times: times.map((t, j) => (i === j ? x : t)),
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            )}
            {s === 6 && (
              <>
                <p>
                  از {time(free)} باقی‌مونده، فقط زمانی رو حساب کن که برخلاف
                  میلت می‌گذره.
                </p>
                <Range
                  label="در روز"
                  value={lost}
                  max={free}
                  change={(lost) => update({ lost })}
                />
                {lost > 0 && (
                  <Choices
                    values={causes}
                    selected={d.causes}
                    onPick={(i) => toggle("causes", i)}
                  />
                )}
              </>
            )}
            {s === 7 && (
              <>
                <p>
                  اگه هر روز همین‌طور بگذره، سهم هر بخش از حدود ۵۲۰ هفته اینه.
                </p>
                <div className="rv-weeks" aria-hidden="true">
                  {Array.from({ length: 520 }, (_, i) => (
                    <i
                      key={i}
                      style={{
                        background:
                          palette[
                            budget.findIndex(
                              (_, j) =>
                                (sum(budget.slice(0, j + 1)) * 520) / 1440 >
                                i + 0.5,
                            )
                          ],
                        animationDelay: i * 3 + "ms",
                      }}
                    />
                  ))}
                </div>
                <div className="rv-legend">
                  {labels.map((l, i) => (
                    <span key={l}>
                      <i style={{ background: palette[i] }} />
                      {l} · {format(budget[i] / 14.4)}٪
                    </span>
                  ))}
                </div>
              </>
            )}
            {s === 8 && (
              <>
                <Counter value={(lost * 365) / 60} />
                <h2>ساعت در سال</h2>
                <p>
                  {lost
                    ? "معادل " +
                      format((lost * 365) / 1440) +
                      " شبانه‌روز که دوست داری جور دیگه‌ای بگذره."
                    : "از نحوهٔ گذروندن وقتت راضی هستی. برای علاقه‌هات هم جا باز کنیم."}
                </p>
              </>
            )}
            {s === 9 && (
              <>
                <p>
                  {lost
                    ? "اگه همهٔ این زمان رو در یک سال به یکی از این‌ها اختصاص بدی…"
                    : "مثلاً با روزی ۱۵ دقیقه در یک سال…"}
                </p>
                <div className="rv-example" key={slide}>
                  <div className="rv-tile">
                    <Icon n={icon} s={58} />
                  </div>
                  <b>{format(Math.floor(((lost || 15) * 365) / cost))}</b>
                  {unit}
                </div>
                <div className="rv-tabs">
                  {units.map(([label, , n], i) => (
                    <button
                      key={n}
                      aria-label={label}
                      aria-pressed={slide === i}
                      onClick={() => show(i)}
                    >
                      <Icon n={n} />
                    </button>
                  ))}
                </div>
              </>
            )}
            {s === 10 && <p>{sub}</p>}
            {s === 11 && (
              <>
                <p>تا سه مورد به ترتیب اولویت انتخاب کن.</p>
                <Choices
                  values={goals.map((g) => g[0])}
                  icons={goals.map((g) => g[1])}
                  selected={picks}
                  limit={3}
                  onPick={(i) => toggle("picks", i)}
                />
              </>
            )}
            {s === 12 && (
              <>
                <b className="rv-number">{format((goal * 365) / 60)}</b>
                <h2>ساعت در سال</h2>
                <p>
                  در ۳۰ روز، {time(goal * 30)} برای خودت.{" "}
                  {equivalent !== 3 &&
                    "اگه همهٔ زمان سال رو به اولویت اولت بدی، معادل " +
                      num(Math.floor((goal * 365) / units[equivalent][1])) +
                      " " +
                      units[equivalent][0] +
                      " می‌شه."}
                </p>
                <Range
                  label="هدف روزانه"
                  value={goal}
                  min={5}
                  max={Math.min(180, free)}
                  step={5}
                  change={(goal) => update({ goal, rows: [] })}
                />
              </>
            )}
            {s === 13 && (
              <>
                <p>
                  اسم و مدت هر کار قابل تغییره. مجموع زمان، هدف تمرکز روزانه‌ات
                  می‌شه.
                </p>
                {rows.map((r, i) => (
                  <div className="rv-edit" key={r.id}>
                    <input
                      aria-label={"کار " + num(i + 1)}
                      value={r.title}
                      maxLength={250}
                      onChange={(e) => edit(r.id, { title: e.target.value })}
                    />
                    <input
                      type="number"
                      aria-label={"دقیقه برای کار " + num(i + 1)}
                      value={r.min}
                      min={1}
                      max={free}
                      onChange={(e) => edit(r.id, { min: e.target.value })}
                    />{" "}
                    دقیقه
                    <label>
                      <input
                        type="checkbox"
                        checked={r.daily}
                        onChange={(e) =>
                          edit(r.id, { daily: e.target.checked })
                        }
                      />{" "}
                      هر روز
                    </label>
                    <button
                      disabled={rows.length === 1}
                      aria-label={"حذف " + r.title}
                      onClick={() =>
                        update({ rows: rows.filter((x) => x !== r) })
                      }
                    >
                      <Icon n="x" s={16} />
                    </button>
                  </div>
                ))}
                <p role="status">
                  {disabled
                    ? "عنوان و زمان هر کار رو بررسی کن. حداکثر زمان آزاد " +
                      time(free) +
                      " است."
                    : "هدف روزانهٔ تو، " + time(total)}
                </p>
              </>
            )}
            {s === 14 && (
              <>
                <p>روزی {time(total)} برای چیزهایی که برام مهمن.</p>
                <Hold finish={() => done()} />
              </>
            )}
          </div>
        </div>
      </div>
      {s > 0 && (
        <div className="rv-actions">
          <button onClick={() => update({ step: s - 1 })}>
            <Icon n="chevron-right" s={17} />
            قبلی
          </button>
          <button className="rv-primary" disabled={disabled} onClick={next}>
            {s === 14
              ? "ثبت با یک کلیک"
              : s === 12
                ? "برنامه‌ام رو بساز"
                : s === 13
                  ? "تأیید برنامه"
                  : "ادامه"}
            <Icon n="chevron-left" s={18} />
          </button>
        </div>
      )}
    </div>
  );
}
