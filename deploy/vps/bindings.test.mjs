import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("VPS bindings migrate, persist and roll back failed SQLite transactions", async () => {
  const root = await mkdtemp(join(tmpdir(), "aghsan-bindings-"));
  process.env.AGHSAN_DATA_DIR = root;
  process.env.AGHSAN_MIGRATIONS_DIR = new URL("../../drizzle/", import.meta.url).pathname;
  try {
    const { env } = await import("./bindings.mjs");
    const db = env.DB;
    await db.prepare("SELECT id FROM users").all();
    await db.prepare("CREATE TABLE vps_test_names(name TEXT PRIMARY KEY)").run();
    const insert = db.prepare("INSERT INTO vps_test_names (name) VALUES (?)");
    await insert.bind("keep").run();
    await assert.rejects(db.batch([insert.bind("rollback"), insert.bind("keep")]));
    assert.equal(await db.prepare("SELECT name FROM vps_test_names WHERE name = ?").bind("rollback").first(), null);
    assert.equal(await db.prepare("SELECT name FROM vps_test_names WHERE name = ?").bind("keep").first("name"), "keep");
    const reloaded = (await import("./bindings.mjs?restart")).env.DB;
    assert.equal((await reloaded.prepare("SELECT name FROM vps_test_names").all()).results[0].name, "keep");

    const b = env.BUCKET;
    await b.put("backup/1", new Blob(["abcdef"]), { customMetadata: { filename: "sample.txt" } });
    await b.put("backup/2", "ghi");
    await b.put("../safety", "not a filesystem path");
    assert.equal((await b.head("backup/1")).size, 6);
    assert.equal((await b.head("backup/1")).customMetadata.filename, "sample.txt");
    assert.equal(await (await b.get("backup/1", { range: { offset: 1, length: 3 } })).text(), "bcd");
    const first = await b.list({prefix:"backup/",limit:1});
    assert.equal(first.truncated,true);
    assert.equal((await b.list({prefix:"backup/",cursor:first.cursor})).objects[0].key,"backup/2");
    await b.delete(["backup/1","backup/2"]);
    assert.equal(await b.head("backup/1"),null);
    assert.equal(await (await b.get("../safety")).text(),"not a filesystem path");
  } finally {
    await rm(root,{recursive:true,force:true});
  }
});
