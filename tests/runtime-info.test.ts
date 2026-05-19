import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "./helpers.js";
import { resolvePieRuntimeInfo } from "../src/runtime-info.js";

await test("resolves wrapper-provided pie runtime info", () => {
  const root = "/home/arnold/.pi/agent";
  const envDir = join(root, "environments", "auto");
  const cwd = "/work/project";
  const sessionFile = join(root, "sessions", "--work-project--", "session.jsonl");
  const stickyEnvFile = join(root, "sessions", "--work-project--", "environment");

  const info = resolvePieRuntimeInfo(
    {
      PI_PIE_ROOT: root,
      PI_PIE_ENV: "auto",
      PI_PIE_ENV_DIR: envDir,
      PI_CODING_AGENT_DIR: envDir,
      PI_PIE_ENV_FILE: stickyEnvFile,
    },
    {
      cwd,
      sessionId: "session-id",
      sessionName: "named session",
      sessionFile,
    },
  );

  assert.equal(info.envName, "auto");
  assert.equal(info.envDir, envDir);
  assert.equal(info.rootDir, root);
  assert.equal(info.stickyEnvFile, stickyEnvFile);
  assert.equal(info.sessionId, "session-id");
  assert.equal(info.sessionName, "named session");
  assert.equal(info.sessionFile, sessionFile);
  assert.equal(info.cwd, cwd);
  assert.equal(info.launchedThroughPie, true);
});

await test("derives managed environment info from PI_CODING_AGENT_DIR without wrapper vars", () => {
  const envDir = "/home/arnold/.pi/agent/environments/blue";
  const info = resolvePieRuntimeInfo(
    {
      PI_CODING_AGENT_DIR: envDir,
    },
    {
      cwd: "/work/project",
    },
  );

  assert.equal(info.envName, "blue");
  assert.equal(info.envDir, envDir);
  assert.equal(info.rootDir, "/home/arnold/.pi/agent");
  assert.equal(info.cwd, "/work/project");
  assert.equal(info.launchedThroughPie, false);
});
