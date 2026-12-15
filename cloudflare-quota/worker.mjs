import { DurableObject } from "cloudflare:workers";
import { Quota } from "./quota.mjs";

// Internal binding only. No public quota or model endpoint in this candidate.
export class PilotQuota extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.quota = new Quota(ctx.storage.sql);
  }
  initialize() { return this.quota.initialize(); }
  status() { return this.quota.status(); }
  reserve() { return this.quota.reserve(); }
  suspend() { return this.quota.suspend(); }
}

export default {
  fetch() { return new Response("Not found", {status:404, headers:{"Cache-Control":"no-store"}}); }
};
