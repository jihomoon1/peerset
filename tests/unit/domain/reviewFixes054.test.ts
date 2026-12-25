import { describe, expect, it } from "vitest";
import type { BalanceSheetInput } from "@/domain/balanceSheet";
import {
  computeCommonEquity,
  computeTangibleCommonEquity,
} from "@/domain/bankEquity";
import { computeShareClasses } from "@/domain/capitalization";
import { computeCash } from "@/domain/cash";
import { computeDigitalAssets } from "@/domain/digitalAssets";
import { computePreferred } from "@/domain/evAdjustments";
import { classifyIssuer } from "@/domain/issuerKind";
import type {
  FaceLine,
  Metric,
  ReportedFinancialFact,
  ReportingPeriod,
} from "@/domain/types";
import { fact, filing, textFact } from "../../helpers/facts";

// Fixes from the methodology review of 0.5.4: subtotals in cash and digital assets,
// dimensional preferred evidence, fact conflicts, a blank SIC, a class symbol
// dropped by title and compound dividends-payable labels. Full dollars; M = 1 million.

const DATE = "2026-09-30";
const Q3 = filing("0000000001-26-000030", "10-Q", "2026-11-05", DATE);
const K10 = filing("0000000001-26-000031", "10-K/A", "2026-11-06", DATE);
const M = 1_000_000;

type Row = [concept: string, label: string, value?: number];

function sheet(
  rows: Row[],
  extra: ReportedFinancialFact[] = [],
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
      ...extra,
    ],
    textFacts: [],
  };
}

const ltm = (value: number): Metric => ({
  status: "derived",
  value,
  unit: "USD",
  period: {
    kind: "duration",
    start: "2025-10-01",
    end: DATE,
  } as ReportingPeriod,
  formula: "test",
  inputs: [],
  warnings: [],
});

const CURRENT: Row = ["us-gaap:AssetsCurrent", "Total current assets", 900 * M];
const ASSETS: Row = ["us-gaap:Assets", "Total assets", 10_000 * M];
const BANK: Row[] = [
  ["us-gaap:CashAndDueFromBanks", "Cash and due from banks", 2_000 * M],
  ASSETS,
  ["us-gaap:Deposits", "Total deposits", 8_000 * M],
  ["us-gaap:Liabilities", "Total liabilities", 8_750 * M],
];
const EQUITY: Row = [
  "us-gaap:StockholdersEquity",
  "Total shareholders' equity",
  1_250 * M,
];
const SERIES = { "us-gaap:StatementClassOfStockAxis": "syn:SeriesAMember" };

const commonEquity = (input: BalanceSheetInput) =>
  computeCommonEquity(input, computePreferred(input), {
    netIncome: ltm(100 * M),
    toCommon: ltm(100 * M),
  }).metric;

describe("cash subtotals (§8, 0.5.4 review)", () => {
  it("a 'Total' cash row next to its parts is Unsupported", () => {
    const m = computeCash(
      sheet([
        ["us-gaap:Cash", "Cash", 60 * M],
        ["us-gaap:CashEquivalentsAtCarryingValue", "Cash equivalents", 40 * M],
        [
          "us-gaap:CashAndCashEquivalentsAtCarryingValue",
          "Total cash and cash equivalents",
          100 * M,
        ],
        CURRENT,
        ASSETS,
      ]),
    ).metric;
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "CASH_SUBTOTAL_ON_FACE" },
    });
  });

  it("cash and cash equivalents next to Cash or a restricted-inclusive total is Unsupported", () => {
    for (const other of [
      ["us-gaap:Cash", "Cash on hand", 10 * M],
      [
        "us-gaap:CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents",
        "Cash, cash equivalents and restricted cash",
        110 * M,
      ],
    ] as Row[])
      expect(
        computeCash(
          sheet([
            [
              "us-gaap:CashAndCashEquivalentsAtCarryingValue",
              "Cash and cash equivalents",
              100 * M,
            ],
            other,
            CURRENT,
            ASSETS,
          ]),
        ).metric,
        other[0],
      ).toMatchObject({
        status: "unsupported",
        reason: { code: "CASH_SUBTOTAL_ON_FACE" },
      });
  });

  it("cash and short-term investments still add up", () => {
    const m = computeCash(
      sheet([
        [
          "us-gaap:CashAndCashEquivalentsAtCarryingValue",
          "Cash and cash equivalents",
          100 * M,
        ],
        ["us-gaap:ShortTermInvestments", "Short-term investments", 50 * M],
        CURRENT,
        ASSETS,
      ]),
    ).metric;
    expect(m).toMatchObject({ status: "derived", value: 150 * M });
  });

  it("a conflict in the tag fallback is Unsupported, not skipped", () => {
    const input: BalanceSheetInput = {
      ...sheet([]),
      face: { kind: "unavailable", reason: "test" },
      facts: [
        fact({
          concept: "us-gaap:CashAndCashEquivalentsAtCarryingValue",
          value: 100 * M,
          end: DATE,
          filing: Q3,
          source: "filing",
        }),
        fact({
          concept: "us-gaap:CashAndCashEquivalentsAtCarryingValue",
          value: 120 * M,
          end: DATE,
          filing: Q3,
          source: "companyfacts",
        }),
      ],
    };
    expect(computeCash(input).metric).toMatchObject({
      status: "unsupported",
      reason: { code: "SOURCE_CONFLICT" },
    });
  });
});

describe("digital-asset subtotals (§13C, 0.5.4 review)", () => {
  it("CryptoAssetFairValue next to a current or noncurrent crypto line is Unsupported", () => {
    const m = computeDigitalAssets(
      sheet([
        [
          "us-gaap:CryptoAssetFairValueCurrent",
          "Crypto assets, current",
          30 * M,
        ],
        [
          "us-gaap:CryptoAssetFairValueNoncurrent",
          "Crypto assets, noncurrent",
          70 * M,
        ],
        ["us-gaap:CryptoAssetFairValue", "Crypto assets", 100 * M],
        ASSETS,
      ]),
    ).metric;
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "DIGITAL_ASSET_SUBTOTAL_ON_FACE" },
    });
  });
});

describe("preferred evidence and conflicts (§13D, 0.5.4 review)", () => {
  it("preferred shares tagged per series are evidence", () => {
    expect(
      commonEquity(
        sheet(
          [...BANK, EQUITY],
          [
            fact({
              concept: "us-gaap:PreferredStockSharesOutstanding",
              value: 40_000,
              end: DATE,
              filing: Q3,
              unit: "shares",
              source: "filing",
              dimensions: SERIES,
            }),
          ],
        ),
      ),
    ).toMatchObject({
      status: "unsupported",
      reason: { code: "PREFERRED_NOT_ON_FACE" },
    });
  });

  it("preferred dividends tagged per series are evidence", () => {
    expect(
      commonEquity(
        sheet(
          [...BANK, EQUITY],
          [
            fact({
              concept: "us-gaap:DividendsPreferredStock",
              value: 20 * M,
              start: "2026-01-01",
              end: DATE,
              filing: Q3,
              source: "filing",
              dimensions: SERIES,
            }),
          ],
        ),
      ),
    ).toMatchObject({
      status: "unsupported",
      reason: { code: "PREFERRED_NOT_ON_FACE" },
    });
  });

  it("conflicting preferred dividends make common equity Unsupported", () => {
    const div = (value: number, f = Q3) =>
      fact({
        concept: "us-gaap:DividendsPreferredStock",
        value,
        start: "2026-01-01",
        end: DATE,
        filing: f,
        source: "filing",
      });
    expect(
      commonEquity(sheet([...BANK, EQUITY], [div(20 * M), div(25 * M)])),
    ).toMatchObject({
      status: "unsupported",
      reason: { code: "SOURCE_CONFLICT" },
    });
  });

  it("conflicting goodwill makes TCE Unsupported", () => {
    const input = sheet(
      [...BANK, EQUITY],
      [
        fact({
          concept: "us-gaap:Goodwill",
          value: 300 * M,
          end: DATE,
          filing: Q3,
        }),
        fact({
          concept: "us-gaap:Goodwill",
          value: 310 * M,
          end: DATE,
          filing: Q3,
        }),
      ],
    );
    const ce = computeCommonEquity(input, computePreferred(input), {
      netIncome: ltm(100 * M),
      toCommon: ltm(100 * M),
    });
    expect(computeTangibleCommonEquity(input, ce).metric).toMatchObject({
      status: "unsupported",
      reason: { code: "SOURCE_CONFLICT" },
    });
  });
});

describe("issuer kind edge cases (§13B, 0.5.4 review)", () => {
  const facts = [
    fact({ concept: "us-gaap:Assets", value: 100 * M, end: DATE, filing: Q3 }),
    fact({ concept: "us-gaap:Deposits", value: 80 * M, end: DATE, filing: Q3 }),
  ];
  it("a blank or malformed SIC gets no kind", () => {
    for (const sic of ["", "abc", "60"])
      expect(
        classifyIssuer({ sic, facts, balanceSheetDate: DATE }).kind,
        sic,
      ).toBeNull();
  });
  it("conflicting deposits facts give no kind", () => {
    const r = classifyIssuer({
      sic: "6022",
      facts: [
        ...facts,
        fact({
          concept: "us-gaap:Deposits",
          value: 81 * M,
          end: DATE,
          filing: K10,
        }),
        fact({
          concept: "us-gaap:Deposits",
          value: 82 * M,
          end: DATE,
          filing: K10,
        }),
      ],
      balanceSheetDate: DATE,
    });
    expect(r.kind).toBeNull();
  });
});

describe("a listed class whose symbol is dropped by its title (§6, 0.5.4 review)", () => {
  const q2 = filing("0000000001-26-000050", "10-Q", "2026-07-28", "2026-06-30");
  const AXIS = "us-gaap:StatementClassOfStockAxis";
  const A = "us-gaap:CommonClassAMember";
  const B = "us-gaap:CommonClassBMember";
  const text = (concept: string, value: string, member: string) =>
    textFact({
      concept,
      value,
      start: "2026-01-01",
      end: "2026-06-30",
      filing: q2,
      dimensions: { [AXIS]: member },
    });
  it("blocks instead of pricing the class at the other ticker", () => {
    const r = computeShareClasses({
      facts: [A, B].map((m) =>
        fact({
          concept: "dei:EntityCommonStockSharesOutstanding",
          value: 1_000,
          end: "2026-08-04",
          filing: q2,
          unit: "shares",
          source: "filing",
          dimensions: { [AXIS]: m },
        }),
      ),
      textFacts: [
        text("dei:TradingSymbol", "SYN", A),
        text("dei:Security12bTitle", "Class A Common Stock", A),
        text("dei:TradingSymbol", "SYNU", B),
        text("dei:Security12bTitle", "Class B units", B),
      ],
      latest: q2,
      listings: [
        { ticker: "SYN", exchange: "NYSE" },
        { ticker: "SYNU", exchange: "NYSE" },
      ],
      balanceSheetDate: "2026-06-30",
    });
    expect(r.blocker).toMatchObject({
      status: "unsupported",
      reason: { code: "SHARE_CLASS_MISMATCH" },
    });
  });
});

describe("compound dividends-payable labels (§9, 0.5.4 review)", () => {
  it("'Preferred stock, including dividends payable' with an amount blocks", () => {
    const m = computePreferred(
      sheet([
        ASSETS,
        ["us-gaap:Liabilities", "Total liabilities", 8_000 * M],
        [
          "syn:PreferredInclDividends",
          "Preferred stock, including dividends payable",
          40 * M,
        ],
        EQUITY,
      ]),
    );
    expect(m.metric).toMatchObject({
      status: "unsupported",
      reason: { code: "UNRECOGNIZED_EQUITY_LINE" },
    });
  });
});

describe("second review of 0.5.4", () => {
  it("R1: no preferred evidence and no net income to common gives a caution", () => {
    const input = sheet([...BANK, EQUITY]);
    const m = computeCommonEquity(input, computePreferred(input), {
      netIncome: ltm(100 * M),
      toCommon: { status: "missing", reason: "not tagged", warnings: [] },
    }).metric;
    expect(m.status).toBe("derived");
    expect(m.warnings.map((w) => w.code)).toContain("W_INCOME_TO_COMMON_GAP");
  });

  it("R3: ShortTermInvestments next to one of its parts is Unsupported", () => {
    const m = computeCash(
      sheet([
        [
          "us-gaap:CashAndCashEquivalentsAtCarryingValue",
          "Cash and cash equivalents",
          100 * M,
        ],
        ["us-gaap:ShortTermInvestments", "Short-term investments", 50 * M],
        [
          "us-gaap:AvailableForSaleSecuritiesDebtSecuritiesCurrent",
          "Available-for-sale securities",
          30 * M,
        ],
        CURRENT,
        ASSETS,
      ]),
    ).metric;
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "CASH_SUBTOTAL_ON_FACE" },
    });
  });

  it("R4: a dividends-payable label joined by punctuation blocks", () => {
    for (const label of [
      "Preferred stock; dividends payable",
      "Preferred stock (dividends payable included)",
    ])
      expect(
        computePreferred(
          sheet([
            ASSETS,
            ["us-gaap:Liabilities", "Total liabilities", 8_000 * M],
            ["syn:PreferredX", label, 40 * M],
            EQUITY,
          ]),
        ).metric,
        label,
      ).toMatchObject({
        status: "unsupported",
        reason: { code: "UNRECOGNIZED_EQUITY_LINE" },
      });
  });

  it("R2: one count with a second SEC-listed symbol titled 'units' blocks", () => {
    const q2 = filing(
      "0000000001-26-000050",
      "10-Q",
      "2026-07-28",
      "2026-06-30",
    );
    const AXIS = "us-gaap:StatementClassOfStockAxis";
    const t = (concept: string, value: string, member: string) =>
      textFact({
        concept,
        value,
        start: "2026-01-01",
        end: "2026-06-30",
        filing: q2,
        dimensions: { [AXIS]: member },
      });
    const A = "us-gaap:CommonClassAMember";
    const B = "us-gaap:CommonClassBMember";
    const r = computeShareClasses({
      facts: [
        fact({
          concept: "dei:EntityCommonStockSharesOutstanding",
          value: 1_000,
          end: "2026-08-04",
          filing: q2,
          unit: "shares",
          source: "filing",
        }),
      ],
      textFacts: [
        t("dei:TradingSymbol", "SYN", A),
        t("dei:Security12bTitle", "Class A Common Stock", A),
        t("dei:TradingSymbol", "SYNU", B),
        t("dei:Security12bTitle", "Class B units", B),
      ],
      latest: q2,
      listings: [
        { ticker: "SYN", exchange: "NYSE" },
        { ticker: "SYNU", exchange: "NYSE" },
      ],
      balanceSheetDate: "2026-06-30",
    });
    expect(r.blocker).toMatchObject({
      status: "unsupported",
      reason: { code: "SHARE_CLASS_MISMATCH" },
    });
  });

  it("N1: a three-digit SIC is read (SEC drops the leading zero)", () => {
    expect(
      classifyIssuer({ sic: "100", facts: [], balanceSheetDate: DATE }).kind,
    ).toBe("operating");
  });
});
