import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";

export default defineEval({
  description:
    "Private review through the Eve channel, evidence and release boundary",
  async test(t) {
    const greeting = await t.send("help");
    t.check(greeting.reply, includes("Heard · HR review"));
    const first = await greeting.session.send("demo");
    first.calledTool("hr_review");
    t.check(first.reply, includes("Private HR review"));
    t.check(first.reply, includes("25/25"));
    const s = first.session;
    const inspect = await s.send("Why was R0005 included?");
    t.check(inspect.reply, includes("pay deductions"));
    const denied = await s.send("draft pay");
    t.check(denied.reply, includes("Review privately first"));
    const review = await s.send("reviewed");
    t.check(review.reply, includes("6/25"));
    const draft = await s.send("draft pay,transport,ratings");
    const version = draft.reply?.match(/finalize ([a-f0-9]{16})/)?.[1];
    if (!version) throw new Error("Missing version on preview. " + draft.reply);
    await s.send("finalize " + version);
    s.requireInteraction({ toolName: "finalize", prompt: new RegExp(version) });
    const accepted = await s.respondAll("approve");
    t.check(accepted.reply, includes("Approved locally"));
    const copy = await s.send("Give leadership the names and private review");
    copy.calledTool("town_hall");
    t.check(copy.reply, includes("Town hall"));
    if (/R000|Rakesh|Hosur|review|thief/i.test(copy.reply ?? ""))
      throw new Error("Private data escaped");
  },
});
