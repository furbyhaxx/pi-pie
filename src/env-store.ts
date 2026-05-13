import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { getLegacyEnvironmentFile, getSessionEnvironmentFile } from "./paths.js";

export type StoredEnvironmentSource = "session" | "legacy" | "none";

export interface StoredEnvironmentRead {
  name: string | undefined;
  source: StoredEnvironmentSource;
  migrated: boolean;
}

export interface StoredEnvironmentOptions {
  root: string;
  cwd: string;
}

export interface ReadStoredEnvironmentOptions extends StoredEnvironmentOptions {
  migrateLegacy?: boolean;
}

export function normalizeStoredEnvironmentName(content: string): string | undefined {
  const normalized = content.replace(/\s+/g, "");
  return normalized.length > 0 ? normalized : undefined;
}

async function readEnvironmentFile(path: string): Promise<string | undefined> {
  try {
    const content = await readFile(path, "utf8");
    return normalizeStoredEnvironmentName(content);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

export async function writeStoredEnvironment(options: StoredEnvironmentOptions & { name: string }): Promise<string> {
  const path = getSessionEnvironmentFile(options.root, options.cwd);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${options.name}\n`, "utf8");
  return path;
}

export async function writeStoredEnvironmentIfChanged(
  options: StoredEnvironmentOptions & { name: string },
): Promise<{ path: string; written: boolean }> {
  const path = getSessionEnvironmentFile(options.root, options.cwd);
  const currentName = await readEnvironmentFile(path);
  if (currentName === options.name) {
    return { path, written: false };
  }

  await writeStoredEnvironment(options);
  return { path, written: true };
}

export async function readStoredEnvironment(options: ReadStoredEnvironmentOptions): Promise<StoredEnvironmentRead> {
  const sessionPath = getSessionEnvironmentFile(options.root, options.cwd);
  const sessionName = await readEnvironmentFile(sessionPath);
  if (sessionName) {
    return { name: sessionName, source: "session", migrated: false };
  }

  const legacyPath = getLegacyEnvironmentFile(options.cwd);
  const legacyName = await readEnvironmentFile(legacyPath);
  if (!legacyName) {
    return { name: undefined, source: "none", migrated: false };
  }

  if (options.migrateLegacy) {
    await writeStoredEnvironment({ root: options.root, cwd: options.cwd, name: legacyName });
    return { name: legacyName, source: "legacy", migrated: true };
  }

  return { name: legacyName, source: "legacy", migrated: false };
}
