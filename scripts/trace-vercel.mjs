import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nodeFileTrace } from "@vercel/nft";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root, "artifacts/deployment-validation");
const entry = "api/index.js";
// This is raw nft output, not a union with manually included files.
const trace = await nodeFileTrace([entry], { base: root, processCwd: root });
const files = [...trace.fileList].map(file => file.replaceAll("\\", "/")).sort();
const required = (await fs.readdir(path.join(root, "server/data")))
  .filter(name => /\.json(?:\.gz)?$/.test(name)).map(name => "server/data/" + name);
const missing = required.filter(file => !files.includes(file));
const bytes = (await Promise.all(files.map(file => fs.stat(path.join(root, file)).then(stat => stat.size)))).reduce((a, b) => a + b, 0);
const warnings = [...trace.warnings].map(warning => warning.message);
await fs.mkdir(output, { recursive: true });
await fs.writeFile(path.join(output, "vercel-traced-files.txt"), files.join("\n") + "\n");
const report = { entry, fileCount: files.length, bytes, required, missing, warnings };
await fs.writeFile(path.join(output, "vercel-trace.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
console.log("Full file list: artifacts/deployment-validation/vercel-traced-files.txt");
if (missing.length || bytes >= 250 * 1024 * 1024) process.exit(1);
