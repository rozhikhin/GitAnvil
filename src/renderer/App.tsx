import { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { CommandPalette } from './components/CommandPalette';
import { SplitHandle } from './components/SplitHandle';
import { BranchesPane } from './features/branches/BranchesPane';
import { CommitPanel } from './features/commit/CommitPanel';
import { GitLogView } from './features/log/GitLogView';
import { ShelfPanel } from './features/shelf/ShelfPanel';
import { StatusBar } from './features/workbench/StatusBar';
import { ToolStripe } from './features/workbench/ToolStripe';
import { TopToolbar } from './features/workbench/TopToolbar';
import { useWorkspaceStore } from './state/useWorkspaceStore';

export function App() {
  const {
    loading,
    error,
    statusMessage,
    appVersion,
    theme,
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
    shelfDiffFile,
    shelfDiff,
    shelfDiffMode,
    commandPaletteOpen,
    initialize,
    refresh,
    openRepository,
    selectAndOpenRepository,
    switchToDemo,
    setTheme,
    setActiveTool,
    toggleBranchesPane,
    setCommitFilter,
    selectCommit,
    jumpToCommit,
    openCommitFileDiff,
    openWorkingTreeDiff,
    openShelfFileDiff,
    setLogDiffMode,
    setCommitDiffMode,
    setShelfDiffMode,
    createChangelist,
    moveFileToChangelist,
    setActiveChangelist,
    deleteChangelist,
    commitChanges,
    setCommandPaletteOpen,
    clearError,
  } = useWorkspaceStore();

  const [branchesWidth, setBranchesWidth] = useState(240);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const repository = snapshot?.repository ?? null;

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
  }, [commandPaletteOpen, setActiveTool, setCommandPaletteOpen]);

  const headGraphRow = snapshot?.commitGraph.find(
    (r) => r.commit.hash === snapshot.repository.headCommitHash,
  );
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
        onToggleTheme={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between border-b px-3 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--diff-del-bg)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--diff-del-text)',
          }}
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={14} />
            <span>{error}</span>
          </span>
          <button type="button" onClick={clearError} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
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
            />
            <SplitHandle
              orientation="vertical"
              label="Resize branches sidebar"
              onDragDelta={(delta) =>
                setBranchesWidth((w) => Math.max(170, Math.min(420, w + delta)))
              }
            />
          </>
        )}

        <main className="flex min-w-0 flex-1 overflow-hidden">
          {!snapshot ? (
            <div
              className="flex flex-1 items-center justify-center text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              {loading ? 'Loading GitAnvil workspace...' : 'Select or open a repository to begin'}
            </div>
          ) : activeTool === 'log' ? (
            <GitLogView
              rows={snapshot.commitGraph}
              maxGraphLanes={snapshot.maxGraphLanes}
              filter={commitFilter}
              selectedCommitHash={selectedCommitHash}
              commitDetails={commitDetails}
              selectedDiffFile={logDiffFile}
              activeDiff={logDiff}
              diffViewMode={logDiffMode}
              onFilterChange={(patch) => void setCommitFilter(patch)}
              onSelectCommit={(hash) => void selectCommit(hash)}
              onSelectCommitFile={(filePath, commitHash) =>
                void openCommitFileDiff(filePath, commitHash)
              }
              onDiffModeChange={setLogDiffMode}
            />
          ) : activeTool === 'commit' ? (
            <CommitPanel
              changelists={snapshot.changelists}
              selectedDiffFile={commitDiffFile}
              activeDiff={commitDiff}
              diffViewMode={commitDiffMode}
              loading={loading}
              headCommitSubject={headCommitSubject}
              headCommitBody={headCommitBody}
              onSelectFile={(filePath) => void openWorkingTreeDiff(filePath)}
              onDiffModeChange={setCommitDiffMode}
              onCreateChangelist={createChangelist}
              onMoveFile={moveFileToChangelist}
              onSetActiveChangelist={setActiveChangelist}
              onDeleteChangelist={deleteChangelist}
              onCommit={commitChanges}
            />
          ) : (
            <ShelfPanel
              entries={snapshot.shelfEntries}
              selectedFilePath={shelfDiffFile}
              activeDiff={shelfDiff}
              diffViewMode={shelfDiffMode}
              onSelectFile={(shelfId, filePath) => void openShelfFileDiff(filePath, shelfId)}
              onDiffModeChange={setShelfDiffMode}
            />
          )}
        </main>
      </div>

      <StatusBar
        repository={repository}
        changesCount={snapshot?.totalChangesCount ?? 0}
        statusMessage={statusMessage}
        appVersion={appVersion}
      />

      <CommandPalette
        isOpen={commandPaletteOpen}
        theme={theme}
        onClose={() => setCommandPaletteOpen(false)}
        onSwitchTool={setActiveTool}
        onToggleBranches={toggleBranchesPane}
        onToggleTheme={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
        onOpenLocalRepo={() => void selectAndOpenRepository()}
        onSwitchToDemo={() => void switchToDemo()}
        onRefresh={() => void refresh()}
      />
    </div>
  );
}
export default App;
