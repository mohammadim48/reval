import { Avatar } from "./avatar";
import { useEffect, useState } from "react";
import { Button, Icon } from "./controls";
import { names, icons, num } from "./planner";

import { useHeaderLens } from "./header-lens";

export function Clock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const format = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tehran",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const tick = () => setTime(format.format(new Date()));
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, []);
  return (
    <time dir="ltr" title="ساعت تهران">
      {time.split("").map((d, i) => (
        <span key={i + d}>{num(d)}</span>
      ))}
    </time>
  );
}
export function Header({
  ctx: { page, go, open, cloud },
  count,
  dark,
  toggle,
}) {
  const header = useHeaderLens();
  return (
    <header ref={header}>
      <button
        className="brand"
        aria-label="روال، بازگشت به امروز"
        onClick={() => go("today")}
      >
        <svg width="40" height="36" viewBox="0 0 42 36" aria-hidden>
          <path
            d="M5 29 16 7m0 22L27 7m0 22L38 7"
            stroke="currentColor"
            strokeWidth="6.4"
            strokeLinecap="round"
          />
        </svg>
        روال
      </button>
      <nav aria-label="صفحه‌ها">
        {["today", "calendar", "projects", "inbox", "report"].map((k) => (
          <button
            key={k}
            className={k + (page === k ? " active" : "")}
            aria-current={page === k ? "page" : undefined}
            onClick={() => go(k)}
          >
            <canvas className="edge-lens" hidden aria-hidden="true" />
            <Icon n={icons[k]} s={18} />
            <span>
              {k === "report" ? "گزارش" : k === "inbox" ? "صندوق" : names[k]}
            </span>
            {k === "inbox" && !!count && <small>{num(count)}</small>}
          </button>
        ))}
      </nav>

      <button
        className="account-link"
        title="حساب کاربری"
        aria-label="حساب کاربری"
        onClick={() => open("account")}
      >
        <Avatar value={cloud.data.profile?.avatar} />
        <span>{cloud.user ? "پروفایل" : "ورود"}</span>
        {cloud.user && <i data-status={cloud.status} />}
      </button>
      {page !== "report" && (
        <button className="primary" onClick={() => open("edit")}>
          <canvas className="edge-lens" hidden aria-hidden="true" />
          <Icon n="plus" s={18} />
          <span>{page === "inbox" ? "ثبت ایده" : "افزودن کار"}</span>
        </button>
      )}
      <div className="utilities">
        <Button
          n="search"
          label="جست‌وجو (Ctrl + K)"
          click={() => open("search")}
        />
        <button
          className="icon theme"
          aria-label={dark ? "حالت روشن" : "حالت تاریک"}
          title={dark ? "حالت روشن" : "حالت تاریک"}
          onClick={toggle}
        >
          {dark ? (
            <Icon n="sun" />
          ) : (
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z" />
            </svg>
          )}
        </button>
        <Button n="bell" label="اعلان‌ها" click={() => open("alerts")} />
        <span className="user">
          <Button n="settings" label="تنظیمات" click={() => open("settings")} />
        </span>
      </div>
    </header>
  );
}
