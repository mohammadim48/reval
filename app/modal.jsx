import DatePicker from "./date-picker";
import { relocate, ranks, marks } from "./organize";
import { useEffect, useRef, useState } from "react";
import { Button, filters } from "./views";
import {
  names,
  task,
  record,
  keep,
  remove,
  add,
  fa,
  sync,
  plan,
} from "./planner";
function validBackup(data, today) {
  const valid = (d) =>
    typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && add(d, 0) === d;
  if (
    (data.projects !== undefined &&
      (!Array.isArray(data.projects) ||
        data.projects.some(
          (p) =>
            !marks.includes(p.icon) ||
            typeof p.title !== "string" ||
            typeof p.id !== "string" ||
            !/^#[a-f0-9]{6}$/i.test(p.color),
        ))) ||
    data.version !== 1 ||
    typeof data.name !== "string" ||
    !data.days ||
    Array.isArray(data.days) ||
    !data.reminders ||
    !Array.isArray(data.items) ||
    !Array.isArray(data.routines)
  )
    return false;
  for (const [d, r] of Object.entries(data.days)) {
    if (
      !valid(d) ||
      !Array.isArray(r.t) ||
      r.moves?.some((m) => !valid(m.to) || !valid(m.source))
    )
      return false;
  }
  for (const t of [
    ...data.items,
    ...data.routines,
    ...Object.values(data.days).flatMap((r) => r.t),
  ]) {
    if (
      !["general", "focus", "life", "rest", "inbox"].includes(t.cat) ||
      typeof t.title !== "string" ||
      typeof t.note !== "string" ||
      !Number.isInteger(t.min) ||
      typeof t.id !== "string" ||
      (t.date && !valid(t.date)) ||
      (t.alarm && typeof t.alarm !== "string")
    )
      return false;
  }
  if (data.routines.some((r) => !valid(r.start) || !r.checks)) return false;
  sync(data, today);
  plan(data, today, today);
  return true;
}
export default function Modal({ ctx, box, close, restore }) {
  const { db, today, day, page, update, filter, setFilter } = ctx;
  const { mode, entry: e } = box,
    t = e?.task,
    routine = e?.routine;
  const inbox = t ? t.cat === "inbox" : page === "inbox";
  const planned = e?.scheduled || day;
  const ref = useRef(),
    file = useRef();
  const [desktop, setDesktop] = useState(!!db.reminders.desktop);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function save(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));

    if (mode === "alerts")
      db.reminders = { ...data, weekly: !!data.weekly, desktop };
    if (mode === "edit") {
      const { title, note, min, alarm, cat, repeat } = data;
      if (!title.trim()) return;
      const fields = {
        title: title.trim(),
        projectId: data.projectId || undefined,
        basePriority: +data.priority,
        note,
        min: +min,
        alarm,
        cat: cat || "inbox",
      };
      if (routine && repeat === "daily") Object.assign(routine, fields);
      else if (!routine && repeat === "once" && t) {
        Object.assign(t, fields);
        if (data.date !== undefined && data.date !== (e.scheduled || ""))
          relocate(db, e, data.date, today);
      } else {
        const start = routine ? planned : data.date || planned;
        if (e) remove(db, e, planned);
        const item = task({ ...fields, done: !!t?.done, bankId: t?.bankId });
        if (repeat === "daily")
          db.routines.push({
            ...item,
            start,
            checks: item.done ? { [start]: true } : {},
          });
        else if (inbox)
          db.items.unshift({ ...item, date: routine ? planned : data.date });
        else record(db, start).t.push(item);
        if (start === today && db.days[today].energy < 50)
          keep(record(db, today), item.id);
      }
      setFilter(0);
    }
    close();
    update();
  }
  function discard() {
    if (
      !confirm(
        routine
          ? "این کار از روز انتخاب‌شده و تمام روزهای بعد حذف شود؟"
          : "این کار حذف شود؟",
      )
    )
      return;
    if (t.energySlot) (record(db, day).energyHidden ??= []).push(t.bankId);
    remove(db, e, planned);
    close();
    update();
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(db)], { type: "application/json" }),
    );
    a.download = "Ravaal-" + today + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function upload(ev) {
    const f = ev.target.files[0];
    if (!f) return;
    ev.target.value = "";
    try {
      const data = JSON.parse(await f.text());
      if (!validBackup(data, today)) throw Error();
      if (confirm("اطلاعات فعلی با نسخه پشتیبان جایگزین شود؟")) {
        restore(data);
        close();
      }
    } catch {
      setMessage("فایل پشتیبان معتبر نیست.");
    }
  }
  async function notify(test) {
    try {
      if (
        !("Notification" in window) ||
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error();
      if (test) new Notification("اعلان آزمایشی روال");
      setDesktop(true);
      setMessage("اعلان دسکتاپ فعال است.");
    } catch {
      setMessage("دسترسی به اعلان‌ها در این مرورگر امکان‌پذیر نیست.");
    }
  }
  return (
    <dialog ref={ref} onCancel={close}>
      <form onSubmit={save}>
        <div className="line">
          <h2>
            {mode === "edit"
              ? t
                ? "جزئیات کار"
                : inbox
                  ? "ثبت در صندوق"
                  : "افزودن کار"
              : names[mode]}
          </h2>
          <span className="push" />
          <Button label="بستن" n="x" click={close} />
        </div>
        {mode === "filter" &&
          filters.map((s, i) => (
            <button
              type="button"
              key={s}
              className={filter === i ? "primary" : "quiet"}
              onClick={() => {
                setFilter(i);
                close();
              }}
            >
              {s}
            </button>
          ))}
        {mode === "edit" && (
          <>
            <label>
              عنوان
              <input
                autoFocus
                name="title"
                required
                pattern=".*\S.*"
                maxLength={250}
                defaultValue={t?.title}
              />
            </label>
            <label>
              توضیحات
              <textarea name="note" defaultValue={t?.note} />
            </label>
            <div className="line">
              {!inbox && (
                <label>
                  دسته
                  <select name="cat" defaultValue={t?.cat || "general"}>
                    {["general", "focus", "life", "rest"].map((c) => (
                      <option key={c} value={c}>
                        {names[c]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                مدت (دقیقه)
                <input
                  name="min"
                  type="number"
                  min="0"
                  max="1440"
                  defaultValue={t?.min || ""}
                />
              </label>
            </div>
            <div className="line">
              <label>
                پروژه
                <select
                  name="projectId"
                  defaultValue={
                    t
                      ? t.projectId || ""
                      : page === "projects"
                        ? ctx.project
                        : ""
                  }
                >
                  <option value="">بدون پروژه</option>
                  {db.projects?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                اولویت
                <select name="priority" defaultValue={t?.basePriority ?? 5}>
                  {ranks.map(([n, label]) => (
                    <option key={n} value={n}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <fieldset className="repeat">
              <legend>تکرار</legend>
              {["once", "daily"].map((value, i) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="repeat"
                    value={value}
                    defaultChecked={!!routine === !!i}
                  />
                  <span>{i ? "هر روز" : "فقط همین روز"}</span>
                </label>
              ))}
            </fieldset>
            {routine && (
              <small>
                ویرایش برای همهٔ روزهاست. با انتخاب «فقط همین روز» تکرار از فردای
                این تاریخ متوقف می‌شود.
              </small>
            )}
            <label>
              زمان یادآوری (تهران)
              <input name="alarm" type="time" defaultValue={t?.alarm} />
            </label>
            {!routine && !t?.done ? (
              <DatePicker
                today={today}
                initial={e?.scheduled || (inbox ? "" : day)}
                inbox={inbox}
              />
            ) : (
              <p className="muted">{fa(planned)}</p>
            )}
          </>
        )}
        {mode === "settings" && (
          <>
            <button
              className="outline"
              type="button"
              onClick={() => ctx.open("profile")}
            >
              پروفایل و هدف تمرکز
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => ctx.open("welcome")}
            >
              شخصی‌سازی روال
            </button>
            <p className="note">
              {ctx.cloud.user
                ? "برنامه به حساب تو متصله. برای نگهداری یک نسخهٔ جدا، پشتیبان بگیر."
                : "در حالت مهمان اطلاعات فقط در همین مرورگر ذخیره می‌شه."}
            </p>
            <button type="button" className="quiet" onClick={download}>
              دریافت پشتیبان
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => file.current.click()}
            >
              بازیابی
            </button>
            <input
              ref={file}
              hidden
              type="file"
              accept=".json"
              onChange={upload}
            />
          </>
        )}
        {mode === "alerts" && (
          <>
            <p className="note">
              ساعت‌ها به وقت تهران هستند. برای حذف هر یادآور، ساعتش را پاک کن.
            </p>
            <div className="line">
              {["morning", "night"].map((k, i) => (
                <label key={k}>
                  {i ? "کارهای باقی‌مانده" : "برنامه صبح"}
                  <input type="time" name={k} defaultValue={db.reminders[k]} />
                </label>
              ))}
            </div>
            <label>
              <input
                name="weekly"
                type="checkbox"
                defaultChecked={db.reminders.weekly}
              />{" "}
              جمعه‌ها ساعت ۲۰، مرور هفته
            </label>
            <div className="line">
              <button
                type="button"
                className="outline"
                onClick={() => (desktop ? setDesktop(false) : notify(false))}
              >
                {desktop ? "غیرفعال‌سازی" : "فعال‌سازی"} اعلان دسکتاپ
              </button>
              <button
                type="button"
                className="quiet"
                onClick={() => notify(true)}
              >
                آزمایش اعلان
              </button>
            </div>
            <p className="note">
              برای دریافت اعلان، تب روال را باز نگه دار. عنوان کار روی دسکتاپ
              نمایش داده نمی‌شود.
            </p>
          </>
        )}
        {message && <p role="status">{message}</p>}
        {mode !== "filter" && (
          <div className="line actions">
            {t && <Button label="حذف کار" n="trash-2" click={discard} />}
            <span className="push" />
            <button type="button" className="outline" onClick={close}>
              انصراف
            </button>
            <button className="primary">ذخیره</button>
          </div>
        )}
      </form>
    </dialog>
  );
}
