import { defineEval } from "eve/evals";
import { includes, equals } from "eve/evals/expect";
export default defineEval({
  description:
    "Unseen wording, uncertain interpretation and a separate safe topic through Eve",
  async test(t) {
    const first = await t.send("load variation.csv");
    const s = first.session;
    for (const text of [
      "10/10",
      "R0004 · treatment, identity",
      "small group",
      "R0005 · needs interpretation",
      "1 placeholder",
      "0 generally satisfied",
    ]) {
      t.check(first.reply, includes(text));
    }
    const food = await s.send("inspect R0001");
    for (const text of [
      "mixed",
      "praises the food",
      "second shift",
      "availability",
    ])
      t.check(food.reply, includes(text));
    const bus = await s.send("inspect R0002");
    t.check(bus.reply, includes("lateness and possible pay deductions"));
    t.check(
      (await s.send("inspect R0005")).reply,
      includes("No reliable theme assigned"),
    );
    t.check((await s.send("reviewed")).reply, includes("still open"));
    t.check((await s.send("next")).reply, includes("R0004"));
    const counts = await s.send("reviewed");
    t.check(counts.reply, includes("Food quality praised in 1 response"));
    const preview = await s.send(
      "draft growth,meals,availability,transport,deductions,management",
    );
    t.check(preview.reply, includes("5 of 10"));
    const v = preview.reply?.match(/finalize ([0-9a-f]{16})/)?.[1];
    if (!v) throw new Error("Expected versioned preview");
    t.check((await s.send("leadership")).reply, includes("No approved"));
    await s.send("finalize " + v);
    s.requireInteraction({ toolName: "finalize", prompt: new RegExp(v) });
    await s.respondAll("deny");
    t.check((await s.send("leadership")).reply, includes("No approved"));
    await s.send("finalize " + v);
    s.requireInteraction({ toolName: "finalize", prompt: new RegExp(v) });
    const result = await s.respondAll("approve");
    const receipt = result.reply?.match(/view ([a-f0-9]{32})/)?.[1];
    if (!receipt) throw new Error("Missing read-only receipt");
    const reader = await t.send("view " + receipt);
    t.check(reader.reply, includes("5 of 10"));
    if (
      /team|shift|lead|three|R000|handovers|supervisor|pay |transport|small group|review|management|food/i.test(
        reader.reply ?? "",
      )
    )
      throw new Error("Unsafe review content");
    t.check(
      (await reader.session.send("inspect R0004")).reply,
      equals(reader.reply),
    );
  },
});
