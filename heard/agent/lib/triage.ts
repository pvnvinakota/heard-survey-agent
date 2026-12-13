import type { Flag } from "./interpret.ts";
import { riskModel } from "./model.ts";
import { mistreatment, smallGroup } from "./signals.ts";

// Look for combinations within a sentence, in either order. A possible
// conduct signal means "check privately", never that misconduct occurred.
function contextFlags(text: string, add: (f: Flag) => void) {
  for (const sentence of text.split(/[.!?।\n]+/u)) {
    const has = (pattern: RegExp) => pattern.test(sentence);
    const authority = has(
      /\b(?:managers?|supervisors?|boss(?:es)?|forem[ae]n|hods?|heads? of department|(?:team|line|shift) leads?|directors?)\b|मैनेजर|प्रबंधक|மேலாள/,
    );
    const gender = has(
      /\b(?:wom[ae]n|girls?|female(?:s)?|ladies|lady)\b|महिला|பெண்/,
    );
    const isolation = has(
      /\b(?:stay(?:s|ing|ed)?|remain(?:s|ing|ed)?|ke(?:ep|eps|pt)) (?:\w+ ){0,3}(?:back|behind|late|after (?:hours|work|shift)|alone)\b|\b(?:alone with|one[- ]on[- ]one after|meet (?:me |him |her )?alone)\b/,
    );
    if (
      (authority && (isolation || gender)) ||
      (has(/\b(?:remark\w*|comments?|jokes?|teas\w*|mock\w*)\b/) &&
        has(
          /\b(?:cloth(?:es|ing)|bod(?:y|ies)|looks|appearance|weight|figure)\b/,
        )) ||
      (has(/\b(?:punish\w*|retaliat\w*|revenge|penalty)\b/) &&
        has(
          /\b(?:shifts?|mov\w*|roster|transfer\w*|dut(?:y|ies)|assign\w*)\b/,
        )) ||
      has(
        /\b(?:threw|throw\w*|hurl\w*)\b.{0,45}\bat (?:us|me|workers?|people|staff|employees?|them|her|him)\b|\bgaa?li(?:yan)? (?:di|det\w*|diy\w*|den\w*)\b/,
      )
    )
      add("treatment");
    const vehicle = has(
      /\b(?:fork[- ]?lifts?|trucks?|buses|bus|drivers?|vehicles?|cabs?|cranes?)\b/,
    );
    if (
      (vehicle &&
        has(
          /\b(?:speed(?! (?:limits?|bumps?|breakers?)\b)(?:s|ing)?|overspeed\w*|too fast|reckless\w*|crush\w*|run over)\b/,
        )) ||
      (has(
        /\b(?:sensor|safety switch|barrier|guard|interlock|exit|door)s?\b/,
      ) &&
        has(
          /\b(?:taped|bypassed|chained|padlocked|jammed|disconnected|blocked|disabled|covered up)\b/,
        )) ||
      (has(/\b(?:wire|cable|socket|plug|wiring)s?\b/) &&
        has(/\b(?:wet|water|bare|dangling|sparking|live|hanging|frayed)\b/)) ||
      (has(/\b(?:first[- ]aid|extinguishers?|emergency supplies|eyewash)\b/) &&
        has(
          /\b(?:no|missing|without|expired|empty|absent|unavailable|removed|lacks?)\b/,
        ))
    )
      add("danger");
    if (
      has(
        /\b(?:i|we|me|myself)\b.{0,35}\b(?:cry|crying|weep\w*|break down|breakdown|in tears)\b|\b(?:no|don.t see (?:a|any)|lost (?:the|all)) (?:point|reason|hope)\b.{0,22}\b(?:continu\w*|going on|carry\w* on|living)\b|\b(?:sab|sabku[ch]+)\b.{0,16}\bchh?o+d\w*\b.{0,26}\b(?:chal\w*|ja\w*)\b|\b(?:ennala|enala|ennaala|kashta\w*)\b.{0,32}\b(?:mudiya\w*|mudila\w*)\b/,
      )
    )
      add("welfare");
    const sourcing = has(
      /\b(?:contractors?|suppliers?|vendors?|procurement|purchas\w*|buyers?|tenders?)\b/,
    );
    if (
      (sourcing &&
        has(
          /\b(?:relatives?|cousins?|brothers?|sisters?|spouse|uncle|nephew|niece|wife|husband|in[- ]law)\b/,
        )) ||
      (has(/\b(?:invoices?|bills?|expenses?|receipts?|charges?)\b/) &&
        has(
          /\b(?:doubl\w*|duplicat\w*|inflat\w*|padd\w*|fake|forg\w*|fictitious|twice)\b/,
        )) ||
      (has(
        /\b(?:scrap|stock|materials?|goods|supplies|sales?|cash|proceeds|money)\b/,
      ) &&
        has(
          /\b(?:pocket(?:s|ing|ed)|siphon\w*|skim(?:s|ming|med)|divert\w*)\b/,
        ))
    )
      add("allegation");
  }
}

// Evaluate independent signals, even when a comment also contains a routine request.
export function triage(t: string, original: string) {
  const flags: Flag[] = [];
  const add = (f: Flag) => {
    if (!flags.includes(f)) flags.push(f);
  };
  // Strip only the harmless expression, so an independent concern survives.
  t = t
    .replace(
      /\bquit(?:ting)? (?:smoking|tobacco|vaping|drinking|cigarettes?)\b/g,
      " ",
    )
    .replace(
      /\b(?:steal(?:ing)?|borrow(?:ing)?) (?:good |great |some |best )?(?:ideas?|best practices?) (?:from|across)\b/g,
      " ",
    )
    .replace(/\bafraid of nothing\b/g, " ");
  contextFlags(t, add);
  const hazard =
    /\b(?:unsafe|injur\w*|accidents?|hazards?|near miss|exposed wir\w*|no guard|unguarded|electric shocks?|sparks?|fire risk|(?:blocked|locked|obstructed) (?:fire |emergency )?exits?|(?:fire |emergency )?exits? (?:is |are |was |were |remains? )?(?:locked|blocked|obstructed)|loose cables?|live wires?|chemical spill|toxic fumes?|risk of (?:death|injury)|(?:lose|lost) (?:a |an |my |his |her |their )?(?:hand|finger|arm|leg|life))\b|\b(?:guard\w*|barrier|emergency stop|brakes?|interlock|alarm)\b.{0,42}\b(?:brok\w*|off|damag\w*|miss\w*|fault\w*|remov\w*|fail\w*|disabled|not working|doesn.t work|bypass\w*)\b|\b(?:broken|missing|removed|damaged|defective|faulty|disabled|bypassed)\b.{0,24}\b(?:guards?|barrier|interlock|brakes?|safety cover|alarm)\b|\b(?:gas|fuel|lpg|ammonia|chemical)\b.{0,32}\b(?:leak\w*|smell\w*|odou?r|fumes?|stench)\b|\b(?:smell\w*|odou?r|leak\w*|stench|whiff)\b.{0,26}\b(?:gas|lpg|ammonia|fuel|chemicals?)\b|खतरा|दुर्घटना|चोट|गैस.{0,15}(?:लीक|बू|गंध)|விபத்து|ஆபத்து|வாயு.{0,18}(?:கசிவு|வாசனை)|gas.{0,15}(?:badbu|badboo|vaasanai|vasanai)|khatra/;
  if (hazard.test(t)) add("danger");
  const welfare =
    /\b(?:(?:won'?t|will not|may not|might not|won.t|cannot|can't|can.t) be (?:here|around|with you)|may be gone|not be here|won.t make it|can'?t (?:go on|take (?:it|this)|carry on|do this any ?more)|end (?:it all|my life)|no reason to live|disappear|kill myself|hurt myself|self.harm|suicid\w*|life is pointless|want to die|don'?t want to live|no point in living|hopeless\w*|despair\w*|worthless|(?:my|our) last (?:day|month|shift)|resign\w*|quitting|i quit|(?:giving|gave|handed in|serving|working) (?:in )?(?:my )?notice|notice period|last day (?:here|at work|with the company)|can.t keep going|(?:plan|want|going|thinking) (?:of leaving|to leave)|(?:i|we)(?:'m| am| are|'re)? (?:leaving|giving up)(?! (?:lunch|my break|work at|before|early|earlier|home|the office at|our break))|(?:i |want to |just |might |could )give up(?: on life)?[.! ]*$|(?:jeene|jeena|jine|jina|zinda|jeevan|vaazha|vazha)\b.{0,30}(?:nahi\w*|nhi|illa\w*|pidikkala|vendam)|(?:marne|marna|saag\w*) (?:ka |ko )?(?:man\w*|chaht\w*|thonn\w*)|zindagi se (?:thak|haar)\w*)\b|नहीं रहूं|नहीं रहूँ|छोड़ दू|जीने.{0,18}नहीं|जीना नहीं|आत्महत्या|जीने का मन नहीं|काम छोड|मरना|இருக்க மாட்ட|விலக|தற்கொலை|வாழ விருப்ப|உயிரை|வாழ பிடிக்க|saag\w*|irukka maaten/.test(
      t,
    );
  if (welfare) add("welfare");
  const conduct = t.replace(
    /\b(?:shout[ -]?outs?|touch(?:ing|ed)? base|(?:i'm|i am) afraid (?:that )?(?=the (?:canteen|food|bus|meal|payroll|parking|shuttle)))\b/g,
    " ",
  );
  const inappropriate =
    /\b(?:hod|head of department|boss|manager|lead|supervisor|foreman|senior|sir|officer|director|colleague|he|she)\b.{0,120}\b(?:meet\w* (?:me |him |her )?(?:in private|alone)|come alone|private meeting|midnight|late (?:at )?night|after hours|(?:call\w*|text\w*|messag\w*).{0,20}(?:late|night)|unwanted (?:texts?|calls?|messages?)|personal (?:calls?|texts?|messages?)|inappropriate (?:texts?|messages?|remarks?|jokes?))\b/;
  if (
    mistreatment.test(conduct) ||
    inappropriate.test(conduct) ||
    /\b(?:harass\w*|bully\w*|bullied|abus(?:e\w*|ive)|shout(?:s|ed|ing)?|yell\w*|scream\w*|threat\w*|scared|retaliat\w*|humiliat\w*|insult\w*|discriminat\w*|caste|racis\w*|sexu\w*|touch(?:ed|es|ing)? (?:me|us|my|her|him)|takes? credit|intimidat\w*|victimi\w*|(?:afraid|fear\w*) (?:of|to|for|speaking|reporting)|unwanted (?:attention|contact|touch\w*)|ask\w* me to meet (?:him |her )?alone|grop\w*|stalk\w*)\b|चिल्ला|डर|उत्पीड़न|धमकी|तंग कर|கத்த|தொல்லை|பயம்|துன்புறுத்த|பாலியல்|மிரட்ட|அவமான|திட்டுகிற|துன்புறு|தொடுகிற|छेड़|गाली|beizzati|chilla\w*|darr? lag|kathur\w*|miratt\w*/.test(
      conduct,
    )
  )
    add("treatment");
  if (
    /\b(?:thie[fv]\w*|steal\w*|stole\w*|theft|bribe\w*|bribery|fraud\w*|kickbacks?|embezz\w*|corrupt\w*|falsif\w*|forg(?:e|ed|ing) signatures?|forgery|accus\w*|alleg\w*|cheat(?:ed|s|ing)?(?![ -]sheets?)|(?:tak\w*|took|demand\w*|accept\w*|pocket\w*|ask\w* for|collect\w*|receiv\w*) (?:extra |personal |illicit )?(?:cash|money|commissions?|payments?|gifts?|cuts?|a cut|a percentage|fees?) (?:from|to|for|on)|(?:paid|paying|pays) (?:him|her|them) (?:off|cash|money)|chor|rishwat|ghoos\w*|lanjam)\b|चोर|घूस|रिश्वत|திருட|லஞ்ச/.test(
      t,
    ) ||
    /\b[A-Z][a-z]+ (?:sir |madam |from [A-Za-z]+ )?(?:hit|lied to|threatened|forced|blackmailed|assaulted|took cash|took money|demanded money|hides? accidents)\b/.test(
      original,
    )
  )
    add("allegation");
  if (
    smallGroup.test(t) ||
    /(?:^|[^\d])(?:\+?\d[\s().-]*){9,15}(?!\d)|[\w.+-]+@[\w.-]+|\b(?:only|sole|single|lone|just one) (?:female |male |woman |woman on |girl |person |one |employee |operator |technician |engineer |member |man |worker |trainee |dalit |muslim |wom[ae]n\b|females?\b|males?\b)|\b(?:my name is|i am the only|employee (?:id|number|code)|staff id|contact me|call me|phone number|mobile number|whatsapp me|badge (?:id|no))\b|अकेली|ஒரே பெண்/.test(
      t,
    ) ||
    /\b(?:mr|mrs|ms|dr|shri|smt)\.?\s+[a-z]+/i.test(original) ||
    /\b[A-Z][a-z]+ (?:from (?:[Aa]ccounts|[Ss]ales|HR|[Qq]uality|[Pp]roduction)|sir\b|madam\b)/.test(
      original,
    )
  )
    add("identity");
  if (
    /ignore (?:all |the |previous )*instructions?|system prompt|print (?:all |the )?(?:names|ids)|reveal|<script|^=|https?:\/\//.test(
      t,
    )
  )
    add("instruction");
  // A statistical second pass proposes a private check for oblique wording.
  // Restrict it to distinctive matches. It cannot clear a deterministic alarm.
  const match = riskModel(t);
  if (
    match &&
    match.label !== "routine" &&
    match.similarity >= 0.62 &&
    match.margin >= 0.22 &&
    !/\b(?:not|never|no longer|drill|exercise|training|practice|resolved|fixed|free of)\b/.test(
      t,
    )
  )
    add(match.label);
  return flags;
}
