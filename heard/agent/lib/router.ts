import type {
  LanguageModelV4,
  LanguageModelV4GenerateResult,
  LanguageModelV4Prompt,
  LanguageModelV4StreamPart,
  LanguageModelV4ToolCall,
} from "@ai-sdk/provider";
import { randomUUID } from "node:crypto";
import { looksLikeCSV } from "./input.ts";
import { publicRequest } from "./audience.ts";

function call(toolName: string, data: object): LanguageModelV4ToolCall {
  return {
    type: "tool-call",
    toolCallId: randomUUID(),
    toolName,
    input: JSON.stringify(data),
  };
}

// This local AI SDK provider deliberately has a small grammar. Only a typed tool can
// supply the next reply. Never let past evidence or a model author a public response.
export function route(message: string, file?: string) {
  const command = message.trim();
  const view = /^view ([0-9a-f]{32})$/i.exec(command);
  if (view) return call("town_hall", { receipt: view[1].toLowerCase() });
  const pasted = message.replace(/^csv[ \t]*\r?\n/i, "");
  if (file !== undefined || looksLikeCSV(pasted))
    return call("hr_review", { command: "import", csv: file ?? pasted });
  const labels = message.match(/^Attached file .*$/gm) ?? [];
  if (labels.length) {
    if (publicRequest(message.replace(/^Attached file .*$/gm, "")))
      return call("town_hall", {});
    const match =
      /^Attached file (\/workspace\/\.eve\/attachments\/[a-f0-9]+\/[^\/\\\r\n]+\.(?:csv|xlsx)) \([^)]+\)$/i.exec(
        labels[0]!,
      );
    if (!match || labels.length !== 1)
      return "Attach one CSV or XLSX at a time.";
    return call("hr_review", { command: "import", attachment: match[1] });
  }
  if (publicRequest(command)) return call("town_hall", {});
  if (/^delete survey$/i.test(command)) return call("delete_survey", {});
  if (
    /^(?:guide|how (?:do|should) i (?:handle|review|triage) (?:sensitive|urgent|flagged) (?:responses|comments|issues)\??)$/i.test(
      command,
    )
  )
    return call("eve__skill", { name: "triage" });
  const quote = /^(?:approve )?quote (r\d{4,5})$/i.exec(command);
  if (quote) return call("approve_quote", { id: quote[1].toUpperCase() });
  const preview =
    /^(?:draft|preview)(?: ([a-z, -]+?))?(?: for (?:(site|department) )?([^|]{1,80}))?$/i.exec(
      command,
    );
  if (preview)
    return call("preview", {
      topics: preview[1]?.trim() || "",
      ...(preview[3]
        ? {
            group: { axis: preview[2]?.toLowerCase(), name: preview[3].trim() },
          }
        : {}),
    });
  const approval = /^finalize ([0-9a-f]{16})$/i.exec(command);
  if (approval) return call("finalize", { version: approval[1].toLowerCase() });
  const question = command
    .toLowerCase()
    .replace(/[?.!]$/, "")
    .trim();
  if (
    /^(what (needs|requires) (my )?(attention|review)|(?:please )?(?:show|list)(?: me)? (?:the )?(?:private |flagged |sensitive )?(?:queue|review|comments for review)|any urgent concerns)$/.test(
      question,
    )
  )
    return call("hr_review", { command: "review" });
  const inspect =
    /^(?:why (?:is|was) |(?:please )?(?:show|inspect|explain)(?: me)? )(r\d{4,5})(?: (?:included|flagged|grouped))?$/.exec(
      question,
    );
  if (inspect) return call("hr_review", { command: "inspect " + inspect[1] });
  const subject =
    /^(?:what did (?:people|employees) say about|how many (?:mentioned|responses mention)|show evidence for) ([a-z]+)$/.exec(
      question,
    );
  if (subject) {
    const aliases: Record<string, string> = {
      salary: "pay",
      bus: "transport",
      canteen: "meals",
      appraisals: "ratings",
    };
    return call("hr_review", {
      command: "evidence " + (aliases[subject[1]] ?? subject[1]),
    });
  }
  return call("hr_review", {
    command: command.length <= 800 ? command : "help",
  });
}

function answer(
  prompt: LanguageModelV4Prompt,
): string | LanguageModelV4ToolCall {
  const last = prompt.at(-1);
  if (last?.role === "tool") {
    const p = last.content.at(-1);
    if (p?.type === "tool-result") {
      const out = p.output;
      if (p.toolName === "eve__skill" && "value" in out) {
        const guide = (
          typeof out.value === "string" ? out.value : JSON.stringify(out.value)
        )
          ?.replaceAll("\\n", "\n")
          .match(/<!-- checklist -->([\s\S]*?)<!-- end-checklist -->/)?.[1]
          ?.trim();
        return call("hr_review", {
          command: "help",
          guide:
            guide ||
            "Use next to check each sensitive response. Leave unresolved readings private.",
        });
      }
      if (out.type === "execution-denied" && p.toolName === "delete_survey")
        return "Deletion cancelled. Nothing changed.";
      if (
        (out.type === "text" || out.type === "json") &&
        typeof out.value === "string"
      )
        return out.value;
      if (out.type === "execution-denied" || p.toolName === "finalize")
        return "No new approval. Nothing released.";
    }
    return "Request could not be completed. Use status or help.";
  }
  if (last?.role !== "user") return "Type help to start.";
  const files = last.content.filter((p) => p.type === "file");
  const text = last.content
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("\n");
  if (
    !files.length &&
    /^(?:hi|hello|help|what can you do\??)$/i.test(text.trim())
  ) {
    // Eve supplies the authored guide as a system instruction. Never read it from survey text.
    const guide = prompt
      .filter((p) => p.role === "system")
      .map((p) => p.content)
      .join("\n")
      .match(/<!-- heard-guide -->([\s\S]*?)<!-- \/heard-guide -->/)?.[1];
    if (guide)
      return call("hr_review", { command: "help", guide: guide.trim() });
  }
  if (files.length && publicRequest(text)) return call("town_hall", {});
  if (files.length) {
    const f = files[0];
    if (
      files.length !== 1 ||
      !(f.mediaType.startsWith("text/") || f.filename?.endsWith(".csv"))
    )
      return "Attach one UTF-8 CSV or use load filename.csv.";
    if (f.data.type === "text") return route(text, f.data.text);
    if (f.data.type === "data")
      return route(
        text,
        Buffer.from(f.data.data as string, "base64").toString("utf8"),
      );
    return "Use a local file in fixtures/ or paste CSV. Remote links are unsupported.";
  }
  return route(text);
}

function generate(
  prompt: LanguageModelV4Prompt,
): LanguageModelV4GenerateResult {
  const part = answer(prompt);
  return {
    content: [typeof part === "string" ? { type: "text", text: part } : part],
    finishReason: {
      unified: typeof part === "string" ? "stop" : "tool-calls",
      raw: undefined,
    },
    usage: {
      inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 0, text: 0, reasoning: 0 },
    },
    warnings: [],
  };
}

export const controller: LanguageModelV4 = {
  specificationVersion: "v4",
  provider: "heard",
  modelId: "private-review",
  supportedUrls: {},
  async doGenerate({ prompt }) {
    return generate(prompt);
  },
  async doStream({ prompt }) {
    const result = generate(prompt);
    return {
      stream: new ReadableStream<LanguageModelV4StreamPart>({
        start(s) {
          s.enqueue({ type: "stream-start", warnings: [] });
          for (const p of result.content) {
            if (p.type === "tool-call") s.enqueue(p);
            if (p.type === "text") {
              s.enqueue({ type: "text-start", id: "reply" });
              s.enqueue({ type: "text-delta", id: "reply", delta: p.text });
              s.enqueue({ type: "text-end", id: "reply" });
            }
          }
          s.enqueue({
            type: "finish",
            usage: result.usage,
            finishReason: result.finishReason,
          });
          s.close();
        },
      }),
    };
  },
};
