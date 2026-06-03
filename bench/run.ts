/**
 * Real benchmark: keyword (hybrid) vs. embeddings (combined / semantic) across many
 * query *types* on a ~215-tool corpus. Also A/Bs the combined fusion: the old static
 * 30/70 weighting vs. the coverage-adaptive weighting.
 *
 *   bun run bench/run.ts            # print tables to the console
 *   bun run bench/run.ts --write    # also regenerate bench/RESULTS.md
 *
 * Keyword mode needs no API key. The embedding modes run only if OPENAI_API_KEY is set
 * (bun auto-loads .env). Embedding rows use text-embedding-3-small.
 */
import { writeFileSync } from "fs";
import { createToolIndex } from "../src/index";
import type { ToolIndexOptions } from "../src/index";
import { buildCorpus, categoryOrder, categoryMeta, type Category, type Case } from "./corpus";

const { tools, cases } = buildCorpus();
const TOP_N = 10; // rank depth we score against
const EMBED_MODEL = "text-embedding-3-small";
const WRITE = process.argv.includes("--write");

type StratKey = "hybrid" | "combinedStatic" | "combined" | "semantic";
type CaseResult = { query: string; category: Category; expected: string; rank: number | null; ms: number };
type Summary = { n: number; top1: number; top3: number; top5: number; mrr: number; avgMs: number };

const accepted = (c: Case) => new Set([c.expected, ...(c.alternatives ?? [])]);

async function runIndex(opts: ToolIndexOptions): Promise<CaseResult[]> {
  const index = createToolIndex(tools as any, opts);
  await index.warmUp();

  const out: CaseResult[] = [];
  for (const c of cases) {
    const acc = accepted(c);
    const start = performance.now();
    const ranked = await index.select(c.query, { maxTools: TOP_N, adaptive: false });
    const ms = performance.now() - start;
    let rank: number | null = null;
    for (let i = 0; i < ranked.length; i++) {
      if (acc.has(ranked[i])) { rank = i; break; }
    }
    out.push({ query: c.query, category: c.category, expected: c.expected, rank, ms });
  }
  return out;
}

function summarize(results: CaseResult[], category?: Category): Summary {
  const rs = category ? results.filter((r) => r.category === category) : results;
  const n = rs.length || 1;
  const hitAt = (k: number) => rs.filter((r) => r.rank !== null && r.rank < k).length / n;
  return {
    n: rs.length,
    top1: hitAt(1),
    top3: hitAt(3),
    top5: hitAt(5),
    mrr: rs.reduce((s, r) => s + (r.rank !== null ? 1 / (r.rank + 1) : 0), 0) / n,
    avgMs: rs.reduce((s, r) => s + r.ms, 0) / n,
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const presentCategories = () => categoryOrder.filter((c) => cases.some((q) => q.category === c));

function printTable(label: string, results: CaseResult[]) {
  console.log(`\n${label}`);
  console.log("  split          n   Top-1  Top-3  Top-5   MRR    avg ms");
  console.log("  ───────────────────────────────────────────────────────────");
  const row = (name: string, s: Summary) =>
    console.log(`  ${name.padEnd(12)} ${String(s.n).padStart(3)}   ${pct(s.top1).padStart(4)}   ${pct(s.top3).padStart(4)}   ${pct(s.top5).padStart(4)}   ${s.mrr.toFixed(3)}   ${s.avgMs.toFixed(2).padStart(7)}`);
  row("all", summarize(results));
  for (const c of presentCategories()) row(c, summarize(results, c));
}

// ── Cross-strategy comparison (console + markdown share these) ──

const COLUMNS: { key: StratKey; label: string }[] = [
  { key: "hybrid", label: "keyword" },
  { key: "combinedStatic", label: "combined·static" },
  { key: "combined", label: "combined·adaptive" },
  { key: "semantic", label: "semantic" },
];

function deltaRows(by: Partial<Record<StratKey, CaseResult[]>>, metric: "top1" | "top5") {
  const cols = COLUMNS.filter((c) => by[c.key]);
  const header = ["category", ...cols.map((c) => c.label)];
  const rows = (["all", ...presentCategories()] as const).map((cat) => {
    const cells = cols.map((c) => pct(summarize(by[c.key]!, cat === "all" ? undefined : (cat as Category))[metric]));
    return [cat, ...cells];
  });
  return { header, rows };
}

function printDelta(title: string, by: Partial<Record<StratKey, CaseResult[]>>, metric: "top1" | "top5") {
  const { header, rows } = deltaRows(by, metric);
  console.log(`\n${title}`);
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const fmt = (cells: string[]) => "  " + cells.map((c, i) => c.padEnd(widths[i])).join("  ");
  console.log(fmt(header));
  console.log("  " + widths.map((w) => "─".repeat(w)).join("  "));
  for (const r of rows) console.log(fmt(r));
}

function mdDelta(by: Partial<Record<StratKey, CaseResult[]>>, metric: "top1" | "top5"): string {
  const { header, rows } = deltaRows(by, metric);
  return [
    `| ${header.join(" | ")} |`,
    `|${header.map(() => "---").join("|")}|`,
    ...rows.map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");
}

function mdStrategyTable(results: CaseResult[]): string {
  const lines = ["| split | n | Top-1 | Top-3 | Top-5 | MRR | avg ms |", "|---|---|---|---|---|---|---|"];
  const row = (name: string, s: Summary) =>
    `| ${name} | ${s.n} | ${pct(s.top1)} | ${pct(s.top3)} | ${pct(s.top5)} | ${s.mrr.toFixed(3)} | ${s.avgMs.toFixed(2)} |`;
  lines.push(row("**all**", summarize(results)));
  for (const c of presentCategories()) lines.push(row(c, summarize(results, c)));
  return lines.join("\n");
}

function writeResults(date: string, by: Partial<Record<StratKey, CaseResult[]>>) {
  const counts = presentCategories().map((c) => `${c} ${cases.filter((q) => q.category === c).length}`).join(", ");
  const p: string[] = [];
  p.push(`# shortlist benchmark results`);
  p.push("");
  p.push(`> Generated by \`bun run bench/run.ts --write\` on **${date}**. Embedding rows use \`${EMBED_MODEL}\`.`);
  p.push(`> Keyword (hybrid) is deterministic and needs no API key; embedding numbers vary slightly run to run.`);
  p.push("");
  p.push(`**Corpus:** ${Object.keys(tools).length} tools, ${cases.length} labeled queries (${counts}).`);
  p.push("");
  p.push(`Metric = is the expected tool in the top *k* of the ranked selection (adaptive cutoff off, maxTools=${TOP_N}). MRR = mean reciprocal rank. avg ms = wall-clock per query (embedding modes include the API round-trip; the query cache makes repeats ~free in a real loop).`);
  p.push("");
  p.push(`**combined·static** = fixed 30/70 keyword/semantic fusion. **combined·adaptive** = keyword weight scaled by per-query coverage (the current default). The A/B below is the payoff of confidence-aware fusion.`);
  p.push("");
  p.push(`## Query categories`);
  p.push("");
  for (const c of presentCategories()) p.push(`- **${c}** — ${categoryMeta[c]}`);
  p.push("");
  if (by.combined && by.combinedStatic) {
    p.push(`## Top-1 by category — static vs adaptive fusion`);
    p.push("");
    p.push(mdDelta(by, "top1"));
    p.push("");
  }
  p.push(`## Top-5 by category`);
  p.push("");
  p.push(mdDelta(by, "top5"));
  p.push("");
  const full: [string, StratKey][] = [
    ["Keyword — `hybrid` (BM25 + TF-IDF, no API key)", "hybrid"],
    ["Combined · adaptive — keyword + embeddings, coverage-weighted (default)", "combined"],
    ["Semantic — embeddings only", "semantic"],
  ];
  for (const [label, key] of full) {
    if (!by[key]) continue;
    p.push(`## ${label}`);
    p.push("");
    p.push(mdStrategyTable(by[key]!));
    p.push("");
  }
  writeFileSync(new URL("./RESULTS.md", import.meta.url), p.join("\n") + "\n");
  console.log(`\nWrote bench/RESULTS.md (${cases.length} queries).`);
}

async function main() {
  const counts = presentCategories().map((c) => `${c}:${cases.filter((q) => q.category === c).length}`).join("  ");
  console.log(`Corpus: ${Object.keys(tools).length} tools, ${cases.length} labeled queries`);
  console.log(`Categories: ${counts}`);

  const by: Partial<Record<StratKey, CaseResult[]>> = {};
  by.hybrid = await runIndex({});
  printTable("KEYWORD (hybrid — no API key, BM25+TF-IDF)", by.hybrid);

  if (process.env.OPENAI_API_KEY) {
    const { openai } = await import("@ai-sdk/openai");
    const embeddingModel = openai.embeddingModel(EMBED_MODEL);
    try {
      const { embed } = await import("ai");
      await embed({ model: embeddingModel, value: "preflight" }); // fail fast & clean on a bad key
      by.combinedStatic = await runIndex({ strategy: "combined", embeddingModel, adaptiveFusion: false });
      printTable("COMBINED · static 30/70 (old fusion)", by.combinedStatic);
      by.combined = await runIndex({ strategy: "combined", embeddingModel, adaptiveFusion: true });
      printTable("COMBINED · adaptive (new default — coverage-weighted fusion)", by.combined);
      by.semantic = await runIndex({ strategy: "semantic", embeddingModel });
      printTable("SEMANTIC (embeddings only)", by.semantic);

      printDelta("Top-1 by category — static vs adaptive fusion (the #1 change):", by, "top1");
      printDelta("Top-5 by category:", by, "top5");
    } catch (e: any) {
      console.log(`\nEmbedding modes skipped — OpenAI rejected the key: ${e?.data?.error?.message ?? e?.message}`);
    }
  } else {
    console.log("\nOPENAI_API_KEY not set — keyword results above are real; embedding modes skipped.");
  }

  if (WRITE) {
    writeResults(new Date().toISOString().slice(0, 10), by);
  } else {
    console.log("\n(run with --write to regenerate bench/RESULTS.md)");
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
