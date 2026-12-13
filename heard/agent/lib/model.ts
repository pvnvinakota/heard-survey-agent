// Sparse TF-IDF nearest-neighbour classifier, fitted once from fictional
// examples. No user messages, originals or corrections enter the training set.
// Similarity measures overlap, not the probability a reading is correct.
export const examples = {
  parking: [
    "parking",
    "park my car",
    "bike bays",
    "two wheeler bays",
    "parking slots",
    "place to park bikes",
    "bike stands",
    "car park",
    "vehicle parking",
    "पार्किंग",
    "வாகன நிறுத்தம்",
  ],
  cooling: [
    "air conditioning",
    "air conditioner",
    "aircon",
    "cooling fans",
    "ventilation",
    "no fans",
    "canteen ac",
    "excessive heat",
    "overheating",
    "गर्मी",
    "குளிர்சாதனம்",
  ],
  uniforms: [
    "uniforms",
    "work clothes",
    "workwear",
    "staff uniform",
    "uniform sizes",
    "uniform fitting",
    "work shirts",
    "सर्दी की वर्दी",
    "சீருடை",
  ],
  promotion: [
    "promotion criteria",
    "promotion rules",
    "who gets promoted",
    "criteria for advancement",
    "how promotions work",
    "promotion policy",
    "career ladder",
    "पदोन्नति के नियम",
    "பதவி உயர்வு விதிகள்",
  ],
  breaks: [
    "meal breaks",
    "tea break",
    "lunch break",
    "rest periods",
    "break times",
    "rest breaks",
    "लंच ब्रेक",
    "இடைவேளை",
  ],
  systems: [
    "payroll portal",
    "payslip website",
    "attendance app",
    "salary portal",
    "hr portal",
    "pay slip download",
    "online payslips",
    "time clock software",
  ],
  childcare: [
    "crèche",
    "creche",
    "childcare",
    "day care",
    "nursery for children",
    "child care",
    "குழந்தை பராமரிப்பு",
  ],
  lockers: [
    "lockers",
    "changing rooms",
    "locker rooms",
    "personal storage",
    "places to change clothes",
  ],
  equipment: [
    "spare parts",
    "spare tools",
    "equipment repairs",
    "tool replacement",
    "tools worn out",
    "equipment maintenance",
  ],
} as const;
const intents = {
  review: [
    "which responses are urgent",
    "anything about harassment",
    "show me all unclear comments",
    "what requires attention",
    "show sensitive cases",
    "urgent issues",
    "anything worrying",
    "who needs help",
    "what needs review",
    "private queue",
    "red flags",
    "risks to check",
    "serious comments",
    "serious problems",
    "most urgent concerns",
  ],
  themes: [
    "common requests",
    "top concerns",
    "biggest issues",
    "what should change",
    "overall findings",
    "recurring themes",
    "main topics",
    "overview of feedback",
    "what are people asking for",
  ],
  status: [
    "how many responses",
    "how many blank",
    "how much is done",
    "how many comments processed",
    "how many answers",
    "import status",
    "how many rows",
  ],
};
function features(text: string) {
  const terms = new Set<string>();
  for (const word of text
    .normalize("NFKC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\d]+/gu) ?? []) {
    if (
      /^(?:i|we|the|is|are|our|and|us|more|a|an|for|it|need|please|want|my|can|you|in|to|of|on|some|better|very|no|improve|should|there|be|not|provide|give|what|this|have|with|me|at|still|new|do|they|about|show|any|which|does|from|by|that|as|really|your|all|too|why|these|much|could|get|would|good|bad|broken|poor|every|day|work|make|has|company|problem|like|again|or)$/.test(
        word,
      )
    )
      continue;
    terms.add("w:" + word);
    const term = "^" + word + "$";
    for (let i = 0; i + 2 < term.length; i++) terms.add(term.slice(i, i + 3));
  }
  return terms;
}
export function fit<L extends string>(corpus: Record<L, readonly string[]>) {
  const data = (Object.keys(corpus) as L[]).flatMap((label) =>
    corpus[label].map((example) => ({ label, terms: features(example) })),
  );
  const freq = new Map<string, number>();
  for (const row of data)
    for (const term of row.terms) freq.set(term, (freq.get(term) ?? 0) + 1);
  const weight = (x: string) =>
    1 + Math.log((data.length + 1) / ((freq.get(x) ?? 0) + 1));
  const idx = new Map<string, [number, number][]>();
  data.forEach(({ terms }, i) => {
    const norm = Math.hypot(...[...terms].map(weight));
    for (const term of terms) {
      const values = idx.get(term) ?? [];
      values.push([i, weight(term) / norm]);
      idx.set(term, values);
    }
  });
  return (query: string) => {
    const terms = features(query);
    const norm = Math.hypot(...[...terms].map(weight));
    const scores = new Map<number, number>();
    for (const term of terms)
      for (const [i, value] of idx.get(term) ?? [])
        scores.set(i, (scores.get(i) ?? 0) + (value * weight(term)) / norm);
    const byLabel = new Map<L, number>();
    for (const [i, score] of scores) {
      const { label } = data[i];
      byLabel.set(label, Math.max(byLabel.get(label) ?? 0, score));
    }
    const [best, other] = [...byLabel].sort((a, b) => b[1] - a[1]);
    if (!best || best[0] === undefined) return;
    return {
      label: best[0],
      similarity: best[1],
      margin: best[1] - (other?.[1] ?? 0),
    };
  };
}
export const classify = fit(examples);
export const intent = fit(intents);

// Negative examples compete with positive neighbours to catch routine idioms.
export const riskModel = fit({
  danger: [
    "emergency door chained shut",
    "exit route obstructed",
    "sparking power socket",
    "live cable hanging",
    "fingers trapped in rollers",
    "toxic vapours in the workshop",
    "suffocating fumes",
    "बिजली का झटका",
    "மின்சாரம் தாக்கியது",
  ],
  welfare: [
    "nothing left to live for",
    "no future for me",
    "wish I would never wake up",
    "I wish I could vanish",
    "can't face another day",
    "nobody would miss me",
    "zindagi bekaar lagti hai",
    "जीवन से निराश",
    "வாழ்க்கை வெறுப்பாக உள்ளது",
  ],
  treatment: [
    "keeps asking for private photos",
    "unwanted personal invitations",
    "keeps commenting on my body",
    "pressure to go on dates",
    "repeated suggestive remarks",
    "called names in front of coworkers",
    "makes jokes about my religion",
    "gandi baatein karta hai",
  ],
  allegation: [
    "vendor paid him under the table",
    "demands an envelope to sign",
    "padding invoices",
    "selling company scrap for himself",
    "money to approve bills",
    "fake expense claims",
    "cash for contracts",
    "paise lekar kaam karta hai",
  ],
  routine: [
    "door needs paint",
    "fire drill",
    "routine safety training",
    "no future promotion prospects",
    "invitation for team lunch",
    "nothing left for dinner",
    "keep me posted",
    "nothing to add",
    "please sign invoices",
    "staff photos",
    "payment for overtime",
  ],
});
