# Results page: comps table first

Status: approved by Jiho, December 8, 2026. The visual system was later revised twice (both December 25, 2026; the second revision, adapted from the Linear and Vercel design analyses, replaced the first); blueprint §6 is the current rule, so the "Not doing" list below describes this change only. The price bar also holds the company's own price boxes, which were inside the Valuation block.

## Why

The comps table is what people come for, and today it starts below the first screen, under three summary blocks and the price tools (seen on `/c/LII`, December 8, 2026). The idea of putting the proof on the first screen came from reviewing architectpartners.com.

## Approaches

1. **Table first (picked by Jiho).** Reorder the results page. Most useful; browser tests may need updates.
2. Example number on the home page. Smaller, but does not help the results page.
3. Both, as two changes.

## New order on `/c/[ticker]`

1. Company name and details (unchanged)
2. As-of strip (unchanged)
3. Slim price bar: price date, plus a "Paste or auto-fill prices" button that opens the paste box and autofill panel (closed by default)
4. Trading comps: loading status, table, table key
5. Implied valuation
6. Peers panel
7. Target detail: Operating, Balance sheet and Valuation blocks, side by side as today

## Rules

- Layout only: no change to any number, rule, export, URL format or saved price.
- Every price can still be typed. If the table cannot take a price for every listed share class (for example WSO), the price bar must say where to enter it.
- The price panel stays open once the user opens it, including during autofill, and its messages stay visible.
- Works with the keyboard alone and at 375 px wide, with no serious accessibility issues.

## Not doing

No new colors, fonts, animation, home page changes or new dependencies.

## Done when

On a 1280 x 850 screen the target row of the table is visible without scrolling; typecheck, lint, tests, build and browser tests pass.
