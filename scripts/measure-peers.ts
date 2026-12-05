// Measures peer screening over the committed data/peer-index.json and writes a summary
// to output/. No network requests.
//
// Usage:
//   npx tsx scripts/measure-peers.ts [--asof YYYY-MM-DD]

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadPeerIndex } from "../src/peers/loadIndex";
import { describePeerCoverage, peerCoverage } from "./coverage/peers";

const { values } = parseArgs({ options: { asof: { type: "string" } } });
const asOf = values.asof ?? new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
  console.error("measure-peers: --asof must be YYYY-MM-DD");
  process.exit(1);
}

const index = loadPeerIndex();
const text = `# PeerSet peer screening coverage (as of ${asOf})

Peer index generated ${index.meta.generatedAt}. Bank and digital-asset kinds recorded: ${index.kindsRecorded ? "yes" : "no (rebuild needed to screen them)"}.

${describePeerCoverage(peerCoverage(index, asOf))}`;
mkdirSync("output", { recursive: true });
const file = path.join("output", `${asOf}_peer-coverage.md`);
writeFileSync(file, text);
console.log(text);
console.log(`Wrote ${file}`);
