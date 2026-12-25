// Bank equity (methodology §13D, 0.5.0), read from the balance-sheet face like debt
// and cash. Common equity = StockholdersEquity − preferred stock inside equity;
// tangible common equity (TCE) = common equity − goodwill and intangible lines.
// Servicing assets stay in TCE. ROTCE = LTM net income to common ÷ ending TCE.

import {
  lineValue,
  millions,
  provenance,
  sideOf,
  type BalanceSheetInput,
  type BalanceSheetItem,
} from "./balanceSheet";
import { isUsable, mergeWarnings, unusableInputs } from "./metrics/common";
import { selectFact } from "./factSelection";
import {
  CONCEPTS,
  FACE,
  INTANGIBLE_EVIDENCE_TOLERANCE,
  INTANGIBLE_LIKE_LABEL,
  LIABILITIES_TOTAL,
  OUTSIDE_EQUITY_LABEL,
  PERIODIC_FORMS,
  SERVICING_LABEL,
  TEMPORARY_EQUITY_BY_LABEL,
} from "./policy";
import type {
  FaceLineProvenance,
  Metric,
  MetricWarning,
  Provenance,
} from "./types";

const unsupported = (
  code:
    | "NO_PARENT_EQUITY_LINE"
    | "PREFERRED_NOT_ON_FACE"
    | "PREFERRED_POSITION_UNKNOWN"
    | "INTANGIBLES_NOT_ON_FACE"
    | "UNRECOGNIZED_INTANGIBLE_LINE"
    | "INTANGIBLE_SUBTOTAL_ON_FACE"
    | "SOURCE_CONFLICT"
    | "INPUT_UNSUPPORTED",
  message: string,
  warnings: MetricWarning[] = [],
): Metric => ({ status: "unsupported", reason: { code, message }, warnings });

export function computeCommonEquity(
  input: BalanceSheetInput,
  preferred: BalanceSheetItem,
  earnings?: { netIncome: Metric; toCommon: Metric }, // LTM
): BalanceSheetItem {
  if (input.face.kind === "unavailable")
    return {
      metric: {
        status: "missing",
        reason: "balance-sheet face unavailable",
        warnings: [],
      },
      lines: [],
      method: "face",
    };
  const equityLine = input.face.lines.find((l) =>
    FACE.parentEquity.has(l.concept),
  );
  if (!equityLine)
    return {
      metric: unsupported(
        "NO_PARENT_EQUITY_LINE",
        "no stockholders' equity line (us-gaap:StockholdersEquity) on the balance sheet",
      ),
      lines: [],
      method: "face",
    };
  const v = lineValue(equityLine, input);
  if (v.kind !== "fact")
    return {
      metric:
        v.kind === "unsupported"
          ? { status: "unsupported", reason: v.reason, warnings: [] }
          : unsupported(
              "NO_PARENT_EQUITY_LINE",
              `'${equityLine.label}' has no value at ${input.date}`,
            ),
      lines: [provenance(equityLine, false, "no value")],
      method: "face",
    };
  const equity = v.fact;
  const lines: FaceLineProvenance[] = [
    provenance(equityLine, true, "stockholders' equity (parent)", equity),
  ];

  const p = preferred.metric;
  if (p.status === "unsupported" || p.status === "nm")
    return {
      metric: unsupported(
        "INPUT_UNSUPPORTED",
        `common equity needs preferred stock, which is unsupported: ${p.status === "unsupported" ? p.reason.message : "NM"}`,
      ),
      lines,
      method: "face",
    };
  const warnings: MetricWarning[] = [];
  if (p.status === "missing")
    warnings.push({
      code: "W_NO_PREFERRED_LINE",
      message:
        "no preferred stock line on the balance sheet: nothing subtracted",
      severity: "info",
    });

  // §13D (0.5.4): only preferred stock inside stockholders' equity is subtracted:
  // below the total-liabilities row and above the StockholdersEquity row, not a
  // temporary-equity concept, and not labeled redeemable, temporary or mezzanine.
  const liabilitiesRow = input.face.lines.find(
    (l) => l.concept === LIABILITIES_TOTAL,
  )?.order;
  const classified = preferred.lines.filter((l) => l.included && l.fact);
  const inEquity: FaceLineProvenance[] = [];
  for (const l of classified) {
    const outside = TEMPORARY_EQUITY_BY_LABEL.has(l.concept)
      ? "temporary equity"
      : OUTSIDE_EQUITY_LABEL.test(l.label)
        ? "its label says it is outside permanent equity"
        : l.order !== null && l.order > equityLine.order
          ? "below the stockholders' equity total"
          : liabilitiesRow !== undefined &&
              l.order !== null &&
              l.order < liabilitiesRow
            ? "above total liabilities"
            : null;
    if (outside) {
      lines.push({
        ...l,
        included: false,
        reason: `preferred stock outside stockholders' equity (${outside}): not subtracted`,
      });
      continue;
    }
    if (liabilitiesRow === undefined && l.fact!.value !== 0)
      return {
        metric: unsupported(
          "PREFERRED_POSITION_UNKNOWN",
          `no total-liabilities row on the balance sheet, so PeerSet can't tell whether '${l.label}' (${millions(l.fact!.value)}) is inside stockholders' equity`,
          warnings,
        ),
        lines,
        method: "face",
      };
    inEquity.push(l);
    lines.push({ ...l, reason: "preferred stock inside equity: subtracted" });
  }
  const preferredTotal = inEquity.reduce((s, l) => s + l.fact!.value, 0);

  // §13D (0.5.4): the filing's own evidence that preferred stock exists at the date.
  // Preferred stock shown anywhere on the face (even outside equity) explains it.
  const visible = classified.reduce((s, l) => s + l.fact!.value, 0);
  const evidence = preferredEvidence(input);
  if (evidence.conflict)
    return {
      metric: unsupported("SOURCE_CONFLICT", evidence.conflict, warnings),
      lines,
      method: "face",
    };
  if (visible === 0 && evidence.text)
    return {
      metric: unsupported(
        "PREFERRED_NOT_ON_FACE",
        `the filing reports preferred stock (${evidence.text}), but the balance sheet shows no preferred stock amount to subtract`,
        warnings,
      ),
      lines,
      method: "face",
    };
  if (visible > 0 && evidence.dividends > visible)
    return {
      metric: unsupported(
        "PREFERRED_NOT_ON_FACE",
        `the preferred stock on the balance sheet (${millions(visible)}) is less than the preferred dividends for the period ending ${input.date} (${millions(evidence.dividends)}): the rest of the stock is carried elsewhere, such as in paid-in capital`,
        warnings,
      ),
      lines,
      method: "face",
    };
  if (
    visible === 0 &&
    earnings &&
    isUsable(earnings.netIncome) &&
    isUsable(earnings.toCommon) &&
    earnings.netIncome.value > earnings.toCommon.value
  )
    warnings.push({
      code: "W_INCOME_TO_COMMON_GAP",
      message: `LTM net income to common (${millions(earnings.toCommon.value)}) is below net income (${millions(earnings.netIncome.value)}), but the filing reports no preferred stock or preferred dividends at ${input.date}: the gap is taken as participating securities; if preferred stock is carried in paid-in capital, common equity is overstated`,
      severity: "caution",
    });
  else if (
    visible === 0 &&
    !evidence.text &&
    !(earnings && isUsable(earnings.netIncome) && isUsable(earnings.toCommon))
  )
    // §13D (0.5.4 review): with no preferred on the face, no tagged preferred evidence
    // and no income test, preferred stock carried in paid-in capital can't be ruled out.
    return {
      metric: unsupported(
        "PREFERRED_NOT_ON_FACE",
        `the balance sheet shows no preferred stock and the filing tags no preferred dividends or shares at ${input.date}, but LTM net income and net income to common aren't both available to confirm there is none`,
        warnings,
      ),
      lines,
      method: "face",
    };
  const inputs: Provenance[] = [equity, ...inEquity.map((l) => l.fact!)];
  return {
    metric: {
      status: "derived",
      value: equity.value - preferredTotal,
      unit: "USD",
      period: { kind: "instant", end: input.date },
      formula:
        "Common equity = stockholders' equity − preferred stock (methodology §13D)",
      inputs,
      warnings,
    },
    lines,
    method: "face",
  };
}

export function computeTangibleCommonEquity(
  input: BalanceSheetInput,
  commonEquity: BalanceSheetItem,
): BalanceSheetItem {
  const ce = commonEquity.metric;
  const bad = unusableInputs("Tangible common equity", [["common equity", ce]]);
  if (bad || !isUsable(ce) || input.face.kind === "unavailable")
    return {
      metric: bad ?? {
        status: "missing",
        reason: "balance-sheet face unavailable",
        warnings: [],
      },
      lines: [],
      method: "face",
    };

  const { isAssetSide } = sideOf(input.face.lines);
  const lines: FaceLineProvenance[] = [];
  const warnings: MetricWarning[] = [];
  const counted = new Set<string>();
  const deductedRows: { concept: string; total: boolean; value: number }[] = [];
  let deducted = 0;
  const inputs: Provenance[] = [{ metric: "commonEquity", value: ce.value }];
  for (const line of input.face.lines) {
    if (!isAssetSide(line)) continue;
    if (FACE.intangibles.has(line.concept)) {
      if (counted.has(line.concept)) {
        lines.push(
          provenance(line, false, "same concept already deducted above"),
        );
        continue;
      }
      counted.add(line.concept);
      const v = lineValue(line, input);
      if (v.kind === "unsupported")
        return {
          metric: { status: "unsupported", reason: v.reason, warnings },
          lines: [...lines, provenance(line, false, v.reason.message)],
          method: "face",
        };
      if (v.kind === "blank") {
        lines.push(
          provenance(line, false, "no value at the balance-sheet date"),
        );
        continue;
      }
      lines.push(
        provenance(line, true, "goodwill or intangible line: deducted", v.fact),
      );
      deducted += v.fact.value;
      deductedRows.push({ ...line, value: v.fact.value });
      inputs.push(v.fact);
      if (SERVICING_LABEL.test(line.label))
        warnings.push({
          code: "W_INTANGIBLES_INCLUDE_SERVICING",
          message: `'${line.label}' (${millions(v.fact.value)}) also holds servicing rights and is deducted whole: TCE may be understated`,
          severity: "caution",
        });
    } else if (!line.total && INTANGIBLE_LIKE_LABEL.test(line.label)) {
      return {
        metric: unsupported(
          "UNRECOGNIZED_INTANGIBLE_LINE",
          `unrecognized intangible line: '${line.label}' (${line.concept})`,
          warnings,
        ),
        lines: [
          ...lines,
          provenance(
            line,
            false,
            "looks like goodwill or intangibles but its concept is not classified",
          ),
        ],
        method: "face",
      };
    }
  }
  // §13D (0.5.2, 0.5.3): a combined or "Total …" line already holds other amounts, so
  // next to another deducted line something would be subtracted twice.
  if (
    deductedRows.length > 1 &&
    deductedRows.some((r) => r.total || FACE.intangiblesCombined.has(r.concept))
  )
    return {
      metric: unsupported(
        "INTANGIBLE_SUBTOTAL_ON_FACE",
        "a combined or total goodwill-and-intangibles line sits next to other goodwill or intangible lines on the balance sheet",
        warnings,
      ),
      lines,
      method: "face",
    };
  // §13D (0.5.4): goodwill or intangibles the filing reports at the date (in a note or
  // companyfacts) that the deducted face lines don't cover sit inside another line.
  const hidden = hiddenIntangibles(input, deductedRows);
  if (hidden)
    return {
      metric: unsupported(hidden.code, hidden.message, warnings),
      lines,
      method: "face",
    };
  // §13D (0.5.3): goodwill inside another line can't be seen, so say so.
  if (counted.size === 0)
    warnings.push({
      code: "W_NO_INTANGIBLE_LINE",
      message:
        "no goodwill or intangible line on the balance sheet: nothing deducted, so TCE may be overstated",
      severity: "caution",
    });
  return {
    metric: {
      status: "derived",
      value: ce.value - deducted,
      unit: "USD",
      period: { kind: "instant", end: input.date },
      formula:
        "TCE = common equity − goodwill and intangible assets (methodology §13D)",
      inputs,
      warnings: mergeWarnings(ce.warnings, warnings),
    },
    lines,
    method: "face",
  };
}

// §13D: ROTCE (LTM) = LTM net income available to common ÷ ending TCE. A percentage:
// shown when negative, NM only when TCE ≤ 0, never capped.
export function computeRotce(netIncomeToCommon: Metric, tce: Metric): Metric {
  const bad = unusableInputs("ROTCE", [
    ["net income to common", netIncomeToCommon],
    ["tangible common equity", tce],
  ]);
  if (bad || !isUsable(netIncomeToCommon) || !isUsable(tce)) return bad!;
  const warnings = mergeWarnings(netIncomeToCommon.warnings, tce.warnings);
  const inputs = [
    { metric: "netIncomeToCommon", value: netIncomeToCommon.value },
    { metric: "tangibleCommonEquity", value: tce.value },
  ];
  if (tce.value <= 0)
    return {
      status: "nm",
      value: tce.value === 0 ? null : netIncomeToCommon.value / tce.value,
      reason: "TCE_NOT_POSITIVE",
      inputs,
      warnings,
    };
  return {
    status: "derived",
    value: netIncomeToCommon.value / tce.value,
    unit: "ratio",
    period: netIncomeToCommon.period,
    formula: "LTM net income to common ÷ ending tangible common equity",
    inputs,
    warnings,
  };
}

// §13D (0.5.4): preferred dividends for a period ending on the balance-sheet date (the
// largest, usually year to date) and preferred shares outstanding at that date. Facts
// tagged per series or component (any dimension) count as evidence too: banks often
// tag preferred only that way. A disagreement between same-day consolidated facts is
// reported, never read as "none".
function preferredEvidence(input: BalanceSheetInput): {
  dividends: number;
  text: string | null;
  conflict: string | null;
} {
  const periodic = input.facts.filter((f) => PERIODIC_FORMS.has(f.filing.form));
  let dividends = 0;
  let conflict: string | null = null;
  const conflictMessage = (concept: string) =>
    `the filing and companyfacts report different values for ${concept} at ${input.date}, so PeerSet can't check for preferred stock`;
  for (const concept of CONCEPTS.preferredDividends) {
    const facts = periodic.filter(
      (f) =>
        f.concept === concept &&
        f.unit === "USD" &&
        f.period.kind === "duration" &&
        f.period.end === input.date,
    );
    for (const f of facts)
      if (Object.keys(f.dimensions).length > 0 && f.value > dividends)
        dividends = f.value;
    const starts = new Set(
      facts.map((f) => (f.period.kind === "duration" ? f.period.start : "")),
    );
    for (const start of starts) {
      const sel = selectFact(
        input.facts,
        concept,
        { start, end: input.date },
        "USD",
      );
      if (sel.kind === "conflict") conflict ??= conflictMessage(concept);
      if (sel.kind === "found" && sel.fact.value > dividends)
        dividends = sel.fact.value;
    }
  }
  const sharesConcept = CONCEPTS.preferredShares[0];
  const sel = selectFact(
    input.facts,
    sharesConcept,
    { end: input.date },
    "shares",
  );
  if (sel.kind === "conflict") conflict ??= conflictMessage(sharesConcept);
  const consolidatedShares = sel.kind === "found" ? sel.fact.value : 0;
  const seriesShares = periodic.some(
    (f) =>
      f.concept === sharesConcept &&
      f.unit === "shares" &&
      f.period.kind === "instant" &&
      f.period.end === input.date &&
      Object.keys(f.dimensions).length > 0 &&
      f.value > 0,
  );
  const parts = [
    dividends > 0
      ? `preferred dividends of ${millions(dividends)} for a period ending ${input.date}`
      : null,
    consolidatedShares > 0
      ? `${consolidatedShares.toLocaleString("en-US")} preferred shares outstanding at ${input.date}`
      : seriesShares
        ? `preferred shares outstanding at ${input.date}, tagged by series`
        : null,
  ].filter((x) => x !== null);
  return { dividends, text: parts.length ? parts.join("; ") : null, conflict };
}

// §13D (0.5.4): Unsupported when reported goodwill or intangibles exceed what the
// deducted face lines cover by more than INTANGIBLE_EVIDENCE_TOLERANCE of the
// reported amount, or when same-day facts disagree; null when covered or none is
// reported.
function hiddenIntangibles(
  input: BalanceSheetInput,
  deducted: readonly { concept: string; value: number }[],
): {
  code: "INTANGIBLES_NOT_ON_FACE" | "SOURCE_CONFLICT";
  message: string;
} | null {
  const conflicts: string[] = [];
  const at = (concept: string) => {
    const sel = selectFact(input.facts, concept, { end: input.date }, "USD");
    if (sel.kind === "conflict") conflicts.push(concept);
    return sel.kind === "found" ? sel.fact.value : 0;
  };
  const [exclGoodwill, finite, indefinite, other] =
    CONCEPTS.intangiblesExcludingGoodwill.map(at);
  const goodwill = at(CONCEPTS.goodwill[0]);
  if (conflicts.length > 0)
    return {
      code: "SOURCE_CONFLICT",
      message: `the filing and companyfacts report different values for ${conflicts.join(", ")} at ${input.date}, so PeerSet can't check that goodwill and intangibles are deducted`,
    };
  // Finite- and indefinite-lived intangibles are disjoint parts of the total.
  const intangibles = Math.max(exclGoodwill, finite + indefinite, other);
  const sum = (pred: (c: string) => boolean) =>
    deducted.filter((d) => pred(d.concept)).reduce((s, d) => s + d.value, 0);
  const combined = sum((c) => FACE.intangiblesCombined.has(c));
  const goodwillLines = sum((c) => c === CONCEPTS.goodwill[0]);
  const intangibleLines = sum(
    (c) => !FACE.intangiblesCombined.has(c) && c !== CONCEPTS.goodwill[0],
  );
  const exceeds = (reported: number, covered: number) =>
    reported > 0 &&
    reported - covered > INTANGIBLE_EVIDENCE_TOLERANCE * reported;
  const hidden = (what: string, reported: number, covered: number) => ({
    code: "INTANGIBLES_NOT_ON_FACE" as const,
    message: `the filing reports ${what} of ${millions(reported)} at ${input.date}, but the balance-sheet lines deduct ${millions(covered)}: the rest sits inside another line, so TCE would be overstated`,
  });
  if (combined > 0) {
    const reported = goodwill + intangibles;
    const covered = combined + goodwillLines + intangibleLines;
    return exceeds(reported, covered)
      ? hidden("goodwill and intangible assets", reported, covered)
      : null;
  }
  if (exceeds(goodwill, goodwillLines))
    return hidden("goodwill", goodwill, goodwillLines);
  if (exceeds(intangibles, intangibleLines))
    return hidden(
      "intangible assets other than goodwill",
      intangibles,
      intangibleLines,
    );
  return null;
}
