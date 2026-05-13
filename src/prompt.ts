export interface PieSystemReminderInfo {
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

function formatLine(label: string, value: string | undefined): string | undefined {
  return value ? `- ${label}: ${value}` : undefined;
}

export function buildPieSystemReminder(info: PieSystemReminderInfo): string {
  if (!info.envName) return "";

  const environmentLines = [
    formatLine("name", info.envName),
    formatLine("PI_CODING_AGENT_DIR", info.envDir),
    formatLine("shared root", info.rootDir),
    formatLine("sticky env file", info.stickyEnvFile),
  ].filter((line): line is string => Boolean(line));

  const sessionLines = [
    formatLine("session id", info.sessionId),
    formatLine("session name", info.sessionName),
    formatLine("session file", info.sessionFile),
    formatLine("cwd", info.cwd),
  ].filter((line): line is string => Boolean(line));

  const headline = info.launchedThroughPie
    ? "This pi process was launched through `pie`."
    : "This pi process is using a pie-managed environment.";

  return `<system-reminder>
${headline}

Environment:
${environmentLines.join("\n")}

Session:
${sessionLines.length > 0 ? sessionLines.join("\n") : "- session: unavailable"}

Use PI_CODING_AGENT_DIR for environment-local pi config. Auth and sessions are shared through the pie root.
</system-reminder>`;
}

export function appendPieSystemReminder(basePrompt: string, info: PieSystemReminderInfo): string {
  const reminder = buildPieSystemReminder(info);
  if (!reminder) return basePrompt;
  return `${basePrompt}\n\n${reminder}`;
}
