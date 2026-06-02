import { embed, embedMany, cosineSimilarity } from "ai";
import type { EmbeddingModel } from "ai";
import type {
  EmbeddingCacheOptions,
  SearchEngine,
  SearchResult,
  ToolDescription,
} from "./types";

export class SemanticSearch implements SearchEngine {
  private embeddings: number[][] = [];
  private toolNames: string[] = [];
  private model: EmbeddingModel;
  private cache?: EmbeddingCacheOptions;
  private initPromise: Promise<void> | null = null;
  private maxQueryCacheEntries: number;
  private queryCache = new Map<string, number[]>();

  constructor(
    private tools: ToolDescription[],
    model: EmbeddingModel,
    cache?: EmbeddingCacheOptions,
    queryCacheSize?: number,
  ) {
    this.model = model;
    this.cache = cache;
    this.toolNames = tools.map((t) => t.name);
    this.maxQueryCacheEntries = queryCacheSize ?? 50;
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      if (this.cache) {
        const cached = await this.cache.load();
        if (cached && cached.length === this.tools.length) {
          this.embeddings = cached;
          return;
        }
      }

      const values = this.tools.map((t) => `${t.name}: ${t.text}`);

      const { embeddings } = await embedMany({
        model: this.model,
        values,
      });

      this.embeddings = embeddings;

      if (this.cache) {
        await this.cache.save(embeddings);
      }
    })().catch((err) => {
      this.initPromise = null;
      throw err;
    });

    return this.initPromise;
  }

  async search(query: string, maxResults: number): Promise<SearchResult[]> {
    await this.init();

    const queryEmbedding = await this.embedQuery(query);

    const scores: SearchResult[] = [];

    for (let i = 0; i < this.embeddings.length; i++) {
      const score = cosineSimilarity(queryEmbedding, this.embeddings[i]);
      scores.push({ name: this.toolNames[i], score });
    }

    scores.sort((a, b) => b.score - a.score);
    return scores.slice(0, maxResults);
  }

  /**
   * Embeds the query, reusing a cached embedding for repeated queries.
   *
   * The cache key is the query normalized (trimmed, lowercased, whitespace
   * collapsed) so trivial variants share an entry. Matching is EXACT on that
   * key — never fuzzy — so a near-miss can't silently return a different
   * query's vector and corrupt the ranking. Eviction is LRU via Map insertion
   * order. Set queryCacheSize to 0 to disable.
   */
  private async embedQuery(query: string): Promise<number[]> {
    if (this.maxQueryCacheEntries <= 0) {
      const { embedding } = await embed({ model: this.model, value: query });
      return embedding;
    }

    const key = query.trim().toLowerCase().replace(/\s+/g, " ");

    const cached = this.queryCache.get(key);
    if (cached) {
      // Re-insert to mark most-recently-used.
      this.queryCache.delete(key);
      this.queryCache.set(key, cached);
      return cached;
    }

    const { embedding } = await embed({ model: this.model, value: query });
    this.queryCache.set(key, embedding);
    if (this.queryCache.size > this.maxQueryCacheEntries) {
      const oldest = this.queryCache.keys().next().value;
      if (oldest !== undefined) this.queryCache.delete(oldest);
    }
    return embedding;
  }
}
