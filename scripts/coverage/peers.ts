// How well peer screening does across the whole peer index: for every listed company,
// can it be a target, how many peers does it get, and how loose is the SIC match.
// Pure, so tests run it on the fixture index.

import type { PeerIndex } from "../../src/peers/indexTypes";
import { exclusionFor, findTarget, screenPeers } from "../../src/peers/screen";
import { PEERS } from "../../src/domain/policy";
import { PeerSetError } from "../../src/lib/errors";

export interface PeerCoverage {
  listed: number;
  eligible: number; // operating companies that pass the eligibility rules
  excluded: Record<string, number>; // listed companies by exclusion code
  screened: number; // eligible targets that screened
  unscreenable: number; // eligible, but no positive size to screen against
  tiers: Record<"sic4" | "sic3" | "sic2", number>;
  fewerThanMinimum: number; // screened targets with fewer than PEERS.min peers
}

export function peerCoverage(index: PeerIndex, asOf: string): PeerCoverage {
  const out: PeerCoverage = {
    listed: index.companies.length,
    eligible: 0,
    excluded: {},
    screened: 0,
    unscreenable: 0,
    tiers: { sic4: 0, sic3: 0, sic2: 0 },
    fewerThanMinimum: 0,
  };
  for (const company of index.companies) {
    const why = exclusionFor(company, asOf, "operating");
    if (why) {
      out.excluded[why.code] = (out.excluded[why.code] ?? 0) + 1;
      continue;
    }
    out.eligible++;
    try {
      const result = screenPeers(
        index,
        findTarget(index, company.ticker, asOf),
        { analysisDate: asOf },
      );
      out.screened++;
      out.tiers[result.tier]++;
      if (result.selected.length < PEERS.min) out.fewerThanMinimum++;
    } catch (err) {
      if (!(err instanceof PeerSetError)) throw err;
      out.unscreenable++;
    }
  }
  return out;
}

const share = (n: number, of: number) =>
  of === 0 ? "—" : `${n} of ${of} (${((100 * n) / of).toFixed(1)}%)`;

export function describePeerCoverage(c: PeerCoverage): string {
  const rows: [string, string][] = [
    ["Eligible operating companies", share(c.eligible, c.listed)],
    ["Eligible targets that can be screened", share(c.screened, c.eligible)],
    ["Peers matched on the 4-digit SIC", share(c.tiers.sic4, c.screened)],
    ["Widened to 3 digits", share(c.tiers.sic3, c.screened)],
    ["Widened to 2 digits (loosest)", share(c.tiers.sic2, c.screened)],
    [`Fewer than ${PEERS.min} peers`, share(c.fewerThanMinimum, c.screened)],
  ];
  return [
    "| Measure | Companies |",
    "|---|---|",
    ...rows.map(([k, v]) => `| ${k} | ${v} |`),
    "",
    "| Excluded (of all listed companies) | Count |",
    "|---|---|",
    ...Object.entries(c.excluded)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `| ${k} | ${v} |`),
    "",
  ].join("\n");
}
