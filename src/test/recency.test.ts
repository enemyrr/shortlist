import { describe, it, expect } from "bun:test";
import { createPrepareStep } from "../integrations/prepare-step";
import { HybridSearch } from "../search/hybrid";
import type { ToolDescription } from "../search/types";

const TOOLS: ToolDescription[] = [
  { name: "deployApp", text: "Deploy the application to production" },
  { name: "sendSlack", text: "Send a message to Slack" },
  { name: "queryDB", text: "Query the database" },
  { name: "sendEmail", text: "Send an email" },
  { name: "createIssue", text: "Create a new issue" },
];

const engine = new HybridSearch(TOOLS);
const toolNames = TOOLS.map((t) => t.name);

// A step carries the tools it called plus the assistant text. We set `text` so
// extractQuery uses it as the next-step query (rather than appending the prior
// step's tool names) — that isolates recency from query-driven selection.
const step = (toolNamesUsed: string[], text = "") => ({
  toolCalls: toolNamesUsed.map((toolName, i) => ({ toolName, toolCallId: String(i), args: {} })),
  toolResults: [],
  text,
  finishReason: toolNamesUsed.length > 0 ? "tool-calls" : "stop",
  usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
  warnings: [],
  request: {},
  response: { messages: [] },
});

describe("prepareStep recency stickiness (item C)", () => {
  it("default (recentToolBoost 0) does not retain previously-used tools", async () => {
    const fn = createPrepareStep(engine, toolNames, { maxTools: 2 });
    const result = await fn({
      messages: [{ role: "user" as const, content: "send a slack message" }],
      steps: [step(["deployApp"], "send a slack message")],
      stepNumber: 1,
    } as any);

    expect(result?.activeTools).toContain("sendSlack");
    expect(result?.activeTools).not.toContain("deployApp");
    expect(result?.activeTools?.length).toBeLessThanOrEqual(2);
  });

  it("retains a recently-used tool when recentToolBoost > 0", async () => {
    const fn = createPrepareStep(engine, toolNames, { maxTools: 2, recentToolBoost: 3 });
    const result = await fn({
      messages: [{ role: "user" as const, content: "send a slack message" }],
      steps: [step(["deployApp"], "send a slack message")],
      stepNumber: 1,
    } as any);

    expect(result?.activeTools).toContain("sendSlack"); // from the query
    expect(result?.activeTools).toContain("deployApp"); // retained via recency
  });

  it("recentToolWindow limits how far back recency looks", async () => {
    const fn = createPrepareStep(engine, toolNames, {
      maxTools: 2,
      recentToolBoost: 3,
      recentToolWindow: 1,
    });
    const result = await fn({
      messages: [{ role: "user" as const, content: "send a slack message" }],
      steps: [
        step(["queryDB"]), // older than the window
        step(["deployApp"], "send a slack message"),
      ],
      stepNumber: 2,
    } as any);

    expect(result?.activeTools).toContain("deployApp"); // within window
    expect(result?.activeTools).not.toContain("queryDB"); // outside window
  });

  it("recentToolBoost caps how many recent tools are retained (newest first)", async () => {
    const fn = createPrepareStep(engine, toolNames, {
      maxTools: 1,
      recentToolBoost: 1,
      recentToolWindow: 5,
    });
    const result = await fn({
      messages: [{ role: "user" as const, content: "create an issue" }],
      steps: [
        step(["queryDB"]),
        step(["sendEmail"]),
        step(["deployApp"], "create an issue"),
      ],
      stepNumber: 3,
    } as any);

    // Only the single newest used tool (deployApp) is retained.
    expect(result?.activeTools).toContain("deployApp");
    expect(result?.activeTools).not.toContain("sendEmail");
    expect(result?.activeTools).not.toContain("queryDB");
  });

  it("ignores recently-used names that aren't in the index", async () => {
    const fn = createPrepareStep(engine, toolNames, { maxTools: 2, recentToolBoost: 3 });
    const result = await fn({
      messages: [{ role: "user" as const, content: "send a slack message" }],
      steps: [step(["someExternalTool"], "send a slack message")],
      stepNumber: 1,
    } as any);

    expect(result?.activeTools).not.toContain("someExternalTool");
    expect(result?.activeTools).toContain("sendSlack");
  });

  it("still escalates to all tools after two consecutive failures (recency does not interfere)", async () => {
    const fn = createPrepareStep(engine, toolNames, { maxTools: 2, recentToolBoost: 3 });
    const result = await fn({
      messages: [{ role: "user" as const, content: "deploy the app" }],
      steps: [step([]), step([])], // two empty (failed) steps
      stepNumber: 2,
    } as any);

    expect(result?.activeTools?.length).toBe(toolNames.length);
  });
});
