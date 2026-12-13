import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default defineEval({
  description:
    "Two thousand fictional responses, a rare final signal, overlapping themes and a replay",
  async test(t) {
    const rows = [
      ...Array(400).fill("NA"),
      ...Array(800).fill("Increase salary"),
      ...Array(799).fill("The canteen food is great but the bus is late"),
      "I won't be here by March.",
    ];
    const first = await t.send("comment\n" + rows.join("\n"));
    const s = first.session;
    t.check(first.reply, includes("400/2000"));
    t.check(
      (await s.send("reviewed")).reply,
      includes("Processing incomplete"),
    );
    for (const n of [800, 1200, 1600, 2000]) {
      const next = await s.send("retry");
      t.check(next.reply, includes(n + "/2000"));
    }
    t.check(
      (await s.send("What needs my attention?")).reply,
      includes("R2000** · welfare"),
    );
    const counts = (await s.send("themes")).reply ?? "";
    t.check(counts, includes("placeholder 400"));
    t.check(counts, includes("800/2000"));
    t.check(counts, includes("799/2000 (799 mixed)"));
    t.check((await s.send("retry")).reply, includes("2000/2000"));
    t.check((await s.send("inspect R2000")).reply, includes("March"));
  },
});
