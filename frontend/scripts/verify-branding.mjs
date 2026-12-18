#!/usr/bin/env node
/**
 * Branding integrity check.
 *
 * The "Powered by SNSX" attribution is a permanent part of BLOODLINK. This
 * script fails the frontend build (and CI) if the component or its rendering
 * in the footer is removed or edited away.
 *
 * No client-side mark can be made technically impossible to remove, but this
 * turns its removal into an explicit, visible build failure rather than a
 * silent change.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const checks = [
  ["components/branding/PoweredBySNSX.tsx", ["Powered by", "SNSX", "data-snsx-attribution=\"permanent\""]],
  ["components/layout/Footer.tsx", ["<PoweredBySNSX"]],
  ["app/layout.tsx", ["<Footer"]],
];

let failed = false;
for (const [file, needles] of checks) {
  const content = readFileSync(join(root, file), "utf8");
  for (const needle of needles) {
    if (!content.includes(needle)) {
      console.error(`✖ Branding check failed: "${needle}" missing from ${file}`);
      failed = true;
    }
  }
}

if (failed) {
  console.error("\nThe SNSX attribution is part of the BLOODLINK license terms (see NOTICE).");
  process.exit(1);
}

console.log("✔ SNSX attribution present and rendered on every page.");
