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
      className="fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-[460px] max-w-full overflow-y-auto border-l border-rule bg-background p-0 text-[13px] text-foreground shadow-[var(--float-shadow)] backdrop:bg-[var(--scrim)]"
    >
      <div className="sticky top-0 z-[1] flex items-start justify-between gap-3 border-b border-rule bg-background px-5 py-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 id="drawer-title" className="section-bar">
            {title}
          </h2>
          <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span className="mark pl-2.5 text-[24px] leading-8 font-semibold tracking-[-0.025em]">
              {headline}
            </span>
            <span className="text-muted">{subtitle}</span>
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn btn-sm shrink-0">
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
      <h3 className="mb-2 text-[12px] font-medium text-muted">{title}</h3>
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
                  ? "border-l-2 border-warn py-0.5 pl-2.5"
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
