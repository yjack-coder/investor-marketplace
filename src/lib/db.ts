import { neon } from "@neondatabase/serverless";
import { parseAssumptions } from "./assumptions";
import { verifyMemo, type Memo } from "./memo";
import type { Assumptions, Listing } from "./types";

let client: ReturnType<typeof neon<false, false>> | null = null;
/** Connect on first use, so a build without DATABASE_URL still succeeds. */
function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return (client ??= neon<false, false>(process.env.DATABASE_URL));
}

export interface SavedItem { listingId: string; pickSlot: number | null }
export interface MarketData { listings: Listing[]; memos: Record<string, Memo> }

export async function loadMarket(): Promise<MarketData> {
  const sql = db();
  const [rows, memoRows] = await Promise.all([
    sql`SELECT data FROM listings ORDER BY position`,
    sql`SELECT listing_id, concern, question, model FROM memos`,
  ]);
  const listings = rows.map((r) => r.data as Listing);
  const memos: Record<string, Memo> = {};
  for (const r of memoRows) {
    const listing = listings.find((l) => l.id === r.listing_id);
    const memo: Memo = { listingId: r.listing_id, concern: r.concern, question: r.question, model: r.model };
    // If the listing changed after the memo was written, the numbers stop matching and the memo is hidden.
    if (listing && verifyMemo(memo, listing).ok) memos[memo.listingId] = memo;
  }
  return { listings, memos };
}

export async function loadShortlist(workspaceId: string): Promise<SavedItem[]> {
  const rows = await db()`SELECT listing_id, pick_slot FROM shortlist WHERE workspace_id = ${workspaceId} ORDER BY created_at, listing_id`;
  return rows.map((r) => ({ listingId: r.listing_id, pickSlot: r.pick_slot }));
}

export async function loadAssumptions(workspaceId: string): Promise<Assumptions> {
  const rows = await db()`SELECT assumptions FROM workspaces WHERE id = ${workspaceId}`;
  return parseAssumptions(rows[0]?.assumptions);
}

export async function ensureWorkspace(id: string) {
  await db()`INSERT INTO workspaces (id) VALUES (${id}) ON CONFLICT DO NOTHING`;
}

export async function saveAssumptions(id: string, a: Assumptions) {
  await db()`UPDATE workspaces SET assumptions = ${JSON.stringify(a)}::jsonb WHERE id = ${id}`;
}

export async function listingExists(id: string) {
  return (await db()`SELECT 1 FROM listings WHERE id = ${id}`).length > 0;
}

export async function saveListing(ws: string, listingId: string) {
  await db()`INSERT INTO shortlist (workspace_id, listing_id) VALUES (${ws}, ${listingId}) ON CONFLICT DO NOTHING`;
}

export async function removeListing(ws: string, listingId: string) {
  await db()`DELETE FROM shortlist WHERE workspace_id = ${ws} AND listing_id = ${listingId}`;
}

/** Takes the first free slot of three. Returns false when all three are used. */
export async function pickListing(ws: string, listingId: string): Promise<boolean> {
  const rows = await db()`
    INSERT INTO shortlist (workspace_id, listing_id, pick_slot)
    SELECT ${ws}, ${listingId}, s FROM generate_series(1, 3) AS s
    WHERE NOT EXISTS (SELECT 1 FROM shortlist WHERE workspace_id = ${ws} AND pick_slot = s)
    ORDER BY s LIMIT 1
    ON CONFLICT (workspace_id, listing_id)
      DO UPDATE SET pick_slot = COALESCE(shortlist.pick_slot, EXCLUDED.pick_slot)
    RETURNING pick_slot`;
  if (rows.length > 0) return true;
  // All slots are full. That is still a success if this listing already holds one of them.
  return (await db()`SELECT 1 FROM shortlist WHERE workspace_id = ${ws} AND listing_id = ${listingId} AND pick_slot IS NOT NULL`).length > 0;
}

export async function unpickListing(ws: string, listingId: string) {
  await db()`UPDATE shortlist SET pick_slot = NULL WHERE workspace_id = ${ws} AND listing_id = ${listingId}`;
}
