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

// Blueprint §6 "No ticker yet": one line on what PeerSet does, the search with
// examples, then a real traced number as a ruled figure. No hero: the search is the
// page, and everything is left-aligned to the header's wordmark.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-4 pt-12 pb-20 sm:px-6 lg:pt-16">
      <div className="grid grid-cols-1 items-start gap-x-20 gap-y-12 lg:grid-cols-[minmax(0,32rem)_minmax(0,36rem)]">
        <section aria-labelledby="home-heading" className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h1 id="home-heading" className="page-title">
              Trading comps from SEC filings
            </h1>
            <p className="max-w-xl text-[14px] leading-relaxed text-muted">
              Type a U.S. ticker. PeerSet picks peers by industry code and size,
              builds last-twelve-month figures from each company&apos;s 10-K and
              10-Q, and links every number to the filing it came from.
            </p>
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px]">
              <span className="text-muted">Examples</span>
              {EXAMPLES.map((t) => (
                <Link key={t} href={`/c/${t}`} className="link font-mono">
                  {t}
                </Link>
              ))}
            </p>
          </div>
          <TickerSearch lookup />
        </section>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-1">
          <TracedExample />
        </div>

        <section aria-labelledby="how-heading" className="flex flex-col gap-3">
          <h2 id="how-heading" className="block-title">
            How it works
          </h2>
          <ol className="flex flex-col border-t border-rule text-[13px]">
            {STEPS.map(([title, body], i) => (
              <li
                key={title}
                className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-y-0.5 border-b border-rule py-2.5"
              >
                <span aria-hidden="true" className="text-muted tabular-nums">
                  {i + 1}
                </span>
                <h3 className="font-medium">
                  <span className="sr-only">{i + 1}. </span>
                  {title}
                </h3>
                <p className="col-start-2 text-muted">{body}</p>
              </li>
            ))}
          </ol>
          <Link href="/about" className="link self-start text-[13px]">
            Why the filing trail matters
          </Link>
        </section>
      </div>
    </main>
  );
}
