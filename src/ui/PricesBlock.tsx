"use client";

import { useState, type ReactNode } from "react";
import { CopyLinkButton } from "./CopyLinkButton";

// The price bar above the comps table: the shared price date and the target's price
// boxes, with the paste box and (as children) the Alpha Vantage autofill behind one
// button. They stay mounted while hidden, so a running autofill keeps its state.
export function PricesBlock({
  priceDate,
  dateError,
  analysisDate,
  note,
  fillStatus,
  onDate,
  onPaste,
  target,
  children,
}: {
  priceDate: string;
  dateError?: string;
  analysisDate: string;
  note?: string; // e.g. how many saved prices were put back
  fillStatus?: string; // the autofill's latest progress or summary
  onDate: (date: string) => void;
  onPaste: (text: string) => string[]; // returns the lines it couldn't use
  target: ReactNode; // the target's price boxes
  children: ReactNode;
}) {
  const [paste, setPaste] = useState("");
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  // Shown under the bar only while the panel is closed; inside the panel they have
  // their own places.
  const closedLines = open
    ? []
    : [
        ...(fillStatus ? [`Price autofill: ${fillStatus}`] : []),
        ...(unmatched.length > 0
          ? [`Paste not used: ${unmatched.join("; ")}`]
          : []),
      ];

  return (
    <section
      aria-labelledby="prices-heading"
      className="flex flex-col gap-3 text-[13px]"
    >
      <h2 id="prices-heading" className="section-bar">
        Prices for the table
      </h2>
      <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
        <form onSubmit={(e) => e.preventDefault()}>
          <div className="flex flex-col items-start gap-1">
            <label htmlFor="price-date" className="font-medium">
              Price date
            </label>
            <input
              id="price-date"
              type="date"
              value={priceDate}
              max={analysisDate}
              onChange={(e) => onDate(e.target.value)}
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? "price-date-error" : undefined}
              className="rounded-sm border border-rule bg-background px-2 py-1 focus-visible:outline-2 focus-visible:outline-accent"
            />
            {dateError && (
              <span id="price-date-error" className="text-error">
                {dateError}
              </span>
            )}
          </div>
        </form>
        {target}
        <button
          type="button"
          aria-expanded={open}
          aria-controls="price-tools"
          onClick={() => setOpen((o) => !o)}
          className="self-end rounded-sm border border-rule px-3 py-1 font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
        >
          Paste or auto-fill prices
        </button>
        <CopyLinkButton />
      </div>
      {closedLines.map((line) => (
        <p
          key={line}
          className={line.startsWith("Paste") ? "text-warn" : "text-muted"}
        >
          {line}{" "}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="underline"
          >
            Show details
          </button>
        </p>
      ))}
      {note && (
        <p role="status" className="font-medium">
          {note}
        </p>
      )}
      <div
        id="price-tools"
        hidden={!open}
        className={
          open ? "grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-3" : undefined
        }
      >
        <p className="text-muted">
          One date covers every price you type. Enter peers&apos; prices in the
          table below, or paste several at once. End-of-day closing prices in
          USD, not real-time quotes. Prices are remembered in this browser.
        </p>
        <form
          className="flex flex-col items-start gap-1"
          onSubmit={(e) => e.preventDefault()}
        >
          <label htmlFor="price-paste" className="font-medium">
            Paste prices{" "}
            <span className="font-normal text-muted">
              (one &quot;ticker, price&quot; per line)
            </span>
          </label>
          <textarea
            id="price-paste"
            rows={4}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            className="w-full max-w-xs rounded-sm border border-rule bg-background px-2 py-1 font-mono text-xs focus-visible:outline-2 focus-visible:outline-accent"
          />
          <button
            type="button"
            onClick={() => {
              setUnmatched(onPaste(paste));
              setPaste("");
            }}
            className="rounded-sm border border-rule px-2 py-1 hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
          >
            Apply
          </button>
          {unmatched.length > 0 && (
            <span role="status" className="text-warn">
              Not used: {unmatched.join("; ")}
            </span>
          )}
        </form>
        {children}
      </div>
    </section>
  );
}
