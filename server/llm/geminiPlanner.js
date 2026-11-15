import { retrySeconds } from "../../shared/retryAfter.js";
import { extractJson } from "../extractJson.js";
import { buildTripPrompt, buildOptionsPrompt } from "../prompt.js";
import { parseOptions } from "../../shared/optionsSchema.js";
import { validateGeneratedPlan } from "../planSchema.js";
import { abortable } from "./abortable.js";
export function createGeminiPlanner({
  apiKey = undefined,
  getApiKey = () => apiKey,
  model: geminiModel,
  fetchImpl = fetch,
  timeoutMs = 12000,
  name = "gemini",
  request = undefined,
}) {
  return {
    name,
    generate: async function generate(tripDetails, isOptions, context = {}) {
      const apiKey = getApiKey();
      const signal = context.signal ?? AbortSignal.timeout(timeoutMs);
      const checkDeadline = () => { context.checkDeadline?.(); signal.throwIfAborted(); };
      let retryAfter;
      if (!apiKey) {
        return {
          status: 500,
          body: {
            error: "GEMINI_API_KEY is not configured.",
          },
          retryAfter: retryAfter,
        };
      }
      try {
        const url = new URL(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`,
        );
        const planResponseSchema = {
          type: "OBJECT",
          properties: {
            title: {
              type: "STRING",
            },
            currency: {
              type: "STRING",
            },
            days: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  label: {
                    type: "STRING",
                  },
                  stops: {
                    type: "ARRAY",
                    items: {
                      type: "OBJECT",
                      properties: {
                        title: {
                          type: "STRING",
                        },
                        category: {
                          type: "STRING",
                          enum: [
                            "food",
                            "sight",
                            "activity",
                            "transport",
                            "stay",
                            "other",
                          ],
                        },
                        estCost: {
                          type: "NUMBER",
                        },
                        description: {
                          type: "STRING",
                        },
                        location: {
                          type: "STRING",
                        },
                        time: {
                          type: "STRING",
                        },
                      },
                      required: ["title", "category", "estCost"],
                    },
                  },
                },
                required: ["label", "stops"],
              },
            },
            packingList: {
              type: "ARRAY",
              items: {
                type: "STRING",
              },
            },
          },
          required: ["title", "currency", "days", "packingList"],
        };
        let returnedDays;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          checkDeadline();
          const send = request ?? ((url, init) => fetchImpl(url, init).catch(() => { throw Object.assign(new Error("Network failure"), { llmNetwork: true }); }));
          const response = await abortable(send(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text:
                        (context.prompt ?? (isOptions
                          ? buildOptionsPrompt(tripDetails)
                          : buildTripPrompt(tripDetails))) +
                        "\nJSON only." +
                        (attempt
                          ? context.prompt
                            ? "\nCorrection: return the complete valid JSON object with every requested field."
                            : isOptions
                            ? "\nCorrection: return the complete valid options object in the requested currency, with all three option groups."
                            : `\nCorrection: you returned ${returnedDays} days; return exactly ${tripDetails.days} day objects.`
                          : ""),
                    },
                  ],
                },
              ],
              generationConfig: {
                maxOutputTokens: context.maxTokens ?? 16384,
                responseMimeType: "application/json",
                ...(isOptions || context.prompt
                  ? {}
                  : {
                      responseSchema: planResponseSchema,
                    }),
              },
            }),
            signal,
          }, context), signal);
          checkDeadline();
          if (!response.ok) {
            // Keep provider payloads and credentials out of browser errors and logs.
            console.error("LLM API rejected request", {
              status: response.status,
              provider: name,
            });
            const messages = {
              400: "Gemini rejected the request. Check the server API key and model configuration.",
              401: "Gemini authentication failed. Check GEMINI_API_KEY on the server.",
              403: "Gemini access denied. Check the API key permissions and project configuration.",
              404: "Configured LLM model is unavailable. Check the server model configuration.",
              429: "Gemini quota or rate limit reached. Check your Google AI quota and billing, then try again.",
            };
            if (response.status === 429)
              retryAfter = String(retrySeconds(response));
            return {
              failure: [401, 403].includes(response.status) ? "configuration" : response.status === 429 || response.status >= 500 ? "retryable" : "terminal",
              status: response.status === 429 ? 429 : 502,
              body: {
                error:
                  messages[response.status] ??
                  "Gemini is temporarily unavailable. Please try again later.",
              },
              retryAfter: retryAfter,
            };
          }

          // Bound the upstream body before parsing or scanning model output.
          if (!response.body) return { status: 502, failure: "retryable", body: { error: "Trip plan generation failed." } };
          const reader = response.body.getReader();
          const cancelReader = () => { void reader.cancel().catch(() => {}); };
          signal.addEventListener("abort", cancelReader, { once: true });
          const chunks = [];
          let size = 0;
          try {
            while (true) {
              checkDeadline();
              const { done, value } = await abortable(reader.read(), signal).catch(error => {
                checkDeadline();
                throw Object.assign(new Error("Network read failure"), { llmNetwork: true });
              });
              checkDeadline();
              if (done) break;
              size += value.byteLength;
              if (size > 1_000_000) {
                await reader.cancel();
                return {
                  status: 502,
                  body: {
                    error: "Gemini response exceeded the size limit.",
                  },
                  retryAfter: retryAfter,
                };
              }
              chunks.push(Buffer.from(value));
            }
          } finally { signal.removeEventListener("abort", cancelReader); }
          checkDeadline();
          const raw = Buffer.concat(chunks).toString("utf8");
          if (!raw.trim()) return { status: 502, failure: "retryable", body: { error: "Trip plan generation failed." } };
          const result = JSON.parse(raw);
          const generatedText = result.candidates?.[0]?.content?.parts
            ?.map((part) => part.text ?? "")
            .join("")
            .trim();
          if (!generatedText) {
            if (attempt === 0) continue;
            return {
              status: 502,
              failure: "retryable",
              body: {
                error: "Gemini returned an empty response.",
              },
              retryAfter: retryAfter,
            };
          }
          const plan = extractJson(generatedText);
          if (!plan) {
            if (attempt === 0) continue;
            return {
              status: 502,
              body: {
                error:
                  "Gemini response did not contain a valid JSON itinerary.",
              },
              retryAfter: retryAfter,
            };
          }
          if (context.validate) {
            try { return { status: 200, body: context.validate(plan) }; }
            catch { if (attempt === 0) continue; return { status: 502, body: { error: "Trip plan generation failed." } }; }
          }
          if (isOptions) {
            const parsed = parseOptions(plan, { aiGenerated: true });
            if (
              (!parsed.success ||
                parsed.data.currency !== tripDetails.currency) &&
              attempt === 0
            )
              continue;
            if (
              !parsed.success ||
              parsed.data.currency !== tripDetails.currency
            ) {
              return {
                status: 502,
                body: {
                  error: "Gemini returned invalid options.",
                },
                retryAfter: retryAfter,
              };
            }
            return {
              status: 200,
              body: parsed.data,
              retryAfter: retryAfter,
            };
          }
          returnedDays = plan.days?.length;
          if (
            Array.isArray(plan.days) &&
            plan.days.length > 0 &&
            plan.days.length !== tripDetails.days &&
            attempt === 0
          )
            continue;
          const validated = validateGeneratedPlan(plan, tripDetails);
          if (!validated.success) {
            return {
              status: 502,
              body: {
                error:
                  "Gemini returned an invalid itinerary shape, currency, or day count.",
              },
              retryAfter: retryAfter,
            };
          }
          return {
            status: 200,
            body: validated.data,
            retryAfter: retryAfter,
          };
        }
      } catch (error) {
        if (error?.name === "TimeoutError" || error?.name === "AbortError") {
          return {
            failure: "retryable",
            status: 504,
            body: {
              error: "Gemini API request timed out.",
            },
            retryAfter: retryAfter,
          };
        }
        console.error(
          "Trip plan generation failed:",
          "Upstream request or response failure",
        );
        return {
          failure: error?.llmNetwork ? "retryable" : "terminal",
          status: 502,
          body: {
            error: "Trip plan generation failed.",
          },
          retryAfter: retryAfter,
        };
      }
    },
  };
}
