import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { test, withTempDir } from "./helpers.js";
import pieExtension from "../extensions/pie.js";

await test("registers /env and appends pie runtime info before agent start", async () => {
  await withTempDir(async (dir) => {
    const root = join(dir, "agent");
    const envDir = join(root, "environments", "auto");
    const cwd = join(dir, "project");
    await mkdir(envDir, { recursive: true });
    await mkdir(cwd, { recursive: true });

    const previous = { ...process.env };
    process.env.PI_PIE_ROOT = root;
    process.env.PI_PIE_ENV = "auto";
    process.env.PI_PIE_ENV_DIR = envDir;
    process.env.PI_CODING_AGENT_DIR = envDir;

    const handlers = new Map<string, Function>();
    const commands = new Map<string, { description: string; handler: Function }>();
    const pi = {
      on(name: string, handler: Function) {
        handlers.set(name, handler);
      },
      registerCommand(name: string, command: { description: string; handler: Function }) {
        commands.set(name, command);
      },
      getSessionName() {
        return "named session";
      },
    };

    try {
      await pieExtension(pi as never);

      assert(commands.has("env"));
      assert.equal(commands.get("env")?.description.includes("Manage pie environments"), true);

      const beforeAgentStart = handlers.get("before_agent_start");
      assert(beforeAgentStart);

      const result = await beforeAgentStart(
        { systemPrompt: "base" },
        {
          cwd,
          sessionManager: {
            getSessionId: () => "session-id",
            getSessionFile: () => join(root, "sessions", "--project--", "s.jsonl"),
          },
        },
      );

      assert(result.systemPrompt.includes("base\n\n<system-reminder>"));
      assert(result.systemPrompt.includes("name: auto"));
      assert(result.systemPrompt.includes(`PI_CODING_AGENT_DIR: ${envDir}`));
      assert(result.systemPrompt.includes("session name: named session"));
    } finally {
      process.env = previous;
    }
  });
});
