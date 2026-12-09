# ADR-003: Native Git CLI Adapter Behind `GitRepositoryPort`

## Status

Accepted (2026-12-09)

## Context

We need reliable access to Git status, commit logs, branches, tags, diffs, and commit creation while remaining resilient against command injection and maintainable across platforms.

## Decision

Implement `GitCliAdapter` using Node's `child_process.execFile('git', args, ...)` with:

- `shell: false` (default in `execFile`, preventing shell metacharacter injection),
- explicit `--` separator before user-controlled path arguments,
- `-c core.quotepath=false` and `-c i18n.logOutputEncoding=UTF-8` for unescaped UTF-8 filenames across Linux and Windows,
- Windows Git discovery fallback (`ProgramFiles`, `ProgramFiles(x86)`, `LocalAppData`) when `git` is absent from GUI `PATH`,
- `GIT_TERMINAL_PROMPT=0` and `LC_ALL=C` for non-interactive, deterministic parsing,
- OS-independent untracked file diff calculation (`node:fs/promises` + containment check + CRLF normalization + NUL-byte binary detection) instead of POSIX `/dev/null`,
- machine-readable Git formats (`--porcelain=v2 -z`, record/unit separators `\x1e`/`\x1f`, `for-each-ref`).

## Alternatives Considered

- **`dugite`**: Bundles an isolated Git binary (~50+ MB), useful for distribution later, but heavier for initial development.
- **`simple-git`**: Convenient wrapper, but adds another abstraction over raw formatting and still requires custom parsers for high-density DAG/diff data.

## Consequences

- Respects the user's system Git, SSH agent, credential helpers, and GPG signing setup.
- Because `GitCliAdapter` sits behind `GitRepositoryPort`, migrating to `dugite` or a hybrid backend later requires zero changes in `src/core` or `src/renderer`.
