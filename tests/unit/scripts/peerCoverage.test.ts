import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURE_AS_OF } from "@/lib/fixtureMode";
import { indexFromText } from "@/peers/loadIndex";
import {
  describePeerCoverage,
  peerCoverage,
} from "../../../scripts/coverage/peers";

const index = indexFromText(() =>
  readFileSync(
    path.join(
      process.cwd(),
      "tests/fixtures/peer-index/fixture-peer-index.json",
    ),
    "utf8",
  ),
);

describe("peerCoverage", () => {
  const c = peerCoverage(index, FIXTURE_AS_OF);

  it("accounts for every listed company exactly once", () => {
    const excluded = Object.values(c.excluded).reduce((a, b) => a + b, 0);
    expect(c.eligible + excluded).toBe(c.listed);
    expect(c.screened + c.unscreenable).toBe(c.eligible);
    expect(c.tiers.sic4 + c.tiers.sic3 + c.tiers.sic2).toBe(c.screened);
    expect(c.screened).toBeGreaterThan(0);
  });

  it("shows a dash, not 0%, when there is nothing to measure", () => {
    const empty = peerCoverage({ ...index, companies: [] }, FIXTURE_AS_OF);
    expect(describePeerCoverage(empty)).toContain(
      "| Eligible operating companies | — |",
    );
  });
});
