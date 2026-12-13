# Heard · Problem 28 · The 2,000 Comments

Heard gives HR a private way to review anonymous survey feedback in Eve. Inspect urgent comments, check multilingual readings, ask about a plant and choose what can go into a town-hall draft. Only a version approved by a human is available to the separate reader. Nothing is emailed or published.

**[Download the submission ZIP](https://github.com/pvnvinakota/heard-survey-agent/raw/refs/heads/main/submission/Heard_Problem_28.zip)** · [Instructions](heard/README.md) · [Survey guide](heard/GUIDE.md) · [Approval evidence](submission/Heard_approval_evidence.md)

Submit only `submission/Heard_Problem_28.zip`. It contains the 48 files from [heard/](heard/) under one folder. The verification report stays outside the ZIP.

## Run in a terminal

With Node 24 or newer and npm, start at the repository root or the directory containing the extracted `heard` folder.

```sh
cd heard
npm ci
npm run demo
```

Press Enter to send `demo`. Type `next` three times, then `reviewed` and `draft pay,transport`. Copy the displayed `finalize` command for the approval prompt. Type `guide` for the triage checklist.

Use only fictional data on a trusted machine. A local statistical classifier and language rules run without an API key or billing. An independent reviewer found 34 errors in 51 unfamiliar comments on an earlier version. The full set was unavailable to retest. Risks can still be missed. HR must open every sensitive or unrecognised original before confirming review. Try `/new`, `load review.csv`, `next`, `reviewed`, then `skim` to see this safeguard.

## Verification

The tested archive passed 28 Node tests and 149 checks across 11 Eve evaluations. From `heard/`, run `npm run typecheck`, `npm test`, `npm run eval -- --strict` and `npm run build`.

**SHA-256** `886ec2a5be12541190fca453af33344e6fbe0595dd8626076c0c93e50c6ae65b`
