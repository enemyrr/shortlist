import type { EmbeddingModel, LanguageModel } from "ai";

export type SearchStrategy = "hybrid" | "semantic" | "combined";

export interface SelectOptions {
  maxTools?: number;
  alwaysActive?: string[];
  threshold?: number;
  /** When true, returns fewer than maxTools if there's a large score gap. Default: true */
  adaptive?: boolean;
  /** Per-call override of relatedTools. Fully replaces the index-level map when provided. */
  relatedTools?: Record<string, string[]>;
}

/**
 * Options for prepareStep(). Extends SelectOptions with multi-step concerns
 * that only make sense inside an agent loop (where prior steps are available).
 */
export interface PrepareStepOptions extends SelectOptions {
  /**
   * Retain up to this many recently-used tools in the active set across steps,
   * so an agent doesn't lose access to a tool it just called successfully.
   * Recency is derived purely from the steps the SDK passes in — no session
   * state is held. Default 0 (off, no behavior change).
   */
  recentToolBoost?: number;
  /** How many trailing steps to scan for recently-used tools. Default 3. */
  recentToolWindow?: number;
}

export interface SearchResult {
  name: string;
  score: number;
}

/** A single scored, provenance-annotated entry returned by selectWithScores(). */
export interface ScoredResult {
  name: string;
  /**
   * Relevance score. For search-matched tools this is the fused similarity/keyword
   * score (or the reranker's positional score when `reranked` is true). It is 0 for
   * tools added via alwaysActive or relatedTools rather than matched by search.
   */
  score: number;
  /** True when an LLM reranker produced this ordering (scores are positional, not similarity). */
  reranked: boolean;
  /** True when this tool was pulled in as a related companion of a selected tool. */
  viaRelated?: boolean;
  /** True when this tool was pinned via alwaysActive rather than matched by search. */
  alwaysActive?: boolean;
}

/** The structured result of selectWithScores(): the names plus scoring provenance. */
export interface ScoredSelection {
  /** Final selected tool names, most-relevant first — identical to what select() returns. */
  tools: string[];
  /** Per-tool scoring detail with provenance, in the same order as `tools`. */
  results: ScoredResult[];
}

export interface SearchEngine {
  search(query: string, maxResults: number): SearchResult[] | Promise<SearchResult[]>;
  init?(): Promise<void>;
}

export interface EmbeddingCacheOptions {
  load(): Promise<number[][] | null>;
  save(embeddings: number[][]): Promise<void>;
}

export interface ToolIndexOptions {
  strategy?: SearchStrategy;
  embeddingModel?: EmbeddingModel;
  embeddingCache?: EmbeddingCacheOptions;
  rerankerModel?: LanguageModel;
  enrichDescriptions?: boolean;
  /** Map of tool name → tool names that should be included whenever the key tool is selected. */
  relatedTools?: Record<string, string[]>;
  /**
   * Max number of distinct query embeddings cached in-memory per index for the
   * semantic/combined strategies. Repeated queries (common in agent loops, where
   * selection re-runs every step) then skip the embedding API call. Default 50;
   * set 0 to disable.
   */
  queryCacheSize?: number;
  /**
   * Base fusion weights for the "combined" strategy (keyword vs. semantic).
   * Default { keyword: 0.3, semantic: 0.7 }. Only the ratio matters.
   */
  fusionWeights?: { keyword?: number; semantic?: number };
  /**
   * When true (default), the "combined" strategy scales the keyword weight down
   * for queries the keyword index barely matches — paraphrases, other languages —
   * so the semantic channel carries them, while keeping keyword's anchoring on
   * exact/lexical queries. Set false to use the fixed fusionWeights for every query.
   */
  adaptiveFusion?: boolean;
}

export interface ToolDescription {
  name: string;
  text: string;
}

export interface EvalTestCase {
  query: string;
  expected: string;
  alternatives?: string[];
}

export interface EvalResult {
  top1: number;
  top3: number;
  top5: number;
  avgLatencyMs: number;
  total: number;
  misses: Array<{
    query: string;
    expected: string;
    got: string[];
  }>;
}
