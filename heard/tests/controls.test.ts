import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openStore, Survey } from "../agent/lib/store.ts";
import { privateChat } from "../agent/lib/chat.ts";
import {
  release,
  publicCopy,
  withheld,
  prepare,
  render,
} from "../agent/lib/release.ts";
import { permitQuote } from "../agent/lib/privacy.ts";
import { readCSV, loadFile } from "../agent/lib/input.ts";
import { interpret } from "../agent/lib/interpret.ts";
import { riskModel } from "../agent/lib/model.ts";
import { route } from "../agent/lib/router.ts";

async function inSurvey(
  fn: (s: Survey, chat: (text: string) => Promise<string>) => Promise<void>,
) {
  const folder = mkdtempSync(join(tmpdir(), "heard-"));
  const db = openStore(folder);
  try {
    const s = new Survey(db, "private");
    await fn(s, (text) => privateChat(s, text));
  } finally {
    db.close();
    rmSync(folder, { recursive: true });
  }
}
const version = (draft: string) => draft.match(/finalize ([a-f0-9]{16})/)![1];
test("No ambient reader binding, even on a first request with summary or share", () =>
  inSurvey(async (s, chat) => {
    for (const c of [
      "leadership",
      "share summary",
      "board",
      "final",
      "view",
      "public",
    ])
      assert.equal(await chat(c), withheld);
    assert.equal(s.db.prepare("SELECT count(*) AS n FROM viewers").get()?.n, 0);
    assert.match(await chat("demo"), /25\/25/);
    for (const c of [
      "load final-survey.csv",
      "load board feedback.xlsx",
      "load summary.csv",
    ]) {
      const action = route(c);
      assert.ok(typeof action !== "string" && action.toolName === "hr_review");
    }
  }));
test("XLSX, question header, delimiters, blanks and limits", async () => {
  const x = readCSV(await loadFile("example.xlsx"));
  assert.equal(x.length, 4);
  assert.equal(x[1].comment, "वेतन बढ़ाना चाहिए");
  assert.equal(x[2].comment, "");
  assert.equal(x[3].comment, "Improve buses, please");
  const rows = readCSV(
    'Comments;Dept;Location;Team size\n"Old; new";QA;Hosur;6\n;IT\n',
  );
  assert.equal(rows[0].teamSize, 6);
  assert.equal(rows[0].comment, "Old; new");
  assert.equal(rows[1].site, "");
  assert.equal(
    readCSV(
      "What is one thing the company should change?\tSite\nNew uniforms\tA",
    )[0].site,
    "A",
  );
  assert.throws(() => readCSV("Comment;Feedback\nA;B"));
  assert.equal(readCSV("comment\n" + "NA\n".repeat(10001)).length, 10001);
  assert.throws(() => readCSV("comment\n" + "NA\n".repeat(25001)));
});
test("The learned safety check can add an oblique signal. Uncertain matches never invent a theme.", () => {
  for (const [text, f] of [
    ["Exit door chained shut again", "danger"],
    ["He keeps commenting about my body", "treatment"],
    ["I wish I could just vanish", "welfare"],
    ["Contractors pay cash for contracts", "allegation"],
  ] as const) {
    assert.equal(riskModel(text)?.label, f);
    assert.ok(interpret(text).flags.includes(f));
  }
  assert.equal(
    interpret("Nothing left for lunch").flags.includes("welfare"),
    false,
  );
  assert.equal(interpret("Food is not bad.").foodQuality, undefined);
  assert.equal(
    interpret("I am leaving earlier to get the bus").flags.includes("welfare"),
    false,
  );
  assert.deepEqual(interpret("Place for two wheelers please").tags, []);
});
test("Quote approval, group suppression, deletion and revocation are enforced on stored data", () =>
  inSurvey(async (s, chat) => {
    await chat("load plant.csv");
    await chat("next");
    await chat("reviewed");
    assert.throws(() => permitQuote(s, "R0001"));
    assert.match(await chat("quotes"), /No safe quotes/);
    await chat("confirm site Hosur size 6");
    assert.throws(
      () => prepare(s, ["transport"], { name: "Hosur" }),
      /withheld/,
    );
    assert.throws(
      () => prepare(s, ["transport"], { name: "Plant 2" }),
      /withheld/,
    );
    await chat("confirm site Plant 2 size 200");
    assert.throws(() => permitQuote(s, "R0001"));
    await chat("quotes");
    assert.throws(() => permitQuote(s, "R0019"));
    permitQuote(s, "R0001");
    const draft = prepare(s, ["transport"]);
    assert.match(draft, /Anonymous quote/);
    assert.throws(() =>
      render([{ key: "transport", n: 5, quotes: ["My boss is Jane"] }], 25),
    );
    assert.throws(() =>
      render(
        [{ key: "transport", n: 5, quotes: ["Please improve bus timings"] }],
        25,
        "site|Plant 2",
      ),
    );
    assert.throws(() =>
      render([{ key: "transport", n: 5 }], 25, "site|Plant 2, Quality"),
    );
    assert.throws(() =>
      render([{ key: "transport", n: 8 }], 10, "site|Plant 2"),
    );
    const token = release(s, version(draft)).match(/view (\w+)/)![1];
    const reader = new Survey(s.db, "guest");
    assert.match(publicCopy(reader, token), /Anonymous quote/);
    await chat("omit quotes");
    assert.equal(publicCopy(reader), withheld);
    assert.throws(() => release(s, version(draft)), /Stale/);
    const rev = prepare(s, ["transport"], { name: "Plant 2" });
    assert.doesNotMatch(
      rev.split("Town hall ·")[1],
      /Anonymous quote|shift|Quality/,
    );
    release(s, version(rev));
    s.erase();
    assert.equal(publicCopy(s), withheld);
    assert.equal(s.rows().length, 0);
    assert.equal(s.seen().size, 0);
    assert.equal(s.get("site|Plant 2"), "");
  }));
test("Bulk edits are all-or-nothing and cannot wash out a sensitive flag", () =>
  inSurvey(async (s, chat) => {
    await chat("demo");
    await assert.rejects(chat("group R0007,R0013 transport"), /Only feedback/);
    assert.deepEqual(s.rows()[6].tags, ["pay"]);
    await chat("correct R0007,R0008 pay | Raise wages");
    assert.equal(s.rows()[7].corrected, true);
    await chat("R0005 should be transport and deductions");
    assert.deepEqual(s.rows()[4].tags, ["transport", "deductions"]);
    await chat("inspect R0002,R0003,R0004");
    await chat("reviewed");
    await chat("group R0002,R0003 pay");
    assert.match(await chat("reviewed"), /2 sensitive/);
    assert.ok(s.rows()[2].flags.includes("allegation"));
  }));
test("Repeated bilingual operational feedback is specific, with no site attached", () =>
  inSurvey(async (s, chat) => {
    await privateChat(
      s,
      "import",
      "Comments;Location\n" +
        "Khaana kharab hai aur doosri shift mein khatam ho jata hai;Plant 1\n".repeat(
          5,
        ),
    );
    await chat("reviewed");
    const draft = prepare(s, ["meals", "availability"]);
    assert.match(draft, /second shift/);
    assert.doesNotMatch(draft, /Plant 1|Khaana/);
  }));

test("400 all-good answers do not manufacture a mandate and a rare urgent row stays first", () =>
  inSurvey(async (s, chat) => {
    const csv =
      "comment\n" +
      '"Nothing, all good."\n'.repeat(400) +
      "That old thing\n".repeat(205) +
      "Another gas odour near dispatch";
    await privateChat(s, "import", csv);
    const result = await chat("retry");
    assert.match(result, /400 generally satisfied/);
    assert.ok(
      result.indexOf("R0606 · danger") >= 0 &&
        result.indexOf("R0606 · danger") <
          result.indexOf("R0401 · needs interpretation"),
    );
    assert.equal(s.rows().filter((r) => r.tags.length).length, 0);
    assert.match(await chat("next"), /R0606/);
    assert.match(await chat("reviewed"), /205 unread unrecognised comments/);
    assert.throws(() => prepare(s, ["pay"]), /Review privately/);
    for (let page = 1; page <= 11; page++) {
      const pageText = await chat("skim");
      assert.ok(pageText.includes("page " + page + "/11"));
      assert.equal(s.seen().size, 1 + Math.min(205, page * 20));
    }
    assert.match(await chat("reviewed"), /acknowledged/);
    assert.throws(() => prepare(s, ["pay"]), /suppressed/);
  }));

test("Page numbers stay stable on reread. Only complete visible originals count, including uncertain translations", () =>
  inSurvey(async (s, chat) => {
    const long = "xyz ".repeat(970) + "END";
    const csv =
      "comment\n" +
      (long + "\n").repeat(4) +
      "यह क्या हुआ\nஇது என்ன\nSomething or other\nMy supervisor wants me to stay late";
    const first = await privateChat(s, "import", csv);
    assert.match(first, /7 unread unrecognised comments/);
    assert.equal(s.seen().size, 0);
    await assert.rejects(chat("group R0001,R0002 pay"), /Open R0001/);
    await assert.rejects(
      chat("correct R0005 pay | Wage increase"),
      /Open R0005/,
    );
    await assert.rejects(chat("skim 4"), /Choose a skim page/);
    const second = await chat("skim 2");
    assert.match(second, /यह क्या हुआ/);
    assert.match(second, /இது என்ன/);
    assert.match(second, /R0004/);
    assert.doesNotMatch(second, /R0003 · |stay late/);
    assert.equal(s.seen().size, 4);
    assert.equal(await chat("skim 2"), second);
    assert.match(await chat("reviewed"), /3 unread unrecognised comments/);
    const preview = await chat("quick skim");
    assert.equal(preview.match(/END"/g)?.length, 3);
    assert.equal(s.seen().size, 7);
    assert.match(await chat("reviewed"), /still open/);
    assert.match(await chat("next"), /stay late/);
    assert.match(await chat("reviewed"), /acknowledged/);
  }));
test("A manager mentioned alongside women or isolation stays private even at high volume", () =>
  inSurvey(async (s, chat) => {
    await privateChat(
      s,
      "import",
      "comment\n" +
        "Women attend a meeting with our supervisor\n".repeat(5) +
        "I was alone with the shift lead\nMy boss keeps us back after work",
    );
    assert.ok(s.rows().every((r) => r.flags.includes("treatment")));
    assert.match(await chat("anything about harassment?"), /7 flagged/);
    assert.equal(s.seen().size, 0);
    assert.match(await chat("skim"), /No originals/);
    assert.equal(s.seen().size, 0);
    for (let i = 0; i < 7; i++) await chat("next");
    await chat("reviewed");
    assert.throws(() => prepare(s, ["management"]), /suppressed/);
  }));
test("Unrecognised language or linkage requires an original unless supported by a theme", async () => {
  const { requiresInspection } = await import("../agent/lib/report.ts");
  for (const flag of ["language", "linkage"] as const) {
    const sample = {
      ...interpret("Increase salary"),
      id: "R0001",
      comment: "Increase salary",
      department: "",
      site: "",
      flags: [flag],
    };
    assert.equal(requiresInspection(sample), false);
    assert.equal(requiresInspection({ ...sample, why: {} }), true);
    assert.equal(requiresInspection({ ...sample, tags: [] }), true);
    assert.equal(requiresInspection({ ...sample, category: "unclear" }), true);
  }
});

test("The HR summary distinguishes requests for a raise from other pay questions", () =>
  inSurvey(async (s, chat) => {
    await chat("load review.csv");
    await chat("next");
    assert.match(await chat("reviewed"), /3 unread unrecognised comments/);
    await chat("skim");
    const summary = await chat("reviewed");
    assert.match(
      summary,
      /Pay arrangements · 5\/10\. Tentative finding \(2 mentions\)/,
    );
    const preview = prepare(s, ["pay"]);
    assert.match(
      preview,
      /5 of 10 responses · Responses discussed pay arrangements/,
    );
    assert.doesNotMatch(preview, /higher pay|R0005|manager|supervisor/);
  }));
