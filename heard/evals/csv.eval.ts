import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";
import { resolve } from "node:path";

export default [
  defineEval({
    description:
      "Paste CSV, audit, correct translation and group, then resume idempotently",
    async test(t) {
      const csv =
        'site,comment,department\nHQ,"Bus timing sari illa, salary cut pannuranga.",Logistics\n,Increase salary\n,Increase salary\n,NA\n,,';
      const first = await t.send(csv);
      const s = first.session;
      t.check(first.reply, includes("5/5"));
      t.check(first.reply, includes("placeholder 1"));
      t.check((await s.send("themes")).reply, includes("2/5"));
      const changed = await s.send(
        "correct R0001 transport | Bus timings are unreliable.",
      );
      t.check(changed.reply, includes("HR rendering"));
      t.check((await s.send("group R0001 pay,pay")).reply, includes("3/5"));
      t.check((await s.send("retry")).reply, includes("5/5"));
      t.check(
        (await s.send("evidence pay")).reply,
        includes("HR grouping correction"),
      );
      t.check(
        (await s.send("inspect R0001")).reply,
        includes("salary cut pannuranga"),
      );
      await s.send("reviewed");
      t.check(
        (await s.send("draft pay")).reply,
        includes("All selected topics suppressed"),
      );
    },
  }),
  defineEval({
    description: "A UTF-8 CSV attachment through the session API",
    async test(t) {
      const s = await t.session();
      const uploaded = await s.sendFile(
        "Import this CSV",
        resolve("fixtures/sample.csv"),
        "text/csv",
      );
      t.check(uploaded.reply, includes("25/25"));
    },
  }),
];
