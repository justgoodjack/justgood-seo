// One place that decides which AI does what.
// Gemini (free) searches and reads sources. If ANTHROPIC_API_KEY is set, Claude does the writing and the judging.
import Anthropic from "@anthropic-ai/sdk";
import { generate, parseJson } from "./gemini";

export type Task = "write" | "judge" | "light";
const MODEL = () => process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
export const usesClaude = () => !!process.env.ANTHROPIC_API_KEY;
export const writerName = () => (usesClaude() ? MODEL() : process.env.GEMINI_MODEL || "Gemini (free, newest flash)");

let client: Anthropic | null = null;
let lastFallback = "";
/** Why Claude was skipped the last time, or "" if it was not. Shown on the draft so a silent downgrade is never hidden. */
export const fallbackReason = () => lastFallback;

export async function ask(o: { task: Task; system?: string; prompt: string; json?: boolean; temperature?: number }): Promise<string> {
  if (usesClaude() && o.task !== "light") {
    try {
      client ??= new Anthropic({ timeout: 110_000, maxRetries: 1 });
      const res = await client.messages.create({
        model: MODEL(), max_tokens: 16000,
        ...(o.system ? { system: o.system } : {}),
        output_config: { effort: o.task === "write" ? "medium" : "low" },
        messages: [{ role: "user", content: o.prompt }],
      });
      const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
      if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens" || !text) throw new Error(`no usable answer (${res.stop_reason})`);
      lastFallback = "";
      return text;
    } catch (e) {
      lastFallback = `Claude was not used: ${(e as Error).message.slice(0, 140)}`;
    }
  }
  return (await generate({ system: o.system, prompt: o.prompt, json: o.json, temperature: o.temperature ?? 0.5 })).text;
}

/** Ask for JSON and read it, ignoring any text around it. */
export async function askJson<T>(o: Parameters<typeof ask>[0]): Promise<T> {
  const t = (await ask({ ...o, json: true })).trim();
  const start = Math.min(...["{", "["].map((c) => t.indexOf(c)).filter((i) => i >= 0));
  const end = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  if (!Number.isFinite(start) || end < start) throw new Error("The AI did not return a readable answer.");
  return parseJson<T>(t.slice(start, end + 1));
}
