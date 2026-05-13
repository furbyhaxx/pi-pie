# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-05-13

### Added
- Initial `@furbyhaxx/pi-pie` package.
- TypeScript `pie` CLI wrapper for named `PI_CODING_AGENT_DIR` environments.
- Session-directory sticky environment tracking at `<root>/sessions/<sanitized-cwd>/environment`.
- Legacy `./.pi/environment` migration without automatic deletion.
- Safe shared `auth.json` and `sessions` symlink repair for environments.
- `pie env list/current/create/clone/path/doctor/repair/migrate` commands.
- Recursive environment cloning that recreates symlinks and managed shared links.
- Injected single-file pi extension at `extensions/pie.ts`.
- Automatic system-prompt reminder with environment, session, and cwd metadata.
- `/env` pi command for status, list, create, clone, path, doctor, repair, and migrate actions.
- Unit tests for path derivation, env storage, invocation parsing, symlink safety, env operations, CLI arg injection, prompt reminders, and extension registration.
