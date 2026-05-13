import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { test, withTempDir } from "./helpers.js";
import { writeStoredEnvironment } from "../src/env-store.js";
import { getEnvironmentDir } from "../src/paths.js";
import { parseInvocation, validateEnvironmentName } from "../src/env-resolver.js";

await test("validates simple environment names", () => {
  assert.equal(validateEnvironmentName("auto"), "auto");
  assert.equal(validateEnvironmentName("dev.local-1"), "dev.local-1");
  assert.throws(() => validateEnvironmentName("../oops"), /Invalid environment name/);
  assert.throws(() => validateEnvironmentName(""), /Invalid environment name/);
});

await test("treats first bare non-subcommand arg as explicit env", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const cwd = join(dir, "project");
    await mkdir(getEnvironmentDir(root, "auto"), { recursive: true });

    const result = await parseInvocation({ argv: ["auto", "-p", "hello"], root, cwd });

    assert.equal(result.kind, "launch");
    assert.equal(result.envName, "auto");
    assert.equal(result.explicitEnv, true);
    assert.deepEqual(result.piArgs, ["-p", "hello"]);
  });
});

await test("does not treat pi subcommands as env names", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const cwd = join(dir, "project");
    await mkdir(getEnvironmentDir(root, "auto"), { recursive: true });
    await writeStoredEnvironment({ root, cwd, name: "auto" });

    const result = await parseInvocation({ argv: ["install", "npm:@furbyhaxx/pi-pie"], root, cwd });

    assert.equal(result.kind, "launch");
    assert.equal(result.envName, "auto");
    assert.equal(result.explicitEnv, false);
    assert.deepEqual(result.piArgs, ["install", "npm:@furbyhaxx/pi-pie"]);
  });
});

await test("parses pie env subcommands before launch resolution", async () => {
  await withTempDir(async (dir) => {
    const result = await parseInvocation({ argv: ["env", "list"], root: join(dir, "agent"), cwd: join(dir, "project") });

    assert.deepEqual(result, { kind: "env-command", args: ["list"] });
  });
});

await test("supports legacy -l and --list", async () => {
  await withTempDir(async (dir) => {
    assert.deepEqual(await parseInvocation({ argv: ["-l"], root: join(dir, "agent"), cwd: dir }), { kind: "list" });
    assert.deepEqual(await parseInvocation({ argv: ["--list"], root: join(dir, "agent"), cwd: dir }), { kind: "list" });
  });
});

await test("strips --no-pie-extension from forwarded pi args", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const cwd = join(dir, "project");
    await mkdir(getEnvironmentDir(root, "auto"), { recursive: true });
    await writeStoredEnvironment({ root, cwd, name: "auto" });

    const result = await parseInvocation({ argv: ["--no-pie-extension", "-p", "hello"], root, cwd });

    assert.equal(result.kind, "launch");
    assert.equal(result.injectExtension, false);
    assert.deepEqual(result.piArgs, ["-p", "hello"]);
  });
});

await test("launches plain pi when there is no explicit or stored env", async () => {
  await withTempDir(async (dir) => {
    const result = await parseInvocation({ argv: ["-p", "hello"], root: join(dir, "agent"), cwd: join(dir, "project") });

    assert.equal(result.kind, "launch");
    assert.equal(result.envName, undefined);
    assert.deepEqual(result.piArgs, ["-p", "hello"]);
  });
});
