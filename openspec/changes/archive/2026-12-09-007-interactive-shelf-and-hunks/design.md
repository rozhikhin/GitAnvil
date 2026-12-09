# Design: 007-interactive-shelf-and-hunks

## Key Decisions

1. **Pure Unified Patch Synthesis (`PatchBuilderService`)**: Whole-hunk and line-level partial patches are constructed purely in `src/core/changes/domain/services/PatchBuilderService.ts` from parsed `FileDiff` hunks, converting unselected deletions to context (forward) or unselected additions to context (reverse) and omitting unselected opposite lines.
2. **Temp-File-Free `git apply` via Stdin**: `GitCliRunner.runWithStdin` streams patches directly to `git apply --recount --whitespace=nowarn -` (`spawn`, `shell: false`), avoiding temporary patch files and path-escaping issues on Linux and Windows.
3. **Scoped Diff Inspection**: `GetFileDiffOptions.scope` separates `'unstaged'` (`git diff -- <file>`), `'staged'` (`git diff --cached -- <file>`), and `'head'` (`git diff HEAD -- <file>`) so `DiffViewer` accurately displays stageable vs unstageable hunks.
4. **In-Memory Demo Parity**: `DemoRepositoryAdapter` tracks shelved entries and staged/unstaged hunk state in memory so interactive shelf and partial hunk actions work smoothly in Demo mode as well as real Git repositories.
