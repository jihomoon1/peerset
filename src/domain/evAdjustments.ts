// Balance-sheet items left out of EV (methodology §9): preferred stock and
// noncontrolling interest, read from the face lines like debt and cash (0.3.0). They
// feed the "material item not in EV" warning once prices exist (M2b). Temporary-equity
// carrying amounts count when their label names the item (0.4.3).

import {
  faceUnavailableWarning,
  withTagConflictGuard,
  isNonMonetaryLine,
  lineValue,
  resolveLines,
  sumOf,
  type BalanceSheetInput,
  type BalanceSheetItem,
} from "./balanceSheet";
import {
  CONCEPTS,
  DIVIDENDS_PAYABLE_LABEL,
  FACE,
  NCI_LIKE_LABEL,
  isTemporaryEquityNci,
  PREFERRED_LIKE_LABEL,
  TEMPORARY_EQUITY_BY_LABEL,
} from "./policy";
import type {
  FaceLine,
  FaceLineProvenance,
  MetricUnsupportedReason,
  MetricWarning,
  ReportedFinancialFact,
} from "./types";

interface Kind {
  concepts: ReadonlySet<string>;
  looksLike: RegExp;
  noun: string; // "preferred stock"
}

const PREFERRED: Kind = {
  concepts: FACE.preferred,
  looksLike: PREFERRED_LIKE_LABEL,
  noun: "preferred stock",
};
const NCI: Kind = {
  concepts: FACE.nci,
  looksLike: NCI_LIKE_LABEL,
  noun: "noncontrolling interest",
};

export const computePreferred = (input: BalanceSheetInput) =>
  compute(input, PREFERRED);
export const computeNci = (input: BalanceSheetInput) => compute(input, NCI);

function compute(input: BalanceSheetInput, kind: Kind): BalanceSheetItem {
  if (input.face.kind === "unavailable") {
    const warning = faceUnavailableWarning(input.face.reason);
    return withTagConflictGuard(input, warning, (at) =>
      fromTags(input, kind, warning, at),
    );
  }

  const candidates: { line: FaceLine; include: boolean; reason: string }[] = [];
  const counted = new Set<string>();
  let unsupported: MetricUnsupportedReason | undefined;
  for (const line of input.face.lines) {
    // §9 tie-break (0.4.3): a temporary-equity NCI line is never preferred stock.
    if (kind === PREFERRED && isTemporaryEquityNci(line.concept, line.label))
      continue;
    const classified =
      kind.concepts.has(line.concept) ||
      (TEMPORARY_EQUITY_BY_LABEL.has(line.concept) &&
        kind.looksLike.test(line.label));
    if (classified) {
      const again = counted.has(line.concept);
      counted.add(line.concept);
      candidates.push({
        line,
        include: !again,
        reason: again
          ? "same concept already counted above"
          : TEMPORARY_EQUITY_BY_LABEL.has(line.concept)
            ? `${kind.noun} line (temporary equity)`
            : `${kind.noun} line`,
      });
    } else if (
      !line.total &&
      !TEMPORARY_EQUITY_BY_LABEL.has(line.concept) &&
      kind.looksLike.test(line.label)
    ) {
      // Totals such as "Total equity including noncontrolling interests" mention
      // the item without being it.
      // §9 (0.5.0, 0.5.4): share counts and per-share amounts (facts in shares or
      // USD per share) and dividends payable are not the item; a look-alike line with
      // no amount leaves nothing out of EV.
      if (isNonMonetaryLine(line, input)) {
        candidates.push({
          line,
          include: false,
          reason: `share count or per-share line: not ${kind.noun}`,
        });
        continue;
      }
      if (DIVIDENDS_PAYABLE_LABEL.test(line.label)) {
        candidates.push({
          line,
          include: false,
          reason: `dividends payable (a liability): not ${kind.noun}`,
        });
        continue;
      }
      const v = lineValue(line, input);
      const empty =
        v.kind === "blank" || (v.kind === "fact" && v.fact.value === 0);
      if (!empty)
        unsupported ??= {
          code: "UNRECOGNIZED_EQUITY_LINE",
          message: `unrecognized ${kind.noun} line: '${line.label}' (${line.concept})`,
        };
      candidates.push({
        line,
        include: false,
        reason: empty
          ? `looks like ${kind.noun} but shows no amount`
          : `looks like ${kind.noun} but its concept is not classified`,
      });
    }
  }

  const { lines, unsupported: valueProblem } = resolveLines(candidates, input);
  unsupported ??= valueProblem;
  if (unsupported)
    return {
      metric: { status: "unsupported", reason: unsupported, warnings: [] },
      lines,
      method: "face",
    };
  if (counted.size === 0)
    return {
      metric: {
        status: "missing",
        reason: `no ${kind.noun} line on the balance sheet`,
        warnings: [],
      },
      lines,
      method: "face",
    };
  return {
    metric: sumOf(
      lines,
      input.date,
      `${kind.noun[0].toUpperCase()}${kind.noun.slice(1)} = balance-sheet line (methodology §9)`,
      [],
    ),
    lines,
    method: "face",
  };
}

function fromTags(
  input: BalanceSheetInput,
  kind: Kind,
  warning: MetricWarning,
  at: (concept: string) => ReportedFinancialFact | undefined,
): BalanceSheetItem {
  const used: ReportedFinancialFact[] = [];
  // §9 fallback: the tags named in the methodology (PreferredStockValue; MinorityInterest,
  // RedeemableNoncontrollingInterestEquityCarryingAmount).
  for (const concept of CONCEPTS.notInEv.filter((c) => kind.concepts.has(c))) {
    const f = at(concept);
    if (f) used.push(f);
  }
  const lines: FaceLineProvenance[] = used.map((f) => ({
    order: null,
    label: f.concept,
    concept: f.concept,
    value: f.value,
    included: true,
    reason: "tag rule (§9)",
    fact: f,
  }));
  if (used.length === 0)
    return {
      metric: {
        status: "missing",
        reason: `no ${kind.noun} tag at ${input.date}`,
        warnings: [warning],
      },
      lines,
      method: "tags",
    };
  return {
    metric: sumOf(
      lines,
      input.date,
      `${kind.noun} from tags (methodology §9)`,
      [warning],
    ),
    lines,
    method: "tags",
  };
}
