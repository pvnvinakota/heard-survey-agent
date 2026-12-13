# Heard · Problem 28 · The 2,000 Comments

Heard is an Eve agent for reviewing anonymous employee feedback before a leadership town hall. HR can inspect uncertain readings, correct groupings and preview a draft. A separate reader can access the approved text only after HR confirms that version. Nothing is emailed or published.

**[Download the tested submission ZIP](https://github.com/pvnvinakota/heard-survey-agent/raw/refs/heads/main/submission/Heard_Problem_28.zip)** · [Run the demo](heard/README.md) · [See the approval test results](submission/Heard_approval_evidence.md)

Use `Heard_Problem_28.zip` for submission. It contains the 34 files in [heard/](heard/) under a single project folder. The approval evidence stays outside the ZIP.

## Run with no API key or billing

Use Node 26.x and npm. From the repository root or the directory where you extracted the ZIP, run

```sh
cd heard
npm ci
npm run demo
```

Press Enter to submit the prefilled `demo` in Eve chat. The fictional survey opens in private HR review. Type `help` to see the commands. The local rules can miss unfamiliar expressions, so check uncertain interpretations before relying on them. Use fictional data only.

## Verify the approval flow

The [Eve evaluation](heard/evals/variation.eval.ts#L33-L62) previews a draft, checks that leadership has no copy, denies approval, then approves the same version and opens it in a separate session. The [privacy evaluation](heard/evals/privacy.eval.ts) also checks that editing a draft invalidates its earlier version.

The submitted ZIP passed 68 checks across six Eve evaluations. To rerun them from inside `heard/`, use `npm run eval -- --strict`.

**Submission SHA-256** `854d6d0979b65601dc9506ab574a0f39fb0ee20da1ef60c3a3519516cab7fca9`
