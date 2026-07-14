import { type FunctionDeclaration, Type } from "@google/genai";
import { createAdminClient } from "@/lib/supabase";

// --- Tool schemas exposed to the model (Gemini function calling) -----------

export const toolDeclarations: FunctionDeclaration[] = [
  {
    name: "web_search",
    description:
      "Search Wikipedia for factual information. Returns the top matching articles with short excerpts. Use this to look things up before answering or saving.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "The search query" },
      },
      required: ["query"],
    },
  },
  {
    name: "save_item",
    description:
      "Save a finding, note, or task to the user's persistent workspace. Call this once per item you want to keep.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Short title for the item" },
        content: {
          type: Type.STRING,
          description: "The content or summary to store",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "list_items",
    description: "List everything currently saved in the user's workspace.",
    // no parameters
  },
];

// --- Tool executors --------------------------------------------------------

type ToolArgs = Record<string, unknown>;

async function webSearch(args: ToolArgs) {
  const query = String(args.query ?? "").trim();
  if (!query) return { error: "query is required" };
  const url = `https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(
    query,
  )}&limit=3`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "ai-agent-portfolio/1.0 (demo)" },
    });
    if (!res.ok) return { error: `search failed: HTTP ${res.status}` };
    const data = (await res.json()) as {
      pages?: { title: string; description?: string; excerpt?: string }[];
    };
    const results = (data.pages ?? []).map((p) => ({
      title: p.title,
      description: p.description ?? "",
      excerpt: (p.excerpt ?? "").replace(/<[^>]+>/g, ""),
    }));
    return { results };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

async function saveItem(args: ToolArgs, sessionId: string) {
  const title = String(args.title ?? "").trim();
  const content = String(args.content ?? "").trim();
  if (!title) return { error: "title is required" };
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("items")
    .insert({ session_id: sessionId, title, content })
    .select("id, title")
    .single();
  if (error) return { error: error.message };
  return { saved: data };
}

async function listItems(sessionId: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("items")
    .select("id, title, content, created_at")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false });
  if (error) return { error: error.message };
  return { items: data ?? [] };
}

export async function executeTool(
  name: string,
  args: ToolArgs,
  sessionId: string,
): Promise<unknown> {
  switch (name) {
    case "web_search":
      return webSearch(args);
    case "save_item":
      return saveItem(args, sessionId);
    case "list_items":
      return listItems(sessionId);
    default:
      return { error: `unknown tool: ${name}` };
  }
}
