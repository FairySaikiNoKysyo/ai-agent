import { GoogleGenAI, type Content, type Part } from "@google/genai";
import { toolDeclarations, executeTool } from "@/lib/tools";

// LLM is isolated here — swapping Gemini for Claude (claude-opus-4-8) or
// OpenAI means changing the client below; the agent loop is provider-agnostic.
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const MAX_STEPS = 8;

const SYSTEM_INSTRUCTION = `You are an autonomous research assistant with tools.
Break the user's request into steps and use the tools to accomplish it:
- web_search: look up facts on Wikipedia.
- save_item: persist a finding/note/task to the user's workspace.
- list_items: review what's already saved.
Only claim you saved something if save_item actually succeeded.
When the task is complete, reply with a short, clear summary of what you did and found. Do not pad the answer.`;

export type AgentEvent =
  | { type: "user"; text: string }
  | { type: "tool_call"; name: string; args: Record<string, unknown> }
  | { type: "observation"; name: string; result: unknown }
  | { type: "final"; text: string }
  | { type: "error"; message: string };

export async function* runAgent(
  message: string,
  sessionId: string,
): AsyncGenerator<AgentEvent> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const contents: Content[] = [{ role: "user", parts: [{ text: message }] }];

  for (let step = 0; step < MAX_STEPS; step++) {
    const res = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [{ functionDeclarations: toolDeclarations }],
      },
    });

    const calls = res.functionCalls ?? [];

    // No tool calls → the model is done; emit its final text.
    if (calls.length === 0) {
      yield { type: "final", text: res.text ?? "(no answer)" };
      return;
    }

    // Record the model's tool-call turn, then run each tool.
    contents.push({
      role: "model",
      parts: calls.map(
        (c): Part => ({ functionCall: { name: c.name, args: c.args } }),
      ),
    });

    const responseParts: Part[] = [];
    for (const call of calls) {
      const name = call.name ?? "";
      const args = (call.args ?? {}) as Record<string, unknown>;
      yield { type: "tool_call", name, args };

      const result = await executeTool(name, args, sessionId);
      yield { type: "observation", name, result };

      responseParts.push({
        functionResponse: { name, response: { result } },
      });
    }
    contents.push({ role: "user", parts: responseParts });
  }

  yield {
    type: "final",
    text: "I reached the step limit before finishing. Try narrowing the request.",
  };
}
