export const IPC_CHANNELS = {
  WORKSPACE_GET_INITIAL_STATE: 'workspace:getInitialState',
  WORKSPACE_OPEN_REPOSITORY: 'workspace:openRepository',
  WORKSPACE_SELECT_DIRECTORY: 'workspace:selectDirectory',
  WORKSPACE_SWITCH_TO_DEMO: 'workspace:switchToDemo',
  WORKSPACE_SET_THEME: 'workspace:setTheme',
  GIT_GET_SNAPSHOT: 'git:getSnapshot',
  GIT_GET_COMMIT_DETAILS: 'git:getCommitDetails',
  GIT_GET_FILE_DIFF: 'git:getFileDiff',
  GIT_COMMIT: 'git:commit',
  CHANGELIST_CREATE: 'changelist:create',
  CHANGELIST_MOVE_FILE: 'changelist:moveFile',
  CHANGELIST_SET_ACTIVE: 'changelist:setActive',
  CHANGELIST_DELETE: 'changelist:delete',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];
