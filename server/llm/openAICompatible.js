import { createGeminiPlanner } from "./geminiPlanner.js";
import { providerSpecs } from "./config.js";

// Share parsing, bounded reads, Zod validation and correction retries with Gemini.
export function createOpenAICompatibleClient({ name, baseUrl, apiKey, model, fetchImpl = fetch, timeoutMs = 12000 }) {
  const spec = providerSpecs[name];
  if (!spec || baseUrl !== spec.baseUrl) throw Error("Unsupported LLM provider URL.");
  return createGeminiPlanner({ name, apiKey, model, timeoutMs,
    request: async (_url, init) => {
      const input = JSON.parse(init.body);
      const response = await fetchImpl(`${baseUrl}/chat/completions`, {
        ...init,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model,
          messages: [{ role: "user", content: input.contents[0].parts[0].text }],
          [spec.tokenParameter]: input.generationConfig.maxOutputTokens,
          response_format: { type: "json_object" }, stream: false,
        }),
      }).catch(() => { throw Object.assign(new Error("Network failure"), { llmNetwork: true }); });
      if (!response.ok || !response.body) return response;
      // Bound the original HTTP payload before decoding the compatible envelope.
      const reader = response.body.getReader();
      const chunks = []; let size = 0;
      while (true) {
        const { done, value } = await reader.read().catch(() => { throw Object.assign(new Error("Network read failure"), { llmNetwork: true }); });
        if (done) break;
        size += value.byteLength;
        if (size > 1_000_000) { await reader.cancel(); throw Error("Response size limit"); }
        chunks.push(Buffer.from(value));
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) return new Response("");
      const result = JSON.parse(raw);
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: result.choices?.[0]?.message?.content ?? "" }] } }] }));
    },
  });
}
