import Link from "next/link";
import { METHODOLOGY_VERSION } from "@/domain/policy";
import { defaultQuoteDeps } from "@/lib/quotes";
import { METHODOLOGY_PATH } from "@/lib/methodologyLinks";
import { PRICE_KEY_GUIDE_PATH } from "@/lib/priceKeyGuide";
import { APP_VERSION, DISCLAIMER, REPO_URL } from "@/lib/site";

// Blueprint §6 footer: disclaimer, data attributions, GitHub link, versions.
export function SiteFooter() {
  const alphaVantage = defaultQuoteDeps().provider !== null;
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-x-12 gap-y-4 px-4 py-8 text-xs leading-relaxed text-muted sm:px-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex max-w-3xl flex-col gap-1.5">
          <p>{DISCLAIMER}</p>
          <p>
            Financial data: SEC EDGAR filings.{" "}
            {alphaVantage
              ? "Price data provided by Alpha Vantage."
              : // v1.1: the browser may fill prices with the visitor's own key, which
                // the server never sees, so the footer names both sources.
                "Prices: entered by you, or fetched in your browser with your own Alpha Vantage key."}
          </p>
        </div>
        <div className="flex flex-col gap-1.5 md:items-end">
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <a
              href={REPO_URL}
              className="underline decoration-rule-strong underline-offset-2 hover:text-foreground hover:decoration-current"
            >
              GitHub
            </a>
            <Link
              href={METHODOLOGY_PATH}
              className="underline decoration-rule-strong underline-offset-2 hover:text-foreground hover:decoration-current"
            >
              Methodology
            </Link>
            <Link
              href={PRICE_KEY_GUIDE_PATH}
              className="underline decoration-rule-strong underline-offset-2 hover:text-foreground hover:decoration-current"
            >
              Get a price key
            </Link>
          </p>
          <p className="tabular-nums">
            App {APP_VERSION}, methodology {METHODOLOGY_VERSION}
          </p>
        </div>
      </div>
    </footer>
  );
}
