/**
 * db.ts — Drizzle ORM + @libsql/client/web (Edge-safe, zero WASM, zero async-mutex)
 *
 * Strategi inisialisasi (mengikuti arsitektur PSDM-PORTAL):
 * - PRODUCTION / EDGE (Cloudflare Workers) atau saat TURSO_DATABASE_URL tersedia:
 *   `createClient` dari `@libsql/client/web` + `drizzle(client, { schema })`
 *   dengan isolate-level cache keyed by `${url}:${authToken || ''}`.
 * - DEVELOPMENT / TEST LOKAL (Node.js tanpa TURSO_DATABASE_URL):
 *   Fallback dinamis `better-sqlite3` + `drizzle-orm/better-sqlite3` (hanya di-load
 *   di runtime Node.js via dynamic require agar tidak pernah masuk bundle Workers).
 *
 * ⚠️ TIDAK ADA credentials yang di-hardcode di file ini.
 */

import { createClient, type Client } from "@libsql/client/web";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "@/db/schema";

export type AppDatabase = LibSQLDatabase<typeof schema>;

let cachedLibSql: {
  key: string;
  client: Client;
  instance: AppDatabase;
} | null = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedLocalSqlite: { path: string; raw: any; instance: AppDatabase } | null =
  null;

function isCloudflareWorkersRuntime(): boolean {
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    typeof (globalThis as any).WebSocketPair !== "undefined" ||
    process.env.NEXT_RUNTIME === "edge"
  );
}

function resolveTursoConfig(): { url: string; authToken?: string } | null {
  const url =
    process.env.TURSO_DATABASE_URL ||
    (process.env.DATABASE_URL?.startsWith("libsql://") ||
    process.env.DATABASE_URL?.startsWith("https://")
      ? process.env.DATABASE_URL
      : undefined);

  if (!url) return null;
  return {
    url,
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  };
}

function getLocalSqliteConnection(): {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  raw: any;
  instance: AppDatabase;
} {
  const dbPath = (process.env.DATABASE_URL || "file:./psdm-db.db").replace(
    /^file:/,
    ""
  );

  if (cachedLocalSqlite && cachedLocalSqlite.path === dbPath) {
    return {
      raw: cachedLocalSqlite.raw,
      instance: cachedLocalSqlite.instance,
    };
  }

  // Dynamic require agar webpack/OpenNext TIDAK membundle better-sqlite3 ke Workers
  const req = eval("require") as NodeRequire;
  const Database = req("better-sqlite3");
  const { drizzle: drizzleSqlite } = req("drizzle-orm/better-sqlite3");

  const raw = new Database(dbPath);
  const instance = drizzleSqlite(raw, { schema }) as unknown as AppDatabase;
  cachedLocalSqlite = { path: dbPath, raw, instance };
  return { raw, instance };
}

/**
 * Mengembalikan instance Drizzle ORM yang edge-safe.
 * - Menggunakan `@libsql/client/web` dengan isolate-level cache bila Turso dikonfigurasi
 *   atau berjalan di production/Workers.
 * - Fallback otomatis ke `better-sqlite3` untuk dev/test lokal di Node.js.
 */
export function getDb(): AppDatabase {
  const turso = resolveTursoConfig();
  const isProdOrEdge =
    process.env.NODE_ENV === "production" || isCloudflareWorkersRuntime();

  if (turso || isProdOrEdge) {
    const url =
      turso?.url || "libsql://perisai-dev-psdm.aws-ap-northeast-1.turso.io";
    const authToken = turso?.authToken;

    if (!turso && isProdOrEdge) {
      console.warn(
        "[db] Peringatan: TURSO_DATABASE_URL tidak terdeteksi saat build time. Menggunakan fallback URL agar proses build tidak terhenti."
      );
    }

    const cacheKey = `${url}:${authToken || ""}`;
    if (cachedLibSql && cachedLibSql.key === cacheKey) {
      return cachedLibSql.instance;
    }

    const client = createClient({ url, authToken });
    const instance = drizzle(client, { schema });
    cachedLibSql = { key: cacheKey, client, instance };
    return instance;
  }

  return getLocalSqliteConnection().instance;
}

/**
 * Mengembalikan raw `@libsql/client/web` Client (untuk kebutuhan query raw jika diperlukan).
 * Mengembalikan null bila berjalan dalam mode SQLite lokal (better-sqlite3).
 */
export function getRawClient(): Client | null {
  const turso = resolveTursoConfig();
  if (!turso) return null;
  getDb();
  return cachedLibSql?.client ?? null;
}

/**
 * Proxy Drizzle DB agar consumer cukup mengimpor `db` secara statis
 * sementara inisialisasi & cache tetap lazy per runtime/env.
 */
export const db: AppDatabase = new Proxy({} as AppDatabase, {
  get(_target, prop) {
    const instance = getDb();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const val = (instance as any)[prop];
    if (typeof val === "function") {
      return val.bind(instance);
    }
    return val;
  },
});

export type SqlArg = string | number | bigint | boolean | null | undefined;

export interface ReadStatement {
  sql: string;
  args?: SqlArg[];
}

interface HranaValue {
  type: "null" | "integer" | "float" | "text" | "blob";
  value?: string | number;
  base64?: string;
}

function encodeHranaArg(v: SqlArg): HranaValue {
  if (v === null || v === undefined) {
    return { type: "null" };
  }
  if (typeof v === "boolean") {
    return { type: "integer", value: v ? "1" : "0" };
  }
  if (typeof v === "bigint") {
    return { type: "integer", value: v.toString() };
  }
  if (typeof v === "number") {
    if (Number.isInteger(v)) {
      return { type: "integer", value: String(v) };
    }
    return { type: "float", value: v };
  }
  return { type: "text", value: String(v) };
}

function decodeHranaValue(cell: HranaValue | null | undefined): unknown {
  if (!cell || cell.type === "null") return null;
  if (cell.type === "integer" || cell.type === "float") {
    return Number(cell.value);
  }
  if (cell.type === "text") {
    return cell.value !== undefined ? String(cell.value) : "";
  }
  if (cell.type === "blob") {
    return cell.base64 ?? cell.value ?? null;
  }
  return cell.value ?? null;
}

function getTursoHttpEndpoint(): { url: string; authToken?: string } | null {
  const turso = resolveTursoConfig();
  if (!turso) return null;

  const base = turso.url
    .replace(/^libsql:\/\//i, "https://")
    .replace(/\/+$/, "");
  return {
    url: `${base}/v2/pipeline`,
    authToken: turso.authToken,
  };
}

function normalizeLocalSqliteArg(v: SqlArg): string | number | bigint | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  return v;
}

/**
 * Eksekusi satu atau banyak query SELECT dalam SATU HTTP request pipeline ke Turso
 * (`POST /v2/pipeline`).
 *
 * Di lingkungan lokal SQLite (tanpa TURSO_DATABASE_URL), fallback otomatis ke
 * `better-sqlite3` `prepare().all()`.
 */
export async function batchRead(
  statements: ReadStatement[]
): Promise<Array<Array<Record<string, unknown>>>> {
  if (statements.length === 0) return [];

  const endpoint = getTursoHttpEndpoint();
  if (endpoint) {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (endpoint.authToken) {
      headers.Authorization = `Bearer ${endpoint.authToken}`;
    }

    const res = await fetch(endpoint.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        requests: [
          ...statements.map((stmt) => ({
            type: "execute",
            stmt: {
              sql: stmt.sql,
              ...(stmt.args && stmt.args.length > 0
                ? { args: stmt.args.map(encodeHranaArg) }
                : {}),
            },
          })),
          { type: "close" },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(
        `Turso pipeline HTTP ${res.status}: ${errBody.slice(0, 200)}`
      );
    }

    const payload = (await res.json()) as {
      results?: Array<{
        type: "ok" | "error";
        error?: { message?: string };
        response?: {
          type: string;
          result?: {
            cols?: Array<{ name?: string | null }>;
            rows?: HranaValue[][];
          };
        };
      }>;
    };

    const results = payload.results ?? [];
    const output: Array<Array<Record<string, unknown>>> = [];

    for (let i = 0; i < statements.length; i++) {
      const item = results[i];
      if (!item || item.type === "error") {
        throw new Error(
          item?.error?.message || `Turso pipeline query #${i} failed`
        );
      }
      const cols = item.response?.result?.cols ?? [];
      const rows = item.response?.result?.rows ?? [];
      output.push(
        rows.map((row) => {
          const obj: Record<string, unknown> = {};
          for (let c = 0; c < cols.length; c++) {
            const colName = cols[c]?.name ?? `col_${c}`;
            obj[colName] = decodeHranaValue(row[c]);
          }
          return obj;
        })
      );
    }

    return output;
  }

  // Fallback SQLite lokal (better-sqlite3)
  const { raw } = getLocalSqliteConnection();
  return statements.map((stmt) => {
    const args = (stmt.args ?? []).map(normalizeLocalSqliteArg);
    const prepared = raw.prepare(stmt.sql);
    return prepared.all(...args) as Array<Record<string, unknown>>;
  });
}

/**
 * Helper 1-statement read cepat melalui pipeline stateless.
 */
export async function queryRead<T = Record<string, unknown>>(
  sqlStr: string,
  args: SqlArg[] = []
): Promise<T[]> {
  const [rows] = await batchRead([{ sql: sqlStr, args }]);
  return (rows ?? []) as T[];
}

export * from "@/db/schema";
export default db;
