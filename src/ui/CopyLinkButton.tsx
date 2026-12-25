"use client";

import { useEffect, useState } from "react";

// "Copy link": the address already carries the peer set and the prices (urlState.ts),
// so copying it shares this exact analysis. Nothing is stored on a server.
export function CopyLinkButton() {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 4000);
    return () => clearTimeout(t);
  }, [note]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNote("Link copied");
    } catch {
      setNote("Couldn't copy: use the address bar");
    }
  };

  return (
    <span className="flex items-center gap-2 text-[13px]">
      <button type="button" onClick={copy} className="btn">
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M6.5 9.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2L8 3.8" />
          <path d="M9.5 6.5a3 3 0 0 0-4.2 0L2.7 9.1a3 3 0 0 0 4.2 4.2L8 12.2" />
        </svg>
        Copy link to this analysis
      </button>
      <span role="status" className="text-muted">
        {note}
      </span>
    </span>
  );
}
