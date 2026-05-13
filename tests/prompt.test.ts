import assert from "node:assert/strict";
import { test } from "./helpers.js";
import { appendPieSystemReminder, buildPieSystemReminder } from "../src/prompt.js";

await test("builds a wrapper-launched environment/session system reminder", () => {
  const reminder = buildPieSystemReminder({
    envName: "auto",
    envDir: "/home/arnold/.pi/agent/environments/auto",
    rootDir: "/home/arnold/.pi/agent",
    stickyEnvFile: "/home/arnold/.pi/agent/sessions/--x--/environment",
    sessionId: "019e-test",
    sessionName: "test session",
    sessionFile: "/home/arnold/.pi/agent/sessions/--x--/s.jsonl",
    cwd: "/home/arnold/.pi/agent",
    launchedThroughPie: true,
  });

  assert(reminder.startsWith("<system-reminder>"));
  assert(reminder.includes("was launched through `pie`"));
  assert(reminder.includes("name: auto"));
  assert(reminder.includes("PI_CODING_AGENT_DIR: /home/arnold/.pi/agent/environments/auto"));
  assert(reminder.includes("sticky env file: /home/arnold/.pi/agent/sessions/--x--/environment"));
  assert(reminder.includes("session name: test session"));
  assert(reminder.endsWith("</system-reminder>"));
});

await test("uses neutral reminder wording when loaded outside the pie wrapper", () => {
  const reminder = buildPieSystemReminder({
    envName: "auto",
    envDir: "/home/arnold/.pi/agent/environments/auto",
    rootDir: "/home/arnold/.pi/agent",
    cwd: "/home/arnold/.pi/agent",
  });

  assert(!reminder.includes("was launched through `pie`"));
  assert(reminder.includes("is using a pie-managed environment"));
});

await test("does not append a reminder without an environment name", () => {
  assert.equal(appendPieSystemReminder("base", { envName: undefined }), "base");
});

await test("appends exactly one reminder block", () => {
  const result = appendPieSystemReminder("base", {
    envName: "auto",
    envDir: "/env",
    rootDir: "/root",
    cwd: "/cwd",
  });

  assert.equal(result.split("<system-reminder>").length - 1, 1);
  assert(result.startsWith("base\n\n<system-reminder>"));
});
