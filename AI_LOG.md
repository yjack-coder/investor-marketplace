# AI Log

## Tools I used

- **Claude Code (Claude Opus 5.6):** planning, code, tests, deployment, and first drafts of these documents.
- **Claude Sonnet 5.6:** wrote the "case against" memos, called from `scripts/generate-memos.ts`.
- **Qwen3-TTS (local):** the video narration is a clone of my own voice.
- **Whisper (local):** transcribed the narration to check it against the script.

## Three prompts that mattered

1. *"Check the GitHub instructions and the attached email first, and then tell me step by step how to build and complete this."* This produced a plan and a trial calculation on the 30 listings before any code. The trial exposed contradictions in the seed data, such as "New" listings 87 days old. Those became the data checks.
2. *"Start building."* (translated from Chinese) Claude Code built from that plan: formulas and tests first, then screens.
3. The memo prompt in [`scripts/generate-memos.ts`](scripts/generate-memos.ts): *"write the strongest honest case AGAINST buying it... Use ONLY numbers from that listing's facts."* The output is shown in the product only after code checks it.

## Where the AI was wrong

- **The list looked out of order.** The cards showed profit in large type but were ranked by return, so $73k sat above $97k. All tests passed. A screenshot review caught it. The large number is now always the one that sets the order.
- **One house took two places.** A duplicate listing held rank 3, so the top cards read 1, 2, 4. Duplicates now go to their own group, with a test.
- **The memo checker rejected good drafts.** The first run rejected 4 drafts, all for the same reason: my code wrote losses as "$-22,000", and the model copied it. The drafts are in [`docs/memo-rejections-run1.json`](docs/memo-rejections-run1.json). Losses are now given as a positive shortfall.

## How the work was verified

- P021 was worked out step by step and those values are fixed in the tests. The loan formula is tested against the published $599.55 payment on $100,000 at 6% for 30 years.
- Tests cover missing inputs, the exact 70% boundary, an extra zero, duplicates, and damaged saved settings.
- A browser script ran the whole flow at phone and desktop size: pick, refresh, a refused fourth pick, compare, and change an assumption.
- The same browser script passed on the live site. A saved pick was also checked after a redeploy.

## What was done without AI

I chose the track, approved the plan, and chose how to present the video. AI did most of the building. On a team, I would not let AI decide alone which assumptions are reasonable for a real market, or which data problems are safe to ignore.

## Full history

[docs/ai-history.md](docs/ai-history.md). Personal notes unrelated to this project, account details and secrets are removed.
