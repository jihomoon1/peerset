import type { ErrorResponseBody } from "@/lib/errors";

const HEADINGS: Partial<Record<ErrorResponseBody["code"], string>> = {
  INVALID_INPUT: "Check the ticker",
  TICKER_NOT_FOUND: "Unknown ticker",
  UNSUPPORTED_ISSUER: "Company not supported",
  SEC_RATE_LIMITED: "SEC is limiting requests",
  SEC_UNAVAILABLE: "SEC didn't respond",
};

// Blueprint §6 UX states for a company that can't be shown. Only the user-safe
// message from blueprint §15 reaches the page.
export function ErrorState({ error }: { error: ErrorResponseBody }) {
  return (
    <section
      role="alert"
      className="callout-error flex max-w-2xl flex-col gap-2 py-1"
    >
      <h1 className="page-title">
        {HEADINGS[error.code] ?? "Couldn't load this company"}
      </h1>
      <p className="text-[14px] leading-relaxed">{error.message}</p>
      {error.code === "INTERNAL" && (
        <p className="text-[12px] text-muted">
          Request ID <span className="font-mono">{error.requestId}</span>
        </p>
      )}
    </section>
  );
}
