"use client";

import Link from "next/link";

// Unexpected failures. Shows a reference for the logs, never the error message or a
// stack trace (blueprint §15).
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-4 pt-14 pb-20 sm:px-6">
      <section
        role="alert"
        className="callout-error flex max-w-2xl flex-col gap-2 py-1"
      >
        <h1 className="page-title">Something went wrong</h1>
        <p className="text-[14px] leading-relaxed">
          PeerSet couldn&apos;t show this page. Try again, or start over from
          the home page.
        </p>
        {error.digest && (
          <p className="text-[12px] text-muted">
            Reference <span className="font-mono">{error.digest}</span>
          </p>
        )}
      </section>
      <p className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <Link href="/" className="btn">
          Home page
        </Link>
      </p>
    </main>
  );
}
