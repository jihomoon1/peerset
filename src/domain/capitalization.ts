// Methodology §6: shares by class from the latest filing's cover page
// (dei:EntityCommonStockSharesOutstanding), each class mapped to its listed ticker
// through the cover's dei:TradingSymbol and SEC's listings for the CIK. Pure: no
// prices here; valuation.ts adds them. Mapping rules: docs/decisions/0007.

import {
  CLASS_OF_STOCK_AXIS,
  selectFact,
  selectShareClassFacts,
  type Selection,
} from "./factSelection";
import type {
  FilingReference,
  Listing,
  MetricUnsupportedReason,
  MetricWarning,
  ReportedFinancialFact,
  ReportedTextFact,
} from "./types";

const SHARES = "dei:EntityCommonStockSharesOutstanding";
const SYMBOL = "dei:TradingSymbol";
export const SINGLE_CLASS = "single";

export interface ShareClassInput {
  facts: readonly ReportedFinancialFact[];
  textFacts: readonly ReportedTextFact[];
  latest: FilingReference; // the latest periodic filing: its cover is the source
  listings: readonly Listing[]; // SEC's listings for the CIK
  balanceSheetDate: string;
}

export interface ShareClass {
  classMember: string; // 'us-gaap:CommonClassBMember', or 'single'
  ticker?: string; // SEC's spelling ('WSO-B'); absent = unlisted class
  exchange?: string;
  coverSymbol?: string; // as the cover shows it ('WSOB')
  // §6 (0.5.1): an unlisted class priced at the company's only listed ticker, on the
  // assumption that it converts 1-for-1 into the listed class (caution attached).
  pricedAs?: string;
  shares: number;
  sharesAsOf: string; // the cover date, usually weeks after the balance sheet
  coverFiling: FilingReference;
  fact: ReportedFinancialFact;
}

// Why no market cap can be built from these classes, whatever the prices.
export type ShareClassBlocker =
  | { status: "missing"; reason: string }
  | { status: "unsupported"; reason: MetricUnsupportedReason };

export interface ShareClasses {
  classes: ShareClass[];
  // Classes the cover reports, usable or not; P/E needs exactly one (§5).
  coverClassCount: number;
  blocker?: ShareClassBlocker;
  warnings: MetricWarning[];
}

// The ticker whose price values this class: its own, or the listed one it is priced as.
export const priceTicker = (c: {
  ticker?: string;
  pricedAs?: string;
}): string | undefined => c.ticker ?? c.pricedAs;

// 'us-gaap:CommonClassBMember' → 'Class B'
const memberName = (m: string) => {
  const letter = /Class([A-Z])Member$/.exec(m)?.[1];
  return letter ? `Class ${letter}` : m;
};

// 'WSOB', 'WSO-B', 'WSO.B' and 'WSO/B' all name the same class.
export const normalizeSymbol = (s: string): string =>
  s.toUpperCase().replace(/[.\-/\s]/g, "");

const unsupported = (
  code: MetricUnsupportedReason["code"],
  message: string,
): ShareClassBlocker => ({ status: "unsupported", reason: { code, message } });

export function computeShareClasses(input: ShareClassInput): ShareClasses {
  const { latest } = input;
  const fromLatest = input.facts.filter(
    (f) =>
      f.concept === SHARES &&
      f.source === "filing" &&
      f.filing.accession === latest.accession &&
      f.period.kind === "instant",
  );
  if (fromLatest.length === 0)
    return {
      classes: [],
      blocker: {
        status: "missing",
        reason: "no cover-page share count in the latest filing",
      },
      coverClassCount: 0,
      warnings: [],
    };

  // The cover reports one date. Counts at different dates can't be summed, and a
  // class at an earlier date must not drop out, so different dates block.
  const dates = [...new Set(fromLatest.map((f) => f.period.end))].sort();
  const sharesAsOf = dates[dates.length - 1];
  const symbols = input.textFacts.filter(
    (t) => t.concept === SYMBOL && t.filing.accession === latest.accession,
  );
  const listingOf = (symbol: string) =>
    input.listings.find(
      (l) => normalizeSymbol(l.ticker) === normalizeSymbol(symbol),
    );

  const warnings: MetricWarning[] = [];
  const consolidated = selectFact(fromLatest, SHARES, { end: sharesAsOf });
  const perClass = selectShareClassFacts(fromLatest, SHARES, {
    end: sharesAsOf,
  });

  const pairs: { member: string; selection: Selection; symbol?: string }[] = [];
  let blocker: ShareClassBlocker | undefined;
  let coverClassCount: number;
  if (dates.length > 1)
    blocker = unsupported(
      "SHARE_CLASS_MISMATCH",
      `cover share counts have different dates (${dates.join(", ")})`,
    );
  // A count on any other axis is neither consolidated nor one class: never skipped.
  const otherAxis = fromLatest.find((f) => {
    const keys = Object.keys(f.dimensions);
    return (
      keys.length > 1 || (keys.length === 1 && keys[0] !== CLASS_OF_STOCK_AXIS)
    );
  });
  if (otherAxis)
    blocker ??= unsupported(
      "SHARE_CLASS_MISMATCH",
      `a cover share count is reported on another axis (${Object.keys(otherAxis.dimensions).join(", ")})`,
    );

  if (perClass.length > 0) {
    coverClassCount = perClass.length;
    for (const { classMember, selection } of perClass)
      pairs.push({
        member: classMember,
        selection,
        symbol: symbols
          .find((t) => t.dimensions[CLASS_OF_STOCK_AXIS] === classMember)
          ?.value.trim(),
      });
  } else {
    // One share count. Its ticker is the cover symbol SEC lists for the CIK; cover
    // symbols for listed notes (Carrier, Trane) aren't in SEC's list and drop out.
    const listed = [
      ...new Set(
        symbols
          .map((t) => t.value.trim())
          .filter((s) => listingOf(s) !== undefined),
      ),
    ];
    const plain = symbols.find((t) => Object.keys(t.dimensions).length === 0);
    coverClassCount = Math.max(1, listed.length);
    if (listed.length > 1)
      blocker = unsupported(
        "SHARE_CLASS_MISMATCH",
        `one cover share count for several listed classes (${listed.join(", ")}); share counts by class are needed`,
      );
    pairs.push({
      member: SINGLE_CLASS,
      selection: consolidated,
      symbol: listed.length === 1 ? listed[0] : plain?.value.trim(),
    });
  }

  const classes: ShareClass[] = [];
  const unlisted: string[] = [];
  for (const { member, selection, symbol } of pairs) {
    if (selection.kind === "conflict") {
      blocker ??= unsupported(
        "SOURCE_CONFLICT",
        `cover share counts for ${member} disagree within the filing`,
      );
      continue;
    }
    if (selection.kind === "none") continue;
    const listing = symbol ? listingOf(symbol) : undefined;
    if (symbol && !listing)
      warnings.push({
        code: "W_TICKER_NOT_IN_SEC_LIST",
        message: `cover symbol '${symbol}' for ${member} is not in SEC's listings for the company`,
        severity: "caution",
      });
    if (!symbol) unlisted.push(member);
    classes.push({
      classMember: member,
      ...(symbol
        ? { ticker: listing?.ticker ?? symbol, coverSymbol: symbol }
        : {}),
      ...(listing ? { exchange: listing.exchange } : {}),
      shares: selection.fact.value,
      sharesAsOf,
      coverFiling: selection.fact.filing,
      fact: selection.fact,
    });
  }

  // §6 (0.5.1): classes without their own cover symbol are priced at the company's
  // listed ticker when there is exactly one (cover symbols, with or without a class,
  // that SEC lists for the CIK). With two or more listed tickers no single price fits
  // an unlisted class, so it stays Unsupported.
  if (unlisted.length > 0) {
    const listedTickers = [
      ...new Set([
        ...classes.flatMap((c) => (c.ticker && c.exchange ? [c.ticker] : [])),
        ...symbols.flatMap((t) => {
          const l = listingOf(t.value.trim());
          return l ? [l.ticker] : [];
        }),
      ]),
    ];
    const only = listedTickers.length === 1 ? listedTickers[0] : undefined;
    // §6 (0.5.3): with three or more classes, conversion rates often differ (Visa).
    const manyClasses = pairs.length > 2;
    if (only && !manyClasses && !unlisted.includes(SINGLE_CLASS)) {
      for (const c of classes) if (!c.ticker) c.pricedAs = only;
      const one = unlisted.length === 1;
      warnings.push({
        code: "W_UNLISTED_CLASS_PRICED_AS_LISTED",
        message: `${unlisted.map(memberName).join(", ")} ${one ? "has" : "have"} no listed ticker of ${one ? "its" : "their"} own: priced at ${only}, assuming 1-for-1 conversion into the listed class (check the filing)`,
        severity: "caution",
      });
    } else
      blocker ??= unsupported(
        "UNLISTED_SHARE_CLASS",
        unlisted[0] === SINGLE_CLASS
          ? `unlisted share class: ${SINGLE_CLASS} (no dei:TradingSymbol on the cover page)`
          : listedTickers.length > 1
            ? `unlisted share class: ${unlisted[0]} (several listed classes, ${listedTickers.join(", ")}: no single price to use)`
            : manyClasses
              ? `unlisted share class: ${unlisted[0]} (three or more share classes: 1-for-1 conversion can't be assumed)`
              : `unlisted share class: ${unlisted[0]}`,
      );
  }

  if (sharesAsOf > input.balanceSheetDate)
    warnings.push({
      code: "W_SHARES_AFTER_BALANCE_SHEET",
      message: `shares are as of ${sharesAsOf} (cover page), after the ${input.balanceSheetDate} balance sheet`,
      severity: "info",
    });

  if (classes.length === 0)
    blocker ??= unsupported(
      "SHARE_CLASS_MISMATCH",
      "no consolidated or per-class cover share count to use",
    );
  return {
    classes,
    coverClassCount,
    ...(blocker ? { blocker } : {}),
    warnings,
  };
}
