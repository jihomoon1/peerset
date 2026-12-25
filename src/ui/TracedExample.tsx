import { formatDate, formatMillions } from "@/lib/format";
import { HOME_EXAMPLE as ex } from "@/lib/homeExample";

const shortPeriod = (start: string, end: string) =>
  `${formatDate(start)} – ${formatDate(end)}`;

// One number with its trail: Lennox's LTM operating income, built from its filings.
// Shown on the home page and on Why PeerSet; the values are tied to the LII golden.
// The result line carries the same left mark as the target row of the comps table.
export function TracedExample() {
  const rows = [
    ["Fiscal year", ex.fy],
    ["+ Current YTD", ex.ytdCurrent],
    ["− Prior-year YTD", ex.ytdPrior],
  ] as const;
  return (
    <figure className="flex flex-col gap-3 text-[13px]">
      <figcaption className="flex flex-col gap-0.5">
        <span className="block-title">Worked example</span>
        <span className="text-muted">
          {ex.company}, {ex.metric.toLowerCase()}, last twelve months through{" "}
          {formatDate(ex.ltmEnd)}, USD millions
        </span>
      </figcaption>
      <table className="w-full border-collapse">
        <caption className="sr-only">
          How {ex.company}&apos;s last-twelve-month {ex.metric} is built from
          its filings
        </caption>
        <tbody className="border-t border-rule">
          {rows.map(([label, c]) => (
            <tr key={label} className="h-8 border-b border-rule">
              <th
                scope="row"
                className="pr-3 pl-3 text-left font-normal whitespace-nowrap"
              >
                {label}
              </th>
              <td className="hidden pr-3 text-muted sm:table-cell">
                {shortPeriod(c.start, c.end)}
              </td>
              <td className="pr-3 text-right">{formatMillions(c.value)}</td>
            </tr>
          ))}
          <tr className="h-9 border-b border-rule-strong font-semibold">
            <th scope="row" className="mark pr-3 pl-3 text-left">
              = LTM
            </th>
            <td className="hidden sm:table-cell" />
            <td className="pr-3 text-right">{formatMillions(ex.ltm)}</td>
          </tr>
        </tbody>
      </table>
      <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
        <span className="font-mono">{ex.concept}</span>
        <span>
          {ex.form}{" "}
          <a
            href={ex.filingUrl}
            target="_blank"
            rel="noreferrer"
            className="link font-mono"
          >
            {ex.accession}
          </a>
        </span>
      </p>
    </figure>
  );
}
