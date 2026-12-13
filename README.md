# Heard · Problem 28 · The 2,000 Comments

Heard gives HR a private way to review anonymous survey feedback in Eve. Inspect urgent comments, check multilingual readings, ask about a plant and choose what can go into a town-hall draft. Only a version approved by a human is available to the separate reader. Nothing is emailed or published.

**[Download the submission ZIP](https://github.com/pvnvinakota/heard-survey-agent/raw/refs/heads/main/submission/Heard_Problem_28.zip)** · [Instructions](heard/README.md) · [Survey guide](heard/GUIDE.md) · [Approval evidence](submission/Heard_approval_evidence.md)

Submit only `submission/Heard_Problem_28.zip`. It contains the 46 files from [heard/](heard/) under one folder. The verification report stays outside the ZIP.

## Run in a terminal

With Node 24 or newer and npm, start at the repository root or the directory containing the extracted `heard` folder.

```sh
cd heard
npm ci
npm run demo
```

Press Enter to send `demo`. Type `next` three times, then `reviewed` and `draft pay,transport`. Copy the displayed `finalize` command for the approval prompt. Type `guide` for the triage checklist.

Use only fictional data on a trusted machine. A local statistical classifier and language rules run without an API key or billing. Unknown wording can still be missed. HR remains responsible for review.

## Verification

The tested archive passed 20 Node tests and 116 checks across nine Eve evaluations. From `heard/`, run `npm run typecheck`, `npm test`, `npm run eval -- --strict` and `npm run build`.

**SHA-256** `3b16ab30cb84a04ca40e386aa102ae01a13a995dde3ac7d1309091515eed9102`
