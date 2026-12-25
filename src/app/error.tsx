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
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-4 py-14 sm:px-8">
      <section
        role="alert"
        className="sheet flex max-w-2xl flex-col gap-2 border-l-4 border-l-error px-5 py-4"
      >
        <h1 className="font-display text-[22px] font-semibold text-error">
          Something went wrong
        </h1>
        <p className="text-[15px] leading-snug">
          PeerSet couldn&apos;t show this page. Try again, or start over from
          the home page.
        </p>
        {error.digest && (
          <p className="text-xs text-muted">Reference {error.digest}</p>
        )}
      </section>
      <p className="flex flex-wrap items-center gap-3 text-[13px]">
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
