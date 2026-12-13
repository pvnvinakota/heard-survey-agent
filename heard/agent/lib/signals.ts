// Build evidence from independent cues. Only private reports see these details.
export const food =
  /\b(?:canteen|kantin|cante+n|food|meals?|lunch(es)?|dinners?|breakfasts?|khaa?na|saap+a[dtr]\w*|sapa[dtr]\w*)\b|खान[ाे]|कैंटीन|உணவ|சாப்பா|கேன்டீ/;
export const shortage =
  /\b(?:r(?:uns?|an|unning) out|already gone|gone by|sold out|(?:never|not) (?:enough|available)|no (?:food|meals?|lunch|dinner|more food)|(?:nothing|none) (?:is )?left|(?:food|meal) shortage|doesn.t last|(?:food|lunch|khana) (?:is )?finish(?:es|ed)|bach\w*.{0,24}n[a]?h[iy]\w*|n[a]?hi\w*.{0,16}bach\w*|kha?ta+m|theer\w*|kidaik(?:ala|kala|kadhu|kavillai))\b|கிடைக்கவில்லை|தீர்ந்து|बचता ही नहीं|बचता नहीं|खत्म|नहीं मिलता|नहीं बच/;
const second =
  /\b(?:(?:second|2nd|d(?:oo?|uu?)sr(?:i|ee|e|a))[- ]+(?:shift|pali|paali)|shift[- ]*(?:2|two|ii))\b|இரண்டாவது|दूसर[ीे]|द्वितीय/;
const later =
  /\b(?:(?:late|later|night|evening|afternoon)[- ]+shift|shift[- ]*b)\b|இரவு|रात/;
const positive =
  /\b(?:good|great|excellent|delicious|tasty|love|enjoy\w*|a(?:ch|cch|cc)h?[aie]+|badhi?ya|badiya|mast|nalla\w*)\b|अच्छ|बढ़िया|நல்ல|நன்றாக/;
const negative =
  /\b(?:kharab|kharaab|bad|poor|stale|awful|terrible|cold|tasteless)\b|खराब|மோச/;

export function mealSignals(text: string) {
  const shift = second.test(text)
    ? "second shift"
    : later.test(text)
      ? "later shifts"
      : "";
  const clauses = text
    .split(/[,;.!?]|\b(?:but|par|lekin|however|yet|aur)\b|लेकिन|ஆனால்/)
    .filter((c) => food.test(c));
  const praise = clauses.some(
    (c) =>
      positive.test(c) &&
      !/\b(?:not|never|isn.t|na?hi\w*|illai)\b|नहीं|இல்லை/.test(c),
  );
  const uncertain = clauses.some((c) =>
    /\b(?:not|isn.t|is not|never|no longer|wasn.t|hardly)\b.{0,12}\b(?:poor|bad|good|terrible|tasty|stale|great|awful|delicious)\b|(?:अच्छ|खराब).{0,12}नहीं|(?:நல்ல|மோச).{0,12}இல்லை|\b(?:a[cc]+h+h?a|kharab)\b.{0,8}\bnahi/.test(
      c,
    ),
  );
  const criticism = !uncertain && clauses.some((c) => negative.test(c));
  const denied =
    /(?:never|doesn.t|does not|no longer|don.t|didn.t) (?:runs?|sells?|ran|sold) out|no shortage|always enough|enough (?:is )?left/.test(
      text,
    );
  const short = !!shift && food.test(text) && shortage.test(text) && !denied;
  const quality: "praise" | "criticism" | undefined =
    praise && !criticism
      ? "praise"
      : criticism && !praise
        ? "criticism"
        : undefined;
  const assessment =
    quality === "praise"
      ? "The writer praises the food."
      : quality === "criticism"
        ? "The writer criticizes the food."
        : "";
  const gap = short
    ? "Food may run out before " +
      (shift === "second shift" ? "the second shift is" : "later shifts are") +
      " served."
    : "";
  return {
    short,
    uncertain,
    shift,
    quality,
    denied,
    gloss: [assessment, gap].filter(Boolean).join(" "),
  };
}

export const deduction =
  /deduct\w*|dock(?:s|ed|ing) (?:my |our |the )?(?:pay|salary|wages?|earnings)|dock(?:ed|ing)\b|salary.?cut|pay.?cut|cut pann|cutting (?:our |my )?(?:pay|salary)|kat[at]\w*|katt? (?:hai|raha)|kaat\w*|pidikk\w*|कटौत|कटत|काट|பிடித்த|பிடிக்க|கழி|குறைக்க/;
const loss =
  /\b(?:los(?:e|es|ing)|lost|loss of|missing|forfeit\w*|shorted|reduc\w*|less)\b.{0,45}\b(?:pay|wages?|salary|earnings|income|paid (?:hours|time|minutes))\b|\b(?:pay|wages?|salary)\b.{0,26}\b(?:lost|reduced|withheld|short|missing|lower)\b|\b(?:unpaid|without pay|not paid|no pay)\b/;
const late =
  /\b(?:late(?:ness)?|delays?|delayed|tardy|miss\w* (?:the )?(?:punch|clock)|(?:after|past|beyond)\b.{0,32}\b(?:clock[- ]?in|punch[- ]?in|shift (?:starts?|begins?)|start|starting|reporting|sign[- ]?in))\b|தாமத|லேட்|देर|लेट/;
export function lossSignals(text: string) {
  const denied =
    /\b(?:no|without|never|not|don.t|doesn.t|isn.t|aren.t|didn.t)\b.{0,24}\b(?:lose|losing|loss|deduct\w*|dock\w*|cut|reduced|late)\b|\bpay (?:is )?unaffected\b/.test(
      text,
    );
  return { lost: loss.test(text), late: late.test(text), denied };
}

export const mistreatment =
  /\b(?:mock(?:s|ed|ing)? (?:me|us|our|my|his|her|their|the team|workers|staff|people|employees)|ridicul\w*|belittl\w*|taunt\w*|demean\w*|derid\w*|jeer\w*|sneer\w*|laugh\w* at (?:me|us)|mak\w* fun of|call\w* (?:me|us) names|put(?:s|ting)? (?:me|us) down)\b/;
export const smallGroup =
  /\b(?:(?:team|crew|group|section|unit|department) (?:of |has |is )?(?:just |only )?(?:[1-9]|one|two|three|four|five|six|seven|eight|nine)\b|(?:[1-9]|one|two|three|four|five|six|seven|eight|nine)(?:[- ](?:person|member|strong)[- ](?:team|group|crew|unit)| of us| (?:people|members) (?:in|on) (?:our|the) (?:team|crew|unit)))\b|\b(?:tiny|small)[- ](?:team|group|unit|crew)\b/;
