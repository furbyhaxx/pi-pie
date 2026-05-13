import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "./helpers.js";
import {
  expandTilde,
  getEnvironmentDir,
  getEnvironmentsDir,
  getLegacyEnvironmentFile,
  getSessionEnvironmentFile,
  resolvePieRootFromEnv,
  sanitizeCwdForSession,
} from "../src/paths.js";

await test("sanitizes cwd like pi's session manager", () => {
  assert.equal(
    sanitizeCwdForSession("/home/arnold/.pi/agent/agents"),
    "--home-arnold-.pi-agent-agents--",
  );
  assert.equal(sanitizeCwdForSession("/tmp"), "--tmp--");
});

await test("stores sticky env in the shared session directory for the cwd", () => {
  assert.equal(
    getSessionEnvironmentFile("/home/arnold/.pi/agent", "/home/arnold/.pi/agent/agents"),
    join("/home/arnold/.pi/agent", "sessions", "--home-arnold-.pi-agent-agents--", "environment"),
  );
});

await test("keeps the legacy cwd env file path addressable for migration", () => {
  assert.equal(getLegacyEnvironmentFile("/work/project"), join("/work/project", ".pi", "environment"));
});

await test("derives env paths from the pie root", () => {
  assert.equal(getEnvironmentsDir("/root/.pi/agent"), join("/root/.pi/agent", "environments"));
  assert.equal(getEnvironmentDir("/root/.pi/agent", "auto"), join("/root/.pi/agent", "environments", "auto"));
});

await test("resolves pie root from PI_PIE_ROOT first", () => {
  assert.equal(resolvePieRootFromEnv({ PI_PIE_ROOT: "/pie/root", PI_CODING_AGENT_DIR: "/ignored" }), "/pie/root");
});

await test("resolves pie root from an active environment PI_CODING_AGENT_DIR", () => {
  assert.equal(
    resolvePieRootFromEnv({ PI_CODING_AGENT_DIR: "/home/arnold/.pi/agent/environments/auto" }),
    "/home/arnold/.pi/agent",
  );
});

await test("resolves pie root from a plain PI_CODING_AGENT_DIR", () => {
  assert.equal(resolvePieRootFromEnv({ PI_CODING_AGENT_DIR: "/home/arnold/.pi/agent" }), "/home/arnold/.pi/agent");
});

await test("expands tilde paths", () => {
  assert.equal(expandTilde("~/x", "/home/test"), join("/home/test", "x"));
  assert.equal(expandTilde("~", "/home/test"), "/home/test");
  assert.equal(expandTilde("/already/absolute", "/home/test"), "/already/absolute");
});
