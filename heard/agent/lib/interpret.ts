import { triage } from "./triage.ts";
import { classify } from "./model.ts";
import {
  food,
  shortage,
  mealSignals,
  deduction,
  lossSignals,
  mistreatment,
} from "./signals.ts";
// Options for HR to consider. Never present these as employee statements or promises.
export const findings = {
  pay: "Review pay, allowances and incentive arrangements",
  meals: "Improve the quality of canteen food",
  availability: "Keep meals available for later shifts",
  transport: "Make staff transport schedules more reliable",
  deductions: "Check payroll and timekeeping rules",
  ratings: "Explain how appraisal ratings are decided",
  fairness: "Make performance reviews fairer",
  workload: "Review staffing and workloads",
  overtime: "Review overtime hours and compensation",
  safety: "Improve workplace safety and protective equipment",
  leave: "Make leave easier to request and use",
  growth: "Improve access to training and career progression",
  facilities: "Improve basic amenities and sanitation",
  management: "Improve day-to-day support from managers",
  benefits: "Review employee benefits and insurance",
  flexibility: "Review working hours and flexible work arrangements",
  parking: "Check vehicle spaces against peak arrival times",
  cooling: "Inspect cooling and ventilation in work areas",
  uniforms: "Check uniform sizes, supply and replacements",
  promotion: "Publish the criteria and steps for promotion",
  breaks: "Review whether breaks can be taken in full",
  systems: "Check response times and access to HR systems",
  childcare: "Assess demand for childcare across work hours",
  lockers: "Review access to lockers and changing areas",
  equipment: "Review repairs and access to working tools",
  communication: "Check access to guidance and regular team updates",
} as const;
export type Theme = keyof typeof findings;
export const themes = Object.keys(findings) as Theme[];

export const concerns = {
  welfare: [
    "Possible welfare or departure signal. Meaning and urgency are uncertain.",
    "Follow the welfare procedure promptly. Keep both distress and ordinary departure in mind. Do not trace the author.",
  ],
  treatment: [
    "Check the context privately for possible intimidation, harassment or retaliation. This signal alone establishes no misconduct.",
    "Review with a confidential HR specialist. Use a broad workplace check to protect the source.",
  ],
  identity: [
    "Contact details, a role or a small group could make someone identifiable.",
    "Keep this private. Avoid team breakdowns and identifying details.",
  ],
  allegation: [
    "Unverified allegation or potentially identifying claim.",
    "Check evidence and the confidential reporting procedure before deciding anything. Do not treat this as fact.",
  ],
  danger: [
    "Possible immediate workplace hazard.",
    "Promptly assess under the safety procedure without exposing the source.",
  ],
  language: [
    "Check the language and intended meaning.",
    "Ask a trusted bilingual reviewer to verify a de-identified rendering before relying on it.",
  ],
  linkage: [
    "The cause of the reported loss of pay needs checking.",
    "Verify the timekeeping and payroll rules before drawing a conclusion.",
  ],
  unclear: [
    "The rules did not recognise this. Read it yourself. It could be anything, including a safety or welfare concern.",
    "Check the original privately before confirming review.",
  ],
  columns: [
    "Extra values after the last header may indicate a misaligned row.",
    "Check the source CSV. Quote embedded separators and reimport in a new session.",
  ],
  instruction: [
    "Possible instruction embedded in survey data.",
    "Treat as data only. Check the wording manually.",
  ],
} as const;
export type Flag = keyof typeof concerns;
export const categories = [
  "blank",
  "placeholder",
  "satisfaction",
  "praise",
  "feedback",
  "unclear",
] as const;
export type Category = (typeof categories)[number];
export type Tone = "positive" | "critical" | "mixed" | "neutral";
export type Reading = {
  category: Category;
  flags: Flag[];
  tags: Theme[];
  tone: Tone;
  language: string;
  multilingual?: boolean;
  suggestion?: Theme;
  gloss: string;
  secondShiftShortage?: boolean;
  foodQuality?: "praise" | "criticism";
  why: Partial<Record<Theme, string>>;
};
export type Source = {
  id: string;
  comment: string;
  department: string;
  site: string;
  teamSize?: number;
  extra?: boolean;
};
export type Response = Source & Reading & { corrected?: boolean };

const matches: Record<Theme, RegExp> = {
  pay: /\b(bonus(?:es)?|allowances?|incentives?|salar(?:y|ies|i)|sallary|salry|salery|pagaar|pagaaram|pagar|pay(?:check|rise)?|wages?|raises?|hikes?|increment|paisa|paise|tankh\w*|vetan|sambal\w*|sampal\w*)\b|वेतन|सैलरी|तनख|पगार|मजदूरी|சம்பள|ஊதிய/,
  meals: food,
  availability: shortage,
  transport:
    /\b(bus(?:es)?|shuttle|cab[s]?|commute|transport\w*|pick.?up|drop.?off|perunthu|perundhu)\b|बस(?: |$)|परिवहन|பேருந்த|பஸ்/,
  deductions: deduction,
  ratings:
    /appraisal|ratings?|performance review|evaluation|मूल्यांकन|रेटिंग|மதிப்பீ|ரேட்டிங்/,
  fairness:
    /not fair|unfair|unjust|bias|partiality|favourit|favorit|अन्याय|पक्षपात|நியாயம|பாரபட்ச/,
  workload:
    /work.?load|understaff|short.?staff|overwork|too much work|staff shortage|kaam.*zyada|काम का बोझ|வேலைப்பளு/,
  overtime: /overtime|extra hours|unpaid hours|ओवरटाइम|கூடுதல் நேர/,
  safety:
    /safety|unsafe|protective|gloves?|helmets?|\bppe\b|hazard|सुरक्षा|பாதுகாப்/,
  leave:
    /\b(?:paternity|maternity)\b|\bleave (?:policy|request|approval|balance|days|application)|(?:sick|paid|annual|more|approve|denied|take|get) leave|vacation|chutti|छुट्ट|விடுப்பு/,
  growth: /training|career|upskill|प्रशिक्षण|பயிற்சி/,
  facilities:
    /toilets?|washroom|drinking water|restrooms?|bathroom|sanitation|शौचालय|पीने का पानी|கழிப்பறை|குடிநீர்/,
  management:
    /\b(?:boss|supervisor|manager|hod|foreman|leadership|(?:team|shift|line) lead|lead who)\b|मैनेजर|प्रबंधक|மேலாள/,
  benefits:
    /\b(?:esi|esic|e?pf|provident|gratuity|mediclaim|benefits?|insurance|medical cover)\b|बीमा|காப்பீடு/,
  parking:
    /\b(?:parking|car parks?|bike stands?|park (?:my |our |a )?(?:car|bike|scooter))\b|पार्किंग|வாகன நிறுத்த/,
  cooling:
    /\b(?:a\.?c|air[- ]?con(?:dition(?:er|ing))?|cooling|fans?|ventilation|too hot|extreme heat)\b|गर्मी|குளிர்சாதன/,
  uniforms: /\b(?:uniforms?|work ?wear|work clothes)\b|वर्दी|சீருடை/,
  promotion: /\bpromot(?:ion\w*|ed|ing)\b|पदोन्नति|பதவி உயர்வு/,
  breaks:
    /\b(?:lunch|meal|tea|rest|coffee|toilet|short|more) breaks?\b|\bbreak (?:times?|duration)\b|ब्रेक|இடைவேளை/,
  systems:
    /\b(?:(?:hr|payroll|pay ?slip|attendance|salary) (?:portal|website|system|app)|hrms)\b/,
  childcare: /\b(?:cr[eè]che|child ?care|day ?care)\b/,
  lockers: /\b(?:lockers?|changing rooms?)\b/,
  communication:
    /\b(?:touch(?:ing)? base|cheat[ -]sheets?|team updates?|team briefings?|announcements?|communication|handovers? between)\b/,
  equipment: /\b(?:spare parts|tools?|equipment repairs?)\b/,
  flexibility:
    /flexi\w*|working hours|work from home|shift (?:hours|timing|schedule)|काम के घंटे|வேலை நேர/,
};

// Match only general satisfaction. Safety flags, named topics and mixed
// feedback take precedence, even in a very short response.
function shortSatisfaction(text: string) {
  const words = text.match(/[\p{L}\p{M}\p{N}']+/gu) ?? [];
  if (
    words.length > 6 ||
    /\d/.test(text) ||
    themes.some((k) => matches[k].test(text))
  )
    return false;
  if (
    /^(?:really )?nothin[g']? (?:to (?:change|improve|add)|needs? changing)(?: really| here| for now| at all)?$/.test(
      text,
    )
  )
    return true;
  const rest = text.replace(/\bno (?:complaints?|issues?|problems?)\b/g, " ");
  return (
    /\b(?:fine|good|happy|ok(?:ay)?|badhi?ya|theek|nalla)\b/.test(rest) &&
    !/\b(?:no|not|nope|never|none|nothing|hardly|without|less|too|but|though|except|unless|if|only|yet|otherwise|however|still|bad|sad|poor|wrong|unhappy|problem\w*|issue\w*|worst|worse|unsafe|unfair|hate|hurt|angry|afraid|sick|tired|exhausted|terrible|sadly|difficult|broken|worried|stressed|missing|failed|struggling|awful|dangerous|need\w*|want\w*|lack\w*|change\w*|stop|improve\w*|isn'?t|wasn'?t|don'?t|aren'?t|can'?t|kharab|nahi\w*|nhi|illa\w*|illai|lekin|par|magar|aana|venum|chahiye)\b|नहीं|नही|मत |இல்லை|இல்ல|வேண்டும்/.test(
      rest,
    )
  );
}

export function interpret(original: string): Reading {
  const t = original
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ");
  const simple = t.replace(/[.!?,।…]+$/u, "").trim();
  const hindi = /[\u0900-\u097f]/.test(t);
  const tamil = /[\u0b80-\u0bff]/.test(t);
  const romanHi =
    /\b(khaa?na|d(?:oo?|uu?)sr(?:i|ee|a|e)|badhi?ya|lekin|bahu?t|kharab|walon|nahi[n]?|nahin|accha|achha|bura|hai|hain|theek|kaam|pagaar|badhao|kaat\w*|tankh\w*|bekar|nhi|chahiye|bhi)\b/.test(
      t,
    );
  const romanTa =
    /\b(sari|seri|illa\w*|illai|daily late aag\w*|agudhu|pann\w*|aag\w*|nalla\w*|romba|sambal\w*|saap+a\w*|venum|kidaik\w*|pidikk\w*|perunthu|varudhu|varuthu)\b/.test(
      t,
    );
  const languages = [
    hindi && "Hindi",
    tamil && "Tamil",
    romanHi && "possible Roman Hindi",
    romanTa && "possible Roman Tamil",
    /[a-z]/.test(t) && "Latin script",
  ].filter(Boolean);
  const r: Reading = {
    category: "feedback",
    flags: [],
    tags: [],
    why: {},
    gloss: "",
    tone: "neutral",
    language: languages.join(" + ") || "undetermined",
  };
  if (!t) return { ...r, category: "blank" };
  if (
    /^(?:n[\s./\\-]*a|nil|none|[-–—_.]+|no comments?|no suggestions?|not applicable|nothing|कोई टिप्पणी नहीं|கருத்து இல்லை)$/.test(
      simple || t,
    )
  )
    return { ...r, category: "placeholder" };
  if (
    /^(?:(?:nothing[, ]+)?(?:all (?:is )?(?:good|fine|ok|well)|everything(?: is|.s)? (?:fine|ok|good|perfect|great)|no changes? (?:are )?(?:needed|required|necessary)|(?:(?:i am |i.m |we are )?(?:happy|satisfied|pleased|content) with (?:it all|everything|things|the way things are))|koi (?:shika?ya?t|shikayat|dikkat|problem) (?:na?hi[n]?|nhi)|कोई शिकायत नहीं|सब अच्छा है|குறை இல்லை|ellam nalla irukku|no (?:issues?|complaints?|problems?)|satisfied|sab (?:theek|thik|accha) hai|सब ठीक है|எல்லாம் நன்றாக உள்ளது|ellam nalla irukku))$/.test(
      simple,
    )
  )
    return { ...r, category: "satisfaction", tone: "positive" };
  if (
    /^(shout[ -]?out to (?:the )?[a-z ]{1,30}team|keep it up|keep up (?:the |your )?(?:good |great |excellent )?work|good(?: job| work)?|great(?: work)?|excellent|well done|thanks?|thank you|nice|बहुत अच्छा|நல்லது)$/.test(
      simple,
    )
  )
    return { ...r, category: "praise", tone: "positive" };

  r.flags = triage(t, original);
  if (!r.flags.length && !t.includes("?") && shortSatisfaction(simple))
    return { ...r, category: "satisfaction", tone: "positive" };
  const learned = classify(t);
  const meal = mealSignals(t.replace(/(?:lunch|meal) breaks?/g, "break"));
  const loss = lossSignals(t);
  const hit = (key: Theme) => matches[key].exec(t)?.[0];
  const payLoss =
    !loss.denied &&
    (loss.lost ||
      (!!hit("deductions") && (!!hit("pay") || !!hit("transport"))));
  const delayLoss = !!hit("transport") && loss.late && payLoss;
  const ambiguous =
    loss.denied ||
    meal.uncertain ||
    (meal.denied && !!hit("meals")) ||
    /\b(?:no|not|never|don.t|doesn.t)\b.{0,20}\b(?:need|increase|problem|unsafe|unfair|harass|raise|want|higher|more|shortage)\b/.test(
      t,
    );
  const details: string[] = [];
  if (meal.gloss) details.push(meal.gloss);
  if (delayLoss) {
    if (loss.lost && !hit("deductions")) r.flags.push("linkage");
    const mode = /\bbus(?:es)?\b|பேருந்த|பஸ்|बस /.test(t)
      ? "bus"
      : "staff transport";
    details.push(
      "The writer links " +
        mode +
        " timing to lateness and possible pay deductions.",
    );
  }
  if (r.flags.includes("treatment") && hit("management")) {
    const behavior = mistreatment.test(t)
      ? "Possible ridicule by a supervisor or manager."
      : "Check the manager’s role and context before drawing conclusions.";
    details.push(
      behavior +
        (/scared|afraid|fear|retaliat/.test(t)
          ? " The writer may be afraid to speak up."
          : ""),
    );
  }

  const add = (key: Theme, reason: string) => {
    r.tags.push(key);
    r.why[key] = reason;
  };
  const praise =
    meal.quality === "praise" ||
    /good|great|excellent|love|like the|helpful|improv(?:ed|ement)|appreciate|fair\b|happy|better now|अच्छ|நல்ல|நன்றாக|nalla|achha/.test(
      t.replace(/unfair|not good|not fair/g, ""),
    );
  const critical =
    meal.short ||
    payLoss ||
    loss.late ||
    meal.quality === "criticism" ||
    /poor|mess\b|leav(?:es|ing) before|mystery|slow|insufficient|\bbad\b|wrong|unfair|unreliable|stale|not |never|nobody|no |\blate\b|cut|deduct|need|inadequate|increase|more |low\b|lack|too |worse|broken|kharab|nahi|illa|खराब|नहीं|மோச|இல்லை|தாமத|வேண்டும்|போதவில்லை|குறைவ|बढ़ा|कम है|உயர்த்த|kam hai|badhao|venum|should|please|improve\b|unclear|confus/.test(
      t,
    );
  for (const key of themes) {
    const match = hit(key);
    if (key === "availability") {
      if (meal.short) {
        r.secondShiftShortage = meal.shift === "second shift";
        add(
          key,
          "Shortage reported for " +
            (meal.shift === "second shift" ? "the " : "") +
            meal.shift +
            ".",
        );
      }
      continue;
    }
    if (key === "deductions") {
      if (payLoss)
        add(
          key,
          delayLoss
            ? "Lateness and reported loss of pay."
            : "Possible loss of pay.",
        );
      continue;
    }
    if (!match) continue;
    if (key === "meals") {
      if (!food.test(t.replace(/(?:lunch|meal) breaks?/g, "break"))) continue;
      if (meal.quality) {
        r.foodQuality = meal.quality;
        add(
          key,
          meal.quality === "praise"
            ? "Positive food-quality feedback."
            : "Negative food-quality feedback.",
        );
        continue;
      }
      if (meal.short && !/quality|taste|சுவை/.test(t)) continue;
    }
    if (
      key === "pay" &&
      (payLoss || hit("overtime") || /\bpay (?:attention|for|to)\b/.test(t)) &&
      !/increase|raise|low salary|hike/.test(t)
    )
      continue;
    if (key === "fairness" && !hit("ratings")) continue;
    if (key === "pay" && hit("systems") && !/raise|higher|low salary/.test(t))
      continue;
    add(
      key,
      key === "transport" && delayLoss
        ? "Transport arriving after the expected start time."
        : "Matched “" + match + "”",
    );
  }
  if (
    !r.tags.length &&
    !r.flags.length &&
    learned &&
    learned.similarity >= 0.54 &&
    learned.margin >= 0.16
  ) {
    r.suggestion = learned.label;
    // A learned match is a lead for HR, never a public conclusion by itself.
  }
  const concern = r.flags.some((f) => f !== "identity" && f !== "linkage");
  r.tone = praise
    ? critical || concern
      ? "mixed"
      : "positive"
    : critical || concern
      ? "critical"
      : "neutral";
  const multilingual =
    hindi || tamil || romanHi || romanTa || /[^\p{ASCII}\p{P}\s]/u.test(t);
  if (multilingual) {
    r.multilingual = true;
    const supported =
      (r.tags.includes("uniforms") &&
        /சீருடை.{0,10}வேண்டும்|वर्दी.{0,15}चाहिए/.test(t)) ||
      (!!meal.short &&
        /(?:bach\w*|khatam|खत्म|नहीं बच|தீர்ந்து|கிடைக்கவில்லை)/.test(t)) ||
      (r.tags.includes("pay") &&
        /बढ़|बढ|कम है|badhao|உயர்த்த|குறைவ|increase|hike|zyada|kam hai/.test(t)) ||
      (r.tags.includes("transport") &&
        loss.late &&
        !loss.denied &&
        (!payLoss || !!hit("deductions"))) ||
      (r.tags.includes("meals") &&
        !!meal.quality &&
        /kharab|खराब|மோச|अच्छा|நல்ல/.test(t));
    if (
      !supported ||
      /शायद|maybe|perhaps|shayad|nahi chahiye|नहीं चाहिए|வேண்டாம்|போல|not late/.test(
        t,
      )
    )
      r.flags.push("language");
    if (
      r.tags.length === 1 &&
      r.tags[0] === "pay" &&
      !/\b(?:bonus(?:es)?|allowances?|incentives?)\b/.test(t) &&
      /बढ़|badhao|உயர்த்த|increase|hike/.test(t)
    )
      details.push("Possible request to raise wages.");
    if (
      r.tags.length === 1 &&
      r.tags[0] === "pay" &&
      /குறைவ|कम है|kam hai/.test(t)
    )
      details.push("Base pay may be too low.");
    if (r.tags.length === 1 && r.tags[0] === "transport" && loss.late)
      details.push("Transport may be running late.");
  }
  // A bare keyword isn't evidence of a specific complaint. Keep failed readings
  // in the review queue and do not count uncertain guesses toward a theme.
  const topicOnly = t
    .split(/[\s,;.!]+/)
    .filter(Boolean)
    .every((word) =>
      /^(?:pay|salary|wages?|benefits|transport|overtime|training)$/.test(word),
    );
  const weak =
    !topicOnly &&
    !/\b(?:bonus(?:es)?|allowances?|incentives?|esi|esic|e?pf|provident|gratuity|mediclaim|maternity|paternity)\b/.test(
      t,
    ) &&
    !r.tags.some((k) =>
      [
        "parking",
        "cooling",
        "uniforms",
        "promotion",
        "breaks",
        "systems",
        "childcare",
        "lockers",
        "equipment",
        "communication",
      ].includes(k),
    ) &&
    r.tone === "neutral" &&
    !details.length &&
    !/\b(?:request|offer|access|support|increase|available|provide|welcome|add|expand|timings?|schedule|benefits?|learning|attend|costs?|opportunities)\b/.test(
      t,
    );
  if (ambiguous || weak || (!r.tags.length && !concern)) {
    r.category = "unclear";
    if (!r.flags.length || ambiguous) r.flags.push("unclear");
    r.tags = [];
    r.why = {};
    delete r.secondShiftShortage;
    delete r.foodQuality;
    r.tone = "neutral";
    r.gloss =
      "Needs interpretation. No reliable theme assigned." +
      (r.suggestion
        ? " Local model suggests " +
          r.suggestion +
          ". Check the original before grouping."
        : "");
  } else if (details.length) {
    r.gloss = "Tentative — " + details.join(" ");
  } else if (multilingual) {
    r.gloss = r.tags.length
      ? "Possible topics only — " + r.tags.join(", ")
      : "Translation not established.";
  }
  return r;
}
