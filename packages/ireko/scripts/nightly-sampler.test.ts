import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { assert, constantFrom, property } from "fast-check";
import { describe, expect, it } from "vitest";

// The step of the mutation tests in nightly.yml starts a sampler in the background and stops it at its end. The tests
// start the lines of the workflow with bash, as GitHub Actions does, and with a short child in place of Stryker.
const workflow = readFileSync(new URL("../../../.github/workflows/nightly.yml", import.meta.url), "utf8").split("\n");
const last = workflow.findIndex((line) => line.includes(`trap 'kill "$sampler"`));
const first = workflow.lastIndexOf("          (", last);
const sampler = workflow.slice(first, last + 1).map((line) => line.slice(10)).join("\n");

/** This function starts the sampler and the child, and gives the end of the run. A run over the limit of 5 s has an error. */
const run = (script: string, child: string) => {
  const r = spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", `${script}\n${child}`], { encoding: "utf8", timeout: 5_000 });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, error: r.error?.message };
};
const good = { status: 0, stdout: "", stderr: "", error: undefined };

describe.skipIf(process.platform === "win32")("the sampler of the runner use in the nightly workflow", () => {
  it("is the whole block of the step, and it ends with the trap of its stop", () => {
    expect(sampler).toMatch(/^\(\n/);
    expect(sampler).toContain("\nsampler=$!\n");
  });

  // A builtin child ends before the sampler gets to its trap, so many of these runs stop the sampler there.
  it("writes no message of the shell, and holds no output open, for a child that ends at once", () => {
    const child = constantFrom("true", ":", "/bin/sh -c 'exit 0'", "sleep 0.01", "sleep 0.05");
    assert(property(child, (one) => {
      expect(run(sampler, one)).toEqual(good);
    }), { seed: 20_261_222, numRuns: 40, endOnFailure: true });
  });

  it("keeps the exit code of the child", () => {
    expect(run(sampler, "exit 3")).toEqual({ ...good, status: 3 });
  });

  // The sampler stops itself between the start of its sleep and the next command. A trap with a copy of the number of the
  // previous sleep leaves the new sleep, which then holds the output open for its 10 s.
  it("stops the sleep that started just before the stop", () => {
    const gap = 'sleep 10 & wait "$!"';
    expect(sampler.split(gap)).toHaveLength(2);
    expect(run(sampler.replace(gap, `sleep 10 & /bin/sh -c 'kill -TERM "$PPID"'; wait "$!"`), "sleep 0.5")).toEqual(good);
  });
});
