import { copyFile, lstat, mkdir, readdir, readlink, symlink } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { readStoredEnvironment } from "./env-store.js";
import { validateEnvironmentName } from "./env-resolver.js";
import { getEnvironmentDir, getEnvironmentsDir, getSharedAuthPath, getSharedSessionsPath } from "./paths.js";
import { ensureSharedEnvironmentLinks, type SharedLinkRepairResult } from "./symlinks.js";

export interface EnvironmentMutationResult {
  envDir: string;
  links: SharedLinkRepairResult;
}

export interface EnvironmentDoctorReport {
  ok: boolean;
  envDir: string;
  issues: string[];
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

async function assertDirectory(path: string, label: string): Promise<void> {
  const stat = await lstatOrUndefined(path);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`${label} not found at ${path}`);
  }
}

async function assertTargetDoesNotExist(path: string, label: string): Promise<void> {
  const stat = await lstatOrUndefined(path);
  if (stat) {
    throw new Error(`${label} already exists at ${path}`);
  }
}

export async function listEnvironments(root: string): Promise<string[]> {
  const envsDir = getEnvironmentsDir(root);
  const entries = await readdir(envsDir, { withFileTypes: true }).catch((error: unknown) => {
    if (typeof error === "object" && error && "code" in error && error.code === "ENOENT") return [];
    throw error;
  });

  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !name.startsWith("."))
    .sort((a, b) => a.localeCompare(b));
}

async function copyEnvironmentDirectory(sourceDir: string, targetDir: string, currentRelative = ""): Promise<void> {
  await mkdir(targetDir, { recursive: true });
  const entries = await readdir(sourceDir, { withFileTypes: true });

  for (const entry of entries) {
    const relativePath = currentRelative ? join(currentRelative, entry.name) : entry.name;
    if (relativePath === "auth.json" || relativePath === "sessions") {
      continue;
    }

    const sourcePath = join(sourceDir, entry.name);
    const targetPath = join(targetDir, entry.name);

    if (entry.isSymbolicLink()) {
      await mkdir(dirname(targetPath), { recursive: true });
      await symlink(await readlink(sourcePath), targetPath);
      continue;
    }

    if (entry.isDirectory()) {
      await copyEnvironmentDirectory(sourcePath, targetPath, relativePath);
      continue;
    }

    if (entry.isFile()) {
      await mkdir(dirname(targetPath), { recursive: true });
      await copyFile(sourcePath, targetPath);
    }
  }
}

export async function createEnvironment(options: { root: string; name: string }): Promise<EnvironmentMutationResult> {
  const name = validateEnvironmentName(options.name);
  const envDir = getEnvironmentDir(options.root, name);
  await assertTargetDoesNotExist(envDir, "Environment");

  const templateDir = getEnvironmentDir(options.root, ".template");
  const templateStat = await lstatOrUndefined(templateDir);
  if (templateStat?.isDirectory()) {
    await copyEnvironmentDirectory(templateDir, envDir);
  } else {
    await mkdir(envDir, { recursive: true });
  }

  return { envDir, links: await ensureSharedEnvironmentLinks({ root: options.root, envDir }) };
}

export async function cloneEnvironment(options: {
  root: string;
  source: string;
  target: string;
}): Promise<EnvironmentMutationResult> {
  const sourceName = validateEnvironmentName(options.source);
  const targetName = validateEnvironmentName(options.target);
  const sourceDir = getEnvironmentDir(options.root, sourceName);
  const targetDir = getEnvironmentDir(options.root, targetName);

  await assertDirectory(sourceDir, "Source environment");
  await assertTargetDoesNotExist(targetDir, "Target environment");
  await copyEnvironmentDirectory(sourceDir, targetDir);

  return { envDir: targetDir, links: await ensureSharedEnvironmentLinks({ root: options.root, envDir: targetDir }) };
}

export async function repairEnvironment(options: { root: string; name: string }): Promise<EnvironmentMutationResult> {
  const name = validateEnvironmentName(options.name);
  const envDir = getEnvironmentDir(options.root, name);
  await assertDirectory(envDir, "Environment");
  return { envDir, links: await ensureSharedEnvironmentLinks({ root: options.root, envDir }) };
}

async function inspectManagedLink(path: string, expectedTarget: string, issues: string[]): Promise<void> {
  const stat = await lstatOrUndefined(path);
  if (!stat) {
    issues.push(`${path} is missing`);
    return;
  }

  if (!stat.isSymbolicLink()) {
    const type = stat.isDirectory() ? "directory" : "file";
    issues.push(`${path} is a real ${type}, expected a symlink to ${expectedTarget}`);
    return;
  }

  const target = await readlink(path);
  if (target !== expectedTarget) {
    issues.push(`${path} points to ${target}, expected ${expectedTarget}`);
  }
}

export async function runEnvironmentDoctor(options: { root: string; name: string }): Promise<EnvironmentDoctorReport> {
  const name = validateEnvironmentName(options.name);
  const envDir = getEnvironmentDir(options.root, name);
  const issues: string[] = [];
  const envStat = await lstatOrUndefined(envDir);

  if (!envStat || !envStat.isDirectory()) {
    return { ok: false, envDir, issues: [`Environment '${name}' not found at ${envDir}`] };
  }

  await inspectManagedLink(join(envDir, "auth.json"), getSharedAuthPath(options.root), issues);
  await inspectManagedLink(join(envDir, "sessions"), getSharedSessionsPath(options.root), issues);

  return { ok: issues.length === 0, envDir, issues };
}

export async function getCurrentEnvironmentName(options: { root: string; cwd: string }): Promise<string | undefined> {
  return (await readStoredEnvironment({ root: options.root, cwd: options.cwd, migrateLegacy: true })).name;
}

export function formatEnvironmentList(envs: string[], current?: string): string {
  if (envs.length === 0) return "No environments found.";
  return envs.map((name) => `${name === current ? "*" : " "} ${name}`).join("\n");
}

export function formatDoctorReport(report: EnvironmentDoctorReport): string {
  if (report.ok) return `Environment OK: ${report.envDir}`;
  return [`Environment has issues: ${report.envDir}`, ...report.issues.map((issue) => `- ${issue}`)].join("\n");
}

export function describeEnvironmentMutation(action: string, result: EnvironmentMutationResult): string {
  return `${action}: ${result.envDir}\nauth.json: ${result.links.auth}\nsessions: ${result.links.sessions}`;
}

export function relativeToRoot(root: string, path: string): string {
  const rel = relative(root, path);
  return rel || ".";
}
