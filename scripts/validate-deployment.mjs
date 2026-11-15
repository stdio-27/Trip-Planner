// Public-schema validation only: never contacts an authenticated platform API.
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import Ajv2020 from "ajv/dist/2020.js";
import AjvDraft4 from "ajv-draft-04";
import addFormats from "ajv-formats";

const root = fileURLToPath(new URL("../", import.meta.url));
const cache = path.join(root, "artifacts/deployment-validation");
const platform = process.argv.includes("vercel") ? "vercel" : "render";
const source = platform === "render" ? "https://render.com/schema/render.yaml.json" : "https://openapi.vercel.sh/vercel.json";
await fs.mkdir(cache, { recursive: true });
const file = path.join(cache, `${platform}-schema.json`);
let raw;
if (process.argv.includes("--offline")) raw = await fs.readFile(file, "utf8");
else {
  const response = await fetch(source, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error("Could not fetch public platform schema.");
  raw = await response.text();
  await fs.writeFile(file, raw);
}
const Ajv = platform === "render" ? Ajv2020 : AjvDraft4;
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const schema = JSON.parse(raw);
// Vercel labels its schema draft-04 but currently includes numeric modern-draft
// exclusive bounds. Convert only those bounds to semantically equal draft-04
// minimum/maximum + boolean exclusive flags; retain every config constraint.
let schemaAdaptations = 0;
function normalizeBounds(value) {
  if (!value || typeof value !== "object") return;
  for (const keyword of ["exclusiveMinimum", "exclusiveMaximum"]) {
    if (typeof value[keyword] === "number") {
      const bound = keyword === "exclusiveMinimum" ? "minimum" : "maximum";
      if (value[bound] !== undefined) throw Error("Conflicting schema bounds require review.");
      value[bound] = value[keyword]; value[keyword] = true; schemaAdaptations++;
    }
  }
  for (const nested of Object.values(value)) normalizeBounds(nested);
}
if (platform === "vercel") normalizeBounds(schema);
const validate = ajv.compile(schema);
const configText = await fs.readFile(path.join(root, platform === "render" ? "render.yaml" : "vercel.json"), "utf8");
const config = platform === "render" ? parse(configText) : JSON.parse(configText);
if (!validate(config)) {
  console.error(validate.errors);
  process.exit(1);
}
const report = { platform, source, sha256: createHash("sha256").update(raw).digest("hex"), schemaAdaptations, valid: true };
await fs.writeFile(path.join(cache, `${platform}-result.json`), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report));
