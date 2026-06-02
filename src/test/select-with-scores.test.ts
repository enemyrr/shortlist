import { describe, it, expect } from "bun:test";
import { createToolIndex } from "../tool-index";
import { tool, jsonSchema } from "ai";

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

const tools = {
  createIssue: makeTool("Create a new issue or bug report in the tracker"),
  sendEmail: makeTool("Send an email to a recipient"),
  queryDatabase: makeTool("Run a SQL query against the database"),
  createInvoice: makeTool("Create a Stripe invoice for a customer"),
  getWeather: makeTool("Get the weather forecast for a city"),
};

describe("selectWithScores", () => {
  const index = createToolIndex(tools);

  it("returns tools identical to select(), most-relevant first", async () => {
    const { tools: names, results } = await index.selectWithScores("create a bug report", { maxTools: 3 });
    const plain = await index.select("create a bug report", { maxTools: 3 });
    expect(names).toEqual(plain);
    expect(results.map((r) => r.name)).toEqual(names);
  });

  it("results are sorted by descending score with finite numbers", async () => {
    const { results } = await index.selectWithScores("create a bug report", { maxTools: 5 });
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) expect(Number.isFinite(r.score)).toBe(true);
    for (let i = 1; i < results.length; i++) {
      expect(results[i].score).toBeLessThanOrEqual(results[i - 1].score);
    }
  });

  it("marks reranked:false when no reranker is configured", async () => {
    const { results } = await index.selectWithScores("send an email", { maxTools: 3 });
    expect(results.every((r) => r.reranked === false)).toBe(true);
  });

  it("flags alwaysActive tools with provenance", async () => {
    const { tools: names, results } = await index.selectWithScores("translate this", {
      maxTools: 3,
      alwaysActive: ["getWeather"],
    });
    expect(names).toContain("getWeather");
    const weather = results.find((r) => r.name === "getWeather");
    expect(weather?.alwaysActive).toBe(true);
  });

  it("flags relatedTools companions with viaRelated", async () => {
    const { tools: names, results } = await index.selectWithScores("create an invoice for a customer", {
      maxTools: 3,
      relatedTools: { createInvoice: ["queryDatabase"] },
    });
    expect(names).toContain("createInvoice");
    expect(names).toContain("queryDatabase");
    const companion = results.find((r) => r.name === "queryDatabase");
    expect(companion?.viaRelated).toBe(true);
    // The key tool itself was a real search hit, not a companion.
    const key = results.find((r) => r.name === "createInvoice");
    expect(key?.viaRelated).toBeUndefined();
    expect(key && key.score > 0).toBe(true);
  });
});
