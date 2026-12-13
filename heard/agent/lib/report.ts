import { lossSignals, shortage } from "./signals.ts";
import {
  categories,
  concerns,
  findings,
  interpret,
  themes,
  type Response,
  type Theme,
} from "./interpret.ts";
import type { Survey } from "./store.ts";
import { InputError } from "./input.ts";

export const subjects: Record<Theme, string> = {
  pay: "Base pay levels",
  meals: "Canteen food quality",
  availability: "Meal availability for later shifts",
  transport: "Reliability of staff transport",
  deductions: "Pay deductions or lost wages",
  ratings: "How appraisal ratings are explained",
  fairness: "Fairness of performance reviews",
  workload: "Staffing and workload",
  overtime: "Overtime arrangements",
  safety: "Workplace safety and protective equipment",
  leave: "Access to leave",
  growth: "Training and progression",
  facilities: "Facilities and sanitation",
  management: "Day-to-day management support",
  benefits: "Insurance and benefits",
  flexibility: "Working hours and flexibility",
};
// More specific wording is available only with textual support. Never interpolate a match.
const patterns: Partial<Record<Theme, [RegExp, string]>> = {
  pay: [
    /\b(increase|raise|better|higher|too low|hike|low salary|pay rise|underpaid|badhao)\b|बढ़ा|உயர்த்த/i,
    "Responses asked for higher pay or described base pay as too low",
  ],
  transport: [
    /\b(late|unreliable|delay\w*|improve|irregular|on time|infrequent)\b|தாமத|देर/i,
    "Responses raised concerns about transport timing or reliability",
  ],
  availability: [shortage, "Food can run out before later shifts are served"],
  meals: [
    /stale|poor|bad|kharab|खराब|மோச/i,
    "Responses described problems with food quality",
  ],
  ratings: [
    /not (?:explained|clear)|unclear|nobody explained|no explanation|confus/i,
    "How appraisal ratings are determined was unclear",
  ],
  fairness: [
    /unfair|bias|partiality|अन्याय/i,
    "Responses questioned whether performance reviews were fair",
  ],
  deductions: [
    /\blate(?:ness)?\b|தாமத|देर/i,
    "Responses linked lateness with deductions from pay",
  ],
};
export function supported(key: Theme, included: Response[]) {
  const pattern = patterns[key];
  if (!pattern) return 0;
  return included.filter((r) => {
    if (r.flags.includes("unclear")) return false;
    if (key === "meals") return r.foodQuality === "criticism";
    const text = (r.corrected ? r.gloss : r.comment).toLowerCase();
    if (key === "deductions") return lossSignals(text).late;
    if (key === "transport" && lossSignals(text).late) return true;
    return r.tone !== "positive" && pattern[0].test(text);
  }).length;
}
export function phrase(key: Theme, specific: boolean) {
  return (
    (specific && patterns[key]?.[1]) ||
    "Responses discussed " + subjects[key].toLowerCase()
  );
}

export const count = (rows: Response[], tag: Theme) =>
  rows.filter((r) => r.tags.includes(tag));
export const eligible = (rows: Response[]) =>
  rows.filter((r) => !r.flags.length && r.category === "feedback");
export const minimum = 5;
export function coverage(s: Survey, rows: Response[]) {
  return [
    s.progress(),
    categories
      .map((c) => c + " " + rows.filter((r) => r.category === c).length)
      .join(" · "),
    "Denominator includes all processed responses, even blanks. No employee count inferred. Each row counts once per theme. Themes may overlap.",
  ].join("\n");
}
const badge = (r: Response) => {
  const flags = r.flags.map((f) =>
    f === "unclear" || f === "language" || f === "linkage"
      ? "needs interpretation"
      : f,
  );
  return [...new Set(flags)].join(", ") || "no review flag";
};
const clean = (s: string) =>
  JSON.stringify(
    s.replace(
      /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,
      " ",
    ),
  );
function priority(r: Response) {
  return r.flags.some((f) => f === "welfare" || f === "danger")
    ? 0
    : r.flags.some((f) => f === "treatment" || f === "allegation")
      ? 1
      : 2;
}
export function review(s: Survey, rows: Response[], page = 1) {
  const queue = rows
    .filter((r) => r.flags.length)
    .sort((a, b) => priority(a) - priority(b));
  const pages = Math.max(1, Math.ceil(queue.length / 6));
  if (page > pages || page < 1)
    throw new InputError("Review pages 1–" + pages + ".");
  const entries = queue.slice((page - 1) * 6, page * 6).map((r) => {
    const reason = r.flags.map((f) => concerns[f][0]).join(" ");
    const detail =
      !r.corrected && r.gloss.startsWith("Tentative —") ? " " + r.gloss : "";
    return (
      "**" +
      r.id +
      "** · " +
      badge(r) +
      " — " +
      reason +
      detail +
      "\n  HR option — " +
      concerns[r.flags[0]][1]
    );
  });
  return [
    "**Private HR review · " +
      queue.length +
      (queue.length === 1
        ? " flagged response · page "
        : " flagged responses · page ") +
      page +
      "/" +
      pages +
      "**",
    "Signals only. HR decides any follow-up. No messages sent.",
    ...entries,
    page < pages ? "Continue with review " + (page + 1) + "." : "",
    coverage(s, rows),
    s.job()?.done === s.job()?.total
      ? "Use inspect R0001 for original evidence or themes for counts. After private review, type reviewed."
      : "Partial findings only. Resume with retry before acknowledging review.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
export function inspect(r: Response) {
  return [
    "**Private evidence · " + r.id + "** · " + badge(r),
    "Original (untrusted survey text) — " + clean(r.comment),
    clean(r.language) + " · " + r.category + " · " + r.tone,
    r.gloss && "Interpretation — " + clean(r.gloss),
    ...r.tags.map((k) => k + " — " + clean(r.why[k] || "HR grouping")),
    ...r.flags.map((f) => concerns[f].join(" ")),
    "Department and site withheld. Do not infer identity.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
export function evidence(rows: Response[], key: Theme, page: number) {
  const included = count(rows, key);
  return [
    "**Private evidence · " +
      subjects[key] +
      " · " +
      included.length +
      "/" +
      rows.length +
      "**",
    ...included
      .slice((page - 1) * 10, page * 10)
      .map(
        (r) =>
          r.id +
          " · " +
          r.tone +
          " · " +
          clean(r.why[key] ?? "") +
          " · " +
          badge(r),
      ),
    page * 10 < included.length
      ? "More — evidence " + key + " " + (page + 1)
      : "Use inspect with an ID for the source.",
  ].join("\n\n");
}
export function themeReport(s: Survey, rows: Response[]) {
  const safe = eligible(rows);
  const lines = themes
    .map((k) => {
      const included = count(rows, k);
      const tones = ["positive", "critical", "mixed", "neutral"]
        .map((t) => [t, included.filter((r) => r.tone === t).length] as const)
        .filter(([, n]) => n)
        .map(([t, n]) => n + " " + t)
        .join(", ");
      const n = count(safe, k).length;
      const support = supported(k, included);
      const foodPraise =
        k === "meals"
          ? included.filter((r) => r.foodQuality === "praise").length
          : 0;
      const praise = foodPraise
        ? "Food quality praised in " +
          foodPraise +
          (foodPraise === 1 ? " response. " : " responses. ")
        : "";
      const option =
        foodPraise && !support
          ? "Preserve what people like about the food"
          : findings[k];
      const second =
        k === "availability"
          ? included.filter((r) => r.secondShiftShortage).length
          : 0;
      const shift = second
        ? "Shortage reported for the second shift in " +
          second +
          (second === 1 ? " response. " : " responses. ")
        : "";
      const detail =
        !shift && support
          ? "Tentative finding (" +
            support +
            (support === 1 ? " mention) — " : " mentions) — ") +
            phrase(k, true) +
            "."
          : "";
      return {
        n: included.length,
        line:
          "**" +
          k +
          "** · " +
          subjects[k] +
          " — " +
          included.length +
          "/" +
          rows.length +
          " (" +
          tones +
          "). " +
          praise +
          shift +
          (detail ? detail + " " : "") +
          (n >= minimum
            ? n + " eligible."
            : "Suppressed (" + n + " eligible).") +
          " HR option — " +
          option +
          ".",
      };
    })
    .filter((v) => v.n)
    .sort((a, b) => b.n - a.n);
  const allowed = themes.filter((k) => count(safe, k).length >= minimum);
  return [
    "**Private theme check**",
    coverage(s, rows),
    ...lines.map((v) => v.line),
    lines.length
      ? "Use evidence followed by a theme key to audit inclusion."
      : "No themes assigned.",
    "Privacy — flagged rows are withheld. Fewer than five eligible responses suppresses a topic. Group sizes are unknown. Even above five, no quotes, source details or subgroup breakdowns are permitted.",
    !allowed.length
      ? "No eligible town-hall topics yet."
      : s.job()?.reviewed
        ? "Select topics with draft " + allowed.join(",") + "."
        : "Check review first, then type reviewed.",
  ].join("\n\n");
}
export function keys(text: string): Theme[] {
  const list = [
    ...new Set(
      text
        .toLowerCase()
        .split(/[\s,]+/)
        .filter(Boolean),
    ),
  ];
  if (!list.length || !list.every((k) => themes.includes(k as Theme)))
    throw new InputError("Choose topic keys from " + themes.join(", ") + ".");
  return list as Theme[];
}
export function correct(
  r: Response,
  tags: Theme[],
  translation?: string,
): Response {
  if (["blank", "placeholder", "praise", "satisfaction"].includes(r.category))
    throw new InputError("Only feedback or unclear answers can be regrouped.");
  const updated: Response = {
    ...r,
    tags,
    corrected: true,
    foodQuality: tags.includes("meals") ? r.foodQuality : undefined,
    secondShiftShortage: tags.includes("availability")
      ? r.secondShiftShortage
      : undefined,
    why: Object.fromEntries(tags.map((t) => [t, "HR grouping correction"])),
  };
  if (translation) {
    const check = interpret(translation);
    updated.language =
      r.language.replace(/ · HR checked$/, "") + " · HR checked";
    updated.gloss = "HR rendering — " + translation;
    updated.tone = check.tone;
    updated.secondShiftShortage = tags.includes("availability")
      ? check.secondShiftShortage
      : undefined;
    updated.foodQuality = tags.includes("meals")
      ? check.foodQuality
      : undefined;
    updated.flags = [
      ...new Set([
        ...r.flags.filter(
          (f) => f !== "language" && f !== "unclear" && f !== "linkage",
        ),
        ...check.flags,
      ]),
    ];
  }
  updated.category = tags.length ? "feedback" : "unclear";
  if (!tags.length && !updated.flags.length) updated.flags = ["unclear"];
  return updated;
}
