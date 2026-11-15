export const unavailable = () => ({ status: 502, body: { error: "Trip plan generation failed." } });

export function createFallbackClient(clients, { timeoutMs = 12000, budgetMs = 28000, logger = console } = {}) {
  return {
    async generate(trip, isOptions, context = {}) {
      const deadline = Date.now() + budgetMs;
      let last;
      for (const client of clients) {
        const remaining = Math.min(timeoutMs, deadline - Date.now());
        if (remaining <= 0) break;
        const controller = new AbortController();
        let timer;
        try {
          const timeout = new Promise(resolve => {
            timer = setTimeout(() => { controller.abort(); resolve({ ...unavailable(), failure: "retryable" }); }, remaining);
          });
          let result;
          try {
            result = await Promise.race([client.generate(trip, isOptions, { ...context, signal: controller.signal }), timeout]);
          } catch (error) {
            result = { ...unavailable(), failure: error instanceof TypeError || ["AbortError", "TimeoutError"].includes(error?.name) ? "retryable" : "terminal" };
          }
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
        } finally { clearTimeout(timer); }
      }
      return { ...unavailable(), ...(last?.status === 429 ? { status: 429, retryAfter: last.retryAfter } : {}) };
    },
  };
}
