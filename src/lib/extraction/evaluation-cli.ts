#!/usr/bin/env tsx
/**
 * CLI evaluasi 10 kasus sintetis BELA AI.
 *   npx tsx src/lib/extraction/evaluation-cli.ts
 * Cetak JSON hasil evaluasi lengkap ke stdout.
 */

import { runEvaluation } from "./evaluate";

async function main(): Promise<void> {
  const result = await runEvaluation();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
