# Heard · Reviewer verification

The following excerpts come from the terminal demo before the quote disclosure was added to the README. Only that README changed inside [the submission ZIP](Heard_Problem_28.zip). All 20 tests and 116 Eve checks passed again after the edit. The data is fictional. Terminal wrapping is normalized. No raw sensitive responses or reader receipts are included.

| Check | Result |
|---|---|
| Runtime | Node 24.22.3, Eve 1.11.0, no provider credentials |
| Installation and checks | `npm ci`, `npm run typecheck`, `npm run build` passed |
| `npm test` | 20 of 20 tests passed, including 2,000 rows with a failed batch and restart |
| `npm run eval -- --strict` | 9 evaluations, 116 of 116 checks passed |
| Package integrity | All 46 files matched the ZIP after the checks, including both package files |
| ZIP SHA-256 | `3b16ab30cb84a04ca40e386aa102ae01a13a995dde3ac7d1309091515eed9102` |

## Terminal run with the 25-response demo

After `demo`, a premature `reviewed` was blocked. I used `next` three times, then `review log`.

```text
Opened 3 of 3 flagged entries. 0 sensitive responses still to open. R0004 · opened R0002 · opened R0003 · opened
```

After acknowledging the review, I requested a private preview.

```text
> draft pay,transport,ratings
Private preview · 4d53f13c9a3ec356

Unresolved and sensitive responses are private. Only individually approved phrases can appear.

Suppressed by privacy checks — ratings. Fewer than five safe mentions.

Town hall · What we heard

Across 25 survey responses, these topics came up. Counts can overlap. We count responses we can share, not individual people.

What people told us (paraphrased)

• 6 of 25 responses · People asked for higher pay or said wages were too low.

• 7 of 25 responses · People reported problems with the timing or reliability of staff transport.

These are themes for discussion. No action has been promised.

To change topics, use draft with a new list. To request human approval, enter

finalize 4d53f13c9a3ec356

> leadership
No approved town-hall copy available. Private evidence is unavailable in this view.
```

I chose **No** in the first approval prompt, then **Yes** for the same draft version.

```text
> finalize 4d53f13c9a3ec356
Approve the exact town-hall preview 4d53f13c9a3ec356 for local use? Nothing will be sent.
[No]
No new approval. Nothing released.

> leadership
No approved town-hall copy available. Private evidence is unavailable in this view.

> finalize 4d53f13c9a3ec356
Approve the exact town-hall preview 4d53f13c9a3ec356 for local use? Nothing will be sent.
[Yes]
Approved locally. Nothing sent.

> leadership
Town hall · What we heard

Across 25 survey responses, these topics came up. Counts can overlap. We count responses we can share, not individual people.

What people told us (paraphrased)

• 6 of 25 responses · People asked for higher pay or said wages were too low.

• 7 of 25 responses · People reported problems with the timing or reliability of staff transport.

These are themes for discussion. No action has been promised.
```

The approved town-hall text matched the corresponding section of the preview. The [version test](../heard/evals/variation.eval.ts) also denies and approves one version, then opens the receipt in a fresh session. The [privacy test](../heard/evals/privacy.eval.ts) checks stale approvals and revocation.

## Separate plant and quotation checks

For the 19-row plant fixture, I opened the flagged small-team item and confirmed review. I used the fictional HR headcount from the README. The site preview included only the broad plant label and numeric feedback.

```text
> draft transport for Plant 2
Private preview · 707dd8644bf44b6a

One verified group only. No quotes, shift details or team combinations.

Town hall · What we heard

Plant 2 · Across 12 survey responses, these topics came up. Counts can overlap. We count responses we can share, not individual people.

What people told us (paraphrased)

• 6 of 12 responses · People reported problems with the timing or reliability of staff transport.

These are themes for discussion. No action has been promised.
```

After checking the candidate under `quotes`, I chose **Yes** for one screened phrase. The separate overall preview included the exact phrase. No final approval was given in this session.

```text
> quote R0001
Phrase approved for an overall preview of transport. Request a new draft. Final approval is still required.

> draft transport
Private preview · 0686cdfb12b38aa6

Unresolved and sensitive responses are private. Only individually approved phrases can appear.

Town hall · What we heard

Across 19 survey responses, these topics came up. Counts can overlap. We count responses we can share, not individual people.

What people told us (paraphrased)

• 6 of 19 responses · People reported problems with the timing or reliability of staff transport.
Anonymous quote — “Please improve bus timings”

These are themes for discussion. No action has been promised.

> leadership
No approved town-hall copy available. Private evidence is unavailable in this view.
```

The [Eve controls tests](../heard/evals/controls.eval.ts) separately cover denial and approval of a quote, a reader session, removal of the quote in a site preview, and survey deletion.

## Interpretation limits

The [52-case regression panel](../heard/tests/triage.test.ts) combines examples visible in the critique with new fictional cases. It is not the reviewer's original unpublished CSV. Initially one blocked-exit report and one praise variant were missed. After fixes all 24 risk cases raised the expected signal. All 28 routine cases had their expected theme or category without a high-priority alarm. These regression results cannot establish accuracy on unseen data. The local classifier and language rules can miss risk, sarcasm or context. HR must verify sensitive or uncertain readings.
