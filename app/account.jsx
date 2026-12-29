import { Profile } from "./profile";
import { useEffect, useRef, useState } from "react";
import { Button } from "./controls";
import { api, localPlanner, hasWork } from "./cloud";
const labels = {
  saved: "همگام شد",
  saving: "در حال ذخیره…",
  offline: "ارتباط با سرور قطع شده",
  expired: "دوباره وارد حساب شو",
  conflict: "نسخهٔ جدیدتری روی سرور هست",
  invalid: "اطلاعات ذخیره نشد. حجم یا قالب داده را بررسی کن.",
};
export function Account({ cloud, close, open, guestMode }) {
  const { user, actions } = cloud;
  const dialog = useRef(null);
  const [signup, setSignup] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [guest] = useState(() => {
    try {
      const local = localPlanner();
      return hasWork(local) ? local : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    return () => el.close();
  }, [guestMode, user]);
  async function authorize(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (user) {
        if (actions.dirty()) throw Error();
        await api("auth/sign-out", "POST", {});
      } else {
        const fields = Object.fromEntries(new FormData(e.target));
        fields.email = fields.email.trim();
        if (signup) fields.name = fields.name.trim();
        await api(
          signup ? "auth/sign-up/email" : "auth/sign-in/email",
          "POST",
          fields,
        );
      }
      try {
        localStorage.setItem("ravaal-auth", crypto.randomUUID());
      } catch {}
      location.reload();
    } catch (err) {
      setBusy(false);
      setError(
        err.status === 429
          ? "کمی صبر کن و دوباره تلاش کن."
          : !err.status || err.status >= 500
            ? "اتصال به سرور برقرار نشد."
            : signup
              ? "ثبت‌نام انجام نشد. ایمیل و رمز رو بررسی کن یا وارد شو."
              : "ایمیل یا رمز درست نیست.",
      );
    }
  }
  if (user || guestMode)
    return (
      <Profile
        {...{
          cloud,
          close,
          open,
          guest,
          logout: authorize,
          error,
          busy,
          labels,
        }}
      />
    );
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      className="account"
      aria-labelledby="account-label"
    >
      <div className="line">
        <h2 id="account-label">
          {user ? "حساب من" : signup ? "ساخت حساب" : "ورود به روال"}
        </h2>
        <span className="push" />
        <Button n="x" label="بستن" click={close} />
      </div>
      <form onSubmit={authorize}>
        <p>با حساب کاربری، برنامه‌ات روی دستگاه‌های مختلف در دسترسه.</p>
        {signup && (
          <label>
            نام نمایشی
            <input
              required
              name="name"
              autoComplete="name"
              maxLength={18}
              pattern=".*\S.*"
            />
          </label>
        )}
        <label>
          ایمیل
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            dir="ltr"
            maxLength={254}
          />
        </label>
        <label>
          رمز عبور{signup ? " (حداقل ۱۰ کاراکتر)" : ""}
          <input
            name="password"
            dir="ltr"
            required
            type="password"
            minLength={10}
            maxLength={128}
            autoComplete={signup ? "new-password" : "current-password"}
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "در حال بررسی…" : signup ? "ثبت‌نام" : "ورود"}
        </button>
        <button
          type="button"
          className="quiet"
          disabled={busy}
          onClick={() => {
            setSignup(!signup);
            setError("");
          }}
        >
          {signup ? "قبلاً ثبت‌نام کردم" : "ساخت حساب جدید"}
        </button>
        <button type="button" className="quiet" onClick={() => open("profile")}>
          پروفایل مهمان
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </dialog>
  );
}
