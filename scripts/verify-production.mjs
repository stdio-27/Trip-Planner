// Local-only harness for the exact Render start command, with no inherited keys.
import fs from "node:fs/promises";
import path from "node:path";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { parse } from "yaml";
import { smoke } from "./smoke.mjs";

const cwd = path.resolve(process.argv[2] ?? ".");
const config = parse(await fs.readFile(path.join(cwd, "render.yaml"), "utf8"));
const startCommand = config.services[0].startCommand;
if (startCommand !== "node server/index.js") throw Error("Start command changed; review this harness.");
const reservation = createServer().listen(0, "127.0.0.1");
await new Promise(resolve => reservation.once("listening", resolve));
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
const child = spawn(process.execPath, ["server/index.js"], { cwd,
  env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
    NODE_ENV: "production", MOCK: "demo", PORT: String(port), DOTENV_CONFIG_PATH: path.join(cwd, "artifacts/nonexistent-env") },
  stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
});
const closed = new Promise(resolve => child.once("close", (code, signal) => resolve({ code, signal })));
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Local production server did not start.")), 15000);
    child.once("error", error => { clearTimeout(timer); reject(error); });
    child.once("exit", () => { clearTimeout(timer); reject(Error("Local production server exited before readiness.")); });
    child.stdout.on("data", data => {
      if (String(data).includes(`0.0.0.0:${port}`)) { clearTimeout(timer); resolve(); }
    });
  });
  const report = await smoke(`http://127.0.0.1:${port}`);
  await fs.mkdir(path.join(cwd, "artifacts/deployment-validation"), { recursive: true });
  await fs.writeFile(path.join(cwd, "artifacts/deployment-validation/production-smoke.json"), JSON.stringify({ startCommand, node: process.version, ...report }, null, 2) + "\n");
  console.log("Verified server-only start with NODE_ENV=production, MOCK=demo and no inherited provider keys.");
} finally {
  child.kill("SIGTERM");
  const timer = setTimeout(() => child.kill("SIGKILL"), 7000);
  await closed; clearTimeout(timer);
}
