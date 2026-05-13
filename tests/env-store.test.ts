import assert from "node:assert/strict";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, withTempDir } from "./helpers.js";
import { getLegacyEnvironmentFile, getSessionEnvironmentFile } from "../src/paths.js";
import { readStoredEnvironment, writeStoredEnvironment, writeStoredEnvironmentIfChanged } from "../src/env-store.js";

await test("writes sticky env to the shared cwd session directory", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const cwd = join(dir, "project");
    await mkdir(cwd, { recursive: true });

    await writeStoredEnvironment({ root, cwd, name: "auto" });

    assert.equal(await readFile(getSessionEnvironmentFile(root, cwd), "utf8"), "auto\n");
  });
});

await test("prefers session env file over legacy cwd file", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const cwd = join(dir, "project");
    await mkdir(join(cwd, ".pi"), { recursive: true });
    await writeFile(getLegacyEnvironmentFile(cwd), "auto\n", "utf8");
    await writeStoredEnvironment({ root, cwd, name: "default" });

    const result = await readStoredEnvironment({ root, cwd, migrateLegacy: true });

    assert.deepEqual(result, { name: "default", source: "session", migrated: false });
  });
});

await test("migrates legacy cwd env file when no session env exists", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const cwd = join(dir, "project");
    await mkdir(join(cwd, ".pi"), { recursive: true });
    await writeFile(getLegacyEnvironmentFile(cwd), " auto \n", "utf8");

    const result = await readStoredEnvironment({ root, cwd, migrateLegacy: true });

    assert.deepEqual(result, { name: "auto", source: "legacy", migrated: true });
    assert.equal(await readFile(getSessionEnvironmentFile(root, cwd), "utf8"), "auto\n");
  });
});

await test("returns none for missing or blank env files", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const cwd = join(dir, "project");
    await mkdir(join(cwd, ".pi"), { recursive: true });
    await writeFile(getLegacyEnvironmentFile(cwd), " \n\t", "utf8");

    const result = await readStoredEnvironment({ root, cwd, migrateLegacy: true });

    assert.deepEqual(result, { name: undefined, source: "none", migrated: false });
  });
});

await test("skips rewriting sticky env file when the value is unchanged", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const cwd = join(dir, "project");
    await writeStoredEnvironment({ root, cwd, name: "auto" });
    const path = getSessionEnvironmentFile(root, cwd);
    const before = await stat(path);

    const result = await writeStoredEnvironmentIfChanged({ root, cwd, name: "auto" });
    const after = await stat(path);

    assert.equal(result.written, false);
    assert.equal(after.mtimeMs, before.mtimeMs);
  });
});
