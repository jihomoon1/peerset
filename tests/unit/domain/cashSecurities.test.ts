import { describe, expect, it } from "vitest";
import type { BalanceSheetInput } from "@/domain/balanceSheet";
import { computeCash } from "@/domain/cash";
import type { FaceLine } from "@/domain/types";
import { fact, filing } from "../../helpers/facts";

// Methodology §8 (0.5.2): the available-for-sale concepts. Synthetic balance sheets in
// full dollars; M = 1 million.

const DATE = "2026-09-30";
const Q3 = filing("0000000001-26-000030", "10-Q", "2026-11-05", DATE);
const M = 1_000_000;

type Row = [concept: string, label: string, value?: number];

function sheet(rows: Row[]): BalanceSheetInput {
  const lines: FaceLine[] = rows.map(([concept, label, value], i) => ({
    order: i + 1,
    concept,
    label,
    total: /^total\b/i.test(label),
    displayed: value === undefined ? "—" : String(value / M),
  }));
  const values = new Map(
    rows.filter(([, , v]) => v !== undefined).map(([c, , v]) => [c, v!]),
  );
  return {
    date: DATE,
    face: {
      kind: "face",
      url: "https://www.sec.gov/Archives/edgar/data/1/000000000126000030/R2.htm",
      statement: "Consolidated Balance Sheets",
      scale: "Millions",
      lines,
    },
    facts: [...values].map(([concept, value]) =>
      fact({ concept, value, end: DATE, filing: Q3, source: "filing" }),
    ),
    textFacts: [],
  };
}

const CASH: Row = [
  "us-gaap:CashAndCashEquivalentsAtCarryingValue",
  "Cash and cash equivalents",
  100 * M,
];
const CURRENT: Row = ["us-gaap:AssetsCurrent", "Total current assets", 900 * M];
const ASSETS: Row = ["us-gaap:Assets", "Total assets", 2_000 * M];
const AFS = "us-gaap:AvailableForSaleSecuritiesDebtSecurities";
const EX_ACCRUED =
  "us-gaap:DebtSecuritiesAvailableForSaleExcludingAccruedInterest";

const cashOf = (rows: Row[]) => computeCash(sheet(rows)).metric;
const amount = (rows: Row[]) => {
  const m = cashOf(rows);
  if (m.status !== "derived" && m.status !== "reported")
    throw new Error(`expected a value, got ${JSON.stringify(m)}`);
  return m.value;
};

describe("available-for-sale securities (§8, 0.5.2)", () => {
  it("counts the current excluding-accrued-interest line, not the noncurrent one", () => {
    expect(
      amount([
        CASH,
        [`${EX_ACCRUED}Current`, "Marketable securities, current", 50 * M],
        CURRENT,
        [
          `${EX_ACCRUED}Noncurrent`,
          "Marketable securities, non-current",
          7 * M,
        ],
        ASSETS,
      ]),
    ).toBe(150 * M);
  });

  it("counts the undivided concept above total current assets", () => {
    expect(
      amount([CASH, [AFS, "Short-term investments", 40 * M], CURRENT, ASSETS]),
    ).toBe(140 * M);
  });

  it("treats it as long-term below total current assets", () => {
    expect(
      amount([CASH, CURRENT, [AFS, "Marketable securities", 40 * M], ASSETS]),
    ).toBe(100 * M);
  });

  it("is Unsupported when the balance sheet has no current-assets total", () => {
    expect(
      cashOf([CASH, [AFS, "Marketable securities", 40 * M], ASSETS]).status,
    ).toBe("unsupported");
  });

  it("is Unsupported when the concept is on both sides: one fact can't be split", () => {
    expect(
      cashOf([
        CASH,
        [AFS, "Short-term investments", 40 * M],
        CURRENT,
        [AFS, "Long-term investments", 40 * M],
        ASSETS,
      ]).status,
    ).toBe("unsupported");
  });
});
