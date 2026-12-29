import { backend } from "../../../../lib/backend.js";
import { reply } from "../../../../lib/planner-api.js";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowed = new Set([
  "POST /api/auth/sign-up/email",
  "POST /api/auth/sign-in/email",
  "POST /api/auth/sign-out",
  "POST /api/auth/change-password",
  "GET /api/auth/get-session",
]);
async function handle(request) {
  if (!allowed.has(request.method + " " + new URL(request.url).pathname))
    return reply({ error: "not_found" }, 404);
  if (
    request.method === "POST" &&
    (request.headers.get("x-ravaal") !== "1" ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json")
  )
    return reply({ error: "invalid_request" }, 403);
  try {
    const { auth } = await backend(request);
    const response = await auth.handler(request);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    console.error("Auth unavailable", error.code || error.name);
    return reply({ error: "unavailable" }, 503);
  }
}
export { handle as GET, handle as POST };
