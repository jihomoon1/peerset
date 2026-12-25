import Link from "next/link";
import { TickerSearch } from "@/ui/TickerSearch";
import { TracedExample } from "@/ui/TracedExample";

const EXAMPLES = ["LII", "WSO", "GGG", "AAON"];

const STEPS: [string, string][] = [
  [
    "Type a ticker",
    "PeerSet reads the company's SEC filings and picks similar companies to compare it with.",
  ],
  [
    "Add share prices",
    "Type them in, or fill them with a free key. Filings don't include prices.",
  ],
  [
    "Check and export",
    "Click any number to see the filing it came from, then download the table to Excel.",
  ],
];

const WRAP = "mx-auto w-full max-w-[1600px] px-4 sm:px-8";

// Blueprint §6 "No ticker yet": search box, examples, one-line explanation, beside a
// real traced number. The search and the proof share the first screen; nothing
// decorative pushes them down.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <section
        aria-labelledby="home-heading"
        className={`${WRAP} grid grid-cols-1 items-center gap-x-16 gap-y-10 py-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:py-20`}
      >
        <div className="flex flex-col items-start gap-6">
          <p className="marker rounded-sm px-2 py-0.5 text-[13px] font-semibold">
            Comps from SEC filings
          </p>
          <h1
            id="home-heading"
            className="max-w-3xl font-display text-[2.75rem] leading-[1.02] font-bold tracking-[-0.03em] sm:text-[4.25rem]"
          >
            Every multiple, traced to the filing.
          </h1>
          <p className="max-w-xl text-lg leading-snug text-muted">
            Type a U.S. stock ticker. Get a comps table built from SEC filings.
          </p>
          <TickerSearch lookup />
          <p className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-muted">Or try one</span>
            {EXAMPLES.map((t) => (
              <Link
                key={t}
                href={`/c/${t}`}
                className="rounded-sm border border-rule-strong bg-background px-3 py-1 font-semibold tabular-nums hover:border-foreground"
              >
                {t}
              </Link>
            ))}
          </p>
        </div>
        <TracedExample />
      </section>

      <section
        aria-labelledby="how-heading"
        className="border-y border-rule bg-background"
      >
        <div
          className={`${WRAP} grid grid-cols-1 gap-x-12 gap-y-8 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:py-16`}
        >
          <div className="flex flex-col gap-3">
            <h2
              id="how-heading"
              className="font-display text-3xl font-semibold tracking-[-0.015em]"
            >
              How it works
            </h2>
            <Link href="/about" className="link text-[15px]">
              Why the filing trail matters
            </Link>
          </div>
          <ol className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex flex-col gap-2">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-rule-strong font-display text-sm font-semibold tabular-nums"
                >
                  {i + 1}
                </span>
                <h3 className="text-[17px] font-semibold">
                  <span className="sr-only">{i + 1}. </span>
                  {title}
                </h3>
                <p className="max-w-sm text-[15px] leading-snug text-muted">
                  {body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
