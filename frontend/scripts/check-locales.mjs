import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = path.resolve(__dirname, "../src/locales");
const I18N_FILE = path.resolve(__dirname, "../src/lib/i18n.tsx");
const BASE_LOCALE = "en";
const CHECK_ALL = process.argv.includes("--all");

function getActiveLocaleCodes() {
  const src = fs.readFileSync(I18N_FILE, "utf8");
  const blockMatch = src.match(/export const SUPPORTED_LOCALES[\s\S]*?=\s*\[([\s\S]*?)\];/);
  if (!blockMatch) {
    throw new Error(`Could not find SUPPORTED_LOCALES in ${I18N_FILE}`);
  }
  // Strip single-line comments so commented-out example locales aren't treated as active
  const uncommented = blockMatch[1].replace(/\/\/.*$/gm, "");
  const codes = [];
  for (const m of uncommented.matchAll(/code:\s*["']([a-zA-Z0-9_-]+)["']/g)) {
    codes.push(m[1]);
  }
  return codes;
}

function flatten(obj, prefix = "", out = new Map()) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      flatten(v, key, out);
    } else {
      out.set(key, v);
    }
  }
  return out;
}

function extractPlaceholders(str) {
  const found = new Set();
  for (const match of String(str).matchAll(/\{(\w+)\}/g)) {
    found.add(match[1]);
  }
  return [...found].sort();
}

function normalizePhrase(str) {
  return str.trim().toLowerCase().replace(/\s+/g, " ");
}

const activeCodes = getActiveLocaleCodes();
const allDiskFiles = fs
  .readdirSync(LOCALES_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort();

const targetCodes = CHECK_ALL
  ? allDiskFiles.map((f) => path.basename(f, ".json"))
  : activeCodes;

if (!targetCodes.includes(BASE_LOCALE)) {
  console.error(`ERROR: Base locale "${BASE_LOCALE}" must be active in SUPPORTED_LOCALES.`);
  process.exit(1);
}

const parsed = new Map();
const flattened = new Map();
let errors = 0;

for (const code of targetCodes) {
  const file = `${code}.json`;
  const fullPath = path.join(LOCALES_DIR, file);
  if (!fs.existsSync(fullPath)) {
    console.error(`ERROR: Active locale "${code}" is missing file ${fullPath}`);
    errors++;
    continue;
  }
  let json;
  try {
    json = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  } catch (err) {
    console.error(`ERROR: Invalid JSON in ${file}: ${err.message}`);
    errors++;
    continue;
  }
  parsed.set(code, json);
  flattened.set(code, flatten(json));
}

const baseFlat = flattened.get(BASE_LOCALE);
if (!baseFlat) {
  process.exit(1);
}

for (const [code, flat] of flattened.entries()) {
  const raw = parsed.get(code);

  // 1. Check empty or non-string leaf values
  const invalidValues = [];
  for (const [k, v] of flat.entries()) {
    if (typeof v !== "string" || !v.trim()) {
      invalidValues.push(k);
    }
  }
  if (invalidValues.length > 0) {
    console.error(
      `ERROR [${code}.json]: ${invalidValues.length} empty or non-string values (e.g. ${invalidValues.slice(0, 5).join(", ")})`
    );
    errors++;
  }

  // 2. Check normalized phrase duplicates
  if (raw.phrases && typeof raw.phrases === "object") {
    const seen = new Map();
    const dups = [];
    for (const k of Object.keys(raw.phrases)) {
      const norm = normalizePhrase(k);
      if (seen.has(norm)) {
        dups.push(`"${seen.get(norm)}" vs "${k}"`);
      } else {
        seen.set(norm, k);
      }
    }
    if (dups.length > 0) {
      console.error(
        `ERROR [${code}.json]: ${dups.length} normalized phrase duplicates (e.g. ${dups.slice(0, 5).join("; ")})`
      );
      errors++;
    }
  }

  if (code === BASE_LOCALE) continue;

  // 3. Key parity & placeholder parity against base locale
  const missing = [];
  const extra = [];
  const placeholderMismatches = [];

  for (const [k, baseVal] of baseFlat.entries()) {
    if (!flat.has(k)) {
      missing.push(k);
      continue;
    }
    const basePh = extractPlaceholders(baseVal);
    const curPh = extractPlaceholders(flat.get(k));
    if (basePh.join(",") !== curPh.join(",")) {
      placeholderMismatches.push(`${k} (expected {${basePh.join(", ")}} got {${curPh.join(", ")}})`);
    }
  }

  for (const k of flat.keys()) {
    if (!baseFlat.has(k)) {
      extra.push(k);
    }
  }

  if (missing.length > 0) {
    console.error(
      `ERROR [${code}.json]: Missing ${missing.length} keys from ${BASE_LOCALE}.json (e.g. ${missing.slice(0, 5).join(", ")})`
    );
    errors++;
  }
  if (extra.length > 0) {
    console.error(
      `ERROR [${code}.json]: ${extra.length} extra keys not in ${BASE_LOCALE}.json (e.g. ${extra.slice(0, 5).join(", ")})`
    );
    errors++;
  }
  if (placeholderMismatches.length > 0) {
    console.error(
      `ERROR [${code}.json]: ${placeholderMismatches.length} placeholder mismatches (e.g. ${placeholderMismatches.slice(0, 5).join("; ")})`
    );
    errors++;
  }
}

const inactiveDrafts = allDiskFiles
  .map((f) => path.basename(f, ".json"))
  .filter((c) => !activeCodes.includes(c));

if (errors > 0) {
  console.error(`\nLocale validation FAILED with ${errors} issue group(s).`);
  process.exit(1);
}

const summary = [...flattened.entries()].map(([c, m]) => `${c}=${m.size}`).join(", ");
console.log(`Locale validation PASSED for active locales (${summary}) — 100% key & placeholder parity.`);
if (!CHECK_ALL && inactiveDrafts.length > 0) {
  console.log(`Note: ${inactiveDrafts.length} inactive draft file(s) skipped (${inactiveDrafts.join(", ")}). Use --all to inspect.`);
}
