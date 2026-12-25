// Cash and short-term investments (methodology 0.3.0 §8): the sum of the
// balance-sheet face lines classified as cash, cash equivalents or short-term
// investments. Falls back to the 0.2.1 tag rules (§8.F) when the face is unavailable.

import {
  faceUnavailableWarning,
  withTagConflictGuard,
  millions,
  resolveLines,
  sideOf,
  sumOf,
  type BalanceSheetInput,
  type BalanceSheetItem,
} from "./balanceSheet";
import {
  CASH_LIKE_LABEL,
  CONCEPTS,
  CURRENT_ASSETS_TOTAL,
  FACE,
  INVESTMENT_LIKE_LABEL,
  RESTRICTED_ONLY_LABEL,
} from "./policy";
import type {
  FaceLine,
  FaceLineProvenance,
  MetricUnsupportedReason,
  MetricWarning,
  ReportedFinancialFact,
} from "./types";

const FORMULA =
  "Cash = sum of the balance-sheet cash and short-term investment lines (methodology §8)";
const FALLBACK_FORMULA =
  "Cash = cash and cash equivalents + short-term investments from tags (methodology §8.F, 0.2.1)";

const restrictedWarning = (what: string): MetricWarning => ({
  code: "W_RESTRICTED_CASH_INCLUDED",
  severity: "caution",
  message: `may include restricted cash (${what})`,
});

export function computeCash(input: BalanceSheetInput): BalanceSheetItem {
  if (input.face.kind === "unavailable") {
    const warning = faceUnavailableWarning(input.face.reason);
    return withTagConflictGuard(input, warning, (at) =>
      cashFromTags(input, warning, at),
    );
  }

  const { isAssetSide } = sideOf(input.face.lines);
  const candidates: { line: FaceLine; include: boolean; reason: string }[] = [];
  const warnings: MetricWarning[] = [];
  const counted = new Set<string>();
  const investmentRows = new Set<number>();
  let unsupported: MetricUnsupportedReason | undefined;

  const { lines: faceLines } = input.face;
  const currentEnd = faceLines.find(
    (l) => l.concept === CURRENT_ASSETS_TOTAL,
  )?.order;
  // §8 (0.5.2): where a concept that doesn't say current or noncurrent sits. One
  // consolidated fact can't be split, so rows on both sides leave it undecided.
  const placeOf = (concept: string) => {
    if (currentEnd === undefined) return "unknown";
    const above = new Set(
      faceLines
        .filter((l) => l.concept === concept)
        .map((l) => l.order < currentEnd),
    );
    if (above.size !== 1) return "unknown";
    return above.has(true) ? "current" : "noncurrent";
  };

  for (const line of faceLines) {
    const { concept, label } = line;
    const cashLike = isAssetSide(line) && CASH_LIKE_LABEL.test(label);
    const place = FACE.cashWhenCurrent.has(concept) ? placeOf(concept) : null;
    if (place === "noncurrent") {
      candidates.push({
        line,
        include: false,
        reason: "long-term investment: not cash",
      });
    } else if (
      FACE.cash.has(concept) ||
      FACE.cashIncludingRestricted.has(concept) ||
      place === "current"
    ) {
      if (counted.has(concept)) {
        candidates.push({
          line,
          include: false,
          reason: "same concept already counted above",
        });
        continue;
      }
      counted.add(concept);
      const restricted = FACE.cashIncludingRestricted.has(concept);
      if (restricted) warnings.push(restrictedWarning(`'${label}'`));
      candidates.push({
        line,
        include: true,
        reason: restricted
          ? "cash line that may include restricted cash"
          : "cash or short-term investment line",
      });
    } else if (FACE.restrictedCash.has(concept)) {
      candidates.push({
        line,
        include: false,
        reason: "restricted cash presented separately: excluded",
      });
    } else if (FACE.notCash.has(concept) && cashLike) {
      candidates.push({
        line,
        include: false,
        reason: "long-term investment: not cash",
      });
    } else if (cashLike) {
      if (RESTRICTED_ONLY_LABEL.test(label)) {
        candidates.push({
          line,
          include: false,
          reason: "restricted cash presented separately: excluded",
        });
        continue;
      }
      unsupported ??= {
        code: "UNRECOGNIZED_CASH_LINE",
        message: `unrecognized cash line: '${label}' (${concept})`,
      };
      candidates.push({
        line,
        include: false,
        reason: "looks like cash but its concept is not classified",
      });
    } else if (
      currentEnd !== undefined &&
      line.order < currentEnd &&
      !line.total &&
      INVESTMENT_LIKE_LABEL.test(label)
    ) {
      // §8 (0.5.4): never silently: a current investment the rules don't count.
      investmentRows.add(line.order);
      candidates.push({
        line,
        include: false,
        reason:
          "current investment line with an unclassified concept: not counted",
      });
    }
  }

  const { lines, unsupported: valueProblem } = resolveLines(candidates, input);
  unsupported ??= valueProblem;
  // §8 (0.5.4): a cash total next to its parts would count cash twice.
  const totalRows = new Set(
    candidates.filter((c) => c.line.total).map((c) => c.line.order),
  );
  const summed = lines.filter((l) => l.included && l.value);
  const totals = summed.filter((l) => FACE.cashTotals.has(l.concept));
  const overlap =
    summed.length > 1 &&
    summed.some((l) => l.order !== null && totalRows.has(l.order))
      ? summed.find((l) => l.order !== null && totalRows.has(l.order))
      : totals.length > 1 ||
          (totals.length === 1 &&
            summed.some((l) => FACE.cashParts.has(l.concept)))
        ? totals[0]
        : summed.some((l) => FACE.shortTermInvestmentParts.has(l.concept))
          ? summed.find((l) => l.concept === "us-gaap:ShortTermInvestments")
          : undefined;
  if (overlap)
    unsupported ??= {
      code: "CASH_SUBTOTAL_ON_FACE",
      message: `'${overlap.label}' (${overlap.concept}) is a total of other cash lines on the balance sheet: adding them would count cash twice`,
    };
  for (const l of lines)
    if (l.order !== null && investmentRows.has(l.order) && l.value)
      warnings.push({
        code: "W_INVESTMENT_LINE_NOT_COUNTED",
        message: `not counted in cash: '${l.label}' ${millions(l.value)} (${l.concept}) sits in current assets but its concept is not a cash or short-term investment concept`,
        severity: "caution",
      });
  if (unsupported)
    return {
      metric: { status: "unsupported", reason: unsupported, warnings },
      lines,
      method: "face",
    };
  if (counted.size === 0)
    return {
      metric: {
        status: "missing",
        reason: "no cash line on the balance sheet",
        warnings,
      },
      lines,
      method: "face",
    };
  // Jiho, M2a: cash is never a default 0.
  if (!lines.some((l) => l.included && l.fact))
    return {
      metric: {
        status: "missing",
        reason: "the balance sheet's cash lines show no amount",
        warnings,
      },
      lines,
      method: "face",
    };
  return {
    metric: sumOf(lines, input.date, FORMULA, warnings),
    lines,
    method: "face",
  };
}

// ── §8.F fallback: methodology 0.2.1 tag rules ──────────────────────────────

function cashFromTags(
  input: BalanceSheetInput,
  faceWarning: MetricWarning,
  at: (concept: string) => ReportedFinancialFact | undefined,
): BalanceSheetItem {
  const used: ReportedFinancialFact[] = [];
  const warnings = [faceWarning];

  const cash = at(CONCEPTS.cash[0]);
  if (cash) {
    used.push(cash);
    // "when present and not already included": the tags overlap (AFS debt
    // securities sit inside ShortTermInvestments), so only the first one found.
    const sti = CONCEPTS.shortTermInvestments
      .map(at)
      .find((f) => f !== undefined);
    if (sti) used.push(sti);
  } else {
    for (const c of CONCEPTS.cashRestrictedFallback) {
      const f = at(c);
      if (f) {
        used.push(f);
        warnings.push(restrictedWarning(c));
        break;
      }
    }
  }

  const lines: FaceLineProvenance[] = used.map((f) => ({
    order: null,
    label: f.concept,
    concept: f.concept,
    value: f.value,
    included: true,
    reason: "tag rule (§8.F)",
    fact: f,
  }));
  if (used.length === 0)
    return {
      metric: {
        status: "missing",
        reason: `no cash tag at ${input.date} (methodology §8.F)`,
        warnings,
      },
      lines,
      method: "tags",
    };
  return {
    metric: sumOf(lines, input.date, FALLBACK_FORMULA, warnings),
    lines,
    method: "tags",
  };
}
