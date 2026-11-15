import { DEFAULT_LLM_TOTAL_BUDGET_MS, OPTIONS_LLM_BUDGET_MS } from "../../shared/timeBudgets.js";
import { abortable } from "./abortable.js";
export const unavailable = () => ({ status: 502, body: { error: "Trip plan generation failed." } });

export function createFallbackClient(clients, { timeoutMs = 12000, budgetMs = DEFAULT_LLM_TOTAL_BUDGET_MS, logger = console } = {}) {
  return {
    async generate(trip, isOptions, context = {}) {
      const totalMs = isOptions ? Math.min(budgetMs, OPTIONS_LLM_BUDGET_MS) : budgetMs;
      const deadline = performance.now() + totalMs;
      const aggregate = new AbortController();
      const expire = () => aggregate.abort(new DOMException("Provider deadline exceeded", "TimeoutError"));
      const totalTimer = setTimeout(expire, totalMs);
      const sharedSignal = context.signal ? AbortSignal.any([aggregate.signal, context.signal]) : aggregate.signal;
      // Check monotonic wall time as well: overdue timer callbacks may not have run yet.
      const expired = () => {
        if (performance.now() >= deadline) expire();
        return sharedSignal.aborted;
      };
      let last;
      try {
        for (const client of clients) {
          if (expired()) break;
          const remaining = Math.min(timeoutMs, deadline - performance.now());
          if (remaining <= 0) { expire(); break; }
          const attempt = new AbortController();
          const signal = AbortSignal.any([sharedSignal, attempt.signal]);
          const timer = setTimeout(() => attempt.abort(new DOMException("Provider attempt timed out", "TimeoutError")), remaining);
          try {
            if (expired()) break;
            let result;
            try {
              result = await abortable(client.generate(trip, isOptions, {
                ...context, signal, deadlineSignal: sharedSignal,
                checkDeadline: () => { expired(); sharedSignal.throwIfAborted(); },
              }), signal);
            } catch (error) {
              result = { ...unavailable(), failure: error instanceof TypeError || ["AbortError", "TimeoutError"].includes(error?.name) ? "retryable" : "terminal" };
            }
            // Never accept a late success or start another attempt after expiry.
            if (expired()) break;
            if (signal.aborted) result = { ...unavailable(), failure: "retryable" };
            if (result.status === 200) {
              logger.info("LLM provider answered", { provider: client.name });
              const { failure, ...publicResult } = result;
              return publicResult;
            }
            last = result;
            if (result.failure === "configuration") {
              logger.warn("LLM provider authentication failed; check server key and permissions", { provider: client.name });
            } else if (result.failure !== "retryable") {
              const { failure, ...publicResult } = result;
              return publicResult;
            }
          } finally {
            clearTimeout(timer);
            attempt.abort();
          }
        }
        return { ...unavailable(), ...(last?.status === 429 ? { status: 429, retryAfter: last.retryAfter } : {}) };
      } finally {
        clearTimeout(totalTimer);
        aggregate.abort();
      }
    },
  };
}
