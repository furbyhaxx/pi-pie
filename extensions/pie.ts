import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { runEnvCommand } from "../src/env-commands.js";
import { appendPieSystemReminder, type PieSystemReminderInfo } from "../src/prompt.js";
import {
  getEnvironmentNameFromAgentDir,
  getSessionEnvironmentFile,
  resolvePieRootFromEnv,
} from "../src/paths.js";

function splitArgs(args: string): string[] {
  return args.trim().length === 0 ? [] : args.trim().split(/\s+/);
}

function resolveInfo(pi: ExtensionAPI, ctx: { cwd: string; sessionManager?: unknown }): PieSystemReminderInfo {
  const rootDir = resolvePieRootFromEnv(process.env);
  const envDir = process.env.PI_PIE_ENV_DIR || process.env.PI_CODING_AGENT_DIR;
  const envName = process.env.PI_PIE_ENV || getEnvironmentNameFromAgentDir(envDir);
  const sessionManager = ctx.sessionManager as
    | {
        getSessionId?: () => string;
        getSessionFile?: () => string | undefined;
      }
    | undefined;

  return {
    envName,
    envDir,
    rootDir,
    stickyEnvFile: process.env.PI_PIE_ENV_FILE || getSessionEnvironmentFile(rootDir, ctx.cwd),
    sessionId: sessionManager?.getSessionId?.(),
    sessionName: pi.getSessionName?.(),
    sessionFile: sessionManager?.getSessionFile?.(),
    cwd: ctx.cwd,
    launchedThroughPie: Boolean(process.env.PI_PIE_ENV || process.env.PI_PIE_ROOT),
  };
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
