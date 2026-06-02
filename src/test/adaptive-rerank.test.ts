import { describe, it, expect } from "bun:test";
import { MockLanguageModelV3 } from "ai/test";
import { tool, jsonSchema } from "ai";
import { createToolIndex } from "../tool-index";

function makeTool(description: string) {
  return tool({
    description,
    inputSchema: jsonSchema<{ input: string }>({
      type: "object",
      properties: { input: { type: "string" } },
      required: ["input"],
    }),
    execute: async () => ({ ok: true }),
  });
}

// Six tools that all mention "data" so the query "data" matches every one,
// guaranteeing the reranker receives more candidates than maxTools (so it runs
// its LLM path rather than short-circuiting).
const dataTools = {
  createReport: makeTool("Create a data report"),
  exportData: makeTool("Export data to CSV"),
  importData: makeTool("Import data from a file"),
  deleteData: makeTool("Delete data records"),
  analyzeData: makeTool("Analyze data trends"),
  shareData: makeTool("Share data with a team"),
};

// A query that matches exactly three of these tools with a steep score gap
// after the 2nd, so the adaptive elbow trims to 2 when it runs. maxTools (5) >=
// matches (3), so rerank() short-circuits and returns the REAL search scores
// unchanged — the one path where the elbow gate actually changes behavior.
const gapTools = {
  sendSlackMessage: makeTool("post send a chat message to the team on the slack channel"),
  broadcastSlackPost: makeTool("post send a chat message to the team on the slack channel broadcast"),
  slackStatus: makeTool("set a slack status"),
  getWeather: makeTool("get the weather forecast for a city"),
  resizeImage: makeTool("resize an image to new dimensions"),
  queryDatabase: makeTool("run a sql query on the database"),
};
const GAP_QUERY = "post send a chat message to the team on the slack channel now";

/** A reranker stub that always returns the given ranking as structured output. */
function makeReranker(order: string[]) {
  return new MockLanguageModelV3({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify({ tools: order }) }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 },
      },
      warnings: [],
    }),
  });
}

describe("adaptive elbow + reranker interaction (item H)", () => {
  const RANKING = ["analyzeData", "shareData", "exportData", "importData"];

  it("returns the reranker's full ranking — the elbow does NOT trim it", async () => {
    const index = createToolIndex(dataTools, { rerankerModel: makeReranker(RANKING) });
    const selected = await index.select("data", { maxTools: 4, adaptive: true });
    expect(selected).toEqual(RANKING);
  });

  it("adaptive:true and adaptive:false are identical when a reranker is active", async () => {
    const index = createToolIndex(dataTools, { rerankerModel: makeReranker(RANKING) });
    const withAdaptive = await index.select("data", { maxTools: 4, adaptive: true });
    const withoutAdaptive = await index.select("data", { maxTools: 4, adaptive: false });
    expect(withAdaptive).toEqual(withoutAdaptive);
  });

  it("selectWithScores marks reranked entries", async () => {
    const index = createToolIndex(dataTools, { rerankerModel: makeReranker(RANKING) });
    const { tools, results } = await index.selectWithScores("data", { maxTools: 4 });
    expect(tools).toEqual(RANKING);
    expect(results.every((r) => r.reranked)).toBe(true);
  });

  it("without a reranker, the adaptive elbow still applies (never returns more than fixed)", async () => {
    const index = createToolIndex(dataTools);
    const adaptive = await index.select("analyze data trends", { maxTools: 6, adaptive: true });
    const fixed = await index.select("analyze data trends", { maxTools: 6, adaptive: false });
    expect(adaptive.length).toBeLessThanOrEqual(fixed.length);
    expect(adaptive).toContain("analyzeData");
  });

  it("selectWithScores marks reranked:false when no reranker is configured", async () => {
    const index = createToolIndex(dataTools);
    const { results } = await index.selectWithScores("analyze data trends", { maxTools: 3 });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => !r.reranked)).toBe(true);
  });

  // Regression guard for the gate itself: in the rerank short-circuit path the
  // scores are REAL (not the reranker's uniform 0.1 ramp), so the elbow WOULD
  // trim if it ran. This fails if the `!rerankerModel` gate is ever removed.
  it("skips the elbow under a reranker even when real scores would trip it", async () => {
    const plain = createToolIndex(gapTools);
    const trimmed = await plain.select(GAP_QUERY, { maxTools: 5, adaptive: true });
    const full = await plain.select(GAP_QUERY, { maxTools: 5, adaptive: false });
    // Sanity: without a reranker the elbow is active and trips on this query.
    expect(trimmed.length).toBeLessThan(full.length);

    const withReranker = createToolIndex(gapTools, {
      rerankerModel: makeReranker(["sendSlackMessage", "broadcastSlackPost", "slackStatus"]),
    });
    const gated = await withReranker.select(GAP_QUERY, { maxTools: 5, adaptive: true });
    // With a reranker, the elbow is gated off, so nothing is trimmed.
    expect(gated.length).toBe(full.length);
  });
});
