# 0014 — Cover-page security titles and face-line units in the SEC adapter

Date: December 25, 2026 · Status: decided by Claude at Jiho's instruction (methodology 0.5.4); not yet reviewed by Jiho

## Problem

Three 0.5.4 rules need facts the adapter used to drop:

1. **§6 cover securities.** A cover page lists every registered security with a `dei:TradingSymbol`, including preferred series, depositary shares and notes. SEC's ticker list often includes those too (Fifth Third: `FITB-PA`, `FITB-PI`, …). With one consolidated share count, a second listed symbol made market cap Unsupported ("share counts by class are needed"), even when it was preferred stock. The symbol alone can't say what the security is; its `dei:Security12bTitle` can.
2. **§9 look-alike lines.** A preferred-looking face line that is a share count ("Preferred stock, shares issued") must not block preferred stock. 0.5.0 decided that by the concept's name (`/Shares|PerShare/`), which also exempted dollar lines whose company concept happens to contain "Shares". The fact's unit decides it reliably, but the parser kept face-line concepts only in USD.
3. **§13D evidence.** Preferred dividends, preferred shares outstanding and goodwill or intangibles reported in the notes are not face lines, so they were not kept.

## Decision

- **Whitelist additions (policy.ts, no parser change):** `dei:Security12bTitle` in the cover-page list (a text fact, kept like `dei:TradingSymbol`); `DividendsPreferredStock`, `DividendsPreferredStockCash`, `PreferredStockDividendsIncomeStatementImpact`, `PreferredStockDividendsAndOtherAdjustments`, `PreferredStockSharesOutstanding` (unit shares); `Goodwill`, `IntangibleAssetsNetExcludingGoodwill`, `FiniteLivedIntangibleAssetsNet`, `IndefiniteLivedIntangibleAssetsExcludingGoodwill`, `OtherIntangibleAssetsNet`, `IntangibleAssetsNetIncludingGoodwill`. companyfacts trimming and the instance parser both read the whitelist, so nothing else changes in `src/sec`.
- **One parser change (`src/sec/filingInstance.ts`):** a concept kept only because it is a balance-sheet face line (not whitelisted) is accepted in USD, shares or USD per share (`FACE_LINE_UNITS`), with its unit recorded. Whitelisted concepts still accept only their own unit (§1.2). `pure` and other units are still dropped.
- **Domain guard:** `lineValue` reads only USD facts (`selectFact(..., "USD")`), so a share count can never be summed into debt, cash, equity or any other balance-sheet item. `isNonMonetaryLine` says a line is a share-count or per-share line when its facts at the date are in shares or USD per share and none is in USD.

## Consequences

- No golden value changed; the fixture peer index changed only in its methodology version.
- Instances keep a few more facts per filing (cover titles, share-count face lines, a dozen us-gaap concepts). The cached fundamentals stay well under the 2 MB limit checked by the route test.
- `ACCEPTED_UNITS` in `policy.ts`, which nothing used and which omitted `pure`, is replaced by `FACE_LINE_UNITS`, which the parser uses.

## Not chosen

- Parsing the EPS text block to read "share for share" conversion terms: free text varies by filer; diluted EPS per class is tagged and says the same thing for pricing purposes (§6).
- Accepting every unit for face lines: only the three units §1.2 knows are meaningful to the domain.
