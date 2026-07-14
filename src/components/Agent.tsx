"use client";

import { useEffect, useRef, useState } from "react";

type AgentEvent =
  | { type: "user"; text: string }
  | { type: "tool_call"; name: string; args: Record<string, unknown> }
  | { type: "observation"; name: string; result: unknown }
  | { type: "final"; text: string }
  | { type: "error"; message: string };

const EXAMPLES = [
  "Research the 3 most popular JavaScript testing frameworks and save each as a note with a one-line summary.",
  "What is Retrieval-Augmented Generation? Save a short explanation to my workspace.",
  "List everything saved in my workspace.",
];

export default function Agent() {
  const [input, setInput] = useState("");
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [running, setRunning] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events]);

  async function run(message: string) {
    const q = message.trim();
    if (!q || running) return;
    setEvents((e) => [...e, { type: "user", text: q }]);
    setInput("");
    setRunning(true);

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          setEvents((e) => [...e, JSON.parse(line) as AgentEvent]);
        }
      }
    } catch (e) {
      setEvents((ev) => [
        ...ev,
        { type: "error", message: (e as Error).message },
      ]);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col p-6">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">AI Research Agent</h1>
        <p className="text-sm text-gray-500">
          Give it a task. Watch it plan, call tools (Wikipedia search + a
          persistent workspace), and report back.
        </p>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto">
        {events.length === 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
              Try
            </p>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => run(ex)}
                className="block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm text-gray-700 hover:border-gray-400"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {events.map((ev, i) => (
          <EventRow key={i} ev={ev} />
        ))}
        {running && (
          <p className="text-sm text-gray-400">● agent working…</p>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(input);
        }}
        className="mt-4 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Give the agent a task…"
          className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm focus:border-gray-900 focus:outline-none"
        />
        <button
          type="submit"
          disabled={running || !input.trim()}
          className="rounded-full bg-gray-900 px-5 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
        >
          Run
        </button>
      </form>
    </div>
  );
}

function EventRow({ ev }: { ev: AgentEvent }) {
  switch (ev.type) {
    case "user":
      return (
        <div className="text-right">
          <span className="inline-block rounded-2xl bg-gray-900 px-4 py-2 text-sm text-white">
            {ev.text}
          </span>
        </div>
      );
    case "tool_call":
      return (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm">
          <span className="font-medium text-blue-800">→ {ev.name}</span>
          <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-xs text-blue-700">
            {JSON.stringify(ev.args)}
          </pre>
        </div>
      );
    case "observation":
      return (
        <details className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
          <summary className="cursor-pointer text-gray-600">
            ← {ev.name} result
          </summary>
          <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-xs text-gray-600">
            {JSON.stringify(ev.result, null, 2)}
          </pre>
        </details>
      );
    case "final":
      return (
        <div className="rounded-2xl bg-green-50 px-4 py-3 text-sm whitespace-pre-wrap text-green-900">
          {ev.text}
        </div>
      );
    case "error":
      return (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          ⚠️ {ev.message}
        </div>
      );
  }
}
