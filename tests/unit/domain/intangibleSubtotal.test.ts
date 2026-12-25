import { describe, expect, it } from "vitest";
import type {
  BalanceSheetInput,
  BalanceSheetItem,
} from "@/domain/balanceSheet";
import { computeTangibleCommonEquity } from "@/domain/bankEquity";
import type { FaceLine, ReportedFinancialFact } from "@/domain/types";
import { fact, filing } from "../../helpers/facts";

// Methodology §13D (0.5.2): a combined goodwill-and-intangibles line next to other
// deducted lines. Synthetic balance sheets in full dollars; M = 1 million.

const DATE = "2026-09-30";
const Q3 = filing("0000000001-26-000030", "10-Q", "2026-11-05", DATE);
const M = 1_000_000;
const COMBINED = "us-gaap:IntangibleAssetsNetIncludingGoodwill";

type Row = [concept: string, label: string, value?: number];

// A consolidated fact at the date that is not a face line (from a note or companyfacts).
const note = (concept: string, value: number, end = DATE) =>
  fact({ concept, value, end, filing: Q3, source: "filing" });

function tce(rows: Row[], notes: ReportedFinancialFact[] = []) {
  const all: Row[] = [...rows, ["us-gaap:Assets", "Total assets", 2_000 * M]];
  const lines: FaceLine[] = all.map(([concept, label, value], i) => ({
    order: i + 1,
    concept,
    label,
    total: /^total\b/i.test(label),
    displayed: value === undefined ? "—" : String(value / M),
  }));
  const input: BalanceSheetInput = {
    date: DATE,
    face: {
      kind: "face",
      url: "https://www.sec.gov/Archives/edgar/data/1/000000000126000030/R2.htm",
      statement: "Consolidated Balance Sheets",
      scale: "Millions",
      lines,
    },
    facts: all
      .filter(([, , v]) => v !== undefined)
      .map(([concept, , value]) =>
        fact({
          concept,
          value: value!,
          end: DATE,
          filing: Q3,
          source: "filing",
        }),
      )
      .concat(notes),
    textFacts: [],
  };
  const commonEquity: BalanceSheetItem = {
    metric: {
      status: "derived",
      value: 1_000 * M,
      unit: "USD",
      period: { kind: "instant", end: DATE },
      formula: "test",
      inputs: [],
      warnings: [],
    },
    lines: [],
    method: "face",
  };
  return computeTangibleCommonEquity(input, commonEquity).metric;
}

describe("combined goodwill-and-intangibles line (§13D, 0.5.2)", () => {
  it("is deducted when it is the only goodwill or intangible line", () => {
    expect(
      tce([[COMBINED, "Goodwill and intangible assets", 150 * M]]),
    ).toMatchObject({ status: "derived", value: 850 * M });
  });

  it("is Unsupported next to another deducted line", () => {
    expect(
      tce([
        ["us-gaap:Goodwill", "Goodwill", 100 * M],
        [COMBINED, "Goodwill and intangible assets", 150 * M],
      ]),
    ).toMatchObject({
      status: "unsupported",
      reason: { code: "INTANGIBLE_SUBTOTAL_ON_FACE" },
    });
  });

  it("is deducted when the other line shows no amount", () => {
    expect(
      tce([
        ["us-gaap:Goodwill", "Goodwill"],
        [COMBINED, "Goodwill and intangible assets", 150 * M],
      ]),
    ).toMatchObject({ status: "derived", value: 850 * M });
  });
});

describe("intangible rows labeled as a total (§13D, 0.5.3)", () => {
  it("is Unsupported next to another deducted line", () => {
    expect(
      tce([
        ["us-gaap:FiniteLivedIntangibleAssetsNet", "Core deposits", 40 * M],
        [
          "us-gaap:IntangibleAssetsNetExcludingGoodwill",
          "Total intangible assets",
          40 * M,
        ],
      ]),
    ).toMatchObject({
      status: "unsupported",
      reason: { code: "INTANGIBLE_SUBTOTAL_ON_FACE" },
    });
  });
});

describe("no goodwill or intangible line (§13D, 0.5.3)", () => {
  it("warns that nothing was deducted", () => {
    const m = tce([]);
    expect(m).toMatchObject({ status: "derived", value: 1_000 * M });
    expect(m.warnings.map((w) => [w.code, w.severity])).toEqual([
      ["W_NO_INTANGIBLE_LINE", "caution"],
    ]);
  });

  it("does not warn when the line is there but shows no amount", () => {
    expect(tce([["us-gaap:Goodwill", "Goodwill"]]).warnings).toEqual([]);
  });
});

describe("goodwill or intangibles reported but not on the face (§13D, 0.5.4)", () => {
  const OTHER: Row = ["us-gaap:OtherAssets", "Other assets", 500 * M];

  it("is Unsupported when the filing reports goodwill and no line deducts it", () => {
    const m = tce([OTHER], [note("us-gaap:Goodwill", 300 * M)]);
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "INTANGIBLES_NOT_ON_FACE" },
    });
  });

  it("is Unsupported when only goodwill is on the face but intangibles are reported", () => {
    const m = tce(
      [["us-gaap:Goodwill", "Goodwill", 300 * M], OTHER],
      [note("us-gaap:IntangibleAssetsNetExcludingGoodwill", 50 * M)],
    );
    expect(m).toMatchObject({
      status: "unsupported",
      reason: { code: "INTANGIBLES_NOT_ON_FACE" },
    });
  });

  it("stands when the note breakdown matches the face lines", () => {
    const m = tce(
      [
        ["us-gaap:Goodwill", "Goodwill", 300 * M],
        [
          "us-gaap:IntangibleAssetsNetExcludingGoodwill",
          "Intangible assets",
          50 * M,
        ],
      ],
      [note("us-gaap:FiniteLivedIntangibleAssetsNet", 50 * M)],
    );
    expect(m).toMatchObject({ status: "derived", value: 650 * M });
  });

  it("stands when finite and indefinite lines on the face add up to the reported total", () => {
    const m = tce(
      [
        ["us-gaap:FiniteLivedIntangibleAssetsNet", "Core deposits", 30 * M],
        [
          "us-gaap:IndefiniteLivedIntangibleAssetsExcludingGoodwill",
          "Trade names",
          20 * M,
        ],
      ],
      [note("us-gaap:IntangibleAssetsNetExcludingGoodwill", 50 * M)],
    );
    expect(m).toMatchObject({ status: "derived", value: 950 * M });
  });

  it("stands when a note in thousands differs from the face in millions by rounding only", () => {
    // 50.2M in the note vs 50M on the face: 0.4%, within the 1% tolerance.
    const rounded = tce(
      [["us-gaap:IntangibleAssetsNetExcludingGoodwill", "Intangibles", 50 * M]],
      [note("us-gaap:FiniteLivedIntangibleAssetsNet", 50_200_000)],
    );
    expect(rounded).toMatchObject({ status: "derived", value: 950 * M });
  });

  it("stands when a combined line holds the reported goodwill and intangibles", () => {
    const m = tce(
      [[COMBINED, "Goodwill and intangible assets", 350 * M]],
      [
        note("us-gaap:Goodwill", 300 * M),
        note("us-gaap:IntangibleAssetsNetExcludingGoodwill", 50 * M),
      ],
    );
    expect(m).toMatchObject({ status: "derived", value: 650 * M });
  });

  it("keeps the caution, not Unsupported, when no goodwill is reported at the date", () => {
    for (const notes of [
      [],
      [note("us-gaap:Goodwill", 0)],
      [note("us-gaap:Goodwill", 300 * M, "2025-12-31")],
    ]) {
      const m = tce([OTHER], notes);
      expect(m).toMatchObject({ status: "derived", value: 1_000 * M });
      expect(m.warnings.map((w) => w.code)).toEqual(["W_NO_INTANGIBLE_LINE"]);
    }
  });
});
