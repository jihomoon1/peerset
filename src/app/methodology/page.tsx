import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { METHODOLOGY_VERSION } from "@/domain/policy";
import { headingId, renderMethodology } from "@/lib/methodologyDoc";
import { METHODOLOGY_SOURCE_URL } from "@/lib/site";

// /methodology (M6 step 5): docs/methodology.md, rendered at build time so the page
// always matches the definitions the engine uses. The HTML comes from the repo's
// own file (ADR 0011), never from user input.

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Methodology",
  description: `How PeerSet calculates LTM financials, EBITDA, enterprise value, multiples and peers (methodology ${METHODOLOGY_VERSION}).`,
};

const SUMMARY = [
  "LTM (last twelve months) = the latest fiscal year + this year's year-to-date − last year's year-to-date, from the 10-K and the latest 10-Q. Quarters are never added up.",
  "EBITDA = operating income + depreciation and amortization as the filing reports it, usually on the cash-flow statement. It is standardized and unadjusted: no add-backs.",
  "Debt and cash come from the lines the company shows on its balance sheet. Operating leases are never debt. A line PeerSet can't classify makes the total Unsupported instead of guessed.",
  "Enterprise value = market cap (price × cover-page shares) + total debt − cash and short-term investments. Preferred stock and noncontrolling interests are left out, with a warning when material or when a temporary-equity line can't be classified.",
  "A multiple is NM (not meaningful) when its denominator is ≤ 0, when EV ≤ 0, or above 100x. “—” means an input is missing; “Unsupported” means the method can't apply, with the reason.",
  "Peers share the target's SIC industry code (widening from 4 to 3 to 2 digits when fewer than 5 qualify), with latest-fiscal-year revenue between 0.2x and 5x the target's, closest in size first.",
  "Prices are end-of-day closes you enter. PeerSet never estimates a number: missing data stays missing.",
];

export default function MethodologyPage() {
  const doc = readFileSync(
    path.join(process.cwd(), "docs", "methodology.md"),
    "utf8",
  );
  const { html } = renderMethodology(doc);
  // The document's numbered sections ("## 7. Debt"), for the contents list. Their
  // titles are unique, so each id is the plain heading id.
  const sections = [...doc.matchAll(/^## (.+)$/gm)].map((m) => {
    const text = m[1].replace(/`/g, "");
    return { id: headingId(text), text };
  });
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-8 px-4 py-10 sm:px-8 lg:py-14">
      <section
        aria-labelledby="summary-heading"
        className="grid grid-cols-1 gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
      >
        <div className="flex flex-col gap-3">
          <h1
            id="summary-heading"
            className="font-display text-[2.25rem] leading-tight font-bold tracking-[-0.025em] sm:text-[3rem]"
          >
            How PeerSet calculates
          </h1>
          <p className="text-[13px] text-muted">
            The short version first, then the full definitions (methodology{" "}
            {METHODOLOGY_VERSION}). Source:{" "}
            <a href={METHODOLOGY_SOURCE_URL} className="link">
              docs/methodology.md on GitHub
            </a>
            .
          </p>
        </div>
        <ul className="sheet flex flex-col divide-y divide-rule px-5 text-[15px] leading-relaxed">
          {SUMMARY.map((s) => (
            <li key={s} className="py-3">
              {s}
            </li>
          ))}
        </ul>
      </section>
      <div className="grid grid-cols-1 gap-x-16 gap-y-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav
          aria-label="Methodology sections"
          className="text-[13px] lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto"
        >
          <p className="mb-2 font-semibold">Sections</p>
          <ol className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-1">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="block rounded-sm py-0.5 text-muted hover:text-foreground hover:underline"
                >
                  {s.text}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <article
          className="methodology-doc sheet min-w-0 px-5 py-6 sm:px-8"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </main>
  );
}
