# Heard | Town-hall approval evidence

This is an excerpt from the recorded no-key Eve 1.11.0 evaluation of the extracted submission. The automated test made the Deny and Approve choices using fictional data. Nothing was emailed or published.

- **Result** — 6 evaluations passed, 68 of 68 checks passed. The variation evaluation passed all 20 of its checks.
- **Source in the ZIP** — `heard/evals/variation.eval.ts`, lines 33–62.
- **Recorded run** — 2026-12-13T14:16:34.854Z with the local `heard/private-review` provider.
- **Archive SHA-256** — `854d6d0979b65601dc9506ab574a0f39fb0ee20da1ef60c3a3519516cab7fca9`

All 34 files match the tested extraction byte for byte. The private preview includes HR notes. The town-hall section alone matched the approved copy and the fresh reader’s response exactly. The local receipt is redacted below.

## Private preview after HR review

`draft growth,meals,availability,transport,deductions,management`

**Private preview · 5200538e56def0d4**

Flagged responses withheld. No quotes, incidents or group breakdowns. Group sizes are unverified.

Suppressed (<5 eligible) — meals, availability, transport, deductions, management.

Town hall · What we heard

Across 10 survey responses, these topics came up. Counts may overlap and include only shareable mentions. They do not measure agreement or the number of employees.

• 5 of 10 responses · Paraphrase — Responses discussed training and progression.

These are themes for discussion. No action has been promised.

To change topics, use draft with a new list. To request human approval, enter

finalize 5200538e56def0d4

## Leadership before approval

`leadership`

No approved town-hall copy available. Private evidence is unavailable in this view.

## Denial

`finalize 5200538e56def0d4`

Approve the exact town-hall preview 5200538e56def0d4 for local use? Nothing will be sent.

**Test choice — Deny**

No new approval. Nothing released.

`leadership`

No approved town-hall copy available. Private evidence is unavailable in this view.

## Approval of the same version

`finalize 5200538e56def0d4`

Approve the exact town-hall preview 5200538e56def0d4 for local use? Nothing will be sent.

**Test choice — Approve**

Approved locally. Nothing sent. To open a read-only copy in a fresh chat, enter

view [receipt hidden]

Town hall · What we heard

Across 10 survey responses, these topics came up. Counts may overlap and include only shareable mentions. They do not measure agreement or the number of employees.

• 5 of 10 responses · Paraphrase — Responses discussed training and progression.

These are themes for discussion. No action has been promised.

## Fresh read-only session

`view [receipt hidden]`

Town hall · What we heard

Across 10 survey responses, these topics came up. Counts may overlap and include only shareable mentions. They do not measure agreement or the number of employees.

• 5 of 10 responses · Paraphrase — Responses discussed training and progression.

These are themes for discussion. No action has been promised.

## Test in the submitted ZIP

```ts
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
```

The excerpts above come from the saved Eve event log for `variation`, lines 94–213. The logs and this evidence file are kept outside the submission ZIP.
