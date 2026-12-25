import { describe, expect, it } from "vitest";
import type { BalanceSheetInput } from "@/domain/balanceSheet";
import { computeCommonEquity } from "@/domain/bankEquity";
import { computePreferred } from "@/domain/evAdjustments";
import type {
  FaceLine,
  Metric,
  ReportedFinancialFact,
  ReportingPeriod,
} from "@/domain/types";
import { fact, filing } from "../../helpers/facts";

// Methodology §13D rule 1: preferred stock that the balance sheet doesn't show as an
// amount (0.5.3, evidence rule 0.5.4) and preferred stock outside equity (0.5.4).
// Synthetic bank balance sheets in full dollars; M = 1 million.

const DATE = "2026-09-30";
const Q3 = filing("0000000001-26-000030", "10-Q", "2026-11-05", DATE);
const M = 1_000_000;

type Row = [concept: string, label: string, value?: number];

const ASSETS: Row[] = [
  ["us-gaap:CashAndDueFromBanks", "Cash and due from banks", 2_000 * M],
  ["us-gaap:Assets", "Total assets", 10_000 * M],
  ["us-gaap:Deposits", "Total deposits", 8_000 * M],
  ["us-gaap:Liabilities", "Total liabilities", 8_750 * M],
];
const EQUITY_TOTAL: Row = [
  "us-gaap:StockholdersEquity",
  "Total shareholders' equity",
  1_250 * M,
];

function bank(
  rows: Row[],
  extraFacts: ReportedFinancialFact[] = [],
): BalanceSheetInput {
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
      url: "https://www.sec.gov/Archives/edgar/data/1/000000000126000030/R2.htm",
      statement: "Consolidated Balance Sheets",
      scale: "Millions",
      lines,
    },
    facts: [
      ...rows
        .filter(([, , v]) => v !== undefined)
        .map(([concept, , value]) =>
          fact({
            concept,
            value: value!,
            end: DATE,
            filing: Q3,
            source: "filing",
          }),
        ),
      ...extraFacts,
    ],
    textFacts: [],
  };
}

const ltm = (
  value: number,
  period: ReportingPeriod = {
    kind: "duration",
    start: "2025-10-01",
    end: DATE,
  },
): Metric => ({
  status: "derived",
  value,
  unit: "USD",
  period,
  formula: "test",
  inputs: [],
  warnings: [],
});

// Preferred dividends declared in the nine months ending on the balance-sheet date.
const dividends = (
  value: number,
  concept = "us-gaap:DividendsPreferredStock",
) => fact({ concept, value, start: "2026-01-01", end: DATE, filing: Q3 });

function commonEquity(
  input: BalanceSheetInput,
  earnings = { netIncome: ltm(100 * M), toCommon: ltm(100 * M) },
) {
  return computeCommonEquity(input, computePreferred(input), earnings).metric;
}

const codes = (m: Metric) => m.warnings.map((w) => w.code);

describe("preferred stock not visible on the face (§13D, 0.5.4 evidence rule)", () => {
  it("is Unsupported when preferred dividends were declared but no amount is subtracted", () => {
    for (const concept of [
      "us-gaap:DividendsPreferredStock",
      "us-gaap:DividendsPreferredStockCash",
      "us-gaap:PreferredStockDividendsIncomeStatementImpact",
      "us-gaap:PreferredStockDividendsAndOtherAdjustments",
    ])
      expect(
        commonEquity(
          bank(
            [
              ...ASSETS,
              ["us-gaap:PreferredStockValue", "Preferred stock", 0],
              EQUITY_TOTAL,
            ],
            [dividends(45 * M, concept)],
          ),
        ),
        concept,
      ).toMatchObject({
        status: "unsupported",
        reason: { code: "PREFERRED_NOT_ON_FACE" },
      });
  });

  it("is Unsupported with preferred shares outstanding and no preferred line (Capital One style)", () => {
    const m = commonEquity(
      bank(
        [...ASSETS, EQUITY_TOTAL],
        [
          fact({
            concept: "us-gaap:PreferredStockSharesOutstanding",
            value: 4_975_000,
            end: DATE,
            filing: Q3,
            unit: "shares",
          }),
        ],
      ),
    );
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "PREFERRED_NOT_ON_FACE" },
    });
  });

  it("is Unsupported when the preferred amount on the face is below one period's preferred dividends (par only)", () => {
    // 0.05M of par in "Preferred stock", 45M of dividends: the stock sits in paid-in capital.
    const m = commonEquity(
      bank(
        [
          ...ASSETS,
          ["us-gaap:PreferredStockValue", "Preferred stock", 0.05 * M],
          EQUITY_TOTAL,
        ],
        [dividends(45 * M)],
      ),
    );
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "PREFERRED_NOT_ON_FACE" },
    });
  });

  it("gives a number when net income to common is below net income but nothing shows preferred stock", () => {
    // Participating securities (restricted stock) take part of net income.
    const m = commonEquity(bank([...ASSETS, EQUITY_TOTAL]), {
      netIncome: ltm(100 * M),
      toCommon: ltm(99 * M),
    });
    expect(m).toMatchObject({ status: "derived", value: 1_250 * M });
    expect(m.warnings.map((w) => [w.code, w.severity])).toEqual([
      ["W_NO_PREFERRED_LINE", "info"],
      ["W_INCOME_TO_COMMON_GAP", "caution"],
    ]);
  });

  it("gives a number with no caution when net income to common equals net income", () => {
    const m = commonEquity(bank([...ASSETS, EQUITY_TOTAL]));
    expect(m).toMatchObject({ status: "derived", value: 1_250 * M });
    expect(codes(m)).toEqual(["W_NO_PREFERRED_LINE"]);
  });

  it("does not block a correct number when the preferred stock sits in temporary equity", () => {
    const m = commonEquity(
      bank(
        [
          ...ASSETS,
          [
            "us-gaap:TemporaryEquityCarryingAmountAttributableToParent",
            "Redeemable preferred stock",
            300 * M,
          ],
          EQUITY_TOTAL,
        ],
        [dividends(15 * M)],
      ),
      { netIncome: ltm(100 * M), toCommon: ltm(80 * M) },
    );
    expect(m).toMatchObject({ status: "derived", value: 1_250 * M });
  });
});

describe("preferred stock outside equity is not subtracted (§13D, 0.5.4)", () => {
  it("subtracts a preferred line between total liabilities and total equity", () => {
    const m = commonEquity(
      bank([
        ...ASSETS,
        ["us-gaap:PreferredStockValue", "Preferred stock", 250 * M],
        EQUITY_TOTAL,
      ]),
    );
    expect(m).toMatchObject({ status: "derived", value: 1_000 * M });
  });

  it("does not subtract a preferred line labeled redeemable (mezzanine)", () => {
    const m = commonEquity(
      bank([
        ...ASSETS,
        [
          "us-gaap:PreferredStockValue",
          "Redeemable convertible preferred stock",
          250 * M,
        ],
        ["us-gaap:CommonStockValue", "Common stock", 10 * M],
        EQUITY_TOTAL,
      ]),
    );
    expect(m).toMatchObject({ status: "derived", value: 1_250 * M });
  });

  it("does not subtract a preferred line above total liabilities (a liability)", () => {
    const m = commonEquity(
      bank([
        ASSETS[0],
        ASSETS[1],
        ASSETS[2],
        [
          "us-gaap:PreferredStockValue",
          "Mandatorily redeemable preferred stock",
          250 * M,
        ],
        ASSETS[3],
        EQUITY_TOTAL,
      ]),
    );
    expect(m).toMatchObject({ status: "derived", value: 1_250 * M });
  });

  it("is Unsupported when a preferred amount can't be placed because there is no total-liabilities row", () => {
    const m = commonEquity(
      bank([
        ASSETS[0],
        ASSETS[1],
        ASSETS[2],
        ["us-gaap:PreferredStockValue", "Preferred stock", 250 * M],
        EQUITY_TOTAL,
      ]),
    );
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "PREFERRED_POSITION_UNKNOWN" },
    });
  });
});
