import { z } from 'zod';

export const ThemeModeSchema = z.enum(['dark', 'light']);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

export const MIN_UI_FONT_SIZE = 9;
export const MAX_UI_FONT_SIZE = 24;
export const DEFAULT_UI_FONT_SIZE = 13;

export const UiFontSizeSchema = z.number().int().min(MIN_UI_FONT_SIZE).max(MAX_UI_FONT_SIZE);

export function clampUiFontSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_UI_FONT_SIZE;
  return Math.max(MIN_UI_FONT_SIZE, Math.min(MAX_UI_FONT_SIZE, Math.round(value)));
}

export const WorkspaceSettingsSchema = z.object({
  theme: ThemeModeSchema,
  uiFontSize: UiFontSizeSchema,
});
export type WorkspaceSettingsDto = z.infer<typeof WorkspaceSettingsSchema>;

export const SetUiFontSizeRequestSchema = z.object({
  uiFontSize: UiFontSizeSchema,
});
export type SetUiFontSizeRequestDto = z.infer<typeof SetUiFontSizeRequestSchema>;

export const ChangeStatusSchema = z.enum([
  'modified',
  'added',
  'deleted',
  'renamed',
  'untracked',
  'conflicted',
]);
export type ChangeStatusDto = z.infer<typeof ChangeStatusSchema>;

export const RefKindSchema = z.enum(['head', 'local-branch', 'remote-branch', 'tag']);
export type RefKindDto = z.infer<typeof RefKindSchema>;

export const CommitRefSchema = z.object({
  name: z.string(),
  kind: RefKindSchema,
});
export type CommitRefDto = z.infer<typeof CommitRefSchema>;

export const ActiveGitOperationSchema = z.enum(['merge', 'rebase', 'cherry-pick']);
export type ActiveGitOperationDto = z.infer<typeof ActiveGitOperationSchema>;

export const RepositoryInfoSchema = z.object({
  id: z.string(),
  name: z.string(),
  path: z.string(),
  isDemo: z.boolean(),
  currentBranch: z.string().nullable(),
  headCommitHash: z.string().nullable(),
  isDetachedHead: z.boolean(),
  ahead: z.number().int().nonnegative(),
  behind: z.number().int().nonnegative(),
  activeOperation: ActiveGitOperationSchema.nullable().optional(),
  remotes: z.array(z.string()).optional(),
});
export type RepositoryInfoDto = z.infer<typeof RepositoryInfoSchema>;

export const BranchSchema = z.object({
  name: z.string(),
  fullName: z.string(),
  kind: z.enum(['local', 'remote']),
  isHead: z.boolean(),
  upstream: z.string().nullable(),
  ahead: z.number().int().nonnegative(),
  behind: z.number().int().nonnegative(),
  lastCommitHash: z.string(),
  isFavorite: z.boolean(),
});
export type BranchDto = z.infer<typeof BranchSchema>;

export const TagSchema = z.object({
  name: z.string(),
  targetHash: z.string(),
});
export type TagDto = z.infer<typeof TagSchema>;

export const CommitSchema = z.object({
  hash: z.string(),
  shortHash: z.string(),
  parentHashes: z.array(z.string()),
  authorName: z.string(),
  authorEmail: z.string(),
  authoredAt: z.string(),
  subject: z.string(),
  body: z.string(),
  refs: z.array(CommitRefSchema),
});
export type CommitDto = z.infer<typeof CommitSchema>;

export const GraphEdgeSchema = z.object({
  fromLane: z.number().int().nonnegative(),
  toLane: z.number().int().nonnegative(),
  colorIndex: z.number().int().nonnegative(),
  kind: z.enum(['straight', 'branch-out', 'merge-in']),
  targetHash: z.string(),
});
export type GraphEdgeDto = z.infer<typeof GraphEdgeSchema>;

export const GraphLaneSlotSchema = z.object({
  lane: z.number().int().nonnegative(),
  colorIndex: z.number().int().nonnegative(),
});
export type GraphLaneSlotDto = z.infer<typeof GraphLaneSlotSchema>;

export const CommitGraphRowSchema = z.object({
  commit: CommitSchema,
  lane: z.number().int().nonnegative(),
  colorIndex: z.number().int().nonnegative(),
  hasIncomingEdge: z.boolean(),
  activeLanes: z.array(z.number().int().nonnegative()),
  passThroughLanes: z.array(GraphLaneSlotSchema),
  convergedFromLanes: z.array(z.number().int().nonnegative()),
  convergedFromSlots: z.array(GraphLaneSlotSchema),
  edgesToParents: z.array(GraphEdgeSchema),
});
export type CommitGraphRowDto = z.infer<typeof CommitGraphRowSchema>;

export const DagLayoutCursorSlotSchema = z.object({
  expectedHash: z.string(),
  colorIndex: z.number().int().nonnegative(),
});
export type DagLayoutCursorSlotDto = z.infer<typeof DagLayoutCursorSlotSchema>;

export const DagLayoutCursorSchema = z.object({
  lanes: z.array(DagLayoutCursorSlotSchema.nullable()),
  nextColor: z.number().int().nonnegative(),
  maxLanes: z.number().int().positive(),
});
export type DagLayoutCursorDto = z.infer<typeof DagLayoutCursorSchema>;

export const FileChangeSchema = z.object({
  path: z.string(),
  oldPath: z.string().nullable(),
  status: ChangeStatusSchema,
  staged: z.boolean(),
  unstaged: z.boolean(),
  insertions: z.number().int().nonnegative().nullable(),
  deletions: z.number().int().nonnegative().nullable(),
});
export type FileChangeDto = z.infer<typeof FileChangeSchema>;

export const ChangelistSchema = z.object({
  id: z.string(),
  name: z.string(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  comment: z.string(),
  files: z.array(FileChangeSchema),
});
export type ChangelistDto = z.infer<typeof ChangelistSchema>;

export const DiffLineSchema = z.object({
  kind: z.enum(['context', 'add', 'delete']),
  oldLineNumber: z.number().int().positive().nullable(),
  newLineNumber: z.number().int().positive().nullable(),
  content: z.string(),
});
export type DiffLineDto = z.infer<typeof DiffLineSchema>;

export const SideBySideRowSchema = z.object({
  left: DiffLineSchema.nullable(),
  right: DiffLineSchema.nullable(),
});
export type SideBySideRowDto = z.infer<typeof SideBySideRowSchema>;

export const DiffHunkSchema = z.object({
  header: z.string(),
  oldStart: z.number().int().nonnegative(),
  oldLines: z.number().int().nonnegative(),
  newStart: z.number().int().nonnegative(),
  newLines: z.number().int().nonnegative(),
  lines: z.array(DiffLineSchema),
  sideBySideRows: z.array(SideBySideRowSchema),
});
export type DiffHunkDto = z.infer<typeof DiffHunkSchema>;

export const FileDiffSchema = z.object({
  filePath: z.string(),
  oldPath: z.string().nullable(),
  status: ChangeStatusSchema,
  isBinary: z.boolean(),
  hunks: z.array(DiffHunkSchema),
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
});
export type FileDiffDto = z.infer<typeof FileDiffSchema>;

export const ShelfEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  branchName: z.string(),
  createdAt: z.string(),
  files: z.array(FileChangeSchema),
});
export type ShelfEntryDto = z.infer<typeof ShelfEntrySchema>;

export const CommitDetailsSchema = z.object({
  commit: CommitSchema,
  changedFiles: z.array(FileChangeSchema),
});
export type CommitDetailsDto = z.infer<typeof CommitDetailsSchema>;

export const WorkspaceSnapshotSchema = z.object({
  repository: RepositoryInfoSchema,
  branches: z.array(BranchSchema),
  tags: z.array(TagSchema),
  commitGraph: z.array(CommitGraphRowSchema),
  maxGraphLanes: z.number().int().positive(),
  changelists: z.array(ChangelistSchema),
  shelfEntries: z.array(ShelfEntrySchema),
  totalChangesCount: z.number().int().nonnegative(),
  hasMoreCommits: z.boolean().optional(),
  nextCommitSkip: z.number().int().nonnegative().optional(),
  dagCursor: DagLayoutCursorSchema.nullable().optional(),
});
export type WorkspaceSnapshotDto = z.infer<typeof WorkspaceSnapshotSchema>;

export const WorkspaceTabSchema = z.object({
  path: z.string().trim().min(1),
  name: z.string().trim().min(1),
  isDemo: z.boolean(),
  currentBranch: z.string().nullable().optional(),
});
export type WorkspaceTabDto = z.infer<typeof WorkspaceTabSchema>;

export const RecentRepositorySchema = z.object({
  name: z.string(),
  path: z.string(),
  isDemo: z.boolean(),
  lastOpenedAt: z.string(),
});
export type RecentRepositoryDto = z.infer<typeof RecentRepositorySchema>;

export const InitialWorkspaceStateSchema = z.object({
  appVersion: z.string(),
  theme: ThemeModeSchema,
  uiFontSize: UiFontSizeSchema,
  activeRepoPath: z.string(),
  openTabs: z.array(WorkspaceTabSchema),
  recentRepositories: z.array(RecentRepositorySchema),
  snapshot: WorkspaceSnapshotSchema,
});
export type InitialWorkspaceStateDto = z.infer<typeof InitialWorkspaceStateSchema>;

export const ActivateTabRequestSchema = z.object({
  repoPath: z.string().trim().min(1, 'Repository path is required'),
  includeSnapshot: z.boolean().optional(),
});
export type ActivateTabRequestDto = z.infer<typeof ActivateTabRequestSchema>;

export const CloseTabRequestSchema = z.object({
  repoPath: z.string().trim().min(1, 'Repository path is required'),
});
export type CloseTabRequestDto = z.infer<typeof CloseTabRequestSchema>;

export const TabMutationResultSchema = z.object({
  openTabs: z.array(WorkspaceTabSchema),
  activeRepoPath: z.string().trim().min(1),
  snapshot: WorkspaceSnapshotSchema.nullable(),
});
export type TabMutationResultDto = z.infer<typeof TabMutationResultSchema>;

// Request schemas

export const OpenRepositoryRequestSchema = z.object({
  repoPath: z.string().trim().min(1, 'Repository path is required'),
});
export type OpenRepositoryRequestDto = z.infer<typeof OpenRepositoryRequestSchema>;

export const CommitFilterSchema = z.object({
  query: z.string().optional(),
  branch: z.string().optional(),
  author: z.string().optional(),
  skip: z.number().int().nonnegative().optional(),
  limit: z.number().int().min(1).max(5000).optional(),
});
export type CommitFilterDto = z.infer<typeof CommitFilterSchema>;

export const GetSnapshotRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  filter: CommitFilterSchema.optional(),
});
export type GetSnapshotRequestDto = z.infer<typeof GetSnapshotRequestSchema>;

export const GetCommitLogPageRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  filter: CommitFilterSchema.optional(),
  cursor: DagLayoutCursorSchema.nullable().optional(),
});
export type GetCommitLogPageRequestDto = z.infer<typeof GetCommitLogPageRequestSchema>;

export const CommitLogPageResultSchema = z.object({
  rows: z.array(CommitGraphRowSchema),
  maxLanes: z.number().int().positive(),
  hasMore: z.boolean(),
  nextSkip: z.number().int().nonnegative(),
  cursor: DagLayoutCursorSchema.nullable(),
});
export type CommitLogPageResultDto = z.infer<typeof CommitLogPageResultSchema>;

export const GetCommitDetailsRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  commitHash: z.string().trim().min(4),
});
export type GetCommitDetailsRequestDto = z.infer<typeof GetCommitDetailsRequestSchema>;

export const DiffScopeSchema = z.enum(['head', 'unstaged', 'staged']);
export type DiffScopeDto = z.infer<typeof DiffScopeSchema>;

export const GetFileDiffRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  filePath: z.string().trim().min(1),
  commitHash: z.string().trim().min(4).optional(),
  staged: z.boolean().optional(),
  scope: DiffScopeSchema.optional(),
  stashRef: z.string().trim().min(1).optional(),
});
export type GetFileDiffRequestDto = z.infer<typeof GetFileDiffRequestSchema>;

export const CommitRequestSchema = z
  .object({
    repoPath: z.string().trim().min(1),
    message: z.string().trim().min(1, 'Commit message must not be empty'),
    paths: z.array(z.string().trim().min(1)),
    amend: z.boolean().optional(),
  })
  .refine((data) => data.amend === true || data.paths.length > 0, {
    message: 'Select at least one file to commit',
    path: ['paths'],
  });
export type CommitRequestDto = z.infer<typeof CommitRequestSchema>;

export const CommitResultSchema = z.object({
  commitHash: z.string(),
  snapshot: WorkspaceSnapshotSchema,
});
export type CommitResultDto = z.infer<typeof CommitResultSchema>;

export const CreateChangelistRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  name: z.string().trim().min(1, 'Changelist name must not be empty').max(80),
});
export type CreateChangelistRequestDto = z.infer<typeof CreateChangelistRequestSchema>;

export const MoveFileToChangelistRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  filePath: z.string().trim().min(1),
  targetChangelistId: z.string().trim().min(1),
});
export type MoveFileToChangelistRequestDto = z.infer<typeof MoveFileToChangelistRequestSchema>;

export const SetActiveChangelistRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  changelistId: z.string().trim().min(1),
});
export type SetActiveChangelistRequestDto = z.infer<typeof SetActiveChangelistRequestSchema>;

export const DeleteChangelistRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  changelistId: z.string().trim().min(1),
});
export type DeleteChangelistRequestDto = z.infer<typeof DeleteChangelistRequestSchema>;

export const SetThemeRequestSchema = z.object({
  theme: ThemeModeSchema,
});
export type SetThemeRequestDto = z.infer<typeof SetThemeRequestSchema>;

export const CheckoutKindSchema = z.enum(['branch', 'remote-branch', 'commit']);
export type CheckoutKindDto = z.infer<typeof CheckoutKindSchema>;

export const CheckoutRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  target: z.string().trim().min(1, 'Checkout target is required'),
  kind: CheckoutKindSchema.optional(),
});
export type CheckoutRequestDto = z.infer<typeof CheckoutRequestSchema>;

export const CreateBranchRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  name: z.string().trim().min(1, 'Branch name must not be empty'),
  startPoint: z.string().trim().min(1).optional(),
  checkout: z.boolean().default(true),
});
export type CreateBranchRequestDto = z.infer<typeof CreateBranchRequestSchema>;

export const DeleteBranchRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  name: z.string().trim().min(1, 'Branch name must not be empty'),
  force: z.boolean().default(false),
});
export type DeleteBranchRequestDto = z.infer<typeof DeleteBranchRequestSchema>;

export const MergeBranchRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  sourceBranch: z.string().trim().min(1, 'Source branch is required'),
  noFastForward: z.boolean().optional(),
});
export type MergeBranchRequestDto = z.infer<typeof MergeBranchRequestSchema>;

export const RebaseBranchRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  ontoBranch: z.string().trim().min(1, 'Target branch is required'),
});
export type RebaseBranchRequestDto = z.infer<typeof RebaseBranchRequestSchema>;

export const CherryPickRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  commitHash: z.string().trim().min(4, 'Commit hash is required'),
});
export type CherryPickRequestDto = z.infer<typeof CherryPickRequestSchema>;

export const AbortOperationRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  operation: ActiveGitOperationSchema,
});
export type AbortOperationRequestDto = z.infer<typeof AbortOperationRequestSchema>;

export const BranchOperationResultSchema = z.object({
  summary: z.string(),
  snapshot: WorkspaceSnapshotSchema,
});
export type BranchOperationResultDto = z.infer<typeof BranchOperationResultSchema>;

export const RemoteSyncOperationSchema = z.enum(['fetch', 'pull', 'push']);
export type RemoteSyncOperationDto = z.infer<typeof RemoteSyncOperationSchema>;

export const PullStrategySchema = z.enum(['merge', 'rebase', 'ff-only']);
export type PullStrategyDto = z.infer<typeof PullStrategySchema>;

export const RemoteProgressEventSchema = z.object({
  repoPath: z.string(),
  operation: RemoteSyncOperationSchema,
  phase: z.string(),
  percent: z.number().int().min(0).max(100).nullable(),
  finished: z.boolean(),
});
export type RemoteProgressEventDto = z.infer<typeof RemoteProgressEventSchema>;

export const FetchRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  remote: z.string().trim().min(1).optional(),
  prune: z.boolean().default(true),
});
export type FetchRequestDto = z.infer<typeof FetchRequestSchema>;

export const PullRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  remote: z.string().trim().min(1).optional(),
  branch: z.string().trim().min(1).optional(),
  strategy: PullStrategySchema.default('merge'),
});
export type PullRequestDto = z.infer<typeof PullRequestSchema>;

export const PushRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  remote: z.string().trim().min(1).optional(),
  branch: z.string().trim().min(1).optional(),
  setUpstream: z.boolean().optional(),
  forceWithLease: z.boolean().optional(),
});
export type PushRequestDto = z.infer<typeof PushRequestSchema>;

export const CreateShelfRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  name: z.string().trim().min(1, 'Shelf name must not be empty').max(120),
  paths: z.array(z.string().trim().min(1)).optional(),
  includeUntracked: z.boolean().default(true),
});
export type CreateShelfRequestDto = z.infer<typeof CreateShelfRequestSchema>;

export const ApplyShelfRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  shelfId: z.string().trim().min(1, 'Shelf ID is required'),
  pop: z.boolean().default(false),
});
export type ApplyShelfRequestDto = z.infer<typeof ApplyShelfRequestSchema>;

export const DropShelfRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  shelfId: z.string().trim().min(1, 'Shelf ID is required'),
});
export type DropShelfRequestDto = z.infer<typeof DropShelfRequestSchema>;

export const HunkActionSchema = z.enum(['stage', 'unstage', 'revert']);
export type HunkActionDto = z.infer<typeof HunkActionSchema>;

export const ApplyHunkRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  filePath: z.string().trim().min(1),
  hunkIndex: z.number().int().nonnegative(),
  action: HunkActionSchema,
  selectedLineIndices: z.array(z.number().int().nonnegative()).optional(),
});
export type ApplyHunkRequestDto = z.infer<typeof ApplyHunkRequestSchema>;

export const ConflictKindSchema = z.enum([
  'content',
  'deleted-by-us',
  'deleted-by-them',
  'both-deleted',
  'binary',
]);
export type ConflictKindDto = z.infer<typeof ConflictKindSchema>;

export const ConflictResolutionModeSchema = z.enum(['content', 'ours', 'theirs', 'delete']);
export type ConflictResolutionModeDto = z.infer<typeof ConflictResolutionModeSchema>;

export const ConflictCommonSegmentSchema = z.object({
  kind: z.literal('common'),
  lines: z.array(z.string()),
});
export type ConflictCommonSegmentDto = z.infer<typeof ConflictCommonSegmentSchema>;

export const ConflictHunkSegmentSchema = z.object({
  kind: z.literal('conflict'),
  id: z.number().int().nonnegative(),
  oursLabel: z.string(),
  theirsLabel: z.string(),
  baseLines: z.array(z.string()).nullable(),
  oursLines: z.array(z.string()),
  theirsLines: z.array(z.string()),
});
export type ConflictHunkSegmentDto = z.infer<typeof ConflictHunkSegmentSchema>;

export const ConflictSegmentSchema = z.discriminatedUnion('kind', [
  ConflictCommonSegmentSchema,
  ConflictHunkSegmentSchema,
]);
export type ConflictSegmentDto = z.infer<typeof ConflictSegmentSchema>;

export const ConflictFileDetailsSchema = z.object({
  filePath: z.string(),
  kind: ConflictKindSchema,
  isBinary: z.boolean(),
  eol: z.enum(['\n', '\r\n']),
  baseContent: z.string().nullable(),
  oursContent: z.string().nullable(),
  theirsContent: z.string().nullable(),
  workingContent: z.string().nullable(),
  oursLabel: z.string(),
  theirsLabel: z.string(),
  segments: z.array(ConflictSegmentSchema),
});
export type ConflictFileDetailsDto = z.infer<typeof ConflictFileDetailsSchema>;

export const GetConflictDetailsRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  filePath: z.string().trim().min(1),
});
export type GetConflictDetailsRequestDto = z.infer<typeof GetConflictDetailsRequestSchema>;

export const ResolveConflictRequestSchema = z
  .object({
    repoPath: z.string().trim().min(1),
    filePath: z.string().trim().min(1),
    resolutionMode: ConflictResolutionModeSchema.default('content'),
    resolvedContent: z.string().optional(),
    allowConflictMarkers: z.boolean().optional(),
  })
  .refine((data) => data.resolutionMode !== 'content' || data.resolvedContent !== undefined, {
    message: 'Resolved content is required when resolutionMode is content',
    path: ['resolvedContent'],
  });
export type ResolveConflictRequestDto = z.infer<typeof ResolveConflictRequestSchema>;

export const ContinueOperationRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  operation: ActiveGitOperationSchema,
});
export type ContinueOperationRequestDto = z.infer<typeof ContinueOperationRequestSchema>;

export const SkipOperationRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  operation: ActiveGitOperationSchema,
});
export type SkipOperationRequestDto = z.infer<typeof SkipOperationRequestSchema>;

export const RebaseActionSchema = z.enum(['pick', 'reword', 'edit', 'squash', 'fixup', 'drop']);
export type RebaseActionDto = z.infer<typeof RebaseActionSchema>;

export const InteractiveRebaseEntrySchema = z.object({
  hash: z.string().min(4),
  shortHash: z.string().min(4),
  subject: z.string(),
  body: z.string(),
  authorName: z.string(),
  authoredAt: z.string(),
  action: RebaseActionSchema,
  newMessage: z.string().optional(),
});
export type InteractiveRebaseEntryDto = z.infer<typeof InteractiveRebaseEntrySchema>;

export const InteractiveRebasePlanSchema = z.object({
  baseCommit: z.string().nullable(),
  branchName: z.string().nullable(),
  entries: z.array(InteractiveRebaseEntrySchema),
});
export type InteractiveRebasePlanDto = z.infer<typeof InteractiveRebasePlanSchema>;

export const GetInteractiveRebasePlanRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  baseCommit: z.string().trim().min(1).nullable(),
});
export type GetInteractiveRebasePlanRequestDto = z.infer<
  typeof GetInteractiveRebasePlanRequestSchema
>;

export const InteractiveRebasePlanItemInputSchema = z.object({
  hash: z.string().trim().min(4),
  subject: z.string(),
  action: RebaseActionSchema,
  newMessage: z.string().optional(),
});
export type InteractiveRebasePlanItemInputDto = z.infer<
  typeof InteractiveRebasePlanItemInputSchema
>;

export const ExecuteInteractiveRebaseRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  baseCommit: z.string().trim().min(1).nullable(),
  entries: z.array(InteractiveRebasePlanItemInputSchema).min(1),
});
export type ExecuteInteractiveRebaseRequestDto = z.infer<
  typeof ExecuteInteractiveRebaseRequestSchema
>;

export const FileHistoryEntrySchema = z.object({
  commit: CommitSchema,
  pathAtCommit: z.string(),
  previousPath: z.string().nullable(),
  status: ChangeStatusSchema,
});
export type FileHistoryEntryDto = z.infer<typeof FileHistoryEntrySchema>;

export const FileHistoryResultSchema = z.object({
  filePath: z.string(),
  entries: z.array(FileHistoryEntrySchema),
});
export type FileHistoryResultDto = z.infer<typeof FileHistoryResultSchema>;

export const GetFileHistoryRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  filePath: z.string().trim().min(1),
  limit: z.number().int().min(1).max(500).optional(),
});
export type GetFileHistoryRequestDto = z.infer<typeof GetFileHistoryRequestSchema>;

export const BlameLineSchema = z.object({
  lineNumber: z.number().int().positive(),
  originalLineNumber: z.number().int().positive(),
  commitHash: z.string(),
  shortHash: z.string(),
  authorName: z.string(),
  authorEmail: z.string(),
  authoredAt: z.string(),
  summary: z.string(),
  content: z.string(),
  isUncommitted: z.boolean(),
});
export type BlameLineDto = z.infer<typeof BlameLineSchema>;

export const FileBlameResultSchema = z.object({
  filePath: z.string(),
  commitHash: z.string().nullable(),
  lines: z.array(BlameLineSchema),
});
export type FileBlameResultDto = z.infer<typeof FileBlameResultSchema>;

export const GetFileBlameRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  filePath: z.string().trim().min(1),
  commitHash: z.string().trim().min(4).optional(),
});
export type GetFileBlameRequestDto = z.infer<typeof GetFileBlameRequestSchema>;

export const SubmoduleStateSchema = z.enum(['clean', 'uninitialized', 'modified', 'conflict']);
export type SubmoduleStateDto = z.infer<typeof SubmoduleStateSchema>;

export const SubmoduleInfoSchema = z.object({
  name: z.string(),
  path: z.string(),
  url: z.string().nullable(),
  commitHash: z.string(),
  shortHash: z.string(),
  state: SubmoduleStateSchema,
  describe: z.string().nullable(),
});
export type SubmoduleInfoDto = z.infer<typeof SubmoduleInfoSchema>;

export const ListSubmodulesRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
});
export type ListSubmodulesRequestDto = z.infer<typeof ListSubmodulesRequestSchema>;

export const InitSubmoduleRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  path: z.string().trim().min(1).optional(),
});
export type InitSubmoduleRequestDto = z.infer<typeof InitSubmoduleRequestSchema>;

export const UpdateSubmoduleRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  path: z.string().trim().min(1).optional(),
  init: z.boolean().default(false),
  recursive: z.boolean().default(false),
});
export type UpdateSubmoduleRequestDto = z.infer<typeof UpdateSubmoduleRequestSchema>;

export const WorktreeInfoSchema = z.object({
  path: z.string(),
  name: z.string(),
  headCommitHash: z.string().nullable(),
  shortHash: z.string().nullable(),
  branch: z.string().nullable(),
  isBare: z.boolean(),
  isDetached: z.boolean(),
  isMain: z.boolean(),
  isCurrent: z.boolean(),
  isLocked: z.boolean(),
  lockReason: z.string().nullable(),
  isPrunable: z.boolean(),
  prunableReason: z.string().nullable(),
});
export type WorktreeInfoDto = z.infer<typeof WorktreeInfoSchema>;

export const ListWorktreesRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
});
export type ListWorktreesRequestDto = z.infer<typeof ListWorktreesRequestSchema>;

export const AddWorktreeRequestSchema = z
  .object({
    repoPath: z.string().trim().min(1),
    path: z.string().trim().min(1, 'Worktree target path is required'),
    branch: z.string().trim().min(1).optional(),
    newBranch: z.string().trim().min(1).optional(),
    detach: z.boolean().optional(),
  })
  .refine((data) => !(data.detach === true && data.newBranch !== undefined), {
    message: 'Cannot specify both --detach and a new branch name',
    path: ['newBranch'],
  });
export type AddWorktreeRequestDto = z.infer<typeof AddWorktreeRequestSchema>;

export const RemoveWorktreeRequestSchema = z.object({
  repoPath: z.string().trim().min(1),
  worktreePath: z.string().trim().min(1, 'Worktree path is required'),
  force: z.boolean().default(false),
});
export type RemoveWorktreeRequestDto = z.infer<typeof RemoveWorktreeRequestSchema>;
