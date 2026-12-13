import { themes, type Theme } from "./interpret.ts";
import { hash, Survey, transaction } from "./store.ts";
import { randomBytes } from "node:crypto";
import { InputError } from "./input.ts";
import { count, eligible, keys, minimum, phrase, supported } from "./report.ts";

// The renderer accepts only a fixed vocabulary and numbers, never quotations or model text.
export function render(
  aggregates: { key: Theme; n: number; specific?: boolean }[],
  total: number,
) {
  if (!aggregates.length || !Number.isSafeInteger(total) || total < minimum)
    throw new InputError("No safe topics.");
  return [
    "Town hall · What we heard",
    "Across " +
      total +
      " survey responses, these topics came up. Counts may overlap and include only shareable mentions. They do not measure agreement or the number of employees.",
    ...aggregates.map(({ key, n, specific }) => {
      if (
        !themes.includes(key) ||
        !Number.isSafeInteger(n) ||
        n < minimum ||
        n > total
      )
        throw new InputError("Invalid or suppressed aggregate.");
      return (
        "• " +
        n +
        " of " +
        total +
        " responses · Paraphrase — " +
        phrase(key, specific === true) +
        "."
      );
    }),
    "These are themes for discussion. No action has been promised.",
  ].join("\n\n");
}

function draft(s: Survey, selected: Theme[]) {
  const j = s.job()!;
  if (!j.reviewed || j.done !== j.total)
    throw new InputError(
      "Complete the survey and private review, then type reviewed before drafting.",
    );
  const rows = eligible(s.rows());
  const aggregates = selected.map((key) => {
    const mentions = count(rows, key);
    return {
      key,
      n: mentions.length,
      specific: supported(key, mentions) === mentions.length,
    };
  });
  const suppressed = aggregates.filter((a) => a.n < minimum).map((a) => a.key);
  const safe = aggregates.filter((a) => a.n >= minimum);
  if (!safe.length)
    throw new InputError(
      "All selected topics suppressed. Need five eligible responses per topic after withholding flagged rows. No quotes or small groups.",
    );
  const body = render(safe, j.total);
  const version = hash(
    [s.sid, j.digest, j.revision, selected.join(","), body].join("|"),
  ).slice(0, 16);
  return { body, version, suppressed };
}

export function prepare(s: Survey, selected?: Theme[]) {
  return transaction(s.db, () => {
    const job = s.job();
    if (!job || !job.reviewed)
      throw new InputError(
        "Review privately first. Type reviewed after checking the queue.",
      );
    if (!selected && !job.selected)
      throw new InputError(
        "Select approved topic keys, for example draft pay,transport.",
      );
    const chosen = selected || keys(job.selected);
    if (selected && selected.join(",") !== job.selected) {
      draft(s, chosen);
      s.revise(undefined, chosen);
    }
    const { body, version, suppressed } = draft(s, chosen);
    return [
      "**Private preview · " + version + "**",
      "Flagged responses withheld. No quotes, incidents or group breakdowns. Group sizes are unverified.",
      suppressed.length
        ? "Suppressed (<5 eligible) — " + suppressed.join(", ") + "."
        : "",
      body,
      "To change topics, use draft with a new list. To request human approval, enter\n\nfinalize " +
        version,
    ]
      .filter(Boolean)
      .join("\n\n");
  });
}

// Only the Eve tool gated by always() invokes this transaction.
export function release(s: Survey, version: string) {
  return transaction(s.db, () => {
    const j = s.job();
    if (!j?.reviewed || !j.selected)
      throw new InputError("No current draft. Prepare a new preview.");
    const current = draft(s, keys(j.selected));
    if (current.version !== version)
      throw new InputError(
        "Stale version. Inspect draft and request fresh approval.",
      );
    const prior = s.db
      .prepare("SELECT receipt FROM releases WHERE owner=?")
      .get(s.sid);
    const receipt = String(prior?.receipt ?? randomBytes(16).toString("hex"));
    s.db
      .prepare(
        "INSERT OR REPLACE INTO releases(owner,receipt,body) VALUES(?,?,?)",
      )
      .run(s.sid, receipt, current.body);
    return (
      "Approved locally. Nothing sent. To open a read-only copy in a fresh chat, enter\n\nview " +
      receipt +
      "\n\n" +
      current.body
    );
  });
}

export const withheld =
  "No approved town-hall copy available. Private evidence is unavailable in this view.";
export function publicCopy(s: Survey, receipt?: string): string {
  // A fresh reader can only bind once. Never load responses or expose an owner id.
  if (!s.db.prepare("SELECT 1 FROM jobs WHERE sid=?").get(s.sid)) {
    s.db
      .prepare("INSERT OR IGNORE INTO viewers(sid,receipt) VALUES(?,?)")
      .run(s.sid, receipt ?? "");
  }
  const copy = s.db
    .prepare(
      "SELECT body FROM releases WHERE owner=? OR receipt=(SELECT receipt FROM viewers WHERE sid=?)",
    )
    .get(s.sid, s.sid);
  return copy ? String(copy.body) : withheld;
}
