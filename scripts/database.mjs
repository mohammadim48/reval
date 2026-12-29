import { connect, config } from "../lib/backend.js";
import { sql } from "kysely";
const { db } = await connect({ ...config(), migrate: true });
try {
  const { rows } =
    await sql`select table_name from information_schema.tables where table_schema='ravaal' order by table_name`.execute(
      db,
    );
  console.log("Database ready:", rows.map((r) => r.table_name).join(", "));
  if (!rows.some((r) => r.table_name === "planner"))
    throw Error("Schema not found");
} finally {
  await db.destroy();
}
