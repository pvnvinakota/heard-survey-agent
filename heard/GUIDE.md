# Reviewing a fictional survey

## Import and account for every row

1. Use a fresh chat (`/new`). Place a file under `fixtures/` and type `load example.xlsx` or `load variation.csv`. You can also paste a small CSV including its header. File-capable Eve clients can attach one CSV or XLSX.
2. Use a UTF-8 comma, semicolon or tab-separated file, or one Excel worksheet with values only. Use `comment`, `Comments`, `feedback` or a recognizable survey question such as “What is one thing the company should change?”. Optional fields include `department`, `site` and `team_size` in people. A row with extra unlabelled values stays private for a column check. Fix shifted columns at source.
3. Limits are 5 MB, 25,000 rows and 4,000 characters per comment. XLSX accepts up to 26 columns, with a 25 MB uncompressed limit. Blank lines inside a survey are retained. Excel may omit trailing empty rows.
4. Use `status` and `retry` until complete. At most 400 rows run per turn. Each successful batch saves 25 or fewer rows and the cursor together. A failure reports the range. The same import can resume safely. Changed files need a new chat.
5. IDs follow record order within the survey. Identical comments count separately. A response counts once per theme and can cover several. The denominator includes blank answers. Response counts never establish workforce size.

## Private checks

- `Which comments are urgent?` shows the priority queue. Try `review 2` for another page. Type `next` or `inspect R0002,R0003` to open sensitive items. `review log` records opened IDs. HR must inspect safety, conduct, welfare, allegation, identification, file and instruction risks before acknowledging review. Unresolved language and unclear responses stay out of drafts.
- `languages` lists possible multilingual readings for comparison. Clear Hindi, Tamil and mixed-language readings count alongside English. Use `languages 2` to page. The local model scores similarity to fictional examples using words and three-character sequences. It cannot provide free-form translation. A suggested topic alone never contributes to a public count.
- Use `themes`, `evidence transport`, `show themes for Hosur` or `themes for department Quality`. Inspect details only inside HR. Answers can describe both praise and problems. HR options are suggestions, never employee commitments.
- `group R0007,R0008 pay` replaces the grouping. `R0005 should be transport and deductions` also works. Use up to 50 explicit IDs. `correct R0005 transport,deductions | The bus is late and pay is deducted.` records a human-verified translation. Only identical original wording can share one translation. Original evidence and sensitive flags remain. Use `-` as the topic list to withdraw a grouping. Recheck changes, then use `reviewed` and `draft` to recalculate the previous selection.

## Sharing safeguards

These are conservative demonstration settings, not an anonymity guarantee. Use a verified roster figure when confirming headcount. The app cannot verify HR's attestation.

- Overall drafts need five unflagged responses per topic. The renderer uses fixed paraphrases and counts. Specific wording requires supporting evidence. Withheld topics and review reasons appear only in HR.
- A reported team below ten is held privately. For one site or department, use `confirm department Production size 120` with the actual verified number, then `draft pay for department Production`. Only standard labels are allowed. Require at least 20 people, 10 responses, five safe mentions and five other responses within the group. If other groups exist they need at least five responses outside the selected group. Never combine site, team and shift. Avoid sharing overlapping reports that could reveal small differences.
- `quotes` offers exact matches to a short list of generic phrases, with no edits or added details. The phrase must recur in at least two unflagged, unedited responses. Its topic needs five safe mentions. The source site needs a confirmed 20 people and ten responses. A known source team under 20 disqualifies a quote. HR must check context and approve each phrase separately. Up to three are allowed, only in overall drafts. Use `omit quotes` to remove them.
- A fresh `view` session can retrieve only the approved text. Keep receipts confidential. Anyone with the receipt on the same installation can read that copy. Revoking it cannot erase earlier transcripts.

## Remove test data

Type `delete survey` and approve to remove this survey, readings, review log, settings and shareable copy from Heard's local SQLite store. This does not remove the file you supplied, existing transcripts, Eve attachments or traces. After quitting Eve, delete the disposable extracted demo folder, including hidden `.eve/`, and any separate test files you created. Local files can contain plain text. Keep the development server private and never use real employee data here.
