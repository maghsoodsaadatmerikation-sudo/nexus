// Local workerd/Miniflare integration; no account, credentials or remote bindings.
import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join, dirname} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {createRequire} from "node:module";

const root = dirname(fileURLToPath(import.meta.url));
const require = createRequire(pathToFileURL(join(process.env.MERIKATION_TEST_DEPS, "package.json")));
const {Miniflare} = require("miniflare");
const NAME = "merikation-pilot-quota-v1";

function start(persist) {
  return new Miniflare({
    name: "merikation-quota-local",
    modules: [
      {type:"ESModule", path:join(root,"worker.mjs")},
      {type:"ESModule", path:join(root,"quota.mjs")}
    ],
    modulesRoot: root,
    compatibilityDate: "2026-07-30",
    durableObjects: {PILOT_QUOTA: {className:"PilotQuota", useSQLite:true}},
    durableObjectsPersist: persist,
    cf: false
  });
}

async function stub(mf) {
  const ns = await mf.getDurableObjectNamespace("PILOT_QUOTA");
  return ns.getByName(NAME);
}

// Miniflare exposes RPC objects as proxies, not plain Node objects.
async function assertStatus(result, remaining, closed) {
  assert.equal(await result.remaining, remaining);
  assert.equal(await result.closed, closed);
}

test("actual local Worker runtime: public HTTP denied, atomic cap survives runtime restart", async () => {
  const dir = await mkdtemp(join(tmpdir(),"merikation-do-"));
  let mf;
  try {
    mf = start(dir);
    for (const pathname of ["/", "/initialize", "/reserve", "/suspend"]) {
      const response = await mf.dispatchFetch("http://localhost"+pathname,{method:"POST"});
      assert.equal(response.status,404);
      assert.equal(response.headers.get("cache-control"),"no-store");
    }
    const a = await stub(mf);
    await assertStatus(await a.status(), 0, true);
    assert.equal(await a.reserve(),false);
    await assertStatus(await a.initialize(), 8, false);
    // Requests compete for the same object; at most eight can be admitted.
    const results = await Promise.all(Array.from({length:12}, () => a.reserve()));
    assert.equal(results.filter(x=>x===true).length,8);
    await assertStatus(await a.status(), 0, true);
    await mf.dispose(); mf = undefined;
    mf = start(dir);
    const reopened = await stub(mf);
    await assertStatus(await reopened.status(), 0, true);
    await assertStatus(await reopened.initialize(), 0, true);
    assert.equal(await reopened.reserve(),false);
  } finally {
    await mf?.dispose();
    await rm(dir,{recursive:true,force:true});
  }
});

test("persistent suspension across runtime restart",async()=>{
  const dir = await mkdtemp(join(tmpdir(),"merikation-suspend-"));
  let mf;
  try {
    mf = start(dir);
    const a = await stub(mf);
    await a.initialize();
    assert.equal(await a.reserve(),true);
    await assertStatus(await a.suspend(), 0, true);
    await mf.dispose(); mf=undefined;
    mf=start(dir);
    const reopened=await stub(mf);
    await assertStatus(await reopened.status(), 0, true);
    assert.equal(await reopened.reserve(),false);
  } finally {
    await mf?.dispose();
    await rm(dir,{recursive:true,force:true});
  }
});
