import assert from "node:assert/strict";
import { lstat, mkdir, readFile, readlink, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, withTempDir } from "./helpers.js";
import { createEnvironment, cloneEnvironment, listEnvironments, repairEnvironment, runEnvironmentDoctor } from "../src/env-operations.js";
import { getEnvironmentDir } from "../src/paths.js";

await test("lists only environment directories excluding dot templates", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    await mkdir(getEnvironmentDir(root, "auto"), { recursive: true });
    await mkdir(getEnvironmentDir(root, "default"), { recursive: true });
    await mkdir(getEnvironmentDir(root, ".template"), { recursive: true });
    await writeFile(join(root, "environments", "not-dir"), "x", "utf8");

    assert.deepEqual(await listEnvironments(root), ["auto", "default"]);
  });
});

await test("creates a new environment from .template and repairs shared links", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const template = getEnvironmentDir(root, ".template");
    await mkdir(join(template, "skills"), { recursive: true });
    await writeFile(join(template, "settings.json"), "{}", "utf8");
    await writeFile(join(template, "skills", "note.txt"), "copied", "utf8");

    const result = await createEnvironment({ root, name: "auto" });

    const envDir = getEnvironmentDir(root, "auto");
    assert.equal(result.envDir, envDir);
    assert.equal(await readFile(join(envDir, "settings.json"), "utf8"), "{}");
    assert.equal(await readFile(join(envDir, "skills", "note.txt"), "utf8"), "copied");
    assert.equal(await readlink(join(envDir, "auth.json")), join(root, "auth.json"));
    assert.equal(await readlink(join(envDir, "sessions")), join(root, "sessions"));
  });
});

await test("clones an environment recursively and recreates symlinks", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const src = getEnvironmentDir(root, "src");
    await mkdir(join(src, "nested"), { recursive: true });
    await writeFile(join(src, "settings.json"), "{\"x\":1}", "utf8");
    await writeFile(join(src, "target.txt"), "target", "utf8");
    await symlink("target.txt", join(src, "link.txt"));
    await symlink(join(root, "auth.json"), join(src, "auth.json"));
    await symlink(join(root, "sessions"), join(src, "sessions"));
    await writeFile(join(src, "nested", "file.txt"), "nested", "utf8");

    const result = await cloneEnvironment({ root, source: "src", target: "dst" });

    const dst = getEnvironmentDir(root, "dst");
    assert.equal(result.envDir, dst);
    assert.equal(await readFile(join(dst, "settings.json"), "utf8"), "{\"x\":1}");
    assert.equal(await readFile(join(dst, "nested", "file.txt"), "utf8"), "nested");
    assert.equal(await readlink(join(dst, "link.txt")), "target.txt");
    assert.equal((await lstat(join(dst, "link.txt"))).isSymbolicLink(), true);
    assert.equal(await readlink(join(dst, "auth.json")), join(root, "auth.json"));
    assert.equal(await readlink(join(dst, "sessions")), join(root, "sessions"));
  });
});

await test("clone refuses to overwrite an existing target environment", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    await mkdir(getEnvironmentDir(root, "src"), { recursive: true });
    await mkdir(getEnvironmentDir(root, "dst"), { recursive: true });

    await assert.rejects(() => cloneEnvironment({ root, source: "src", target: "dst" }), /already exists/);
  });
});

await test("doctor reports missing env and wrong symlinks", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    await mkdir(getEnvironmentDir(root, "auto"), { recursive: true });
    await symlink("/wrong", join(getEnvironmentDir(root, "auto"), "auth.json"));

    const report = await runEnvironmentDoctor({ root, name: "auto" });
    const missing = await runEnvironmentDoctor({ root, name: "missing" });

    assert.equal(report.ok, false);
    assert(report.issues.some((issue) => issue.includes("auth.json points to")));
    assert.equal(missing.ok, false);
    assert(missing.issues.some((issue) => issue.includes("not found")));
  });
});

await test("repair recreates shared links for an existing environment", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    await mkdir(getEnvironmentDir(root, "auto"), { recursive: true });

    const result = await repairEnvironment({ root, name: "auto" });

    assert.equal(result.envDir, getEnvironmentDir(root, "auto"));
    assert.equal(await readlink(join(result.envDir, "auth.json")), join(root, "auth.json"));
    assert.equal(await readlink(join(result.envDir, "sessions")), join(root, "sessions"));
  });
});
