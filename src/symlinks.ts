import { mkdir, lstat, readlink, symlink, unlink } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { getSharedAuthPath, getSharedSessionsPath } from "./paths.js";

export type LinkRepairStatus = "ok" | "created" | "replaced";

export interface SharedLinkRepairResult {
  auth: LinkRepairStatus;
  sessions: LinkRepairStatus;
}

export interface EnsureSharedEnvironmentLinksOptions {
  root: string;
  envDir: string;
}

async function lstatOrUndefined(path: string) {
  try {
    return await lstat(path);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

async function ensureSymlink(options: {
  linkPath: string;
  targetPath: string;
  kind: "file" | "dir";
  realPathDescription: string;
}): Promise<LinkRepairStatus> {
  const existing = await lstatOrUndefined(options.linkPath);
  if (!existing) {
    await mkdir(dirname(options.linkPath), { recursive: true });
    await symlink(options.targetPath, options.linkPath, options.kind);
    return "created";
  }

  if (!existing.isSymbolicLink()) {
    const type = existing.isDirectory() ? "directory" : "file";
    throw new Error(
      `pie: refusing to overwrite real ${type} ${options.linkPath} (expected a symlink to ${options.realPathDescription})`,
    );
  }

  const currentTarget = await readlink(options.linkPath);
  if (currentTarget === options.targetPath) {
    return "ok";
  }

  await unlink(options.linkPath);
  await symlink(options.targetPath, options.linkPath, options.kind);
  return "replaced";
}

export async function ensureSharedEnvironmentLinks(
  options: EnsureSharedEnvironmentLinksOptions,
): Promise<SharedLinkRepairResult> {
  await mkdir(options.envDir, { recursive: true });
  await mkdir(getSharedSessionsPath(options.root), { recursive: true });

  const authTarget = getSharedAuthPath(options.root);
  const sessionsTarget = getSharedSessionsPath(options.root);

  return {
    auth: await ensureSymlink({
      linkPath: join(options.envDir, "auth.json"),
      targetPath: authTarget,
      kind: "file",
      realPathDescription: authTarget,
    }),
    sessions: await ensureSymlink({
      linkPath: join(options.envDir, "sessions"),
      targetPath: sessionsTarget,
      kind: "dir",
      realPathDescription: sessionsTarget,
    }),
  };
}

export function formatSharedLinkRepairResult(result: SharedLinkRepairResult): string {
  return `auth.json: ${result.auth}, sessions: ${result.sessions}`;
}

export function isManagedSharedLinkName(path: string): boolean {
  const name = basename(path);
  return name === "auth.json" || name === "sessions";
}
