import { local, assisted } from "./batch.ts";
import { fileCSV, InputError } from "./input.ts";
import {
  review,
  themeReport,
  evidence,
  inspect,
  coverage,
  correct,
  keys,
} from "./report.ts";
import { openStore, Survey, transaction } from "./store.ts";
import { publicRequest } from "./audience.ts";
import { publicCopy } from "./release.ts";

const help =
  "Type help for commands. Start with demo or load filename.csv. In an HR session try review, themes, inspect R0005 or status.";
export async function withSurvey(
  id: string,
  fn: (s: Survey) => Promise<string> | string,
  publicOnly = false,
) {
  const db = openStore();
  try {
    const s = new Survey(db, id);
    if (db.prepare("SELECT 1 FROM viewers WHERE sid=?").get(s.sid))
      return publicCopy(s);
    return await fn(s);
  } catch (e) {
    if (e instanceof InputError && !publicOnly)
      return "Private HR · " + e.message;
    return "Request unavailable. Nothing shared.";
  } finally {
    db.close();
  }
}

export async function privateChat(s: Survey, command: string, csv?: string) {
  const cmd = command.trim();
  if (publicRequest(cmd)) return publicCopy(s);
  const load =
    /^(?:load|import|analy[sz]e|read) (?:fixtures\/)?([\w.-]+\.csv)$/i.exec(
      cmd,
    );
  if (csv !== undefined || /^demo$/i.test(cmd) || load) {
    s.ingest(
      csv ?? fileCSV(load?.[1] ?? "sample.csv"),
      process.env.HEARD_AI === "1" ? "assisted" : "local",
    );
  } else if (/^(?:help|hi|hello)$/i.test(cmd)) return help;
  else if (!s.job()) return "No survey loaded. " + help;
  const job = s.job()!;
  if (
    csv !== undefined ||
    /^(demo|retry|continue|resume)$/i.test(cmd) ||
    load
  ) {
    const ai = job.mode === "assisted";
    if (ai && process.env.HEARD_AI !== "1")
      return "Assisted import paused. " + s.progress();
    const failed = await s.resume(ai ? assisted : local, ai ? 25 : 400);
    return [failed, review(s, s.rows())].filter(Boolean).join("\n\n");
  }
  const rows = s.rows();
  const page = /^(?:review|private review|queue)(?: (\d+))?$/i.exec(cmd);
  if (page) return review(s, rows, Number(page[1] ?? 1));
  if (/^status$/i.test(cmd)) return coverage(s, rows);
  if (
    /^(?:themes|show (?:me )?(?:the )?themes|what are the (?:main |top )?themes\??)$/i.test(
      cmd,
    )
  )
    return themeReport(s, rows);
  const why = /^(?:why|evidence) ([a-z]+)(?: ([1-9]\d*))?$/i.exec(cmd);
  if (why) return evidence(rows, keys(why[1])[0], Number(why[2] ?? 1));
  const peek = /^(?:inspect|show|original|why) (R\d{4,5})$/i.exec(cmd);
  const change =
    /^(group|correct) (R\d{4,5}) ([a-z, -]+?)(?:\s*\|\s*(.{1,600}))?$/i.exec(
      cmd,
    );
  if (peek || change) {
    const row = rows.find(
      (r) => r.id === (peek?.[1] ?? change?.[2])?.toUpperCase(),
    );
    if (!row) throw new InputError("No processed response with that ID.");
    if (!change) return inspect(row);
    if (job.done !== job.total)
      throw new InputError("Finish processing before correcting rows.");
    if ((change[1].toLowerCase() === "correct") !== !!change[4])
      throw new InputError(
        "Use group ID keys or correct ID keys | verified translation.",
      );
    const tags = change[3].trim() === "-" ? [] : keys(change[3]);
    const edited = correct(row, tags, change[4]);
    transaction(s.db, () => s.revise(edited));
    return (
      (change[4] ? "HR rendering and grouping saved." : "HR grouping saved.") +
      " Check the evidence with inspect " +
      row.id +
      "." +
      "\n\nCounts recalculated. Old drafts and approval withdrawn. Check review and type reviewed. Then use draft to recalculate the previous selection or choose topics again.\n\n" +
      themeReport(s, s.rows())
    );
  }
  if (/^reviewed$/i.test(cmd)) {
    if (job.done !== job.total)
      throw new InputError("Processing incomplete. " + s.progress());
    s.db.prepare("UPDATE jobs SET reviewed=1 WHERE sid=?").run(s.sid);
    return (
      "Private review acknowledged by HR. No escalation made.\n\n" +
      themeReport(s, rows)
    );
  }
  return help;
}
