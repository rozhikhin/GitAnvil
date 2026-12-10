import { describe, expect, it } from 'vitest';
import {
  AbortOperationRequestSchema,
  ActivateTabRequestSchema,
  ActiveGitOperationSchema,
  AddWorktreeRequestSchema,
  ApplyHunkRequestSchema,
  ApplyShelfRequestSchema,
  BranchOperationResultSchema,
  CheckoutRequestSchema,
  CherryPickRequestSchema,
  CloseTabRequestSchema,
  CommitFilterSchema,
  CommitLogPageResultSchema,
  CommitRequestSchema,
  ConflictFileDetailsSchema,
  ConflictKindSchema,
  ConflictResolutionModeSchema,
  ContinueOperationRequestSchema,
  CreateBranchRequestSchema,
  CreateChangelistRequestSchema,
  CreateShelfRequestSchema,
  DagLayoutCursorSchema,
  DeleteBranchRequestSchema,
  DeleteChangelistRequestSchema,
  DiffScopeSchema,
  DropShelfRequestSchema,
  ExecuteInteractiveRebaseRequestSchema,
  FetchRequestSchema,
  FileBlameResultSchema,
  FileHistoryResultSchema,
  GetCommitDetailsRequestSchema,
  GetCommitLogPageRequestSchema,
  GetConflictDetailsRequestSchema,
  GetFileBlameRequestSchema,
  GetFileDiffRequestSchema,
  GetFileHistoryRequestSchema,
  GetInteractiveRebasePlanRequestSchema,
  GetSnapshotRequestSchema,
  HunkActionSchema,
  InitSubmoduleRequestSchema,
  InitialWorkspaceStateSchema,
  InteractiveRebasePlanSchema,
  ListSubmodulesRequestSchema,
  ListWorktreesRequestSchema,
  MergeBranchRequestSchema,
  MoveFileToChangelistRequestSchema,
  OpenRepositoryRequestSchema,
  PullRequestSchema,
  PullStrategySchema,
  PushRequestSchema,
  RebaseActionSchema,
  RebaseBranchRequestSchema,
  RemoteProgressEventSchema,
  RemoteSyncOperationSchema,
  RemoveWorktreeRequestSchema,
  RepositoryInfoSchema,
  ResolveConflictRequestSchema,
  SetActiveChangelistRequestSchema,
  SetThemeRequestSchema,
  SetUiFontSizeRequestSchema,
  SkipOperationRequestSchema,
  SubmoduleInfoSchema,
  TabMutationResultSchema,
  UiFontSizeSchema,
  UpdateSubmoduleRequestSchema,
  WorkspaceSettingsSchema,
  WorkspaceSnapshotSchema,
  WorkspaceTabSchema,
  WorktreeInfoSchema,
  clampUiFontSize,
} from '@shared/ipc/schemas';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  authError,
  branchNotMergedError,
  dirtyWorkingTreeError,
  nonFastForwardError,
  remoteNotConfiguredError,
} from '@shared/kernel/errors';

describe('IPC Channels & Zod Schemas', () => {
  it('defines unique channel strings', () => {
    const values = Object.values(IPC_CHANNELS);
    expect(new Set(values).size).toBe(values.length);
  });

  it('validates OpenRepositoryRequestSchema', () => {
    expect(OpenRepositoryRequestSchema.safeParse({ repoPath: '/repos/gitanvil' }).success).toBe(
      true,
    );
    expect(OpenRepositoryRequestSchema.safeParse({ repoPath: '   ' }).success).toBe(false);
  });

  it('validates GetSnapshotRequestSchema with optional filter', () => {
    const parsed = GetSnapshotRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      filter: { query: 'dag', branch: 'main', limit: 50 },
    });
    expect(parsed.success).toBe(true);

    const invalidLimit = GetSnapshotRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      filter: { limit: 0 },
    });
    expect(invalidLimit.success).toBe(false);
  });

  it('validates CommitRequestSchema', () => {
    expect(
      CommitRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        message: 'feat: render commit graph',
        paths: ['src/core/history/DagLayoutService.ts'],
        amend: false,
      }).success,
    ).toBe(true);

    expect(
      CommitRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        message: '   ',
        paths: ['a.ts'],
      }).success,
    ).toBe(false);

    expect(
      CommitRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        message: 'feat: valid',
        paths: [],
      }).success,
    ).toBe(false);

    expect(
      CommitRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        message: 'feat: amended message only',
        paths: [],
        amend: true,
      }).success,
    ).toBe(true);
  });

  it('validates diff, commit details, changelist, and theme requests', () => {
    expect(
      GetCommitDetailsRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        commitHash: 'abc1234',
      }).success,
    ).toBe(true);

    expect(
      GetFileDiffRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        staged: false,
        stashRef: 'stash@{0}',
      }).success,
    ).toBe(true);

    expect(
      CreateChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        name: 'UI Polish',
      }).success,
    ).toBe(true);

    expect(
      MoveFileToChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        targetChangelistId: 'default',
      }).success,
    ).toBe(true);

    expect(
      SetActiveChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        changelistId: 'default',
      }).success,
    ).toBe(true);

    expect(
      DeleteChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        changelistId: 'refactor-dag',
      }).success,
    ).toBe(true);

    expect(
      DeleteChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        changelistId: '   ',
      }).success,
    ).toBe(false);

    expect(SetThemeRequestSchema.safeParse({ theme: 'dark' }).success).toBe(true);
    expect(SetThemeRequestSchema.safeParse({ theme: 'solarized' }).success).toBe(false);
  });

  it('validates branch operation schemas, activeOperation, and domain error helpers', () => {
    expect(ActiveGitOperationSchema.safeParse('merge').success).toBe(true);
    expect(ActiveGitOperationSchema.safeParse('rebase').success).toBe(true);
    expect(ActiveGitOperationSchema.safeParse('cherry-pick').success).toBe(true);
    expect(ActiveGitOperationSchema.safeParse('bisect').success).toBe(false);

    expect(
      RepositoryInfoSchema.safeParse({
        id: 'repo-1',
        name: 'GitAnvil',
        path: '/repos/gitanvil',
        isDemo: false,
        currentBranch: 'main',
        headCommitHash: 'abcdef1',
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
        activeOperation: 'merge',
      }).success,
    ).toBe(true);

    expect(
      CheckoutRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        target: 'main',
        kind: 'branch',
      }).success,
    ).toBe(true);
    expect(
      CheckoutRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        target: '   ',
      }).success,
    ).toBe(false);

    const parsedCreate = CreateBranchRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      name: 'feat/new',
      startPoint: 'main',
    });
    expect(parsedCreate.success).toBe(true);
    if (parsedCreate.success) {
      expect(parsedCreate.data.checkout).toBe(true);
    }

    const parsedDelete = DeleteBranchRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      name: 'feat/old',
    });
    expect(parsedDelete.success).toBe(true);
    if (parsedDelete.success) {
      expect(parsedDelete.data.force).toBe(false);
    }

    expect(
      MergeBranchRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        sourceBranch: 'feat/new',
        noFastForward: true,
      }).success,
    ).toBe(true);

    expect(
      RebaseBranchRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        ontoBranch: 'main',
      }).success,
    ).toBe(true);

    expect(
      CherryPickRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        commitHash: 'abc',
      }).success,
    ).toBe(false);
    expect(
      CherryPickRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        commitHash: 'abcd123',
      }).success,
    ).toBe(true);

    expect(
      AbortOperationRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        operation: 'rebase',
      }).success,
    ).toBe(true);

    expect(BranchOperationResultSchema.shape.summary).toBeDefined();

    expect(dirtyWorkingTreeError('Dirty tree').code).toBe('DIRTY_WORKING_TREE');
    expect(branchNotMergedError('feat/wip').code).toBe('BRANCH_NOT_MERGED');
  });

  it('validates remote sync schemas, progress event, RepositoryInfo.remotes, and remote error helpers', () => {
    expect(RemoteSyncOperationSchema.safeParse('fetch').success).toBe(true);
    expect(RemoteSyncOperationSchema.safeParse('pull').success).toBe(true);
    expect(RemoteSyncOperationSchema.safeParse('push').success).toBe(true);
    expect(RemoteSyncOperationSchema.safeParse('clone').success).toBe(false);

    expect(PullStrategySchema.safeParse('merge').success).toBe(true);
    expect(PullStrategySchema.safeParse('rebase').success).toBe(true);
    expect(PullStrategySchema.safeParse('ff-only').success).toBe(true);
    expect(PullStrategySchema.safeParse('squash').success).toBe(false);

    expect(
      RepositoryInfoSchema.safeParse({
        id: 'repo-1',
        name: 'GitAnvil',
        path: '/repos/gitanvil',
        isDemo: false,
        currentBranch: 'main',
        headCommitHash: 'abcdef1',
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
        remotes: ['origin'],
      }).success,
    ).toBe(true);

    const parsedFetch = FetchRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
    });
    expect(parsedFetch.success).toBe(true);
    if (parsedFetch.success) {
      expect(parsedFetch.data.prune).toBe(true);
    }

    const parsedPull = PullRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
    });
    expect(parsedPull.success).toBe(true);
    if (parsedPull.success) {
      expect(parsedPull.data.strategy).toBe('merge');
    }

    const parsedPush = PushRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      setUpstream: true,
      forceWithLease: true,
    });
    expect(parsedPush.success).toBe(true);

    expect(
      RemoteProgressEventSchema.safeParse({
        repoPath: 'demo://gitanvil',
        operation: 'fetch',
        phase: 'Receiving objects',
        percent: 42,
        finished: false,
      }).success,
    ).toBe(true);

    expect(authError('Auth failed').code).toBe('AUTH_ERROR');
    expect(nonFastForwardError('Rejected push').code).toBe('NON_FAST_FORWARD');
    expect(remoteNotConfiguredError('No remote').code).toBe('REMOTE_NOT_CONFIGURED');
  });

  it('validates shelf and hunk partial-staging schemas', () => {
    expect(DiffScopeSchema.safeParse('unstaged').success).toBe(true);
    expect(DiffScopeSchema.safeParse('staged').success).toBe(true);
    expect(DiffScopeSchema.safeParse('head').success).toBe(true);
    expect(DiffScopeSchema.safeParse('working').success).toBe(false);

    expect(
      GetFileDiffRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        scope: 'unstaged',
      }).success,
    ).toBe(true);

    const parsedCreateShelf = CreateShelfRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      name: 'WIP: parser',
      paths: ['src/a.ts'],
    });
    expect(parsedCreateShelf.success).toBe(true);
    if (parsedCreateShelf.success) {
      expect(parsedCreateShelf.data.includeUntracked).toBe(true);
    }

    const parsedApplyShelf = ApplyShelfRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      shelfId: 'stash@{0}',
    });
    expect(parsedApplyShelf.success).toBe(true);
    if (parsedApplyShelf.success) {
      expect(parsedApplyShelf.data.pop).toBe(false);
    }

    expect(
      DropShelfRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        shelfId: 'stash@{0}',
      }).success,
    ).toBe(true);

    expect(HunkActionSchema.safeParse('stage').success).toBe(true);
    expect(HunkActionSchema.safeParse('unstage').success).toBe(true);
    expect(HunkActionSchema.safeParse('revert').success).toBe(true);

    expect(
      ApplyHunkRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        hunkIndex: 0,
        action: 'stage',
        selectedLineIndices: [1, 2],
      }).success,
    ).toBe(true);

    expect(
      ApplyHunkRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        hunkIndex: -1,
        action: 'stage',
      }).success,
    ).toBe(false);
  });

  it('validates merge conflict resolver and continueOperation schemas', () => {
    expect(ConflictKindSchema.safeParse('content').success).toBe(true);
    expect(ConflictKindSchema.safeParse('deleted-by-them').success).toBe(true);
    expect(ConflictKindSchema.safeParse('binary').success).toBe(true);
    expect(ConflictKindSchema.safeParse('unknown').success).toBe(false);

    expect(ConflictResolutionModeSchema.safeParse('content').success).toBe(true);
    expect(ConflictResolutionModeSchema.safeParse('delete').success).toBe(true);

    expect(
      GetConflictDetailsRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
      }).success,
    ).toBe(true);

    expect(
      GetConflictDetailsRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: '   ',
      }).success,
    ).toBe(false);

    const contentModeMissingText = ResolveConflictRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      filePath: 'src/App.tsx',
      resolutionMode: 'content',
    });
    expect(contentModeMissingText.success).toBe(false);

    const contentModeValid = ResolveConflictRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      filePath: 'src/App.tsx',
      resolvedContent: 'const x = 1;\n',
    });
    expect(contentModeValid.success).toBe(true);
    if (contentModeValid.success) {
      expect(contentModeValid.data.resolutionMode).toBe('content');
    }

    expect(
      ResolveConflictRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'assets/logo.png',
        resolutionMode: 'theirs',
      }).success,
    ).toBe(true);

    expect(
      ContinueOperationRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        operation: 'rebase',
      }).success,
    ).toBe(true);

    expect(
      ConflictFileDetailsSchema.safeParse({
        filePath: 'src/a.ts',
        kind: 'content',
        isBinary: false,
        eol: '\n',
        baseContent: 'const a = 0;\n',
        oursContent: 'const a = 1;\n',
        theirsContent: 'const a = 2;\n',
        workingContent: '<<<<<<< HEAD\nconst a = 1;\n=======\nconst a = 2;\n>>>>>>> feat\n',
        oursLabel: 'HEAD',
        theirsLabel: 'feat',
        segments: [
          {
            kind: 'conflict',
            id: 0,
            oursLabel: 'HEAD',
            theirsLabel: 'feat',
            baseLines: ['const a = 0;'],
            oursLines: ['const a = 1;'],
            theirsLines: ['const a = 2;'],
          },
        ],
      }).success,
    ).toBe(true);
  });

  it('validates interactive rebase and skipOperation schemas', () => {
    for (const action of ['pick', 'reword', 'edit', 'squash', 'fixup', 'drop']) {
      expect(RebaseActionSchema.safeParse(action).success).toBe(true);
    }
    expect(RebaseActionSchema.safeParse('amend').success).toBe(false);

    expect(
      SkipOperationRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        operation: 'rebase',
      }).success,
    ).toBe(true);

    expect(
      GetInteractiveRebasePlanRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        baseCommit: null,
      }).success,
    ).toBe(true);

    expect(
      InteractiveRebasePlanSchema.safeParse({
        baseCommit: 'aaaa1111',
        branchName: 'feat/demo',
        entries: [
          {
            hash: 'bbbb2222',
            shortHash: 'bbbb222',
            subject: 'feat: first',
            body: '',
            authorName: 'Tester',
            authoredAt: '2026-12-09T12:00:00Z',
            action: 'pick',
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      ExecuteInteractiveRebaseRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        baseCommit: 'aaaa1111',
        entries: [],
      }).success,
    ).toBe(false);

    expect(
      ExecuteInteractiveRebaseRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        baseCommit: 'aaaa1111',
        entries: [
          { hash: 'bbbb2222', subject: 'feat: one', action: 'reword', newMessage: 'feat: clean' },
          { hash: 'cccc3333', subject: 'fix: two', action: 'fixup' },
        ],
      }).success,
    ).toBe(true);
  });

  it('validates file history and git blame schemas', () => {
    expect(
      GetFileHistoryRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        limit: 50,
      }).success,
    ).toBe(true);

    expect(
      GetFileHistoryRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        limit: 999,
      }).success,
    ).toBe(false);

    expect(
      GetFileBlameRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        commitHash: 'aaaa1111',
      }).success,
    ).toBe(true);

    expect(
      FileHistoryResultSchema.safeParse({
        filePath: 'src/renamed.ts',
        entries: [
          {
            commit: {
              hash: 'aaaa1111',
              shortHash: 'aaaa111',
              parentHashes: [],
              authorName: 'Tester',
              authorEmail: 'tester@gitanvil.dev',
              authoredAt: '2026-12-09T10:00:00Z',
              subject: 'refactor: rename',
              body: '',
              refs: [],
            },
            pathAtCommit: 'src/renamed.ts',
            previousPath: 'src/old.ts',
            status: 'renamed',
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      FileBlameResultSchema.safeParse({
        filePath: 'src/App.tsx',
        commitHash: null,
        lines: [
          {
            lineNumber: 1,
            originalLineNumber: 1,
            commitHash: 'aaaa1111',
            shortHash: 'aaaa111',
            authorName: 'Tester',
            authorEmail: 'tester@gitanvil.dev',
            authoredAt: '2026-12-09T10:00:00Z',
            summary: 'feat: init',
            content: 'export const x = 1;',
            isUncommitted: false,
          },
        ],
      }).success,
    ).toBe(true);
  });

  it('validates submodules and worktrees IPC request and response schemas', () => {
    expect(ListSubmodulesRequestSchema.safeParse({ repoPath: 'demo://gitanvil' }).success).toBe(
      true,
    );
    expect(InitSubmoduleRequestSchema.safeParse({ repoPath: 'demo://gitanvil' }).success).toBe(
      true,
    );

    const parsedUpdate = UpdateSubmoduleRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      path: 'libs/git-fixtures',
    });
    expect(parsedUpdate.success).toBe(true);
    if (parsedUpdate.success) {
      expect(parsedUpdate.data.init).toBe(false);
      expect(parsedUpdate.data.recursive).toBe(false);
    }

    expect(
      SubmoduleInfoSchema.safeParse({
        name: 'design-tokens',
        path: 'libs/design-tokens',
        url: 'https://example.com/tokens.git',
        commitHash: '1111222233334444555566667777888899990000',
        shortHash: '1111222',
        state: 'clean',
        describe: 'v1.0.0',
      }).success,
    ).toBe(true);

    expect(ListWorktreesRequestSchema.safeParse({ repoPath: 'demo://gitanvil' }).success).toBe(
      true,
    );
    expect(
      AddWorktreeRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        path: '../wt-feature',
        newBranch: 'feat/wt',
      }).success,
    ).toBe(true);
    expect(
      AddWorktreeRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        path: '../wt-feature',
        newBranch: 'feat/wt',
        detach: true,
      }).success,
    ).toBe(false);

    const parsedRemove = RemoveWorktreeRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      worktreePath: '../wt-feature',
    });
    expect(parsedRemove.success).toBe(true);
    if (parsedRemove.success) {
      expect(parsedRemove.data.force).toBe(false);
    }

    expect(
      WorktreeInfoSchema.safeParse({
        path: '/repos/gitanvil',
        name: 'gitanvil',
        headCommitHash: 'aaaa111122223333444455556666777788889999',
        shortHash: 'aaaa111',
        branch: 'main',
        isBare: false,
        isDetached: false,
        isMain: true,
        isCurrent: true,
        isLocked: false,
        lockReason: null,
        isPrunable: false,
        prunableReason: null,
      }).success,
    ).toBe(true);
  });

  it('validates multi-tab repository workspace schemas', () => {
    expect(
      WorkspaceTabSchema.safeParse({
        path: 'demo://gitanvil',
        name: 'GitAnvil Demo',
        isDemo: true,
        currentBranch: 'main',
      }).success,
    ).toBe(true);

    expect(
      WorkspaceTabSchema.safeParse({
        path: '   ',
        name: 'Empty',
        isDemo: false,
      }).success,
    ).toBe(false);

    expect(
      ActivateTabRequestSchema.safeParse({
        repoPath: '/repos/alpha',
        includeSnapshot: false,
      }).success,
    ).toBe(true);

    expect(
      CloseTabRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
      }).success,
    ).toBe(true);

    expect(
      TabMutationResultSchema.safeParse({
        openTabs: [{ path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true }],
        activeRepoPath: 'demo://gitanvil',
        snapshot: null,
      }).success,
    ).toBe(true);

    const sampleSnapshot = {
      repository: {
        id: 'demo-gitanvil',
        name: 'GitAnvil Demo',
        path: 'demo://gitanvil',
        isDemo: true,
        currentBranch: 'main',
        headCommitHash: 'aaaa1111',
        isDetachedHead: false,
        ahead: 0,
        behind: 0,
      },
      branches: [],
      tags: [],
      commitGraph: [],
      maxGraphLanes: 1,
      changelists: [],
      shelfEntries: [],
      totalChangesCount: 0,
    };

    expect(
      InitialWorkspaceStateSchema.safeParse({
        appVersion: '0.3.0',
        theme: 'dark',
        uiFontSize: 13,
        activeRepoPath: 'demo://gitanvil',
        openTabs: [{ path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true }],
        recentRepositories: [],
        snapshot: sampleSnapshot,
      }).success,
    ).toBe(true);

    expect(
      InitialWorkspaceStateSchema.safeParse({
        appVersion: '0.3.0',
        theme: 'dark',
        uiFontSize: 13,
        activeRepoPath: 'demo://gitanvil',
        recentRepositories: [],
        snapshot: sampleSnapshot,
      }).success,
    ).toBe(false);
  });

  it('validates high-scale paginated commit log schemas and snapshot pagination fields', () => {
    expect(
      CommitFilterSchema.safeParse({
        query: 'dag',
        skip: 500,
        limit: 5000,
      }).success,
    ).toBe(true);

    expect(
      CommitFilterSchema.safeParse({
        skip: -1,
        limit: 500,
      }).success,
    ).toBe(false);

    expect(
      CommitFilterSchema.safeParse({
        limit: 5001,
      }).success,
    ).toBe(false);

    const cursor = {
      lanes: [{ expectedHash: 'aaaa1111', colorIndex: 0 }, null],
      nextColor: 2,
      maxLanes: 2,
    };
    expect(DagLayoutCursorSchema.safeParse(cursor).success).toBe(true);

    expect(
      GetCommitLogPageRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filter: { skip: 200, limit: 500 },
        cursor,
      }).success,
    ).toBe(true);

    expect(
      CommitLogPageResultSchema.safeParse({
        rows: [],
        maxLanes: 2,
        hasMore: false,
        nextSkip: 200,
        cursor: null,
      }).success,
    ).toBe(true);

    expect(
      WorkspaceSnapshotSchema.safeParse({
        repository: {
          id: 'demo-gitanvil',
          name: 'GitAnvil Demo',
          path: 'demo://gitanvil',
          isDemo: true,
          currentBranch: 'main',
          headCommitHash: 'aaaa1111',
          isDetachedHead: false,
          ahead: 0,
          behind: 0,
        },
        branches: [],
        tags: [],
        commitGraph: [],
        maxGraphLanes: 1,
        changelists: [],
        shelfEntries: [],
        totalChangesCount: 0,
        hasMoreCommits: true,
        nextCommitSkip: 200,
        dagCursor: cursor,
      }).success,
    ).toBe(true);
  });

  it('validates UI font size schemas and clampUiFontSize bounds (9..24)', () => {
    expect(UiFontSizeSchema.safeParse(9).success).toBe(true);
    expect(UiFontSizeSchema.safeParse(13).success).toBe(true);
    expect(UiFontSizeSchema.safeParse(24).success).toBe(true);
    expect(UiFontSizeSchema.safeParse(8).success).toBe(false);
    expect(UiFontSizeSchema.safeParse(25).success).toBe(false);
    expect(UiFontSizeSchema.safeParse(13.5).success).toBe(false);

    expect(SetUiFontSizeRequestSchema.safeParse({ uiFontSize: 16 }).success).toBe(true);
    expect(SetUiFontSizeRequestSchema.safeParse({ uiFontSize: 4 }).success).toBe(false);

    expect(WorkspaceSettingsSchema.safeParse({ theme: 'dark', uiFontSize: 15 }).success).toBe(true);
    expect(WorkspaceSettingsSchema.safeParse({ theme: 'dark', uiFontSize: 30 }).success).toBe(
      false,
    );

    expect(clampUiFontSize(4)).toBe(9);
    expect(clampUiFontSize(40)).toBe(24);
    expect(clampUiFontSize(14.6)).toBe(15);
    expect(clampUiFontSize(Number.NaN)).toBe(13);
  });
});
