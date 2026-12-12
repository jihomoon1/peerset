"use client";

import { useEffect, useRef, useState } from "react";
import type { CompanyFundamentals } from "@/domain/fundamentals";
import type { Metric } from "@/domain/types";
import type { Valuation } from "@/domain/valuation";
import { EvBridgeDrawer } from "./EvBridgeDrawer";
import { displayValuationCell } from "./pricing";

type RowKey = "marketCap" | "ev" | "evRevenue" | "evEbitda" | "pe";

const ROWS: {
  key: RowKey;
  label: string;
  unit: "USD" | "multiple";
  pick: (v: Valuation) => Metric;
}[] = [
  {
    key: "marketCap",
    label: "Market cap",
    unit: "USD",
    pick: (v) => v.bridge.marketCap,
  },
  {
    key: "ev",
    label: "Enterprise value",
    unit: "USD",
    pick: (v) => v.bridge.enterpriseValue,
  },
  {
    key: "evRevenue",
    label: "EV / Revenue (LTM)",
    unit: "multiple",
    pick: (v) => v.multiples.evRevenue,
  },
  {
    key: "evEbitda",
    label: "EV / EBITDA (LTM)",
    unit: "multiple",
    pick: (v) => v.multiples.evEbitda,
  },
  {
    key: "pe",
    label: "P / E (LTM diluted)",
    unit: "multiple",
    pick: (v) => v.multiples.pe,
  },
];

// The valuation block (blueprint §6): market cap, EV and the three multiples,
// recomputed in the browser on every keystroke with the same priceCompany the server
// uses (blueprint §13). The price boxes are in the price bar (TargetPriceInputs).
export function ValuationBlock({
  f,
  v,
}: {
  f: CompanyFundamentals;
  v: Valuation;
}) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);

  const close = () => setOpen(false);
  // Return focus once the drawer has unmounted: while its modal dialog is open the
  // rest of the page is inert and focus() is ignored.
  useEffect(() => {
    if (!open) opener.current?.focus();
  }, [open]);

  return (
    <section
      aria-labelledby="valuation-heading"
      className="flex flex-col gap-3"
    >
      <h2 id="valuation-heading" className="section-bar">
        Valuation
      </h2>

      <table className="w-full max-w-2xl border-collapse text-[13px] tabular-nums">
        <caption className="mb-1 text-left text-muted">
          Market cap and EV in USD millions; multiples on LTM financials.
        </caption>
        <thead>
          <tr className="border-b border-rule text-left">
            <th scope="col" className="py-1.5 pr-3 font-medium">
              Metric
            </th>
            <th scope="col" className="py-1.5 pr-3 text-right font-medium">
              Value
            </th>
            <th scope="col" className="py-1.5 font-medium">
              Note
            </th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => {
            const m = row.pick(v);
            const d = displayValuationCell(m, row.unit, v.needsPrice);
            const cautions = m.warnings.filter((w) => w.severity === "caution");
            const valueClass =
              d.kind === "value"
                ? ""
                : d.kind === "needs-price"
                  ? "text-warn"
                  : "text-muted";
            return (
              <tr key={row.key} className="h-8 border-b border-rule">
                <th scope="row" className="pr-3 text-left font-normal">
                  {row.label}
                </th>
                <td className="pr-3 text-right whitespace-nowrap">
                  {row.key === "marketCap" || row.key === "ev" ? (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-label={`${row.label}: ${d.text}. Show EV bridge`}
                      onClick={(e) => {
                        opener.current = e.currentTarget;
                        setOpen(true);
                      }}
                      className={`rounded-sm px-1 underline decoration-dotted underline-offset-4 hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent ${valueClass}`}
                    >
                      {d.text}
                    </button>
                  ) : (
                    <span
                      className={valueClass}
                      title={d.kind === "nm" ? d.note : undefined}
                    >
                      {d.text}
                    </span>
                  )}
                </td>
                <td>
                  {d.note && d.kind !== "needs-price" && (
                    <span className="text-muted">{d.note}</span>
                  )}
                  {cautions.length > 0 && (
                    <span className="ml-2 text-warn">
                      {cautions.map((w) => w.message).join("; ")}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {open && <EvBridgeDrawer f={f} v={v} onClose={close} />}
    </section>
  );
}
