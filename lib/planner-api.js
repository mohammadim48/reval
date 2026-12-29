import { writeSchema } from "./schema.js";
const maxBytes = 3 * 1024 * 1024;
export const reply = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });

async function body(request) {
  if (Number(request.headers.get("content-length")) > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export async function plannerRequest(request, { auth, db }) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return reply({ error: "unauthorized" }, 401);
  const userId = session.user.id;
  if (request.headers.get("x-ravaal-account") !== userId)
    return reply({ error: "account_changed" }, 401);
  const query = () =>
    db
      .selectFrom("planner")
      .select(["data", "revision"])
      .where("user_id", "=", userId);
  if (request.method === "GET") {
    const known = Number(new URL(request.url).searchParams.get("since") ?? -1);
    if (!Number.isSafeInteger(known) || known < -1 || known > 2147483647)
      return reply({ error: "invalid_revision" }, 400);
    const row = await query().where("revision", ">", known).executeTakeFirst();
    return reply(
      row ?? (known >= 0 ? { unchanged: true } : { revision: 0, data: null }),
    );
  }
  if (
    request.headers.get("x-ravaal") !== "1" ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reply({ error: "invalid_request" }, 403);
  let input;
  try {
    input = await body(request);
  } catch {
    return reply({ error: "invalid_json" }, 400);
  }
  if (!input) return reply({ error: "too_large" }, 413);
  const parsed = writeSchema.safeParse(input);
  if (!parsed.success) return reply({ error: "invalid_planner" }, 422);
  const { revision, data } = parsed.data;
  const values = {
    data: JSON.stringify(data),
    revision: revision + 1,
    updated_at: new Date(),
  };
  // Atomic compare-and-swap. Never trust a client-supplied owner or overwrite newer work.
  const result =
    revision === 0
      ? await db
          .insertInto("planner")
          .values({ ...values, user_id: userId })
          .onConflict((c) => c.column("user_id").doNothing())
          .returning("revision")
          .executeTakeFirst()
      : await db
          .updateTable("planner")
          .set(values)
          .where("user_id", "=", userId)
          .where("revision", "=", revision)
          .returning("revision")
          .executeTakeFirst();
  return result ? reply(result) : reply({ error: "conflict" }, 409);
}
