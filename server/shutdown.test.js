// @vitest-environment node
import { EventEmitter } from "node:events";
import { createServer } from "node:http";
import { afterEach, expect, it, vi } from "vitest";
import { installShutdown } from "./shutdown.js";
afterEach(() => vi.useRealTimers());

it("SIGTERM stops new connections and lets an active HTTP request finish", async () => {
  let finish, entered;
  const received = new Promise(resolve => { entered = resolve; });
  const server = createServer((_req, res) => { finish = () => res.end("drained"); entered(); });
  server.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */(server.address()).port}`;
  const signals = new EventEmitter();
  const exit = vi.fn();
  installShutdown(server, { signals, exit, logger: { info() {}, warn() {} } });
  const response = fetch(base);
  await received;
  signals.emit("SIGTERM");
  expect(server.listening).toBe(false);
  expect(exit).not.toHaveBeenCalled();
  finish();
  expect(await (await response).text()).toBe("drained");
  await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0));
  expect(signals.listenerCount("SIGTERM")).toBe(0);
});

it("bounds a stuck drain and ignores repeated signals", async () => {
  vi.useFakeTimers();
  const server = Object.assign(new EventEmitter(), {
    close: vi.fn(), closeAllConnections: vi.fn(), closeIdleConnections: vi.fn(),
  });
  const signals = new EventEmitter(), exit = vi.fn();
  installShutdown(server, { signals, exit, logger: { info() {}, warn() {} } });
  signals.emit("SIGTERM"); signals.emit("SIGINT");
  await vi.advanceTimersByTimeAsync(4999);
  expect(exit).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(server.close).toHaveBeenCalledTimes(1);
  expect(server.closeAllConnections).toHaveBeenCalledTimes(1);
  expect(exit).toHaveBeenCalledExactlyOnceWith(1);
  expect(signals.listenerCount("SIGTERM")).toBe(0);
});
