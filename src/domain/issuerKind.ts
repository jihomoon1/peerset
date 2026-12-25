// Issuer kind (methodology §13B, 0.5.0). SIC 6000–6799 mixes banks, lenders and crypto
// businesses (SoFi, Coinbase and MARA are all SIC 6199), so inside that range the kind
// comes from the latest filing's own us-gaap facts at the balance-sheet date: bank
// deposits make a bank, crypto fair value a digital-asset company, each only when it
// is a material share of total assets (0.5.4), and anything else stays Unsupported.
// Pure: the facts and the date are inputs.

import { formatPercent } from "@/lib/format";
import { selectFact } from "./factSelection";
import {
  BANK_DEPOSITS_MIN_SHARE,
  CONCEPTS,
  DIGITAL_ASSETS_MIN_SHARE,
  EXCLUDED_SIC_RANGE,
} from "./policy";
import type {
  IssuerKind,
  ReportedFinancialFact,
  UnsupportedReason,
} from "./types";

export function inFinancialSicRange(sic: string): boolean {
  const n = Number(sic);
  return n >= EXCLUDED_SIC_RANGE.min && n <= EXCLUDED_SIC_RANGE.max;
}

// Same-day facts that disagree (§1 rule 6): never read as "not reported".
class FactConflict extends Error {
  constructor(readonly concept: string) {
    super(concept);
  }
}

function at(
  facts: readonly ReportedFinancialFact[],
  concept: string,
  date: string,
): ReportedFinancialFact | undefined {
  const sel = selectFact(facts, concept, { end: date }, "USD");
  if (sel.kind === "conflict") throw new FactConflict(concept);
  return sel.kind === "found" ? sel.fact : undefined;
}

// The first of the concepts with a consolidated fact above 0 at the date, if any.
function positiveAt(
  facts: readonly ReportedFinancialFact[],
  concepts: readonly string[],
  date: string,
): ReportedFinancialFact | undefined {
  for (const concept of concepts) {
    const f = at(facts, concept, date);
    if (f && f.value > 0) return f;
  }
  return undefined;
}

// The largest of the concepts' consolidated facts above 0 at the date: Deposits is
// usually the total of the other two, CryptoAssetFairValue of current and noncurrent.
function largestAt(
  facts: readonly ReportedFinancialFact[],
  concepts: readonly string[],
  date: string,
): ReportedFinancialFact | undefined {
  let best: ReportedFinancialFact | undefined;
  for (const concept of concepts) {
    const f = at(facts, concept, date);
    if (f && f.value > 0 && (!best || f.value > best.value)) best = f;
  }
  return best;
}

export type IssuerKindResult =
  | { kind: IssuerKind; evidence?: ReportedFinancialFact }
  | { kind: null; reason: UnsupportedReason };

const pct = formatPercent;

export function classifyIssuer(input: {
  sic: string;
  facts: readonly ReportedFinancialFact[];
  balanceSheetDate: string;
}): IssuerKindResult {
  // §13B (0.5.4 review): without a 3- or 4-digit SIC the kind can't be decided.
  if (!/^\d{3,4}$/.test(input.sic.trim()))
    return {
      kind: null,
      reason: {
        code: "FINANCIAL_SIC",
        message: `SEC reports no usable SIC code for this company${input.sic.trim() ? ` ('${input.sic}')` : ""}, so PeerSet can't tell whether it is an operating company, a bank or a digital-asset company`,
      },
    };
  if (!inFinancialSicRange(input.sic)) return { kind: "operating" };
  try {
    return classifyFinancial(input);
  } catch (e) {
    if (!(e instanceof FactConflict)) throw e;
    return {
      kind: null,
      reason: {
        code: "FINANCIAL_SIC",
        message: `Financial company (SIC ${input.sic}): the filing and companyfacts report different values for ${e.concept} at ${input.balanceSheetDate}, so its kind can't be decided`,
      },
    };
  }
}

function classifyFinancial(input: {
  sic: string;
  facts: readonly ReportedFinancialFact[];
  balanceSheetDate: string;
}): IssuerKindResult {
  const date = input.balanceSheetDate;
  const deposits = largestAt(input.facts, CONCEPTS.bankDeposits, date);
  const crypto = largestAt(input.facts, CONCEPTS.cryptoFairValue, date);
  const unsupported = (detail: string): IssuerKindResult => ({
    kind: null,
    reason: {
      code: "FINANCIAL_SIC",
      message: `Financial company (SIC ${input.sic}) without ${detail}: PeerSet covers banks and digital-asset companies only`,
    },
  });
  if (!deposits && !crypto)
    return unsupported("bank deposits or digital assets");
  // §13B (0.5.4): the evidence must be a material share of total assets.
  const assets = positiveAt(input.facts, CONCEPTS.totalAssets, date);
  if (!assets)
    return unsupported(
      `total assets (us-gaap:Assets) at ${date} to check that its ${deposits ? "bank deposits" : "digital assets"} are material`,
    );
  const share = (f: ReportedFinancialFact) => f.value / assets.value;
  // A deposit-taking company that also holds crypto is a bank.
  if (deposits && share(deposits) >= BANK_DEPOSITS_MIN_SHARE)
    return { kind: "bank", evidence: deposits };
  if (crypto && share(crypto) >= DIGITAL_ASSETS_MIN_SHARE)
    return { kind: "digitalAsset", evidence: crypto };
  const found = [
    deposits
      ? `bank deposits are ${pct(share(deposits))} of total assets (a bank needs ${pct(BANK_DEPOSITS_MIN_SHARE)})`
      : null,
    crypto
      ? `digital assets are ${pct(share(crypto))} of total assets (a digital-asset company needs ${pct(DIGITAL_ASSETS_MIN_SHARE)})`
      : null,
  ].filter((x) => x !== null);
  return unsupported(
    `material bank deposits or digital assets: ${found.join("; ")}`,
  );
}

// What the peer index stores per company (§13E): its kind from companyfacts at the
// latest periodic report date, and for banks the total assets at that date. Outside
// SIC 6000–6799 every company is operating and nothing is read.
export interface ScreeningProfile {
  kind: IssuerKind | null; // null: financial SIC without a bank or digital-asset kind
  totalAssets: { value: number; accession: string } | null; // banks only
}

export function screeningProfile(input: {
  sic: string;
  facts: readonly ReportedFinancialFact[];
  reportDate: string | undefined; // the latest 10-K or 10-Q's period end
}): ScreeningProfile {
  if (!inFinancialSicRange(input.sic))
    return { kind: "operating", totalAssets: null };
  if (!input.reportDate) return { kind: null, totalAssets: null };
  const result = classifyIssuer({
    sic: input.sic,
    facts: input.facts,
    balanceSheetDate: input.reportDate,
  });
  if (result.kind !== "bank") return { kind: result.kind, totalAssets: null };
  const assets = positiveAt(
    input.facts,
    CONCEPTS.totalAssets,
    input.reportDate,
  );
  return {
    kind: "bank",
    totalAssets: assets
      ? { value: assets.value, accession: assets.filing.accession }
      : null,
  };
}
