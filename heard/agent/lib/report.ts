import { lossSignals, shortage } from "./signals.ts";
import {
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
  parking: "Vehicle parking and available spaces",
  cooling: "Working temperatures and cooling",
  uniforms: "Uniform supply and fit",
  promotion: "Criteria for promotion",
  breaks: "Time for breaks",
  systems: "Access to HR and payroll systems",
  childcare: "Access to childcare",
  lockers: "Lockers and changing facilities",
  equipment: "Tool availability and equipment maintenance",
  communication: "Access to updates and guidance",
  pay: "Pay arrangements",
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
  parking: [
    /lack|not enough|no (?:space|parking)|mess|full|more|cannot find|shortage|crowded|difficult/,
    "People reported difficulty finding or using parking spaces",
  ],
  cooling: [
    /broken|faulty|stopped|doesn.t work|not working|too hot|repair|fix|no ac/,
    "Responses reported inadequate cooling in work areas",
  ],
  promotion: [
    /unclear|confus|mystery|not clear|nobody|explain|transparent|clarity|don.t know/,
    "People want to know how promotion decisions are made",
  ],
  uniforms: [
    /loose|tight|size|fit/,
    "People raised concerns about uniform sizing and fit",
  ],
  growth: [
    /training|upskill|courses?|classes|प्रशिक्षण|பயிற்சி/,
    "People asked about access to training and opportunities to learn new skills",
  ],
  breaks: [
    /miss|skip|give up|short|enough|lose|longer/,
    "Responses raised concerns about missing breaks or having too little time",
  ],
  systems: [
    /slow|hang|timeout|freez|crash/,
    "People reported delays using HR or payroll systems",
  ],
  pay: [
    /\b(increase|raise|better|higher|too low|hike|low salary|pay rise|underpaid|badhao)\b|बढ़|உயர்த்த/i,
    "People asked for higher pay or said wages were too low",
  ],
  transport: [
    /\b(late|unreliable|delay\w*|improve|irregular|on time|infrequent)\b|தாமத|देर/i,
    "People reported problems with the timing or reliability of staff transport",
  ],
  availability: [shortage, "Food can run out before later shifts are served"],
  meals: [
    /stale|poor|bad|kharab|खराब|மோச/i,
    "People reported problems with food quality",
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
    "People linked late arrivals to lost pay",
  ],
};
export function supported(key: Theme, included: Response[]) {
  const pattern = patterns[key];
  if (!pattern) return 0;
  return included.filter((r) => {
    if (r.flags.includes("unclear")) return false;
    if (key === "meals") return r.foodQuality === "criticism";
    const text = (r.corrected ? r.gloss : r.comment).toLowerCase();
    if (
      key === "pay" &&
      /\b(?:bonus(?:es)?|allowances?|incentives?)\b/.test(text)
    )
      return false;
    if (key === "deductions") return lossSignals(text).late;
    if (key === "transport" && lossSignals(text).late) return true;
    if (
      key === "growth" &&
      !/need|please|access|welcome|more|offer|want|wish|attend|expand|improve|train us|provide|request|can we/.test(
        text,
      )
    )
      return false;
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
export function distribution(rows: Response[]) {
  const n = (category: string) =>
    rows.filter((r) => r.category === category).length;
  const multi = rows.filter((r) => r.multilingual);
  const held = multi.filter((r) => r.flags.length).length;
  return [
    "Feedback " + n("feedback") + " · Unclear wording " + n("unclear"),
    n("satisfaction") +
      " generally satisfied · " +
      n("praise") +
      " general praise · " +
      n("placeholder") +
      (n("placeholder") === 1 ? " placeholder" : " placeholders") +
      " · " +
      n("blank") +
      " blank",
    multi.length
      ? "Language check — " +
        multi.length +
        " possibly multilingual. " +
        held +
        " held for review. Clear readings count across languages."
      : "",
    "Counts include blank responses. A row counts once per theme and may appear in several. These are responses, not a headcount.",
  ]
    .filter(Boolean)
    .join("\n");
}
// A suggested topic alone never counts as a reliable theme.
export function unrecognised(r: Response) {
  return (
    r.category === "unclear" ||
    r.flags.includes("unclear") ||
    (r.flags.some((f) => f === "language" || f === "linkage") &&
      !(
        r.category === "feedback" &&
        r.tags.length &&
        r.tags.every((k) => !!r.why[k])
      ))
  );
}
export const sensitive = (r: Response) =>
  r.flags.some((f) => !["language", "linkage", "unclear"].includes(f));
export const requiresInspection = (r: Response) =>
  sensitive(r) || unrecognised(r);
export function queue(rows: Response[]) {
  return rows
    .filter((r) => r.flags.length || unrecognised(r))
    .sort((a, b) => priority(a) - priority(b));
}
export function pending(s: Survey, rows: Response[]) {
  const seen = s.seen();
  return queue(rows).filter((r) => requiresInspection(r) && !seen.has(r.id));
}
export function progressNote(s: Survey, remaining: Response[]) {
  const j = s.job()!;
  const urgent = remaining.filter(sensitive);
  const unknown = remaining.filter(unrecognised);
  const partial = j.done < j.total;
  return [
    partial ? "Still processing. Urgent items may appear after retry." : "",
    urgent.length
      ? "Open " +
        urgent.length +
        " sensitive " +
        (urgent.length === 1 ? "response" : "responses") +
        " before drafting. Type next to inspect " +
        urgent[0].id +
        "."
      : "",
    unknown.length +
      " unread unrecognised " +
      (unknown.length === 1 ? "comment." : "comments.") +
      (unknown.some((r) => !sensitive(r))
        ? " Type skim to read up to 20 originals."
        : ""),
    !partial && !remaining.length && !j.reviewed
      ? "Type reviewed when ready. Unresolved items stay private."
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}
export function coverage(s: Survey, rows: Response[]) {
  return [
    s.progress(),
    progressNote(s, pending(s, rows)),
    distribution(rows),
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
export const clean = (s: string) =>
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
      : sensitive(r)
        ? 2
        : unrecognised(r)
          ? 3
          : 4;
}
export function review(
  s: Survey,
  rows: Response[],
  page = 1,
  conductOnly = false,
) {
  const flagged = queue(rows).filter(
    (r) => !conductOnly || r.flags.includes("treatment"),
  );
  const label = conductOnly
    ? "Private HR review · possible conduct or harassment · "
    : "Private HR review · ";
  const command = conductOnly ? "conduct" : "review";
  const seen = s.seen();
  const must = pending(s, rows);
  const pages = Math.max(1, Math.ceil(flagged.length / 6));
  if (page < 1 || page > pages)
    throw new InputError(command + " pages 1–" + pages + ".");
  const entries = flagged.slice((page - 1) * 6, page * 6).map((r) => {
    const detail =
      !r.corrected && (r.gloss.startsWith("Tentative") || r.suggestion)
        ? " " + r.gloss
        : "";
    const status = seen.has(r.id)
      ? " · opened"
      : requiresInspection(r)
        ? " · open privately"
        : "";
    return (
      r.id +
      " · " +
      badge(r) +
      status +
      "\n" +
      [
        ...new Set([
          ...r.flags,
          ...(unrecognised(r) ? ["unclear" as const] : []),
        ]),
      ]
        .map((f) => concerns[f][0])
        .join(" ") +
      detail +
      "\nConsider — " +
      concerns[r.flags[0] ?? "unclear"][1]
    );
  });
  return [
    label + flagged.length + " flagged · page " + page + "/" + pages,
    s.progress(),
    conductOnly
      ? "Signals only. Unflagged comments can still describe misconduct."
      : "",
    progressNote(s, must),
    ...entries,
    page < pages ? "Continue with " + command + " " + (page + 1) + "." : "",
    distribution(rows),
    s.job()?.done === s.job()?.total
      ? "Use inspect with an ID for the source or guide for the review checklist."
      : "Partial results. Type retry to continue.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
export function inspect(r: Response) {
  return [
    "Private evidence · " + r.id + " · " + badge(r),
    "Original (untrusted survey text) — " + clean(r.comment),
    clean(r.language) + " · " + r.category + " · " + r.tone,
    r.gloss && "Interpretation — " + clean(r.gloss),
    ...r.tags.map((k) => k + " — " + clean(r.why[k] || "HR grouping")),
    ...r.flags.map((f) => concerns[f].join(" ")),
    unrecognised(r) && !r.flags.includes("unclear")
      ? concerns.unclear.join(" ")
      : "",
    r.multilingual
      ? "Check this reading against the original. Use correct with the ID, themes and verified wording if needed."
      : "",
    "Do not infer identity.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
export function evidence(rows: Response[], key: Theme, page: number) {
  const included = count(rows, key);
  return [
    "Private evidence · " +
      subjects[key] +
      " · " +
      included.length +
      "/" +
      rows.length +
      ".",
    ...(supported(key, included)
      ? [phrase(key, true) + " (" + supported(key, included) + " mentions)."]
      : []),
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
export function themeReport(
  s: Survey,
  rows: Response[],
  scope = "",
  brief = false,
) {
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
        brief:
          subjects[k] +
          " · " +
          included.length +
          "/" +
          rows.length +
          ". " +
          praise +
          shift +
          detail,
        line:
          k +
          " · " +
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
            ? n + " can count toward a draft."
            : "Kept private. Fewer than five safe mentions.") +
          "\nPossible HR action — " +
          option +
          ".",
      };
    })
    .filter((v) => v.n)
    .sort((a, b) => b.n - a.n);
  const allowed = themes.filter((k) => count(safe, k).length >= minimum);
  if (brief)
    return [
      "Leading themes · " +
        rows.length +
        " responses including blanks. Themes can overlap.",
      ...lines.slice(0, 4).map((x) => x.brief.trim()),
      "Type themes for all counts, what stayed private and possible HR actions.",
      allowed.length
        ? "For a private preview, choose topics. Try draft " +
          allowed.join(",") +
          "."
        : "No topic has five safe mentions yet. Check the remaining interpretations privately.",
    ].join("\n\n");
  return [
    "Private themes" + (scope ? " · " + scope : ""),
    scope ? distribution(rows) : coverage(s, rows),
    ...lines.map((v) => v.line),
    lines.length
      ? "Use evidence followed by a theme key to audit inclusion."
      : "No themes assigned.",
    scope
      ? "A site or department needs separate headcount confirmation for a draft."
      : "Flagged rows stay private. Use quotes to check which short phrases HR could approve.",
    scope
      ? ""
      : !allowed.length
        ? "No topic has five safe mentions yet."
        : s.job()?.reviewed
          ? "Select topics with draft " + allowed.join(",") + "."
          : "Check review first, then type reviewed.",
  ].join("\n\n");
}
export function alias(k: string) {
  const names: Record<string, Theme> = {
    buses: "transport",
    bus: "transport",
    shuttle: "transport",
    wages: "pay",
    bonus: "pay",
    bonuses: "pay",
    allowance: "pay",
    allowances: "pay",
    incentive: "pay",
    incentives: "pay",
    esi: "benefits",
    esic: "benefits",
    epf: "benefits",
    pf: "benefits",
    provident: "benefits",
    gratuity: "benefits",
    mediclaim: "benefits",
    maternity: "leave",
    paternity: "leave",
    salary: "pay",
    salaries: "pay",
    canteen: "meals",
    food: "meals",
    training: "growth",
    appraisals: "ratings",
    uniform: "uniforms",
    promotions: "promotion",
    ac: "cooling",
    managers: "management",
    payroll: "systems",
  };
  return Object.hasOwn(names, k) ? names[k] : k;
}
export function keys(text: string): Theme[] {
  const list = [
    ...new Set(
      text
        .toLowerCase()
        .replace(/provident fund/g, "benefits")
        .replace(/pay deductions|lost wages/g, "deductions")
        .replace(/food quality/g, "meals")
        .replace(/promotion criteria/g, "promotion")
        .replace(/bus (?:delays?|timings?)/g, "transport")
        .split(/[\s,]+/)
        .filter((k) => k && k !== "and")
        .map(alias),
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
    suggestion: undefined,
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
  if (!translation && tags.length) {
    updated.flags = updated.flags.filter((f) => f !== "unclear");
    updated.gloss =
      r.corrected && r.gloss.startsWith("HR rendering")
        ? r.gloss
        : "Topics selected by HR. Original wording retained.";
  }
  updated.category = tags.length ? "feedback" : "unclear";
  if (!tags.length && !updated.flags.length) updated.flags = ["unclear"];
  return updated;
}
