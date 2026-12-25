"use client";

import type { CompanyFundamentals } from "@/domain/fundamentals";
import type { Valuation } from "@/domain/valuation";
import type { QuoteError } from "@/lib/quotes";

const inputId = (ticker: string) => `price-${ticker}`;

// The target's own price boxes, one per listed class, in the price bar above the
// comps table (blueprint §6). Peers are priced in their table rows.
export function TargetPriceInputs({
  f,
  v,
  tickers,
  inputs,
  errors,
  providerErrors,
  onInput,
}: {
  f: CompanyFundamentals;
  v: Valuation;
  tickers: string[];
  inputs: Record<string, string>;
  errors: Record<string, string>;
  providerErrors: QuoteError[];
  onInput: (ticker: string, text: string) => void;
}) {
  const blocker = f.shareClasses.blocker;

  return (
    <form
      className="flex flex-wrap items-start gap-x-6 gap-y-3"
      onSubmit={(e) => e.preventDefault()}
    >
      {tickers.map((t) => (
        <div key={t} className="flex flex-col gap-1">
          <label htmlFor={inputId(t)} className="font-medium">
            {t} price (USD)
          </label>
          <input
            id={inputId(t)}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={inputs[t] ?? ""}
            onChange={(e) => onInput(t, e.target.value)}
            aria-invalid={errors[t] ? true : undefined}
            aria-describedby={errors[t] ? `${inputId(t)}-error` : undefined}
            placeholder="Needs price"
            className={`w-32 rounded-sm border px-2 py-1 tabular-nums focus-visible:outline-2 focus-visible:outline-accent ${
              !inputs[t]?.trim()
                ? "border-warn bg-warn-bg"
                : "border-rule bg-background"
            }`}
          />
          {errors[t] && (
            <span id={`${inputId(t)}-error`} className="text-error">
              {errors[t]}
            </span>
          )}
        </div>
      ))}
      {providerErrors.length > 0 && (
        <p role="status" className="w-full text-warn">
          {providerErrors.map((e) => `${e.symbol}: ${e.message}`).join(" · ")}
        </p>
      )}
      {tickers.length > 1 && (
        <p className="w-full text-muted">
          Every listed share class needs a price.
        </p>
      )}
      {!blocker && v.needsPrice.length > 0 && (
        <p className="w-full">
          Enter {v.needsPrice.join(" and ")}&apos;s closing price to compute its
          valuation.
        </p>
      )}
      {blocker && (
        <p className="w-full text-warn">
          Market cap can&apos;t be built:{" "}
          {blocker.status === "missing"
            ? blocker.reason
            : blocker.reason.message}
        </p>
      )}
    </form>
  );
}
