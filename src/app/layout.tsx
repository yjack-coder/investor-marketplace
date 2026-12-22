import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { MarketProvider } from "@/components/market";
import { Header } from "@/components/header";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { loadAssumptions, loadMarket, loadShortlist } from "@/lib/db";
import { readWorkspaceId } from "@/lib/workspace";
import "./globals.css";

const font = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font" });

export const metadata: Metadata = {
  title: "Pick 3: this week's listings, ranked",
  description: "Helps a real estate investor choose the 3 listings worth a closer look.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f3f6f7" };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const ws = await readWorkspaceId();
  const [market, saved, assumptions] = await Promise.all([
    loadMarket(),
    ws ? loadShortlist(ws) : [],
    ws ? loadAssumptions(ws) : DEFAULT_ASSUMPTIONS,
  ]);
  return (
    <html lang="en" className={font.variable}>
      <body>
        <MarketProvider market={market} initialSaved={saved} initialAssumptions={assumptions}>
          <Header />
          <main>{children}</main>
        </MarketProvider>
      </body>
    </html>
  );
}
