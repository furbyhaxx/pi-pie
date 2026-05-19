import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { runEnvCommand } from "../src/env-commands.js";
import { appendPieSystemReminder } from "../src/prompt.js";
import { resolvePieRootFromEnv } from "../src/paths.js";
import { resolvePieRuntimeInfo } from "../src/runtime-info.js";

function splitArgs(args: string): string[] {
  return args.trim().length === 0 ? [] : args.trim().split(/\s+/);
}

function resolveInfo(pi: ExtensionAPI, ctx: { cwd: string; sessionManager?: unknown }) {
  const sessionManager = ctx.sessionManager as
    | {
        getSessionId?: () => string;
        getSessionFile?: () => string | undefined;
      }
    | undefined;

  return resolvePieRuntimeInfo(process.env, {
    cwd: ctx.cwd,
    sessionId: sessionManager?.getSessionId?.(),
    sessionName: pi.getSessionName?.(),
    sessionFile: sessionManager?.getSessionFile?.(),
  });
}

function emitCommandOutput(
  ctx: { hasUI?: boolean; ui?: { notify?: (message: string, type?: "info" | "warning" | "error") => void } },
  output: string,
  exitCode: number,
): void {
  const trimmed = output.trimEnd();
  if (!trimmed) return;

  if (ctx.hasUI && ctx.ui?.notify) {
    ctx.ui.notify(trimmed, exitCode === 0 ? "info" : "error");
    return;
  }

  const stream = exitCode === 0 ? process.stdout : process.stderr;
  stream.write(`${trimmed}\n`);
}

export default function pieExtension(pi: ExtensionAPI): void {
  pi.on("before_agent_start", async (event, ctx) => ({
    systemPrompt: appendPieSystemReminder(event.systemPrompt, resolveInfo(pi, ctx)),
  }));

  pi.registerCommand("env", {
    description: "Manage pie environments (status, list, create, clone, path, doctor, repair, migrate)",
    handler: async (args, ctx) => {
      const root = resolvePieRootFromEnv(process.env);
      const result = await runEnvCommand({ root, cwd: ctx.cwd }, splitArgs(args));
      emitCommandOutput(ctx, result.stdout ?? result.stderr ?? "", result.exitCode);
    },
  });
}
