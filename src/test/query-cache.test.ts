import { describe, it, expect } from "bun:test";
import { MockEmbeddingModelV3 } from "ai/test";
import { SemanticSearch } from "../search/semantic";
import type { ToolDescription } from "../search/types";

const TOOLS: ToolDescription[] = [
  { name: "deployApp", text: "Deploy the application to production" },
  { name: "sendSlack", text: "Send a message to Slack" },
  { name: "queryDB", text: "Query the database" },
];

function makeModel() {
  return new MockEmbeddingModelV3({
    maxEmbeddingsPerCall: 100,
    supportsParallelCalls: true,
    doEmbed: async ({ values }) => ({
      embeddings: values.map(() => [0.1, 0.2, 0.3]),
      usage: { tokens: 0 },
    }),
  });
}

describe("SemanticSearch query-embedding cache", () => {
  it("reuses the embedding for a repeated query (embeds once, not twice)", async () => {
    const model = makeModel();
    const engine = new SemanticSearch(TOOLS, model, undefined, 50);
    await engine.init();
    const afterInit = model.doEmbedCalls.length;

    await engine.search("deploy", 3);
    await engine.search("deploy", 3);

    expect(model.doEmbedCalls.length - afterInit).toBe(1);
  });

  it("normalizes case/whitespace so trivial variants share one entry", async () => {
    const model = makeModel();
    const engine = new SemanticSearch(TOOLS, model, undefined, 50);
    await engine.init();
    const afterInit = model.doEmbedCalls.length;

    await engine.search("Deploy ", 3);
    await engine.search("  deploy", 3);
    await engine.search("deploy", 3);

    expect(model.doEmbedCalls.length - afterInit).toBe(1);
  });

  it("evicts least-recently-used entries past the cache size", async () => {
    const model = makeModel();
    const engine = new SemanticSearch(TOOLS, model, undefined, 1);
    await engine.init();
    const afterInit = model.doEmbedCalls.length;

    await engine.search("alpha", 3); // embed alpha; cache=[alpha]
    await engine.search("beta", 3); // embed beta, evict alpha; cache=[beta]
    await engine.search("alpha", 3); // alpha was evicted → embed again

    expect(model.doEmbedCalls.length - afterInit).toBe(3);
  });

  it("keeps a hit fresh (LRU re-order), evicting the other entry instead", async () => {
    const model = makeModel();
    const engine = new SemanticSearch(TOOLS, model, undefined, 2);
    await engine.init();
    const afterInit = model.doEmbedCalls.length;

    await engine.search("alpha", 3); // cache=[alpha]
    await engine.search("beta", 3); // cache=[alpha, beta]
    await engine.search("alpha", 3); // hit → cache=[beta, alpha] (alpha now newest)
    await engine.search("gamma", 3); // evict beta (oldest) → cache=[alpha, gamma]
    await engine.search("alpha", 3); // still cached → no embed

    // embeds: alpha, beta, gamma = 3 (the two alpha re-queries hit)
    expect(model.doEmbedCalls.length - afterInit).toBe(3);
  });

  it("does not cache when queryCacheSize is 0", async () => {
    const model = makeModel();
    const engine = new SemanticSearch(TOOLS, model, undefined, 0);
    await engine.init();
    const afterInit = model.doEmbedCalls.length;

    await engine.search("deploy", 3);
    await engine.search("deploy", 3);

    expect(model.doEmbedCalls.length - afterInit).toBe(2);
  });

  it("defaults to an enabled cache when size is unspecified", async () => {
    const model = makeModel();
    const engine = new SemanticSearch(TOOLS, model); // default 50
    await engine.init();
    const afterInit = model.doEmbedCalls.length;

    await engine.search("deploy", 3);
    await engine.search("deploy", 3);

    expect(model.doEmbedCalls.length - afterInit).toBe(1);
  });

  it("still returns correctly ranked results on a cache hit", async () => {
    // Distinct per-tool vectors so ranking is meaningful; the query matches deployApp.
    const vectors: Record<string, number[]> = {
      "Deploy the application to production": [1, 0, 0],
      "Send a message to Slack": [0, 1, 0],
      "Query the database": [0, 0, 1],
    };
    const model = new MockEmbeddingModelV3({
      maxEmbeddingsPerCall: 100,
      supportsParallelCalls: true,
      doEmbed: async ({ values }) => ({
        embeddings: values.map((v: string) => {
          if (v === "deploy the app") return [1, 0, 0];
          const key = v.replace(/^.*?: /, "");
          return vectors[key] ?? vectors[v] ?? [1, 0, 0];
        }),
        usage: { tokens: 0 },
      }),
    });
    const engine = new SemanticSearch(TOOLS, model, undefined, 50);
    const first = await engine.search("deploy the app", 1);
    const second = await engine.search("deploy the app", 1); // cache hit
    expect(first[0].name).toBe("deployApp");
    expect(second[0].name).toBe("deployApp");
  });
});
