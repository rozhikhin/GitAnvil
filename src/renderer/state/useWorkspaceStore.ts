import { create } from 'zustand';
import type {
  ActiveGitOperationDto,
  BranchOperationResultDto,
  CheckoutKindDto,
  CommitDetailsDto,
  CommitFilterDto,
  ConflictFileDetailsDto,
  ConflictResolutionModeDto,
  FileBlameResultDto,
  FileDiffDto,
  FileHistoryEntryDto,
  FileHistoryResultDto,
  HunkActionDto,
  InteractiveRebasePlanDto,
  InteractiveRebasePlanItemInputDto,
  PullStrategyDto,
  RecentRepositoryDto,
  RemoteProgressEventDto,
  SubmoduleInfoDto,
  ThemeMode,
  WorkspaceSnapshotDto,
  WorktreeInfoDto,
} from '@shared/ipc/schemas';
import type { AppError, AppErrorCode } from '@shared/kernel/errors';
import { isErr, type Result } from '@shared/kernel/result';
import { gitAnvilClient } from '../services/gitAnvilClient';

export type ActiveToolTab = 'log' | 'commit' | 'shelf' | 'workspace';
export type DiffViewMode = 'side-by-side' | 'unified';

let snapshotSeq = 0;
let detailsSeq = 0;
let logDiffSeq = 0;
let commitDiffSeq = 0;
let shelfDiffSeq = 0;
let conflictSeq = 0;
let rebaseSeq = 0;
let fileHistorySeq = 0;
let fileHistoryDiffSeq = 0;
let fileBlameSeq = 0;
let submodulesSeq = 0;
let worktreesSeq = 0;

export interface WorkspaceState {
  loading: boolean;
  error: string | null;
  errorCode: AppErrorCode | null;
  statusMessage: string;
  remoteProgress: RemoteProgressEventDto | null;
  appVersion: string;
  theme: ThemeMode;
  activeRepoPath: string;
  recentRepositories: RecentRepositoryDto[];
  snapshot: WorkspaceSnapshotDto | null;
  activeTool: ActiveToolTab;
  showBranchesPane: boolean;
  commitFilter: CommitFilterDto;
  selectedCommitHash: string | null;
  commitDetails: CommitDetailsDto | null;

  // Isolated diff state per tool window
  logDiffFile: string | null;
  logDiff: FileDiffDto | null;
  logDiffMode: DiffViewMode;

  commitDiffFile: string | null;
  commitDiff: FileDiffDto | null;
  commitDiffMode: DiffViewMode;
  commitDiffScope: 'unstaged' | 'staged';

  shelfDiffFile: string | null;
  shelfDiff: FileDiffDto | null;
  shelfDiffMode: DiffViewMode;

  conflictModalOpen: boolean;
  conflictFilePath: string | null;
  conflictDetails: ConflictFileDetailsDto | null;
  conflictLoading: boolean;

  rebaseModalOpen: boolean;
  rebasePlan: InteractiveRebasePlanDto | null;
  rebaseLoading: boolean;

  fileInspectorModalOpen: boolean;
  fileInspectorTab: 'history' | 'blame';
  fileInspectorPath: string | null;
  fileInspectorCommitHash: string | null;
  fileHistory: FileHistoryResultDto | null;
  fileHistorySelectedHash: string | null;
  fileHistoryDiff: FileDiffDto | null;
  fileHistoryDiffMode: DiffViewMode;
  fileBlame: FileBlameResultDto | null;
  fileInspectorLoading: boolean;

  submodules: SubmoduleInfoDto[];
  worktrees: WorktreeInfoDto[];
  submodulesLoading: boolean;
  worktreesLoading: boolean;

  commandPaletteOpen: boolean;

  initialize(): Promise<void>;
  refresh(): Promise<void>;
  openRepository(repoPath: string): Promise<void>;
  selectAndOpenRepository(): Promise<void>;
  switchToDemo(): Promise<void>;
  setTheme(theme: ThemeMode): Promise<void>;
  setActiveTool(tool: ActiveToolTab): void;
  toggleBranchesPane(): void;
  setCommitFilter(patch: Partial<CommitFilterDto>): Promise<void>;
  selectCommit(commitHash: string): Promise<void>;
  jumpToCommit(hashOrPrefix: string): Promise<void>;
  openCommitFileDiff(filePath: string, commitHash: string): Promise<void>;
  openWorkingTreeDiff(filePath: string, scope?: 'unstaged' | 'staged'): Promise<void>;
  openShelfFileDiff(stashRef: string, filePath: string): Promise<void>;
  setLogDiffMode(mode: DiffViewMode): void;
  setCommitDiffMode(mode: DiffViewMode): void;
  setCommitDiffScope(scope: 'unstaged' | 'staged'): Promise<void>;
  setShelfDiffMode(mode: DiffViewMode): void;
  createChangelist(name: string): Promise<boolean>;
  moveFileToChangelist(filePath: string, targetChangelistId: string): Promise<void>;
  setActiveChangelist(changelistId: string): Promise<void>;
  deleteChangelist(changelistId: string): Promise<void>;
  commitChanges(message: string, paths: string[], amend?: boolean): Promise<boolean>;
  checkout(target: string, kind?: CheckoutKindDto): Promise<boolean>;
  createBranch(
    name: string,
    options?: { startPoint?: string; checkout?: boolean },
  ): Promise<boolean>;
  deleteBranch(
    name: string,
    force?: boolean,
  ): Promise<{ ok: boolean; errorCode?: AppErrorCode; errorMessage?: string }>;
  mergeBranch(sourceBranch: string, noFastForward?: boolean): Promise<boolean>;
  rebaseBranch(ontoBranch: string): Promise<boolean>;
  cherryPickCommit(commitHash: string): Promise<boolean>;
  abortOperation(operation: ActiveGitOperationDto): Promise<boolean>;
  continueOperation(operation: ActiveGitOperationDto): Promise<boolean>;
  skipOperation(operation: ActiveGitOperationDto): Promise<boolean>;
  openInteractiveRebase(baseCommit: string | null): Promise<void>;
  closeInteractiveRebase(): void;
  executeInteractiveRebase(
    baseCommit: string | null,
    entries: InteractiveRebasePlanItemInputDto[],
  ): Promise<boolean>;
  openFileHistory(filePath: string): Promise<void>;
  openFileBlame(filePath: string, commitHash?: string): Promise<void>;
  setFileInspectorTab(tab: 'history' | 'blame'): Promise<void>;
  selectFileHistoryRevision(entry: FileHistoryEntryDto): Promise<void>;
  setFileHistoryDiffMode(mode: DiffViewMode): void;
  closeFileInspector(): void;
  jumpToCommitFromBlame(commitHash: string): Promise<void>;
  openConflictResolver(filePath?: string): Promise<void>;
  closeConflictResolver(): void;
  resolveConflictFile(input: {
    filePath: string;
    resolutionMode?: ConflictResolutionModeDto;
    resolvedContent?: string;
    allowConflictMarkers?: boolean;
  }): Promise<boolean>;
  fetchRemote(prune?: boolean): Promise<boolean>;
  pullRemote(strategy?: PullStrategyDto): Promise<boolean>;
  pushRemote(options?: { setUpstream?: boolean; forceWithLease?: boolean }): Promise<boolean>;
  createShelf(
    name: string,
    options?: { paths?: string[]; includeUntracked?: boolean },
  ): Promise<boolean>;
  applyShelf(shelfId: string, pop?: boolean): Promise<boolean>;
  dropShelf(shelfId: string): Promise<boolean>;
  applyHunkAction(
    filePath: string,
    hunkIndex: number,
    action: HunkActionDto,
    selectedLineIndices?: number[],
  ): Promise<boolean>;
  setRemoteProgress(event: RemoteProgressEventDto | null): void;
  loadSubmodules(): Promise<void>;
  loadWorktrees(): Promise<void>;
  loadWorkspaceTopology(): Promise<void>;
  initSubmodule(path?: string): Promise<boolean>;
  updateSubmodule(options?: {
    path?: string;
    init?: boolean;
    recursive?: boolean;
  }): Promise<boolean>;
  addWorktree(input: {
    path: string;
    branch?: string;
    newBranch?: string;
    detach?: boolean;
  }): Promise<boolean>;
  removeWorktree(
    worktreePath: string,
    force?: boolean,
  ): Promise<{ ok: boolean; errorCode?: AppErrorCode; errorMessage?: string }>;
  switchWorktree(worktreePath: string): Promise<void>;
  browseDirectory(): Promise<string | null>;
  setCommandPaletteOpen(open: boolean): void;
  clearError(): void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => {
  async function runBranchMutation(
    executor: () => Promise<Result<BranchOperationResultDto, AppError>>,
    options?: { clearedBranchFilter?: string },
  ): Promise<{ ok: boolean; errorCode?: AppErrorCode; errorMessage?: string }> {
    set({ loading: true, error: null, errorCode: null });
    const res = await executor();
    if (isErr(res)) {
      set({
        loading: false,
        remoteProgress: null,
        error: res.error.details
          ? `${res.error.message} — ${res.error.details}`
          : res.error.message,
        errorCode: res.error.code,
      });
      if (res.error.code === 'CONFLICT_ERROR') {
        void get().refresh();
      }
      return { ok: false, errorCode: res.error.code, errorMessage: res.error.message };
    }

    const { summary, snapshot } = res.value;
    const currentFilter = get().commitFilter;
    const nextFilter =
      options?.clearedBranchFilter && currentFilter.branch === options.clearedBranchFilter
        ? { ...currentFilter, branch: undefined }
        : currentFilter;

    const nextCommit =
      snapshot.repository.headCommitHash ?? snapshot.commitGraph[0]?.commit.hash ?? null;
    const allWorkingPaths = new Set(
      snapshot.changelists.flatMap((c) => c.files.map((f) => f.path)),
    );
    const prevCommitDiffFile = get().commitDiffFile;
    const nextWorkingFile =
      prevCommitDiffFile && allWorkingPaths.has(prevCommitDiffFile)
        ? prevCommitDiffFile
        : (snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null);

    set({
      loading: false,
      remoteProgress: null,
      snapshot,
      commitFilter: nextFilter,
      selectedCommitHash: nextCommit,
      commitDiffFile: nextWorkingFile,
      commitDiff: nextWorkingFile ? get().commitDiff : null,
      statusMessage: summary,
    });

    await Promise.all([
      nextCommit ? get().selectCommit(nextCommit) : Promise.resolve(),
      nextWorkingFile ? get().openWorkingTreeDiff(nextWorkingFile) : Promise.resolve(),
    ]);

    return { ok: true };
  }

  return {
    loading: true,
    error: null,
    errorCode: null,
    statusMessage: 'Initializing GitAnvil workspace...',
    remoteProgress: null,
    appVersion: '0.2.0',
    theme: 'dark',
    activeRepoPath: 'demo://gitanvil',
    recentRepositories: [],
    snapshot: null,
    activeTool: 'log',
    showBranchesPane: true,
    commitFilter: {},
    selectedCommitHash: null,
    commitDetails: null,

    logDiffFile: null,
    logDiff: null,
    logDiffMode: 'unified',

    commitDiffFile: null,
    commitDiff: null,
    commitDiffMode: 'side-by-side',
    commitDiffScope: 'unstaged',

    shelfDiffFile: null,
    shelfDiff: null,
    shelfDiffMode: 'unified',

    conflictModalOpen: false,
    conflictFilePath: null,
    conflictDetails: null,
    conflictLoading: false,

    rebaseModalOpen: false,
    rebasePlan: null,
    rebaseLoading: false,

    fileInspectorModalOpen: false,
    fileInspectorTab: 'history',
    fileInspectorPath: null,
    fileInspectorCommitHash: null,
    fileHistory: null,
    fileHistorySelectedHash: null,
    fileHistoryDiff: null,
    fileHistoryDiffMode: 'unified',
    fileBlame: null,
    fileInspectorLoading: false,

    submodules: [],
    worktrees: [],
    submodulesLoading: false,
    worktreesLoading: false,

    commandPaletteOpen: false,

    async initialize() {
      set({ loading: true, error: null });
      const res = await gitAnvilClient.getInitialState();
      if (isErr(res)) {
        set({ loading: false, error: res.error.message, statusMessage: 'Initialization failed' });
        return;
      }

      const { appVersion, theme, activeRepoPath, recentRepositories, snapshot } = res.value;
      const firstCommitHash = snapshot.commitGraph[0]?.commit.hash ?? null;
      const firstChangePath = snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null;

      set({
        loading: false,
        appVersion,
        theme,
        activeRepoPath,
        recentRepositories,
        snapshot,
        selectedCommitHash: firstCommitHash,
        commitDetails: null,
        logDiffFile: null,
        logDiff: null,
        commitDiffFile: firstChangePath,
        commitDiff: null,
        shelfDiffFile: null,
        shelfDiff: null,
        statusMessage: `Loaded ${snapshot.repository.name}`,
      });

      await Promise.all([
        firstCommitHash ? get().selectCommit(firstCommitHash) : Promise.resolve(),
        firstChangePath ? get().openWorkingTreeDiff(firstChangePath) : Promise.resolve(),
      ]);
    },

    async refresh() {
      const seq = ++snapshotSeq;
      const { activeRepoPath, commitFilter, selectedCommitHash, commitDiffFile } = get();
      set({ loading: true, error: null });
      const res = await gitAnvilClient.getSnapshot({
        repoPath: activeRepoPath,
        filter: commitFilter,
      });
      if (seq !== snapshotSeq) return;

      if (isErr(res)) {
        set({ loading: false, error: res.error.message });
        return;
      }

      const snapshot = res.value;
      const visibleCommit =
        snapshot.commitGraph.find((r) => r.commit.hash === selectedCommitHash)?.commit.hash ??
        snapshot.commitGraph[0]?.commit.hash ??
        null;

      const allWorkingPaths = new Set(
        snapshot.changelists.flatMap((c) => c.files.map((f) => f.path)),
      );
      const nextCommitFile =
        commitDiffFile && allWorkingPaths.has(commitDiffFile)
          ? commitDiffFile
          : (snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null);

      set({
        loading: false,
        snapshot,
        selectedCommitHash: visibleCommit,
        commitDiffFile: nextCommitFile,
        commitDiff: nextCommitFile ? get().commitDiff : null,
        statusMessage: `Refreshed ${snapshot.repository.name}`,
      });

      await Promise.all([
        visibleCommit ? get().selectCommit(visibleCommit) : Promise.resolve(),
        nextCommitFile ? get().openWorkingTreeDiff(nextCommitFile) : Promise.resolve(),
        get().activeTool === 'workspace' ? get().loadWorkspaceTopology() : Promise.resolve(),
      ]);
    },

    async openRepository(repoPath: string) {
      const seq = ++snapshotSeq;
      set({
        loading: true,
        error: null,
        commitFilter: {},
        submodules: [],
        worktrees: [],
      });
      const res = await gitAnvilClient.openRepository({ repoPath });
      if (seq !== snapshotSeq) return;

      if (isErr(res)) {
        set({
          loading: false,
          error: res.error.message,
          statusMessage: 'Failed to open repository',
        });
        return;
      }

      const snapshot = res.value;
      const firstCommit = snapshot.commitGraph[0]?.commit.hash ?? null;
      const firstChange = snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null;

      set((state) => ({
        loading: false,
        activeRepoPath: snapshot.repository.path,
        snapshot,
        selectedCommitHash: firstCommit,
        commitDetails: null,
        logDiffFile: null,
        logDiff: null,
        commitDiffFile: firstChange,
        commitDiff: null,
        shelfDiffFile: null,
        shelfDiff: null,
        recentRepositories: [
          {
            name: snapshot.repository.name,
            path: snapshot.repository.path,
            isDemo: snapshot.repository.isDemo,
            lastOpenedAt: new Date().toISOString(),
          },
          ...state.recentRepositories.filter((r) => r.path !== snapshot.repository.path),
        ].slice(0, 12),
        statusMessage: `Opened ${snapshot.repository.name}`,
      }));

      await Promise.all([
        firstCommit ? get().selectCommit(firstCommit) : Promise.resolve(),
        firstChange ? get().openWorkingTreeDiff(firstChange) : Promise.resolve(),
        get().activeTool === 'workspace' ? get().loadWorkspaceTopology() : Promise.resolve(),
      ]);
    },

    async selectAndOpenRepository() {
      const dirRes = await gitAnvilClient.selectDirectory();
      if (isErr(dirRes)) {
        set({ error: dirRes.error.message });
        return;
      }
      if (dirRes.value) {
        await get().openRepository(dirRes.value);
      }
    },

    async switchToDemo() {
      await get().openRepository('demo://gitanvil');
    },

    async setTheme(theme: ThemeMode) {
      set({ theme });
      await gitAnvilClient.setTheme({ theme });
    },

    setActiveTool(tool: ActiveToolTab) {
      set({ activeTool: tool });
      if (tool === 'workspace') {
        void get().loadWorkspaceTopology();
      }
    },

    toggleBranchesPane() {
      set((state) => ({ showBranchesPane: !state.showBranchesPane }));
    },

    async setCommitFilter(patch: Partial<CommitFilterDto>) {
      const seq = ++snapshotSeq;
      const nextFilter: CommitFilterDto = { ...get().commitFilter, ...patch };
      set({ commitFilter: nextFilter });

      const res = await gitAnvilClient.getSnapshot({
        repoPath: get().activeRepoPath,
        filter: nextFilter,
      });
      if (seq !== snapshotSeq) return;

      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }

      const snapshot = res.value;
      const currentSelected = get().selectedCommitHash;
      const stillVisible =
        currentSelected !== null &&
        snapshot.commitGraph.some((r) => r.commit.hash === currentSelected);

      if (stillVisible) {
        set({ snapshot });
        return;
      }

      const nextCommit = snapshot.commitGraph[0]?.commit.hash ?? null;
      set({
        snapshot,
        selectedCommitHash: nextCommit,
        commitDetails: nextCommit ? get().commitDetails : null,
        logDiffFile: nextCommit ? get().logDiffFile : null,
        logDiff: nextCommit ? get().logDiff : null,
      });

      if (nextCommit) {
        await get().selectCommit(nextCommit);
      }
    },

    async selectCommit(commitHash: string) {
      const seq = ++detailsSeq;
      const prevCommitDiffFile = get().logDiffFile;
      set({ selectedCommitHash: commitHash });

      const res = await gitAnvilClient.getCommitDetails({
        repoPath: get().activeRepoPath,
        commitHash,
      });
      if (seq !== detailsSeq) return;

      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }

      const details = res.value;
      const nextFile =
        prevCommitDiffFile && details.changedFiles.some((f) => f.path === prevCommitDiffFile)
          ? prevCommitDiffFile
          : (details.changedFiles[0]?.path ?? null);

      set({
        commitDetails: details,
        logDiffFile: nextFile,
        logDiff: nextFile ? get().logDiff : null,
      });

      if (nextFile) {
        await get().openCommitFileDiff(nextFile, details.commit.hash);
      }
    },

    async jumpToCommit(hashOrPrefix: string) {
      const snapshot = get().snapshot;
      if (!snapshot) return;
      set({ activeTool: 'log' });

      const matched = snapshot.commitGraph.find(
        (r) => r.commit.hash === hashOrPrefix || r.commit.hash.startsWith(hashOrPrefix),
      );
      if (matched) {
        await get().selectCommit(matched.commit.hash);
        return;
      }

      // Clear active branch/search filters so the tagged commit becomes visible
      await get().setCommitFilter({ query: undefined, branch: undefined, author: undefined });
      const refreshed = get().snapshot?.commitGraph.find(
        (r) => r.commit.hash === hashOrPrefix || r.commit.hash.startsWith(hashOrPrefix),
      );
      if (refreshed) {
        await get().selectCommit(refreshed.commit.hash);
      }
    },

    async openCommitFileDiff(filePath: string, commitHash: string) {
      const seq = ++logDiffSeq;
      set({ logDiffFile: filePath });
      const res = await gitAnvilClient.getFileDiff({
        repoPath: get().activeRepoPath,
        filePath,
        commitHash,
      });
      if (seq !== logDiffSeq) return;
      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }
      set({ logDiff: res.value });
    },

    async openWorkingTreeDiff(filePath: string, scope?: 'unstaged' | 'staged') {
      const seq = ++commitDiffSeq;
      const effectiveScope = scope ?? get().commitDiffScope;
      set({ commitDiffFile: filePath, commitDiffScope: effectiveScope });
      const res = await gitAnvilClient.getFileDiff({
        repoPath: get().activeRepoPath,
        filePath,
        scope: effectiveScope,
      });
      if (seq !== commitDiffSeq) return;
      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }
      set({ commitDiff: res.value });
    },

    async openShelfFileDiff(stashRef: string, filePath: string) {
      const seq = ++shelfDiffSeq;
      set({ shelfDiffFile: filePath });
      const res = await gitAnvilClient.getFileDiff({
        repoPath: get().activeRepoPath,
        filePath,
        stashRef,
      });
      if (seq !== shelfDiffSeq) return;
      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }
      set({ shelfDiff: res.value });
    },

    setLogDiffMode(mode: DiffViewMode) {
      set({ logDiffMode: mode });
    },

    setCommitDiffMode(mode: DiffViewMode) {
      set({ commitDiffMode: mode });
    },

    async setCommitDiffScope(scope: 'unstaged' | 'staged') {
      set({ commitDiffScope: scope });
      const file = get().commitDiffFile;
      if (file) {
        await get().openWorkingTreeDiff(file, scope);
      }
    },

    setShelfDiffMode(mode: DiffViewMode) {
      set({ shelfDiffMode: mode });
    },

    async createChangelist(name: string) {
      const res = await gitAnvilClient.createChangelist({
        repoPath: get().activeRepoPath,
        name,
      });
      if (isErr(res)) {
        set({ error: res.error.message });
        return false;
      }
      set((state) => ({
        snapshot: state.snapshot ? { ...state.snapshot, changelists: res.value } : null,
        statusMessage: `Created changelist "${name.trim()}"`,
      }));
      return true;
    },

    async moveFileToChangelist(filePath: string, targetChangelistId: string) {
      const res = await gitAnvilClient.moveFileToChangelist({
        repoPath: get().activeRepoPath,
        filePath,
        targetChangelistId,
      });
      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }
      set((state) => ({
        snapshot: state.snapshot ? { ...state.snapshot, changelists: res.value } : null,
        statusMessage: `Moved ${filePath}`,
      }));
    },

    async setActiveChangelist(changelistId: string) {
      const res = await gitAnvilClient.setActiveChangelist({
        repoPath: get().activeRepoPath,
        changelistId,
      });
      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }
      set((state) => ({
        snapshot: state.snapshot ? { ...state.snapshot, changelists: res.value } : null,
      }));
    },

    async deleteChangelist(changelistId: string) {
      const res = await gitAnvilClient.deleteChangelist({
        repoPath: get().activeRepoPath,
        changelistId,
      });
      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }
      set((state) => ({
        snapshot: state.snapshot ? { ...state.snapshot, changelists: res.value } : null,
        statusMessage: 'Deleted changelist',
      }));
    },

    async commitChanges(message: string, paths: string[], amend = false) {
      set({ loading: true, error: null });
      const res = await gitAnvilClient.commit({
        repoPath: get().activeRepoPath,
        message,
        paths,
        amend,
      });
      if (isErr(res)) {
        set({ loading: false, error: res.error.message });
        return false;
      }
      const { commitHash, snapshot } = res.value;
      const nextWorkingFile = snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null;

      set({
        loading: false,
        snapshot,
        selectedCommitHash: commitHash,
        commitDiffFile: nextWorkingFile,
        commitDiff: null,
        statusMessage: `${amend ? 'Amended' : 'Committed'} ${commitHash.slice(0, 7)}`,
      });

      await Promise.all([
        get().selectCommit(commitHash),
        nextWorkingFile ? get().openWorkingTreeDiff(nextWorkingFile) : Promise.resolve(),
      ]);
      return true;
    },

    async checkout(target: string, kind?: CheckoutKindDto) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.checkout({
          repoPath: get().activeRepoPath,
          target,
          ...(kind !== undefined ? { kind } : {}),
        }),
      );
      return result.ok;
    },

    async createBranch(name: string, options?: { startPoint?: string; checkout?: boolean }) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.createBranch({
          repoPath: get().activeRepoPath,
          name,
          ...(options?.startPoint !== undefined ? { startPoint: options.startPoint } : {}),
          checkout: options?.checkout ?? true,
        }),
      );
      return result.ok;
    },

    async deleteBranch(name: string, force = false) {
      return runBranchMutation(
        () =>
          gitAnvilClient.deleteBranch({
            repoPath: get().activeRepoPath,
            name,
            force,
          }),
        { clearedBranchFilter: name },
      );
    },

    async mergeBranch(sourceBranch: string, noFastForward?: boolean) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.mergeBranch({
          repoPath: get().activeRepoPath,
          sourceBranch,
          ...(noFastForward !== undefined ? { noFastForward } : {}),
        }),
      );
      return result.ok;
    },

    async rebaseBranch(ontoBranch: string) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.rebaseBranch({
          repoPath: get().activeRepoPath,
          ontoBranch,
        }),
      );
      return result.ok;
    },

    async cherryPickCommit(commitHash: string) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.cherryPickCommit({
          repoPath: get().activeRepoPath,
          commitHash,
        }),
      );
      return result.ok;
    },

    async abortOperation(operation: ActiveGitOperationDto) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.abortOperation({
          repoPath: get().activeRepoPath,
          operation,
        }),
      );
      if (result.ok) {
        set({
          conflictModalOpen: false,
          conflictFilePath: null,
          conflictDetails: null,
          conflictLoading: false,
        });
      }
      return result.ok;
    },

    async continueOperation(operation: ActiveGitOperationDto) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.continueOperation({
          repoPath: get().activeRepoPath,
          operation,
        }),
      );
      if (result.ok) {
        set({
          conflictModalOpen: false,
          conflictFilePath: null,
          conflictDetails: null,
          conflictLoading: false,
        });
      }
      return result.ok;
    },

    async skipOperation(operation: ActiveGitOperationDto) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.skipOperation({
          repoPath: get().activeRepoPath,
          operation,
        }),
      );
      if (result.ok) {
        set({
          conflictModalOpen: false,
          conflictFilePath: null,
          conflictDetails: null,
          conflictLoading: false,
        });
      }
      return result.ok;
    },

    async openInteractiveRebase(baseCommit: string | null) {
      const seq = ++rebaseSeq;
      set({
        rebaseModalOpen: true,
        rebasePlan: null,
        rebaseLoading: true,
        error: null,
        errorCode: null,
      });

      const res = await gitAnvilClient.getInteractiveRebasePlan({
        repoPath: get().activeRepoPath,
        baseCommit,
      });
      if (seq !== rebaseSeq) return;

      if (isErr(res)) {
        set({
          rebaseModalOpen: false,
          rebasePlan: null,
          rebaseLoading: false,
          error: res.error.message,
          errorCode: res.error.code,
        });
        return;
      }

      set({
        rebaseLoading: false,
        rebasePlan: res.value,
      });
    },

    closeInteractiveRebase() {
      ++rebaseSeq;
      set({
        rebaseModalOpen: false,
        rebasePlan: null,
        rebaseLoading: false,
      });
    },

    async executeInteractiveRebase(
      baseCommit: string | null,
      entries: InteractiveRebasePlanItemInputDto[],
    ) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.executeInteractiveRebase({
          repoPath: get().activeRepoPath,
          baseCommit,
          entries,
        }),
      );
      if (result.ok || result.errorCode === 'CONFLICT_ERROR') {
        get().closeInteractiveRebase();
      }
      return result.ok;
    },

    async openFileHistory(filePath: string) {
      const seq = ++fileHistorySeq;
      set({
        fileInspectorModalOpen: true,
        fileInspectorTab: 'history',
        fileInspectorPath: filePath,
        fileInspectorCommitHash: null,
        fileHistory: null,
        fileHistorySelectedHash: null,
        fileHistoryDiff: null,
        fileBlame: null,
        fileInspectorLoading: true,
        error: null,
        errorCode: null,
      });

      const res = await gitAnvilClient.getFileHistory({
        repoPath: get().activeRepoPath,
        filePath,
        limit: 100,
      });
      if (seq !== fileHistorySeq) return;

      if (isErr(res)) {
        set({
          fileInspectorLoading: false,
          error: res.error.message,
          errorCode: res.error.code,
        });
        return;
      }

      const firstEntry = res.value.entries[0] ?? null;
      set({
        fileInspectorLoading: false,
        fileHistory: res.value,
        fileHistorySelectedHash: firstEntry?.commit.hash ?? null,
      });

      if (firstEntry) {
        await get().selectFileHistoryRevision(firstEntry);
      }
    },

    async openFileBlame(filePath: string, commitHash?: string) {
      const seq = ++fileBlameSeq;
      set({
        fileInspectorModalOpen: true,
        fileInspectorTab: 'blame',
        fileInspectorPath: filePath,
        fileInspectorCommitHash: commitHash ?? null,
        fileBlame: null,
        fileInspectorLoading: true,
        error: null,
        errorCode: null,
      });

      const res = await gitAnvilClient.getFileBlame({
        repoPath: get().activeRepoPath,
        filePath,
        ...(commitHash !== undefined ? { commitHash } : {}),
      });
      if (seq !== fileBlameSeq) return;

      if (isErr(res)) {
        set({
          fileInspectorLoading: false,
          error: res.error.message,
          errorCode: res.error.code,
        });
        return;
      }

      set({
        fileInspectorLoading: false,
        fileBlame: res.value,
      });
    },

    async setFileInspectorTab(tab: 'history' | 'blame') {
      const filePath = get().fileInspectorPath;
      set({ fileInspectorTab: tab });
      if (!filePath) return;

      if (tab === 'history' && !get().fileHistory) {
        await get().openFileHistory(filePath);
      } else if (tab === 'blame' && !get().fileBlame) {
        await get().openFileBlame(filePath, get().fileInspectorCommitHash ?? undefined);
      }
    },

    async selectFileHistoryRevision(entry: FileHistoryEntryDto) {
      const seq = ++fileHistoryDiffSeq;
      set({ fileHistorySelectedHash: entry.commit.hash });

      const res = await gitAnvilClient.getFileDiff({
        repoPath: get().activeRepoPath,
        filePath: entry.pathAtCommit,
        commitHash: entry.commit.hash,
      });
      if (seq !== fileHistoryDiffSeq) return;
      if (isErr(res)) {
        set({ error: res.error.message });
        return;
      }
      set({ fileHistoryDiff: res.value });
    },

    setFileHistoryDiffMode(mode: DiffViewMode) {
      set({ fileHistoryDiffMode: mode });
    },

    closeFileInspector() {
      ++fileHistorySeq;
      ++fileHistoryDiffSeq;
      ++fileBlameSeq;
      set({
        fileInspectorModalOpen: false,
        fileInspectorPath: null,
        fileInspectorCommitHash: null,
        fileHistory: null,
        fileHistorySelectedHash: null,
        fileHistoryDiff: null,
        fileBlame: null,
        fileInspectorLoading: false,
      });
    },

    async jumpToCommitFromBlame(commitHash: string) {
      get().closeFileInspector();
      await get().jumpToCommit(commitHash);
    },

    async openConflictResolver(filePath?: string) {
      const snapshot = get().snapshot;
      const allConflicted = snapshot
        ? snapshot.changelists.flatMap((c) => c.files).filter((f) => f.status === 'conflicted')
        : [];
      const targetPath = filePath ?? allConflicted[0]?.path ?? null;
      if (!targetPath) return;

      const seq = ++conflictSeq;
      set({
        conflictModalOpen: true,
        conflictFilePath: targetPath,
        conflictDetails: null,
        conflictLoading: true,
        error: null,
        errorCode: null,
      });

      const res = await gitAnvilClient.getConflictDetails({
        repoPath: get().activeRepoPath,
        filePath: targetPath,
      });
      if (seq !== conflictSeq) return;

      if (isErr(res)) {
        set({
          conflictLoading: false,
          error: res.error.message,
          errorCode: res.error.code,
        });
        return;
      }

      set({
        conflictLoading: false,
        conflictDetails: res.value,
      });
    },

    closeConflictResolver() {
      ++conflictSeq;
      set({
        conflictModalOpen: false,
        conflictFilePath: null,
        conflictDetails: null,
        conflictLoading: false,
      });
    },

    async resolveConflictFile(input) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.resolveConflict({
          repoPath: get().activeRepoPath,
          filePath: input.filePath,
          resolutionMode: input.resolutionMode ?? 'content',
          ...(input.resolvedContent !== undefined
            ? { resolvedContent: input.resolvedContent }
            : {}),
          ...(input.allowConflictMarkers !== undefined
            ? { allowConflictMarkers: input.allowConflictMarkers }
            : {}),
        }),
      );
      if (!result.ok) return false;

      const updatedSnapshot = get().snapshot;
      const remaining = updatedSnapshot
        ? updatedSnapshot.changelists
            .flatMap((c) => c.files)
            .filter((f) => f.status === 'conflicted')
        : [];

      if (remaining.length > 0 && remaining[0]) {
        await get().openConflictResolver(remaining[0].path);
      } else if (updatedSnapshot?.repository.activeOperation) {
        set({
          conflictFilePath: null,
          conflictDetails: null,
          conflictLoading: false,
        });
      } else {
        get().closeConflictResolver();
      }
      return true;
    },

    async fetchRemote(prune = true) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.fetch({
          repoPath: get().activeRepoPath,
          prune,
        }),
      );
      return result.ok;
    },

    async pullRemote(strategy: PullStrategyDto = 'merge') {
      const result = await runBranchMutation(() =>
        gitAnvilClient.pull({
          repoPath: get().activeRepoPath,
          strategy,
        }),
      );
      return result.ok;
    },

    async pushRemote(options?: { setUpstream?: boolean; forceWithLease?: boolean }) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.push({
          repoPath: get().activeRepoPath,
          ...(options?.setUpstream !== undefined ? { setUpstream: options.setUpstream } : {}),
          ...(options?.forceWithLease !== undefined
            ? { forceWithLease: options.forceWithLease }
            : {}),
        }),
      );
      return result.ok;
    },

    async createShelf(name: string, options?: { paths?: string[]; includeUntracked?: boolean }) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.createShelf({
          repoPath: get().activeRepoPath,
          name,
          ...(options?.paths !== undefined ? { paths: options.paths } : {}),
          includeUntracked: options?.includeUntracked ?? true,
        }),
      );
      return result.ok;
    },

    async applyShelf(shelfId: string, pop = false) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.applyShelf({
          repoPath: get().activeRepoPath,
          shelfId,
          pop,
        }),
      );
      return result.ok;
    },

    async dropShelf(shelfId: string) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.dropShelf({
          repoPath: get().activeRepoPath,
          shelfId,
        }),
      );
      return result.ok;
    },

    async applyHunkAction(
      filePath: string,
      hunkIndex: number,
      action: HunkActionDto,
      selectedLineIndices?: number[],
    ) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.applyHunk({
          repoPath: get().activeRepoPath,
          filePath,
          hunkIndex,
          action,
          ...(selectedLineIndices !== undefined ? { selectedLineIndices } : {}),
        }),
      );
      return result.ok;
    },

    setRemoteProgress(event: RemoteProgressEventDto | null) {
      if (!event || event.finished) {
        set({ remoteProgress: null });
        return;
      }
      set({ remoteProgress: event });
    },

    async loadSubmodules() {
      const seq = ++submodulesSeq;
      const repoPath = get().activeRepoPath;
      set({ submodulesLoading: true });
      const res = await gitAnvilClient.listSubmodules({ repoPath });
      if (seq !== submodulesSeq) return;
      if (isErr(res)) {
        set({ submodulesLoading: false, error: res.error.message, errorCode: res.error.code });
        return;
      }
      set({ submodulesLoading: false, submodules: res.value });
    },

    async loadWorktrees() {
      const seq = ++worktreesSeq;
      const repoPath = get().activeRepoPath;
      set({ worktreesLoading: true });
      const res = await gitAnvilClient.listWorktrees({ repoPath });
      if (seq !== worktreesSeq) return;
      if (isErr(res)) {
        set({ worktreesLoading: false, error: res.error.message, errorCode: res.error.code });
        return;
      }
      set({ worktreesLoading: false, worktrees: res.value });
    },

    async loadWorkspaceTopology() {
      await Promise.all([get().loadSubmodules(), get().loadWorktrees()]);
    },

    async initSubmodule(path?: string) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.initSubmodule({
          repoPath: get().activeRepoPath,
          ...(path !== undefined ? { path } : {}),
        }),
      );
      if (result.ok) {
        await get().loadWorkspaceTopology();
      }
      return result.ok;
    },

    async updateSubmodule(options?: { path?: string; init?: boolean; recursive?: boolean }) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.updateSubmodule({
          repoPath: get().activeRepoPath,
          ...(options?.path !== undefined ? { path: options.path } : {}),
          init: options?.init ?? false,
          recursive: options?.recursive ?? false,
        }),
      );
      if (result.ok) {
        await get().loadWorkspaceTopology();
      }
      return result.ok;
    },

    async addWorktree(input: {
      path: string;
      branch?: string;
      newBranch?: string;
      detach?: boolean;
    }) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.addWorktree({
          repoPath: get().activeRepoPath,
          path: input.path,
          ...(input.branch !== undefined ? { branch: input.branch } : {}),
          ...(input.newBranch !== undefined ? { newBranch: input.newBranch } : {}),
          ...(input.detach !== undefined ? { detach: input.detach } : {}),
        }),
      );
      if (result.ok) {
        await get().loadWorkspaceTopology();
      }
      return result.ok;
    },

    async removeWorktree(worktreePath: string, force = false) {
      const result = await runBranchMutation(() =>
        gitAnvilClient.removeWorktree({
          repoPath: get().activeRepoPath,
          worktreePath,
          force,
        }),
      );
      if (result.ok) {
        await get().loadWorkspaceTopology();
      }
      return result;
    },

    async switchWorktree(worktreePath: string) {
      await get().openRepository(worktreePath);
    },

    async browseDirectory() {
      const res = await gitAnvilClient.selectDirectory();
      if (isErr(res)) {
        set({ error: res.error.message, errorCode: res.error.code });
        return null;
      }
      return res.value;
    },

    setCommandPaletteOpen(open: boolean) {
      set({ commandPaletteOpen: open });
    },

    clearError() {
      set({ error: null, errorCode: null });
    },
  };
});
