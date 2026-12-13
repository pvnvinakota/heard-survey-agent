import { themes, type Theme } from "./interpret.ts";
import { hash, Survey, transaction } from "./store.ts";
import { randomBytes } from "node:crypto";
import { InputError } from "./input.ts";
import {
  candidates,
  findScope,
  parseScope,
  groupRows,
  scopeKey,
  safePhrases,
  type Axis,
} from "./privacy.ts";
import {
  count,
  eligible,
  keys,
  minimum,
  phrase,
  supported,
  pending,
} from "./report.ts";

// The renderer accepts only a fixed vocabulary and numbers, never arbitrary survey or model text.
export function render(
  aggregates: {
    key: Theme;
    n: number;
    specific?: boolean;
    second?: boolean;
    quotes?: string[];
  }[],
  total: number,
  scope = "",
) {
  if (!aggregates.length || !Number.isSafeInteger(total) || total < minimum)
    throw new InputError("No safe topics.");
  return [
    "Town hall · What we heard",
    (scope ? parseScope(scope).label + " · " : "") +
      "Across " +
      total +
      " survey responses, these topics came up. Counts can overlap. We count responses we can share, not individual people.",
    "What people told us (paraphrased)",
    ...aggregates.map(({ key, n, specific, second, quotes = [] }) => {
      if (
        !themes.includes(key) ||
        !Number.isSafeInteger(n) ||
        n < minimum ||
        n > total ||
        (scope !== "" && (total - n < 5 || quotes.length)) ||
        quotes.some(
          (q) => !Object.hasOwn(safePhrases, q) || safePhrases[q] !== key,
        )
      )
        throw new InputError("Invalid or suppressed aggregate.");
      return (
        "• " +
        n +
        " of " +
        total +
        " responses · " +
        (key === "availability" && second && !scope
          ? "Food was reported to run out before the second shift was served"
          : phrase(key, specific === true)) +
        "." +
        quotes.map((q) => "\nAnonymous quote — “" + q + "”").join("")
      );
    }),
    "These are themes for discussion. No action has been promised.",
  ].join("\n\n");
}

function draft(s: Survey, selected: Theme[], scope = s.get("scope")) {
  const j = s.job()!;
  if (!j.reviewed || j.done !== j.total)
    throw new InputError(
      "Complete the survey and private review, then type reviewed before drafting.",
    );
  const all = s.rows();
  if (pending(s, all).length)
    throw new InputError(
      "Required originals remain unopened. Use next or skim.",
    );
  const subset = groupRows(s, all, scope);
  const rows = eligible(subset);
  const chosen = s.get("quotes").split(",");
  const approved =
    scope || !s.get("quotes")
      ? []
      : candidates(s, all).filter((c) => chosen.includes(c.id));
  const aggregates = selected.map((key) => {
    const mentions = count(rows, key);
    return {
      key,
      n: mentions.length,
      quotes: approved.filter((c) => c.key === key).map((c) => c.phrase),
      second:
        key === "availability" &&
        mentions.length >= minimum &&
        mentions.every((r) => r.secondShiftShortage),
      specific: supported(key, mentions) === mentions.length,
    };
  });
  const ok = (a: { n: number }) =>
    a.n >= minimum && (!scope || subset.length - a.n >= minimum);
  const suppressed = aggregates.filter((a) => !ok(a)).map((a) => a.key);
  const safe = aggregates.filter(ok);
  if (!safe.length)
    throw new InputError(
      "All selected topics suppressed. Need five safe mentions per topic. Group drafts also need five other responses. Flagged rows stay private.",
    );
  const body = render(safe, subset.length, scope);
  const version = hash(
    [s.sid, j.digest, j.revision, selected.join(","), body].join("|"),
  ).slice(0, 16);
  return { body, version, suppressed };
}

export function prepare(
  s: Survey,
  selected?: Theme[],
  group?: { name: string; axis?: Axis },
) {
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
    const scope = group
      ? scopeKey(findScope(s.rows(), group.name, group.axis).axis, group.name)
      : selected
        ? ""
        : s.get("scope");
    if (chosen.join(",") !== job.selected || scope !== s.get("scope")) {
      draft(s, chosen, scope);
      s.set("scope", scope);
      s.revise(undefined, chosen);
    }
    const { body, version, suppressed } = draft(s, chosen);
    return [
      "Private preview · " + version,
      scope
        ? "One verified group only. No quotes, shift details or team combinations."
        : "Unresolved and sensitive responses are private. Only individually approved phrases can appear.",
      suppressed.length
        ? "Suppressed by privacy checks — " +
          suppressed.join(", ") +
          ". Fewer than five safe mentions" +
          (scope ? " or fewer than five other responses in this group." : ".")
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
  if (receipt && !s.db.prepare("SELECT 1 FROM jobs WHERE sid=?").get(s.sid)) {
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
