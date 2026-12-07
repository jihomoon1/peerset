import { describe, expect, it } from "vitest";
import type {
  BalanceSheetInput,
  BalanceSheetItem,
} from "@/domain/balanceSheet";
import { computeTangibleCommonEquity } from "@/domain/bankEquity";
import type { FaceLine } from "@/domain/types";
import { fact, filing } from "../../helpers/facts";

// Methodology §13D (0.5.2): a combined goodwill-and-intangibles line next to other
// deducted lines. Synthetic balance sheets in full dollars; M = 1 million.

const DATE = "2026-09-30";
const Q3 = filing("0000000001-26-000030", "10-Q", "2026-11-05", DATE);
const M = 1_000_000;
const COMBINED = "us-gaap:IntangibleAssetsNetIncludingGoodwill";

type Row = [concept: string, label: string, value?: number];

function tce(rows: Row[]) {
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
      ),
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
