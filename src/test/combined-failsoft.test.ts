import { describe, it, expect } from "bun:test";
import type { EmbeddingModel } from "ai";
import { CombinedSearch } from "../search/combined";
import type { ToolDescription } from "../search/types";

const TOOLS: ToolDescription[] = [
  { name: "deployToVercel", text: "Deploy a project to Vercel production or preview" },
  { name: "refundStripePayment", text: "Issue a full or partial refund for a Stripe payment or charge" },
  { name: "sendSlackMessage", text: "Send a message to a Slack channel or user" },
];

/**
 * An embedding model whose API call always fails — simulates an expired or still-
 * propagating key, or a provider outage. `specificationVersion: "v3"` so embedMany
 * accepts it and reaches doEmbed (where it throws), rather than rejecting earlier.
 */
const failingModel = {
  specificationVersion: "v3",
  provider: "test",
  modelId: "always-throws",
  maxEmbeddingsPerCall: 100,
  supportsParallelCalls: true,
  async doEmbed() {
    throw new Error("simulated embedding outage");
  },
} as unknown as EmbeddingModel;

describe("combined strategy is fail-soft when embeddings fail", () => {
  it("warmUp()/init() does not throw", async () => {
    const engine = new CombinedSearch(TOOLS, failingModel);
    await expect(engine.init()).resolves.toBeUndefined();
  });

  it("search() falls back to keyword results instead of hard-failing", async () => {
    const engine = new CombinedSearch(TOOLS, failingModel);
    await engine.init();
    const results = await engine.search("refund a stripe charge", 3);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe("refundStripePayment");
  });
});
