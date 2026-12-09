# Design: 010-file-history-and-blame

## Architecture & Parsers

- **`history` Domain & Application**:
  - `FileHistoryEntry` captures `commit`, `pathAtCommit`, `previousPath`, and `status` so inspecting diffs for pre-rename revisions uses `entry.pathAtCommit` cleanly.
  - `BlameLine` captures `lineNumber`, `originalLineNumber`, `commitHash`, `shortHash`, `authorName`, `authorEmail`, `authoredAt`, `summary`, `content`, and `isUncommitted`.
  - `GetFileHistoryUseCase` validates `filePath` (non-empty, no leading `-`) and `limit` (`1..500`, default `100`). `GetFileBlameUseCase` validates `filePath` and optional `commitHash` via `CommitHash`.
- **Git Parsers (`src/infrastructure/git/parsers/`)**:
  - `GitFileHistoryParser` parses `git log --follow --name-status` using `\x1e`/`\x1f` record/field separators, extracting `R<score>\told\tnew`, `A\tpath`, `D\tpath`, and `M\tpath` entries cross-platform (CRLF/LF resilient).
  - `GitBlameParser` parses `git blame --porcelain` while caching per-commit metadata (`author`, `author-mail`, `author-time`, `summary`) in a `Map` and flagging `0{40}` lines as `isUncommitted: true`.
- **Security**:
  - `GitCliAdapter` verifies `resolveContainedFilePath(repoPath, filePath)` and passes `--` before user-controlled file paths with `shell: false`.
