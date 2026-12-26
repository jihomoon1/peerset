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
    <span className="flex items-center gap-2 self-end">
      <button
        type="button"
        onClick={copy}
        className="rounded-sm border border-rule px-3 py-1 font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
      >
        Copy link to this analysis
      </button>
      <span role="status" className="text-muted">
        {note}
      </span>
    </span>
  );
}
