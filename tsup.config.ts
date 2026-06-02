import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/eval/index.ts"],
  format: ["esm"],
  dts: {
    compilerOptions: {
      ignoreDeprecations: "6.0",
    },
  },
  clean: true,
  splitting: true,
});
