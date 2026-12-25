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
      className="sheet flex max-w-2xl flex-col gap-2 border-l-4 border-l-error px-5 py-4"
    >
      <h1 className="font-display text-[22px] font-semibold text-error">
        {HEADINGS[error.code] ?? "Couldn't load this company"}
      </h1>
      <p className="text-[15px] leading-snug">{error.message}</p>
      {error.code === "INTERNAL" && (
        <p className="text-xs text-muted">Request ID {error.requestId}</p>
      )}
    </section>
  );
}
