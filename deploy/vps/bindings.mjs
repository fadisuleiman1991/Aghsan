// Used only by the VPS build. The Cloudflare deployment keeps its own bindings.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { open, readdir, rename, rm, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";

function sqliteAt(file, migrations) {
  const sqlite = new DatabaseSync(file);
  sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
  const transaction = fn => {
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      sqlite.exec("COMMIT");
      return result;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  };
  transaction(() => {
    sqlite.exec("CREATE TABLE IF NOT EXISTS vps_schema_migrations (name TEXT PRIMARY KEY)");
    const applied = sqlite.prepare("SELECT name FROM vps_schema_migrations WHERE name = ?");
    const mark = sqlite.prepare("INSERT INTO vps_schema_migrations (name) VALUES (?)");
    for (const name of readdirSync(migrations).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort()) {
      if (applied.get(name)) continue;
      sqlite.exec(readFileSync(join(migrations, name), "utf8"));
      mark.run(name);
    }
  });
  const runners = new WeakMap();
  const prepare = (sql, args = []) => {
    const statement = sqlite.prepare(sql);
    const execute = () => {
      if (/^\s*(SELECT|PRAGMA|EXPLAIN)\b/i.test(sql)) {
        return { success: true, results: statement.all(...args), meta: { changes: 0 } };
      }
      const result = statement.run(...args);
      return { success: true, results: [], meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } };
    };
    const wrapped = {
      bind: (...values) => prepare(sql, values),
      first: async (column) => {
        const row = statement.get(...args);
        return (column === undefined ? row : row?.[column]) ?? null;
      },
      all: async () => ({ success: true, results: statement.all(...args), meta: { changes: 0 } }),
      run: async () => execute(),
    };
    runners.set(wrapped, execute);
    return wrapped;
  };
  return {
    prepare,
    async batch(statements) {
      return transaction(() => statements.map(statement => {
        const run = runners.get(statement);
        if (!run) throw new TypeError("Statement belongs to another database");
        return run();
      }));
    },
  };
}

function diskBucket(root) {
  const fileFor = key => join(root, createHash("sha256").update(String(key)).digest("hex"));
  async function inspect(file) {
    let fh;
    try {
      fh = await open(file, "r");
      const sizeHeader = Buffer.alloc(4);
      const headerRead = await fh.read(sizeHeader, 0, 4, 0);
      if (headerRead.bytesRead !== 4) throw Error("Truncated object header");
      const headerBytes = sizeHeader.readUInt32BE();
      if (headerBytes < 2 || headerBytes > 65536) throw Error("Invalid object header");
      const header = Buffer.alloc(headerBytes);
      const headerBody = await fh.read(header, 0, headerBytes, 4);
      if (headerBody.bytesRead !== headerBytes) throw Error("Truncated object metadata");
      const meta = JSON.parse(header.toString("utf8"));
      const offset = 4 + headerBytes;
      return { fh, offset, meta: { ...meta, size: (await fh.stat()).size - offset } };
    } catch (error) {
      await fh?.close();
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }
  async function head(file) {
    const item = await inspect(file);
    if (!item) return null;
    await item.fh.close();
    return item.meta;
  }
  return {
    async put(key, value, options = {}) {
      const bytes = typeof value === "string" ? Buffer.from(value)
        : value instanceof ArrayBuffer ? Buffer.from(value)
        : ArrayBuffer.isView(value) ? Buffer.from(value.buffer, value.byteOffset, value.byteLength)
        : Buffer.from(await value.arrayBuffer());
      const meta = { key, customMetadata: options.customMetadata, httpMetadata: options.httpMetadata,
        uploaded: new Date().toISOString() };
      const json = Buffer.from(JSON.stringify(meta));
      if (json.length > 65536) throw Error("Object metadata too large");
      const size = Buffer.alloc(4);
      size.writeUInt32BE(json.length);
      const tmp = join(root, "." + randomUUID());
      try {
        await writeFile(tmp, Buffer.concat([size, json, bytes]), { mode: 0o600, flag: "wx" });
        await rename(tmp, fileFor(key));
      } finally {
        await rm(tmp, { force: true });
      }
      return { ...meta, size: bytes.length };
    },
    head: key => head(fileFor(key)),
    async get(key, options = {}) {
      const item = await inspect(fileFor(key));
      if (!item) return null;
      const start = options.range?.offset ?? 0;
      const length = options.range?.length ?? item.meta.size - start;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) || start < 0 ||
          length < 0 || start + length > item.meta.size) {
        await item.fh.close();
        throw new RangeError("Invalid byte range");
      }
      const body = length
        ? Readable.toWeb(item.fh.createReadStream({start: item.offset + start, end: item.offset + start + length - 1}))
        : (await item.fh.close(), new Blob().stream());
      const read = () => new Response(body);
      return { ...item.meta, body, text: () => read().text(), arrayBuffer: () => read().arrayBuffer() };
    },
    async list({ prefix = "", cursor = "", limit = 1000 } = {}) {
      const objects = [];
      for (const file of await readdir(root)) {
        if (!/^[a-f0-9]{64}$/.test(file)) continue;
        const meta = await head(join(root, file));
        if (meta?.key.startsWith(prefix) && meta.key > cursor) objects.push(meta);
      }
      objects.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
      const page = objects.slice(0, limit);
      return { objects: page, truncated: objects.length > page.length, cursor: page.at(-1)?.key };
    },
    async delete(keys) {
      for (const key of Array.isArray(keys) ? keys : [keys]) await rm(fileFor(key), { force: true });
    },
  };
}

let db, bucket;
const root = () => resolve(process.env.AGHSAN_DATA_DIR || "/data");
export const env = {
  ...process.env,
  get DB() {
    const dir = root();
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    return db ??= sqliteAt(join(dir, "aghsan.sqlite"), resolve(process.env.AGHSAN_MIGRATIONS_DIR || "drizzle"));
  },
  get BUCKET() {
    const dir = join(root(), "objects");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    return bucket ??= diskBucket(dir);
  },
};

export function checkStartup() {
  const required = ["AUTH_PEPPER", "ADMIN_EMAIL", "ADMIN_PASSWORD_SALT", "ADMIN_PASSWORD_HASH"];
  const missing = required.filter(key => !env[key]);
  if (missing.length) throw Error("Missing required VPS settings: " + missing.join(", "));
  if (!/^[a-f0-9]{64}$/i.test(env.ADMIN_PASSWORD_HASH) || env.ADMIN_PASSWORD_SALT.length < 32 || env.AUTH_PEPPER.length < 32) {
    throw Error("Invalid VPS auth settings; generate fresh settings with deploy/vps/bootstrap-secrets.mjs.");
  }
  void env.DB;
  void env.BUCKET;
}
