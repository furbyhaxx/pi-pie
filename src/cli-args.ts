import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PI_MANAGEMENT_SUBCOMMANDS = new Set(["install", "remove", "uninstall", "update", "list", "config"]);
export const PI_MANAGEMENT_FLAGS = new Set(["--help", "-h", "--version", "-v", "--list-models", "--export"]);

export interface BuildPiArgsOptions {
  piArgs: string[];
  extensionPath: string;
  injectExtension: boolean;
}

export function isPiManagementInvocation(piArgs: string[]): boolean {
  const first = piArgs[0];
  if (!first) return false;
  if (PI_MANAGEMENT_SUBCOMMANDS.has(first)) return true;
  if (PI_MANAGEMENT_FLAGS.has(first)) return true;
  return false;
}

export function buildPiArgs(options: BuildPiArgsOptions): string[] {
  if (!options.injectExtension || isPiManagementInvocation(options.piArgs)) {
    return [...options.piArgs];
  }

  return ["-e", options.extensionPath, ...options.piArgs];
}

export function isDirectCliInvocation(importMetaUrl: string, argvPath: string | undefined): boolean {
  if (!argvPath) return false;

  const importPath = fileURLToPath(importMetaUrl);
  try {
    return realpathSync(importPath) === realpathSync(argvPath);
  } catch {
    return resolve(importPath) === resolve(argvPath);
  }
}
