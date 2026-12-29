import { useState } from "react";
import { add, fa } from "./planner";
import { first, stepMonth, monthDays } from "./organize";
import { Button, Icon } from "./controls";
export default function DatePicker({ initial, today, inbox }) {
  const [value, setValue] = useState(initial),
    [month, setMonth] = useState(first(initial || today)),
    [expanded, expand] = useState(false);
  function choose(d) {
    setValue(d);
    setMonth(first(d || today));
    expand(false);
  }
  return (
    <div className="date-picker">
      <input type="hidden" name="date" value={value} />
      <button
        className="outline"
        type="button"
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
      >
        <Icon n="calendar-days" s={17} /> {value ? fa(value) : "انتخاب تاریخ"}
      </button>
      {expanded && (
        <div>
          <div className="line">
            <Button
              label="ماه قبل"
              n="chevron-right"
              click={() => setMonth(stepMonth(month, -1))}
            />
            <b>{fa(month, { month: "long", year: "numeric" })}</b>
            <Button
              label="ماه بعد"
              n="chevron-left"
              click={() => setMonth(stepMonth(month, 1))}
            />
          </div>
          <div className="mini-days">
            {Array.from("شیدسچپج", (c, i) => (
              <small key={i}>{c}</small>
            ))}
            {monthDays(month).map((d) => (
              <button
                key={d}
                type="button"
                aria-label={fa(d)}
                data-date={d}
                data-out={first(d) !== month}
                aria-pressed={value === d}
                onClick={() => choose(d)}
              >
                {fa(d, { day: "numeric" })}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        {[today, add(today, 1), ...(inbox ? [""] : [])].map((d, i) => (
          <button
            key={i}
            type="button"
            className="quiet"
            onClick={() => choose(d)}
          >
            {["امروز", "فردا", "بدون تاریخ"][i]}
          </button>
        ))}
      </div>
    </div>
  );
}
