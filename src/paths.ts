import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type EnvLike = Record<string, string | undefined>;

export function expandTilde(input: string, home = homedir()): string {
  if (input === "~") return home;
  if (input.startsWith("~/")) return join(home, input.slice(2));
  return input;
}

export function normalizeDir(input: string, home = homedir()): string {
  return resolve(expandTilde(input, home));
}

export function sanitizeCwdForSession(cwd: string): string {
  return `--${cwd.replace(/^[/\\]/, "").replace(/[/\\:]/g, "-")}--`;
}

export function getSessionsRoot(root: string): string {
  return join(root, "sessions");
}

export function getSessionDir(root: string, cwd: string): string {
  return join(getSessionsRoot(root), sanitizeCwdForSession(cwd));
}

export function getSessionEnvironmentFile(root: string, cwd: string): string {
  return join(getSessionDir(root, cwd), "environment");
}

export function getLegacyEnvironmentFile(cwd: string): string {
  return join(cwd, ".pi", "environment");
}

export function getEnvironmentsDir(root: string): string {
  return join(root, "environments");
}

export function getEnvironmentDir(root: string, name: string): string {
  return join(getEnvironmentsDir(root), name);
}

export function getSharedAuthPath(root: string): string {
  return join(root, "auth.json");
}

export function getSharedSessionsPath(root: string): string {
  return join(root, "sessions");
}

export function isEnvironmentAgentDir(agentDir: string): boolean {
  return basename(dirname(agentDir)) === "environments";
}

export function getEnvironmentNameFromAgentDir(agentDir: string | undefined): string | undefined {
  if (!agentDir) return undefined;
  const normalized = normalizeDir(agentDir);
  return isEnvironmentAgentDir(normalized) ? basename(normalized) : undefined;
}

export function resolvePieRootFromEnv(env: EnvLike = process.env, home = homedir()): string {
  const explicitRoot = env.PI_PIE_ROOT;
  if (explicitRoot && explicitRoot.trim()) {
    return normalizeDir(explicitRoot.trim(), home);
  }

  const agentDir = env.PI_CODING_AGENT_DIR?.trim()
    ? normalizeDir(env.PI_CODING_AGENT_DIR.trim(), home)
    : join(home, ".pi", "agent");

  if (isEnvironmentAgentDir(agentDir)) {
    return dirname(dirname(agentDir));
  }

  return agentDir;
}

export function getPackageRootFromImportMetaUrl(importMetaUrl: string): string {
  const filePath = fileURLToPath(importMetaUrl);
  return dirname(dirname(filePath));
}
