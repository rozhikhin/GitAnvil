# GitAnvil Project Specification

## Vision

GitAnvil brings clarity, high information density, and fast workflows into a standalone desktop Git client targeting **Linux** (`AppImage`, `deb`) and **Windows** (`nsis`, `portable`), built on Electron, React, and TypeScript.

## Product Roadmap

- **Phase 1 — Walking Skeleton (Completed)**:
  - Workbench shell (Dark & Light themes, Top Toolbar, Tool Stripe, Status Bar, Command Palette)
  - Local Repository opening + rich interactive Demo Workspace
  - Git Log with deterministic multi-lane SVG DAG, branch/tag pills, column headers, keyboard navigation, filters, Commit Details
  - Commit Tool Window with Changelists (create, move, group selection, delete), subject-length indicator, Amend, Pre-commit checks
  - Diff Viewer with Unified and Side-by-Side modes
  - Branches tree (`HEAD`, `Local`, `Remote`, `Tags`) and Shelf preview
  - Linux (`AppImage`, `deb`) and Windows (`nsis`, `portable`) cross-platform support and dual-OS CI
- **Phase 2 — Core Git Operations (Completed)**:
  - Checkout, Create Branch, Merge, Rebase, Cherry-Pick, Fetch/Pull/Push with progress & credential status
  - Interactive Shelve / Unshelve and Git Stash management
  - Hunk/line-level partial staging and reverting
- **Phase 3 — Advanced Git Workflows (Completed)**:
  - 3-Way Merge Conflict Resolver (Theirs / Result / Yours)
  - Interactive Rebase visual editor (pick, reword, edit, squash, fixup, drop)
  - File History, Annotate / Git Blame gutter, Submodules, Worktrees
- **Phase 4 — Polish & Distribution (Completed)**:
  - Multi-tab repository workspaces, Virtualized rendering for 100k+ commits, signed `electron-builder` packaging & tag releases

## Bounded Contexts & Ubiquitous Language

- **Repository (`repository`)**: `RepositoryInfo`, `RepoPath`, `HeadState`, `WorkspaceSnapshot`
- **History (`history`)**: `Commit`, `CommitHash`, `CommitFilter`, `CommitGraphRow`, `DagLayoutService`
- **Changes (`changes`)**: `FileChange`, `Changelist`, `ChangelistManager`, `CommitMessage`, `FileDiff`, `DiffHunk`, `SideBySideRow`
- **Branches (`branches`)**: `Branch`, `BranchRef`, `Tag`, `ShelfEntry`

## Quality Gates

Every change MUST pass `npm run verify`:

1. `npm run typecheck`
2. `npm run lint` (including Hexagonal/DDD boundary rules)
3. `npm run openspec:validate`
4. `npm run test` (unit + real Git CLI integration + React UI tests)
5. `npm run build`

## Git Branching & Release Conventions

- **`main`**: Always green and releasable; release artifacts and tags (`v0.1.0`, `v0.2.0`, …) live on `main`.
- **Per-Change Working Branches (Phase 2+)**: Develop each OpenSpec change on its own branch off `main` (`feat/<change-id>`, `fix/<change-id>`, `chore/<slug>`, `refactor/<slug>`), verify with `npm run verify`, archive the OpenSpec change, merge into `main`, and delete the branch.
