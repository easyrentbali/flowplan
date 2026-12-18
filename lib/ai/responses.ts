// OpenAI Responses wire format. No provider-specific endpoint guessing and
// no replay of a stream that may already have consumed provider budget.
import { AI_MESSAGES, AiError, sseEvents } from "./transport";
import { redactSecrets } from "./redact";
import { reasoningEffortValue } from "./features";
import type { AiConfig, ChatInput, TokenUsage } from "./providers";

export function responsesBody(config: AiConfig, input: ChatInput, maxTokens: number) {
  const effort = reasoningEffortValue(config.reasoningEffort);
  return {
    model: config.model, stream: true, store: false, max_output_tokens: maxTokens,
    ...(input.system ? { instructions: input.system } : {}),
    input: input.messages.map((message) => ({ role: message.role, content: [
      { type: message.role === "assistant" ? "output_text" : "input_text", text: message.content },
      ...(message.role === "user" ? (message.images || []).map((image) => ({ type: "input_image", image_url: `data:${image.mime};base64,${image.data}` })) : []),
    ] })),
    ...(effort ? { reasoning: { effort } } : {}),
    ...(input.temperature === undefined ? {} : { temperature: input.temperature }),
  };
}

export async function* responsesPieces(config: AiConfig, body: AsyncIterable<Buffer>, usage: TokenUsage = {}): AsyncGenerator<string> {
  const fail = (message: unknown): never => {
    const clean = redactSecrets(typeof message === "string" ? message : "", [config.apiKey]).replace(/\s+/g, " ").slice(0, 300);
    throw new AiError(502, clean || AI_MESSAGES.garbled);
  };
  for await (const { event, data: raw } of sseEvents(body, 8 * 1024 * 1024)) {
    let data;
    try { data = JSON.parse(raw); } catch { fail("Invalid Responses stream."); }
    const type = data.type || event;
    if (type === "error" || type === "response.failed" || type === "response.incomplete" || data.error)
      fail(data.error?.message || data.response?.error?.message || "The Responses request did not complete.");
    if (type === "response.output_text.delta" && typeof data.delta === "string") yield data.delta;
    if (type === "response.completed") {
      if (data.response?.status && data.response.status !== "completed") fail("The Responses request did not complete.");
      for (const [from, to] of [["input_tokens", "input"], ["output_tokens", "output"]] as const) {
        const n = data.response?.usage?.[from];
        if (typeof n === "number" && Number.isFinite(n) && n >= 0) usage[to] = Math.round(n);
      }
      return;
    }
  }
  fail("The Responses stream ended before completion.");
}
