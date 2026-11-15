/** Stop accepting work, drain active requests, then force exit after five seconds. */
export function installShutdown(server, {
  signals = process,
  timeoutMs = 5000,
  exit = (code) => process.exit(code),
  logger = console,
} = {}) {
  let stopping = false;
  let timer;
  const responses = new Set();
  const track = (_req, res) => {
    responses.add(res);
    res.once("close", () => responses.delete(res));
    res.once("finish", () => {
      responses.delete(res);
      if (stopping) setImmediate(() => server.closeIdleConnections());
    });
  };
  server.on("request", track);
  const cleanup = () => {
    clearTimeout(timer);
    signals.removeListener("SIGTERM", shutdown);
    signals.removeListener("SIGINT", shutdown);
    server.removeListener("request", track);
  };
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    for (const response of responses) {
      if (!response.headersSent) response.setHeader("Connection", "close");
    }
    logger.info("Shutting down; draining active requests.");
    timer = setTimeout(() => {
      server.closeAllConnections();
      cleanup();
      logger.warn("Shutdown drain timeout reached.");
      exit(1);
    }, timeoutMs);
    timer.unref();
    server.close(() => {
      cleanup();
      exit(0);
    });
    server.closeIdleConnections();
  };
  signals.on("SIGTERM", shutdown);
  signals.on("SIGINT", shutdown);
  server.once("close", cleanup);
  return shutdown;
}
