# Pick 3

Pick 3 helps a real estate investor choose the 3 listings worth a closer look, out of 40, in under 10 minutes.

**Live URL:** https://investor-marketplace-nine.vercel.app
**Track:** 1. Investor Marketplace
**Video walkthrough:** https://investor-marketplace-nine.vercel.app/walkthrough.mp4

## The problem

Maya gets about 40 listings a week and has 10 minutes between meetings. Her spreadsheet holds the numbers but hides the answer. She needs to know where to look first, why, and what could be wrong with the data.

## What I built

1. **Open the site.** Three houses are already ranked, each with a plain reason and the data to check before calling.
2. **Switch between "Renovate and resell" and "Buy and rent".** They have separate rankings, because a good resale is not always a good rental.
3. **Open a listing.** See the verdict, each line of the math, a repair-overrun slider, and an AI-written case against the deal.
4. **Press "Add to my 3".** Up to three picks, saved in the database. "Save for later" keeps the maybes.
5. **Open "Saved"** to compare them side by side.
6. **Open "Assumptions"** to change any percentage. The list re-ranks at once.

No login. Each browser gets its own private workspace.

## The math

Percentages are defaults. Maya can change all of them.

| Measure | Formula |
| --- | --- |
| Total cost (resell) | price + 2% buying costs + repairs + 10% repair buffer + 1% of price × 6 months holding |
| Profit | after-repair value − 8% selling costs − total cost |
| Return on cost | profit ÷ total cost |
| 70% rule (shown, not used to rank) | price ≤ 70% of after-repair value − repairs |
| Net operating income | yearly rent − 45% expenses |
| Cap rate | net operating income ÷ (price + repairs) |
| Cash-on-cash return | (net operating income − loan payments) ÷ (25% down + 2% buying costs + repairs) |

Loan: 30 years at 7%. Income tax is not included. The defaults are my estimates, not market data.

**Ranking:** return on cost (resell) or cash-on-cash return (rent), calculated as if repairs cost 20% more than the estimate. One number, no blended score.

**Worked example, P021:** 360,000 × 92% = 331,200. Costs are 189,000 + 3,780 + 27,000 + 2,700 + 11,340 = 233,820. Profit is **$97,380**, or 41.6%.

## Key decisions

1. Two rankings, no blended score.
2. Bad data is shown and explained, not hidden or guessed.
3. The AI argues against each deal, and code checks its numbers.

Full list: [DECISION_LOG.md](DECISION_LOG.md)

## Architecture

- **Next.js on Vercel.** One codebase for pages and API.
- **Neon Postgres.** Listings, AI memos, workspaces, shortlists.
- **`src/lib`** holds the logic with no UI or database code: `finance.ts` (returns), `checks.ts` (data problems), `rank.ts` (order), `memo.ts` (AI number check).
- **AI memos** are generated ahead of time by `scripts/generate-memos.ts`. The live site makes no AI calls and needs no AI key.
- **Cost:** $0 a month on free tiers at this scale.

## Running locally

Needs Node 22 and a Postgres database on [Neon](https://neon.tech) (the app uses Neon's HTTP driver).

```sh
git clone https://github.com/yjack-coder/investor-marketplace.git
cd investor-marketplace
npm install
cp .env.example .env.local   # then set DATABASE_URL
npm run seed                 # creates tables, loads data, safe to repeat
npm run dev                  # http://localhost:3000
```

## Tests

`npm test` covers the return formulas against separately worked examples, a published loan-payment figure, missing inputs, each data check, ranking and duplicates, and the AI number check. `npm run typecheck` checks types.

## AI usage

[AI_LOG.md](AI_LOG.md) and the full history in [docs/ai-history.md](docs/ai-history.md).

## Known limitations

- After-repair value, repairs and rent are taken from the listing. There are no comparable sales behind them.
- The memo check proves a number is on the listing. It cannot prove that the sentence around it is right.
- Duplicate matching ignores case and punctuation, but not "Drive" versus "Dr".
- Clearing cookies loses the workspace, and it does not follow Maya to another device.
- New listings are loaded with a script. There is no import screen.
