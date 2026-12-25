// 404 for /c/[ticker]: an unknown ticker or an unsupported company. not-found files
// get no props, so the reason is fetched on the client (Next 16 docs, not-found.js).

import Link from "next/link";
import { CompanyNotFoundReason } from "@/ui/CompanyNotFoundReason";

export default function CompanyNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-4 pt-14 pb-20 sm:px-6">
      <main className="flex flex-1 flex-col items-start gap-4">
        <CompanyNotFoundReason />
        <p className="text-[14px]">
          <Link href="/" className="link">
            Search for another ticker
          </Link>
        </p>
      </main>
    </div>
  );
}
