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
import {
  COMMON_SECURITY_TITLE,
  CLEARLY_NOT_COMMON_TITLE,
  MAX_CLASSES_PRICED_AS_LISTED,
  NOT_COMMON_SECURITY_TITLE,
} from "./policy";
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
const TITLE = "dei:Security12bTitle";
const EPS = "us-gaap:EarningsPerShareDiluted";

// §6 (0.5.4): what a cover security's title says it is. The security named first
// decides ("Common Stock and associated Preferred Stock Purchase Rights" is common).
export function securityKindOfTitle(
  title: string,
): "common" | "other" | "unknown" {
  const common = COMMON_SECURITY_TITLE.exec(title)?.index;
  const other = NOT_COMMON_SECURITY_TITLE.exec(title)?.index;
  if (common === undefined && other === undefined) return "unknown";
  if (other === undefined) return "common";
  if (common === undefined) return "other";
  return common < other ? "common" : "other";
}

const dimsKey = (d: Record<string, string>) =>
  JSON.stringify(Object.entries(d).sort(([a], [b]) => a.localeCompare(b)));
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
  // §6 (0.5.4): a cover symbol whose dei:Security12bTitle (same context) names
  // preferred stock, depositary shares, notes, warrants, rights or units is not a
  // share class. A symbol without exactly one title stays in, as before.
  const titles = new Map<string, string[]>();
  for (const t of input.textFacts)
    if (t.concept === TITLE && t.filing.accession === latest.accession) {
      const key = dimsKey(t.dimensions);
      titles.set(key, [...(titles.get(key) ?? []), t.value]);
    }
  const coverSymbols = input.textFacts.filter(
    (t) => t.concept === SYMBOL && t.filing.accession === latest.accession,
  );
  const titleOf = (t: ReportedTextFact) => {
    const own = titles.get(dimsKey(t.dimensions)) ?? [];
    return own.length === 1 ? own[0] : undefined;
  };
  const notCommon = (t: ReportedTextFact) => {
    const own = titleOf(t);
    return own !== undefined && securityKindOfTitle(own) === "other";
  };
  const symbols = coverSymbols.filter((t) => !notCommon(t));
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
    // §6 (0.5.4 review): a class with a share count whose own symbol's title says it
    // isn't common stock contradicts itself: never priced at another class's ticker.
    for (const { classMember } of perClass) {
      const dropped = coverSymbols.find(
        (t) =>
          t.dimensions[CLASS_OF_STOCK_AXIS] === classMember && notCommon(t),
      );
      if (
        dropped &&
        !symbols.some((t) => t.dimensions[CLASS_OF_STOCK_AXIS] === classMember)
      )
        blocker ??= unsupported(
          "SHARE_CLASS_MISMATCH",
          `${classMember} has a cover share count, but its cover symbol ${dropped.value.trim()} is titled '${titleOf(dropped)}', which is not common stock`,
        );
    }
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
    // §6 (0.5.4 review): a symbol SEC lists that its title dropped, but whose title
    // doesn't clearly name preferred stock, debt or warrants (units, rights), may be
    // a second common security: the one count can't be split.
    const unclear = coverSymbols.find(
      (t) =>
        notCommon(t) &&
        listingOf(t.value.trim()) !== undefined &&
        !CLEARLY_NOT_COMMON_TITLE.test(titleOf(t) ?? ""),
    );
    if (unclear)
      blocker ??= unsupported(
        "SHARE_CLASS_MISMATCH",
        `one cover share count, and SEC lists ${unclear.value.trim()} ('${titleOf(unclear)}') as well: PeerSet can't tell whether that security shares the count`,
      );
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
    const manyClasses = pairs.length > MAX_CLASSES_PRICED_AS_LISTED;
    // §6 (0.5.4): and only when the filing's diluted EPS shows equal classes.
    const evidence =
      only && !manyClasses && !unlisted.includes(SINGLE_CLASS)
        ? oneForOneEvidence(
            input,
            pairs.map((p) => p.member),
          )
        : undefined;
    if (only && evidence?.ok) {
      for (const c of classes) if (!c.ticker) c.pricedAs = only;
      const names = unlisted.map(memberName);
      const one = unlisted.length === 1;
      warnings.push({
        code: "W_UNLISTED_CLASS_PRICED_AS_LISTED",
        message: classes.some((c) => c.ticker)
          ? `${names.join(", ")} ${one ? "has" : "have"} no listed ticker of ${one ? "its" : "their"} own: priced at ${only} as 1-for-1 with the listed class, because ${evidence.why} (check the filing)`
          : `the cover's one ticker, ${only}, names no class: ${names.join(" and ")} ${one ? "is" : "are"} priced at ${only} as 1-for-1, because ${evidence.why} (check the filing)`,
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
              : evidence && !evidence.ok
                ? `unlisted share class: ${unlisted[0]} (${evidence.why})`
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

// §6 (0.5.4): XBRL doesn't tag a conversion ratio, but diluted EPS shows whether the
// classes share earnings equally. Under ASC 260 classes that share differently report
// EPS per class, so one diluted EPS for all classes, or the same value for every
// class, supports pricing an unlisted class 1-for-1. Read from the latest filing, for
// every duration ending at its period end (quarter and year to date).
function oneForOneEvidence(
  input: ShareClassInput,
  members: readonly string[],
): { ok: true; why: string } | { ok: false; why: string } {
  const { latest } = input;
  const eps = input.facts.filter(
    (f) =>
      f.concept === EPS &&
      f.source === "filing" &&
      f.filing.accession === latest.accession &&
      f.unit === "USD/shares" &&
      f.period.kind === "duration" &&
      f.period.end === latest.reportDate,
  );
  const consolidated = eps.filter(
    (f) => Object.keys(f.dimensions).length === 0,
  );
  const perClass = eps.filter((f) => {
    const keys = Object.keys(f.dimensions);
    return keys.length === 1 && keys[0] === CLASS_OF_STOCK_AXIS;
  });
  if (perClass.length === 0)
    return consolidated.length > 0
      ? { ok: true, why: "the filing reports one diluted EPS for all classes" }
      : {
          ok: false,
          why: "the latest filing reports no diluted EPS for its period, so 1-for-1 conversion can't be checked",
        };
  for (const start of new Set(perClass.map((f) => f.period.start))) {
    const inPeriod = perClass.filter((f) => f.period.start === start);
    const values = members.map(
      (m) =>
        inPeriod.find((f) => f.dimensions[CLASS_OF_STOCK_AXIS] === m)?.value,
    );
    if (values.some((v) => v === undefined))
      return {
        ok: false,
        why: "diluted EPS is reported for some classes only, so 1-for-1 conversion can't be checked",
      };
    const all = [
      ...values,
      ...consolidated
        .filter((f) => f.period.start === start)
        .map((f) => f.value),
    ];
    if (all.some((v) => v !== all[0]))
      return {
        ok: false,
        why: "the classes report different diluted EPS, so 1-for-1 conversion can't be assumed",
      };
  }
  return {
    ok: true,
    why: "the filing reports the same diluted EPS for each class",
  };
}
