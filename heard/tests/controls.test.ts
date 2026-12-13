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
    await chat("reviewed");
    assert.throws(() => prepare(s, ["pay"]), /suppressed/);
  }));
