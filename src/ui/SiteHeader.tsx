import Link from "next/link";
import { METHODOLOGY_PATH } from "@/lib/methodologyLinks";
import { HEADER_ACTIONS_ID } from "./headerSlot";
import { TickerSearch } from "./TickerSearch";

const NAV: [string, string][] = [
  ["/about", "Why PeerSet"],
  [METHODOLOGY_PATH, "Methodology"],
];

// Blueprint §6 header: one thin bar in the page color with a hairline under it. The
// wordmark, the site's two reading pages (always visible, never behind a menu), the
// ticker search and, on a company page, the Export button (the workbench portals it
// into the actions slot, M5).
export function SiteHeader() {
  return (
    <header className="border-b border-rule bg-background">
      <div className="mx-auto flex min-h-12 w-full max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.01em]"
        >
          <Wordmark />
          PeerSet
        </Link>
        <nav
          aria-label="Site"
          className="flex items-center gap-x-4 text-[13px]"
        >
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="quiet-link">
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
          <div id={HEADER_ACTIONS_ID} />
          <TickerSearch compact label="Go to ticker" />
        </div>
      </div>
    </header>
  );
}

// Three table rules; the first carries the target mark, as in the comps table.
function Wordmark() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 14 14"
      className="shrink-0"
      fill="currentColor"
    >
      <rect x="0" y="1" width="2" height="4" />
      <rect x="4" y="2" width="10" height="2" />
      <rect x="4" y="7" width="10" height="1" />
      <rect x="4" y="11" width="10" height="1" />
    </svg>
  );
}
