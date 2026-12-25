import Link from "next/link";
import { LAG_FLAG_DAYS, NM_MULTIPLE_CAP } from "@/domain/policy";
import { METHODOLOGY_PATH } from "@/lib/methodologyLinks";

// A small key for the words the comps table uses in place of a number
// (methodology §1, §10, §12). Closed by default; a native <details>, so it needs no
// script and works with the keyboard.
const TERMS: [string, string][] = [
  [
    "Unsupported",
    "PeerSet's rules can't build this number from the filings, so it is left out rather than guessed. Hover over the cell to see the reason.",
  ],
  [
    "NM",
    `Not meaningful. The multiple can be computed but would mislead: revenue, EBITDA or earnings per share is zero or negative, enterprise value is zero or negative, or the multiple is above ${NM_MULTIPLE_CAP}x.`,
  ],
  [
    "—",
    "Missing. A number this cell needs was not reported in the filing. It is never treated as zero.",
  ],
  [
    "lag",
    `This company's latest twelve months end more than ${LAG_FLAG_DAYS} days away from the typical peer's, so its numbers cover a different stretch of time. Compare with care.`,
  ],
];

export function TableKey() {
  return (
    <details className="text-[12px]">
      <summary className="disclosure rounded-sm text-muted hover:text-foreground">
        What do Unsupported, NM, — and lag mean?
      </summary>
      <dl className="mt-3 grid max-w-4xl grid-cols-1 gap-x-8 gap-y-2 border-t border-rule pt-3 text-[13px] sm:grid-cols-[7rem_minmax(0,1fr)]">
        {TERMS.map(([term, meaning]) => (
          <div key={term} className="contents">
            <dt className="font-medium">{term}</dt>
            <dd className="max-w-3xl text-muted">{meaning}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-muted">
        The exact rules are in the{" "}
        <Link href={METHODOLOGY_PATH} className="link">
          methodology
        </Link>
        .
      </p>
    </details>
  );
}
