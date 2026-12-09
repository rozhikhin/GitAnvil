import { contextBridge, ipcRenderer } from 'electron';
import type { GitAnvilApi } from '@shared/ipc/api';
import { IPC_CHANNELS } from '@shared/ipc/channels';

const api: GitAnvilApi = {
  getInitialState: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_GET_INITIAL_STATE),
  openRepository: (req) => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_OPEN_REPOSITORY, req),
  selectDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_SELECT_DIRECTORY),
  switchToDemo: () => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_SWITCH_TO_DEMO),
  setTheme: (req) => ipcRenderer.invoke(IPC_CHANNELS.WORKSPACE_SET_THEME, req),
  getSnapshot: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_SNAPSHOT, req),
  getCommitDetails: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_COMMIT_DETAILS, req),
  getFileDiff: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_GET_FILE_DIFF, req),
  commit: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_COMMIT, req),
  checkout: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_CHECKOUT, req),
  createBranch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_BRANCH_CREATE, req),
  deleteBranch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_BRANCH_DELETE, req),
  mergeBranch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_MERGE, req),
  rebaseBranch: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_REBASE, req),
  cherryPickCommit: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_CHERRY_PICK, req),
  abortOperation: (req) => ipcRenderer.invoke(IPC_CHANNELS.GIT_ABORT_OPERATION, req),
  createChangelist: (req) => ipcRenderer.invoke(IPC_CHANNELS.CHANGELIST_CREATE, req),
  moveFileToChangelist: (req) => ipcRenderer.invoke(IPC_CHANNELS.CHANGELIST_MOVE_FILE, req),
  setActiveChangelist: (req) => ipcRenderer.invoke(IPC_CHANNELS.CHANGELIST_SET_ACTIVE, req),
  deleteChangelist: (req) => ipcRenderer.invoke(IPC_CHANNELS.CHANGELIST_DELETE, req),
};

contextBridge.exposeInMainWorld('gitAnvil', api);
