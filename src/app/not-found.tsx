import Link from "next/link";
import { TickerSearch } from "@/ui/TickerSearch";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col items-start gap-4 px-4 py-14 sm:px-8">
      <h1 className="font-display text-[2.25rem] leading-tight font-bold tracking-[-0.025em]">
        Page not found
      </h1>
      <p className="text-[15px]">There&apos;s nothing at this address.</p>
      <p className="text-[15px]">
        <Link href="/" className="link">
          Go to the home page
        </Link>{" "}
        to search for a ticker, or type one here.
      </p>
      <TickerSearch label="Ticker" />
    </main>
  );
}
