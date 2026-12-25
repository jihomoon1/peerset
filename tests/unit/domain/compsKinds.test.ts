import { beforeAll, describe, expect, it } from "vitest";
import { buildComps, type CompsPeer } from "@/domain/comps";
import type { CompanyFundamentals } from "@/domain/fundamentals";
import { fixtureFundamentals } from "../../helpers/fundamentals";

// Methodology §13B (0.5.4): a peer of another kind, added by hand, is "not applicable"
// in every column its own kind has no value for, with the same reason everywhere.

let LII: CompanyFundamentals;
let FITB: CompanyFundamentals;
let COIN: CompanyFundamentals;

beforeAll(async () => {
  [LII, FITB, COIN] = await Promise.all([
    fixtureFundamentals("LII"),
    fixtureFundamentals("FITB"),
    fixtureFundamentals("COIN"),
  ]);
});

const added = (ticker: string, f: CompanyFundamentals): CompsPeer => ({
  ticker,
  origin: "added",
  reason: "Added by you",
  state: { kind: "loaded", fundamentals: f },
});

const notApplicable = (only: string) => ({
  status: "unsupported",
  reason: {
    code: "NOT_APPLICABLE",
    message: `not applicable: only computed for ${only}`,
  },
});

describe("a bank added to an operating table (§13B, 0.5.4)", () => {
  it("shows not applicable, not its revenue or a bank EV reason, in operating columns", () => {
    const t = buildComps(LII, [added("FITB", FITB)], [], "2026-11-10");
    const cells = t.peers[0].cells!;
    for (const col of [
      "ev",
      "revenue",
      "ebitda",
      "ebitdaMargin",
      "evRevenue",
      "evEbitda",
    ] as const)
      expect(cells[col], col).toMatchObject(
        notApplicable("operating and digital-asset companies"),
      );
    // Columns every kind has keep their values or reasons.
    expect(cells.pe.status).not.toBe("unsupported");
  });
});

describe("other kinds in a bank table (§13B)", () => {
  it("an operating or digital-asset peer is not applicable in the bank columns", () => {
    const t = buildComps(
      FITB,
      [added("LII", LII), added("COIN", COIN)],
      [],
      "2026-11-10",
    );
    for (const row of t.peers)
      for (const col of [
        "commonEquity",
        "tangibleCommonEquity",
        "rotce",
        "priceToBook",
        "priceToTangibleBook",
      ] as const)
        expect(row.cells![col], `${row.ticker} ${col}`).toMatchObject(
          notApplicable("banks"),
        );
  });
});

describe("an operating peer in a digital-asset table (§13B)", () => {
  it("is not applicable in the digital-asset columns", () => {
    const t = buildComps(COIN, [added("LII", LII)], [], "2026-11-10");
    for (const col of ["digitalAssets", "mcapToDigitalAssets"] as const)
      expect(t.peers[0].cells![col]).toMatchObject(
        notApplicable("digital-asset companies"),
      );
  });
});
