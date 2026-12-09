import { create } from 'zustand';
import type {
  CommitDetailsDto,
  CommitFilterDto,
  FileDiffDto,
  RecentRepositoryDto,
  ThemeMode,
  WorkspaceSnapshotDto,
} from '@shared/ipc/schemas';
import { isErr } from '@shared/kernel/result';
import { gitAnvilClient } from '../services/gitAnvilClient';

export type ActiveToolTab = 'log' | 'commit' | 'shelf';
export type DiffViewMode = 'side-by-side' | 'unified';

let snapshotSeq = 0;
let detailsSeq = 0;
let logDiffSeq = 0;
let commitDiffSeq = 0;
let shelfDiffSeq = 0;

export interface WorkspaceState {
  loading: boolean;
  error: string | null;
  statusMessage: string;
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

  shelfDiffFile: string | null;
  shelfDiff: FileDiffDto | null;
  shelfDiffMode: DiffViewMode;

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
  openWorkingTreeDiff(filePath: string): Promise<void>;
  openShelfFileDiff(stashRef: string, filePath: string): Promise<void>;
  setLogDiffMode(mode: DiffViewMode): void;
  setCommitDiffMode(mode: DiffViewMode): void;
  setShelfDiffMode(mode: DiffViewMode): void;
  createChangelist(name: string): Promise<boolean>;
  moveFileToChangelist(filePath: string, targetChangelistId: string): Promise<void>;
  setActiveChangelist(changelistId: string): Promise<void>;
  deleteChangelist(changelistId: string): Promise<void>;
  commitChanges(message: string, paths: string[], amend?: boolean): Promise<boolean>;
  setCommandPaletteOpen(open: boolean): void;
  clearError(): void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  loading: true,
  error: null,
  statusMessage: 'Initializing GitAnvil workspace...',
  appVersion: '0.1.0',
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

  shelfDiffFile: null,
  shelfDiff: null,
  shelfDiffMode: 'unified',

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
    ]);
  },

  async openRepository(repoPath: string) {
    const seq = ++snapshotSeq;
    set({ loading: true, error: null, commitFilter: {} });
    const res = await gitAnvilClient.openRepository({ repoPath });
    if (seq !== snapshotSeq) return;

    if (isErr(res)) {
      set({ loading: false, error: res.error.message, statusMessage: 'Failed to open repository' });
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

  async openWorkingTreeDiff(filePath: string) {
    const seq = ++commitDiffSeq;
    set({ commitDiffFile: filePath });
    const res = await gitAnvilClient.getFileDiff({
      repoPath: get().activeRepoPath,
      filePath,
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

  setCommandPaletteOpen(open: boolean) {
    set({ commandPaletteOpen: open });
  },

  clearError() {
    set({ error: null });
  },
}));
