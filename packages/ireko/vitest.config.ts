import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The tests of the scripts of the package, for example the shards of the mutation tests, are with them.
    include: ["src/**/*.{test,spec}.{ts,tsx}", "scripts/**/*.test.ts"],
    // The property tests make thousands of random layouts. The coverage makes them slower.
    testTimeout: 60_000,
    // The benchmarks (pnpm bench). CI reports them each night and does not fail on them.
    benchmark: { include: ["src/**/*.bench.ts"] },
    coverage: {
      provider: "v8",
      // The default reporters, and json-summary. The code atlas reads coverage-final.json (json) from the CI artifact.
      reporter: ["text", "html", "clover", "json", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      // The test helpers and the example data are not the product. The Vex compiler prints a generated file, and Vex tests its lines.
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/*.bench.ts", "src/**/*.generated.ts", "src/test/**", "src/examples/**"],
      // The gates of the family (docs/REVIEW.md §9.2): statements, branches, functions and lines.
      thresholds: { statements: 98, branches: 96, functions: 98, lines: 98 },
    },
  },
});
