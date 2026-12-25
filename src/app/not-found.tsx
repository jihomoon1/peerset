import Link from "next/link";
import { TickerSearch } from "@/ui/TickerSearch";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col items-start gap-4 px-4 pt-14 pb-20 sm:px-6">
      <h1 className="page-title">Page not found</h1>
      <p className="text-[14px] text-muted">
        There&apos;s nothing at this address.
      </p>
      <p className="text-[14px] text-muted">
        <Link href="/" className="link">
          Go to the home page
        </Link>{" "}
        to search for a ticker, or type one here.
      </p>
      <TickerSearch label="Ticker" />
    </main>
  );
}
