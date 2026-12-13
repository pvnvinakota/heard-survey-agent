import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { InputError, readCSV, rowId } from "./input.ts";
import { local, type Analyzer } from "./batch.ts";
import type { Response, Source, Theme } from "./interpret.ts";

export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
type Job = {
  digest: string;
  total: number;
  done: number;
  revision: number;
  reviewed: number;
  selected: string;
  mode: string;
};
export const batchSize = 25;

export function openStore(folder = ".eve/heard") {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(folder + "/review.sqlite");
  db.exec("PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON");
  db.exec(
    "CREATE TABLE IF NOT EXISTS opened(sid TEXT, id TEXT, stamp TEXT, PRIMARY KEY(sid,id)); CREATE TABLE IF NOT EXISTS settings(sid TEXT, key TEXT, value TEXT, PRIMARY KEY(sid,key))",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS jobs (sid TEXT PRIMARY KEY, digest TEXT, total INTEGER, done INTEGER DEFAULT 0, revision INTEGER DEFAULT 0, reviewed INTEGER DEFAULT 0, selected TEXT DEFAULT '', mode TEXT)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS responses (sid TEXT, n INTEGER, source TEXT, reading TEXT, PRIMARY KEY(sid,n))",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS viewers (sid TEXT PRIMARY KEY, receipt TEXT)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS releases (owner TEXT PRIMARY KEY, receipt TEXT UNIQUE, body TEXT)",
  );
  return db;
}

export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export class Survey {
  db: DatabaseSync;
  sid: string;
  constructor(db: DatabaseSync, session: string) {
    this.db = db;
    this.sid = hash(session);
  }
  job() {
    return this.db.prepare("SELECT * FROM jobs WHERE sid=?").get(this.sid) as
      Job | undefined;
  }
  get(key: string) {
    return String(
      this.db
        .prepare("SELECT value FROM settings WHERE sid=? AND key=?")
        .get(this.sid, key)?.value ?? "",
    );
  }
  set(key: string, value: string) {
    this.db
      .prepare("INSERT OR REPLACE INTO settings VALUES(?,?,?)")
      .run(this.sid, key, value);
  }
  seen() {
    return new Set(
      this.db
        .prepare("SELECT id FROM opened WHERE sid=?")
        .all(this.sid)
        .map((r) => String(r.id)),
    );
  }
  mark(row: Response) {
    this.db
      .prepare("INSERT OR REPLACE INTO opened VALUES(?,?,?)")
      .run(this.sid, row.id, new Date().toISOString());
  }
  erase() {
    return transaction(this.db, () => {
      if (!this.job()) throw new InputError("No survey to delete.");
      for (const table of ["jobs", "responses", "settings", "opened"])
        this.db.prepare("DELETE FROM " + table + " WHERE sid=?").run(this.sid);
      this.db.prepare("DELETE FROM releases WHERE owner=?").run(this.sid);
      return "Deleted this survey, its review log and local copy. Reader access revoked. Source files and Eve history remain. See the README for cleanup.";
    });
  }
  rows(): Response[] {
    return this.db
      .prepare(
        "SELECT reading FROM responses WHERE sid=? AND reading IS NOT NULL ORDER BY n",
      )
      .all(this.sid)
      .map((row) => JSON.parse(String(row.reading)));
  }
  ingest(csv: string, mode: string) {
    const digest = hash(csv);
    const rows = readCSV(csv);
    transaction(this.db, () => {
      const existing = this.job();
      if (existing) {
        if (existing.digest !== digest)
          throw new InputError(
            "This session already owns a different survey. Use /new for another CSV.",
          );
        return;
      }
      this.db
        .prepare("INSERT INTO jobs(sid,digest,total,mode) VALUES(?,?,?,?)")
        .run(this.sid, digest, rows.length, mode);
      const insert = this.db.prepare(
        "INSERT INTO responses(sid,n,source) VALUES(?,?,?)",
      );
      rows.forEach((r, i) => insert.run(this.sid, i + 1, JSON.stringify(r)));
    });
  }
  // The cursor and all results in its range commit together. Never hold a lock across inference.
  async resume(analyze: Analyzer = local, limit = 400) {
    const start = this.job()!;
    const end = Math.min(start.total, start.done + limit);
    let failed = "";
    while (true) {
      const job = this.job()!;
      if (job.done >= end) break;
      const batch: Source[] = this.db
        .prepare(
          "SELECT source FROM responses WHERE sid=? AND n>? AND n<=? ORDER BY n LIMIT ?",
        )
        .all(this.sid, job.done, end, batchSize)
        .map((r) => JSON.parse(String(r.source)));
      try {
        const readings = await analyze(batch);
        if (
          !batch.length ||
          readings.length !== batch.length ||
          readings.some((r, i) => r.id !== batch[i].id)
        )
          throw new Error("Incomplete batch");
        transaction(this.db, () => {
          if (this.job()!.done !== job.done) return;
          const write = this.db.prepare(
            "UPDATE responses SET reading=? WHERE sid=? AND n=?",
          );
          readings.forEach((r, i) =>
            write.run(JSON.stringify(r), this.sid, job.done + i + 1),
          );
          this.db
            .prepare("UPDATE jobs SET done=done+? WHERE sid=?")
            .run(batch.length, this.sid);
        });
      } catch {
        failed =
          "Batch " +
          rowId(job.done + 1) +
          "–" +
          rowId(job.done + batch.length) +
          " failed. No partial results from this batch. Check the file and available storage. Type retry to resume from the first uncommitted row.";
        break;
      }
    }
    return failed;
  }
  revise(row?: Response, selected?: Theme[]) {
    if (row) {
      this.db
        .prepare("DELETE FROM opened WHERE sid=? AND id=?")
        .run(this.sid, row.id);
      this.set("quotes", "");
      this.set("offered", "");
      this.db
        .prepare("UPDATE responses SET reading=? WHERE sid=? AND n=?")
        .run(JSON.stringify(row), this.sid, Number(row.id.slice(1)));
    }
    this.db
      .prepare(
        "UPDATE jobs SET revision=revision+1, selected=COALESCE(?,selected), reviewed=CASE WHEN ? THEN 0 ELSE reviewed END WHERE sid=?",
      )
      .run(selected?.join(",") ?? null, row ? 1 : 0, this.sid);
    this.db.prepare("DELETE FROM releases WHERE owner=?").run(this.sid);
  }
  progress() {
    const j = this.job()!;
    return [
      j.done + "/" + j.total + " responses processed (" + j.mode + ").",
      j.done
        ? "Completed " + rowId(1) + "–" + rowId(j.done) + "."
        : "None completed.",
      j.done < j.total
        ? "Pending " +
          rowId(j.done + 1) +
          "–" +
          rowId(j.total) +
          ". Type retry to resume."
        : "All rows accounted for.",
    ].join(" ");
  }
}
