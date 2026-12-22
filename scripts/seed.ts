/** Creates the tables and loads listings and memos. Safe to run again: it never touches saved shortlists. */
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import type { Memo } from "../src/lib/memo";
import type { Listing } from "../src/lib/types";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
const sql = neon(process.env.DATABASE_URL);
const schema = readFileSync("db/schema.sql", "utf8").replace(/--.*$/gm, "");
const listings: Listing[] = JSON.parse(readFileSync("data/listings.json", "utf8"));
const memos: Memo[] = JSON.parse(readFileSync("data/memos.json", "utf8"));

for (const statement of schema.split(";").map((s) => s.trim()).filter(Boolean)) await sql.query(statement);
await sql`
  INSERT INTO listings (id, position, data)
  SELECT x->>'id', ord, x FROM jsonb_array_elements(${JSON.stringify(listings)}::jsonb) WITH ORDINALITY AS t(x, ord)
  ON CONFLICT (id) DO UPDATE SET position = EXCLUDED.position, data = EXCLUDED.data`;
await sql`
  INSERT INTO memos (listing_id, concern, question, model)
  SELECT x->>'listingId', x->>'concern', x->>'question', x->>'model' FROM jsonb_array_elements(${JSON.stringify(memos)}::jsonb) AS x
  ON CONFLICT (listing_id) DO UPDATE SET concern = EXCLUDED.concern, question = EXCLUDED.question, model = EXCLUDED.model`;
console.log(`Loaded ${listings.length} listings and ${memos.length} memos.`);
