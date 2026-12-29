import { startTimer, finishTask } from "../app/session.js";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { connect } from "../lib/backend.js";
import { plannerRequest } from "../lib/planner-api.js";
import { fresh, now, task, record, sync } from "../app/planner.js";
const origin = "http://localhost:3000";
test("registration, isolated accounts, conflicts, persistence and revocation", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ravaal-test-"));
  let service = await connect({ origin, dir });
  async function auth(action, body, cookie = "") {
    const res = await service.auth.handler(
      new Request(origin + "/api/auth/" + action, {
        method: "POST",
        headers: { origin, "content-type": "application/json", cookie },
        body: JSON.stringify(body),
      }),
    );
    const json = await res.json();
    assert.equal(res.status, 200, json.message);
    return {
      cookie: res.headers.get("set-cookie")?.split(";")[0],
      id: json.user?.id,
    };
  }
  async function request(account, body) {
    return plannerRequest(
      new Request(origin + "/api/planner", {
        method: body ? "PUT" : "GET",
        headers: {
          cookie: account?.cookie || "",
          "x-ravaal-account": account?.id || "",
          "x-ravaal": "1",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      }),
      service,
    );
  }
  try {
    const credentials = {
      email: "first@example.com",
      password: "only-in-a-temporary-test",
      name: "Test",
    };
    const a = await auth("sign-up/email", credentials);
    const b = await auth("sign-up/email", {
      ...credentials,
      email: "second@example.com",
    });
    assert.equal((await request()).status, 401);
    const data = fresh(),
      day = now();
    record(data, day).t.push(
      task({ cat: "general", title: "private", min: 10 }),
    );
    data.projects = [
      { id: "reading", title: "مطالعه", color: "#fa5b48", icon: "book-open" },
    ];
    data.onboarded = true;
    Object.assign(data.days[day].t[0], {
      projectId: "reading",
      basePriority: 9,
    });
    sync(data, day);
    assert.equal((await request(a, { revision: 0, data })).status, 200);
    assert.equal((await request(a, { revision: 0, data })).status, 409);
    assert.equal((await request(a, { revision: 1, data: {} })).status, 422);
    assert.equal(
      (await request({ ...b, id: a.id }, { revision: 1, data })).status,
      401,
    );
    assert.equal((await (await request(b)).json()).data, null);
    assert.equal((await request(b, { revision: 1, data })).status, 409);
    const current = data.days[day].t[0];
    data.focus = startTimer(
      {
        queue: [{ id: current.id, title: current.title, min: 10 }],
        day,
        index: 0,
      },
      10,
      Date.now() - 600000,
    );
    assert.equal(finishTask(data), true);
    delete data.focus;
    const writes = await Promise.all([
      request(a, { revision: 1, data }),
      request(a, { revision: 1, data }),
    ]);
    assert.deepEqual(writes.map((r) => r.status).sort(), [200, 409]);
    await service.db.destroy();
    service = await connect({ origin, dir });
    const login = await auth("sign-in/email", credentials);
    const loaded = await (await request(login)).json();
    assert.deepEqual(loaded.data.projects, data.projects);
    assert.equal(loaded.data.onboarded, true);
    assert.equal(loaded.data.days[day].t[0].projectId, "reading");
    assert.equal(loaded.data.days[day].t[0].basePriority, 9);
    assert.equal(loaded.revision, 2);
    assert.equal(loaded.data.focusHistory[0].seconds, 600);
    assert.equal(loaded.data.days[day].t[0].done, true);
    assert.equal(loaded.data.days[day].t[0].title, "private");
    await auth("sign-out", {}, login.cookie);
    assert.equal((await request(login)).status, 401);
  } finally {
    await service.db.destroy();
    if (
      path.dirname(dir) === os.tmpdir() &&
      path.basename(dir).startsWith("ravaal-test-")
    )
      await rm(dir, { recursive: true, force: true });
  }
});
