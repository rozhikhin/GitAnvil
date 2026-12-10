import { create } from 'zustand';
import type {
  ActiveGitOperationDto,
  BranchOperationResultDto,
  CheckoutKindDto,
  CommitDetailsDto,
  CommitFilterDto,
  ConflictFileDetailsDto,
  ConflictResolutionModeDto,
  DagLayoutCursorDto,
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
  WorkspaceSettingsDto,
  WorkspaceSnapshotDto,
  WorkspaceTabDto,
  WorktreeInfoDto,
} from '@shared/ipc/schemas';
import { DEFAULT_UI_FONT_SIZE, clampUiFontSize } from '@shared/ipc/schemas';
import type { AppError, AppErrorCode } from '@shared/kernel/errors';
import { isErr, type Result } from '@shared/kernel/result';
import { gitAnvilClient } from '../services/gitAnvilClient';

export type ActiveToolTab = 'log' | 'commit' | 'shelf' | 'workspace';
export type DiffViewMode = 'side-by-side' | 'unified';

export interface TabSessionState {
  loading: boolean;
  error: string | null;
  errorCode: AppErrorCode | null;
  statusMessage: string;
  remoteProgress: RemoteProgressEventDto | null;
  snapshot: WorkspaceSnapshotDto | null;
  activeTool: ActiveToolTab;
  showBranchesPane: boolean;
  commitFilter: CommitFilterDto;
  selectedCommitHash: string | null;
  commitDetails: CommitDetailsDto | null;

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

  submodules: SubmoduleInfoDto[];
  worktrees: WorktreeInfoDto[];
  submodulesLoading: boolean;
  worktreesLoading: boolean;

  hasMoreCommits: boolean;
  nextCommitSkip: number;
  dagCursor: DagLayoutCursorDto | null;
  loadingMoreCommits: boolean;
}

export function createEmptyTabSession(statusMessage = 'Ready'): TabSessionState {
  return {
    loading: false,
    error: null,
    errorCode: null,
    statusMessage,
    remoteProgress: null,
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
    submodules: [],
    worktrees: [],
    submodulesLoading: false,
    worktreesLoading: false,
    hasMoreCommits: false,
    nextCommitSkip: 0,
    dagCursor: null,
    loadingMoreCommits: false,
  };
}

function normalizeRepoKey(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (trimmed === 'demo://gitanvil' || trimmed.startsWith('demo://')) {
    return trimmed.replace(/\/+$/, '') || trimmed;
  }
  if (/^[A-Za-z]:[\\/]+$/.test(trimmed)) {
    return `${trimmed.slice(0, 2)}${trimmed[2]}`;
  }
  if (/^\/+$/.test(trimmed)) {
    return '/';
  }
  return trimmed.replace(/[\\/]+$/, '') || trimmed;
}

const tabSeqs = new Map<string, number>();

function nextTabSeq(repoPath: string, channel: string): number {
  const key = `${repoPath}::${channel}`;
  const next = (tabSeqs.get(key) ?? 0) + 1;
  tabSeqs.set(key, next);
  return next;
}

function currentTabSeq(repoPath: string, channel: string): number {
  return tabSeqs.get(`${repoPath}::${channel}`) ?? 0;
}

function isCurrentTabSeq(repoPath: string, channel: string, seq: number): boolean {
  return currentTabSeq(repoPath, channel) === seq;
}

function snapshotPaginationPatch(
  snapshot: WorkspaceSnapshotDto,
): Pick<TabSessionState, 'hasMoreCommits' | 'nextCommitSkip' | 'dagCursor' | 'loadingMoreCommits'> {
  return {
    hasMoreCommits: snapshot.hasMoreCommits ?? false,
    nextCommitSkip: snapshot.nextCommitSkip ?? snapshot.commitGraph.length,
    dagCursor: snapshot.dagCursor ?? null,
    loadingMoreCommits: false,
  };
}

function clearTabSeqs(repoPath: string): void {
  const prefix = `${repoPath}::`;
  for (const key of tabSeqs.keys()) {
    if (key.startsWith(prefix)) {
      tabSeqs.delete(key);
    }
  }
}

let tabActivationSeq = 0;
let conflictSeq = 0;
let rebaseSeq = 0;
let fileHistorySeq = 0;
let fileHistoryDiffSeq = 0;
let fileBlameSeq = 0;
let fontSizeSeq = 0;

export interface WorkspaceState extends TabSessionState {
  appVersion: string;
  theme: ThemeMode;
  uiFontSize: number;
  activeRepoPath: string;
  openTabs: WorkspaceTabDto[];
  tabSessions: Record<string, TabSessionState>;
  recentRepositories: RecentRepositoryDto[];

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

  commandPaletteOpen: boolean;

  initialize(): Promise<void>;
  refresh(): Promise<void>;
  openRepository(repoPath: string): Promise<void>;
  switchTab(repoPath: string): Promise<void>;
  switchTabByIndex(oneBasedIndex: number): Promise<void>;
  cycleTab(direction: 'next' | 'prev'): Promise<void>;
  closeTab(repoPath: string): Promise<void>;
  selectAndOpenRepository(): Promise<void>;
  switchToDemo(): Promise<void>;
  setTheme(theme: ThemeMode): Promise<void>;
  setUiFontSize(fontSize: number): Promise<void>;
  stepUiFontSize(delta: number): Promise<void>;
  applyExternalSettings(settings: WorkspaceSettingsDto): void;
  openSettingsWindow(): Promise<void>;
  setActiveTool(tool: ActiveToolTab): void;
  toggleBranchesPane(): void;
  setCommitFilter(patch: Partial<CommitFilterDto>): Promise<void>;
  loadMoreCommits(): Promise<void>;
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

function getTransientModalReset() {
  ++conflictSeq;
  ++rebaseSeq;
  ++fileHistorySeq;
  ++fileHistoryDiffSeq;
  ++fileBlameSeq;
  return {
    conflictModalOpen: false,
    conflictFilePath: null,
    conflictDetails: null,
    conflictLoading: false,
    rebaseModalOpen: false,
    rebasePlan: null,
    rebaseLoading: false,
    fileInspectorModalOpen: false,
    fileInspectorPath: null,
    fileInspectorCommitHash: null,
    fileHistory: null,
    fileHistorySelectedHash: null,
    fileHistoryDiff: null,
    fileBlame: null,
    fileInspectorLoading: false,
  };
}

function pickSessionFromState(state: WorkspaceState): TabSessionState {
  return {
    loading: state.loading,
    error: state.error,
    errorCode: state.errorCode,
    statusMessage: state.statusMessage,
    remoteProgress: state.remoteProgress,
    snapshot: state.snapshot,
    activeTool: state.activeTool,
    showBranchesPane: state.showBranchesPane,
    commitFilter: state.commitFilter,
    selectedCommitHash: state.selectedCommitHash,
    commitDetails: state.commitDetails,
    logDiffFile: state.logDiffFile,
    logDiff: state.logDiff,
    logDiffMode: state.logDiffMode,
    commitDiffFile: state.commitDiffFile,
    commitDiff: state.commitDiff,
    commitDiffMode: state.commitDiffMode,
    commitDiffScope: state.commitDiffScope,
    shelfDiffFile: state.shelfDiffFile,
    shelfDiff: state.shelfDiff,
    shelfDiffMode: state.shelfDiffMode,
    submodules: state.submodules,
    worktrees: state.worktrees,
    submodulesLoading: state.submodulesLoading,
    worktreesLoading: state.worktreesLoading,
    hasMoreCommits: state.hasMoreCommits,
    nextCommitSkip: state.nextCommitSkip,
    dagCursor: state.dagCursor,
    loadingMoreCommits: state.loadingMoreCommits,
  };
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => {
  function getSession(repoPath: string): TabSessionState {
    const state = get();
    return (
      state.tabSessions[repoPath] ??
      (state.activeRepoPath === repoPath ? pickSessionFromState(state) : createEmptyTabSession())
    );
  }

  function patchTab(
    targetRepoPath: string,
    updater: Partial<TabSessionState> | ((prev: TabSessionState) => Partial<TabSessionState>),
  ): void {
    set((state) => {
      const isOpen =
        state.activeRepoPath === targetRepoPath ||
        state.openTabs.some((t) => t.path === targetRepoPath);
      if (!isOpen) {
        return state;
      }

      const base =
        state.tabSessions[targetRepoPath] ??
        (state.activeRepoPath === targetRepoPath
          ? pickSessionFromState(state)
          : createEmptyTabSession());
      const patch = typeof updater === 'function' ? updater(base) : updater;
      const nextSession: TabSessionState = { ...base, ...patch };

      const nextTabs = nextSession.snapshot
        ? state.openTabs.map((t) =>
            t.path === targetRepoPath
              ? {
                  ...t,
                  name: nextSession.snapshot!.repository.name,
                  isDemo: nextSession.snapshot!.repository.isDemo,
                  currentBranch: nextSession.snapshot!.repository.currentBranch,
                }
              : t,
          )
        : state.openTabs;

      const nextSessions: Record<string, TabSessionState> = {
        ...state.tabSessions,
        [targetRepoPath]: nextSession,
      };

      if (state.activeRepoPath === targetRepoPath) {
        return {
          ...nextSession,
          openTabs: nextTabs,
          tabSessions: nextSessions,
        };
      }

      return {
        openTabs: nextTabs,
        tabSessions: nextSessions,
      };
    });
  }

  async function openCommitFileDiffForRepo(
    targetRepoPath: string,
    filePath: string,
    commitHash: string,
  ): Promise<void> {
    const seq = nextTabSeq(targetRepoPath, 'logDiff');
    patchTab(targetRepoPath, { logDiffFile: filePath });
    const res = await gitAnvilClient.getFileDiff({
      repoPath: targetRepoPath,
      filePath,
      commitHash,
    });
    if (!isCurrentTabSeq(targetRepoPath, 'logDiff', seq)) return;
    if (isErr(res)) {
      patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
      return;
    }
    patchTab(targetRepoPath, { logDiff: res.value });
  }

  async function selectCommitForRepo(targetRepoPath: string, commitHash: string): Promise<void> {
    const seq = nextTabSeq(targetRepoPath, 'details');
    const prevCommitDiffFile = getSession(targetRepoPath).logDiffFile;
    patchTab(targetRepoPath, { selectedCommitHash: commitHash });

    const res = await gitAnvilClient.getCommitDetails({
      repoPath: targetRepoPath,
      commitHash,
    });
    if (!isCurrentTabSeq(targetRepoPath, 'details', seq)) return;

    if (isErr(res)) {
      patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
      return;
    }

    const details = res.value;
    const nextFile =
      prevCommitDiffFile && details.changedFiles.some((f) => f.path === prevCommitDiffFile)
        ? prevCommitDiffFile
        : (details.changedFiles[0]?.path ?? null);

    patchTab(targetRepoPath, (prev) => ({
      commitDetails: details,
      logDiffFile: nextFile,
      logDiff: nextFile ? prev.logDiff : null,
    }));

    if (nextFile) {
      await openCommitFileDiffForRepo(targetRepoPath, nextFile, details.commit.hash);
    }
  }

  async function openWorkingTreeDiffForRepo(
    targetRepoPath: string,
    filePath: string,
    scope?: 'unstaged' | 'staged',
  ): Promise<void> {
    const seq = nextTabSeq(targetRepoPath, 'commitDiff');
    const effectiveScope = scope ?? getSession(targetRepoPath).commitDiffScope;
    patchTab(targetRepoPath, { commitDiffFile: filePath, commitDiffScope: effectiveScope });
    const res = await gitAnvilClient.getFileDiff({
      repoPath: targetRepoPath,
      filePath,
      scope: effectiveScope,
    });
    if (!isCurrentTabSeq(targetRepoPath, 'commitDiff', seq)) return;
    if (isErr(res)) {
      patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
      return;
    }
    patchTab(targetRepoPath, { commitDiff: res.value });
  }

  async function openShelfFileDiffForRepo(
    targetRepoPath: string,
    stashRef: string,
    filePath: string,
  ): Promise<void> {
    const seq = nextTabSeq(targetRepoPath, 'shelfDiff');
    patchTab(targetRepoPath, { shelfDiffFile: filePath });
    const res = await gitAnvilClient.getFileDiff({
      repoPath: targetRepoPath,
      filePath,
      stashRef,
    });
    if (!isCurrentTabSeq(targetRepoPath, 'shelfDiff', seq)) return;
    if (isErr(res)) {
      patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
      return;
    }
    patchTab(targetRepoPath, { shelfDiff: res.value });
  }

  async function loadSubmodulesForRepo(targetRepoPath: string): Promise<void> {
    const seq = nextTabSeq(targetRepoPath, 'submodules');
    patchTab(targetRepoPath, { submodulesLoading: true });
    const res = await gitAnvilClient.listSubmodules({ repoPath: targetRepoPath });
    if (!isCurrentTabSeq(targetRepoPath, 'submodules', seq)) return;
    if (isErr(res)) {
      patchTab(targetRepoPath, {
        submodulesLoading: false,
        error: res.error.message,
        errorCode: res.error.code,
      });
      return;
    }
    patchTab(targetRepoPath, { submodulesLoading: false, submodules: res.value });
  }

  async function loadWorktreesForRepo(targetRepoPath: string): Promise<void> {
    const seq = nextTabSeq(targetRepoPath, 'worktrees');
    patchTab(targetRepoPath, { worktreesLoading: true });
    const res = await gitAnvilClient.listWorktrees({ repoPath: targetRepoPath });
    if (!isCurrentTabSeq(targetRepoPath, 'worktrees', seq)) return;
    if (isErr(res)) {
      patchTab(targetRepoPath, {
        worktreesLoading: false,
        error: res.error.message,
        errorCode: res.error.code,
      });
      return;
    }
    patchTab(targetRepoPath, { worktreesLoading: false, worktrees: res.value });
  }

  async function loadWorkspaceTopologyForRepo(targetRepoPath: string): Promise<void> {
    await Promise.all([
      loadSubmodulesForRepo(targetRepoPath),
      loadWorktreesForRepo(targetRepoPath),
    ]);
  }

  async function refreshForRepo(targetRepoPath: string): Promise<void> {
    const seq = nextTabSeq(targetRepoPath, 'snapshot');
    const session = getSession(targetRepoPath);
    patchTab(targetRepoPath, { loading: true, error: null, errorCode: null });

    const res = await gitAnvilClient.getSnapshot({
      repoPath: targetRepoPath,
      filter: session.commitFilter,
    });
    if (!isCurrentTabSeq(targetRepoPath, 'snapshot', seq)) return;

    if (isErr(res)) {
      patchTab(targetRepoPath, {
        loading: false,
        error: res.error.message,
        errorCode: res.error.code,
      });
      return;
    }

    const snapshot = res.value;
    const latestSession = getSession(targetRepoPath);
    const visibleCommit =
      snapshot.commitGraph.find((r) => r.commit.hash === latestSession.selectedCommitHash)?.commit
        .hash ??
      snapshot.commitGraph[0]?.commit.hash ??
      null;

    const allWorkingPaths = new Set(
      snapshot.changelists.flatMap((c) => c.files.map((f) => f.path)),
    );
    const nextCommitFile =
      latestSession.commitDiffFile && allWorkingPaths.has(latestSession.commitDiffFile)
        ? latestSession.commitDiffFile
        : (snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null);

    nextTabSeq(targetRepoPath, 'logPage');
    patchTab(targetRepoPath, (prev) => ({
      loading: false,
      snapshot,
      ...snapshotPaginationPatch(snapshot),
      selectedCommitHash: visibleCommit,
      commitDiffFile: nextCommitFile,
      commitDiff: nextCommitFile ? prev.commitDiff : null,
      statusMessage: `Refreshed ${snapshot.repository.name}`,
    }));

    await Promise.all([
      visibleCommit ? selectCommitForRepo(targetRepoPath, visibleCommit) : Promise.resolve(),
      nextCommitFile
        ? openWorkingTreeDiffForRepo(targetRepoPath, nextCommitFile)
        : Promise.resolve(),
      getSession(targetRepoPath).activeTool === 'workspace'
        ? loadWorkspaceTopologyForRepo(targetRepoPath)
        : Promise.resolve(),
    ]);
  }

  async function runBranchMutation(
    executor: (repoPath: string) => Promise<Result<BranchOperationResultDto, AppError>>,
    options?: { clearedBranchFilter?: string },
  ): Promise<{ ok: boolean; errorCode?: AppErrorCode; errorMessage?: string }> {
    const targetRepoPath = get().activeRepoPath;
    patchTab(targetRepoPath, { loading: true, error: null, errorCode: null });
    const res = await executor(targetRepoPath);
    if (isErr(res)) {
      patchTab(targetRepoPath, {
        loading: false,
        remoteProgress: null,
        error: res.error.details
          ? `${res.error.message} — ${res.error.details}`
          : res.error.message,
        errorCode: res.error.code,
      });
      if (res.error.code === 'CONFLICT_ERROR') {
        void refreshForRepo(targetRepoPath);
      }
      return { ok: false, errorCode: res.error.code, errorMessage: res.error.message };
    }

    const { summary, snapshot } = res.value;
    const session = getSession(targetRepoPath);
    const currentFilter = session.commitFilter;
    const nextFilter =
      options?.clearedBranchFilter && currentFilter.branch === options.clearedBranchFilter
        ? { ...currentFilter, branch: undefined }
        : currentFilter;

    const nextCommit =
      snapshot.repository.headCommitHash ?? snapshot.commitGraph[0]?.commit.hash ?? null;
    const allWorkingPaths = new Set(
      snapshot.changelists.flatMap((c) => c.files.map((f) => f.path)),
    );
    const prevCommitDiffFile = session.commitDiffFile;
    const nextWorkingFile =
      prevCommitDiffFile && allWorkingPaths.has(prevCommitDiffFile)
        ? prevCommitDiffFile
        : (snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null);

    nextTabSeq(targetRepoPath, 'logPage');
    patchTab(targetRepoPath, (prev) => ({
      loading: false,
      remoteProgress: null,
      snapshot,
      ...snapshotPaginationPatch(snapshot),
      commitFilter: nextFilter,
      selectedCommitHash: nextCommit,
      commitDiffFile: nextWorkingFile,
      commitDiff: nextWorkingFile ? prev.commitDiff : null,
      statusMessage: summary,
    }));

    await Promise.all([
      nextCommit ? selectCommitForRepo(targetRepoPath, nextCommit) : Promise.resolve(),
      nextWorkingFile
        ? openWorkingTreeDiffForRepo(targetRepoPath, nextWorkingFile)
        : Promise.resolve(),
    ]);

    return { ok: true };
  }

  const initialSession = createEmptyTabSession('Initializing GitAnvil workspace...');
  initialSession.loading = true;

  return {
    ...initialSession,
    appVersion: '0.4.0',
    theme: 'dark',
    uiFontSize: DEFAULT_UI_FONT_SIZE,
    activeRepoPath: 'demo://gitanvil',
    openTabs: [{ path: 'demo://gitanvil', name: 'GitAnvil Demo', isDemo: true }],
    tabSessions: {},
    recentRepositories: [],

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

    commandPaletteOpen: false,

    async initialize() {
      set({ loading: true, error: null, errorCode: null });
      const res = await gitAnvilClient.getInitialState();
      if (isErr(res)) {
        set({ loading: false, error: res.error.message, statusMessage: 'Initialization failed' });
        return;
      }

      const {
        appVersion,
        theme,
        uiFontSize,
        activeRepoPath,
        openTabs,
        recentRepositories,
        snapshot,
      } = res.value;
      const firstCommitHash = snapshot.commitGraph[0]?.commit.hash ?? null;
      const firstChangePath = snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null;

      const initialTabs: WorkspaceTabDto[] =
        openTabs.length > 0
          ? openTabs.map((t) =>
              t.path === snapshot.repository.path
                ? {
                    ...t,
                    name: snapshot.repository.name,
                    isDemo: snapshot.repository.isDemo,
                    currentBranch: snapshot.repository.currentBranch,
                  }
                : t,
            )
          : [
              {
                path: snapshot.repository.path,
                name: snapshot.repository.name,
                isDemo: snapshot.repository.isDemo,
                currentBranch: snapshot.repository.currentBranch,
              },
            ];

      const activeSession: TabSessionState = {
        ...createEmptyTabSession(`Loaded ${snapshot.repository.name}`),
        snapshot,
        ...snapshotPaginationPatch(snapshot),
        selectedCommitHash: firstCommitHash,
        commitDiffFile: firstChangePath,
      };

      const nextSessions: Record<string, TabSessionState> = {};
      for (const tab of initialTabs) {
        if (tab.path !== activeRepoPath) {
          nextSessions[tab.path] = createEmptyTabSession(`Loaded ${tab.name}`);
        }
      }
      nextSessions[activeRepoPath] = activeSession;

      set({
        ...activeSession,
        appVersion,
        theme,
        uiFontSize: clampUiFontSize(uiFontSize),
        activeRepoPath,
        openTabs: initialTabs,
        tabSessions: nextSessions,
        recentRepositories,
      });

      await Promise.all([
        firstCommitHash ? selectCommitForRepo(activeRepoPath, firstCommitHash) : Promise.resolve(),
        firstChangePath
          ? openWorkingTreeDiffForRepo(activeRepoPath, firstChangePath)
          : Promise.resolve(),
      ]);
    },

    async refresh() {
      await refreshForRepo(get().activeRepoPath);
    },

    async openRepository(repoPath: string) {
      const normalizedKey = normalizeRepoKey(repoPath);
      const existingTab = get().openTabs.find((t) => normalizeRepoKey(t.path) === normalizedKey);
      if (existingTab && get().tabSessions[existingTab.path]?.snapshot) {
        await get().switchTab(existingTab.path);
        return;
      }

      const activationSeq = ++tabActivationSeq;
      const callerRepoPath = get().activeRepoPath;
      patchTab(callerRepoPath, { loading: true, error: null, errorCode: null });

      const res = await gitAnvilClient.openRepository({ repoPath });

      if (isErr(res)) {
        if (activationSeq === tabActivationSeq) {
          patchTab(callerRepoPath, {
            loading: false,
            error: res.error.message,
            errorCode: res.error.code,
            statusMessage: 'Failed to open repository',
          });
        }
        return;
      }

      patchTab(callerRepoPath, { loading: false });

      const snapshot = res.value;
      const openedPath = snapshot.repository.path;
      const firstCommit = snapshot.commitGraph[0]?.commit.hash ?? null;
      const firstChange = snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null;

      const prevSession = get().tabSessions[openedPath];
      nextTabSeq(openedPath, 'logPage');
      const openedSession: TabSessionState = {
        ...(prevSession ?? createEmptyTabSession()),
        loading: false,
        error: null,
        errorCode: null,
        snapshot,
        ...snapshotPaginationPatch(snapshot),
        commitFilter: {},
        selectedCommitHash: firstCommit,
        commitDetails: null,
        logDiffFile: null,
        logDiff: null,
        commitDiffFile: firstChange,
        commitDiff: null,
        shelfDiffFile: null,
        shelfDiff: null,
        submodules: [],
        worktrees: [],
        statusMessage: `Opened ${snapshot.repository.name}`,
      };

      const openedTab: WorkspaceTabDto = {
        path: openedPath,
        name: snapshot.repository.name,
        isDemo: snapshot.repository.isDemo,
        currentBranch: snapshot.repository.currentBranch,
      };

      set((state) => {
        const exists = state.openTabs.some((t) => t.path === openedPath);
        const nextTabs = exists
          ? state.openTabs.map((t) => (t.path === openedPath ? openedTab : t))
          : [...state.openTabs, openedTab];
        const nextSessions = {
          ...state.tabSessions,
          [openedPath]: openedSession,
        };
        const nextRecents = [
          {
            name: snapshot.repository.name,
            path: openedPath,
            isDemo: snapshot.repository.isDemo,
            lastOpenedAt: new Date().toISOString(),
          },
          ...state.recentRepositories.filter((r) => r.path !== openedPath),
        ].slice(0, 12);

        if (activationSeq !== tabActivationSeq) {
          return {
            openTabs: nextTabs,
            tabSessions: nextSessions,
            recentRepositories: nextRecents,
          };
        }

        return {
          ...openedSession,
          ...getTransientModalReset(),
          activeRepoPath: openedPath,
          openTabs: nextTabs,
          tabSessions: nextSessions,
          recentRepositories: nextRecents,
        };
      });

      await Promise.all([
        firstCommit ? selectCommitForRepo(openedPath, firstCommit) : Promise.resolve(),
        firstChange ? openWorkingTreeDiffForRepo(openedPath, firstChange) : Promise.resolve(),
        openedSession.activeTool === 'workspace'
          ? loadWorkspaceTopologyForRepo(openedPath)
          : Promise.resolve(),
      ]);
    },

    async switchTab(targetRepoPath: string) {
      const state = get();
      const targetTab = state.openTabs.find(
        (t) =>
          t.path === targetRepoPath ||
          normalizeRepoKey(t.path) === normalizeRepoKey(targetRepoPath),
      );
      if (!targetTab) return;

      const resolvedPath = targetTab.path;
      const existing = state.tabSessions[resolvedPath];

      if (resolvedPath === state.activeRepoPath && existing?.snapshot) {
        return;
      }

      const activationSeq = ++tabActivationSeq;

      if (existing?.snapshot) {
        set((prev) => ({
          ...existing,
          ...getTransientModalReset(),
          activeRepoPath: resolvedPath,
          tabSessions: {
            ...prev.tabSessions,
            [prev.activeRepoPath]: pickSessionFromState(prev),
            [resolvedPath]: existing,
          },
        }));
        void gitAnvilClient.activateTab({ repoPath: resolvedPath, includeSnapshot: false });
        return;
      }

      const loadingSession: TabSessionState = {
        ...(existing ?? createEmptyTabSession(`Loading ${targetTab.name}...`)),
        loading: true,
        error: null,
        errorCode: null,
        statusMessage: `Loading ${targetTab.name}...`,
      };

      set((prev) => ({
        ...loadingSession,
        ...getTransientModalReset(),
        activeRepoPath: resolvedPath,
        tabSessions: {
          ...prev.tabSessions,
          [prev.activeRepoPath]: pickSessionFromState(prev),
          [resolvedPath]: loadingSession,
        },
      }));

      const res = await gitAnvilClient.activateTab({
        repoPath: resolvedPath,
        includeSnapshot: true,
      });

      if (isErr(res)) {
        patchTab(resolvedPath, {
          loading: false,
          error: res.error.message,
          errorCode: res.error.code,
          statusMessage: `Failed to load ${targetTab.name}`,
        });
        return;
      }

      const { snapshot, openTabs } = res.value;
      if (!snapshot) {
        patchTab(resolvedPath, { loading: false });
        return;
      }

      const firstCommit = snapshot.commitGraph[0]?.commit.hash ?? null;
      const firstChange = snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null;

      set((prev) => {
        if (
          !prev.openTabs.some((t) => t.path === resolvedPath) &&
          !openTabs.some((t) => t.path === resolvedPath)
        ) {
          return prev;
        }
        const prevSession = prev.tabSessions[resolvedPath] ?? createEmptyTabSession();
        nextTabSeq(resolvedPath, 'logPage');
        const hydrated: TabSessionState = {
          ...prevSession,
          loading: false,
          error: null,
          errorCode: null,
          snapshot,
          ...snapshotPaginationPatch(snapshot),
          selectedCommitHash: firstCommit,
          commitDetails: null,
          logDiffFile: null,
          logDiff: null,
          commitDiffFile: firstChange,
          commitDiff: null,
          statusMessage: `Loaded ${snapshot.repository.name}`,
        };

        const mergedTabs = prev.openTabs.map((t) =>
          t.path === resolvedPath
            ? {
                ...t,
                name: snapshot.repository.name,
                isDemo: snapshot.repository.isDemo,
                currentBranch: snapshot.repository.currentBranch,
              }
            : t,
        );

        const nextSessions = {
          ...prev.tabSessions,
          [resolvedPath]: hydrated,
        };

        if (activationSeq !== tabActivationSeq || prev.activeRepoPath !== resolvedPath) {
          return {
            openTabs: mergedTabs,
            tabSessions: nextSessions,
          };
        }

        return {
          ...hydrated,
          openTabs: mergedTabs,
          tabSessions: nextSessions,
        };
      });

      await Promise.all([
        firstCommit ? selectCommitForRepo(resolvedPath, firstCommit) : Promise.resolve(),
        firstChange ? openWorkingTreeDiffForRepo(resolvedPath, firstChange) : Promise.resolve(),
      ]);
    },

    async switchTabByIndex(oneBasedIndex: number) {
      if (!Number.isInteger(oneBasedIndex) || oneBasedIndex < 1) return;
      const target = get().openTabs[oneBasedIndex - 1];
      if (target) {
        await get().switchTab(target.path);
      }
    },

    async cycleTab(direction: 'next' | 'prev') {
      const { openTabs, activeRepoPath } = get();
      if (openTabs.length <= 1) return;
      const idx = openTabs.findIndex((t) => t.path === activeRepoPath);
      const current = idx === -1 ? 0 : idx;
      const offset = direction === 'next' ? 1 : -1;
      const nextTab = openTabs[(current + offset + openTabs.length) % openTabs.length];
      if (nextTab) {
        await get().switchTab(nextTab.path);
      }
    },

    async closeTab(targetRepoPath: string) {
      const prevActive = get().activeRepoPath;
      const res = await gitAnvilClient.closeTab({ repoPath: targetRepoPath });
      if (isErr(res)) {
        patchTab(prevActive, { error: res.error.message, errorCode: res.error.code });
        return;
      }

      const { openTabs, activeRepoPath: nextActive, snapshot } = res.value;
      const stillOpen = openTabs.some((t) => t.path === targetRepoPath);
      if (!stillOpen) {
        clearTabSeqs(targetRepoPath);
      }

      const activeChanged = nextActive !== prevActive;

      if (!activeChanged) {
        set((prev) => {
          const nextSessions = { ...prev.tabSessions };
          if (!stillOpen) {
            delete nextSessions[targetRepoPath];
          }
          return {
            openTabs,
            tabSessions: nextSessions,
          };
        });
        return;
      }

      const activationSeq = ++tabActivationSeq;

      if (snapshot) {
        const firstCommit = snapshot.commitGraph[0]?.commit.hash ?? null;
        const firstChange = snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null;
        const existingNext = get().tabSessions[nextActive];
        nextTabSeq(nextActive, 'logPage');
        const nextSession: TabSessionState = {
          ...(existingNext ?? createEmptyTabSession()),
          loading: false,
          error: null,
          errorCode: null,
          snapshot,
          ...snapshotPaginationPatch(snapshot),
          selectedCommitHash: firstCommit,
          commitDetails: null,
          logDiffFile: null,
          logDiff: null,
          commitDiffFile: firstChange,
          commitDiff: null,
          statusMessage: `Loaded ${snapshot.repository.name}`,
        };

        set((prev) => {
          const nextSessions = { ...prev.tabSessions };
          if (!stillOpen) {
            delete nextSessions[targetRepoPath];
          }
          nextSessions[nextActive] = nextSession;
          return {
            ...nextSession,
            ...getTransientModalReset(),
            activeRepoPath: nextActive,
            openTabs,
            tabSessions: nextSessions,
          };
        });

        await Promise.all([
          firstCommit ? selectCommitForRepo(nextActive, firstCommit) : Promise.resolve(),
          firstChange ? openWorkingTreeDiffForRepo(nextActive, firstChange) : Promise.resolve(),
        ]);
        return;
      }

      const cachedNext = get().tabSessions[nextActive];
      if (cachedNext?.snapshot) {
        set((prev) => {
          const nextSessions = { ...prev.tabSessions };
          if (!stillOpen) {
            delete nextSessions[targetRepoPath];
          }
          return {
            ...cachedNext,
            ...getTransientModalReset(),
            activeRepoPath: nextActive,
            openTabs,
            tabSessions: nextSessions,
          };
        });
        return;
      }

      set((prev) => {
        const nextSessions = { ...prev.tabSessions };
        if (!stillOpen) {
          delete nextSessions[targetRepoPath];
        }
        const loadingSession: TabSessionState = {
          ...(nextSessions[nextActive] ?? createEmptyTabSession('Loading repository...')),
          loading: true,
        };
        nextSessions[nextActive] = loadingSession;
        return {
          ...loadingSession,
          ...getTransientModalReset(),
          activeRepoPath: nextActive,
          openTabs,
          tabSessions: nextSessions,
        };
      });

      const activateRes = await gitAnvilClient.activateTab({
        repoPath: nextActive,
        includeSnapshot: true,
      });
      if (activationSeq !== tabActivationSeq) return;
      if (isErr(activateRes) || !activateRes.value.snapshot) {
        patchTab(nextActive, {
          loading: false,
          error: isErr(activateRes) ? activateRes.error.message : 'Failed to load tab snapshot',
        });
        return;
      }

      const loadedSnap = activateRes.value.snapshot;
      const firstCommit = loadedSnap.commitGraph[0]?.commit.hash ?? null;
      const firstChange = loadedSnap.changelists.flatMap((c) => c.files)[0]?.path ?? null;
      nextTabSeq(nextActive, 'logPage');
      patchTab(nextActive, {
        loading: false,
        snapshot: loadedSnap,
        ...snapshotPaginationPatch(loadedSnap),
        selectedCommitHash: firstCommit,
        commitDiffFile: firstChange,
        statusMessage: `Loaded ${loadedSnap.repository.name}`,
      });

      await Promise.all([
        firstCommit ? selectCommitForRepo(nextActive, firstCommit) : Promise.resolve(),
        firstChange ? openWorkingTreeDiffForRepo(nextActive, firstChange) : Promise.resolve(),
      ]);
    },

    async selectAndOpenRepository() {
      const targetRepoPath = get().activeRepoPath;
      const dirRes = await gitAnvilClient.selectDirectory();
      if (isErr(dirRes)) {
        patchTab(targetRepoPath, { error: dirRes.error.message, errorCode: dirRes.error.code });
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

    async setUiFontSize(fontSize: number) {
      const clamped = clampUiFontSize(fontSize);
      const seq = ++fontSizeSeq;
      set({ uiFontSize: clamped });
      const res = await gitAnvilClient.setUiFontSize({ uiFontSize: clamped });
      if (seq !== fontSizeSeq) return;
      if (isErr(res)) {
        patchTab(get().activeRepoPath, { error: res.error.message, errorCode: res.error.code });
      } else if (res.value !== clamped) {
        set({ uiFontSize: res.value });
      }
    },

    async stepUiFontSize(delta: number) {
      const current = get().uiFontSize;
      const target = clampUiFontSize(current + delta);
      if (target === current) return;
      await get().setUiFontSize(target);
    },

    applyExternalSettings(settings: WorkspaceSettingsDto) {
      ++fontSizeSeq;
      set({
        theme: settings.theme,
        uiFontSize: clampUiFontSize(settings.uiFontSize),
      });
    },

    async openSettingsWindow() {
      const res = await gitAnvilClient.openSettingsWindow();
      if (isErr(res)) {
        patchTab(get().activeRepoPath, { error: res.error.message, errorCode: res.error.code });
      }
    },

    setActiveTool(tool: ActiveToolTab) {
      const targetRepoPath = get().activeRepoPath;
      patchTab(targetRepoPath, { activeTool: tool });
      if (tool === 'workspace') {
        void loadWorkspaceTopologyForRepo(targetRepoPath);
      }
    },

    toggleBranchesPane() {
      const targetRepoPath = get().activeRepoPath;
      patchTab(targetRepoPath, (prev) => ({ showBranchesPane: !prev.showBranchesPane }));
    },

    async setCommitFilter(patch: Partial<CommitFilterDto>) {
      const targetRepoPath = get().activeRepoPath;
      const seq = nextTabSeq(targetRepoPath, 'snapshot');
      nextTabSeq(targetRepoPath, 'logPage');
      const nextFilter: CommitFilterDto = { ...getSession(targetRepoPath).commitFilter, ...patch };
      patchTab(targetRepoPath, { commitFilter: nextFilter, loadingMoreCommits: false });

      const res = await gitAnvilClient.getSnapshot({
        repoPath: targetRepoPath,
        filter: nextFilter,
      });
      if (!isCurrentTabSeq(targetRepoPath, 'snapshot', seq)) return;

      if (isErr(res)) {
        patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
        return;
      }

      const snapshot = res.value;
      const currentSelected = getSession(targetRepoPath).selectedCommitHash;
      const stillVisible =
        currentSelected !== null &&
        snapshot.commitGraph.some((r) => r.commit.hash === currentSelected);

      if (stillVisible) {
        patchTab(targetRepoPath, {
          snapshot,
          ...snapshotPaginationPatch(snapshot),
        });
        return;
      }

      const nextCommit = snapshot.commitGraph[0]?.commit.hash ?? null;
      patchTab(targetRepoPath, (prev) => ({
        snapshot,
        ...snapshotPaginationPatch(snapshot),
        selectedCommitHash: nextCommit,
        commitDetails: nextCommit ? prev.commitDetails : null,
        logDiffFile: nextCommit ? prev.logDiffFile : null,
        logDiff: nextCommit ? prev.logDiff : null,
      }));

      if (nextCommit) {
        await selectCommitForRepo(targetRepoPath, nextCommit);
      }
    },

    async loadMoreCommits() {
      const targetRepoPath = get().activeRepoPath;
      const session = getSession(targetRepoPath);
      if (!session.snapshot || !session.hasMoreCommits || session.loadingMoreCommits) {
        return;
      }

      const logPageSeq = nextTabSeq(targetRepoPath, 'logPage');
      const snapSeq = currentTabSeq(targetRepoPath, 'snapshot');
      patchTab(targetRepoPath, { loadingMoreCommits: true });

      const res = await gitAnvilClient.getCommitLogPage({
        repoPath: targetRepoPath,
        filter: {
          ...session.commitFilter,
          skip: session.nextCommitSkip,
          limit: 500,
        },
        cursor: session.dagCursor,
      });

      if (
        !isCurrentTabSeq(targetRepoPath, 'logPage', logPageSeq) ||
        currentTabSeq(targetRepoPath, 'snapshot') !== snapSeq
      ) {
        return;
      }

      if (isErr(res)) {
        patchTab(targetRepoPath, {
          loadingMoreCommits: false,
          error: res.error.message,
          errorCode: res.error.code,
        });
        return;
      }

      const page = res.value;
      patchTab(targetRepoPath, (prev) => {
        if (!prev.snapshot) {
          return { loadingMoreCommits: false };
        }
        const seenHashes = new Set(prev.snapshot.commitGraph.map((r) => r.commit.hash));
        const appended = page.rows.filter((r) => !seenHashes.has(r.commit.hash));
        return {
          loadingMoreCommits: false,
          hasMoreCommits: page.hasMore,
          nextCommitSkip: page.nextSkip,
          dagCursor: page.cursor,
          snapshot: {
            ...prev.snapshot,
            commitGraph: [...prev.snapshot.commitGraph, ...appended],
            maxGraphLanes: Math.max(prev.snapshot.maxGraphLanes, page.maxLanes),
            hasMoreCommits: page.hasMore,
            nextCommitSkip: page.nextSkip,
            dagCursor: page.cursor,
          },
        };
      });
    },

    async selectCommit(commitHash: string) {
      await selectCommitForRepo(get().activeRepoPath, commitHash);
    },

    async jumpToCommit(hashOrPrefix: string) {
      const targetRepoPath = get().activeRepoPath;
      const snapshot = getSession(targetRepoPath).snapshot;
      if (!snapshot) return;
      patchTab(targetRepoPath, { activeTool: 'log' });

      const matched = snapshot.commitGraph.find(
        (r) => r.commit.hash === hashOrPrefix || r.commit.hash.startsWith(hashOrPrefix),
      );
      if (matched) {
        await selectCommitForRepo(targetRepoPath, matched.commit.hash);
        return;
      }

      const seq = nextTabSeq(targetRepoPath, 'snapshot');
      nextTabSeq(targetRepoPath, 'logPage');
      const clearedFilter: CommitFilterDto = {
        ...getSession(targetRepoPath).commitFilter,
        query: undefined,
        branch: undefined,
        author: undefined,
      };
      patchTab(targetRepoPath, { commitFilter: clearedFilter });

      const res = await gitAnvilClient.getSnapshot({
        repoPath: targetRepoPath,
        filter: clearedFilter,
      });
      if (!isCurrentTabSeq(targetRepoPath, 'snapshot', seq) || isErr(res)) return;

      patchTab(targetRepoPath, {
        snapshot: res.value,
        ...snapshotPaginationPatch(res.value),
      });
      const refreshed = res.value.commitGraph.find(
        (r) => r.commit.hash === hashOrPrefix || r.commit.hash.startsWith(hashOrPrefix),
      );
      if (refreshed) {
        await selectCommitForRepo(targetRepoPath, refreshed.commit.hash);
      }
    },

    async openCommitFileDiff(filePath: string, commitHash: string) {
      await openCommitFileDiffForRepo(get().activeRepoPath, filePath, commitHash);
    },

    async openWorkingTreeDiff(filePath: string, scope?: 'unstaged' | 'staged') {
      await openWorkingTreeDiffForRepo(get().activeRepoPath, filePath, scope);
    },

    async openShelfFileDiff(stashRef: string, filePath: string) {
      await openShelfFileDiffForRepo(get().activeRepoPath, stashRef, filePath);
    },

    setLogDiffMode(mode: DiffViewMode) {
      patchTab(get().activeRepoPath, { logDiffMode: mode });
    },

    setCommitDiffMode(mode: DiffViewMode) {
      patchTab(get().activeRepoPath, { commitDiffMode: mode });
    },

    async setCommitDiffScope(scope: 'unstaged' | 'staged') {
      const targetRepoPath = get().activeRepoPath;
      patchTab(targetRepoPath, { commitDiffScope: scope });
      const file = getSession(targetRepoPath).commitDiffFile;
      if (file) {
        await openWorkingTreeDiffForRepo(targetRepoPath, file, scope);
      }
    },

    setShelfDiffMode(mode: DiffViewMode) {
      patchTab(get().activeRepoPath, { shelfDiffMode: mode });
    },

    async createChangelist(name: string) {
      const targetRepoPath = get().activeRepoPath;
      const res = await gitAnvilClient.createChangelist({
        repoPath: targetRepoPath,
        name,
      });
      if (isErr(res)) {
        patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
        return false;
      }
      patchTab(targetRepoPath, (prev) => ({
        snapshot: prev.snapshot ? { ...prev.snapshot, changelists: res.value } : null,
        statusMessage: `Created changelist "${name.trim()}"`,
      }));
      return true;
    },

    async moveFileToChangelist(filePath: string, targetChangelistId: string) {
      const targetRepoPath = get().activeRepoPath;
      const res = await gitAnvilClient.moveFileToChangelist({
        repoPath: targetRepoPath,
        filePath,
        targetChangelistId,
      });
      if (isErr(res)) {
        patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
        return;
      }
      patchTab(targetRepoPath, (prev) => ({
        snapshot: prev.snapshot ? { ...prev.snapshot, changelists: res.value } : null,
        statusMessage: `Moved ${filePath}`,
      }));
    },

    async setActiveChangelist(changelistId: string) {
      const targetRepoPath = get().activeRepoPath;
      const res = await gitAnvilClient.setActiveChangelist({
        repoPath: targetRepoPath,
        changelistId,
      });
      if (isErr(res)) {
        patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
        return;
      }
      patchTab(targetRepoPath, (prev) => ({
        snapshot: prev.snapshot ? { ...prev.snapshot, changelists: res.value } : null,
      }));
    },

    async deleteChangelist(changelistId: string) {
      const targetRepoPath = get().activeRepoPath;
      const res = await gitAnvilClient.deleteChangelist({
        repoPath: targetRepoPath,
        changelistId,
      });
      if (isErr(res)) {
        patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
        return;
      }
      patchTab(targetRepoPath, (prev) => ({
        snapshot: prev.snapshot ? { ...prev.snapshot, changelists: res.value } : null,
        statusMessage: 'Deleted changelist',
      }));
    },

    async commitChanges(message: string, paths: string[], amend = false) {
      const targetRepoPath = get().activeRepoPath;
      patchTab(targetRepoPath, { loading: true, error: null, errorCode: null });
      const res = await gitAnvilClient.commit({
        repoPath: targetRepoPath,
        message,
        paths,
        amend,
      });
      if (isErr(res)) {
        patchTab(targetRepoPath, {
          loading: false,
          error: res.error.message,
          errorCode: res.error.code,
        });
        return false;
      }
      const { commitHash, snapshot } = res.value;
      const nextWorkingFile = snapshot.changelists.flatMap((c) => c.files)[0]?.path ?? null;

      nextTabSeq(targetRepoPath, 'logPage');
      patchTab(targetRepoPath, {
        loading: false,
        snapshot,
        ...snapshotPaginationPatch(snapshot),
        selectedCommitHash: commitHash,
        commitDiffFile: nextWorkingFile,
        commitDiff: null,
        statusMessage: `${amend ? 'Amended' : 'Committed'} ${commitHash.slice(0, 7)}`,
      });

      await Promise.all([
        selectCommitForRepo(targetRepoPath, commitHash),
        nextWorkingFile
          ? openWorkingTreeDiffForRepo(targetRepoPath, nextWorkingFile)
          : Promise.resolve(),
      ]);
      return true;
    },

    async checkout(target: string, kind?: CheckoutKindDto) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.checkout({
          repoPath,
          target,
          ...(kind !== undefined ? { kind } : {}),
        }),
      );
      return result.ok;
    },

    async createBranch(name: string, options?: { startPoint?: string; checkout?: boolean }) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.createBranch({
          repoPath,
          name,
          ...(options?.startPoint !== undefined ? { startPoint: options.startPoint } : {}),
          checkout: options?.checkout ?? true,
        }),
      );
      return result.ok;
    },

    async deleteBranch(name: string, force = false) {
      return runBranchMutation(
        (repoPath) =>
          gitAnvilClient.deleteBranch({
            repoPath,
            name,
            force,
          }),
        { clearedBranchFilter: name },
      );
    },

    async mergeBranch(sourceBranch: string, noFastForward?: boolean) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.mergeBranch({
          repoPath,
          sourceBranch,
          ...(noFastForward !== undefined ? { noFastForward } : {}),
        }),
      );
      return result.ok;
    },

    async rebaseBranch(ontoBranch: string) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.rebaseBranch({
          repoPath,
          ontoBranch,
        }),
      );
      return result.ok;
    },

    async cherryPickCommit(commitHash: string) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.cherryPickCommit({
          repoPath,
          commitHash,
        }),
      );
      return result.ok;
    },

    async abortOperation(operation: ActiveGitOperationDto) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.abortOperation({
          repoPath,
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
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.continueOperation({
          repoPath,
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
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.skipOperation({
          repoPath,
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
      const targetRepoPath = get().activeRepoPath;
      const seq = ++rebaseSeq;
      set({
        rebaseModalOpen: true,
        rebasePlan: null,
        rebaseLoading: true,
        error: null,
        errorCode: null,
      });

      const res = await gitAnvilClient.getInteractiveRebasePlan({
        repoPath: targetRepoPath,
        baseCommit,
      });
      if (seq !== rebaseSeq || get().activeRepoPath !== targetRepoPath) return;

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
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.executeInteractiveRebase({
          repoPath,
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
      const targetRepoPath = get().activeRepoPath;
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
        repoPath: targetRepoPath,
        filePath,
        limit: 100,
      });
      if (seq !== fileHistorySeq || get().activeRepoPath !== targetRepoPath) return;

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
      const targetRepoPath = get().activeRepoPath;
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
        repoPath: targetRepoPath,
        filePath,
        ...(commitHash !== undefined ? { commitHash } : {}),
      });
      if (seq !== fileBlameSeq || get().activeRepoPath !== targetRepoPath) return;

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
      const targetRepoPath = get().activeRepoPath;
      const seq = ++fileHistoryDiffSeq;
      set({ fileHistorySelectedHash: entry.commit.hash });

      const res = await gitAnvilClient.getFileDiff({
        repoPath: targetRepoPath,
        filePath: entry.pathAtCommit,
        commitHash: entry.commit.hash,
      });
      if (seq !== fileHistoryDiffSeq || get().activeRepoPath !== targetRepoPath) return;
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
      const targetRepoPath = get().activeRepoPath;
      const snapshot = getSession(targetRepoPath).snapshot;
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
        repoPath: targetRepoPath,
        filePath: targetPath,
      });
      if (seq !== conflictSeq || get().activeRepoPath !== targetRepoPath) return;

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
      const targetRepoPath = get().activeRepoPath;
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.resolveConflict({
          repoPath,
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
      if (!result.ok || get().activeRepoPath !== targetRepoPath) return result.ok;

      const updatedSnapshot = getSession(targetRepoPath).snapshot;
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
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.fetch({
          repoPath,
          prune,
        }),
      );
      return result.ok;
    },

    async pullRemote(strategy: PullStrategyDto = 'merge') {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.pull({
          repoPath,
          strategy,
        }),
      );
      return result.ok;
    },

    async pushRemote(options?: { setUpstream?: boolean; forceWithLease?: boolean }) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.push({
          repoPath,
          ...(options?.setUpstream !== undefined ? { setUpstream: options.setUpstream } : {}),
          ...(options?.forceWithLease !== undefined
            ? { forceWithLease: options.forceWithLease }
            : {}),
        }),
      );
      return result.ok;
    },

    async createShelf(name: string, options?: { paths?: string[]; includeUntracked?: boolean }) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.createShelf({
          repoPath,
          name,
          ...(options?.paths !== undefined ? { paths: options.paths } : {}),
          includeUntracked: options?.includeUntracked ?? true,
        }),
      );
      return result.ok;
    },

    async applyShelf(shelfId: string, pop = false) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.applyShelf({
          repoPath,
          shelfId,
          pop,
        }),
      );
      return result.ok;
    },

    async dropShelf(shelfId: string) {
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.dropShelf({
          repoPath,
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
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.applyHunk({
          repoPath,
          filePath,
          hunkIndex,
          action,
          ...(selectedLineIndices !== undefined ? { selectedLineIndices } : {}),
        }),
      );
      return result.ok;
    },

    setRemoteProgress(event: RemoteProgressEventDto | null) {
      if (!event) {
        patchTab(get().activeRepoPath, { remoteProgress: null });
        return;
      }
      patchTab(event.repoPath, { remoteProgress: event.finished ? null : event });
    },

    async loadSubmodules() {
      await loadSubmodulesForRepo(get().activeRepoPath);
    },

    async loadWorktrees() {
      await loadWorktreesForRepo(get().activeRepoPath);
    },

    async loadWorkspaceTopology() {
      await loadWorkspaceTopologyForRepo(get().activeRepoPath);
    },

    async initSubmodule(path?: string) {
      const targetRepoPath = get().activeRepoPath;
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.initSubmodule({
          repoPath,
          ...(path !== undefined ? { path } : {}),
        }),
      );
      if (result.ok) {
        await loadWorkspaceTopologyForRepo(targetRepoPath);
      }
      return result.ok;
    },

    async updateSubmodule(options?: { path?: string; init?: boolean; recursive?: boolean }) {
      const targetRepoPath = get().activeRepoPath;
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.updateSubmodule({
          repoPath,
          ...(options?.path !== undefined ? { path: options.path } : {}),
          init: options?.init ?? false,
          recursive: options?.recursive ?? false,
        }),
      );
      if (result.ok) {
        await loadWorkspaceTopologyForRepo(targetRepoPath);
      }
      return result.ok;
    },

    async addWorktree(input: {
      path: string;
      branch?: string;
      newBranch?: string;
      detach?: boolean;
    }) {
      const targetRepoPath = get().activeRepoPath;
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.addWorktree({
          repoPath,
          path: input.path,
          ...(input.branch !== undefined ? { branch: input.branch } : {}),
          ...(input.newBranch !== undefined ? { newBranch: input.newBranch } : {}),
          ...(input.detach !== undefined ? { detach: input.detach } : {}),
        }),
      );
      if (result.ok) {
        await loadWorkspaceTopologyForRepo(targetRepoPath);
      }
      return result.ok;
    },

    async removeWorktree(worktreePath: string, force = false) {
      const targetRepoPath = get().activeRepoPath;
      const result = await runBranchMutation((repoPath) =>
        gitAnvilClient.removeWorktree({
          repoPath,
          worktreePath,
          force,
        }),
      );
      if (result.ok) {
        await loadWorkspaceTopologyForRepo(targetRepoPath);
      }
      return result;
    },

    async switchWorktree(worktreePath: string) {
      await get().openRepository(worktreePath);
    },

    async browseDirectory() {
      const targetRepoPath = get().activeRepoPath;
      const res = await gitAnvilClient.selectDirectory();
      if (isErr(res)) {
        patchTab(targetRepoPath, { error: res.error.message, errorCode: res.error.code });
        return null;
      }
      return res.value;
    },

    setCommandPaletteOpen(open: boolean) {
      set({ commandPaletteOpen: open });
    },

    clearError() {
      patchTab(get().activeRepoPath, { error: null, errorCode: null });
    },
  };
});
