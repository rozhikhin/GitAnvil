# Proposal: 002-linux-windows-support

## Why

GitAnvil targets desktop developers on both **Linux** and **Windows**. A cross-platform audit uncovered POSIX-only assumptions (`/dev/null` in `git diff --no-index`), Windows drive root stripping in `RepoPath`, CRLF sensitivity in Git CLI parsers, octal-escaped UTF-8 filenames (`core.quotepath`), and missing Git-for-Windows binary discovery fallback when `git.exe` is not on the default GUI `PATH`.

## What Changes

- **Repository Workspace**: Preserve Windows drive roots (`C:\`, `C:/`), UNC paths (`\\server\share\repo`), and POSIX root (`/`) in `RepoPath`; add standard Git-for-Windows fallback discovery in `GitCliRunner` plus `-c core.quotepath=false -c i18n.logOutputEncoding=UTF-8`.
- **Diff Viewer**: Replace `/dev/null` untracked diff invocation with an OS-independent `readUntrackedFileDiff` reader with path-containment validation, CRLF normalization, and NUL-byte binary detection.
- **Parsers & Integration Tests**: Normalize CRLF in `GitBranchParser`, `GitLogParser`, `GitStatusParser`, and `getShelfEntries()`; test Cyrillic/UTF-8 filenames and binary untracked files on real Git repositories.
- **Packaging & CI**: Add `electron-builder.yml` (`AppImage`/`deb` for Linux, `nsis`/`portable` for Windows), set Windows AppUserModelId & `autoHideMenuBar` in Main, and run CI on `[ubuntu-latest, windows-latest]`.

## Rollback Plan

Revert the cross-platform hardening commit on `main`. No persistent schema migration is required.
