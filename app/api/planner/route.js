import { backend } from "../../../lib/backend.js";
import { plannerRequest, reply } from "../../../lib/planner-api.js";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request) {
  try {
    return await plannerRequest(request, await backend(request));
  } catch (error) {
    console.error("Planner unavailable", error.code || error.name);
    return reply({ error: "unavailable" }, 503);
  }
}
export { handle as GET, handle as PUT };
