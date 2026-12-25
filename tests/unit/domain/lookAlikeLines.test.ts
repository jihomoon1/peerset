import { describe, expect, it } from "vitest";
import type { BalanceSheetInput } from "@/domain/balanceSheet";
import { computeCash } from "@/domain/cash";
import { computePreferred } from "@/domain/evAdjustments";
import type { FaceLine, Metric, ReportedFinancialFact } from "@/domain/types";
import { fact, filing } from "../../helpers/facts";

// Methodology 0.5.4: look-alike preferred lines decided by the fact's unit (§9), the
// dividends-payable exemption (§9), undivided available-for-sale and marketable
// securities (§8) and the caution for unclassified current investment lines (§8).
// Synthetic balance sheets in full dollars; M = 1 million.

const DATE = "2026-06-30";
const Q2 = filing("0000000001-26-000010", "10-Q", "2026-07-30", DATE);
const M = 1_000_000;

// [concept, label, value, unit]; value undefined = the face shows "—" and no fact.
type Row = [
  concept: string,
  label: string,
  value?: number,
  unit?: ReportedFinancialFact["unit"],
];

function sheet(rows: Row[]): BalanceSheetInput {
  const lines: FaceLine[] = rows.map(([concept, label, value], i) => ({
    order: i + 1,
    concept,
    label,
    total: /^total\b/i.test(label),
    displayed: value === undefined ? "—" : String(value / M),
  }));
  return {
    date: DATE,
    face: {
      kind: "face",
      url: "https://www.sec.gov/Archives/edgar/data/1/000000000126000010/R2.htm",
      statement: "Consolidated Balance Sheets",
      scale: "Millions",
      lines,
    },
    facts: rows
      .filter(([, , v]) => v !== undefined)
      .map(([concept, , value, unit]) =>
        fact({
          concept,
          value: value!,
          end: DATE,
          filing: Q2,
          source: "filing",
          unit: unit ?? "USD",
        }),
      ),
    textFacts: [],
  };
}

const value = (m: Metric) => {
  if (m.status !== "reported" && m.status !== "derived")
    throw new Error(`expected a value, got ${JSON.stringify(m)}`);
  return m.value;
};

const CASH: Row = [
  "us-gaap:CashAndCashEquivalentsAtCarryingValue",
  "Cash and cash equivalents",
  100 * M,
];
const CURRENT: Row = ["us-gaap:AssetsCurrent", "Total current assets", 900 * M];
const ASSETS: Row = ["us-gaap:Assets", "Total assets", 2_000 * M];
const PREFERRED: Row = [
  "us-gaap:PreferredStockValue",
  "Preferred stock",
  40 * M,
];

describe("preferred look-alike lines by unit (§9, 0.5.4)", () => {
  it("a share-count line (unit shares) never blocks preferred stock", () => {
    const m = computePreferred(
      sheet([
        CASH,
        ASSETS,
        PREFERRED,
        [
          "us-gaap:PreferredStockSharesIssued",
          "Preferred stock, shares issued",
          400_000,
          "shares",
        ],
      ]),
    ).metric;
    expect(value(m)).toBe(40 * M);
  });

  it("a dollar line whose concept name says Shares now blocks preferred stock", () => {
    const m = computePreferred(
      sheet([
        CASH,
        ASSETS,
        PREFERRED,
        ["co:SeriesBPreferredSharesValue", "Series B preferred shares", 25 * M],
      ]),
    ).metric;
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "UNRECOGNIZED_EQUITY_LINE" },
    });
  });

  it("'dividends payable' never blocks; other dividend lines with an amount do", () => {
    const payable = computePreferred(
      sheet([
        CASH,
        ASSETS,
        ["co:PreferredDividendsPayable", "Preferred dividends payable", 2 * M],
        PREFERRED,
      ]),
    ).metric;
    expect(value(payable)).toBe(40 * M);
    const other = computePreferred(
      sheet([
        CASH,
        ASSETS,
        PREFERRED,
        [
          "co:PreferredStockDividendRightsValue",
          "Preferred stock dividend rights",
          5 * M,
        ],
      ]),
    ).metric;
    expect(other).toMatchObject({
      status: "unsupported",
      reason: { code: "UNRECOGNIZED_EQUITY_LINE" },
    });
  });
});

describe("undivided securities concepts (§8, 0.5.4)", () => {
  for (const concept of [
    "us-gaap:DebtSecuritiesAvailableForSaleExcludingAccruedInterest",
    "us-gaap:MarketableSecurities",
    "us-gaap:AvailableForSaleSecurities",
  ]) {
    it(`${concept} counts above total current assets`, () => {
      const r = computeCash(
        sheet([
          CASH,
          [concept, "Available-for-sale securities", 30 * M],
          CURRENT,
          ASSETS,
        ]),
      );
      expect(value(r.metric)).toBe(130 * M);
    });

    it(`${concept} below total current assets is a long-term investment`, () => {
      const r = computeCash(
        sheet([
          CASH,
          CURRENT,
          [concept, "Available-for-sale securities", 30 * M],
          ASSETS,
        ]),
      );
      expect(value(r.metric)).toBe(100 * M);
    });

    it(`${concept} with a cash-like label and no current-assets row is Unsupported`, () => {
      const r = computeCash(
        sheet([CASH, [concept, "Marketable securities", 30 * M], ASSETS]),
      );
      expect(r.metric).toMatchObject({
        status: "unsupported",
        reason: { code: "UNRECOGNIZED_CASH_LINE" },
      });
    });
  }
});

describe("unclassified current investment lines (§8, 0.5.4)", () => {
  it("adds a caution and leaves cash unchanged", () => {
    const r = computeCash(
      sheet([
        CASH,
        [
          "us-gaap:EquitySecuritiesFvNi",
          "Investments in equity securities",
          7 * M,
        ],
        CURRENT,
        ASSETS,
      ]),
    );
    expect(value(r.metric)).toBe(100 * M);
    expect(r.metric.warnings.map((w) => [w.code, w.severity])).toEqual([
      ["W_INVESTMENT_LINE_NOT_COUNTED", "caution"],
    ]);
    expect(r.metric.warnings[0].message).toBe(
      "not counted in cash: 'Investments in equity securities' 7.0M (us-gaap:EquitySecuritiesFvNi) sits in current assets but its concept is not a cash or short-term investment concept",
    );
  });

  it("says nothing below total current assets or without a current-assets row", () => {
    for (const rows of [
      [
        CASH,
        CURRENT,
        ["us-gaap:LongTermInvestments", "Strategic investments", 7 * M],
        ASSETS,
      ],
      [
        CASH,
        ["us-gaap:EquitySecuritiesFvNi", "Equity securities", 7 * M],
        ASSETS,
      ],
    ] as Row[][])
      expect(computeCash(sheet(rows)).metric.warnings).toEqual([]);
  });
});
