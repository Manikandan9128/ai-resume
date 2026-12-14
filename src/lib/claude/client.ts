import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { getEnv, requireEnv } from "@/lib/env";

let _c: Anthropic | null = null;
export function claude() {
  const { ANTHROPIC_API_KEY } = requireEnv("ANTHROPIC_API_KEY");
  return (_c ??= new Anthropic({ apiKey: ANTHROPIC_API_KEY, maxRetries: 4 }));
}
export const model = () => getEnv("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";

/**
 * Structured output via forced tool call. Validates with zod; one repair retry on validation failure.
 */
export async function structured<T extends z.ZodTypeAny>(opts: {
  system: string;
  user: string;
  toolName: string;
  schema: T;
  maxTokens?: number;
}): Promise<z.infer<T>> {
  const input_schema = z.toJSONSchema(opts.schema) as Anthropic.Tool.InputSchema;
  let userText = opts.user;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const msg = await claude().messages.create({
      model: model(),
      max_tokens: opts.maxTokens ?? 4096,
      system: opts.system,
      tools: [{ name: opts.toolName, description: "Return the structured result.", input_schema }],
      tool_choice: { type: "tool", name: opts.toolName },
      messages: [{ role: "user", content: userText }],
    });
    const block = msg.content.find((b) => b.type === "tool_use");
    if (!block || block.type !== "tool_use") { lastErr = new Error("No tool output"); continue; }
    const parsed = opts.schema.safeParse(block.input);
    if (parsed.success) return parsed.data;
    lastErr = parsed.error;
    userText = `${opts.user}\n\nYour previous output failed validation: ${parsed.error.message.slice(0, 800)}\nReturn a corrected result.`;
  }
  throw lastErr instanceof Error ? lastErr : new Error("Claude output invalid");
}
