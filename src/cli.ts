#!/usr/bin/env node
import { spawn } from "node:child_process";
import { access, lstat } from "node:fs/promises";
import { join } from "node:path";
import { buildPiArgs, isDirectCliInvocation } from "./cli-args.js";
import { runEnvCommand } from "./env-commands.js";
import { listEnvironments } from "./env-operations.js";
import { parseInvocation } from "./env-resolver.js";
import { writeStoredEnvironmentIfChanged } from "./env-store.js";
import { ensureSharedEnvironmentLinks } from "./symlinks.js";
import { getEnvironmentDir, getPackageRootFromImportMetaUrl, getSessionEnvironmentFile, resolvePieRootFromEnv } from "./paths.js";

export function usage(root: string): string {
  return `pie — pi environment wrapper

Usage:
  pie                    Run pi using the cwd session environment if present, otherwise plain pi
  pie <env> [args...]    Run pi with ${root}/environments/<env>/ as PI_CODING_AGENT_DIR
  pie -l, --list         List available environments
  pie env <command>      Manage environments
  pie -h, --help         Show this help

Environment commands:
  pie env list
  pie env current
  pie env create <name>
  pie env clone <src> <dst>
  pie env path [name]
  pie env doctor [name]
  pie env repair [name]
  pie env migrate

Wrapper flags:
  --no-pie-extension     Do not inject the pie extension into the wrapped pi process

Shared across environments:
  auth     ${root}/auth.json
  sessions ${root}/sessions
`;
}

async function pathExistsDirectory(path: string): Promise<boolean> {
  try {
    return (await lstat(path)).isDirectory();
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "ENOENT") return false;
    throw error;
  }
}

async function printEnvironmentList(root: string): Promise<void> {
  const envs = await listEnvironments(root);
  if (envs.length === 0) {
    console.error(`No environments found in ${join(root, "environments")}`);
    return;
  }
  console.log(envs.join("\n"));
}

function signalExitCode(signal: NodeJS.Signals): number {
  const signalNumbers: Partial<Record<NodeJS.Signals, number>> = {
    SIGHUP: 1,
    SIGINT: 2,
    SIGTERM: 15,
  };
  return 128 + (signalNumbers[signal] ?? 1);
}

export async function spawnPi(piArgs: string[], env: NodeJS.ProcessEnv): Promise<never> {
  const child = spawn("pi", piArgs, { stdio: "inherit", env });

  const forwardSignal = (signal: NodeJS.Signals) => {
    if (!child.killed) child.kill(signal);
  };

  process.once("SIGINT", forwardSignal);
  process.once("SIGTERM", forwardSignal);
  process.once("SIGHUP", forwardSignal);

  return await new Promise<never>((resolve) => {
    child.on("exit", (code, signal) => {
      process.removeListener("SIGINT", forwardSignal);
      process.removeListener("SIGTERM", forwardSignal);
      process.removeListener("SIGHUP", forwardSignal);
      if (signal) process.exit(signalExitCode(signal));
      process.exit(code ?? 1);
      resolve(undefined as never);
    });

    child.on("error", (error) => {
      process.removeListener("SIGINT", forwardSignal);
      process.removeListener("SIGTERM", forwardSignal);
      process.removeListener("SIGHUP", forwardSignal);
      console.error(`pie: failed to start pi: ${error.message}`);
      process.exit(127);
      resolve(undefined as never);
    });
  });
}

export async function main(argv = process.argv.slice(2), cwd = process.cwd(), env = process.env): Promise<void> {
  const root = resolvePieRootFromEnv(env);
  const packageRoot = getPackageRootFromImportMetaUrl(import.meta.url);
  const extensionPath = join(packageRoot, "extensions", "pie.ts");

  const invocation = await parseInvocation({ argv, root, cwd });

  switch (invocation.kind) {
    case "help":
      console.log(usage(root));
      return;

    case "list":
      await printEnvironmentList(root);
      return;

    case "env-command": {
      const result = await runEnvCommand({ root, cwd }, invocation.args);
      if (result.stdout) process.stdout.write(result.stdout);
      if (result.stderr) process.stderr.write(result.stderr);
      process.exitCode = result.exitCode;
      return;
    }

    case "launch": {
      if (!invocation.envName) {
        await spawnPi(invocation.piArgs, { ...env });
        return;
      }

      const envDir = getEnvironmentDir(root, invocation.envName);
      if (!(await pathExistsDirectory(envDir))) {
        console.error(`pie: environment '${invocation.envName}' not found at ${envDir}`);
        console.error("Available environments:");
        await printEnvironmentList(root);
        process.exitCode = 1;
        return;
      }

      await writeStoredEnvironmentIfChanged({ root, cwd, name: invocation.envName });
      await ensureSharedEnvironmentLinks({ root, envDir });

      await access(extensionPath).catch(() => {
        throw new Error(`pie extension not found at ${extensionPath}`);
      });

      const childEnv = {
        ...env,
        PI_CODING_AGENT_DIR: envDir,
        PI_PIE_ROOT: root,
        PI_PIE_ENV: invocation.envName,
        PI_PIE_ENV_DIR: envDir,
        PI_PIE_ENV_FILE: getSessionEnvironmentFile(root, cwd),
      };

      const childArgs = buildPiArgs({
        piArgs: invocation.piArgs,
        extensionPath,
        injectExtension: invocation.injectExtension,
      });

      await spawnPi(childArgs, childEnv);
      return;
    }
  }
}

if (isDirectCliInvocation(import.meta.url, process.argv[1])) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? `pie: ${error.message}` : String(error));
    process.exit(1);
  });
}
