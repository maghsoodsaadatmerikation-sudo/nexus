import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {mkdtempSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Quota} from "./quota.mjs";

function adapter(db) {
  return {exec: (sql) => {const rows = db.prepare(sql).all(); return {toArray: () => rows};}};
}
test("no auto initialization or reservation on missing state", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const q = new Quota(adapter(db));
    assert.deepEqual(q.status(), {remaining:0, closed:true});
    assert.equal(q.reserve(), false);
    assert.throws(() => q.suspend());
    assert.deepEqual(q.initialize(), {remaining:8, closed:false});
  } finally {db.close();}
});
test("atomic reservations survive reopen; initialization cannot refill", () => {
  const dir = mkdtempSync(join(tmpdir(), "quota-"));
  const path = join(dir, "quota.sqlite");
  let a, b;
  try {
    a = new DatabaseSync(path);
    const q = new Quota(adapter(a));
    q.initialize();
    b = new DatabaseSync(path);
    const other = new Quota(adapter(b));
    for (let i=0;i<8;i++) assert.equal((i%2 ? q : other).reserve(), true);
    assert.equal(q.reserve(), false);
    a.close(); a = undefined;
    b.close(); b = undefined;
    a = new DatabaseSync(path);
    const reopened = new Quota(adapter(a));
    assert.deepEqual(reopened.initialize(), {remaining:0, closed:true});
    assert.equal(reopened.reserve(), false);
  } finally {a?.close(); b?.close(); rmSync(dir,{recursive:true,force:true});}
});
test("suspension survives new object and initialization", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const q = new Quota(adapter(db));
    q.initialize(); q.reserve(); q.suspend();
    const again = new Quota(adapter(db));
    assert.deepEqual(again.initialize(), {remaining:0, closed:true});
    assert.equal(again.reserve(), false);
  } finally {db.close();}
});
test("storage failure closes quota", () => {
  const q = new Quota({exec(){throw Error("unavailable");}});
  assert.equal(q.reserve(),false);
  assert.deepEqual(q.status(),{remaining:0,closed:true});
  assert.throws(()=>q.suspend());
});
