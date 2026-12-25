# Changelog

PeerSet was built in milestones, one pull request each. Before 1.0.0 the app version in `package.json` stayed at 0.x and no releases were tagged, so earlier entries are listed by milestone and merge date. Methodology versions are in [`docs/methodology.md`](docs/methodology.md) §15.

## Unreleased (M7 banks and digital-asset companies, and coverage work)

- **Methodology 0.5.0:** banks (P/E, P/BV, P/TBV, ROTCE) and digital-asset companies (digital assets, market cap ÷ digital assets); peers screened within the same kind. The committed peer index must be rebuilt before bank and digital-asset targets can be screened.
- **Methodology 0.5.1:** an unlisted share class is priced at the company's only listed ticker, with a caution.
- **Methodology 0.5.2:** two more available-for-sale concepts count as cash investments; a combined goodwill-and-intangibles line next to other goodwill lines makes tangible common equity Unsupported.
- **Methodology 0.5.3:** bank equity is Unsupported when preferred stock is not visible on the balance sheet or an intangible total sits beside its parts, and flagged when no goodwill line exists; an unlisted class is priced as listed only when there are no more than two classes.
- Home page, workbench, price-key guide, export options and remembered prices.
- **UI redesign (layout and presentation only, no number changes):** new visual system in blueprint §6 (grey canvas with white sheets, ink-navy header and table header, highlighter target row, sentence-case headings, dark mode on every page); price-bar status line that keeps autofill progress and unused pasted lines visible while the panel is closed; "Copy link to this analysis"; "Skip to content", "Jump to" and "Skip past the table" links; a peer-loading progress bar and skeleton rows; contents list on `/methodology`.
- **Visual system, second revision (presentation and copy only, no number changes):** replaces the grey canvas, navy header, highlighter target row and white sheets with rules adapted from the Linear and Vercel design analyses in VoltAgent/awesome-design-md (MIT): white page and near-black ink, hairline rules instead of boxes, Geist and Geist Mono, five type sizes, one cobalt accent, the target row marked by a thin ink bar, 32 px controls, and a dark mode with its own link and button colors. The home page is now the search with the traced example beside it; reading pages share one ruled layout; plainer copy on the home page. Dark-mode axe checks added; README screenshots regenerated. Blueprint §6 rewritten.
- **Fixes:** digital-asset lines that show no amount are Missing, not 0; a bank target gets no implied EV valuation.
- **Coverage scripts:** `scripts/measure-peers.ts` and `scripts/measure-coverage.ts`.
- **Maintenance:** Next.js 16.4.6 and fast-xml-parser 5.12.1 (security advisories); `E2E_PORT` for the browser tests.
- **Security audit:** in-range upgrades for the dev tools (vite, cross-spawn, semver, minimatch, typescript-eslint) and ExcelJS's uuid moved to 11.1.1. The remaining unzipper advisory (GHSA-2756-j7rr-9464, via ExcelJS) is accepted: PeerSet only writes workbooks and never unzips one, so the vulnerable code is never reached.

## 1.1.0 (v1.1: fill prices with your own key, SEC pacing, warnings)

- **Fill prices with your own key:** the visitor's browser calls Alpha Vantage with the visitor's own free key; PeerSet's servers never see the key or the quotes (`docs/licensing.md`). Sequential calls 1.2 s apart, at most 13 per click; daily-limit, burst, invalid-key and unknown-symbol messages; same-day cache in the browser. Filled prices carry their own source and date on the as-of strip, the EV bridge, the footer, the workbook header and the Sources sheet (#20, #24).
- **SEC pacing (ADR 0012):** exports reuse identity checks from the last 10 minutes, so exporting loaded comps makes 0 SEC requests (#20). After the live check of November 4, 2026 peaked at 9–10 requests per second, the browser loads 2 peers at a time and SEC request starts are 600 ms apart; one user's worst case is 8 per second, and the November 6 production load peaked at 4 (#23).
- **Methodology 0.4.3:** temporary-equity preferred stock and noncontrolling interest classified by concept and label; new caution `W_NOT_IN_EV_UNCLASSIFIED` (Lucid); `W_DA_FROM_CASH_FLOW` reworded. No EV, metric or multiple value changes (#20).
- **Follow-ups:** the net-income drawer's discontinued operations, the split restatement test without a total-EPS LTM, the home-page lookup race, and the WSO golden notes (#20).

## 1.0.0 (M6: hardening, interview pack, v1 release)

- Methodology 0.4.0: P/E uses continuing-operations diluted EPS when an LTM period reports discontinued operations (JCI 14.06x → 22.54x at its test price); D&A carries a caution in that case; the implied price is Unsupported when implied equity is not positive.
- Methodology 0.4.1: a reverse split already reflected in the last 10-K is no longer treated as a split since the 10-K (found with Lucid).
- Methodology 0.4.2: wording only, no value changes. Writes down rules the code already applied: LTM search bounds and the 53-week threshold, where D&A is read from, discontinued-operations details and the EPS cross-check formula.
- New goldens: LII through September 30, 2026 (Q3 10-Q) and Lucid (LCID) as the negative-EBITDA case: EV/EBITDA and P/E NM.
- `/methodology` page rendered from `docs/methodology.md`, linked from every comps-table header.
- Every blueprint §6 UX state built and tested end to end: identity card before analysis, loading lines that name the filing, unsupported 20-F filers, rate limits, and shared links whose ticker has moved or been delisted.
- Accessibility checks (axe) on the new states; mobile layout checked at 375 px.
- Interview pack in `docs/interview/`; Alpha Vantage's decline recorded in `docs/licensing.md`.

## M5: Excel export (November 1, 2026, #18)

- Three-sheet workbook (Trading Comps, Calculations, Sources & Methodology) with live formulas that carry their cached values, recomputed server-side from the same snapshot as the screen; LibreOffice recalculation in CI.

## Methodology 0.3.5 and GGG/JCI spot-check (October 31, 2026, #15, #16)

- Written rules for when the implied price is Unsupported; Jiho's spot-check of the GGG and JCI reconciliations.

## M4b: comps workbench (October 30, 2026, #14)

- Comps table with peers, summary statistics (mean, median, quartiles, high, low, n), lag flags, peer add/remove, pasted prices, implied valuation and shareable URLs.

## M4a: peer index and screening (October 29, 2026, #9, #11, #12)

- Monthly peer index from SEC bulk data; peers screened by SIC tier and a 0.2x–5x revenue band, each with a reason; cache fix.

## M3: public deployment (October 27, 2026, #7)

- Live on Vercel with a home page, end-to-end tests on frozen fixtures and a scheduled smoke test.

## M2b: shares, prices, EV and multiples (October 26–27, 2026, #5, #6)

- Cover-page shares by class, user-entered prices, market cap, enterprise value, EV/Revenue, EV/EBITDA and P/E with the NM policy.

## M2a: debt and cash from the balance sheet (October 26, 2026, #4)

- Debt and cash read from the balance sheet's face lines (methodology 0.3.0), with tag rules as a labeled fallback.

## M1b: LTM financials (October 26, 2026, #3)

- LTM revenue, operating income, D&A, EBITDA, net income and diluted EPS for LII, reconciled to the filings.

## M1a: SEC adapter (October 25, 2026, #2)

- SEC client with User-Agent, pacing and retries; freshness check; XBRL instance parser.

## M0: setup and feasibility (October 24, 2026, #1)

- Project setup, CI and SEC feasibility checks.
