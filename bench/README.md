# bench — shortlist selection benchmark

A real, reproducible accuracy benchmark for shortlist's tool selection. It builds a
~215-tool corpus, runs a labeled query set through each strategy, and reports Top-1/3/5
accuracy, MRR, and latency — broken down by **query type**, so you can see *when* each
strategy wins, not just an average.

```bash
bun run bench/run.ts          # or: npm run bench   — print tables
bun run bench/run.ts --write  # or: npm run bench:write — also regenerate RESULTS.md
```

- **Keyword (`hybrid`)** needs no API key and is deterministic.
- **`combined`** and **`semantic`** run only if `OPENAI_API_KEY` is set (bun auto-loads
  `.env`). They use `text-embedding-3-small`. Cost is a fraction of a cent per full run.

The current numbers live in [`RESULTS.md`](./RESULTS.md). Regenerate it after changing the
corpus or tuning the engines.

## Files

- `corpus.ts` — the tools and the labeled queries.
  - `targets` — 30 well-described tools, each carrying a **lexical** query (reuses the
    tool's words) and a **paraphrase** query (same intent, different words).
  - `distractors` — realistic noise tools, several deliberately sharing words with the
    paraphrase queries to bait keyword search.
  - `filler` — generic CRUD tools generated to push the corpus past 200.
  - `extraCases` — the additional query categories below.
- `run.ts` — runs each strategy, scores ranks, prints tables, and (with `--write`)
  regenerates `RESULTS.md`.

## Query categories

| category | what it stresses |
|---|---|
| `lexical` | Query reuses the tool's own words — keyword's home turf. |
| `paraphrase` | Same intent, different words — where embeddings earn their keep. |
| `acronym` | Abbreviations absent from name/description (k8s, PR, FX, CI). |
| `typo` | Misspellings — exact-token matching degrades; embeddings are sturdier. |
| `exact-name` | Rare product nouns present verbatim (DynamoDB, Lambda, SNS) — keyword anchors them. |
| `verbose` | Long, noisy requests with the intent buried in context. |
| `multilingual` | Swedish / French / Spanish / German — keyword shares no tokens at all. |

## Adding tests

Add tools to `targets`/`distractors` in `corpus.ts`, or append queries to `extraCases`
with a `category` and the `expected` tool name. `buildCorpus()` throws if any `expected`
(or `alternatives`) names a tool that isn't in the corpus, so a typo fails loudly instead
of silently scoring 0. Then run `npm run bench:write` to refresh `RESULTS.md`.
