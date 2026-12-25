// Every threshold and concept list PeerSet uses, under one methodology version.
// Source: docs/methodology.md. Changing anything here bumps METHODOLOGY_VERSION
// and the version in methodology.md together (CLAUDE.md invariant 7).

export const METHODOLOGY_VERSION = "0.5.4";

// ── §14 policy constants ────────────────────────────────────────────────────

export const NM_MULTIPLE_CAP = 100; // §10: multiples above 100.0x are NM
export const LAG_FLAG_DAYS = 75; // §12: LTM end > 75 days from peer median
export const PRICE_STALE_DAYS = 7; // §12: price date > 7 calendar days before analysis warns
export const EPS_CROSSCHECK_TOLERANCE = 0.05; // §5: > 5% gap warns
export const NCI_MATERIALITY = 0.05; // §9: NCI > 5% of market cap warns
export const FISCAL_YEAR_DAYS = { min: 350, max: 378 } as const; // §2
export const YTD_START_TOLERANCE_DAYS = 7; // §2
export const PRIOR_YTD_DURATION_TOLERANCE_DAYS = 7; // §2
// §2 search bounds: which periods are candidates for an LTM component. They never
// decide the result on their own: a period outside them is "missing", one inside
// them still has to pass the §2 checks. Both outcomes are Unsupported.
export const LTM_MIN_ANNUAL_DAYS = 300; // longer than any 9-month YTD (≤ 280 days for 40 weeks)
export const LTM_COMPONENT_SEARCH_DAYS = 45; // around the expected FY end and prior-YTD start
export const LTM_53_WEEK_DAYS = 371; // §2: an LTM window this long covers 53 weeks
export const PRIOR_YTD_START_OFFSET_TOLERANCE_DAYS = 10; // §2
export const PRIOR_YTD_START_OFFSET_DAYS = 365; // §2: prior-year YTD starts "about one year" earlier
export const DEBT_TOTAL_TAG_TOLERANCE_USD = 100_000; // §7: 0.1M USD, full units
export const STATEMENT_CACHE_SECONDS = 30 * 24 * 3600; // §14: per accession, filings never change
export const SEC_REQUESTS_PER_COMPANY = 7; // §14
export const STALE_FILER_DAYS = 200; // blueprint §8.6: older → Unsupported
export const SCREENING_REVENUE_MAX_AGE_MONTHS = 15; // §13A: FY end vs latest report
export const PEER_REVENUE_SCREEN = { min: 0.2, max: 5 } as const; // blueprint §10.2
export const PEERS = { default: 8, min: 5, max: 12 } as const; // blueprint §10.2
export const EXCLUDED_SIC_RANGE = { min: 6000, max: 6799 } as const; // blueprint §3
// §13B (0.5.0): inside EXCLUDED_SIC_RANGE only banks and digital-asset companies.
export const DIGITAL_ASSETS_MATERIALITY = 0.05; // §13C: digital assets > 5% of market cap warns
export const PEER_ASSETS_SCREEN = { min: 0.2, max: 5 } as const; // §13E: banks, total assets
// §13B (0.5.4): a kind needs a material share of total assets at the balance-sheet
// date, so a company with incidental deposits or a little crypto keeps no kind.
export const BANK_DEPOSITS_MIN_SHARE = 0.1; // deposits ≥ 10% of total assets
export const DIGITAL_ASSETS_MIN_SHARE = 0.05; // crypto fair value ≥ 5% of total assets
// §6 (0.5.3): an unlisted class is priced at the listed ticker only with this many
// share classes or fewer.
export const MAX_CLASSES_PRICED_AS_LISTED = 2;
// §13D (0.5.4): goodwill or intangibles reported at the date above the deducted face
// lines by more than 1% of the reported amount make TCE Unsupported.
export const INTANGIBLE_EVIDENCE_TOLERANCE = 0.01;
// §5: an EPS ratio r is split-like when max(r, 1/r) is within 2% of 1.5 (3-for-2) or
// of a whole number from 2 to 50 (2-for-1 ... 50-for-1; reverse splits via 1/r).
export const SPLIT_LIKE_RATIO = {
  targets: [1.5, ...Array.from({ length: 49 }, (_, i) => i + 2)],
  tolerance: 0.02,
} as const;

export const PERIODIC_FORMS: ReadonlySet<string> = new Set([
  "10-K",
  "10-K/A",
  "10-Q",
  "10-Q/A",
]); // §1

// §9 (0.5.4): units the adapter keeps for balance-sheet face-line concepts that are
// not in the whitelist. Only USD facts are ever summed (lineValue); a line whose
// facts are shares or USD per share is a share-count or per-share line.
export const FACE_LINE_UNITS: ReadonlySet<string> = new Set([
  "USD",
  "shares",
  "USD/shares",
]);

// §1.2: the one concept also accepted in unit "pure" (a ratio, used by §5).
export const PURE_UNIT_CONCEPTS: ReadonlySet<string> = new Set([
  "us-gaap:StockholdersEquityNoteStockSplitConversionRatio1",
]);

// §1.2: monetary facts in USD, EPS in USD/shares, share counts in shares, the split
// ratio in pure. Each concept is accepted only in its own unit.
const SHARE_COUNT_CONCEPTS: ReadonlySet<string> = new Set([
  "us-gaap:WeightedAverageNumberOfDilutedSharesOutstanding",
  "dei:EntityCommonStockSharesOutstanding",
  "us-gaap:PreferredStockSharesOutstanding", // §13D (0.5.4) evidence
]);

// §1.2 (0.4.0): EPS and other per-share facts in USD/shares.
const PER_SHARE_CONCEPTS: ReadonlySet<string> = new Set([
  "us-gaap:EarningsPerShareDiluted",
  "us-gaap:IncomeLossFromContinuingOperationsPerDilutedShare",
  "us-gaap:IncomeLossFromDiscontinuedOperationsNetOfTaxPerDilutedShare",
  "us-gaap:DiscontinuedOperationIncomeLossFromDiscontinuedOperationNetOfTaxPerDilutedShare",
]);

export function requiredUnit(concept: string): string {
  if (PER_SHARE_CONCEPTS.has(concept)) return "USD/shares";
  if (SHARE_COUNT_CONCEPTS.has(concept)) return "shares";
  if (PURE_UNIT_CONCEPTS.has(concept)) return "pure";
  return "USD";
}

export function isAcceptedUnit(concept: string, unit: string): boolean {
  return unit === requiredUnit(concept);
}

// ── Concept lists ───────────────────────────────────────────────────────────
// Concepts are written "prefix:LocalName" with the standard prefixes us-gaap and dei.
// The parser matches them by namespace, not by the prefix a filing happens to use.

export const CONCEPTS = {
  // §3 priority lists, highest priority first
  revenue: [
    "us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax",
    "us-gaap:Revenues",
    "us-gaap:RevenueFromContractWithCustomerIncludingAssessedTax",
    "us-gaap:SalesRevenueNet",
  ],
  operatingIncome: ["us-gaap:OperatingIncomeLoss"],
  da: [
    "us-gaap:DepreciationDepletionAndAmortization",
    "us-gaap:DepreciationAndAmortization",
    "us-gaap:DepreciationAmortizationAndAccretionNet",
  ],
  // §3: last D&A fallback, both lines for the same periods
  daComponents: [
    "us-gaap:Depreciation",
    "us-gaap:AmortizationOfIntangibleAssets",
  ],
  netIncome: ["us-gaap:NetIncomeLoss"],
  dilutedEps: ["us-gaap:EarningsPerShareDiluted"],
  // §5 (0.4.0): used instead of total EPS when a component period reports
  // discontinued operations; the cross-check then uses continuing-ops income.
  continuingOpsEps: [
    "us-gaap:IncomeLossFromContinuingOperationsPerDilutedShare",
  ],
  continuingOpsIncome: ["us-gaap:IncomeLossFromContinuingOperations"],
  // §5 (0.4.0): any of these, nonzero for a component period, means that period
  // reports discontinued operations. The order only decides which amount the note
  // names: the parent's share first (what NetIncomeLoss includes), then the total,
  // then per-share amounts.
  discontinuedOps: [
    "us-gaap:IncomeLossFromDiscontinuedOperationsNetOfTaxAttributableToReportingEntity",
    "us-gaap:IncomeLossFromDiscontinuedOperationsNetOfTax",
    "us-gaap:IncomeLossFromDiscontinuedOperationsNetOfTaxPerDilutedShare",
    "us-gaap:DiscontinuedOperationIncomeLossFromDiscontinuedOperationNetOfTaxPerDilutedShare",
  ],

  // §7.F / §8.F fallback tag rules (methodology 0.2.1), used only when the
  // balance-sheet face is unavailable. The face classification is FACE below.
  debtCurrentSubtotal: ["us-gaap:DebtCurrent"],
  debtCurrentLines: [
    "us-gaap:ShortTermBorrowings",
    "us-gaap:CommercialPaper",
    "us-gaap:LongTermDebtAndCapitalLeaseObligationsCurrent",
    "us-gaap:LongTermDebtCurrent",
  ],
  debtNoncurrent: [
    "us-gaap:LongTermDebtAndCapitalLeaseObligations",
    "us-gaap:LongTermDebtNoncurrent",
  ],
  financeLease: [
    "us-gaap:FinanceLeaseLiabilityCurrent",
    "us-gaap:FinanceLeaseLiabilityNoncurrent",
  ],
  // §7 rule 4: these point at the balance-sheet line that holds the finance lease
  financeLeaseLineReferences: [
    "us-gaap:FinanceLeaseLiabilityCurrentStatementOfFinancialPositionExtensibleList",
    "us-gaap:FinanceLeaseLiabilityNoncurrentStatementOfFinancialPositionExtensibleList",
  ],
  debtTotalCrossCheck: [
    "us-gaap:DebtAndCapitalLeaseObligations",
    "us-gaap:DebtLongtermAndShorttermCombinedAmount",
  ],

  // §8 cash
  cash: ["us-gaap:CashAndCashEquivalentsAtCarryingValue"],
  shortTermInvestments: [
    "us-gaap:ShortTermInvestments",
    "us-gaap:MarketableSecuritiesCurrent",
    "us-gaap:AvailableForSaleSecuritiesDebtSecuritiesCurrent",
  ],
  cashRestrictedFallback: [
    "us-gaap:CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents",
    "us-gaap:CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsIncludingDisposalGroupAndDiscontinuedOperations",
  ],

  // §9 "material item not in EV" warning
  notInEv: [
    "us-gaap:PreferredStockValue",
    "us-gaap:MinorityInterest",
    "us-gaap:RedeemableNoncontrollingInterestEquityCarryingAmount",
  ],

  // §6 cover page
  coverPage: [
    "dei:EntityCommonStockSharesOutstanding",
    "dei:DocumentPeriodEndDate",
    "dei:DocumentFiscalYearFocus",
    "dei:DocumentFiscalPeriodFocus",
    "dei:CurrentFiscalYearEndDate",
    "dei:TradingSymbol",
    "dei:SecurityExchangeName",
    // §6 (0.5.4): each listed security's title, to tell common stock from
    // preferred stock, depositary shares, notes and warrants.
    "dei:Security12bTitle",
  ],

  // §13B (0.5.0): issuer kind inside SIC 6000–6799, at the balance-sheet date
  bankDeposits: [
    "us-gaap:Deposits",
    "us-gaap:InterestBearingDepositLiabilities",
    "us-gaap:NoninterestBearingDepositLiabilities",
  ],
  cryptoFairValue: [
    "us-gaap:CryptoAssetFairValue",
    "us-gaap:CryptoAssetFairValueCurrent",
    "us-gaap:CryptoAssetFairValueNoncurrent",
  ],
  // §13C: the LTM digital-asset fair-value gain or loss named by the EBITDA caution
  cryptoRemeasurement: [
    "us-gaap:CryptoAssetRealizedAndUnrealizedGainLossOperating",
    "us-gaap:CryptoAssetUnrealizedGainLossOperating",
  ],
  // §13D: ROTCE numerator; §13E: bank size
  netIncomeToCommon: [
    "us-gaap:NetIncomeLossAvailableToCommonStockholdersBasic",
  ],
  totalAssets: ["us-gaap:Assets"],
  // §13D (0.5.4): evidence that preferred stock exists at the balance-sheet date:
  // preferred dividends for a period ending on it, or preferred shares outstanding.
  preferredDividends: [
    "us-gaap:DividendsPreferredStock",
    "us-gaap:DividendsPreferredStockCash",
    "us-gaap:PreferredStockDividendsIncomeStatementImpact",
    "us-gaap:PreferredStockDividendsAndOtherAdjustments",
  ],
  preferredShares: ["us-gaap:PreferredStockSharesOutstanding"],
  // §13D (0.5.4): goodwill and intangibles reported at the date, on the face or not.
  goodwill: ["us-gaap:Goodwill"],
  intangiblesExcludingGoodwill: [
    "us-gaap:IntangibleAssetsNetExcludingGoodwill",
    "us-gaap:FiniteLivedIntangibleAssetsNet",
    "us-gaap:IndefiniteLivedIntangibleAssetsExcludingGoodwill",
    "us-gaap:OtherIntangibleAssetsNet",
  ],
  intangiblesIncludingGoodwill: [
    "us-gaap:IntangibleAssetsNetIncludingGoodwill",
  ],

  // §5 EPS cross-check and split detection
  epsCrossCheck: ["us-gaap:WeightedAverageNumberOfDilutedSharesOutstanding"],
  // Unit "pure", accepted through PURE_UNIT_CONCEPTS.
  stockSplit: ["us-gaap:StockholdersEquityNoteStockSplitConversionRatio1"],
} as const satisfies Record<string, readonly string[]>;

// ── §7–§9 balance-sheet face classification (methodology 0.3.0) ─────────────
// Which face-line concepts count as debt, cash, preferred stock or noncontrolling
// interest. A face line is a row of the rendered balance sheet (R#.htm); its value
// comes from the filing's XBRL instance. Face lines are disjoint, so summing the
// classified lines never double counts.

const usGaap = (...names: string[]): ReadonlySet<string> =>
  new Set(names.map((n) => `us-gaap:${n}`));

export const FACE = {
  // §7 rule 2
  debt: usGaap(
    "ShortTermBorrowings",
    "OtherShortTermBorrowings",
    "CommercialPaper",
    "ShortTermBankLoansAndNotesPayable",
    "ShortTermNonBankLoansAndNotesPayable",
    "BankOverdrafts",
    "NotesPayable",
    "NotesPayableCurrent",
    "LongTermNotesPayable",
    "LongTermNotesPayableCurrent",
    "OtherNotesPayable",
    "OtherNotesPayableCurrent",
    "LoansPayable",
    "LoansPayableCurrent",
    "LongTermLoansPayable",
    "LineOfCredit",
    "LongTermLineOfCredit",
    "LinesOfCreditCurrent",
    "DebtCurrent",
    "LongTermDebt",
    "LongTermDebtCurrent",
    "LongTermDebtNoncurrent",
    "LongTermDebtAndCapitalLeaseObligations",
    "LongTermDebtAndCapitalLeaseObligationsCurrent",
    "LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities",
    "DebtAndCapitalLeaseObligations",
    "DebtLongtermAndShorttermCombinedAmount",
    "OtherLongTermDebt",
    "OtherLongTermDebtCurrent",
    "OtherLongTermDebtNoncurrent",
    "SecuredDebt",
    "SecuredDebtCurrent",
    "SecuredLongTermDebt",
    "UnsecuredDebt",
    "UnsecuredDebtCurrent",
    "UnsecuredLongTermDebt",
    "ConvertibleDebt",
    "ConvertibleDebtCurrent",
    "ConvertibleDebtNoncurrent",
    "ConvertibleNotesPayable",
    "ConvertibleNotesPayableCurrent",
    "ConvertibleLongTermNotesPayable",
    "SeniorNotes",
    "SeniorNotesCurrent",
    "SeniorLongTermNotes",
    "FinanceLeaseLiability",
    "FinanceLeaseLiabilityCurrent",
    "FinanceLeaseLiabilityNoncurrent",
    "CapitalLeaseObligations",
    "CapitalLeaseObligationsCurrent",
    "CapitalLeaseObligationsNoncurrent",
  ),
  // §7 rule 2: inclusive totals count only as the single debt line on the face.
  inclusiveDebtTotal: usGaap(
    "LongTermDebt",
    "DebtAndCapitalLeaseObligations",
    "DebtLongtermAndShorttermCombinedAmount",
    "LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities",
  ),
  // §7 rule 2, lease-only labels: these concepts are leases by definition, so the
  // label rule does not apply to them.
  financeLease: usGaap(
    "FinanceLeaseLiability",
    "FinanceLeaseLiabilityCurrent",
    "FinanceLeaseLiabilityNoncurrent",
    "CapitalLeaseObligations",
    "CapitalLeaseObligationsCurrent",
    "CapitalLeaseObligationsNoncurrent",
  ),
  // §7 rule 2: never debt, whatever the label says.
  operatingLease: usGaap(
    "OperatingLeaseLiability",
    "OperatingLeaseLiabilityCurrent",
    "OperatingLeaseLiabilityNoncurrent",
    "OperatingLeaseLiabilityNoncurrentAndCurrent",
  ),
  // §8 cash and cash equivalents, short-term investments ("time deposits" =
  // CertificatesOfDepositAtCarryingValue).
  cash: usGaap(
    "CashAndCashEquivalentsAtCarryingValue",
    "Cash",
    "CashEquivalentsAtCarryingValue",
    "ShortTermInvestments",
    "OtherShortTermInvestments",
    "MarketableSecuritiesCurrent",
    "AvailableForSaleSecuritiesDebtSecuritiesCurrent",
    "DebtSecuritiesAvailableForSaleExcludingAccruedInterestCurrent",
    "CertificatesOfDepositAtCarryingValue",
  ),
  // §8 (0.5.2, 0.5.4): these don't say current or noncurrent, so they count only on a
  // line above the total-current-assets row.
  cashWhenCurrent: usGaap(
    "AvailableForSaleSecuritiesDebtSecurities",
    "DebtSecuritiesAvailableForSaleExcludingAccruedInterest",
    "AvailableForSaleSecurities",
    "MarketableSecurities",
  ),
  // §8 (0.5.4): totals that hold Cash and CashEquivalentsAtCarryingValue; next to
  // either part (or to each other) on the face, cash would be counted twice.
  cashTotals: usGaap(
    "CashAndCashEquivalentsAtCarryingValue",
    "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents",
    "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsIncludingDisposalGroupAndDiscontinuedOperations",
  ),
  cashParts: usGaap("Cash", "CashEquivalentsAtCarryingValue"),
  // §8 (0.5.4): ShortTermInvestments can be the parent of the other short-term
  // investment concepts; next to one of them on the face it may count twice.
  shortTermInvestmentParts: usGaap(
    "OtherShortTermInvestments",
    "MarketableSecuritiesCurrent",
    "AvailableForSaleSecuritiesDebtSecuritiesCurrent",
    "DebtSecuritiesAvailableForSaleExcludingAccruedInterestCurrent",
    "CertificatesOfDepositAtCarryingValue",
    "AvailableForSaleSecuritiesDebtSecurities",
    "DebtSecuritiesAvailableForSaleExcludingAccruedInterest",
    "AvailableForSaleSecurities",
    "MarketableSecurities",
  ),
  // §8: count, with W_RESTRICTED_CASH_INCLUDED.
  cashIncludingRestricted: usGaap(
    "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents",
    "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsIncludingDisposalGroupAndDiscontinuedOperations",
  ),
  // §8: restricted cash presented on its own line is excluded.
  restrictedCash: usGaap(
    "RestrictedCash",
    "RestrictedCashCurrent",
    "RestrictedCashNoncurrent",
    "RestrictedCashAndCashEquivalentsAtCarryingValue",
    "RestrictedCashAndCashEquivalentsNoncurrent",
    "RestrictedCashEquivalentsCurrent",
    "RestrictedCashEquivalentsNoncurrent",
  ),
  // §8: long-term investments are not cash, even with a "marketable securities" label.
  notCash: usGaap(
    "MarketableSecuritiesNoncurrent",
    "LongTermInvestments",
    "AvailableForSaleSecuritiesDebtSecuritiesNoncurrent",
    "DebtSecuritiesAvailableForSaleExcludingAccruedInterestNoncurrent",
  ),
  // §9
  // §9 (0.5.0: banks present preferred stock with its paid-in capital)
  preferred: usGaap(
    "PreferredStockValue",
    "PreferredStockValueOutstanding",
    "PreferredStockIncludingAdditionalPaidInCapital",
    "PreferredStockIncludingAdditionalPaidInCapitalNetOfDiscount",
  ),
  nci: usGaap(
    "MinorityInterest",
    "RedeemableNoncontrollingInterestEquityCarryingAmount",
  ),
  // §13C: digital assets
  digitalAssets: usGaap(
    "CryptoAssetFairValue",
    "CryptoAssetFairValueCurrent",
    "CryptoAssetFairValueNoncurrent",
  ),
  // §13D: parent equity, and the goodwill and intangible lines TCE deducts
  parentEquity: usGaap("StockholdersEquity"),
  intangibles: usGaap(
    "Goodwill",
    "IntangibleAssetsNetExcludingGoodwill",
    "IntangibleAssetsNetIncludingGoodwill",
    "OtherIntangibleAssetsNet",
    "FiniteLivedIntangibleAssetsNet",
    "IndefiniteLivedIntangibleAssetsExcludingGoodwill",
  ),
  // §13D (0.5.2): counts only as the single deducted line
  intangiblesCombined: usGaap("IntangibleAssetsNetIncludingGoodwill"),
} as const;

// §13C: an assets-side company-concept line that looks like digital assets.
export const DIGITAL_ASSET_LIKE_LABEL =
  /\bcrypto|digital assets?\b|\bbitcoin|\bether(eum)?\b/i;
// §13D: an assets-side line that looks like goodwill or intangibles, and a deducted
// line that also holds servicing rights.
export const INTANGIBLE_LIKE_LABEL = /goodwill|intangible/i;
export const SERVICING_LABEL = /servicing/i;
// §9 (0.5.0, narrowed in 0.5.4): look-alike lines that never block preferred stock or
// NCI: share counts and per-share amounts (decided by the fact's unit, see
// FACE_LINE_UNITS) and dividends payable, a liability (by label).
// §9 (0.5.4): a dividends-payable line: the label is only "[accrued] [preferred
// [stock]] dividend(s) payable", optionally followed by a parenthesis. A label that
// joins it to something else ("Preferred stock; dividends payable") is not exempt.
export const DIVIDENDS_PAYABLE_LABEL =
  /^\s*(?:accrued\s+)?(?:preferred\s+(?:stock\s+)?)?dividends?\s+payable\s*(?:\(.*\))?\s*$/i;
// §13D (0.5.4): a preferred line whose label says it sits outside permanent equity.
export const OUTSIDE_EQUITY_LABEL = /redeemable|temporary equity|mezzanine/i;
export const LIABILITIES_TOTAL = "us-gaap:Liabilities";
// §8 (0.5.4): a current-assets line that mentions investments or securities but has an
// unclassified concept gets a caution (it is not counted in cash).
export const INVESTMENT_LIKE_LABEL = /investment|securities/i;
// §6 (0.5.4): cover securities by their dei:Security12bTitle. The security named
// first decides: "Common Stock, and associated Preferred Stock Purchase Rights" is
// common stock; "Depositary Shares, each representing ... Preferred Stock", "Units,
// each consisting of one share of common stock and one-half of one warrant" and
// "4.125% Notes due 2028" are not. A title naming neither is unclassified.
export const NOT_COMMON_SECURITY_TITLE =
  /preferred|depositary|\bnotes?\b|debentures?|\bbonds?\b|warrants?|\brights?\b|\bunits?\b|capital securities/i;
// §6 (0.5.4 review): titles that are surely not a second common security.
export const CLEARLY_NOT_COMMON_TITLE =
  /preferred|depositary|\bnotes?\b|debentures?|\bbonds?\b|warrants?|capital securities/i;
export const COMMON_SECURITY_TITLE = /common|ordinary shares/i;

// §7 rule 3: a liabilities-side face line "looks like debt" when its label matches.
export const DEBT_LIKE_LABEL =
  /debt|borrowing|notes payable|loan|credit facility|line of credit|commercial paper|revolving/i;
// §7 rule 2, lease-only labels.
export const LEASE_LABEL = /lease/i;
export const LEASE_DEBT_WORDS = /debt|borrowing|note|loan|credit/i;
export const FINANCE_LEASE_LABEL = /finance|capital/i;
// §8 (0.5.2): the row that ends current assets on a classified balance sheet.
export const CURRENT_ASSETS_TOTAL = "us-gaap:AssetsCurrent";

// §8: an assets-side face line "looks like cash" when its label matches.
export const CASH_LIKE_LABEL =
  /^cash\b|cash equivalents|short[- ]term (cash )?investments|marketable securities|time deposits/i;
// §8: a restricted-only label ("Restricted cash", "Restricted cash and cash
// equivalents"); "cash … and restricted cash" also holds unrestricted cash.
export const RESTRICTED_ONLY_LABEL = /^restricted\b/i;
// §9 (0.4.3): temporary-equity carrying amounts. They count as preferred stock or as
// NCI only when the label says which (redeemable common stock is neither).
export const TEMPORARY_EQUITY_BY_LABEL = usGaap(
  "TemporaryEquityCarryingAmountAttributableToParent",
  "TemporaryEquityCarryingAmountIncludingPortionAttributableToNoncontrollingInterests",
);
// §9 (0.4.3): a temporary-equity face line, for the W_NOT_IN_EV_UNCLASSIFIED caution:
// any monetary us-gaap TemporaryEquity… concept, or redeemable NCI.
export function isTemporaryEquityConcept(concept: string): boolean {
  if (
    concept === "us-gaap:RedeemableNoncontrollingInterestEquityCarryingAmount"
  )
    return true;
  return (
    concept.startsWith("us-gaap:TemporaryEquity") &&
    !/Shares|PerShare|Abstract$/.test(concept)
  );
}
// §9 (0.4.3, tie-break): a temporary-equity line that is NCI by concept or by label
// counts as NCI only, even when its label also says "preferred".
export function isTemporaryEquityNci(concept: string, label: string): boolean {
  return (
    isTemporaryEquityConcept(concept) &&
    (concept ===
      "us-gaap:RedeemableNoncontrollingInterestEquityCarryingAmount" ||
      NCI_LIKE_LABEL.test(label))
  );
}
// §9: unclassified lines that look like preferred stock or NCI.
export const PREFERRED_LIKE_LABEL = /preferred/i;
export const NCI_LIKE_LABEL = /non-?controlling|minority interest/i;
// §7 rule 3: a debt line labeled as a total breaks the "face lines are disjoint" rule.
export const TOTAL_LABEL = /^total\b/i;

// §7 rule 1: the balance sheet in FilingSummary.xml.
export const BALANCE_SHEET_SHORT_NAME =
  /balance sheet|financial position|financial condition/i;
export const PARENTHETICAL = /parenthetical/i;

export type ConceptName = (typeof CONCEPTS)[keyof typeof CONCEPTS][number];

// The only concepts the SEC adapter keeps.
export const CONCEPT_WHITELIST: ReadonlySet<string> = new Set(
  Object.values(CONCEPTS).flat(),
);
