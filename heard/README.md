# Heard · Problem 28

Lakshmi Venkatesh reviews anonymous survey responses privately before choosing what leadership can see. HR decides every follow-up. Heard never sends or publishes anything.

## Start without a key

Extract the ZIP. In a terminal with Node **26.x** and npm, start in the directory containing `heard`. Only installation needs npm registry access. No account, key, billing or configuration is required.

```sh
cd heard
npm ci
npm run demo
```

This starts **Eve chat itself** (`eve dev --host 127.0.0.1 --no-default-extensions --input demo`). Press Enter to send the prefilled `demo`, or type it if empty. You’ll see the private queue for 25 fictional responses. Try `review 2`, `inspect R0005` or `help`. Use `/new` for another survey and `/exit` to quit.

## One actual conversation (excerpts)

Start a new chat with `/new`. Enter each command after the > sign.

```text
> load variation.csv
Private HR review · 4 flagged responses · page 1/1
R0001 · needs interpretation — Check the language and intended meaning. Tentative — The writer praises the food. Food may run out before the second shift is served.

> inspect R0005
Interpretation — "Needs interpretation. No reliable theme assigned."

> reviewed
Private review acknowledged by HR. No escalation made.

> draft growth,meals,availability,transport,deductions,management
Suppressed (<5 eligible) — meals, availability, transport, deductions, management.
• 5 of 10 responses · Paraphrase — Responses discussed training and progression.

> leadership
No approved town-hall copy available. Private evidence is unavailable in this view.
```

Copy the preview’s `finalize <version>` command. Eve prompts for human approval of that exact text. Denial releases nothing. Approval creates a local copy. Use `/new` and the returned `view <receipt>` to read only that copy. Edits revoke it and require fresh approval.

## Try your own fictional CSV

Save `fixtures/check.csv` as UTF-8 with a `comment` column and optional `department` and `site`. Type `/new` then `load check.csv`. Use `status` and `retry` until complete. SQLite saves 25 rows at a time, up to 400 per turn. Repeated wording counts separately. Themes overlap and count each response once per theme, including blanks in the denominator.

Check `themes` and `evidence transport`. To correct a reading, use `correct R0002 transport,deductions | Verified English wording` with your translation, or `group R0002 transport` for tags only. Review again before `reviewed` and a new draft.

## Scope and checks

Eve instructions guide HR. A local command parser calls typed tools. Rules match phrases, negation and context in English, Hindi, Tamil and some transliterations. Unclear readings go to HR as “needs interpretation”. Rules can miss unfamiliar language, sarcasm and risk signals. Only optional model suggestions use a live provider and send row IDs and comments. Leave `HEARD_AI` and `AI_GATEWAY_API_KEY` unset. Live inference is unverified.

The draft tool excludes flagged rows and requires five eligible mentions per topic. Frequency cannot guarantee anonymity. Only fixed paraphrases and counts pass through, without quotations, incidents or subgroup details. Keep the HR terminal, receipts and `.eve/` private on a trusted machine. Local sessions lack production authentication.

Run `npm run typecheck`, `npm test`, `npm run eval -- --strict` and `npm run build` for checks including retries, 2,000 responses, privacy and approval.
