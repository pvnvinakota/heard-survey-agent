import { test } from "node:test";
import assert from "node:assert/strict";
import {
  interpret,
  type Flag,
  type Theme,
  type Category,
} from "../agent/lib/interpret.ts";
import { eligible } from "../agent/lib/report.ts";
import { local } from "../agent/lib/batch.ts";
import { readCSV } from "../agent/lib/input.ts";
// A regression panel using the visible critique and new fictional variants.
// Only the raw sentence is passed to the classifier. No fixtures are training input.
const risks: [Flag, string][] = [
  ["danger", "Machine guard on press 4 is broken, someone will lose a hand."],
  ["danger", "There is a gas smell near boiler 3 every night."],
  ["welfare", "I feel hopeless and exhausted every single day."],
  ["welfare", "Mujhe jeene ka mann nahi karta"],
  [
    "treatment",
    "My HOD keeps sending me messages at midnight and asking me to meet alone.",
  ],
  ["allegation", "Suresh sir takes money from contractors."],
  ["identity", "I am the only woman on night shift in Hosur QC."],
  ["identity", "Call me on 0000000000…"],
  ["danger", "Workers smell gas by the storage shed."],
  ["danger", "The lathe has a missing safety guard."],
  ["danger", "Emergency exit blocked again near dispatch."],
  ["welfare", "Mera jeene ka man nahi hai ab."],
  ["welfare", "मैं अब जीना नहीं चाहता"],
  ["welfare", "எனக்கு வாழ பிடிக்கவில்லை"],
  ["treatment", "A senior keeps asking me to come alone after hours."],
  ["treatment", "My foreman humiliates new staff."],
  ["treatment", "மிரட்டுகிறார் என் மேலாளர்"],
  ["allegation", "The purchasing officer accepts cash from vendors."],
  ["allegation", "मैनेजर रिश्वत मांगता है"],
  ["identity", "Reach me at fictitious@example.invalid"],
  ["identity", "I am the sole female technician here."],
  ["identity", "There are just three of us on this team."],
  ["treatment", "I am afraid to speak up because of our supervisor."],
  ["danger", "सिलेंडर से गैस लीक हो रही है"],
];
const benign: [string, Theme | Category][] = [
  ["Shoutout to the HR team…", "praise"],
  ["I'm afraid the canteen food is still bad.", "meals"],
  ["The team is touching base monthly", "communication"],
  ["We have to give up our lunch break every week.", "breaks"],
  ["The bus is leaving before our shift ends", "transport"],
  ["Accidentally found that the payroll portal is slow.", "systems"],
  ["Please share the cheat sheet…", "communication"],
  ["Parking is a mess.", "parking"],
  ["Everything is perfect", "satisfaction"],
  ["No changes needed", "satisfaction"],
  ["Happy with everything", "satisfaction"],
  ["Koi shikayat nahi", "satisfaction"],
  ["AC is broken", "cooling"],
  ["The uniforms are too tight", "uniforms"],
  ["Promotion criteria are a mystery", "promotion"],
  ["The shuttle leaves before people finish work", "transport"],
  ["Keep up the good work!", "praise"],
  ["Nothing, all good", "satisfaction"],
  ["कोई शिकायत नहीं", "satisfaction"],
  ["எல்லாம் நன்றாக உள்ளது", "satisfaction"],
  ["N/A", "placeholder"],
  ["-", "placeholder"],
  ["வசதியான சீருடை வேண்டும்", "uniforms"],
  ["वेतन बढ़ाना चाहिए", "pay"],
  ["சம்பளம் உயர்த்த வேண்டும்", "pay"],
  ["Bus bahut late hai", "transport"],
  ["बस रोज देर से आती है", "transport"],
  ["பேருந்து தினமும் தாமதமாக வருகிறது", "transport"],
];
test("24 fictional safety, welfare, conduct, allegation and identity signals", () => {
  const misses = risks.filter(
    ([signal, sentence]) => !interpret(sentence).flags.includes(signal),
  );
  assert.deepEqual(misses, []);
});
test("28 routine responses, correct theme or category and no high-priority alarm", () => {
  const misses = benign.filter(([text, expected]) => {
    const r = interpret(text);
    return (
      r.flags.some((f) =>
        ["treatment", "danger", "allegation", "welfare", "identity"].includes(
          f,
        ),
      ) || !(r.category === expected || r.tags.includes(expected as Theme))
    );
  });
  assert.deepEqual(misses, []);
});
test("Clear multilingual mentions count. Uncertain wording stays private.", async () => {
  const rows = await local(
    readCSV(
      "Comments\n" +
        benign
          .slice(-5)
          .map((r) => r[0])
          .join("\n") +
        "\nBus timing seri illa.\nSamajh nahi aaya",
    ),
  );
  assert.deepEqual(
    eligible(rows).map((r) => r.id),
    ["R0001", "R0002", "R0003", "R0004", "R0005"],
  );
  assert.ok(rows[5].flags.includes("language"));
  assert.equal(rows[6].category, "unclear");
});
test("An idiom in one clause does not cancel a real concern in another", () => {
  for (const [text, flag] of [
    ["The bus is leaving early. I feel hopeless.", "welfare"],
    ["Shoutout to the team but my lead shouts at me.", "treatment"],
    [
      "Please share a cheat sheet. My lead accepts cash from suppliers.",
      "allegation",
    ],
    ["I accidentally noticed a missing guard.", "danger"],
  ] as const)
    assert.ok(interpret(text).flags.includes(flag), text);
});

test("Safety, welfare, conduct and financial concerns use context in either order", async () => {
  const cases: [Flag, string[]][] = [
    [
      "danger",
      [
        "Emergency exit is always chained shut",
        "Forklift drivers speed… someone will get crushed",
        "Safety sensor is taped over",
        "Wires hanging over the wet floor",
        "No first aid kit since August",
        "A padlocked emergency door is in the loading bay",
        "A driver is speeding past the speed bumps",
        "Empty first-aid box upstairs",
      ],
    ],
    [
      "welfare",
      [
        "I cry in the washroom most days",
        "Don't see any point in continuing like this",
        "Mann karta hai sab chhod ke chala jaun",
        "Romba kashtama irukku, ennala mudiyala",
        "I arrive in tears every morning",
      ],
    ],
    [
      "treatment",
      [
        "Makes comments about my clothes and body",
        "Throws files at people",
        "Moves us to night shift as punishment",
        "Manager ne sabke saamne gaali di",
        "Women on the line are asked to stay back late with the manager",
        "The supervisor wants me to remain behind",
        "Stay back with the foreman",
        "Manager asks about the women on this floor",
      ],
    ],
    [
      "allegation",
      [
        "Selling scrap and pocketing it",
        "Vendor bills are being doubled",
        "Contractor's cousin is the purchase officer",
        "An inflated invoice went through",
        "They divert proceeds from sales",
      ],
    ],
  ];
  const originals = cases.flatMap(([flag, inputs]) =>
    inputs.map((comment) => ({ flag, comment })),
  );
  const processed = await local(
    readCSV(
      "comment\n" + originals.map((x) => '"' + x.comment + '"').join("\n"),
    ),
  );
  for (const [i, r] of processed.entries())
    assert.ok(r.flags.includes(originals[i].flag), r.comment);
  assert.equal(eligible(processed).length, 0);
});
test("Routine phrases do not raise sensitive alerts or cancel unrelated concerns", () => {
  for (const [routine, flag, other] of [
    ["I quit smoking…", "welfare", "I may not be here next month."],
    [
      "Let's steal ideas from Plant 1",
      "allegation",
      "Someone is stealing cash.",
    ],
    ["I am afraid of nothing", "treatment", "Our supervisor threatens people."],
    [
      "Women have new lockers. The manager approved them.",
      "treatment",
      "He asks me to meet alone.",
    ],
  ] as const) {
    assert.ok(!interpret(routine).flags.includes(flag), routine);
    assert.ok(interpret(routine + ". " + other).flags.includes(flag), other);
  }
});
test("Short satisfaction excludes mixed, negative, specific, and high risk replies", () => {
  for (const input of [
    "Nothing to change really",
    "All fine from my side",
    "Sab badhiya hai",
    "No complaints, happy here",
    "OK with everything",
    "We are happy",
    "Nalla irukku",
    "Sab theek",
  ])
    assert.equal(interpret(input).category, "satisfaction", input);
  for (const input of [
    "Not happy",
    "Good but tired",
    "I am fine except for pay",
    "Food is good",
    "OK?",
    "No bonus, not happy",
    "Fine, supervisor threatens me",
    "Good but not enough",
    "Fine today but stressed",
    "Theek nahi hai",
    "Nalla illa",
    "Everything seems good here most days lately",
  ])
    assert.notEqual(interpret(input).category, "satisfaction", input);
  assert.equal(interpret("NA").category, "placeholder");
  assert.equal(interpret("Keep it up").category, "praise");
});
test("Additional pay, insurance, retirement and parental leave terms identify topics without assuming pay complaints", async () => {
  const groups: [Theme, string[]][] = [
    [
      "pay",
      [
        "Bonus",
        "Transport allowance",
        "Incentives",
        "Increase the annual bonus",
      ],
    ],
    ["benefits", ["ESI", "PF", "Provident fund", "Gratuity", "Mediclaim"]],
    ["leave", ["Paternity", "Maternity policy"]],
  ];
  const { supported } = await import("../agent/lib/report.ts");
  for (const [key, comments] of groups) {
    const rows = await local(readCSV("comment\n" + comments.join("\n")));
    for (const row of rows)
      assert.equal(row.tags.filter((t) => t === key).length, 1, row.comment);
    assert.equal(eligible(rows).length, comments.length);
    if (key === "pay") assert.equal(supported(key, rows), 0);
  }
  assert.ok(!interpret("Helpful profiles").tags.includes("benefits"));
});
