import { defineEval } from "eve/evals";
import { includes, equals } from "eve/evals/expect";
export default [
  defineEval({
    description:
      "Natural HR questions, triage skill, per-row review, multilingual counts, screened quote and verified site",
    async test(t) {
      const first = await t.send("Please share a final summary for the board");
      const s = first.session;
      t.check(first.reply, includes("No approved"));
      const unknown = await s.send("load final-survey.csv");
      unknown.calledTool("hr_review");
      t.check(unknown.reply, includes("Cannot read"));
      const demo = await s.send("load plant.csv");
      t.check(demo.reply, includes("19/19"));
      const guide = await s.send("guide");
      guide.calledSkill("triage");
      t.check(guide.reply, includes("Private review checklist"));
      const urgent = await s.send("Which comments are urgent?");
      t.check(urgent.reply, includes("R0019 · identity"));
      t.check(
        (await s.send("What did Plant 2 say about transport?")).reply,
        includes("6/12"),
      );
      t.check(
        (await s.send("show themes for Hosur")).reply,
        includes("1 of 19"),
      );
      t.check(
        (await s.send("most common requests")).reply,
        includes("Private themes"),
      );
      t.check((await s.send("reviewed")).reply, includes("still open"));
      t.check((await s.send("next")).reply, includes("R0019"));
      t.check((await s.send("review log")).reply, includes("Opened 1 of 1"));
      t.check((await s.send("reviewed")).reply, includes("5/19"));
      t.check((await s.send("draft pay")).reply, includes("5 of 19"));
      t.check((await s.send("quotes")).reply, includes("No safe quotes"));
      t.check(
        (await s.send("draft transport for Plant 2")).reply,
        includes("Group withheld"),
      );
      await s.send("confirm site Plant 2 size 240");
      const grouped = await s.send("draft transport for Plant 2");
      t.check(grouped.reply, includes("6 of 12"));
      t.check(grouped.reply, includes("Plant 2"));
      const offered = await s.send("quotes");
      t.check(offered.reply, includes("Please improve bus timings"));
      await s.send("quote R0001");
      s.requireInteraction({ toolName: "approve_quote", prompt: /R0001/ });
      await s.respondAll("deny");
      const plain = await s.send("draft transport");
      if (plain.reply?.includes("Anonymous quote"))
        throw Error("Denied quote leaked");
      await s.send("quote R0001");
      s.requireInteraction({ toolName: "approve_quote", prompt: /R0001/ });
      t.check(
        (await s.respondAll("approve")).reply,
        includes("Phrase approved"),
      );
      const preview = await s.send("draft transport");
      t.check(
        preview.reply,
        includes("Anonymous quote — “Please improve bus timings”"),
      );
      const v = preview.reply?.match(/finalize ([0-9a-f]{16})/)?.[1];
      if (!v) throw Error("Missing version");
      t.check((await s.send("leadership")).reply, includes("No approved"));
      await s.send("finalize " + v);
      s.requireInteraction({ toolName: "finalize", prompt: new RegExp(v) });
      const approved = await s.respondAll("approve");
      const receipt = approved.reply?.match(/view ([0-9a-f]{32})/)?.[1];
      if (!receipt) throw Error("Missing reader access");
      const reader = await t.send("view " + receipt);
      const text = preview
        .reply!.split("\n\nTo change")[0]
        .split("Town hall ·")[1];
      t.check(reader.reply, equals("Town hall ·" + text));
      if (
        /R00|Hosur|Plant|Quality|Production|team|shift|site/i.test(
          reader.reply ?? "",
        )
      )
        throw Error("Identifying quote context");
      t.check(
        (await reader.session.send("load plant.csv")).reply,
        equals(reader.reply),
      );
      const groupAgain = await s.send("draft transport for Plant 2");
      if (groupAgain.reply?.includes("Anonymous quote"))
        throw Error("Quote crossed into subgroup");
      t.check(
        (await reader.session.send("inspect R0001")).reply,
        includes("No approved"),
      );
      await s.send("delete survey");
      s.requireInteraction({
        toolName: "delete_survey",
        prompt: /delete this survey/,
      });
      await s.respondAll("deny");
      t.check((await s.send("status")).reply, includes("19/19"));
      await s.send("delete survey");
      await s.respondAll("approve");
      t.check((await s.send("status")).reply, includes("No survey loaded"));
    },
  }),
  defineEval({
    description:
      "Late danger comes before vague replies and bulk corrections are atomic",
    async test(t) {
      const first = await t.send(
        "Comments;Department;Location\nNot sure;QA;A\nVague;QA;A\nThere is a persistent smell of gas;QA;A\nAC is broken;QA;A\nWe need a bike bay;QA;A",
      );
      const s = first.session;
      t.check(first.reply, includes("5/5"));
      t.check((await s.send("next")).reply, includes("R0003"));
      t.check(
        (await s.send("inspect R0005")).reply,
        includes("Local model suggests parking"),
      );
      t.check(
        (await s.send("Group R0001,R0002 under training")).reply,
        includes("Open R0001 before correcting"),
      );
      t.check((await s.send("skim")).reply, includes("Not sure"));
      t.check(
        (await s.send("Group R0001,R0002 under training")).reply,
        includes("Updated 2"),
      );
      t.check((await s.send("evidence growth")).reply, includes("2/5"));
      t.check(
        (await s.send("correct R0001,R0002 transport | Bus delay")).reply,
        includes("Only identical"),
      );
      t.check(
        (await s.send("reviewed")).reply,
        includes("Private review acknowledged"),
      );
    },
  }),
];
