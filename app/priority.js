// Dates are civil days in the planner's timezone. No scores are persisted.
const Priority = (() => {
  const policy = Object.freeze({
    overdueDays: 2,
    missesPerPoint: 2,
    skipThrough: 4,

    scheduled: 5,
    routine: 5,
    inbox: 3,
    future: 2,
  });
  const distance = (a, b) => (Date.parse(a) - Date.parse(b)) / 86400000;
  const earliest = (a, b) => (!a || b < a ? b : a);
  const after = (d, n) =>
    new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
  function movesOn(db, d) {
    const moves = db.days[d]?.moves;
    if (!Array.isArray(moves)) return [];
    // A backdated check supersedes the outgoing move. Keep its record so an
    // undo can restore the exact destination.
    return moves.filter((m) => {
      const task =
        db.days[m.source]?.t.find((t) => t.id === m.id) ||
        db.items.find((t) => t.id === m.id);
      if (task)
        return !(task.done && task.completedOn && task.completedOn <= d);
      return (
        !m.series || !db.routines?.find((r) => r.id === m.series)?.checks[d]
      );
    });
  }

  // User routines are unbounded. Only completions need storage, so gaps
  // count even if the app was closed.
  function dailyMisses(db, routine, asOf) {
    let last;
    for (const d of Object.keys(routine.checks)) {
      if (d >= routine.start && d < asOf && (!last || d > last)) last = d;
    }
    const skipped = Object.keys(db.days).filter(
      (d) =>
        d >= routine.start &&
        (!last || d > last) &&
        d < asOf &&
        movesOn(db, d).some((m) => m.series === routine.id),
    ).length;
    return Math.max(
      0,
      (last ? distance(asOf, last) - 1 : distance(asOf, routine.start)) -
        skipped,
    );
  }

  function occurrence(routine, day, inbox = false) {
    if (inbox && routine.cat !== "inbox") return;
    const d = inbox && day < routine.start ? routine.start : day;
    if (d < routine.start || (routine.until && d >= routine.until)) return;
    const { id, title, note, min, cat, alarm, bankId, effort, basePriority } =
      routine;
    return {
      id,
      title,
      note,
      min,
      cat,
      alarm,
      bankId,
      effort,
      basePriority,
      projectId: routine.projectId,
      date: d,
      series: id,
      done: !!routine.checks[d],
    };
  }

  function evaluate(task, due, asOf, misses = 0) {
    const late = due ? Math.max(0, distance(asOf, due) || 0) : 0;
    const base =
      Number.isInteger(task.basePriority) &&
      task.basePriority >= 1 &&
      task.basePriority <= 10
        ? task.basePriority
        : null;
    let score;
    if (task.done) score = 1;
    else if (task.date > asOf) score = policy.future;
    else if (task.series)
      score =
        (base ?? policy.routine) + Math.floor(misses / policy.missesPerPoint);
    else if (!due) score = policy.inbox;
    else if (due > asOf) score = policy.future;
    else score = (base ?? policy.scheduled) + late;
    return {
      score: Math.min(10, score),
      important:
        !task.done &&
        !task.series &&
        !(task.date > asOf) &&
        late >= policy.overdueDays,
      late: task.series ? 0 : late,
      misses,
    };
  }

  // Decide at the end of the scheduled day. A skipped task must not become
  // urgent simply because the user opened the planner a week later.
  function lowPriority(task, due, scheduled) {
    return (
      !task.done &&
      !task.series &&
      !task.alarm &&
      evaluate(task, due, scheduled).score <= policy.skipThrough
    );
  }

  function plan(db, day, today, inbox = false, baseline = false) {
    const asOf = day < today && !inbox ? day : today;
    const entries = new Map();
    const dates = Object.keys(db.days).sort();
    // A day's moves are persisted independently of the original task records.
    // Only the slider reads the pre-move pool, so raising energy can recall tasks.
    const moves = new Map(),
      outgoing = new Map(),
      incoming = new Map();
    for (const d of dates) {
      if (d > day) break;
      for (const m of movesOn(db, d)) {
        if (baseline && d === today && !m.locked) continue;
        if (m.series) {
          if (d === day) outgoing.set(m.series, m);
          if (m.to === day) incoming.set(m.series, m);
        } else moves.set(m.id, m);
      }
    }
    function put(task, source) {
      const key = task.id,
        move = moves.get(key);
      if (task.series && outgoing.has(task.series)) return;
      const scheduled = move?.to || source;
      if (!inbox && scheduled > day) {
        entries.delete(key);
        return;
      }
      const prior = entries.get(key);
      const due = earliest(prior?.due, move?.due || task.originalDue || source);
      if (!inbox && scheduled !== day) {
        if (task.series) return;
        if (scheduled < day && lowPriority(task, due, scheduled)) return;
        if (task.done && task.completedOn !== day) {
          entries.delete(key);
          return;
        }
        if (day !== today && task.completedOn !== day) return;
      }
      if (!inbox && task.completedOn && task.completedOn !== day) return;
      const arrival = move || incoming.get(task.series);
      const carriedFrom =
        !task.done && !task.series && scheduled < day
          ? scheduled
          : prior?.carriedFrom;
      entries.set(key, {
        task,
        source,
        scheduled,
        due: arrival?.due || due,
        move: arrival,
        carriedFrom,
      });
    }
    if (!inbox) {
      for (const d of dates) {
        if (d > day) break;
        for (const t of db.days[d].t) put(t, d);
      }
    }
    for (const task of db.items) {
      if (inbox || (task.date && task.date <= day)) put(task, task.date);
    }
    for (const routine of db.routines || []) {
      const out = outgoing.get(routine.id);
      if (out && !inbox) continue;
      const task = occurrence(routine, out?.to || day, inbox);
      const move = out || incoming.get(routine.id);
      if (task)
        entries.set(task.id, {
          task,
          source: task.date,
          scheduled: task.date,
          due: move?.due || task.date,
          routine,
          move,
        });
    }
    return Array.from(entries.values(), (entry) => {
      const { task, due, routine } = entry;
      const misses = routine ? dailyMisses(db, routine, asOf) : 0;
      return { ...entry, ...evaluate(task, due, asOf, misses) };
    }).sort(
      (a, b) =>
        b.score - a.score ||
        (b.task.basePriority ?? 5) - (a.task.basePriority ?? 5) ||
        b.late - a.late ||
        b.misses - a.misses,
    );
  }

  // Reconstruct the day's original checklist. Use live task references so a
  // correction updates the same work, never a copy of it.
  function history(db, day, today) {
    const entries = plan(db, day, day, false, true);
    const live = plan(db, today, today);
    const pending = new Map();
    for (const d of Object.keys(db.days).sort()) {
      if (d < day || d > today) continue;
      for (const move of movesOn(db, d)) {
        if (move.to > day && (!move.series || d === day))
          pending.set(move.id, move);
      }
    }
    return entries.map((e) => {
      const { task } = e;
      if (task.done) return e;
      const moved = pending.get(task.id);
      const same = (x) => x.task.id === task.id;
      const current = !task.series && live.find(same);
      const destination =
        moved?.to > today ? moved.to : current ? today : moved?.to;
      const skipped = lowPriority(task, e.due, e.scheduled);
      const state = destination ? "moved" : skipped ? "skipped" : "missed";
      return { ...e, important: false, state, destination };
    });
  }

  function capacity(level, baseSize) {
    return level <= 50
      ? Math.round((baseSize * level) / 50)
      : baseSize + Math.round(((level - 50) * 8) / 50);
  }

  // The original date and source ID remain stable across repeated deferrals.
  function schedule(db, day) {
    const record = db.days[day];
    if (!record) return;
    const old = movesOn(db, day);
    if (
      !old.length &&
      !(record.energy < 50) &&
      !record.t.some((t) => t.energySlot)
    )
      return;
    const pool = plan(db, day, day, false, true);
    const { later } = balance(pool, [], record, day);
    const byId = new Map(old.map((m) => [m.id, m]));
    const next = old.filter((m) => m.locked);
    for (const [i, e] of later.entries()) {
      const { task, source, due } = e;
      const previous = byId.get(task.id);
      if (previous?.locked) continue;
      const offset =
        task.energySlot && source === day
          ? task.energySlot - 1
          : later.length - 1 - i;
      next.push(
        previous || {
          id: task.id,
          series: task.series,
          from: day,
          source,
          due,
          to: after(day, 1 + (offset % 4)),
        },
      );
    }
    if (next.length) record.moves = next;
    else delete record.moves;
  }

  // A fixed ordering makes dragging back over a threshold reversible.
  function balance(entries, choices, record, day) {
    const level = Number.isInteger(record.energy)
      ? Math.min(100, Math.max(0, record.energy))
      : 50;
    const keep = new Set(
      Array.isArray(record.energyKeep) ? record.energyKeep : [],
    );
    const hidden = new Set(
      Array.isArray(record.energyHidden) ? record.energyHidden : [],
    );
    const fixed = (e) => e.task.done || e.task.alarm || keep.has(e.task.id);
    const promoted = entries.filter(
      (e) => e.task.energySlot && e.source === day,
    );
    const core = entries.filter(
      (e) => e.source !== day || (!e.task.energyAdded && !e.task.energySlot),
    );
    const movable = core.filter((e) => !fixed(e));
    const quota = capacity(level, core.length);
    const count = Math.max(
      0,
      Math.max(1, quota) - (core.length - movable.length),
    );
    const later = movable.slice(count);
    const bonus = Math.max(0, quota - core.length);
    const optional = promoted.filter((e) => !fixed(e));
    const committed = entries.length - core.length - optional.length;
    later.push(...optional.slice(Math.max(0, bonus - committed)));
    const deferred = new Set(later);
    const active = entries.filter((e) => !deferred.has(e));
    const slots = Math.max(0, quota - entries.length);
    const suggestions = choices
      .filter((t) => !hidden.has(t.bankId))
      .sort(
        (a, b) =>
          b.rank - a.rank ||
          b.basePriority - a.basePriority ||
          a.effort - b.effort,
      )
      .slice(0, Math.max(0, 16 - promoted.length))
      .map((t) => {
        const task = { ...t, id: "extra-" + t.bankId, done: false };
        return {
          task,
          source: day,
          due: day,
          extra: true,
          ...evaluate(task, day, day),
        };
      });
    const columns = [[], [], [], []];
    later.forEach((e, i) => {
      const move = record.moves?.find((m) => m.id === e.task.id);
      const column = move
        ? distance(move.to, day) - 1
        : promoted.includes(e)
          ? promoted.indexOf(e) % 4
          : (later.length - 1 - i) % 4;
      columns[column]?.push(e);
    });
    suggestions.forEach((e, i) => {
      if (i < slots) active.push(e);
      else columns[(i + promoted.length) % 4].push(e);
    });
    active.sort(
      (a, b) =>
        b.score - a.score ||
        (b.task.basePriority ?? 5) - (a.task.basePriority ?? 5) ||
        b.late - a.late ||
        b.misses - a.misses,
    );
    return { level, active, columns, later };
  }

  return { policy, evaluate, plan, history, balance, capacity, schedule };
})();
export default Priority;
