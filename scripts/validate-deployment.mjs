// Public-schema validation only: never contacts an authenticated platform API.
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const root = fileURLToPath(new URL("../", import.meta.url));
const cache = path.join(root, "artifacts/deployment-validation");
const source = "https://render.com/schema/render.yaml.json";
await fs.mkdir(cache, { recursive: true });
const file = path.join(cache, "render-schema.json");
let raw;
if (process.argv.includes("--offline")) raw = await fs.readFile(file, "utf8");
else {
  const response = await fetch(source, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error("Could not fetch Render's public Blueprint schema.");
  raw = await response.text();
  await fs.writeFile(file, raw);
}
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(JSON.parse(raw));
const blueprint = parse(await fs.readFile(path.join(root, "render.yaml"), "utf8"));
if (!validate(blueprint)) {
  console.error(validate.errors);
  process.exit(1);
}
const report = { platform: "render", source, sha256: createHash("sha256").update(raw).digest("hex"), valid: true };
await fs.writeFile(path.join(cache, "render-result.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report));
