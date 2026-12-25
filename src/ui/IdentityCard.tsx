"use client";

import Link, { useLinkStatus } from "next/link";
import type { CompanyIdentity } from "@/domain/types";
import { formatDate } from "@/lib/format";
import { formatFiscalYearEnd } from "./metricDisplay";

// Blueprint §6 "Valid, not analyzed" (M6): who the ticker belongs to and its latest
// filing, from the ticker list and submissions only, with "Analyze" when PeerSet
// supports the company and the one-sentence reason when it doesn't.

// Blueprint §6 "Loading" (M6): while /c/<TICKER> is read on the server, the link names
// the filing being read. (A loading.tsx boundary would stream a 200 before the page
// could answer 404, so the wait is shown here instead.)
function AnalyzeLabel({
  ticker,
  latest,
}: {
  ticker: string;
  latest: CompanyIdentity["latestPeriodic"];
}) {
  const { pending } = useLinkStatus();
  if (!pending) return <>Analyze {ticker}</>;
  return (
    <>
      Reading {ticker}&apos;s{" "}
      {latest
        ? `${latest.form} filed ${formatDate(latest.filedDate)}`
        : "latest filing"}
      …
    </>
  );
}

export function IdentityCard({
  identity,
  ticker,
}: {
  identity: CompanyIdentity;
  ticker: string;
}) {
  const latest = identity.latestPeriodic;
  const items: [string, string][] = [
    ["Ticker", identity.tickers.map((t) => t.ticker).join(", ") || ticker],
    ["Exchange", identity.exchange || "—"],
    ["CIK", identity.cik],
    [
      "SIC",
      `${identity.sic}${identity.sicDescription ? ` (${identity.sicDescription})` : ""}`,
    ],
    ["Fiscal year end", formatFiscalYearEnd(identity.fiscalYearEnd)],
    [
      "Latest 10-K/10-Q",
      latest
        ? `${latest.form} for the period ended ${formatDate(latest.reportDate)}, filed ${formatDate(latest.filedDate)}`
        : "none",
    ],
  ];
  return (
    <section
      aria-labelledby="identity-card-heading"
      className="mt-3 flex max-w-xl flex-col gap-3 border-t border-rule pt-4"
    >
      <h2 id="identity-card-heading" className="section-bar">
        {identity.name}
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
        {items.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-muted">{term}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {identity.support.supported &&
      identity.support.kindCheck === "financial-sic" ? (
        <p className="text-[13px] text-muted">
          Financial company (SIC {identity.sic}): PeerSet covers it only as a
          bank or a digital-asset company, checked from its filing when you open
          it.
        </p>
      ) : null}
      {identity.support.supported ? (
        <Link
          href={`/c/${encodeURIComponent(ticker)}`}
          className="btn btn-primary self-start"
        >
          <AnalyzeLabel ticker={ticker} latest={latest} />
        </Link>
      ) : (
        <p role="status" className="callout-warn text-[13px]">
          <span className="font-medium">Not supported: </span>
          {identity.support.reason.message}.
        </p>
      )}
    </section>
  );
}
