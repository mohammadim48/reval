import { useRef } from "react";
import { Icon } from "./controls";
export function Grip({ entry, ctx }) {
  const start = useRef(),
    over = useRef();
  function clear() {
    over.current?.removeAttribute("data-over");
    over.current = null;
    start.current = null;
    ctx.setDrag(null);
  }
  function move(e) {
    const p = start.current;
    if (!p) return;
    if (!p.active) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5) return;
      p.active = true;
      ctx.setDrag({
        id: entry.task.id,
        title: entry.task.title,
        routine: !!entry.routine,
      });
    }
    const dest = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-day],[data-rank]");
    over.current?.removeAttribute("data-over");
    over.current = dest;
    if (dest && (!entry.routine || dest.dataset.rank))
      dest.setAttribute("data-over", "");
  }
  return (
    <button
      className="icon grip"
      title="برای جابه‌جایی بکش یا برای ویرایش بزن"
      aria-label={"جابجایی یا ویرایش " + entry.task.title}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        start.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={move}
      onPointerCancel={clear}
      onLostPointerCapture={() => {
        if (start.current) clear();
      }}
      onPointerUp={(e) => {
        if (!start.current) return;
        move(e);
        if (start.current.active)
          ctx.drop(entry.task.id, over.current?.dataset);
        else ctx.open("edit", entry);
        clear();
      }}
      onClick={(e) => {
        if (!e.detail) ctx.open("edit", entry);
      }}
    >
      <Icon n="grip" s={19} />
    </button>
  );
}
