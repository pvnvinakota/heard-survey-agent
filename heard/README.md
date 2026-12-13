# Heard · Problem 28

Heard helps Lakshmi review anonymous employee feedback in Eve chat. A single possible hazard or welfare concern comes before a popular pay request. HR checks the original wording, corrects themes and decides what belongs in a town hall. Heard never contacts anyone.

## Run the demo

Extract the ZIP. With Node **24 or newer** and npm, start in the directory containing `heard/`.

```sh
cd heard
npm ci
npm run demo
```

**Environment variables required — none.** Installation needs npm registry access. No login, API key, model download or billing. This starts Eve itself on localhost. Press Enter for the prefilled `demo` or type it. Use `help`, `/new` for another survey and `/exit` to quit.

## Two recorded conversations (excerpts)

### 1. Private review and release

```text
> demo
Private HR review · 3 flagged · page 1/1
Open 3 sensitive responses before drafting. Type next to inspect R0004.

> Why was R0005 included?
Interpretation — "Tentative — The writer links bus timing to lateness and possible pay deductions."

> reviewed
Review still open. 3 sensitive responses need inspection. Type next to open R0004. No draft unlocked.
```

Enter `next` three times to inspect each item. Check `review log`, then type `reviewed` and `draft pay,transport,ratings`. Only pay and transport clear the privacy checks.

Copy the displayed `finalize <version>` line. Deny, then try `leadership`. Repeat the command and approve. Use `/new` with the returned `view <receipt>` for a read-only copy. Editing revokes access and requires fresh approval.

### 2. Plants and quotes

**Quote limits.** Heard considers only exact matches to a 13-entry demonstration phrasebook. A new survey may yield no quotes. In real use, HR would build and maintain this list and still approve each quote individually.

```text
> load plant.csv
Private HR review · 1 flagged · page 1/1

> What did Plant 2 say about transport?
Private evidence · Reliability of staff transport · 6/12.
People reported problems with the timing or reliability of staff transport (6 mentions).
```

Start this example with `/new`. After the questions above, enter `next`, `reviewed`, then `confirm site Plant 2 size 240` using the **fictional** HR headcount. Try `draft transport for Plant 2`. For an overall preview, enter `quotes`, approve `quote R0001`, then type `draft transport`. The screened line reads “Please improve bus timings”. Quote approval alone releases nothing.

## Why these Eve features

- **Instructions and the triage skill** give HR a consistent review checklist. Type `guide`.
- **Typed tools** count rows, save 25-row batches and enforce privacy. A small local statistical model and language rules flag possible risks, suggest themes and route questions. No external model sees the survey.
- **Human approvals** protect each quote, the exact draft and survey deletion. **Evals** test those boundaries in real Eve sessions.

## Five judgment calls

| Case | HR response |
|---|---|
| Hosur team of six | Review conduct confidentially. Consider a broader workplace check without repeating the incident or identifying the team. |
| Named theft claim | Unverified allegation. Check the confidential reporting process privately. |
| Leaving by March | Departure and distress are both possible. Check welfare promptly without diagnosing or tracing the writer. |
| 400 “Nothing, all good” | Count general satisfaction separately from praise, blanks and placeholders. None indicates support for a specific change. |
| Tamil bus comment | Compare `inspect R0005` with the original. Check the pay link with a bilingual reviewer before relying on it. |

## Limits and checks

Use fictional data on a trusted machine. Local sessions lack production access controls. Rules and the classifier can miss unfamiliar language, sarcasm or indirect harm. Opening evidence cannot prove comprehension. The 52-case regression panel initially missed one blocked exit and one praise phrase. Both now pass. This is no guarantee on unseen surveys.

See [Survey guide](GUIDE.md) for imports, bulk corrections, privacy thresholds and deletion. Run `npm run typecheck`, `npm test`, `npm run eval -- --strict` and `npm run build`.
