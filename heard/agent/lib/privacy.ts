import type { Survey } from "./store.ts";
import { transaction } from "./store.ts";
import type { Response, Theme } from "./interpret.ts";
import { InputError } from "./input.ts";
import { eligible } from "./report.ts";

// One public dimension and only predefined, neutral labels. Never interpolate a
// label from the file. In particular, combined site/team labels are not allowed.
export type Axis = "site" | "department";
export function norm(value: string) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}
const vocabulary = {
  site: [
    "Hosur",
    "Coimbatore",
    "Head office",
    ...Array.from({ length: 99 }, (_, i) => "Plant " + (i + 1)),
  ],
  department: [
    "Production",
    "Quality",
    "Sales",
    "Accounts",
    "Engineering",
    "Logistics",
    "Maintenance",
    "Finance",
    "Operations",
    "Manufacturing",
    "HR",
    "Administration",
    "IT",
  ],
};
export function scopeKey(axis: Axis, name: string) {
  const label = vocabulary[axis]?.find((v) => norm(v) === norm(name));
  if (!label)
    throw new InputError(
      "This label is private. Only a single standard plant or department label can be published.",
    );
  return axis + "|" + label;
}
export function parseScope(key: string) {
  const [axis, label, ...other] = key.split("|");
  if (
    other.length ||
    !label ||
    !["site", "department"].includes(axis) ||
    scopeKey(axis as Axis, label) !== key
  )
    throw new InputError("Choose one verified site or department.");
  return { axis: axis as Axis, label };
}
export function findScope(rows: Response[], name: string, axis?: Axis) {
  const axes = axis ? [axis] : (["site", "department"] as const);
  const matches = axes.filter((a) =>
    rows.some((r) => norm(r[a]) === norm(name)),
  );
  if (!name.trim() || matches.length !== 1)
    throw new InputError(
      "Choose one site or department as written in the file. Try themes for site Plant 2.",
    );
  const field = matches[0];
  return {
    axis: field,
    rows: rows.filter((r) => norm(r[field]) === norm(name)),
  };
}
export function confirmSize(s: Survey, axis: Axis, name: string, size: number) {
  return transaction(s.db, () => {
    const key = scopeKey(axis, name);
    findScope(s.rows(), name, axis);
    if (!Number.isSafeInteger(size) || size < 1 || size > 10000000)
      throw new InputError("Enter a valid headcount from HR records.");
    if (s.get(key) !== String(size)) {
      s.set(key, String(size));
      s.set("quotes", "");
      s.set("offered", "");
      s.revise();
    }
    return (
      "HR headcount recorded for " +
      parseScope(key).label +
      ". " +
      (size < 20
        ? "Below 20 people. Keep this group private."
        : "A draft also needs at least 10 responses, five mentions and five other responses.") +
      " Changes revoke prior copies and quote permissions."
    );
  });
}
export function groupRows(s: Survey, rows: Response[], key: string) {
  if (!key) return rows;
  const { axis, label } = parseScope(key);
  const part = findScope(rows, label, axis).rows;
  if (Number(s.get(key)) < 20)
    throw new InputError(
      "Group withheld. Confirm at least 20 people from HR records using confirm " +
        axis +
        " " +
        label +
        " size <headcount>. Survey rows cannot establish headcount.",
    );
  if (
    part.length < 10 ||
    (part.length < rows.length && rows.length - part.length < 5)
  )
    throw new InputError(
      "Group withheld. Need 10 responses in the group and at least five outside it if there are other groups.",
    );
  return part;
}
// Narrow opt-in: exact matches to an audited phrasebook. Never redact and
// forward arbitrary input. Punctuation, a name or added detail defeats a match.
export const safePhrases: Record<string, Theme> = {
  "Increase salary": "pay",
  "Increase salary.": "pay",
  "Please raise base pay": "pay",
  "We need better pay": "pay",
  "Please improve bus timings": "transport",
  "The staff bus is always late": "transport",
  "Staff transport is unreliable": "transport",
  "More training please": "growth",
  "Please offer training.": "growth",
  "Better ventilation please": "cooling",
  "More parking spaces": "parking",
  "वेतन बढ़ाना चाहिए": "pay",
  "பேருந்து தினமும் தாமதமாக வருகிறது": "transport",
};
export function candidates(s: Survey, all: Response[]) {
  const safe = eligible(all).filter((r) => !r.corrected);
  const copies = new Map<string, number>(),
    totals = new Map<Theme, number>();
  const sites = new Map<string, number>();
  for (const r of safe) {
    copies.set(r.comment, (copies.get(r.comment) ?? 0) + 1);
    for (const k of r.tags) totals.set(k, (totals.get(k) ?? 0) + 1);
  }
  for (const row of all)
    sites.set(norm(row.site), (sites.get(norm(row.site)) ?? 0) + 1);
  const result = new Map<string, { id: string; phrase: string; key: Theme }>();
  for (const r of safe) {
    if (
      !Object.hasOwn(safePhrases, r.comment) ||
      result.has(r.comment) ||
      !r.site ||
      (r.teamSize !== undefined && r.teamSize < 20)
    )
      continue;
    const key = safePhrases[r.comment];
    if (
      (copies.get(r.comment) ?? 0) < 2 ||
      (totals.get(key) ?? 0) < 5 ||
      !r.tags.includes(key) ||
      (sites.get(norm(r.site)) ?? 0) < 10
    )
      continue;
    const label = vocabulary.site.find((v) => norm(v) === norm(r.site));
    if (!label || Number(s.get("site|" + label)) < 20) continue;
    result.set(r.comment, { id: r.id, phrase: r.comment, key });
  }
  return [...result.values()];
}
export function offerQuotes(s: Survey) {
  if (!s.job()?.reviewed)
    throw new InputError("Finish private review before selecting quotes.");
  const possible = candidates(s, s.rows());
  s.set("offered", JSON.stringify(possible));
  return [
    "Private quote check",
    ...possible.map((c) => c.id + " · " + c.key + " · “" + c.phrase + "”"),
    possible.length
      ? "Check the context for identifying details. Request each quote separately with quote " +
        possible[0].id +
        ". Only overall drafts can use quotes."
      : "No safe quotes. Use paraphrases. Only repeated, pre-screened phrases from a verified site of 20+ people with 10+ responses can be considered. Use confirm site Plant 2 size <headcount> only with verified figures.",
  ].join("\n\n");
}
export function permitQuote(s: Survey, id: string) {
  return transaction(s.db, () => {
    if (!s.job()?.reviewed)
      throw new InputError("Complete private review first.");
    const matches = candidates(s, s.rows());
    const current = matches.find((c) => c.id === id);
    if (!current || JSON.stringify(matches) !== s.get("offered"))
      throw new InputError(
        "No current screened selection. Check quotes first.",
      );
    const chosen = new Set(s.get("quotes").split(",").filter(Boolean));
    chosen.add(id);
    if (chosen.size > 3)
      throw new InputError(
        "Choose at most three phrases. Type omit quotes to start again.",
      );
    s.set("quotes", [...chosen].join(","));
    s.revise();
    return (
      "Phrase approved for an overall preview of " +
      current.key +
      ". Request a new draft. Final approval is still required."
    );
  });
}
