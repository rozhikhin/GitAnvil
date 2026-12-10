import { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import { DEFAULT_UI_FONT_SIZE } from '@shared/ipc/schemas';
import { CreateBranchDialog, DeleteBranchDialog } from './components/BranchDialog';
import { CommandPalette } from './components/CommandPalette';
import { SplitHandle } from './components/SplitHandle';
import {
  MIN_PANE_SIZE_PX,
  SPLIT_HANDLE_SIZE_PX,
  clampPaneSize,
} from './components/paneSizing';
import { BranchesPane } from './features/branches/BranchesPane';
import { CommitPanel } from './features/commit/CommitPanel';
import { FileHistoryBlameModal } from './features/history/FileHistoryBlameModal';
import { GitLogView } from './features/log/GitLogView';
import { MergeConflictResolverModal } from './features/merge/MergeConflictResolverModal';
import { InteractiveRebaseModal } from './features/rebase/InteractiveRebaseModal';
import { ShelfPanel } from './features/shelf/ShelfPanel';
import { StatusBar } from './features/workbench/StatusBar';
import { RepoTabBar, type TabStatusIndicator } from './features/workbench/RepoTabBar';
import { ToolStripe } from './features/workbench/ToolStripe';
import { TopToolbar } from './features/workbench/TopToolbar';
import { SubmodulesWorktreesPanel } from './features/workspace/SubmodulesWorktreesPanel';
import { useFontZoomShortcuts } from './hooks/useFontZoomShortcuts';
import { gitAnvilClient } from './services/gitAnvilClient';
import { useWorkspaceStore } from './state/useWorkspaceStore';
import { applyUiFontSize } from './utils/fontSize';

export function App() {
  const {
    loading,
    error,
    errorCode,
    statusMessage,
    remoteProgress,
    appVersion,
    theme,
    uiFontSize,
    activeRepoPath,
    openTabs,
    tabSessions,
    recentRepositories,
    snapshot,
    activeTool,
    showBranchesPane,
    commitFilter,
    selectedCommitHash,
    commitDetails,
    logDiffFile,
    logDiff,
    logDiffMode,
    commitDiffFile,
    commitDiff,
    commitDiffMode,
    commitDiffScope,
    shelfDiffFile,
    shelfDiff,
    shelfDiffMode,
    conflictModalOpen,
    conflictFilePath,
    conflictDetails,
    conflictLoading,
    rebaseModalOpen,
    rebasePlan,
    rebaseLoading,
    fileInspectorModalOpen,
    fileInspectorTab,
    fileInspectorPath,
    fileInspectorCommitHash,
    fileHistory,
    fileHistorySelectedHash,
    fileHistoryDiff,
    fileHistoryDiffMode,
    fileBlame,
    fileInspectorLoading,
    submodules,
    worktrees,
    submodulesLoading,
    worktreesLoading,
    hasMoreCommits,
    loadingMoreCommits,
    commandPaletteOpen,
    initialize,
    refresh,
    openRepository,
    switchTab,
    switchTabByIndex,
    cycleTab,
    closeTab,
    selectAndOpenRepository,
    switchToDemo,
    setTheme,
    setUiFontSize,
    stepUiFontSize,
    applyExternalSettings,
    openSettingsWindow,
    setActiveTool,
    toggleBranchesPane,
    setCommitFilter,
    loadMoreCommits,
    selectCommit,
    jumpToCommit,
    openCommitFileDiff,
    openWorkingTreeDiff,
    openShelfFileDiff,
    setLogDiffMode,
    setCommitDiffMode,
    setCommitDiffScope,
    setShelfDiffMode,
    createChangelist,
    moveFileToChangelist,
    setActiveChangelist,
    deleteChangelist,
    commitChanges,
    checkout,
    createBranch,
    deleteBranch,
    mergeBranch,
    rebaseBranch,
    cherryPickCommit,
    abortOperation,
    continueOperation,
    skipOperation,
    openInteractiveRebase,
    closeInteractiveRebase,
    executeInteractiveRebase,
    openFileHistory,
    openFileBlame,
    setFileInspectorTab,
    selectFileHistoryRevision,
    setFileHistoryDiffMode,
    closeFileInspector,
    jumpToCommitFromBlame,
    openConflictResolver,
    closeConflictResolver,
    resolveConflictFile,
    fetchRemote,
    pullRemote,
    pushRemote,
    createShelf,
    applyShelf,
    dropShelf,
    applyHunkAction,
    setRemoteProgress,
    loadWorkspaceTopology,
    initSubmodule,
    updateSubmodule,
    addWorktree,
    removeWorktree,
    switchWorktree,
    browseDirectory,
    setCommandPaletteOpen,
    clearError,
  } = useWorkspaceStore();

  const [branchesWidth, setBranchesWidth] = useState(240);
  const workspaceBodyRef = useRef<HTMLDivElement | null>(null);
  const [newBranchDialog, setNewBranchDialog] = useState<{
    open: boolean;
    startPoint?: string;
  }>({ open: false });
  const [deleteBranchTarget, setDeleteBranchTarget] = useState<string | null>(null);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    return gitAnvilClient.onRemoteProgress((event) => {
      setRemoteProgress(event);
    });
  }, [setRemoteProgress]);

  useEffect(() => {
    return gitAnvilClient.onSettingsChanged((settings) => {
      applyExternalSettings(settings);
    });
  }, [applyExternalSettings]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    applyUiFontSize(uiFontSize);
  }, [uiFontSize]);

  useFontZoomShortcuts({
    onStep: (delta) => void stepUiFontSize(delta),
    onReset: () => void setUiFontSize(DEFAULT_UI_FONT_SIZE),
  });

  const repository = snapshot?.repository ?? null;
  const conflictedFiles = snapshot
    ? snapshot.changelists.flatMap((c) => c.files).filter((f) => f.status === 'conflicted')
    : [];

  useEffect(() => {
    if (!repository) {
      document.title = 'GitAnvil';
      return;
    }
    const branchLabel = repository.isDetachedHead
      ? `HEAD@${repository.headCommitHash?.slice(0, 7) ?? 'detached'}`
      : (repository.currentBranch ?? 'HEAD');
    document.title = `${repository.name} [${branchLabel}] — GitAnvil`;
  }, [repository]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyK' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'Comma') {
        e.preventDefault();
        void openSettingsWindow();
      } else if (e.ctrlKey && e.code === 'Tab') {
        e.preventDefault();
        void cycleTab(e.shiftKey ? 'prev' : 'next');
      } else if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        /^Digit[1-9]$/.test(e.code)
      ) {
        e.preventDefault();
        void switchTabByIndex(Number(e.code.slice(5)));
      } else if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyW') {
        if (openTabs.length > 1 || activeRepoPath !== 'demo://gitanvil') {
          e.preventDefault();
          void closeTab(activeRepoPath);
        }
      } else if (e.altKey && (e.code === 'Digit9' || e.key === '9')) {
        e.preventDefault();
        setActiveTool('log');
      } else if (e.altKey && (e.code === 'Digit0' || e.key === '0')) {
        e.preventDefault();
        setActiveTool('commit');
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeRepoPath,
    closeTab,
    commandPaletteOpen,
    cycleTab,
    openTabs.length,
    openSettingsWindow,
    setActiveTool,
    setCommandPaletteOpen,
    switchTabByIndex,
  ]);

  const headGraphRow = snapshot?.commitGraph.find(
    (r) => r.commit.hash === snapshot.repository.headCommitHash,
  );
  const tabStatuses: Record<string, TabStatusIndicator> = {};
  for (const tab of openTabs) {
    const sessionSnap =
      tab.path === activeRepoPath ? snapshot : (tabSessions[tab.path]?.snapshot ?? null);
    if (sessionSnap) {
      tabStatuses[tab.path] = {
        changesCount: sessionSnap.totalChangesCount,
        hasActiveOperation: Boolean(sessionSnap.repository.activeOperation),
      };
    }
  }
  const headCommitSubject =
    (commitDetails && snapshot && commitDetails.commit.hash === snapshot.repository.headCommitHash
      ? commitDetails.commit.subject
      : undefined) ?? headGraphRow?.commit.subject;
  const headCommitBody =
    commitDetails && snapshot && commitDetails.commit.hash === snapshot.repository.headCommitHash
      ? commitDetails.commit.body
      : undefined;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden">
      <TopToolbar
        repository={repository}
        recentRepositories={recentRepositories}
        theme={theme}
        loading={loading}
        onSelectRepository={(path) => void openRepository(path)}
        onBrowseLocalRepository={() => void selectAndOpenRepository()}
        onSwitchToDemo={() => void switchToDemo()}
        onRefresh={() => void refresh()}
        onFetch={() => void fetchRemote(true)}
        onPull={() => void pullRemote('merge')}
        onPush={() => void pushRemote({ setUpstream: true })}
        onToggleTheme={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
        onOpenSettings={() => void openSettingsWindow()}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      />

      <RepoTabBar
        tabs={openTabs}
        activeRepoPath={activeRepoPath}
        recentRepositories={recentRepositories}
        tabStatuses={tabStatuses}
        onSelectTab={(path) => void switchTab(path)}
        onCloseTab={(path) => void closeTab(path)}
        onOpenLocalRepo={() => void selectAndOpenRepository()}
        onOpenDemo={() => void switchToDemo()}
        onOpenRecent={(path) => void openRepository(path)}
      />

      {repository?.activeOperation && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--diff-hunk-bg)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-strong)',
          }}
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle size={14} style={{ color: 'var(--status-modified)' }} />
            <span>
              {repository.activeOperation === 'merge'
                ? 'Merge in progress'
                : repository.activeOperation === 'rebase'
                  ? 'Rebase in progress'
                  : 'Cherry-pick in progress'}
              {conflictedFiles.length > 0
                ? ` — ${conflictedFiles.length} conflicted file(s) remaining.`
                : ' — all conflicts resolved; ready to continue.'}
            </span>
          </span>
          <div className="flex items-center gap-2">
            {conflictedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => void openConflictResolver()}
                className="rounded px-2 py-0.5 text-[11px] font-medium"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
              >
                Resolve Conflicts
              </button>
            )}
            <button
              type="button"
              disabled={loading || conflictedFiles.length > 0}
              onClick={() => void continueOperation(repository.activeOperation!)}
              className="rounded border px-2 py-0.5 text-[11px] font-medium hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Continue {repository.activeOperation}
            </button>
            {(repository.activeOperation === 'rebase' ||
              repository.activeOperation === 'cherry-pick') && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void skipOperation(repository.activeOperation!)}
                className="rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)] disabled:opacity-45"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Skip {repository.activeOperation}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTool('commit')}
              className="rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Open Commit Panel
            </button>
            <button
              type="button"
              onClick={() => void abortOperation(repository.activeOperation!)}
              className="rounded px-2 py-0.5 text-[11px] font-medium"
              style={{ backgroundColor: 'var(--status-deleted)', color: '#ffffff' }}
            >
              Abort {repository.activeOperation}
            </button>
          </div>
        </div>
      )}

      {!repository?.activeOperation && conflictedFiles.length > 0 && (
        <div
          role="status"
          className="flex items-center justify-between border-b px-3 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--diff-hunk-bg)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-strong)',
          }}
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle size={14} style={{ color: 'var(--status-conflicted)' }} />
            <span>{conflictedFiles.length} conflicted file(s) in working tree.</span>
          </span>
          <button
            type="button"
            onClick={() => void openConflictResolver()}
            className="rounded px-2 py-0.5 text-[11px] font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            Resolve Conflicts
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--diff-del-bg)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--diff-del-text)',
          }}
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0" />
            <span>
              {error}
              {errorCode === 'AUTH_ERROR' ? ' (Check SSH keys or Git credential helper.)' : ''}
            </span>
          </span>
          <div className="flex items-center gap-2">
            {errorCode === 'NON_FAST_FORWARD' && (
              <>
                <button
                  type="button"
                  onClick={() => void pullRemote('rebase')}
                  className="rounded border px-2 py-0.5 text-[11px] hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Pull (Rebase)
                </button>
                <button
                  type="button"
                  onClick={() => void pushRemote({ forceWithLease: true })}
                  className="rounded px-2 py-0.5 text-[11px] font-medium"
                  style={{ backgroundColor: 'var(--status-deleted)', color: '#ffffff' }}
                >
                  Force Push (--force-with-lease)
                </button>
              </>
            )}
            <button type="button" onClick={clearError} aria-label="Dismiss error">
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <div ref={workspaceBodyRef} className="flex min-h-0 flex-1 overflow-hidden">
        <ToolStripe
          activeTool={activeTool}
          showBranchesPane={showBranchesPane}
          changesCount={snapshot?.totalChangesCount ?? 0}
          shelfCount={snapshot?.shelfEntries.length ?? 0}
          onSelectTool={setActiveTool}
          onToggleBranches={toggleBranchesPane}
        />

        {showBranchesPane && snapshot && (
          <>
            <BranchesPane
              key={snapshot.repository.path}
              repository={snapshot.repository}
              branches={snapshot.branches}
              tags={snapshot.tags}
              activeFilterBranch={commitFilter.branch}
              width={branchesWidth}
              onSelectBranch={(branch) => {
                setActiveTool('log');
                void setCommitFilter({ branch });
              }}
              onSelectTag={(tag) => {
                setActiveTool('log');
                void jumpToCommit(tag.targetHash);
              }}
              onOpenNewBranch={(startPoint) =>
                setNewBranchDialog({
                  open: true,
                  ...(startPoint !== undefined ? { startPoint } : {}),
                })
              }
              onCheckoutBranch={(branch) =>
                void checkout(branch.name, branch.kind === 'remote' ? 'remote-branch' : 'branch')
              }
              onMergeBranch={(branch) => void mergeBranch(branch.name)}
              onRebaseBranch={(branch) => void rebaseBranch(branch.name)}
              onInteractiveRebaseBranch={(branch) => void openInteractiveRebase(branch.name)}
              onRequestDeleteBranch={(branch) => setDeleteBranchTarget(branch.name)}
            />
            <SplitHandle
              orientation="vertical"
              label="Resize branches sidebar"
              onDragDelta={(delta) =>
                setBranchesWidth((w) =>
                  clampPaneSize(
                    w + delta,
                    workspaceBodyRef.current?.clientWidth ?? 0,
                    48 + SPLIT_HANDLE_SIZE_PX + MIN_PANE_SIZE_PX,
                  ),
                )
              }
            />
          </>
        )}

        <main className="flex min-w-[50px] flex-1 overflow-hidden">
          {!snapshot ? (
            <div
              className="flex flex-1 items-center justify-center text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              {loading ? 'Loading GitAnvil workspace...' : 'Select or open a repository to begin'}
            </div>
          ) : activeTool === 'log' ? (
            <GitLogView
              key={snapshot.repository.path}
              rows={snapshot.commitGraph}
              maxGraphLanes={snapshot.maxGraphLanes}
              filter={commitFilter}
              selectedCommitHash={selectedCommitHash}
              commitDetails={commitDetails}
              selectedDiffFile={logDiffFile}
              activeDiff={logDiff}
              diffViewMode={logDiffMode}
              uiFontSize={uiFontSize}
              hasMore={hasMoreCommits}
              loadingMore={loadingMoreCommits}
              onLoadMore={() => void loadMoreCommits()}
              onFilterChange={(patch) => void setCommitFilter(patch)}
              onSelectCommit={(hash) => void selectCommit(hash)}
              onSelectCommitFile={(filePath, commitHash) =>
                void openCommitFileDiff(filePath, commitHash)
              }
              onDiffModeChange={setLogDiffMode}
              onCheckoutCommit={(hash) => void checkout(hash, 'commit')}
              onCreateBranchFromCommit={(hash) =>
                setNewBranchDialog({ open: true, startPoint: hash })
              }
              onCherryPickCommit={(hash) => void cherryPickCommit(hash)}
              onInteractiveRebaseFromCommit={(hash) => {
                const row = snapshot.commitGraph.find((r) => r.commit.hash === hash);
                const base =
                  hash === snapshot.repository.headCommitHash
                    ? (row?.commit.parentHashes[0] ?? null)
                    : hash;
                void openInteractiveRebase(base);
              }}
              onOpenFileHistory={(filePath) => void openFileHistory(filePath)}
              onOpenFileBlame={(filePath, commitHash) => void openFileBlame(filePath, commitHash)}
            />
          ) : activeTool === 'commit' ? (
            <CommitPanel
              key={snapshot.repository.path}
              changelists={snapshot.changelists}
              selectedDiffFile={commitDiffFile}
              activeDiff={commitDiff}
              diffViewMode={commitDiffMode}
              diffScope={commitDiffScope}
              loading={loading}
              headCommitSubject={headCommitSubject}
              headCommitBody={headCommitBody}
              onSelectFile={(filePath) => void openWorkingTreeDiff(filePath)}
              onDiffModeChange={setCommitDiffMode}
              onDiffScopeChange={(scope) => void setCommitDiffScope(scope)}
              onStageHunk={(hunkIndex, lines) => {
                if (commitDiffFile) {
                  void applyHunkAction(commitDiffFile, hunkIndex, 'stage', lines);
                }
              }}
              onUnstageHunk={(hunkIndex, lines) => {
                if (commitDiffFile) {
                  void applyHunkAction(commitDiffFile, hunkIndex, 'unstage', lines);
                }
              }}
              onRevertHunk={(hunkIndex, lines) => {
                if (commitDiffFile) {
                  void applyHunkAction(commitDiffFile, hunkIndex, 'revert', lines);
                }
              }}
              onShelveFiles={(paths) =>
                createShelf(`WIP: ${paths.length} file(s)`, { paths, includeUntracked: true })
              }
              onResolveConflict={(filePath) => void openConflictResolver(filePath)}
              onOpenFileHistory={(filePath) => void openFileHistory(filePath)}
              onOpenFileBlame={(filePath) => void openFileBlame(filePath)}
              onCreateChangelist={createChangelist}
              onMoveFile={moveFileToChangelist}
              onSetActiveChangelist={setActiveChangelist}
              onDeleteChangelist={deleteChangelist}
              onCommit={commitChanges}
            />
          ) : activeTool === 'shelf' ? (
            <ShelfPanel
              key={snapshot.repository.path}
              entries={snapshot.shelfEntries}
              selectedFilePath={shelfDiffFile}
              activeDiff={shelfDiff}
              diffViewMode={shelfDiffMode}
              loading={loading}
              onSelectFile={(shelfId, filePath) => void openShelfFileDiff(shelfId, filePath)}
              onDiffModeChange={setShelfDiffMode}
              onCreateShelf={(name, includeUntracked) => createShelf(name, { includeUntracked })}
              onApplyShelf={(shelfId, pop) => applyShelf(shelfId, pop)}
              onDropShelf={(shelfId) => dropShelf(shelfId)}
            />
          ) : (
            <SubmodulesWorktreesPanel
              key={snapshot.repository.path}
              repoPath={snapshot.repository.path}
              branches={snapshot.branches}
              submodules={submodules}
              worktrees={worktrees}
              submodulesLoading={submodulesLoading}
              worktreesLoading={worktreesLoading}
              onRefresh={loadWorkspaceTopology}
              onInitSubmodule={initSubmodule}
              onUpdateSubmodule={updateSubmodule}
              onOpenSubmodule={switchWorktree}
              onAddWorktree={addWorktree}
              onRemoveWorktree={removeWorktree}
              onSwitchWorktree={switchWorktree}
              onBrowseDirectory={browseDirectory}
            />
          )}
        </main>
      </div>

      <StatusBar
        repository={repository}
        changesCount={snapshot?.totalChangesCount ?? 0}
        statusMessage={statusMessage}
        remoteProgress={remoteProgress}
        appVersion={appVersion}
      />

      <CommandPalette
        isOpen={commandPaletteOpen}
        theme={theme}
        branches={snapshot?.branches ?? []}
        currentBranch={repository?.currentBranch ?? null}
        selectedCommitHash={selectedCommitHash}
        inspectedFilePath={
          activeTool === 'commit'
            ? commitDiffFile
            : activeTool === 'log'
              ? logDiffFile
              : shelfDiffFile
        }
        activeOperation={repository?.activeOperation ?? null}
        conflictedCount={conflictedFiles.length}
        openTabs={openTabs}
        activeRepoPath={activeRepoPath}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectTab={(path) => void switchTab(path)}
        onNextTab={() => void cycleTab('next')}
        onPrevTab={() => void cycleTab('prev')}
        onCloseActiveTab={() => void closeTab(activeRepoPath)}
        onSwitchTool={setActiveTool}
        onToggleBranches={toggleBranchesPane}
        onToggleTheme={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
        onOpenSettings={() => void openSettingsWindow()}
        onOpenLocalRepo={() => void selectAndOpenRepository()}
        onSwitchToDemo={() => void switchToDemo()}
        onRefresh={() => void refresh()}
        onOpenNewBranch={() => setNewBranchDialog({ open: true })}
        onCheckoutBranch={(branch) =>
          void checkout(branch.name, branch.kind === 'remote' ? 'remote-branch' : 'branch')
        }
        onMergeBranch={(branch) => void mergeBranch(branch.name)}
        onRebaseBranch={(branch) => void rebaseBranch(branch.name)}
        onCherryPickCommit={(hash) => void cherryPickCommit(hash)}
        onOpenInteractiveRebase={() => {
          const base =
            selectedCommitHash && selectedCommitHash !== snapshot?.repository.headCommitHash
              ? selectedCommitHash
              : (headGraphRow?.commit.parentHashes[0] ?? null);
          void openInteractiveRebase(base);
        }}
        onOpenFileHistory={(filePath) => void openFileHistory(filePath)}
        onOpenFileBlame={(filePath) => void openFileBlame(filePath)}
        onOpenConflictResolver={() => void openConflictResolver()}
        onContinueOperation={(op) => void continueOperation(op)}
        onSkipOperation={(op) => void skipOperation(op)}
        onAbortOperation={(op) => void abortOperation(op)}
        onInitAllSubmodules={() => void initSubmodule()}
        onUpdateSubmodulesRecursive={() => void updateSubmodule({ init: true, recursive: true })}
        onFetch={() => void fetchRemote(true)}
        onPull={() => void pullRemote('merge')}
        onPullRebase={() => void pullRemote('rebase')}
        onPush={() => void pushRemote({ setUpstream: true })}
      />

      <CreateBranchDialog
        isOpen={newBranchDialog.open}
        {...(newBranchDialog.startPoint !== undefined
          ? { defaultStartPoint: newBranchDialog.startPoint }
          : {})}
        onClose={() => setNewBranchDialog({ open: false })}
        onCreate={(name, options) => createBranch(name, options)}
      />

      <DeleteBranchDialog
        branchName={deleteBranchTarget}
        onClose={() => setDeleteBranchTarget(null)}
        onDelete={(name, force) => deleteBranch(name, force)}
      />

      <MergeConflictResolverModal
        isOpen={conflictModalOpen}
        loading={conflictLoading}
        activeOperation={repository?.activeOperation ?? null}
        conflictedFiles={conflictedFiles}
        selectedFilePath={conflictFilePath}
        details={conflictDetails}
        onSelectFile={(filePath) => void openConflictResolver(filePath)}
        onResolve={(input) => resolveConflictFile(input)}
        onContinueOperation={(op) => continueOperation(op)}
        onClose={closeConflictResolver}
      />

      <InteractiveRebaseModal
        isOpen={rebaseModalOpen}
        loading={rebaseLoading}
        plan={rebasePlan}
        onExecute={(base, entries) => executeInteractiveRebase(base, entries)}
        onClose={closeInteractiveRebase}
      />

      <FileHistoryBlameModal
        isOpen={fileInspectorModalOpen}
        loading={fileInspectorLoading}
        activeTab={fileInspectorTab}
        filePath={fileInspectorPath}
        commitHash={fileInspectorCommitHash}
        history={fileHistory}
        selectedHistoryHash={fileHistorySelectedHash}
        historyDiff={fileHistoryDiff}
        historyDiffMode={fileHistoryDiffMode}
        blame={fileBlame}
        onSelectTab={(tab) => void setFileInspectorTab(tab)}
        onSelectHistoryRevision={(entry) => void selectFileHistoryRevision(entry)}
        onHistoryDiffModeChange={setFileHistoryDiffMode}
        onBlameRevision={(path, hash) => void openFileBlame(path, hash)}
        onJumpToCommit={(hash) => void jumpToCommitFromBlame(hash)}
        onClose={closeFileInspector}
      />
    </div>
  );
}
export default App;
