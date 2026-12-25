// Shared plumbing for the balance-sheet items (methodology 0.3.0 §7–§9): reading a
// face line's value from the facts, and turning classified lines into a Metric with
// line-level provenance. Pure: tests feed it a face, facts and a date.

import { formatMillions } from "@/lib/format";
import { selectFact } from "./factSelection";
import type {
  BalanceSheetFace,
  FaceLine,
  FaceLineProvenance,
  Metric,
  MetricUnsupportedReason,
  MetricWarning,
  ReportedFinancialFact,
  ReportedTextFact,
} from "./types";

export type { BalanceSheetFace };

export interface BalanceSheetInput {
  date: string; // the balance-sheet date: the latest periodic filing's period end
  face: BalanceSheetFace;
  facts: readonly ReportedFinancialFact[];
  textFacts: readonly ReportedTextFact[]; // fallback §7.F rule 4 line references
}

export interface BalanceSheetItem {
  metric: Metric;
  lines: FaceLineProvenance[];
  method: "face" | "tags"; // "tags" = the 0.2.1 fallback (§7 rule 7)
}

export const ASSETS_TOTAL = "us-gaap:Assets";

// Rows up to and including the total-assets row are the assets side. Without that
// row, every line counts as both sides, so the label checks see everything.
export function sideOf(lines: readonly FaceLine[]) {
  const assets = lines.find((l) => l.concept === ASSETS_TOTAL)?.order;
  return {
    isAssetSide: (l: FaceLine) => assets === undefined || l.order <= assets,
    isLiabilitySide: (l: FaceLine) => assets === undefined || l.order > assets,
  };
}

const isBlank = (displayed: string) =>
  /^[$\s]*[—–-]?\s*$/.test(displayed.replace(/ /g, " "));

export type LineValue =
  | { kind: "fact"; fact: ReportedFinancialFact }
  | { kind: "blank" } // no fact and the face shows nothing: contributes nothing
  | { kind: "unsupported"; reason: MetricUnsupportedReason };

// §7 rule 1: the consolidated fact for the line's concept at the date, chosen by the
// latest-filed rule (§1) — in practice the latest filing's own instance.
export function lineValue(line: FaceLine, input: BalanceSheetInput): LineValue {
  // Only dollar amounts are ever summed (§9, 0.5.4: share counts are kept too).
  const sel = selectFact(input.facts, line.concept, { end: input.date }, "USD");
  if (sel.kind === "found") return { kind: "fact", fact: sel.fact };
  if (sel.kind === "conflict")
    return {
      kind: "unsupported",
      reason: {
        code: "SOURCE_CONFLICT",
        message: `'${line.label}' (${line.concept}): facts filed the same day disagree`,
      },
    };
  if (isBlank(line.displayed)) return { kind: "blank" };
  return {
    kind: "unsupported",
    reason: {
      code: "FACE_VALUE_WITHOUT_FACT",
      message: `'${line.label}' (${line.concept}) shows ${line.displayed} but has no consolidated fact at ${input.date}`,
    },
  };
}

// §9 (0.5.4): a share-count or per-share line: its consolidated facts at the date are
// in shares or USD per share, and none is in dollars.
export function isNonMonetaryLine(
  line: FaceLine,
  input: BalanceSheetInput,
): boolean {
  const at = { end: input.date };
  return (
    selectFact(input.facts, line.concept, at, "USD").kind === "none" &&
    (selectFact(input.facts, line.concept, at, "shares").kind !== "none" ||
      selectFact(input.facts, line.concept, at, "USD/shares").kind !== "none")
  );
}

export function provenance(
  line: FaceLine,
  included: boolean,
  reason: string,
  fact?: ReportedFinancialFact,
): FaceLineProvenance {
  return {
    order: line.order,
    label: line.label,
    concept: line.concept,
    value: fact?.value ?? null,
    included,
    reason,
    ...(fact ? { fact } : {}),
  };
}

// "11,427.0M": warnings quote amounts the way the filings show them. Rounding lives
// in lib/format (CLAUDE.md invariant 2).
export const millions = (v: number): string => `${formatMillions(v)}M`;

// §7 rule 7. `fallback` says what replaces the face: the 0.2.1 tag rules for debt,
// cash, preferred stock and NCI; nothing for digital assets (§13C).
export function faceUnavailableWarning(
  reason: string,
  fallback = "tag rules used",
): MetricWarning {
  return {
    code: "W_FACE_UNAVAILABLE",
    message: `balance-sheet face unavailable (${reason}); ${fallback}`,
    severity: "caution",
  };
}

// Sums the included lines that have a value. Callers decide Unsupported/Missing first.
export function sumOf(
  lines: readonly FaceLineProvenance[],
  date: string,
  formula: string,
  warnings: MetricWarning[],
): Metric {
  const used = lines.filter((l) => l.included && l.fact);
  return {
    status: "derived",
    value: used.reduce((sum, l) => sum + l.fact!.value, 0),
    unit: "USD",
    period: { kind: "instant", end: date },
    formula,
    inputs: used.map((l) => l.fact!),
    warnings,
  };
}

// Reads every candidate line: included lines get their value (or are blank), and the
// first unsupported value stops the item. Lines already marked excluded keep their
// value for display when one exists.
export function resolveLines(
  candidates: { line: FaceLine; include: boolean; reason: string }[],
  input: BalanceSheetInput,
): { lines: FaceLineProvenance[]; unsupported?: MetricUnsupportedReason } {
  const lines: FaceLineProvenance[] = [];
  let unsupported: MetricUnsupportedReason | undefined;
  for (const { line, include, reason } of candidates) {
    const v = lineValue(line, input);
    if (v.kind === "fact") {
      lines.push(provenance(line, include, reason, v.fact));
    } else if (v.kind === "blank") {
      lines.push(
        provenance(
          line,
          false,
          include ? "no value at the balance-sheet date (shown as —)" : reason,
        ),
      );
    } else {
      lines.push(provenance(line, false, v.reason.message));
      if (include) unsupported ??= v.reason;
    }
  }
  return { lines, unsupported };
}

// §1 rule 6 (0.5.4 review): the tag fallbacks (§7.F, §8.F, §9) read facts with `at`.
// A disagreement between same-day facts makes the item Unsupported; it is never read
// as "no tag", which would silently drop it from a sum.
export function withTagConflictGuard(
  input: BalanceSheetInput,
  warning: MetricWarning,
  compute: (
    at: (concept: string) => ReportedFinancialFact | undefined,
  ) => BalanceSheetItem,
): BalanceSheetItem {
  const conflicts: string[] = [];
  const at = (concept: string) => {
    const sel = selectFact(input.facts, concept, { end: input.date }, "USD");
    if (sel.kind === "conflict") conflicts.push(concept);
    return sel.kind === "found" ? sel.fact : undefined;
  };
  const item = compute(at);
  if (conflicts.length === 0) return item;
  return {
    metric: {
      status: "unsupported",
      reason: {
        code: "SOURCE_CONFLICT",
        message: `the filing and companyfacts report different values for ${[...new Set(conflicts)].join(", ")} at ${input.date}: the tag rules can't use them`,
      },
      warnings: [warning],
    },
    lines: item.lines,
    method: "tags",
  };
}
