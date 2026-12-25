import type { CompanyIdentity } from "@/domain/types";
import { formatFiscalYearEnd } from "./metricDisplay";

// Name, ticker, CIK, SIC, fiscal year end and exchange (blueprint §6, target summary).
export function IdentityLine({ identity }: { identity: CompanyIdentity }) {
  const items: [string, string][] = [
    ["Ticker", identity.tickers.map((t) => t.ticker).join(", ")],
    ["CIK", identity.cik],
    [
      "SIC",
      `${identity.sic}${identity.sicDescription ? ` (${identity.sicDescription})` : ""}`,
    ],
    ["Fiscal year end", formatFiscalYearEnd(identity.fiscalYearEnd)],
    ["Exchange", identity.exchange || "—"],
  ];
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="font-display text-[1.75rem] leading-tight font-bold tracking-[-0.015em] sm:text-[2.25rem]">
          {identity.name}
        </h1>
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
          {items.map(([term, value]) => (
            <div key={term} className="flex gap-1.5">
              <dt className="text-muted">{term}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  );
}
