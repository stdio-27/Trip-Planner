import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadData } from "./data/index.js";
import { readServerConfig } from "./config.js";
import { installShutdown } from "./shutdown.js";

export function startServer(env = process.env) {
  const { port } = readServerConfig(env);
  const app = createApp({ env });
  loadData();
  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`Trip Planner listening on 0.0.0.0:${port}`);
  });
  installShutdown(server);
  server.on("error", (error) => {
    console.error(/** @type {NodeJS.ErrnoException} */ (error).code === "EADDRINUSE"
      ? `Port ${port} is already in use.` : "Server could not listen.");
    process.exit(1);
  });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    startServer();
  } catch (error) {
    const message = /^(MOCK|NODE_ENV|PORT|LLM_|Unknown LLM provider|(?:GEMINI|GROQ|MISTRAL|OPENROUTER|CEREBRAS)_(?:API_KEY|MODEL) is required)/.test(error.message)
      ? error.message : "Check server configuration and processed runtime data.";
    console.error("Startup failed: " + message);
    process.exit(1);
  }
}
