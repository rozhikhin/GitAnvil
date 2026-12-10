import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { GitAnvilApi } from '@shared/ipc/api';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { RemoteProgressEventDto, WorkspaceSettingsDto } from '@shared/ipc/schemas';

const api: GitAnvilApi = {
  getInitialState: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_GET_INITIAL_STATE),
  openRepository: (req) => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_OPEN_REPOSITORY, req),
  activateTab: (req) => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_ACTIVATE_TAB, req),
  closeTab: (req) => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_CLOSE_TAB, req),
  selectDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_SELECT_DIRECTORY),
  switchToDemo: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_SWITCH_TO_DEMO),
  setTheme: (req) => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_SET_THEME, req),
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_GET_SETTINGS),
  setUiFontSize: (req) => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_SET_UI_FONT_SIZE, req),
  openSettingsWindow: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_OPEN_SETTINGS_WINDOW),
  onSettingsChanged: (listener) => {
    const wrapped = (_event: IpcRendererEvent, payload: WorkspaceSettingsDto) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.WORKSPACE_SETTINGS_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.WORKSPACE_SETTINGS_CHANGED, wrapped);
    };
  },
  getSnapshot: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_SNAPSHOT, req),
  getCommitLogPage: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_COMMIT_LOG_PAGE, req),
  getCommitDetails: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_COMMIT_DETAILS, req),
  getFileDiff: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_FILE_DIFF, req),
  getFileHistory: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_FILE_HISTORY, req),
  getFileBlame: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_FILE_BLAME, req),
  commit: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_COMMIT, req),
  checkout: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_CHECKOUT, req),
  createBranch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_BRANCH_CREATE, req),
  deleteBranch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_BRANCH_DELETE, req),
  mergeBranch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_MERGE, req),
  rebaseBranch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_REBASE, req),
  cherryPickCommit: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_CHERRY_PICK, req),
  abortOperation: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_ABORT_OPERATION, req),
  continueOperation: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_CONTINUE_OPERATION, req),
  skipOperation: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_SKIP_OPERATION, req),
  getInteractiveRebasePlan: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_REBASE_GET_PLAN, req),
  executeInteractiveRebase: (req) =>
    ipcRenderer.invoke(IPC_CHANNELS.GIT_REBASE_EXECUTE_INTERACTIVE, req),
  getConflictDetails: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_CONFLICT_DETAILS, req),
  resolveConflict: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_RESOLVE_CONFLICT, req),
  fetch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_FETCH, req),
  pull: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_PULL, req),
  push: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_PUSH, req),
  onRemoteProgress: (listener) => {
    const wrapped = (_event: IpcRendererEvent, payload: RemoteProgressEventDto) => {
      listener(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.GIT_REMOTE_PROGRESS, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.GIT_REMOTE_PROGRESS, wrapped);
    };
  },
  listSubmodules: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_SUBMODULES_LIST, req),
  initSubmodule: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_SUBMODULES_INIT, req),
  updateSubmodule: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_SUBMODULES_UPDATE, req),
  listWorktrees: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_WORKTREES_LIST, req),
  addWorktree: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_WORKTREES_ADD, req),
  removeWorktree: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_WORKTREES_REMOVE, req),
  createChangelist: (req) => ipcRenderer.invoke(IPC_CHANNELS.CHANGELIST_CREATE, req),
  moveFileToChangelist: (req) => ipcRenderer.invoke(IPC_CHANNELS.CHANGELIST_MOVE_FILE, req),
  setActiveChangelist: (req) => ipcRenderer.invoke(IPC_CHANNELS.CHANGELIST_SET_ACTIVE, req),
  deleteChangelist: (req) => ipcRenderer.invoke(IPC_CHANNELS.CHANGELIST_DELETE, req),
  createShelf: (req) => ipcRenderer.invoke(IPC_CHANNELS.SHELF_CREATE, req),
  applyShelf: (req) => ipcRenderer.invoke(IPC_CHANNELS.SHELF_APPLY, req),
  dropShelf: (req) => ipcRenderer.invoke(IPC_CHANNELS.SHELF_DROP, req),
  applyHunk: (req) => ipcRenderer.invoke(IPC_CHANNELS.DIFF_APPLY_HUNK, req),
};

contextBridge.exposeInMainWorld('gitAnvil', api);
