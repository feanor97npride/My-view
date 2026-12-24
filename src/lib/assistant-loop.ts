// The conversation loop with the model: calls it, answers its tool requests and stops at a limit.
// The model call is injected so scripts/test-assistant.ts can run the loop without a network.
export type TextBlock = { type: "text"; text: string };
export type ToolUseBlock = { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };
export type ModelReply = { content?: (TextBlock | ToolUseBlock)[]; stop_reason?: string };
export type LoopMessage = { role: "user" | "assistant"; content: unknown };

export const MAX_TOOL_ROUNDS = 4;

export async function runAssistantLoop(opts: {
  messages: LoopMessage[];
  callModel: (messages: LoopMessage[], allowTools: boolean) => Promise<ModelReply>;
  runTool: (tool: ToolUseBlock) => Promise<string>;
}): Promise<{ text: string; incomplete: boolean }> {
  const messages = [...opts.messages];
  for (let round = 0; ; round++) {
    // After the last round the model must answer in text, telling what is still missing.
    const allowTools = round < MAX_TOOL_ROUNDS;
    const data = await opts.callModel(messages, allowTools);
    const blocks = data.content ?? [];
    const text = blocks.filter((b): b is TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
    const toolUses = blocks.filter((b): b is ToolUseBlock => b.type === "tool_use");

    // Tool inputs are only complete when the model stopped to use a tool (not when it was cut off).
    if (!allowTools || data.stop_reason !== "tool_use" || toolUses.length === 0) {
      return { text, incomplete: !allowTools || (data.stop_reason !== undefined && data.stop_reason !== "end_turn" && data.stop_reason !== "stop_sequence") };
    }

    const results = [];
    for (const tu of toolUses) {
      try {
        results.push({ type: "tool_result", tool_use_id: tu.id, content: await opts.runTool(tu) });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erro ao executar ação";
        results.push({ type: "tool_result", tool_use_id: tu.id, is_error: true, content: JSON.stringify({ error: message }) });
      }
    }
    messages.push({ role: "assistant", content: blocks }, { role: "user", content: results });
  }
}
