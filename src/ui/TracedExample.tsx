import { formatDate, formatMillions } from "@/lib/format";
import { HOME_EXAMPLE as ex } from "@/lib/homeExample";

const shortPeriod = (start: string, end: string) =>
  `${formatDate(start)} – ${formatDate(end)}`;

// One number with its trail: Lennox's LTM operating income, built from its filings.
// Shown on the home page and on Why PeerSet; the values are tied to the LII golden.
// The result row wears the same highlighter as the target row of the comps table.
export function TracedExample() {
  const rows = [
    ["Fiscal year", ex.fy],
    ["+ Current YTD", ex.ytdCurrent],
    ["− Prior-year YTD", ex.ytdPrior],
  ] as const;
  return (
    <figure className="sheet overflow-hidden text-[13px] tabular-nums">
      <figcaption className="band flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3">
        <span className="font-display text-[15px] font-semibold">
          One number, traced
        </span>
        <span className="text-xs text-muted">Worked example</span>
      </figcaption>
      <div className="flex flex-col gap-3 px-5 pt-4 pb-5">
        <p className="leading-snug">
          <span className="font-semibold">{ex.company}</span>{" "}
          <span className="text-muted">
            {ex.metric}, USD millions, LTM through {formatDate(ex.ltmEnd)}
          </span>
        </p>
        <table className="w-full border-collapse">
          <caption className="sr-only">
            How {ex.company}&apos;s last-twelve-month {ex.metric} is built from
            its filings
          </caption>
          <tbody>
            {rows.map(([label, c]) => (
              <tr key={label} className="h-9 border-b border-rule">
                <th
                  scope="row"
                  className="pr-3 text-left font-normal whitespace-nowrap"
                >
                  {label}
                </th>
                <td className="hidden pr-3 text-muted sm:table-cell">
                  {shortPeriod(c.start, c.end)}
                </td>
                <td className="text-right">{formatMillions(c.value)}</td>
              </tr>
            ))}
            <tr className="marker h-11 text-base font-bold">
              <th scope="row" className="rounded-l-sm px-2 text-left">
                = LTM
              </th>
              <td className="hidden sm:table-cell" />
              <td className="rounded-r-sm px-2 text-right font-display text-lg">
                {formatMillions(ex.ltm)}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="flex flex-wrap gap-x-2 text-xs text-muted">
          <span className="font-mono">{ex.concept}</span>
          <span>
            {ex.form}{" "}
            <a
              href={ex.filingUrl}
              target="_blank"
              rel="noreferrer"
              className="link"
            >
              {ex.accession}
            </a>
          </span>
        </p>
      </div>
    </figure>
  );
}
