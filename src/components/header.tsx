"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMarket } from "./market";

export function Header() {
  const { saved, message, clearMessage } = useMarket();
  const path = usePathname();
  const picks = saved.filter((s) => s.pickSlot).length;
  const link = (href: string, text: string) => (
    <Link href={href} aria-current={path === href ? "page" : undefined}>{text}</Link>
  );
  return (
    <header className="top">
      <div className="top-inner">
        <Link href="/" className="brand" aria-label="Pick 3, home">
          Pick 3
          <span className="slots" role="img" aria-label={`${picks} of 3 picked`}>
            {[1, 2, 3].map((n) => <i key={n} className={n <= picks ? "on" : ""} />)}
          </span>
        </Link>
        <nav>
          {link("/", "This week")}
          {link("/compare", `Saved${saved.length ? ` (${saved.length})` : ""}`)}
          {link("/assumptions", "Assumptions")}
        </nav>
      </div>
      {message && (
        <div className="toast" role="alert">{message} <button onClick={clearMessage}>Dismiss</button></div>
      )}
    </header>
  );
}
