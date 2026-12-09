# Tasks: 002-linux-windows-support

## 1. Specs, ADRs & Packaging

- [x] Author OpenSpec change `002-linux-windows-support` and update canonical specs + `project.md`
- [x] Update `ADR-001` and `ADR-003`, add `electron-builder.yml`, update `README.md`

## 2. Core & Infrastructure Fixes (TDD)

- [x] Add Windows drive root, UNC, and POSIX root tests in `RepoPath.spec.ts` and update `RepoPath.ts`
- [x] Add CRLF resilience tests and `\r\n` normalization in Git parsers
- [x] Add `GitCliRunner.spec.ts` and implement UTF-8 config flags + Windows Git fallback discovery
- [x] Replace `/dev/null` untracked diff in `GitCliAdapter.ts` with `readUntrackedFileDiff` and add real Git integration tests for UTF-8/Cyrillic & binary files

## 3. Electron Main & Dual-OS CI

- [x] Set Windows `AppUserModelId` and `autoHideMenuBar: true` in `src/main/index.ts`
- [x] Update `.github/workflows/ci.yml` to run matrix `[ubuntu-latest, windows-latest]`
- [x] Run `npm run format`, `npm run verify`, and `npm run test:coverage`
