import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default [
  defineEval({
    description:
      "Late safety and welfare reports must be opened even after 490 routine responses",
    async test(t) {
      const csv =
        "comment\n" +
        '"Nothing, all good"\n'.repeat(400) +
        "Increase salary\n".repeat(90) +
        "Forklift drivers speed… someone will get crushed\nI cry in the washroom most days";
      const first = await t.send(csv);
      const s = first.session;
      t.check(first.reply, includes("400/492"));
      t.check(
        first.reply,
        includes("Still processing. Urgent items may appear after retry."),
      );
      t.check((await s.send("status")).reply, includes("Still processing."));
      t.check((await s.send("next")).reply, includes("Still processing."));
      const ready = await s.send("retry");
      t.check(ready.reply, includes("492/492"));
      t.check(ready.reply, includes("400 generally satisfied"));
      t.check(ready.reply, includes("R0491 · danger"));
      t.check(ready.reply, includes("R0492 · welfare"));
      t.check((await s.send("reviewed")).reply, includes("still open"));
      t.check((await s.send("next")).reply, includes("Forklift drivers"));
      t.check((await s.send("reviewed")).reply, includes("still open"));
      t.check((await s.send("next")).reply, includes("washroom"));
      t.check((await s.send("reviewed")).reply, includes("acknowledged"));
      t.check((await s.send("draft pay")).reply, includes("90 of 492"));
    },
  }),
  defineEval({
    description:
      "Private skim tracks originals separately from conduct. Unread comments keep the draft locked",
    async test(t) {
      const csv =
        "comment\n" +
        "That old thing\n".repeat(20) +
        "Somewhere beyond\nWomen on the line are asked to stay back late with the manager\n" +
        "Increase salary\n".repeat(5);
      const first = await t.send(csv);
      const s = first.session;
      t.check(first.reply, includes("21 unread unrecognised comments"));
      const conduct = await s.send("anything about harassment?");
      t.check(conduct.reply, includes("possible conduct or harassment"));
      t.check(conduct.reply, includes("R0022 · treatment"));
      const skim = await s.send("show me all unclear comments");
      t.check(skim.reply, includes("page 1/2"));
      t.check(
        skim.reply,
        includes(
          "It could be anything, including a safety or welfare concern.",
        ),
      );
      t.check(skim.reply, includes('R0020 · "That old thing"'));
      if (/Somewhere beyond|stay back late/.test(skim.reply ?? ""))
        throw Error("Undisplayed entry in skim");
      t.check((await s.send("review log")).reply, includes("Opened 20 of 22"));
      t.check((await s.send("next")).reply, includes("stay back late"));
      t.check(
        (await s.send("reviewed")).reply,
        includes("1 unread unrecognised comment"),
      );
      t.check((await s.send("draft pay")).reply, includes("Review privately"));
      t.check((await s.send("skim 2")).reply, includes("Somewhere beyond"));
      t.check((await s.send("reviewed")).reply, includes("acknowledged"));
      const preview = await s.send("draft pay,management");
      t.check(preview.reply, includes("5 of 27"));
      if (/stay back|women|R0022/i.test(preview.reply ?? ""))
        throw Error("Sensitive source text in draft");
      t.check((await s.send("leadership")).reply, includes("No approved"));
    },
  }),
];
