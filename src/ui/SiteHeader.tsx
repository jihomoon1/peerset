import Link from "next/link";
import { METHODOLOGY_PATH } from "@/lib/methodologyLinks";
import { HEADER_ACTIONS_ID } from "./headerSlot";
import { TickerSearch } from "./TickerSearch";

const NAV: [string, string][] = [
  ["/about", "Why PeerSet"],
  [METHODOLOGY_PATH, "Methodology"],
];

// Blueprint §6 header: an ink-navy band with the wordmark, the site's two reading
// pages (always visible, never behind a menu), the ticker search and, on a company
// page, the Export button (the workbench portals it into the actions slot, M5).
export function SiteHeader() {
  return (
    <header className="band border-b border-rule">
      <div className="mx-auto flex min-h-14 w-full max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 font-display text-[19px] font-bold tracking-[-0.01em]"
        >
          <Wordmark />
          PeerSet
        </Link>
        <nav
          aria-label="Site"
          className="flex items-center gap-x-5 text-[13px]"
        >
          {NAV.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="font-medium text-muted hover:text-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2">
          <div id={HEADER_ACTIONS_ID} />
          <TickerSearch compact label="Go to ticker" />
        </div>
      </div>
    </header>
  );
}

// A small comps table: one marked row above three plain ones.
function Wordmark() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 18 18"
      className="shrink-0"
    >
      <rect x="0" y="1" width="18" height="4" rx="1" fill="#f5d94a" />
      <rect x="0" y="7" width="18" height="2" rx="1" fill="currentColor" />
      <rect x="0" y="11" width="13" height="2" rx="1" fill="currentColor" />
      <rect x="0" y="15" width="15" height="2" rx="1" fill="currentColor" />
    </svg>
  );
}
