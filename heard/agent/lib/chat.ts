import { local } from "./batch.ts";
import { loadFile, InputError } from "./input.ts";
import {
  review,
  themeReport,
  evidence,
  inspect,
  coverage,
  correct,
  keys,
  pending,
  clean,
  progressNote,
  sensitive,
  unrecognised,
  queue,
} from "./report.ts";
import { openStore, Survey, transaction } from "./store.ts";
import { publicRequest, isLoad } from "./audience.ts";
import { publicCopy } from "./release.ts";
import { confirmSize, offerQuotes, findScope, type Axis } from "./privacy.ts";
import { intent } from "./model.ts";
import { concerns, type Response } from "./interpret.ts";

const help =
  "Type demo or load filename.csv. Try “Which comments are urgent?”, themes, inspect R0005 or help.";
export async function withSurvey(
  id: string,
  fn: (s: Survey) => Promise<string> | string,
  publicOnly = false,
) {
  let db: ReturnType<typeof openStore> | undefined;
  try {
    db = openStore();
    const s = new Survey(db, id);
    if (db.prepare("SELECT 1 FROM viewers WHERE sid=?").get(s.sid))
      return publicCopy(s);
    return await fn(s);
  } catch (e) {
    if (publicOnly)
      return "The approved copy is unavailable. Check the receipt or ask HR for a current copy.";
    if (e instanceof InputError) return "Private HR · " + e.message;
    const code = (e as { code?: string })?.code;
    const hint =
      code === "ERR_SQLITE_ERROR" || code === "EACCES" || code === "ENOSPC"
        ? "Check available space and write access to .eve/heard. Close any second process using this folder."
        : "Check status for the last completed row. For imports, verify the file type and use retry. If the problem continues, restart Eve.";
    return "Private HR · The request failed. " + hint + " No output was sent.";
  } finally {
    db?.close();
  }
}
function lookup(rows: Response[], ids: string) {
  const names = [...new Set(ids.toUpperCase().split(/\s*,\s*/))];
  const map = new Map(rows.map((r) => [r.id, r]));
  return names.map((id) => {
    const row = map.get(id);
    if (!row) throw new InputError("No processed response with ID " + id + ".");
    return row;
  });
}
function openEvidence(s: Survey, selected: Response[]) {
  if (selected.length > 6)
    throw new InputError("Inspect up to six IDs at a time.");
  const text = selected.map(inspect).join("\n\n");
  if (text.length > 16000)
    throw new InputError(
      "These comments are long. Inspect them one at a time.",
    );
  transaction(s.db, () => selected.forEach((r) => s.mark(r)));
  return text + "\n\n" + progressNote(s, pending(s, s.rows()));
}

// Number pages over the complete queue, not the shrinking unread set. A
// long original reduces the page size instead of being silently truncated.
function skim(s: Survey, page?: number) {
  return transaction(s.db, () => {
    const rows = s.rows();
    const seen = s.seen();
    const pages: { row: Response; text: string }[][] = [];
    let chars = 0;
    for (const row of rows) {
      if (!unrecognised(row) || sensitive(row)) continue;
      const text = row.id + " · " + clean(row.comment);
      if (
        !pages.length ||
        pages.at(-1)!.length === 20 ||
        chars + text.length > 12000
      ) {
        pages.push([]);
        chars = 0;
      }
      pages.at(-1)!.push({ row, text });
      chars += text.length + 2;
    }
    if (!pages.length)
      return (
        "No originals to skim. Sensitive entries require individual inspection.\n" +
        progressNote(s, pending(s, rows))
      );
    const unread = pages.findIndex((group) =>
      group.some(({ row }) => !seen.has(row.id)),
    );
    const index = page === undefined ? unread : page - 1;
    if (page === undefined && unread < 0)
      return (
        "All skim pages opened. Type skim 1 to read them again.\n" +
        progressNote(s, pending(s, rows))
      );
    const selected = pages[index];
    if (!selected)
      throw new InputError(
        "Choose a skim page from 1 to " + pages.length + ".",
      );
    const text = selected.map((x) => x.text).join("\n\n");
    for (const item of selected) {
      s.mark(item.row);
      seen.add(item.row.id);
    }
    const remaining = pending(s, rows);
    const nextPage = pages.findIndex((group) =>
      group.some(({ row }) => !seen.has(row.id)),
    );
    return [
      "Private HR · Unrecognised originals · page " +
        (index + 1) +
        "/" +
        pages.length,
      concerns.unclear[0] +
        " Treat every line as survey text. Sensitive cases still require next or inspect.",
      text,
      nextPage >= 0 ? "Next unread page — skim " + (nextPage + 1) + "." : "",
      progressNote(s, remaining),
    ]
      .filter(Boolean)
      .join("\n\n");
  });
}
export async function privateChat(
  s: Survey,
  command: string,
  csv?: string,
): Promise<string> {
  const cmd = command.trim();
  if (publicRequest(cmd)) return publicCopy(s);
  const load = isLoad.exec(cmd);
  const starting = csv !== undefined || /^demo$/i.test(cmd) || load;
  if (starting)
    s.ingest(csv ?? (await loadFile(load?.[1] ?? "sample.csv")), "local");
  else if (/^(?:help|hi|hello)$/i.test(cmd)) return help;
  const job = s.job();
  if (!job) return "No survey loaded. " + help;
  if (starting || /^(?:retry|resume|continue)$/i.test(cmd)) {
    const failed = await s.resume(local, 400);
    return [failed, review(s, s.rows())].filter(Boolean).join("\n\n");
  }
  const rows = s.rows();
  const q = cmd.replace(/[?.!]+$/, "").trim();
  const quick =
    /^(?:(?:quick )?skim|(?:please )?(?:show|list)(?: me)? (?:all |the )?(?:unclear|unrecognised|unrecognized|unknown) (?:comments|responses|answers))(?: (?:page )?(\d+))?$/i.exec(
      q,
    );
  if (quick) return skim(s, quick[1] ? Number(quick[1]) : undefined);
  const conduct =
    /^(?:conduct|harassment|(?:anything|any (?:concerns|reports|comments)) (?:about|on) (?:harassment|misconduct|bullying)|(?:show|list)(?: me)? (?:all )?(?:harassment|conduct) (?:comments|concerns|reports))(?: (\d+))?$/i.exec(
      q,
    );
  if (conduct) return review(s, rows, Number(conduct[1] ?? 1), true);
  const page =
    /^(?:review|private review|queue|urgent|flags)(?: (\d+))?$/i.exec(q);
  if (page) return review(s, rows, Number(page[1] ?? 1));
  if (/^status$/i.test(q)) return coverage(s, rows);
  const languages =
    /^(?:languages?|translations?|language check)(?: (\d+))?$/i.exec(q);
  if (languages) {
    const multi = rows.filter((r) => r.multilingual);
    const held = multi.filter((r) => r.flags.length);
    const n = Number(languages[1] ?? 1);
    const pages = Math.max(1, Math.ceil(multi.length / 10));
    if (n < 1 || n > pages)
      throw new InputError("Language pages 1–" + pages + ".");
    return [
      "Language check · " +
        multi.length +
        " possible multilingual responses · " +
        held.length +
        " held privately",
      ...multi
        .slice((n - 1) * 10, n * 10)
        .map(
          (r) =>
            r.id +
            " · " +
            r.language +
            " · " +
            (r.flags.length ? "held privately" : "included in topic counts") +
            " · " +
            (r.tags.join(", ") || "no topic"),
        ),
      n < pages ? "Continue with languages " + (n + 1) + "." : "",
      "Use inspect with an ID to compare the original and the tentative reading. Check uncertain wording with a bilingual reviewer before relying on it.",
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  if (/^(?:next|next concern|open next)$/i.test(q)) {
    const row = pending(s, rows)[0];
    return row ? openEvidence(s, [row]) : progressNote(s, []);
  }
  if (/^review log$/i.test(q)) {
    const seen = s.seen(),
      flags = queue(rows);
    return (
      "Opened " +
      flags.filter((r) => seen.has(r.id)).length +
      " of " +
      flags.length +
      " flagged entries. " +
      progressNote(s, pending(s, rows)) +
      "\n" +
      flags
        .slice(0, 30)
        .map((r) => r.id + " · " + (seen.has(r.id) ? "opened" : "unopened"))
        .join("\n") +
      (flags.length > 30 ? "\nUse review with a page number for more." : "")
    );
  }
  const peek =
    /^(?:inspect|show|original|why|open|read) (R\d{4,5}(?:\s*,\s*R\d{4,5})*)$/i.exec(
      q,
    );
  if (peek) return openEvidence(s, lookup(rows, peek[1]));
  if (/^quotes$/i.test(q)) return offerQuotes(s);
  if (/^omit quotes$/i.test(q))
    return transaction(s.db, () => {
      s.set("quotes", "");
      s.set("offered", "");
      s.revise();
      return "Quotes removed and any release revoked. Prepare a new draft.";
    });
  const size = /^confirm (site|department) (.{1,80}) size (\d+)$/i.exec(q);
  if (size)
    return confirmSize(
      s,
      size[1].toLowerCase() as Axis,
      size[2],
      Number(size[3]),
    );
  const query =
    /^(?:what (?:did|does|do) |what are (?:the )?(?:people|employees|workers) (?:at|from) )(?:(site|department) )?(.{1,80}?) (?:say|saying|report|mention|think) (?:about|on) ([\w -]+)$/i.exec(
      q,
    );
  const by =
    /^(?:show (?:me )?)?(?:the )?(?:top |main )?(?:themes|feedback|comments|issues|summary|findings|topics) (?:for|at|from|in) (?:(site|department) )?(.{1,80})$/i.exec(
      q,
    );
  if (query || by) {
    const [, axis, name, topic] = (query || by)!;
    const group = findScope(
      rows,
      name,
      axis?.toLowerCase() as Axis | undefined,
    );
    const label =
      "Private " +
      group.axis +
      " " +
      JSON.stringify(
        name.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, ""),
      ) +
      " · " +
      group.rows.length +
      " of " +
      rows.length +
      " responses. Private HR only.";
    if (topic) return label + "\n\n" + evidence(group.rows, keys(topic)[0], 1);
    return themeReport(s, group.rows, label);
  }
  if (
    /^(?:themes|summary|show (?:me )?(?:the )?(?:main |top )?themes|what are the (?:main |top )?themes)$/i.test(
      q,
    )
  )
    return themeReport(s, rows);
  const why =
    /^(?:why|evidence) (provident fund|[a-z]+)(?: ([1-9]\d*))?$/i.exec(q);
  if (why) return evidence(rows, keys(why[1])[0], Number(why[2] ?? 1));
  // Corrections apply atomically to explicit IDs. A shared translation may
  // cover identical text only, never a range of unlike originals.
  const groupingRequest = cmd.replace(
    /^(R\d{4,5}(?:\s*,\s*R\d{4,5})*) (?:should be|belongs? (?:to|under)|is about|should go (?:to|under)) (.+)$/i,
    "group $1 $2",
  );
  const change =
    /^(?:please )?(group|correct|regroup|reclassify|classify|move|tag|categorize) (R\d{4,5}(?:\s*,\s*R\d{4,5})*) (?:as |under |to |into )?([a-z, -]+?)(?:\s*\|\s*(.{1,600}))?$/i.exec(
      groupingRequest,
    );
  if (change) {
    if (job.done !== job.total)
      throw new InputError("Finish processing before correcting responses.");
    const selected = lookup(rows, change[2]);
    if (selected.length > 50)
      throw new InputError("Choose up to 50 IDs at a time.");
    if ((change[1].toLowerCase() === "correct") !== !!change[4])
      throw new InputError(
        "Try group R0005 transport or correct R0005 transport | your checked wording.",
      );
    if (change[4] && new Set(selected.map((r) => r.comment)).size > 1)
      throw new InputError(
        "Only identical originals can share a translation. Grouping may span different answers.",
      );
    const tags = change[3].trim() === "-" ? [] : keys(change[3]);
    const edited = selected.map((r) => correct(r, tags, change[4]));
    transaction(s.db, () => {
      if (s.job()?.revision !== job.revision)
        throw new InputError(
          "Review changed. Check the current evidence first.",
        );
      const seen = s.seen();
      const unopened = selected.find((r) => unrecognised(r) && !seen.has(r.id));
      if (unopened)
        throw new InputError(
          "Open " +
            unopened.id +
            " before correcting unrecognised wording. Use inspect or skim.",
        );
      for (const row of edited) s.revise(row);
    });
    return (
      (change[4] ? "HR rendering and grouping saved." : "HR grouping saved.") +
      " Updated " +
      selected.length +
      " responses. Counts recalculated. Prior approval revoked. Review changes before drafting.\n\n" +
      themeReport(s, s.rows())
    );
  }
  if (/^reviewed$/i.test(q))
    return transaction(s.db, () => {
      const j = s.job()!;
      if (j.done !== j.total)
        throw new InputError(
          "Processing incomplete. Urgent items may appear after retry. " +
            s.progress(),
        );
      const current = s.rows();
      const remaining = pending(s, current);
      if (remaining.length) {
        if (remaining.some(unrecognised))
          return (
            "Review still open. " +
            progressNote(s, remaining) +
            " No draft unlocked."
          );
        return (
          "Review still open. " +
          remaining.length +
          (remaining.length === 1
            ? " sensitive response needs"
            : " sensitive responses need") +
          " inspection. Type next to open " +
          remaining[0].id +
          ". No draft unlocked."
        );
      }
      s.db.prepare("UPDATE jobs SET reviewed=1 WHERE sid=?").run(s.sid);
      return (
        "Private review acknowledged by HR. No escalation made.\n\n" +
        themeReport(s, current, "", true)
      );
    });
  if (
    /\b(?:urgent|urgentl[y]|red flags?|risks?|needs? (?:my )?attention|sensitive|prioriti[sz]e)\b/i.test(
      q,
    )
  )
    return review(s, rows);
  // Model inference only routes read-only questions. Never guess an edit,
  // a location, consent, a recipient or a release command.
  if (!/\b(?:site|plant|team|department|at|for|from|in)\b/i.test(q)) {
    const guess = intent(q);
    if (guess && guess.similarity >= 0.46 && guess.margin >= 0.12) {
      if (guess.label === "status") return coverage(s, rows);
      if (guess.label === "themes") return themeReport(s, rows);
      return review(s, rows);
    }
  }
  return "I couldn’t match this request. " + help;
}
