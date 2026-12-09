# Design: 002-linux-windows-support

## Decisions

1. **Pure `RepoPath` normalization**: Keep `RepoPath` in `src/core` completely free of `node:path` by normalizing drive roots (`^[A-Za-z]:[\\/]+$`) and POSIX root (`^\/+$`) via deterministic string rules.
2. **OS-independent Untracked Diff**: Read untracked files inside `GitCliAdapter` using `node:fs/promises` + `node:path.resolve` with strict prefix containment (`absFile === absRepo || absFile.startsWith(absRepo + sep)`), avoiding POSIX `/dev/null`.
3. **Git CLI Encoding & Discovery**: Prepend `-c core.quotepath=false -c i18n.logOutputEncoding=UTF-8` on every `GitCliRunner` call. On `win32`, probe standard Git for Windows locations (`ProgramFiles`, `ProgramFiles(x86)`, `LocalAppData`) if `git` returns `ENOENT`.
4. **Dual-OS CI & Packaging**: Configure `electron-builder.yml` and GitHub Actions matrix for `ubuntu-latest` and `windows-latest`.
