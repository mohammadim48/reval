import { randomBytes } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { Kysely, PostgresDialect, sql } from "kysely";
import pg from "pg";

async function localSecret(dir) {
  const file = path.join(dir, "auth-secret");
  await mkdir(dir, { recursive: true });
  try {
    await writeFile(file, randomBytes(48).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  return readFile(file, "utf8");
}
export async function connect({ url, dir, secret, origin, migrate = false }) {
  let dialect;
  if (url) {
    if (!secret || secret.length < 32 || !origin?.startsWith("https://"))
      throw Error("Missing production configuration");
    dialect = new PostgresDialect({
      pool: new pg.Pool({
        connectionString: url,
        max: 4,
        options: "-c search_path=ravaal",
        connectionTimeoutMillis: 10000,
      }),
    });
  } else {
    if (process.env.VERCEL) throw Error("Hosted database required");
    secret ??= await localSecret(dir);
    const { localPool } = await import("./local-pool.js");
    dialect = new PostgresDialect({
      pool: await localPool(path.join(dir, "pgdata")),
    });
  }
  const db = new Kysely({ dialect });
  const options = {
    database: { db, type: "postgres" },
    secret,
    baseURL: origin,
    trustedOrigins: url
      ? [origin]
      : [
          "http://localhost:" + new URL(origin).port,
          "http://127.0.0.1:" + new URL(origin).port,
        ],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 90,
      customRules: {
        "/sign-up/email": { window: 60, max: 5 },
        "/sign-in/email": { window: 60, max: 10 },
      },
    },
    advanced: {
      cookiePrefix: "ravaal",
      useSecureCookies: origin.startsWith("https:"),
    },
    telemetry: { enabled: false },
  };
  if (migrate || !url) {
    await sql`create schema if not exists ravaal`.execute(db);
    await sql`set search_path = ravaal`.execute(db);
    const migrations = await getMigrations(options);
    await migrations.runMigrations();
    await sql`create table if not exists planner (
 user_id text primary key references "user"(id) on delete cascade,
 revision integer not null check (revision>0),
 data jsonb not null check(jsonb_typeof(data)='object'),
 updated_at timestamptz not null default now()
 )`.execute(db);
    await sql`revoke all on schema ravaal from public`.execute(db);
  }
  return { db, auth: betterAuth(options) };
}
export function config() {
  return {
    url: process.env.DATABASE_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    origin: process.env.BETTER_AUTH_URL || "http://localhost:3000",
    dir: path.resolve(".ravaal"),
  };
}
export async function backend(request) {
  const cfg = config();
  if (!cfg.url) {
    const host = request.headers.get("host") || new URL(request.url).host;
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host))
      throw Error("Use localhost for the embedded database");
    cfg.origin = "http://" + host;
  }
  const id = Symbol.for("ravaal.backend");
  globalThis[id] ??= connect(cfg).catch((err) => {
    delete globalThis[id];
    throw err;
  });
  return globalThis[id];
}
