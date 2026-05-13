import { readStoredEnvironment, type StoredEnvironmentSource } from "./env-store.js";

export const PI_SUBCOMMANDS = new Set(["install", "remove", "uninstall", "update", "list", "config"]);

export type Invocation =
  | { kind: "help" }
  | { kind: "list" }
  | { kind: "env-command"; args: string[] }
  | {
      kind: "launch";
      envName: string | undefined;
      explicitEnv: boolean;
      piArgs: string[];
      injectExtension: boolean;
      storedEnvSource: StoredEnvironmentSource;
      migratedLegacy: boolean;
    };

export interface ParseInvocationOptions {
  argv: string[];
  root: string;
  cwd: string;
}

export function validateEnvironmentName(name: string): string {
  const trimmed = name.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(trimmed) || trimmed.includes("..")) {
    throw new Error(`Invalid environment name "${name}". Use letters, numbers, dots, underscores, and dashes.`);
  }
  return trimmed;
}

export function isPiSubcommand(value: string): boolean {
  return PI_SUBCOMMANDS.has(value);
}

function isBareEnvironmentCandidate(value: string): boolean {
  return value.length > 0 && !value.startsWith("-") && !isPiSubcommand(value);
}

function stripPieOnlyFlags(argv: string[]): { args: string[]; injectExtension: boolean } {
  const args: string[] = [];
  let injectExtension = true;

  for (const arg of argv) {
    if (arg === "--no-pie-extension") {
      injectExtension = false;
      continue;
    }
    args.push(arg);
  }

  return { args, injectExtension };
}

export async function parseInvocation(options: ParseInvocationOptions): Promise<Invocation> {
  const [first] = options.argv;

  if (first === "-h" || first === "--help") {
    return { kind: "help" };
  }

  if (first === "-l" || first === "--list") {
    return { kind: "list" };
  }

  if (first === "env") {
    return { kind: "env-command", args: options.argv.slice(1) };
  }

  const { args, injectExtension } = stripPieOnlyFlags(options.argv);
  const firstForwarded = args[0];

  if (firstForwarded && isBareEnvironmentCandidate(firstForwarded)) {
    return {
      kind: "launch",
      envName: validateEnvironmentName(firstForwarded),
      explicitEnv: true,
      piArgs: args.slice(1),
      injectExtension,
      storedEnvSource: "none",
      migratedLegacy: false,
    };
  }

  const stored = await readStoredEnvironment({ root: options.root, cwd: options.cwd, migrateLegacy: true });

  return {
    kind: "launch",
    envName: stored.name ? validateEnvironmentName(stored.name) : undefined,
    explicitEnv: false,
    piArgs: args,
    injectExtension,
    storedEnvSource: stored.source,
    migratedLegacy: stored.migrated,
  };
}
