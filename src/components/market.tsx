"use client";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { MarketData, SavedItem } from "@/lib/db";
import { analyze, type Deal } from "@/lib/rank";
import type { Assumptions, Strategy } from "@/lib/types";

type Action = "save" | "remove" | "pick" | "unpick";

interface MarketState {
  market: MarketData;
  deals: Deal[];
  saved: SavedItem[];
  assumptions: Assumptions;
  strategy: Strategy;
  message: string | null;
  setStrategy: (s: Strategy) => void;
  setAssumptions: (a: Assumptions) => void;
  act: (listingId: string, action: Action) => void;
  clearMessage: () => void;
}

const Ctx = createContext<MarketState | null>(null);

export function useMarket(): MarketState {
  const value = useContext(Ctx);
  if (!value) throw new Error("useMarket must be used inside MarketProvider");
  return value;
}

export function applyAction(saved: SavedItem[], listingId: string, action: Action): SavedItem[] {
  const without = saved.filter((s) => s.listingId !== listingId);
  const current = saved.find((s) => s.listingId === listingId);
  if (action === "remove") return without;
  if (action === "save") return current ? saved : [...saved, { listingId, pickSlot: null }];
  if (action === "unpick") return saved.map((s) => (s.listingId === listingId ? { ...s, pickSlot: null } : s));
  const free = [1, 2, 3].find((n) => !saved.some((s) => s.pickSlot === n));
  if (!free || current?.pickSlot) return saved;
  return current
    ? saved.map((s) => (s.listingId === listingId ? { ...s, pickSlot: free } : s))
    : [...saved, { listingId, pickSlot: free }];
}

export function MarketProvider({ market, initialSaved, initialAssumptions, children }: {
  market: MarketData; initialSaved: SavedItem[]; initialAssumptions: Assumptions; children: ReactNode;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [assumptions, setLocalAssumptions] = useState(initialAssumptions);
  const [strategy, setStrategy] = useState<Strategy>("flip");
  const [message, setMessage] = useState<string | null>(null);
  const confirmed = useRef(initialSaved);
  const inFlight = useRef(0);
  // Writes run one after another. The first one creates the workspace cookie the others need.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const act = useCallback((listingId: string, action: Action) => {
    setMessage(null);
    setSaved((s) => applyAction(s, listingId, action));
    inFlight.current++;
    queue.current = queue.current.then(async () => {
      try {
        const res = await fetch("/api/shortlist", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ listingId, action }),
        });
        const data = await res.json();
        if (data.saved) confirmed.current = data.saved;
        if (!res.ok) setMessage(data.error ?? "That did not save. Try again.");
      } catch {
        setMessage("No connection. That change was not saved.");
      } finally {
        if (--inFlight.current === 0) setSaved(confirmed.current);
      }
    });
  }, []);

  const setAssumptions = useCallback((a: Assumptions) => {
    setLocalAssumptions(a);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        try {
          const res = await fetch("/api/assumptions", {
            method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(a),
          });
          if (!res.ok) setMessage((await res.json()).error ?? "The assumptions did not save.");
        } catch {
          setMessage("No connection. The assumptions were not saved.");
        }
      });
    }, 400);
  }, []);

  const deals = useMemo(() => analyze(market.listings, assumptions), [market.listings, assumptions]);
  const clearMessage = useCallback(() => setMessage(null), []);
  return (
    <Ctx.Provider value={{ market, deals, saved, assumptions, strategy, message, setStrategy, setAssumptions, act, clearMessage }}>
      {children}
    </Ctx.Provider>
  );
}
