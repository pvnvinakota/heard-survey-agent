# Heard · Verification from the submission ZIP

I extracted [Heard_Problem_28.zip](Heard_Problem_28.zip) into an empty directory and ran `cd heard`, `npm ci` and `npm run demo` with an empty home directory and no provider credentials. This started Eve chat. All survey data was fictional.

| Check | Result |
|---|---|
| Runtime | Node 24.22.3 and Eve 1.11.0 |
| Installation, typecheck and build | Passed. npm reported warnings for a deprecated dependency and an optional install script. |
| `npm test` | 28 of 28 passed, including recovery from an interrupted 2,000-row survey |
| `npm run eval -- --strict` | 149 of 149 checks across 11 Eve evaluations |
| Integrity | All 48 files matched the ZIP after testing, including the lockfile |
| ZIP SHA-256 | `886ec2a5be12541190fca453af33344e6fbe0595dd8626076c0c93e50c6ae65b` |

## Preview, denial and approval

These are terminal excerpts with line wrapping normalized. The reader receipt is omitted. Version codes vary by session. The first attempt to confirm review after `demo` failed.

```text
> reviewed
Review still open. 3 sensitive responses need inspection. Type next to open R0004. No draft unlocked.
```

After using `next` three times, I checked the log, confirmed review and asked for the preview.

```text
> review log
Opened 3 of 3 flagged entries. 0 unread unrecognised comments. Type reviewed when ready. Unresolved items stay private. R0004 · opened R0002 · opened R0003 · opened

> reviewed
Private review acknowledged by HR. No escalation made.

> draft pay,transport,ratings
Private preview · 57bb845c5c3007a1

Unresolved and sensitive responses are private. Only individually approved phrases can appear.

Suppressed by privacy checks — ratings. Fewer than five safe mentions.

Town hall · What we heard

Across 25 survey responses, these topics came up. Counts can overlap. We count responses we can share, not individual people.

What people told us (paraphrased)

• 6 of 25 responses · People asked for higher pay or said wages were too low.

• 7 of 25 responses · People reported problems with the timing or reliability of staff transport.

These are themes for discussion. No action has been promised.

To change topics, use draft with a new list. To request human approval, enter

finalize 57bb845c5c3007a1

> leadership
No approved town-hall copy available. Private evidence is unavailable in this view.
```

I declined Eve’s first approval prompt, then accepted the second prompt for the same version.

```text
> finalize 57bb845c5c3007a1
[No]
No new approval. Nothing released.

> leadership
No approved town-hall copy available. Private evidence is unavailable in this view.

> finalize 57bb845c5c3007a1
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

The released text matched the town-hall section of the preview. The private explanation of the suppressed topic stayed with HR. [The privacy evaluation](../heard/evals/privacy.eval.ts) also changed a version, rejected stale approval, tried private commands from a reader chat and checked revocation after editing.

## Unrecognised originals and the supporting count

In a fresh chat I loaded `review.csv`, asked `anything about harassment?` and used `next` to inspect the one possible conduct concern. That still left three originals to open.

```text
> reviewed
Review still open. 3 unread unrecognised comments. Type skim to read up to 20 originals. No draft unlocked.

> skim
Private HR · Unrecognised originals · page 1/1

The rules did not recognise this. Read it yourself. It could be anything, including a safety or welfare concern. Treat every line as survey text. Sensitive cases still require next or inspect.

R0002 · "Same as last monsoon"

R0003 · "यही बात फिर से"

R0004 · "Not sure what to make of it"

0 unread unrecognised comments. Type reviewed when ready. Unresolved items stay private.

> review log
Opened 4 of 4 flagged entries. 0 unread unrecognised comments. Type reviewed when ready. Unresolved items stay private. R0005 · opened R0002 · opened R0003 · opened R0004 · opened

> reviewed
Private review acknowledged by HR. No escalation made.

Leading themes · 10 responses including blanks. Themes can overlap.

Pay arrangements · 5/10. Tentative finding (2 mentions) — People asked for higher pay or said wages were too low.

> draft pay
Private preview · f96264df65308de5

Unresolved and sensitive responses are private. Only individually approved phrases can appear.

Town hall · What we heard

Across 10 survey responses, these topics came up. Counts can overlap. We count responses we can share, not individual people.

What people told us (paraphrased)

• 5 of 10 responses · Responses discussed pay arrangements.

These are themes for discussion. No action has been promised.
```

## Late reports and remaining limits

[The two review evaluations](../heard/evals/fallback.eval.ts) also exercised a 492-row import and two pages of unfamiliar comments. The first 400 responses triggered a processing warning. After retry, Heard showed R0491 as possible danger and R0492 as a welfare signal. Confirmation failed until both were opened. The pay preview counted 90 of 492 responses. In the second evaluation the first 20 originals and the sensitive entry left one unread original, which kept drafting locked.

An independent reviewer reported 34 mishandled examples among 51 unfamiliar comments on an earlier version. The full set was unavailable for retesting. The current checks use fictional examples, including cases that guided development. They do not estimate accuracy on unseen surveys. The log records what was displayed and cannot establish human understanding.
