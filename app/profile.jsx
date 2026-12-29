import { useEffect, useRef, useState } from "react";
import { Icon, Button } from "./controls";
import { fa, now, num } from "./planner";
import { api } from "./cloud";
import { Avatar } from "./avatar";
import { styles, profileOf, validPhoto, activity } from "./profile-data";
import "./profile.css";

const tabs = ["فعالیت من", "ویرایش پروفایل", "حساب و امنیت"];
const minutes = (s) =>
  s > 0 && s < 60 ? "کمتر از یک دقیقه" : num(Math.floor(s / 60)) + " دقیقه";
const short = (d) => fa(d, { day: "numeric", month: "long" });
function Activity({ data, goal, edit }) {
  const today = now(),
    stats = activity(data, today);
  const [selected, select] = useState(null),
    [limit, more] = useState(4);
  const percent = Math.min(
    100,
    Math.floor((stats.todaySeconds / (60 * goal)) * 100),
  );
  const peak = Math.max(60 * goal, ...stats.days.map((d) => d.seconds));
  const history = selected
    ? stats.history.filter((s) => s.day === selected)
    : stats.history;
  return (
    <div className="profile-activity">
      <div className="activity-grid">
        <section className="daily-goal">
          <div className="metric-title">
            هدف تمرکز امروز
            <Button label="تغییر هدف" n="pencil" click={edit} />
          </div>
          <div className="dial" style={{ "--progress": percent + "%" }}>
            <strong>{num(percent)}٪</strong>
          </div>
          <b>
            {minutes(stats.todaySeconds)} از {num(goal)} دقیقه
          </b>
        </section>
        <section className="focus-week">
          <div className="metric-title">
            ۷ روز اخیر<small>{num(stats.done)} کار انجام‌شده</small>
          </div>
          <strong>{minutes(stats.total)} تمرکز</strong>
          <div className="focus-days">
            {stats.days.map(({ day, seconds }) => (
              <button
                type="button"
                key={day}
                aria-pressed={selected === day}
                title={short(day) + " · " + minutes(seconds)}
                aria-label={short(day) + "، " + minutes(seconds)}
                onClick={() => {
                  select(day === selected ? null : day);
                  more(4);
                }}
              >
                <span>{num(Math.floor(seconds / 60))}</span>
                <i>
                  <em
                    style={{
                      height: seconds
                        ? Math.max(4, (seconds / peak) * 100) + "%"
                        : "0",
                    }}
                  />
                </i>
                <b>
                  {day === today
                    ? "امروز"
                    : fa(day, { weekday: "long" }).slice(0, 1)}
                </b>
              </button>
            ))}
          </div>
        </section>
      </div>
      <div className="metric-title history-heading">
        سابقهٔ تمرکز
        {selected ? (
          <button className="quiet" onClick={() => select(null)}>
            {short(selected)} <Icon n="x" s={16} />
          </button>
        ) : (
          <small>{num(history.length)} نوبت</small>
        )}
      </div>
      {!history.length && (
        <p className="profile-empty">
          {selected
            ? "در این روز نوبت تمرکزی ثبت نشده."
            : "بعد از تأیید پایان کار در حالت تمرکز، زمانش اینجا ثبت می‌شه."}
        </p>
      )}
      {history.slice(0, limit).map((s, i) => (
        <div className="focus-record" key={s.finishedAt + "-" + i}>
          <Icon n="timer" s={18} />
          <b>{s.title}</b>
          <small>{short(s.day)}</small>
          <span>{minutes(s.seconds)}</span>
        </div>
      ))}
      {history.length > limit && (
        <button className="quiet" onClick={() => more(limit + 6)}>
          نمایش بیشتر
        </button>
      )}
    </div>
  );
}
async function resize(file) {
  if (
    !file ||
    file.size > 8 * 1024 * 1024 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const c = document.createElement("canvas"),
      s = Math.min(bitmap.width, bitmap.height);
    c.width = c.height = 320;
    const g = c.getContext("2d");
    g.fillStyle = "#ffdfd4";
    g.fillRect(0, 0, 320, 320);
    g.drawImage(
      bitmap,
      (bitmap.width - s) / 2,
      (bitmap.height - s) / 2,
      s,
      s,
      0,
      0,
      320,
      320,
    );
    const value = c.toDataURL("image/jpeg", 0.84);
    if (!validPhoto(value)) throw Error();
    return value;
  } finally {
    bitmap.close();
  }
}
function Edit({ draft, setDraft, onSave }) {
  const picker = useRef(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const change = (patch) => setDraft((p) => ({ ...p, ...patch }));
  return (
    <form
      className="profile-edit"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <div className="profile-palette">
        {styles.map((v, i) => (
          <button
            disabled={busy}
            type="button"
            aria-label={["خورشید", "گل", "ستاره", "ابر"][i]}
            aria-pressed={draft.avatar === v}
            key={v}
            onClick={() => {
              change({ avatar: v });
              setError("");
            }}
          >
            <Avatar value={v} />
          </button>
        ))}
        <button
          type="button"
          className="outline"
          disabled={busy}
          onClick={() => picker.current.click()}
        >
          <Icon n="upload" s={16} />
          انتخاب عکس
        </button>
        <input
          hidden
          ref={picker}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            e.target.value = "";
            setBusy(true);
            setError("");
            try {
              change({ avatar: await resize(file) });
            } catch {
              setError("یک عکس JPG، PNG یا WebP تا ۸ مگابایت انتخاب کن.");
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="profile-fields">
        <label>
          نام نمایشی
          <input
            name="name"
            required
            maxLength={18}
            pattern=".*\S.*"
            value={draft.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <label>
          هدف تمرکز روزانه (دقیقه)
          <input
            required
            type="number"
            name="goal"
            value={draft.goal}
            min="1"
            max="1440"
            onChange={(e) => change({ goal: e.target.value })}
          />
        </label>
      </div>
      <label>
        معرفی کوتاه <small>{num(draft.bio.length)} از ۱۲۰</small>
        <textarea
          name="bio"
          maxLength={120}
          rows={2}
          placeholder="این روزها روی چی تمرکز می‌کنی؟"
          value={draft.bio}
          onChange={(e) => change({ bio: e.target.value })}
        />
      </label>
      <button className="primary" disabled={busy}>
        ذخیرهٔ تغییرات
      </button>
    </form>
  );
}
function Password() {
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState("");
  async function change(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const { currentPassword, newPassword, repeat, revoke } = Object.fromEntries(
      new FormData(form),
    );
    if (newPassword !== repeat)
      return setMessage("تکرار رمز با رمز جدید یکی نیست.");
    if (newPassword === currentPassword)
      return setMessage("یک رمز متفاوت انتخاب کن.");
    setPending(true);
    setMessage("");
    try {
      await api("auth/change-password", "POST", {
        currentPassword,
        newPassword,
        revokeOtherSessions: !!revoke,
      });
      form.reset();
      setMessage("رمز عبور تغییر کرد.");
    } catch (err) {
      setMessage(
        err.status === 429
          ? "کمی بعد دوباره تلاش کن."
          : "تغییر رمز انجام نشد. رمز فعلی و اتصال رو بررسی کن.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <details className="password-section">
      <summary>تغییر رمز عبور</summary>
      <form onSubmit={change}>
        {["currentPassword", "newPassword", "repeat"].map((name, i) => (
          <label key={name}>
            {["رمز فعلی", "رمز جدید (حداقل ۱۰ کاراکتر)", "تکرار رمز جدید"][i]}
            <input
              name={name}
              type="password"
              dir="ltr"
              minLength={10}
              maxLength={128}
              autoComplete={i ? "new-password" : "current-password"}
              required
            />
          </label>
        ))}
        <label>
          <input type="checkbox" name="revoke" /> خروج از دستگاه‌های دیگر
        </label>
        <button className="primary" disabled={pending}>
          تغییر رمز
        </button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
export function Profile({
  cloud,
  close,
  open,
  guest,
  logout,
  error,
  busy,
  labels,
}) {
  const { data, user, status, actions } = cloud;
  const dialog = useRef(null);
  const profile = profileOf(data);
  const [tab, setTab] = useState(() =>
    ["conflict", "offline", "expired", "invalid"].includes(status) ? 2 : 0,
  );
  const original = { ...profile, name: data.name || user?.name || "مهمان" };
  const [draft, setDraft] = useState(original),
    [saved, setSaved] = useState(false);
  const dirty = Object.keys(original).some(
    (k) => String(draft[k]) !== String(original[k]),
  );
  const leave = () =>
    !dirty || confirm("تغییرات ذخیره‌نشدهٔ پروفایل کنار گذاشته بشه؟");
  const go = (i) => {
    setSaved(false);
    setTab(i);
  };
  function dismiss() {
    if (leave()) close();
  }
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  function save() {
    const { name, avatar, bio, goal } = draft;
    const next = {
      name: name.trim(),
      avatar,
      bio: bio.trim(),
      goal: Number(goal),
    };
    actions.commit({
      ...data,
      name: next.name,
      profile: { avatar, bio: next.bio, goal: next.goal },
    });
    setDraft({ avatar, bio: next.bio, goal: next.goal, name: next.name });
    setTab(0);
    setSaved(true);
  }
  const show = tab === 1 ? draft : original;
  return (
    <dialog
      className="profile-dialog"
      aria-labelledby="profile-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div className="profile-bar">
        <span className="eyebrow">
          {user ? labels[status] : "پروفایل مهمان"}
        </span>
        <Button n="x" label="بستن" click={dismiss} />
      </div>
      <div className="profile-hero">
        <button
          className="photo-edit"
          aria-label="ویرایش تصویر پروفایل"
          onClick={() => go(1)}
        >
          <Avatar value={show.avatar} />
          <i>
            <Icon n="pencil" s={15} />
          </i>
        </button>
        <div>
          <h2 id="profile-title">{show.name || "نام نمایشی"}</h2>
          {show.bio && <p dir="auto">{show.bio}</p>}
          {user?.createdAt && (
            <small>
              عضو روال از{" "}
              {new Date(user.createdAt).toLocaleDateString("fa-IR", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </small>
          )}
        </div>
      </div>
      {user && actions.isNew() && guest && (
        <div className="import-guest">
          <span>
            برنامهٔ مهمان این مرورگر رو به حساب خالی کپی می‌کنی؟ نسخهٔ مهمان هم
            باقی می‌مونه.
          </span>
          <button
            className="primary"
            onClick={() => {
              if (leave()) {
                actions.commit({ ...guest, name: guest.name || data.name });
                close();
              }
            }}
          >
            کپی به حساب من
          </button>
          <button className="quiet" onClick={dismiss}>
            فعلاً نه
          </button>
        </div>
      )}
      <div className="profile-tabs">
        {tabs.map((label, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => go(i)}>
            {label}
          </button>
        ))}
      </div>
      <div className="profile-body" key={tab}>
        {saved && (
          <p role="status">
            {user ? labels[status] : "تغییرات در این مرورگر ذخیره شد."}
          </p>
        )}
        {tab === 0 && (
          <Activity data={data} goal={profile.goal} edit={() => go(1)} />
        )}
        {tab === 1 && <Edit draft={draft} setDraft={setDraft} onSave={save} />}
        {tab === 2 && (
          <>
            {user ? (
              <div className="metric-title">
                ایمیل حساب<b dir="ltr">{user.email}</b>
              </div>
            ) : (
              <button
                className="primary"
                onClick={() => {
                  if (leave()) open("account");
                }}
              >
                ورود یا ساخت حساب
              </button>
            )}
            <div className="profile-shortcuts">
              <button
                onClick={() => {
                  if (leave()) open("alerts");
                }}
              >
                <Icon n="bell" />
                یادآورها
              </button>
              <button
                onClick={() => {
                  if (leave()) open("settings");
                }}
              >
                <Icon n="download" />
                پشتیبان و بازیابی
              </button>
            </div>
            {user && (
              <>
                <Password />
                {status === "offline" && (
                  <button className="quiet" onClick={actions.refresh}>
                    تلاش دوباره
                  </button>
                )}
                {["conflict", "expired", "invalid"].includes(status) && (
                  <section>
                    <p>
                      قبل از باز کردن نسخهٔ سرور، از تغییرات این دستگاه پشتیبان
                      بگیر.
                    </p>
                    <button
                      className="quiet"
                      onClick={() => {
                        if (
                          leave() &&
                          confirm(
                            "تغییرات ذخیره‌نشدهٔ این دستگاه کنار گذاشته شود؟",
                          )
                        )
                          actions.discard();
                      }}
                    >
                      بارگذاری مجدد
                    </button>
                  </section>
                )}
                <form
                  onSubmit={(e) => {
                    if (leave()) logout(e);
                    else e.preventDefault();
                  }}
                >
                  <button
                    type="submit"
                    className="outline logout"
                    disabled={busy || actions.dirty()}
                  >
                    خروج از حساب
                  </button>
                </form>
                {error && <p role="alert">{error}</p>}
              </>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
