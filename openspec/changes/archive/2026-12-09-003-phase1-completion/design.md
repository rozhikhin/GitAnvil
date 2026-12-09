# Design: 003-phase1-completion

## Technical Design

1. **Changelist Deletion Flow**:
   - `IPC_CHANNELS.CHANGELIST_DELETE` (`'changelist:delete'`) validated via `DeleteChangelistRequestSchema` (`{ repoPath, changelistId }`).
   - `ManageChangelistUseCase.deleteChangelist(repoPath, changelistId)` delegates to `ChangelistManager.deleteChangelist(changelistId)` (which preserves `Default Changelist` and reassigns orphaned files into `Default Changelist`) and persists state.
2. **Ancestor-Accurate Demo Branch Filtering**:
   - `DemoRepositoryAdapter.getCommitLog` resolves the target branch's `lastCommitHash` (or `HEAD`), builds a hash lookup map, and performs a BFS/DFS over `parentHashes` to include only true ancestors of the selected branch.
3. **UI Parity & Accessibility**:
   - `BranchesPane` renders a dedicated `HEAD` section above `Local`, `Remote`, and `Tags`.
   - `GitLogView` exposes column headers and `ArrowUp`/`ArrowDown` selection traversal.
   - `CommitDetailsPane` shows the full 40-char commit hash and all `commit.refs` badges.
   - `CommitPanel` computes per-changelist selection state (`checked` / `indeterminate` / `unchecked`) and shows a delete button on custom changelists.
4. **OpenSpec Archive Validation**:
   - `scripts/validate-openspec.mjs` validates canonical specs under `openspec/specs/`, any active changes under `openspec/changes/`, and archived changes under `openspec/changes/archive/`.
