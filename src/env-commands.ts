import { getCurrentEnvironmentName, cloneEnvironment, createEnvironment, describeEnvironmentMutation, formatDoctorReport, formatEnvironmentList, listEnvironments, repairEnvironment, runEnvironmentDoctor } from "./env-operations.js";
import { readStoredEnvironment } from "./env-store.js";
import { validateEnvironmentName } from "./env-resolver.js";
import { getEnvironmentDir, getSessionEnvironmentFile, getLegacyEnvironmentFile } from "./paths.js";

export interface EnvCommandContext {
  root: string;
  cwd: string;
}

export interface EnvCommandResult {
  exitCode: number;
  stdout?: string;
  stderr?: string;
}

function ok(stdout: string): EnvCommandResult {
  return { exitCode: 0, stdout: stdout.endsWith("\n") ? stdout : `${stdout}\n` };
}

function fail(message: string): EnvCommandResult {
  return { exitCode: 1, stderr: message.endsWith("\n") ? message : `${message}\n` };
}

export function envCommandUsage(): string {
  return `pie env — manage pi environments

Usage:
  pie env list
  pie env current
  pie env create <name>
  pie env clone <src> <dst>
  pie env path [name]
  pie env doctor [name]
  pie env repair [name]
  pie env migrate

Notes:
  Switching the active running pi process is intentionally not supported.
  Launch with an environment using: pie <name> [pi args...]
`;
}

async function resolveNameFromArgsOrStored(ctx: EnvCommandContext, nameArg: string | undefined): Promise<string | undefined> {
  if (nameArg) return validateEnvironmentName(nameArg);
  return getCurrentEnvironmentName(ctx);
}

export async function runEnvCommand(ctx: EnvCommandContext, args: string[]): Promise<EnvCommandResult> {
  const [command = "current", ...rest] = args;

  try {
    switch (command) {
      case "help":
      case "--help":
      case "-h":
        return ok(envCommandUsage());

      case "list": {
        const current = await getCurrentEnvironmentName(ctx);
        return ok(formatEnvironmentList(await listEnvironments(ctx.root), current));
      }

      case "current":
      case "status": {
        const stored = await readStoredEnvironment({ root: ctx.root, cwd: ctx.cwd, migrateLegacy: true });
        const lines = [
          `root: ${ctx.root}`,
          `cwd: ${ctx.cwd}`,
          `environment: ${stored.name ?? "(none)"}`,
          `source: ${stored.source}`,
          `migrated legacy: ${stored.migrated ? "yes" : "no"}`,
          `sticky env file: ${getSessionEnvironmentFile(ctx.root, ctx.cwd)}`,
          `legacy env file: ${getLegacyEnvironmentFile(ctx.cwd)}`,
        ];
        if (stored.name) lines.push(`env dir: ${getEnvironmentDir(ctx.root, stored.name)}`);
        return ok(lines.join("\n"));
      }

      case "create": {
        const [name] = rest;
        if (!name) return fail("Usage: pie env create <name>");
        return ok(describeEnvironmentMutation("Created environment", await createEnvironment({ root: ctx.root, name })));
      }

      case "clone": {
        const [source, target] = rest;
        if (!source || !target) return fail("Usage: pie env clone <src> <dst>");
        return ok(describeEnvironmentMutation("Cloned environment", await cloneEnvironment({ root: ctx.root, source, target })));
      }

      case "path": {
        const name = await resolveNameFromArgsOrStored(ctx, rest[0]);
        if (!name) return fail("No current environment. Use `pie env path <name>` or launch `pie <name>` first.");
        return ok(getEnvironmentDir(ctx.root, name));
      }

      case "doctor": {
        const name = await resolveNameFromArgsOrStored(ctx, rest[0]);
        if (!name) return fail("No current environment. Use `pie env doctor <name>` or launch `pie <name>` first.");
        const report = await runEnvironmentDoctor({ root: ctx.root, name });
        return { exitCode: report.ok ? 0 : 1, [report.ok ? "stdout" : "stderr"]: `${formatDoctorReport(report)}\n` };
      }

      case "repair": {
        const name = await resolveNameFromArgsOrStored(ctx, rest[0]);
        if (!name) return fail("No current environment. Use `pie env repair <name>` or launch `pie <name>` first.");
        return ok(describeEnvironmentMutation("Repaired environment", await repairEnvironment({ root: ctx.root, name })));
      }

      case "migrate": {
        const stored = await readStoredEnvironment({ root: ctx.root, cwd: ctx.cwd, migrateLegacy: true });
        if (!stored.name) return ok("No legacy or session environment found to migrate.");
        if (stored.migrated) return ok(`Migrated legacy environment '${stored.name}' to ${getSessionEnvironmentFile(ctx.root, ctx.cwd)}`);
        return ok(`Environment already stored in ${stored.source}: ${stored.name}`);
      }

      case "use":
      case "switch":
        return fail("`pie env use` is intentionally not supported. Launch with `pie <name> [pi args...]` instead.");

      default:
        return fail(`Unknown pie env command '${command}'.\n\n${envCommandUsage()}`);
    }
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}
