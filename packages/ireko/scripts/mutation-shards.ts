// This script splits the mutation tests of the core into shards, and merges the JSON reports of the shards.
// One runner cannot test all the mutants of the core in the time of one job (4,071 mutants on 11-22: about 7 h).
// So the nightly workflow runs one job for each shard, and a last job merges the reports and writes the score.
//
// Usage, in packages/ireko:
//   node scripts/mutation-shards.ts list <index> <count>             the files of shard <index>, separated by commas
//   node scripts/mutation-shards.ts merge <count> <out> <report>...  one report from the report of each shard
import { readFileSync, readdirSync, realpathSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** A file with its weight in the split. */
export interface WeightedFile {
  readonly path: string;
  readonly weight: number;
}

/** A shard: its files, and the sum of their weights. */
export interface Shard {
  readonly weight: number;
  readonly files: readonly string[];
}

/** A JSON report of Stryker. The merge reads its files only, and it copies each other field of the first report. */
export interface ShardReport {
  readonly files: Readonly<Record<string, unknown>>;
  readonly [field: string]: unknown;
}

/** The order of two paths, the same on each runner and in each locale. */
export const byPath = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The files that Stryker mutates: the TypeScript files of src/core, without the tests and the benchmarks. */
export const coreFiles = (root: string): string[] =>
  readdirSync(join(root, "src/core"), { recursive: true })
    .map((name) => `src/core/${String(name).replaceAll("\\", "/")}`)
    .filter((path) => path.endsWith(".ts") && !path.endsWith(".test.ts") && !path.endsWith(".bench.ts"))
    .toSorted(byPath);

/**
 * This function puts each file in one of `count` shards, so that the shards have near the same weight. The
 * weight of a file is its size, which follows its count of mutants. The heaviest file goes first, to the
 * lightest shard (the rule of the longest job first: each shard is at most 4/3 of the best split). The order
 * is fixed: the same files give the same shards on each runner.
 */
export const shardsOf = (files: readonly WeightedFile[], count: number): Shard[] => {
  if (!Number.isInteger(count) || count < 1) throw new Error(`the count of shards must be a whole number of 1 or more, not ${count}`);
  const shards = Array.from({ length: count }, () => ({ weight: 0, files: [] as string[] }));
  const heaviest = files.toSorted((a, b) => b.weight - a.weight || byPath(a.path, b.path));
  for (const file of heaviest) {
    const lightest = shards.reduce((best, shard) => (shard.weight < best.weight ? shard : best));
    lightest.files.push(file.path);
    lightest.weight += file.weight;
  }
  return shards.map((shard) => ({ weight: shard.weight, files: shard.files.toSorted(byPath) }));
};

/**
 * This function merges the reports of the shards into one report. Each file must be in one report only. It
 * throws when a report is missing, because a score without a shard is no read of the core.
 */
export const mergeReports = (reports: readonly ShardReport[], count: number): ShardReport => {
  if (reports.length !== count) throw new Error(`${count} shards, but ${reports.length} reports: a shard gave no report`);
  const files: Record<string, unknown> = {};
  for (const report of reports)
    for (const [path, data] of Object.entries(report.files)) {
      if (files[path] !== undefined) throw new Error(`the file ${path} is in two reports`);
      files[path] = data;
    }
  return { ...reports[0], files };
};

const main = (args: readonly string[]): void => {
  const [command, ...rest] = args;
  if (command === "list") {
    const index = Number(rest[0]);
    const count = Number(rest[1]);
    const root = join(dirname(fileURLToPath(import.meta.url)), "..");
    const files = coreFiles(root).map((path) => ({ path, weight: statSync(join(root, path)).size }));
    const shard = shardsOf(files, count)[index];
    if (shard === undefined) throw new Error(`the index must be 0 to ${count - 1}, not ${rest[0]}`);
    console.log(shard.files.join(","));
    return;
  }
  if (command === "merge") {
    const [count, out, ...inputs] = rest;
    if (out === undefined) throw new Error("the command merge must have a count, an output file and the reports");
    const merged = mergeReports(inputs.map((path) => JSON.parse(readFileSync(path, "utf8")) as ShardReport), Number(count));
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(merged)}\n`);
    console.log(`${inputs.length} reports, ${Object.keys(merged.files).length} files: ${out}`);
    return;
  }
  throw new Error(`the command must be list or merge, not ${command}`);
};

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) main(process.argv.slice(2));
