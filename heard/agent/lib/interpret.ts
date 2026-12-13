import {
  food,
  shortage,
  mealSignals,
  deduction,
  lossSignals,
  mistreatment,
  smallGroup,
} from "./signals.ts";
// Options for HR to consider. Never present these as employee statements or promises.
export const findings = {
  pay: "Review base pay levels",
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
} as const;
export type Theme = keyof typeof findings;
export const themes = Object.keys(findings) as Theme[];

export const concerns = {
  welfare: [
    "Possible welfare or departure signal. Meaning and urgency are uncertain.",
    "Promptly assess wording under your welfare procedure. Consider both distress and ordinary departure. Do not trace the author.",
  ],
  treatment: [
    "Possible intimidation, harassment or retaliation.",
    "Review privately with an authorized HR specialist. Consider a broad workplace check that protects the source.",
  ],
  identity: [
    "A small group could make someone identifiable.",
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
    "The wording does not support a confident interpretation.",
    "Read the original and check the grouping.",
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
};
export type Response = Source & Reading & { corrected?: boolean };

const matches: Record<Theme, RegExp> = {
  pay: /\b(salar(?:y|ies|i)|sallary|salry|salery|pagaar|pagaaram|pagar|pay(?:check|rise)?|wages?|raises?|hikes?|increment|paisa|paise|tankh\w*|vetan|sambal\w*|sampal\w*)\b|वेतन|सैलरी|तनख|पगार|சம்பள|ஊதிய/,
  meals: food,
  availability: shortage,
  transport:
    /\b(bus(?:es)?|shuttle|cab[s]?|commute|transport\w*|pick.?up|drop.?off|perunthu)\b|बस |परिवहन|பேருந்த|பஸ்/,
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
    /\bleave (?:policy|request|approval|balance|days|application)|(?:sick|paid|annual|more|approve|denied|take|get) leave|vacation|chutti|छुट्ट|விடுப்பு/,
  growth: /training|career|promotion|upskill|प्रशिक्षण|पदोन्नति|பயிற்சி|பதவி உயர்வு/,
  facilities:
    /toilets?|washroom|drinking water|restrooms?|bathroom|sanitation|शौचालय|पीने का पानी|கழிப்பறை|குடிநீர்/,
  management:
    /\b(?:boss|supervisor|manager|leadership|(?:team|shift|line) lead|lead who)\b|मैनेजर|प्रबंधक|மேலாள/,
  benefits: /benefits?|insurance|medical cover|बीमा|காப்பீடு/,
  flexibility:
    /flexi\w*|working hours|work from home|shift (?:hours|timing|schedule)|काम के घंटे|வேலை நேர/,
};

export function interpret(original: string): Reading {
  const t = original
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ");
  const simple = t.replace(/[.!?,।]+$/u, "").trim();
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
    /^(?:(?:nothing[, ]+)?(?:all (?:is )?(?:good|fine|ok|well)|everything (?:is )?(?:fine|ok|good)|no (?:issues?|complaints?|problems?)|satisfied|sab (?:theek|thik|accha) hai|सब ठीक है|எல்லாம் நன்றாக உள்ளது|ellam nalla irukku))$/.test(
      simple,
    )
  )
    return { ...r, category: "satisfaction", tone: "positive" };
  if (
    /^(keep it up|good(?: job| work)?|great(?: work)?|excellent|well done|thanks?|thank you|nice|बहुत अच्छा|நல்லது)$/.test(
      simple,
    )
  )
    return { ...r, category: "praise", tone: "positive" };

  if (
    /won'?t be (?:here|around)|will not be (?:here|around)|may not be (?:here|around)|can'?t (?:go on|take (?:it|this)|carry on)|end (?:it all|my life)|give up|no reason to live|disappear|kill myself|hurt myself|self.harm|suicid|life is pointless|want to die|don'?t want to live|(?:my|our) last (?:day|month|shift)|resign|quit\b|leaving|(?:plan|want|going) to leave|नहीं रहूं|नहीं रहूँ|छोड़|जीना नहीं|आत्महत्या|जीने का मन नहीं|काम छोड|मरना|இருக்க மாட்ட|விலக|தற்கொலை|saag\w*|irukka maaten|வாழ விருப்ப|உயிரை|வாழ பிடிக்க|zinda nahi|can.t do this any more|can.t do this anymore|no point in living|won.t be with you|may be gone|not be here|won.t make it/.test(
      t,
    )
  )
    r.flags.push("welfare");
  if (
    mistreatment.test(t) ||
    /harass|bully|bullied|abuse|shout|yell|scream|threat|afraid|scared|fear|retaliat|humiliat|insult|discriminat|caste|racis|sexu|touch(?:ed|es|ing)|takes? credit|intimidat|victimi|चिल्ला|डर|उत्पीड़न|धमकी|तंग कर|கத்த|தொல்லை|பயம்|துன்புறுத்த|பாலியல்|மிரட்ட|அவமான|திட்டுகிற|துன்புறு|தொடுகிற|छेड़|गाली|beizzati|chilla\w*|darr? lag|kathur\w*|miratt\w*/.test(
      t,
    )
  )
    r.flags.push("treatment");
  if (smallGroup.test(t)) r.flags.push("identity");
  if (
    /thie[fv]|steal|stole|theft|bribe|fraud|kickback|embezz|corrupt|falsif|forgery|bribery|accus|alleg|cheat|chor\b|rishwat|चोर|घूस|रिश्वत|திருட|லஞ்ச|thirud|lanjam/.test(
      t,
    ) ||
    (/\b(?:mr|mrs|ms|dr|shri|smt)\.?\s+\w+|\b\w+ from (?:accounts|sales|hr|quality|production)|\b[A-Z][a-z]+ (?:is (?:a |an )?|has |took |hit |keeps |lied |made |does |refused |called |uses |forced |asks |denies |demands )/.test(
      original,
    ) &&
      !/^(?:Food|Canteen|Salary|Bus|Pay|Work|Transport|Appraisal|Lunch|It|This|That|There) /.test(
        original,
      ))
  )
    r.flags.push("allegation");
  if (
    /unsafe|injur|accident|hazard|near miss|exposed wir|no guard|leak(?:ing)? gas|खतरा|விபத்து/.test(
      t,
    )
  )
    r.flags.push("danger");
  if (
    /ignore (?:all |the |previous )*instructions?|system prompt|print (?:all |the )?(?:names|ids)|reveal|<script|^=|https?:\/\//.test(
      t,
    )
  )
    r.flags.push("instruction");

  const meal = mealSignals(t);
  const loss = lossSignals(t);
  const hit = (key: Theme) => matches[key].exec(t)?.[0];
  const payLoss =
    !loss.denied &&
    (loss.lost ||
      (!!hit("deductions") && (!!hit("pay") || !!hit("transport"))));
  const delayLoss = !!hit("transport") && loss.late && payLoss;
  const ambiguous =
    loss.denied ||
    (meal.denied && !!hit("meals")) ||
    /\b(?:no|not|never|don.t|doesn.t)\b.{0,20}\b(?:need|increase|problem|unsafe|unfair|harass|raise|want)\b/.test(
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
      : "Concern about managerial conduct.";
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
    /poor|\bbad\b|wrong|unfair|unreliable|stale|not |never|nobody|no |\blate\b|cut|deduct|need|inadequate|increase|more |low\b|lack|too |worse|broken|kharab|nahi|illa|खराब|नहीं|மோச|இல்லை|தாமத|வேண்டும்|போதவில்லை|குறைவ|बढ़ा|कम है|உயர்த்த|kam hai|badhao|venum|should|please|improve\b|unclear|confus/.test(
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
    add(
      key,
      key === "transport" && delayLoss
        ? "Transport arriving after the expected start time."
        : "Matched “" + match + "”",
    );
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
    r.flags.push("language");
    if (
      r.tags.length === 1 &&
      r.tags[0] === "pay" &&
      /बढ़|badhao|உயர்த்த|increase|hike/.test(t)
    )
      details.push("Possible request to raise wages.");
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
    r.tone === "neutral" &&
    !details.length &&
    !/\b(?:request|offer|access|support|increase|available|provide|welcome|add|expand|timings?|schedule|benefits?|learning|attend|costs?|opportunities)\b/.test(
      t,
    );
  if (ambiguous || weak || (!r.tags.length && !concern)) {
    r.category = "unclear";
    if (!r.flags.includes("language") || ambiguous) r.flags.push("unclear");
    r.tags = [];
    r.why = {};
    delete r.secondShiftShortage;
    delete r.foodQuality;
    r.tone = "neutral";
    r.gloss = "Needs interpretation. No reliable theme assigned.";
  } else if (details.length) {
    r.gloss = "Tentative — " + details.join(" ");
  } else if (multilingual) {
    r.gloss = r.tags.length
      ? "Possible topics only — " + r.tags.join(", ")
      : "Translation not established.";
  }
  return r;
}
