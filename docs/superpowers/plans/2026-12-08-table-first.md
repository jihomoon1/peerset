# Table-first results page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On `/c/[ticker]` the comps table is on the first screen.

**Architecture:** Reorder `Workbench`. The target's price inputs move from `ValuationBlock` into the price bar; the paste box and autofill sit behind one disclosure button, kept mounted so their state survives.

**Tech Stack:** Next.js, React, Tailwind, Vitest, Playwright (all already installed).

**Spec:** `docs/superpowers/specs/2026-12-08-table-first-design.md`

## Global Constraints

- Layout only: no change to any number, rule, export, URL format or saved price.
- Keep every accessible name: `<TICKER> price (USD)`, `Price date`, `Paste prices…`, region `Price autofill`.
- No new colors, fonts, animation or dependencies.
- 375 px wide with no sideways page scroll; keyboard only; no serious axe issues.

## Review Focus

- A multi-class company (WSO): both price boxes are in the bar, in listing order.
- A company whose market cap is blocked: the reason shows next to the price boxes.
- Autofill running, then the panel closed and reopened: key, progress and messages are still there.
- A bad price date or unmatched pasted line: the message is visible where the user typed.
- Alpha Vantage provider errors stay visible without opening anything.

---

### Task 1: Move the layout

**Files:**

- Create: `src/ui/TargetPriceInputs.tsx`, `e2e/layout.spec.ts`
- Modify: `src/ui/Workbench.tsx`, `src/ui/PricesBlock.tsx`, `src/ui/ValuationBlock.tsx`, `tests/unit/ui/ValuationBlock.test.tsx`, `e2e/helpers.ts` and the specs that use the paste box or autofill

**Interfaces:**

- `TargetPriceInputs({ f, v, tickers, inputs, errors, providerErrors, onInput })`: the labeled inputs (ids `price-<TICKER>`), provider errors, "Enter …'s closing price" line and blocker line.
- `ValuationBlock({ f, v })`: the results table and EV bridge only.
- `PricesBlock` gains a `target: ReactNode` prop; its disclosure button is named `Paste or auto-fill prices`, with `aria-expanded` and `aria-controls="price-tools"`.
- `openPriceTools(page)` in `e2e/helpers.ts`.

Order in `Workbench`: AsOfStrip, PricesBlock, comps section (status, table, key), ImpliedValuationBlock, PeerPanel, then the Operating / BalanceSheet / Valuation grid.

- [ ] **Step 1:** Write `e2e/layout.spec.ts`: at 1280×850 on `/c/LII`, the row with "Target" and `LII price (USD)` are `toBeInViewport()`; the paste box is hidden until `Paste or auto-fill prices` is pressed, and stays filled after close and reopen.
- [ ] **Step 2:** `npm run build && E2E_PORT=3150 npx playwright test layout` fails.
- [ ] **Step 3:** Make the changes above.
- [ ] **Step 4:** Update the unit test for the new component boundary (same assertions on values) and add `openPriceTools` to specs that paste or autofill.
- [ ] **Step 5:** `npm run typecheck && npm run lint && npm test && npm run build && E2E_PORT=3150 npm run e2e && npx prettier --check .` all pass.
- [ ] **Step 6:** Screenshot desktop and 375 px into `output/`, then commit `feat: comps table first on the results page`.
