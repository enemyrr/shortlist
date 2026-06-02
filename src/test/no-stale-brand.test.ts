import { describe, it, expect } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Built at runtime so this guard file never contains the literal it forbids
// (and therefore never trips on itself).
const FORBIDDEN = ["tool", "pick"].join("");

const SRC_DIR = join(import.meta.dir, "..");

function walkTsFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      found.push(...walkTsFiles(full));
    } else if (full.endsWith(".ts")) {
      found.push(full);
    }
  }
  return found;
}

describe("brand consistency", () => {
  it("no source file references the old project name", () => {
    const offenders = walkTsFiles(SRC_DIR).filter((file) =>
      readFileSync(file, "utf-8").toLowerCase().includes(FORBIDDEN),
    );
    expect(offenders).toEqual([]);
  });
});
