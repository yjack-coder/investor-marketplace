/**
 * Asks Claude for the case against each listing, checks every number, and retries with the
 * exact mistakes named. Rejected drafts are kept in data/memo-rejections.json as evidence.
 * Listings that already have a passing memo are skipped, so a rerun only fills the gaps.
 * Uses the Claude Code CLI, so no API key is stored anywhere.  Run: npx tsx scripts/generate-memos.ts
 */
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { listingFacts, verifyMemo, type Memo } from "../src/lib/memo";
import type { Listing } from "../src/lib/types";

const run = promisify(execFile);
const MODEL = "claude-sonnet-5-6";
const MAX_TRIES = 3;
const listings: Listing[] = JSON.parse(readFileSync("data/listings.json", "utf8"));
const saved: Memo[] = existsSync("data/memos.json") ? JSON.parse(readFileSync("data/memos.json", "utf8")) : [];
const kept = saved.filter((m) => listings.some((l) => l.id === m.listingId && verifyMemo(m, l).ok));
const pending = listings.filter((l) => !kept.some((m) => m.listingId === l.id));
const rejections: { listingId: string; attempt: number; bad: string[]; concern: string; question: string }[] = [];

const prompt = (batch: Listing[], notes: Map<string, string[]>) => `You are a skeptical real estate analyst. For each listing write the strongest honest case AGAINST buying it.
Return ONLY a JSON array of {"listingId","concern","question"}.
- concern: at most 2 short sentences, under 45 words. Specific to this house, about how its facts combine. No generic warnings.
- question: one question the investor should ask the listing agent, under 25 words.
- Use ONLY numbers from that listing's facts. Do not calculate new numbers. Do not write number words. Write dollars with $, percentages with %.
- Do not invent neighborhood, market, or condition facts. Do not mention the address.
- If a fact is missing, that gap may be the concern.
${batch.map((l) => {
  const facts = listingFacts(l).map((f) => `${f.name}: ${f.unit === "usd" ? "$" + Math.round(f.value).toLocaleString("en-US") : f.unit === "pct" ? f.value.toFixed(1) + "%" : f.value.toLocaleString("en-US", { useGrouping: !f.name.includes("year") })}`);
  const bad = notes.get(l.id);
  return `\n${l.id} | ${l.property_type}, ${l.city} ${l.state}, status ${l.status}\n${facts.join("; ")}${bad ? `\nYour last draft used numbers that are not facts: ${bad.join(", ")}. Remove them.` : ""}`;
}).join("\n")}`;

async function ask(text: string): Promise<Omit<Memo, "model">[]> {
  const { stdout } = await run("claude", ["-p", text, "--model", MODEL, "--tools", "", "--setting-sources", ""], { maxBuffer: 1e7, timeout: 170000, cwd: "/tmp" });
  return JSON.parse(stdout.slice(stdout.indexOf("["), stdout.lastIndexOf("]") + 1));
}

async function handle(batch: Listing[]): Promise<Memo[]> {
  const done: Memo[] = [];
  let todo = batch;
  const notes = new Map<string, string[]>();
  for (let attempt = 1; attempt <= MAX_TRIES && todo.length; attempt++) {
    const drafts = await ask(prompt(todo, notes));
    const retry: Listing[] = [];
    for (const l of todo) {
      const d = drafts.find((x) => x.listingId === l.id);
      const result = d ? verifyMemo(d, l) : { ok: false, bad: ["no draft returned"] };
      if (d && result.ok) done.push({ listingId: l.id, concern: d.concern, question: d.question, model: MODEL });
      else {
        rejections.push({ listingId: l.id, attempt, bad: result.bad, concern: d?.concern ?? "", question: d?.question ?? "" });
        notes.set(l.id, result.bad);
        retry.push(l);
      }
    }
    todo = retry;
  }
  return done;
}

const size = 5;
const batches = Array.from({ length: Math.ceil(pending.length / size) }, (_, i) => pending.slice(i * size, (i + 1) * size));
const memos = [...kept, ...(await Promise.all(batches.map(handle))).flat()].sort((a, b) => a.listingId.localeCompare(b.listingId));
writeFileSync("data/memos.json", JSON.stringify(memos, null, 1));
writeFileSync("data/memo-rejections.json", JSON.stringify(rejections, null, 1));
console.log(`${memos.length}/${listings.length} memos passed. ${rejections.length} drafts rejected.`);
