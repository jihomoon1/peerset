"use client";

import { useEffect, useRef } from "react";
import type { MetricWarning } from "@/domain/types";

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

// The provenance drawer's shell (blueprint §6): a modal dialog on the right. Focus
// stays inside, Esc closes; the caller returns focus to the opening button after unmount.
export function Drawer({
  title,
  headline,
  subtitle,
  methodologyVersion,
  onClose,
  children,
}: {
  title: string;
  headline: string;
  subtitle: string;
  methodologyVersion: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  const trapFocus = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== "Tab") return;
    const items = [
      ...(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []),
    ];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="drawer-title"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={trapFocus}
      className="fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-[460px] max-w-full overflow-y-auto border-l border-rule bg-background p-0 text-[13px] text-foreground shadow-[-16px_0_40px_-12px_rgb(15_23_41/0.35)] backdrop:bg-[rgb(10_15_25/0.45)]"
    >
      <div className="sticky top-0 z-[1] flex items-start justify-between gap-3 border-b border-rule bg-background px-5 py-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id="drawer-title"
            className="font-display text-[17px] leading-snug font-semibold"
          >
            {title}
          </h2>
          <p className="tabular-nums">
            <span className="marker rounded-sm px-1 font-display text-[22px] font-bold">
              {headline}
            </span>{" "}
            <span className="text-muted">{subtitle}</span>
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn shrink-0">
          Close
        </button>
      </div>
      <div className="flex flex-col gap-5 px-5 py-4">
        {children}
        <p className="text-xs text-muted">Methodology {methodologyVersion}</p>
      </div>
    </dialog>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-1.5 text-[13px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function WarningList({ warnings }: { warnings: MetricWarning[] }) {
  return (
    <Section title="Warnings">
      {warnings.length === 0 ? (
        <p className="text-muted">None</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {warnings.map((w) => (
            <li
              key={w.code + w.message}
              className={
                w.severity === "caution"
                  ? "rounded-sm border-l-2 border-warn bg-warn-bg px-2 py-1"
                  : ""
              }
            >
              <span
                className={
                  w.severity === "caution" ? "font-medium text-warn" : ""
                }
              >
                {w.severity === "caution" ? "Caution" : "Note"}:
              </span>{" "}
              {w.message}{" "}
              <span className="font-mono text-xs text-muted">{w.code}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
