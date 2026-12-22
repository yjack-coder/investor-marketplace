# Decision Log

## The user and the problem, in my own words

Maya buys houses to resell or to rent. She has 10 minutes to cut 40 listings to 3. Success is not a perfect score. It is knowing where to look first, and what to verify before she makes a call.

## Five decisions I made

1. **Decision (product):** two separate rankings, each sorted by one real return.
   **Options:** one blended score, a sortable table, or two rankings.
   **Why:** a blend of resale and rental means nothing in dollars. One real number can be checked with a calculator.
2. **Decision (product):** rank as if repairs run 20% over.
   **Options:** rank on the listing's estimate, or on a pessimistic one.
   **Why:** the repair estimate is the softest input. This moves fragile deals down. P026 shows a $4,680 profit on paper and loses money after the overrun.
3. **Decision (data):** three levels of data problem. Blockers stop the ranking, "verify" items are shown on the card, notes are only information.
   **Options:** hide bad rows, guess the missing values, or explain them.
   **Why:** hidden rows cost Maya good deals, and guesses cost her trust.
4. **Decision (technical):** AI writes the case *against* each deal, ahead of time, and code checks each number.
   **Options:** AI summaries, AI ranking, live AI calls, or none.
   **Why:** the ranking already argues for the deal. Maya needs the other side. Generating ahead means no AI key, cost or delay on the live site.
5. **Decision (hosting):** Vercel with Neon Postgres, and an anonymous workspace cookie in place of a login.
   **Options:** browser storage only, SQLite on a server, or hosted Postgres.
   **Why:** browser storage is not real persistence, and serverless disks are wiped on redeploy.

## Data I changed

The seed has 30 clean listings. The brief says 40 arrive a week and asks what happens when data is wrong, so I added P031 to P040. They are synthetic. Seven have a planted problem: a duplicate, a missing value, $0 repairs, or an extra zero. The original 30 are unchanged.

## Assumptions

- Costs: the defaults in the README are my estimates. If Maya's differ, she changes them and the list re-ranks.
- Maya finances rentals and holds resales for about 6 months. For cash rentals, she sets the down payment to 100%.
- Pending listings are not worth her 10 minutes. A filter brings them back.

## What I cut

Accounts, maps, photos, email alerts, an admin screen, and live AI chat. None of them helps choose 3 houses in 10 minutes.

## What broke

- **The database settings did not load.** The connection string contains `&`, so loading `.env.local` through the shell failed. The seed stopped and every page returned an error. The seed script now reads the file with Node's own `--env-file` option.
- **The first deploy had a different address than expected.** `investor-marketplace.vercel.app` was already taken, so I used the address Vercel assigned.
- **One house took two of the top places**, and the large number did not match the order. Both are described in the [AI log](AI_LOG.md).

## Hosting and cost

Vercel and Neon free tiers, $0 a month at this scale. If 1,000 people came tomorrow, the first problem would be that each page load reads all 40 listings from the database. Listings are the same for everyone, so I would cache them first.

## If I had one more week

1. **Import a weekly file**, because without it the product stops being useful after week one.
2. **Comparable sales** beside each after-repair value, because that estimate drives the resale ranking.
3. **Accounts and alerts**, once there is fresh data worth an alert.
