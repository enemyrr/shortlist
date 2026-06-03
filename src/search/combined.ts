import type {
  EmbeddingCacheOptions,
  SearchEngine,
  ToolDescription,
} from "./types";
import { HybridSearch } from "./hybrid";
import { SemanticSearch } from "./semantic";
import { fuseResults } from "./fusion";
import { tokenize } from "../utils";
import type { EmbeddingModel } from "ai";

const DEFAULT_SEMANTIC_WEIGHT = 0.7;
const DEFAULT_KEYWORD_WEIGHT = 0.3;

export interface CombinedOptions {
  cache?: EmbeddingCacheOptions;
  queryCacheSize?: number;
  /** Base keyword (hybrid) weight. Default 0.3. */
  keywordWeight?: number;
  /** Base semantic weight. Default 0.7. */
  semanticWeight?: number;
  /** Scale keyword weight by per-query coverage. Default true. */
  adaptiveFusion?: boolean;
}

export class CombinedSearch implements SearchEngine {
  private hybrid: HybridSearch;
  private semantic: SemanticSearch;
  private vocab: Set<string>;
  private keywordWeight: number;
  private semanticWeight: number;
  private adaptiveFusion: boolean;

  constructor(
    tools: ToolDescription[],
    model: EmbeddingModel,
    options: CombinedOptions = {},
  ) {
    this.hybrid = new HybridSearch(tools);
    this.semantic = new SemanticSearch(tools, model, options.cache, options.queryCacheSize);
    this.keywordWeight = options.keywordWeight ?? DEFAULT_KEYWORD_WEIGHT;
    this.semanticWeight = options.semanticWeight ?? DEFAULT_SEMANTIC_WEIGHT;
    this.adaptiveFusion = options.adaptiveFusion ?? true;

    // Vocabulary of every indexed token, used to measure how much of a query the
    // keyword channel can even match (its "coverage"). Built once at construction.
    this.vocab = new Set<string>();
    for (const t of tools) {
      for (const tok of tokenize(`${t.name} ${t.text}`)) this.vocab.add(tok);
    }
  }

  async init(): Promise<void> {
    // Fail-soft: if embeddings can't initialize (expired/propagating key, provider
    // down), don't throw. search() falls back to keyword and the semantic engine
    // retries init() lazily, so the index never hard-fails and self-heals when the
    // provider recovers — matching the documented "never hard-fails" contract.
    try {
      await this.semantic.init();
    } catch (err) {
      if (process.env.SHORTLIST_DEBUG) {
        console.error("[shortlist combined] semantic init failed; using keyword until embeddings recover:", err);
      }
    }
  }

  /**
   * Keyword-channel confidence for this query: the fraction of its tokens present
   * in the indexed vocabulary. Near 0 for paraphrases and other languages (keyword
   * is matching noise), near 1 when the query reuses the tools' own words.
   */
  private coverage(query: string): number {
    const tokens = tokenize(query);
    if (tokens.length === 0) return 0;
    let hit = 0;
    for (const t of tokens) if (this.vocab.has(t)) hit++;
    return hit / tokens.length;
  }

  /**
   * The fusion weights to use for this query. With adaptiveFusion on, the keyword
   * weight is scaled by coverage and the pair renormalized — so a query keyword
   * can't match (coverage→0) fuses as semantic-only, while a lexical/exact query
   * (coverage→1) keeps the full base keyword weight and its anchoring.
   */
  private weightsFor(query: string): { keyword: number; semantic: number } {
    if (!this.adaptiveFusion) {
      return { keyword: this.keywordWeight, semantic: this.semanticWeight };
    }
    const kwRaw = this.keywordWeight * this.coverage(query);
    const total = kwRaw + this.semanticWeight;
    if (total === 0) return { keyword: 0, semantic: 1 };
    return { keyword: kwRaw / total, semantic: this.semanticWeight / total };
  }

  async search(query: string, maxResults: number) {
    try {
      const [hybridResults, semanticResults] = await Promise.all([
        this.hybrid.search(query, maxResults * 3),
        this.semantic.search(query, maxResults * 3),
      ]);
      const { keyword, semantic } = this.weightsFor(query);
      return fuseResults(hybridResults, semanticResults, keyword, semantic, maxResults);
    } catch {
      return this.hybrid.search(query, maxResults);
    }
  }
}
