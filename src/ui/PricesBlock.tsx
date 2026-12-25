"use client";

import { useState, type ReactNode } from "react";
import { CopyLinkButton } from "./CopyLinkButton";

// The price bar above the comps table: the shared price date and the target's price
// boxes, with the paste box and (as children) the Alpha Vantage autofill behind one
// button. They stay mounted while hidden, so a running autofill keeps its state, and
// a status line under the bar keeps its progress and the paste result in view while
// the panel is closed.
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
  // Shown in the bar only while the panel is closed; inside the panel they have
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
      className="sheet flex flex-col text-[13px]"
    >
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 px-4 py-3">
        <div className="flex flex-col gap-0.5 self-center sm:mr-2">
          <h2
            id="prices-heading"
            className="font-display text-[15px] font-semibold"
          >
            Prices for the table
          </h2>
          <p className="text-muted">End-of-day closes in USD</p>
        </div>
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
              className="field tabular-nums"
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
          className="btn"
        >
          <svg
            aria-hidden="true"
            width="10"
            height="10"
            viewBox="0 0 10 10"
            className={open ? "rotate-180" : ""}
          >
            <path
              d="M1 3l4 4 4-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            />
          </svg>
          Paste or auto-fill prices
        </button>
        <div className="sm:ml-auto">
          <CopyLinkButton />
        </div>
      </div>
      {(note || closedLines.length > 0) && (
        <div className="flex flex-col gap-0.5 border-t border-rule bg-surface px-4 py-2 sm:rounded-b-lg">
          {note && (
            <p role="status" className="font-medium">
              {note}
            </p>
          )}
          {closedLines.map((line) => (
            <p
              key={line}
              className={line.startsWith("Paste") ? "text-warn" : "text-muted"}
            >
              {line}{" "}
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="link"
              >
                Show details
              </button>
            </p>
          ))}
        </div>
      )}
      <div
        id="price-tools"
        hidden={!open}
        className={
          open
            ? "grid grid-cols-1 gap-x-8 gap-y-5 border-t border-rule px-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)]"
            : undefined
        }
      >
        <p className="max-w-sm leading-relaxed text-muted">
          One date covers every price you type. Enter peers&apos; prices in the
          table below, or paste several at once. End-of-day closing prices in
          USD, not real-time quotes. Prices are remembered in this browser.
        </p>
        <form
          className="flex flex-col items-start gap-1.5"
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
            className="field w-full max-w-xs font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => {
              setUnmatched(onPaste(paste));
              setPaste("");
            }}
            className="btn"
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
