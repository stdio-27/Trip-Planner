import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { keyLike } from "./secret-patterns.mjs";
const git = args => execFileSync("git", args, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
const tracked = git(["ls-files", "-z"]).split("\0").filter(Boolean);
const files = new Set(tracked);
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file); else files.add(file);
  }
}
if (fs.existsSync("dist")) walk("dist");
const matches = [];
for (const file of files) {
  if ((/(^|\/)\.env(?:\.|$)/.test(file) && file !== ".env.example") || keyLike(fs.readFileSync(file, "utf8"))) matches.push(file);
}
const commits = git(["rev-list", "--all"]).trim().split(/\s+/);
// Git uses POSIX ERE; print matching filenames only, never matching values.
const expression = "AIza[0-9A-Za-z_-]{30,}|sk-(proj-|or-v1-)?[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----";
for (const commit of commits) {
  const result = spawnSync("git", ["grep", "-I", "-l", "-E", expression, commit], { encoding: "utf8" });
  if (result.status === 0) matches.push(...result.stdout.trim().split("\n"));
  else if (result.status !== 1) throw Error("Historical secret-pattern scan failed.");
}
console.log(JSON.stringify({ scannedFiles: files.size, reachableCommits: commits.length, matchingPaths: matches }, null, 2));
if (matches.length) process.exit(1);
