import type { PrepareStepFunction, StepResult, ToolSet } from "ai";
import type { PrepareStepOptions, SearchEngine } from "../search/types";
import { extractQuery } from "../query-extractor";
import { expandRelated } from "../tool-index";

function asActiveTools<TOOLS extends ToolSet>(names: string[]): Array<keyof TOOLS> {
  return names as Array<keyof TOOLS>;
}

/**
 * Collects tool names the agent used in the last `window` steps — newest first,
 * capped at `limit`, and filtered to names that still exist in the index. Used
 * to keep recently-exercised tools active across steps.
 */
function collectRecentTools<TOOLS extends ToolSet>(
  steps: ReadonlyArray<StepResult<TOOLS>>,
  window: number,
  toolNameSet: Set<string>,
  limit: number,
): string[] {
  const used = new Set<string>();
  const start = Math.max(0, steps.length - window);
  for (let i = steps.length - 1; i >= start && used.size < limit; i--) {
    for (const tc of steps[i].toolCalls) {
      if (toolNameSet.has(tc.toolName)) {
        used.add(tc.toolName);
        if (used.size >= limit) break;
      }
    }
  }
  return [...used];
}

/**
 * Creates a prepareStep function that dynamically selects tools per step.
 * Returns `{ activeTools }` to limit which tools the model sees.
 *
 * Includes automatic escalation: if the model produced no tool calls in the
 * previous step, the next step shifts to the *next page* of ranked tools
 * (positions maxTools+1 through maxTools*2) instead of repeating the same set.
 * After two consecutive misses, all tools are exposed.
 *
 * Optionally (recentToolBoost > 0) retains tools the agent recently *used* so a
 * fresh per-step selection can't strip away a tool it just called successfully.
 * Recency is read from the steps array the SDK passes in — no session state.
 */
export function createPrepareStep<TOOLS extends ToolSet>(
  engine: SearchEngine,
  toolNames: (keyof TOOLS & string)[],
  options: PrepareStepOptions = {},
  relatedMap?: Record<string, string[]>,
): PrepareStepFunction<TOOLS> {
  const { maxTools = 5, alwaysActive = [], recentToolBoost = 0, recentToolWindow = 3 } = options;
  const toolNameSet = new Set<string>(toolNames);

  return async ({ messages, steps, stepNumber }) => {
    const query = extractQuery<TOOLS>(messages, steps, stepNumber);

    if (!query) {
      return alwaysActive.length > 0
        ? { activeTools: asActiveTools<TOOLS>(alwaysActive) }
        : undefined;
    }

    let consecutiveFailures = 0;
    if (stepNumber > 0 && steps.length > 0) {
      for (let i = steps.length - 1; i >= 0; i--) {
        if (steps[i].toolCalls.length === 0) {
          consecutiveFailures++;
        } else {
          break;
        }
      }
    }

    if (consecutiveFailures >= 2) {
      const activeTools = [...new Set([...toolNames, ...alwaysActive])];
      return { activeTools: asActiveTools<TOOLS>(activeTools) };
    }

    const page = consecutiveFailures;
    const windowSize = maxTools * (page + 1);
    const results = await engine.search(query, windowSize);

    const offset = page * maxTools;
    const pageResults = results.slice(offset, offset + maxTools);
    const selected = pageResults.map((r) => r.name);

    const recentlyUsed = recentToolBoost > 0
      ? collectRecentTools(steps, recentToolWindow, toolNameSet, recentToolBoost)
      : [];

    const merged = [...new Set([...selected, ...recentlyUsed, ...alwaysActive])];
    const expanded = expandRelated(merged, relatedMap);
    const activeTools = expanded.filter((name) => toolNameSet.has(name));

    return { activeTools: asActiveTools<TOOLS>(activeTools) };
  };
}
