// The pure half of scripts/measure-coverage.ts: picking a repeatable random sample,
// turning one company's fundamentals into a row of statuses, and summarizing rows.
// No I/O, so tests run it on frozen fixtures.

import type { CompanyFundamentals } from "../../src/domain/fundamentals";
import type { Metric } from "../../src/domain/types";

export const COVERAGE_ITEMS = [
  "revenue",
  "operatingIncome",
  "da",
  "ebitda",
  "netIncome",
  "dilutedEps",
  "debt",
  "cash",
  "shares",
] as const;
export type CoverageItem = (typeof COVERAGE_ITEMS)[number];

export interface Cell {
  status: "ok" | "missing" | "unsupported";
  code: string; // the Unsupported reason code, else ""
  detail: string; // the reason in words, "" when usable
}

export interface CoverageRow {
  ticker: string;
  cik: string;
  sic: string;
  name: string;
  error: string; // "" when the company loaded
  errorDetail: string;
  cells: Partial<Record<CoverageItem, Cell>>;
}

// Which multiples have every filing-side input (a price is the only thing left).
export const MULTIPLE_INPUTS: Record<string, readonly CoverageItem[]> = {
  "EV/Revenue": ["shares", "debt", "cash", "revenue"],
  "EV/EBITDA": ["shares", "debt", "cash", "ebitda"],
  "P/E": ["dilutedEps"],
};

export function cellOf(m: Metric): Cell {
  if (m.status === "missing")
    return { status: "missing", code: "", detail: m.reason };
  if (m.status === "unsupported")
    return {
      status: "unsupported",
      code: m.reason.code,
      detail: m.reason.message,
    };
  return { status: "ok", code: "", detail: "" };
}

function sharesCell(f: CompanyFundamentals): Cell {
  const { blocker, classes } = f.shareClasses;
  if (blocker?.status === "unsupported")
    return {
      status: "unsupported",
      code: blocker.reason.code,
      detail: blocker.reason.message,
    };
  if (blocker) return { status: "missing", code: "", detail: blocker.reason };
  if (classes.length === 0)
    return { status: "missing", code: "", detail: "no share classes" };
  return { status: "ok", code: "", detail: "" };
}

export function cellsOf(f: CompanyFundamentals): Record<CoverageItem, Cell> {
  return {
    revenue: cellOf(f.metrics.revenue),
    operatingIncome: cellOf(f.metrics.operatingIncome),
    da: cellOf(f.metrics.da),
    ebitda: cellOf(f.metrics.ebitda),
    netIncome: cellOf(f.metrics.netIncome),
    dilutedEps: cellOf(f.metrics.dilutedEps),
    debt: cellOf(f.debt.metric),
    cash: cellOf(f.cash.metric),
    shares: sharesCell(f),
  };
}

// mulberry32: a tiny seeded generator, so the same seed always picks the same sample.
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The first `n` of a seeded shuffle, so a larger sample starts with the smaller one.
export function sample<T>(items: readonly T[], n: number, seed: number): T[] {
  const pool = [...items];
  const next = random(seed);
  const take = Math.min(n, pool.length);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(next() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, take);
}

const csvCell = (v: string) => {
  // A leading =, +, - or @ would be run as a formula by a spreadsheet.
  const safe = /^[=+\-@]/.test(v) ? `'${v}` : v;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function toCsv(rows: readonly CoverageRow[]): string {
  const header = [
    "ticker",
    "cik",
    "sic",
    "name",
    "load_error",
    "load_error_detail",
    ...COVERAGE_ITEMS.flatMap((i) => [`${i}_status`, `${i}_reason`]),
  ];
  const lines = rows.map((r) => [
    r.ticker,
    r.cik,
    r.sic,
    r.name,
    r.error,
    r.errorDetail,
    ...COVERAGE_ITEMS.flatMap((i) => {
      const c = r.cells[i];
      return c
        ? [c.status, c.code ? `${c.code}: ${c.detail}` : c.detail]
        : ["", ""];
    }),
  ]);
  return (
    [header, ...lines].map((l) => l.map(csvCell).join(",")).join("\n") + "\n"
  );
}

const share = (n: number, of: number) =>
  of === 0 ? "—" : `${n} of ${of} (${((100 * n) / of).toFixed(1)}%)`;

export function summarize(rows: readonly CoverageRow[]): string {
  const loaded = rows.filter((r) => r.error === "");
  const out: string[] = [
    `Companies sampled: ${rows.length}`,
    `Loaded: ${share(loaded.length, rows.length)}`,
    "",
    "| Item | Usable | Missing | Unsupported |",
    "|---|---|---|---|",
  ];
  for (const item of COVERAGE_ITEMS) {
    const count = (s: Cell["status"]) =>
      loaded.filter((r) => r.cells[item]?.status === s).length;
    out.push(
      `| ${item} | ${share(count("ok"), loaded.length)} | ${count("missing")} | ${count("unsupported")} |`,
    );
  }
  out.push(
    "",
    "| Multiple (all filing inputs present) | Companies |",
    "|---|---|",
  );
  for (const [name, needs] of Object.entries(MULTIPLE_INPUTS))
    out.push(
      `| ${name} | ${share(loaded.filter((r) => needs.every((i) => r.cells[i]?.status === "ok")).length, loaded.length)} |`,
    );

  const reasons = new Map<string, string[]>();
  const note = (key: string, ticker: string) =>
    reasons.set(key, [...(reasons.get(key) ?? []), ticker]);
  for (const r of rows) {
    if (r.error) note(`load · ${r.error}`, r.ticker);
    for (const item of COVERAGE_ITEMS) {
      const c = r.cells[item];
      if (c && c.status !== "ok")
        note(`${item} · ${c.code || `missing: ${c.detail}`}`, r.ticker);
    }
  }
  out.push("", "| Reason | Count | Examples |", "|---|---|---|");
  for (const [key, tickers] of [...reasons].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
  ))
    out.push(
      `| ${key.replace(/\|/g, "/")} | ${tickers.length} | ${tickers.slice(0, 6).join(", ")} |`,
    );
  return out.join("\n") + "\n";
}
