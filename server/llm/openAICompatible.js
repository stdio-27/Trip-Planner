import { createGeminiPlanner } from "./geminiPlanner.js";
import { providerSpecs } from "./config.js";
import { abortable } from "./abortable.js";

// Share parsing, bounded reads, Zod validation and correction retries with Gemini.
export function createOpenAICompatibleClient({ name, baseUrl, apiKey, model, fetchImpl = fetch, timeoutMs = 12000 }) {
  const spec = providerSpecs[name];
  if (!spec || baseUrl !== spec.baseUrl) throw Error("Unsupported LLM provider URL.");
  return createGeminiPlanner({ name, apiKey, model, timeoutMs,
    request: async (_url, init, context) => {
      const signal = init.signal;
      const checkDeadline = () => { context?.checkDeadline?.(); signal.throwIfAborted(); };
      checkDeadline();
      const input = JSON.parse(init.body);
      const response = await abortable(fetchImpl(`${baseUrl}/chat/completions`, {
        ...init,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model,
          messages: [{ role: "user", content: input.contents[0].parts[0].text }],
          [spec.tokenParameter]: input.generationConfig.maxOutputTokens,
          response_format: { type: "json_object" }, stream: false,
        }),
      }), signal).catch(() => { signal.throwIfAborted(); throw Object.assign(new Error("Network failure"), { llmNetwork: true }); });
      checkDeadline();
      if (!response.ok || !response.body) return response;
      // Bound the original HTTP payload before decoding the compatible envelope.
      const reader = response.body.getReader();
      const cancelReader = () => { void reader.cancel().catch(() => {}); };
      signal.addEventListener("abort", cancelReader, { once: true });
      const chunks = []; let size = 0;
      try {
        while (true) {
          checkDeadline();
          const { done, value } = await abortable(reader.read(), signal).catch(() => { signal.throwIfAborted(); throw Object.assign(new Error("Network read failure"), { llmNetwork: true }); });
          checkDeadline();
          if (done) break;
          size += value.byteLength;
          if (size > 1_000_000) { await reader.cancel(); throw Error("Response size limit"); }
          chunks.push(Buffer.from(value));
        }
      } finally { signal.removeEventListener("abort", cancelReader); }
      checkDeadline();
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) return new Response("");
      const result = JSON.parse(raw);
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: result.choices?.[0]?.message?.content ?? "" }] } }] }));
    },
  });
}
