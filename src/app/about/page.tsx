import type { Metadata } from "next";
import Link from "next/link";
import { ABOUT_EVIDENCE as ev } from "@/lib/aboutEvidence";
import { formatDate, formatMillions } from "@/lib/format";
import { TracedExample } from "@/ui/TracedExample";
import { UseCaseCards } from "@/ui/UseCaseCards";

export const metadata: Metadata = {
  title: "Why PeerSet",
  description:
    "Why PeerSet exists and who it is for: first-pass trading comps you can check against the filing.",
};

// Jiho's own words, one paragraph per entry. The section stays hidden while empty, so
// the page never ships with placeholder or invented reasons.
const WHY_I_BUILT: string[] = [
  "I built this because when I was doing my comps table it was annoying and repetitive, and it should be outsourced.",
];

const VALUE = [
  [
    "Every number traces to its source",
    "Click any cell to see the formula, the periods, the XBRL concept and a link to the filing it came from.",
  ],
  [
    "Gaps are shown, never filled",
    "If a value can't be built from the filings, it shows as missing or unsupported with the reason. PeerSet never estimates, and missing is never treated as zero.",
  ],
  [
    "The table and the workbook match",
    "The Excel export comes from the same calculation as the screen, with live formulas you can follow.",
  ],
  [
    "Free and open source",
    "It uses public SEC data, and the code and methodology are published for anyone to read.",
  ],
];

// Each use case as a before and after: where you start, what you do, what you keep.
const LIMITS = [
  "EBITDA is standardized and unadjusted, with no add-backs for one-time items.",
  "Multiples are historical. There are no consensus forward estimates.",
  "Market cap uses basic shares from the filing cover, not fully diluted shares.",
  "Peers are screened by industry code and size, so the list is a starting point. Choosing the right peers is still your judgment.",
  "U.S. SEC filers only, and prices are yours to enter or fill with your own key.",
];

// Each section: a hairline, the heading in a narrow left column, content on the right.
const SECTION =
  "region grid grid-cols-1 gap-x-12 gap-y-5 lg:grid-cols-[14rem_minmax(0,1fr)]";
const H2 = "section-bar";

function Source({
  form,
  accession,
  url,
}: {
  form: string;
  accession: string;
  url: string;
}) {
  return (
    <p className="text-[12px] text-muted">
      Balance sheet, {form}{" "}
      <a href={url} target="_blank" rel="noreferrer" className="link font-mono">
        {accession}
      </a>
    </p>
  );
}

const CASE = "flex flex-col gap-3";
const LEDGER = "w-full border-collapse border-t border-rule text-[13px]";
const CASE_TITLE = "text-[14px] font-semibold";
const CASE_TEXT = "max-w-xl text-[14px] leading-relaxed";
const LINE = "border-b border-rule";
const CELL = "py-1.5 pr-3 pl-2.5 text-left font-normal";
const NUM = "py-1.5 pr-2.5 text-right whitespace-nowrap";

function CarrierCase() {
  const c = ev.carrier;
  return (
    <article aria-labelledby="carrier-heading" className={CASE}>
      <h3 id="carrier-heading" className={CASE_TITLE}>
        One company, two totals for debt
      </h3>
      <p className={CASE_TEXT}>
        {c.company}, {formatDate(c.date)}. The filing&apos;s own total-debt tag
        and the debt lines on its balance sheet disagree by{" "}
        {formatMillions(c.gap)} million.
      </p>
      <table className={LEDGER}>
        <caption className="sr-only">
          {c.company} debt at {formatDate(c.date)}, USD millions: balance sheet
          lines against the total-debt tag
        </caption>
        <tbody>
          {c.lines.map((l, i) => (
            <tr key={l.label} className={LINE}>
              <th scope="row" className={CELL}>
                {i > 0 && "+ "}
                {l.label}
              </th>
              <td className={NUM}>{formatMillions(l.value)}</td>
            </tr>
          ))}
          <tr className="border-t border-b border-rule-strong font-semibold">
            <th scope="row" className="py-1.5 pr-3 pl-2.5 text-left">
              = Balance sheet lines
            </th>
            <td className={NUM}>{formatMillions(c.faceTotal)}</td>
          </tr>
          <tr className={LINE}>
            <th scope="row" className={CELL}>
              − Total-debt tag{" "}
              <span className="font-mono text-[12px] font-normal break-all text-muted">
                {c.tagConcept}
              </span>
            </th>
            <td className={NUM}>{formatMillions(c.tagValue)}</td>
          </tr>
          <tr className="font-semibold">
            <th scope="row" className="mark py-1.5 pr-3 pl-2.5 text-left">
              = Difference
            </th>
            <td className={NUM}>{formatMillions(c.gap)}</td>
          </tr>
        </tbody>
      </table>
      <p className={CASE_TEXT}>
        PeerSet builds debt from the lines the company presents, warns that the
        tag differs, and shows both numbers.
      </p>
      <Source form={c.form} accession={c.accession} url={c.statementUrl} />
    </article>
  );
}

function WatscoCase() {
  const w = ev.watsco;
  return (
    <article aria-labelledby="watsco-heading" className={CASE}>
      <h3 id="watsco-heading" className={CASE_TITLE}>
        A debt tag on a line that is mostly leases
      </h3>
      <p className={CASE_TEXT}>
        {w.company}, {formatDate(w.date)}. A line labeled &ldquo;
        {w.excluded.label}&rdquo; carries a debt tag. Watsco shows no separate
        current operating-lease line, and its long-term leases are{" "}
        {formatMillions(w.operatingNoncurrent)} million operating against{" "}
        {formatMillions(w.counted.value)} million finance.
      </p>
      <table className={LEDGER}>
        <caption className="sr-only">
          {w.company} debt at {formatDate(w.date)}, USD millions: read by tag
          alone against PeerSet&apos;s total
        </caption>
        <tbody>
          <tr className={LINE}>
            <th scope="row" className={CELL}>
              {w.excluded.label}{" "}
              <span className="font-mono text-[12px] font-normal break-all text-muted">
                {w.excluded.concept}
              </span>
            </th>
            <td className={NUM}>{formatMillions(w.excluded.value)}</td>
          </tr>
          <tr className={LINE}>
            <th scope="row" className={CELL}>
              + {w.counted.label}
            </th>
            <td className={NUM}>{formatMillions(w.counted.value)}</td>
          </tr>
          <tr className="border-t border-b border-rule-strong">
            <th scope="row" className={CELL}>
              = Debt read by tag alone
            </th>
            <td className={NUM}>{formatMillions(w.byTagAlone)}</td>
          </tr>
          <tr className="font-semibold">
            <th scope="row" className="mark py-1.5 pr-3 pl-2.5 text-left">
              Total debt in PeerSet (finance leases only)
            </th>
            <td className={NUM}>{formatMillions(w.total)}</td>
          </tr>
        </tbody>
      </table>
      <p className={CASE_TEXT}>
        PeerSet leaves the lease line out because it may contain operating
        leases, and names the excluded line in a warning so you can decide for
        yourself.
      </p>
      <Source form={w.form} accession={w.accession} url={w.statementUrl} />
    </article>
  );
}

export default function About() {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-14 px-4 pt-14 pb-20 sm:px-6 lg:pt-20">
      <section
        aria-labelledby="about-heading"
        className="grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <div className="flex max-w-xl flex-col items-start gap-4">
          <h1 id="about-heading" className="page-title">
            Comps you can check.
          </h1>
          <p className="text-[14px] leading-relaxed text-muted">
            Building trading comps by hand means opening each peer&apos;s 10-K
            and 10-Q, rebuilding last-twelve-month numbers, and pulling debt,
            cash and share counts from every filing. PeerSet does that first
            pass from SEC filings and shows the calculation behind every cell.
          </p>
          <Link href="/" className="btn btn-primary">
            Try a ticker
          </Link>
        </div>
        <TracedExample />
      </section>

      {WHY_I_BUILT.length > 0 && (
        <section aria-labelledby="why-heading" className={SECTION}>
          <h2 id="why-heading" className={H2}>
            Why I built this
          </h2>
          <div className="flex max-w-2xl flex-col gap-4 text-[14px] leading-relaxed">
            {WHY_I_BUILT.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="matters-heading" className={SECTION}>
        <div className="flex flex-col gap-2">
          <h2 id="matters-heading" className={H2}>
            Why the trail matters
          </h2>
          <p className="text-[13px] leading-relaxed text-muted">
            A number with no trail can be wrong without anyone noticing. Two
            cases from filings PeerSet reads, in USD millions.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-x-12 gap-y-10 xl:grid-cols-2">
          <CarrierCase />
          <WatscoCase />
        </div>
      </section>

      <section aria-labelledby="uses-heading" className={SECTION}>
        <h2 id="uses-heading" className={H2}>
          Who it&apos;s for
        </h2>
        <UseCaseCards />
      </section>

      <section aria-labelledby="value-heading" className={SECTION}>
        <h2 id="value-heading" className={H2}>
          How PeerSet handles numbers
        </h2>
        <dl className="grid grid-cols-1 gap-x-12 border-t border-rule sm:grid-cols-2">
          {VALUE.map(([title, body]) => (
            <div
              key={title}
              className="flex flex-col gap-1 border-b border-rule py-3"
            >
              <dt className="text-[14px] font-medium">{title}</dt>
              <dd className="text-[13px] leading-relaxed text-muted">{body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="limits-heading" className={SECTION}>
        <h2 id="limits-heading" className={H2}>
          What it doesn&apos;t do
        </h2>
        <ul className="flex max-w-2xl flex-col border-t border-rule">
          {LIMITS.map((l) => (
            <li
              key={l}
              className="border-b border-rule py-2.5 text-[14px] leading-relaxed"
            >
              {l}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
