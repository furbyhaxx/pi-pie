import assert from "node:assert/strict";
import { mkdir, readlink, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, withTempDir } from "./helpers.js";
import { ensureSharedEnvironmentLinks } from "../src/symlinks.js";

await test("creates shared auth and sessions symlinks", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const envDir = join(root, "environments", "auto");
    await mkdir(envDir, { recursive: true });
    await writeFile(join(root, "auth.json"), "{}", "utf8");

    const result = await ensureSharedEnvironmentLinks({ root, envDir });

    assert.equal(await readlink(join(envDir, "auth.json")), join(root, "auth.json"));
    assert.equal(await readlink(join(envDir, "sessions")), join(root, "sessions"));
    assert.equal(result.auth, "created");
    assert.equal(result.sessions, "created");
  });
});

await test("replaces wrong symlinks", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const envDir = join(root, "environments", "auto");
    await mkdir(envDir, { recursive: true });
    await symlink("/wrong/auth.json", join(envDir, "auth.json"));
    await symlink("/wrong/sessions", join(envDir, "sessions"));

    const result = await ensureSharedEnvironmentLinks({ root, envDir });

    assert.equal(await readlink(join(envDir, "auth.json")), join(root, "auth.json"));
    assert.equal(await readlink(join(envDir, "sessions")), join(root, "sessions"));
    assert.equal(result.auth, "replaced");
    assert.equal(result.sessions, "replaced");
  });
});

await test("refuses to overwrite a real auth file", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const envDir = join(root, "environments", "auto");
    await mkdir(envDir, { recursive: true });
    await writeFile(join(envDir, "auth.json"), "{}", "utf8");

    await assert.rejects(() => ensureSharedEnvironmentLinks({ root, envDir }), /refusing to overwrite real file/);
  });
});

await test("refuses to overwrite a real sessions directory", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const envDir = join(root, "environments", "auto");
    await mkdir(join(envDir, "sessions"), { recursive: true });

    await assert.rejects(() => ensureSharedEnvironmentLinks({ root, envDir }), /refusing to overwrite real directory/);
  });
});
