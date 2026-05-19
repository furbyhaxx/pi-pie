import {
  getEnvironmentNameFromAgentDir,
  getSessionEnvironmentFile,
  resolvePieRootFromEnv,
  type EnvLike,
} from "./paths.js";

export interface PieRuntimeInfo {
  envName: string | undefined;
  envDir?: string;
  rootDir?: string;
  stickyEnvFile?: string;
  sessionId?: string;
  sessionName?: string;
  sessionFile?: string;
  cwd?: string;
  launchedThroughPie?: boolean;
}

export interface ResolvePieRuntimeInfoOptions {
  cwd: string;
  sessionId?: string;
  sessionName?: string;
  sessionFile?: string;
}

export function resolvePieRuntimeInfo(
  env: EnvLike = process.env,
  options: ResolvePieRuntimeInfoOptions,
): PieRuntimeInfo {
  const rootDir = resolvePieRootFromEnv(env);
  const envDir = env.PI_PIE_ENV_DIR || env.PI_CODING_AGENT_DIR;
  const envName = env.PI_PIE_ENV || getEnvironmentNameFromAgentDir(envDir);

  return {
    envName,
    envDir,
    rootDir,
    stickyEnvFile: env.PI_PIE_ENV_FILE || getSessionEnvironmentFile(rootDir, options.cwd),
    sessionId: options.sessionId,
    sessionName: options.sessionName,
    sessionFile: options.sessionFile,
    cwd: options.cwd,
    launchedThroughPie: Boolean(env.PI_PIE_ENV || env.PI_PIE_ROOT),
  };
}
