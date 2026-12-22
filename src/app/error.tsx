"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="empty">
      <h1>This page did not load</h1>
      <p>Your saved listings are safe. Try again.</p>
      <button className="btn primary" onClick={reset}>Try again</button>
    </section>
  );
}
