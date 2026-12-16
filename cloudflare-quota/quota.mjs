// Isolated lifetime pilot counter; never a billing receipt or daily quota.
export const LIMIT = 8;
const CLOSED = Object.freeze({remaining: 0, closed: true});
export class Quota {
  constructor(sql) {
    this.sql = sql;
  }
  // Explicit initialization only, never on a reserve or status call.
  // This method must remain inaccessible from public HTTP.
  initialize() {
    this.sql.exec(`CREATE TABLE IF NOT EXISTS pilot (
      id INTEGER PRIMARY KEY CHECK(id=1),
      attempts INTEGER NOT NULL CHECK(attempts BETWEEN 0 AND 8),
      suspended INTEGER NOT NULL CHECK(suspended IN (0,1))
    ) STRICT`);
    this.sql.exec("INSERT OR IGNORE INTO pilot VALUES(1,0,0)");
    return this.status();
  }
  status() {
    try {
      const rows = this.sql.exec("SELECT attempts,suspended FROM pilot WHERE id=1").toArray();
      if (rows.length !== 1) return CLOSED;
      const {attempts, suspended} = rows[0];
      if (!Number.isInteger(attempts) || attempts < 0 || attempts > LIMIT || ![0,1].includes(suspended)) return CLOSED;
      return {remaining: suspended ? 0 : LIMIT-attempts, closed: Boolean(suspended || attempts === LIMIT)};
    } catch { return CLOSED; }
  }
  reserve() {
    try {
      // Atomic conditional write: one object, one row, no race between reads and writes.
      const rows = this.sql.exec("UPDATE pilot SET attempts=attempts+1 WHERE id=1 AND suspended=0 AND attempts BETWEEN 0 AND 7 RETURNING attempts").toArray();
      return rows.length === 1 && Number.isInteger(rows[0].attempts) && rows[0].attempts >= 1 && rows[0].attempts <= LIMIT;
    } catch { return false; }
  }
  suspend() {
    // No reset or refund operation. Storage failures must be surfaced, not ignored.
    const rows = this.sql.exec("UPDATE pilot SET suspended=1 WHERE id=1 RETURNING suspended").toArray();
    if (rows.length !== 1 || rows[0].suspended !== 1) throw Error("quota storage unavailable");
    return this.status();
  }
}
