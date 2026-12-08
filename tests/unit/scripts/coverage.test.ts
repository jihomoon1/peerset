import { describe, expect, it } from "vitest";
import { memoryCache } from "@/lib/cache";
import { FIXTURE_AS_OF } from "@/lib/fixtureMode";
import { loadFundamentals } from "@/lib/fundamentals";
import { createLimiter, createSecClient } from "@/sec/client";
import { allFixtureDirs, fixtureFetch } from "@/sec/fixtureFetch";
import {
  cellOf,
  cellsOf,
  sample,
  summarize,
  toCsv,
  type CoverageRow,
} from "../../../scripts/coverage/report";

const load = (ticker: string) =>
  loadFundamentals(ticker, {
    client: createSecClient({
      fetch: fixtureFetch(allFixtureDirs()).fetch,
      env: { SEC_USER_AGENT: "PeerSet-Fixtures fixtures@example.invalid" },
      limiter: createLimiter(0),
    }),
    cache: memoryCache(),
    asOf: FIXTURE_AS_OF,
    logger: () => {},
  });

const row = (over: Partial<CoverageRow>): CoverageRow => ({
  ticker: "AAA",
  cik: "0000000001",
  sic: "3585",
  name: "A",
  error: "",
  errorDetail: "",
  cells: {},
  ...over,
});

describe("sample", () => {
  const items = Array.from({ length: 50 }, (_, i) => i);

  it("repeats for a seed, and a larger sample starts with the smaller one", () => {
    expect(sample(items, 10, 7)).toEqual(sample(items, 10, 7));
    expect(sample(items, 20, 7).slice(0, 10)).toEqual(sample(items, 10, 7));
    expect(sample(items, 10, 8)).not.toEqual(sample(items, 10, 7));
  });

  it("never repeats an item or takes more than there are", () => {
    expect(new Set(sample(items, 80, 1)).size).toBe(50);
    expect(items[0]).toBe(0); // the input is left alone
  });
});

describe("cells", () => {
  it("keeps Missing and Unsupported apart, with the reason code", () => {
    expect(cellOf({ status: "missing", reason: "none", warnings: [] })).toEqual(
      {
        status: "missing",
        code: "",
        detail: "none",
      },
    );
    expect(
      cellOf({
        status: "unsupported",
        reason: { code: "UNRECOGNIZED_DEBT_LINE", message: "line x" },
        warnings: [],
      }).code,
    ).toBe("UNRECOGNIZED_DEBT_LINE");
  });

  it("reads a frozen filing: LII is usable, JCI has no operating income", async () => {
    const lii = cellsOf(await load("LII"));
    expect(Object.values(lii).map((c) => c.status)).toEqual(
      Array(9).fill("ok"),
    );
    const jci = cellsOf(await load("JCI"));
    expect(jci.operatingIncome.status).not.toBe("ok");
    expect(jci.ebitda.status).not.toBe("ok");
  });
});

describe("outputs", () => {
  const ok = { status: "ok" as const, code: "", detail: "" };
  const bad = {
    status: "unsupported" as const,
    code: "UNRECOGNIZED_DEBT_LINE",
    detail: 'line "a", b',
  };
  const rows = [
    row({ ticker: "AAA", cells: { debt: ok, dilutedEps: ok } }),
    row({ ticker: "BBB", cells: { debt: bad, dilutedEps: ok } }),
    row({ ticker: "CCC", error: "UNSUPPORTED_ISSUER" }),
  ];

  it("counts over loaded companies and lists each reason", () => {
    const text = summarize(rows);
    expect(text).toContain("Loaded: 2 of 3 (66.7%)");
    expect(text).toContain("| debt | 1 of 2 (50.0%) | 0 | 1 |");
    expect(text).toContain("| P/E | 2 of 2 (100.0%) |");
    expect(text).toContain("| debt · UNRECOGNIZED_DEBT_LINE | 1 | BBB |");
    expect(text).toContain("| load · UNSUPPORTED_ISSUER | 1 | CCC |");
  });

  it("shows a dash, not a number, when nothing loaded", () => {
    expect(summarize([rows[2]])).toContain("| debt | — | 0 | 0 |");
  });

  it("escapes CSV cells and defuses spreadsheet formulas", () => {
    const csv = toCsv([row({ name: "=1+1", cells: { debt: bad } })]);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain('"UNRECOGNIZED_DEBT_LINE: line ""a"", b"');
  });
});
