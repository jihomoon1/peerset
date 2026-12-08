// Measures how often PeerSet can use a random company's filings: loads a seeded sample
// of eligible operating companies from data/peer-index.json through the same pipeline
// the app uses, and writes a CSV and a summary to output/. A development tool: tests
// never call live SEC.
//
// Usage:
//   npx tsx scripts/measure-coverage.ts [--n 100] [--seed 1] [--asof YYYY-MM-DD]
//                                       [--offline]
//
// SEC responses are saved under output/sec-cache/, so a rerun (--offline) after a code
// change asks SEC for nothing. The run stops at the first 403 or 429. SEC_USER_AGENT
// comes from the environment (or .env.local) and is never printed or saved.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { memoryCache } from "../src/lib/cache";
import { PeerSetError } from "../src/lib/errors";
import { loadFundamentals, tickerTableMemo } from "../src/lib/fundamentals";
import { loadPeerIndex } from "../src/peers/loadIndex";
import { exclusionFor } from "../src/peers/screen";
import { createLimiter, createSecClient } from "../src/sec/client";
import {
  cellsOf,
  sample,
  summarize,
  toCsv,
  type CoverageRow,
} from "./coverage/report";

const CACHE_DIR = path.join("output", "sec-cache");

function fail(message: string): never {
  console.error(`measure-coverage: ${message}`);
  process.exit(1);
}

let networkRequests = 0;
let refused: number | null = null;

// Serves a saved response when there is one; otherwise asks SEC and saves a 200 or 404.
function diskFetch(offline: boolean): typeof fetch {
  return async (input, init) => {
    const url = String(input);
    const base = path.join(
      CACHE_DIR,
      createHash("sha256").update(url).digest("hex"),
    );
    if (existsSync(`${base}.status`))
      return new Response(new Uint8Array(readFileSync(`${base}.body`)), {
        status: Number(readFileSync(`${base}.status`, "utf8")),
      });
    if (offline) throw new Error(`not saved: ${url}`);
    if (refused !== null) throw new Error("stopped: SEC refused a request");
    networkRequests++;
    const res = await fetch(url, init);
    if (res.status === 403 || res.status === 429) refused = res.status;
    const body = new Uint8Array(await res.arrayBuffer());
    if (res.status === 200 || res.status === 404) {
      writeFileSync(`${base}.body`, body);
      writeFileSync(`${base}.status`, String(res.status));
    }
    return new Response(body, { status: res.status });
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      n: { type: "string", default: "100" },
      seed: { type: "string", default: "1" },
      asof: { type: "string" },
      offline: { type: "boolean", default: false },
    },
  });
  const n = Number(values.n);
  const seed = Number(values.seed);
  if (!Number.isInteger(n) || n < 1 || n > 500) fail("--n must be 1 to 500");
  if (!Number.isInteger(seed)) fail("--seed must be a whole number");
  const asOf = values.asof ?? new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) fail("--asof must be YYYY-MM-DD");

  if (!process.env.SEC_USER_AGENT && existsSync(".env.local"))
    process.loadEnvFile(".env.local");
  const offline = values.offline;
  if (offline) process.env.SEC_USER_AGENT ??= "PeerSet-Offline";
  mkdirSync(CACHE_DIR, { recursive: true });

  const index = loadPeerIndex();
  const eligible = index.companies.filter(
    (c) => exclusionFor(c, asOf, "operating") === null,
  );
  const picked = sample(eligible, n, seed);
  console.log(
    `${eligible.length} eligible operating companies; sampling ${picked.length} (seed ${seed}, as of ${asOf})`,
  );

  const client = createSecClient({
    fetch: diskFetch(offline),
    limiter: createLimiter(offline ? 0 : undefined),
    logger: () => {},
  });
  const tickerTable = tickerTableMemo(24 * 3600 * 1000);

  const rows: CoverageRow[] = [];
  for (const [i, c] of picked.entries()) {
    const row: CoverageRow = {
      ticker: c.ticker,
      cik: c.cik,
      sic: c.sic,
      name: c.name,
      error: "",
      errorDetail: "",
      cells: {},
    };
    try {
      const f = await loadFundamentals(c.ticker, {
        client,
        cache: memoryCache(), // per company, so nothing piles up in memory
        asOf,
        logger: () => {},
        tickerTable,
      });
      row.cells = cellsOf(f);
    } catch (err) {
      if (refused !== null) break;
      row.error =
        err instanceof PeerSetError
          ? err.code
          : err instanceof Error
            ? err.name
            : "unknown";
      row.errorDetail =
        err instanceof PeerSetError
          ? (err.detail ?? err.message)
          : err instanceof Error
            ? err.message
            : "";
    }
    rows.push(row);
    console.log(`${i + 1}/${picked.length} ${c.ticker} ${row.error || "ok"}`);
  }

  const stem = path.join(
    "output",
    `${asOf}_coverage_seed${seed}_n${picked.length}`,
  );
  writeFileSync(`${stem}.csv`, toCsv(rows));
  writeFileSync(
    `${stem}.md`,
    `# PeerSet coverage, ${rows.length} random operating companies (seed ${seed}, as of ${asOf})\n\n${summarize(rows)}`,
  );
  console.log(`\n${summarize(rows)}`);
  console.log(`SEC network requests: ${networkRequests}`);
  console.log(`Wrote ${stem}.csv and ${stem}.md`);
  if (refused !== null)
    fail(
      `stopped early: SEC answered ${refused}. Do not rerun for 10 minutes.`,
    );
}

main().catch((err) => fail(err instanceof Error ? err.message : "failed"));
