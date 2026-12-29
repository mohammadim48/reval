import { useEffect, useRef, useState } from "react";
import { key, now, sync, fresh } from "./planner";

export async function api(path, method = "GET", payload, account) {
  const res = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
    headers: {
      "x-ravaal": "1",
      "content-type": "application/json",
      ...(account ? { "x-ravaal-account": account } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!res.ok)
    throw Object.assign(new Error("request"), { status: res.status });
  return res.json();
}
export function localPlanner() {
  const data = JSON.parse(localStorage.getItem(key)) || fresh();
  sync(data, now());
  return data;
}
export function hasWork(data) {
  return (
    data.projects?.length ||
    data.profile ||
    data.items.length ||
    data.routines.length ||
    data.focusHistory?.length ||
    Object.values(data.days).some((d) => d.t.length || d.energy != null)
  );
}
export function usePlanner(setBox, setNotice, box) {
  const [data, setData] = useState(null),
    [user, setUser] = useState(null),
    [status, setStatus] = useState("loading");
  const controller = useRef(null),
    editing = useRef(null);
  useEffect(() => {
    editing.current = box;
  }, [box]);
  useEffect(() => {
    let alive = true,
      active = null,
      revision = 0,
      pending = null,
      busy = false,
      conflict = false,
      timer,
      interval;
    function state(value) {
      if (alive) setStatus(value);
    }
    const warn = () => setNotice("ذخیره در مرورگر ممکن نشد. یک پشتیبان بگیر.");
    function cache() {
      try {
        if (pending)
          sessionStorage.setItem(
            "pending:" + active.id,
            JSON.stringify({ revision, data: pending }),
          );
        else sessionStorage.removeItem("pending:" + active.id);
      } catch {
        warn();
      }
    }
    function commit(next) {
      setData(next);
      if (!active) {
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          warn();
        }
        return;
      }
      pending = next;
      cache();
      if (conflict) return;
      state("saving");
      clearTimeout(timer);
      timer = setTimeout(push, 300);
    }
    async function push() {
      if (!active || !pending || busy || conflict || !alive) return;
      busy = true;
      const snapshot = pending;
      try {
        const result = await api(
          "planner",
          "PUT",
          { revision, data: snapshot },
          active.id,
        );
        if (!alive) return;
        revision = result.revision;
        if (pending === snapshot) pending = null;
        cache();
        state(pending ? "saving" : "saved");
        if (pending) timer = setTimeout(push, 100);
      } catch (e) {
        conflict = e.status === 409;
        state(
          conflict
            ? "conflict"
            : e.status === 401
              ? "expired"
              : [413, 422].includes(e.status)
                ? "invalid"
                : "offline",
        );
      } finally {
        busy = false;
      }
    }
    function showRemote(remote) {
      const value = remote.data || fresh();
      if (!remote.data) value.name = active.name.slice(0, 18);
      sync(value, now());
      revision = remote.revision;
      setData(value);
      state("saved");
    }
    async function refresh() {
      if (!alive || !active || conflict || busy || document.hidden) return;
      if (pending) return push();
      if (editing.current) return;
      const initial = revision;
      try {
        const remote = await api(
          "planner?since=" + revision,
          "GET",
          null,
          active.id,
        );
        if (!alive || pending || revision !== initial || editing.current)
          return;
        if (!remote.unchanged) showRemote(remote);
        else state("saved");
      } catch (e) {
        if (!pending) state(e.status === 401 ? "expired" : "offline");
      }
    }
    async function boot() {
      try {
        const session = await api("auth/get-session");
        if (!alive) return;
        active = session?.user;
        if (active) {
          const remote = await api("planner", "GET", null, active.id);
          if (!alive) return;
          setUser(active);
          let draft;
          try {
            draft = JSON.parse(
              sessionStorage.getItem("pending:" + active.id) || "null",
            );
          } catch {
            warn();
          }
          if (
            draft &&
            JSON.stringify(draft.data) !== JSON.stringify(remote.data)
          ) {
            revision = draft.revision;
            pending = draft.data;
            setData(pending);
            if (remote.revision !== revision) {
              conflict = true;
              state("conflict");
            } else await push();
          } else {
            showRemote(remote);
            cache();
            if (!remote.revision) {
              try {
                setBox({
                  mode: hasWork(localPlanner()) ? "account" : "welcome",
                });
              } catch {}
            }
          }
          interval = setInterval(refresh, 30000);
        } else {
          setData(localPlanner());
          state("guest");
        }
      } catch {
        if (!alive) return;
        if (active) {
          state("unavailable");
          return;
        }
        setNotice(
          "اتصال به حساب برقرار نشد. فعلاً در حالت مهمان هستی. برای اتصال دوباره صفحه رو تازه کن.",
        );
        try {
          setData(localPlanner());
        } catch {
          const empty = fresh();
          sync(empty, now());
          setData(empty);
          warn();
        }
        state("guest");
      }
    }
    function storage(event) {
      if (event.key === "ravaal-auth") {
        location.reload();
        return;
      }
      if (!active && event.key === key && event.newValue) {
        const next = JSON.parse(event.newValue);
        setData(next);
        if (next.focus) setBox(null);
      }
    }
    function leave(e) {
      if (pending) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    function visibility() {
      if (document.hidden) push();
      else refresh();
    }
    controller.current = {
      commit,
      refresh,
      discard() {
        pending = null;
        cache();
        location.reload();
      },
      isNew: () => active && revision === 0 && !pending,
      dirty: () => !!pending,
    };
    boot();
    window.addEventListener("beforeunload", leave);
    window.addEventListener("storage", storage);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      alive = false;
      clearInterval(interval);
      clearTimeout(timer);
      window.removeEventListener("storage", storage);
      window.removeEventListener("beforeunload", leave);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [setBox, setNotice]);
  return { data, setData, user, status, actions: controller.current };
}
