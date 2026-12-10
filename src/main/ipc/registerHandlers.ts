import { dialog, ipcMain, type BrowserWindow } from 'electron';
import type { z } from 'zod';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  AbortOperationRequestSchema,
  ActivateTabRequestSchema,
  AddWorktreeRequestSchema,
  ApplyHunkRequestSchema,
  ApplyShelfRequestSchema,
  CheckoutRequestSchema,
  CherryPickRequestSchema,
  CloseTabRequestSchema,
  CommitRequestSchema,
  ContinueOperationRequestSchema,
  CreateBranchRequestSchema,
  CreateChangelistRequestSchema,
  CreateShelfRequestSchema,
  DeleteBranchRequestSchema,
  DeleteChangelistRequestSchema,
  DropShelfRequestSchema,
  ExecuteInteractiveRebaseRequestSchema,
  FetchRequestSchema,
  GetCommitDetailsRequestSchema,
  GetCommitLogPageRequestSchema,
  GetConflictDetailsRequestSchema,
  GetFileBlameRequestSchema,
  GetFileDiffRequestSchema,
  GetFileHistoryRequestSchema,
  GetInteractiveRebasePlanRequestSchema,
  GetSnapshotRequestSchema,
  InitSubmoduleRequestSchema,
  ListSubmodulesRequestSchema,
  ListWorktreesRequestSchema,
  MergeBranchRequestSchema,
  MoveFileToChangelistRequestSchema,
  OpenRepositoryRequestSchema,
  PullRequestSchema,
  PushRequestSchema,
  RebaseBranchRequestSchema,
  type RemoteProgressEventDto,
  RemoveWorktreeRequestSchema,
  ResolveConflictRequestSchema,
  SetActiveChangelistRequestSchema,
  SetThemeRequestSchema,
  SetUiFontSizeRequestSchema,
  SkipOperationRequestSchema,
  UpdateSubmoduleRequestSchema,
  type WorkspaceSettingsDto,
} from '@shared/ipc/schemas';
import { unexpectedError, validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, ok, type Result } from '@shared/kernel/result';
import type { AppContainer } from '../container';

async function withValidatedInput<TSchema extends z.ZodTypeAny, TOut>(
  schema: TSchema,
  rawInput: unknown,
  handler: (parsed: z.infer<TSchema>) => Promise<Result<TOut, AppError>>,
): Promise<Result<TOut, AppError>> {
  const parsed = schema.safeParse(rawInput);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return err(validationError(issue?.message ?? 'Invalid IPC payload', parsed.error.message));
  }
  try {
    return await handler(parsed.data);
  } catch (cause) {
    return err(unexpectedError(cause));
  }
}

export interface WindowActions {
  openSettingsWindow?: () => Promise<void> | void;
  broadcastSettingsChanged?: (settings: WorkspaceSettingsDto, excludeSenderId?: number) => void;
}

export function registerIpcHandlers(
  container: AppContainer,
  getWindow: () => BrowserWindow | null,
  windowActions?: WindowActions,
): void {
  ipcMain.handle(IPC_CHANNELS.WORKSPACE_GET_INITIAL_STATE, async () => {
    try {
      return await container.getInitialState();
    } catch (cause) {
      return err(unexpectedError(cause));
    }
  });

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_OPEN_REPOSITORY, (_event, rawInput) =>
    withValidatedInput(OpenRepositoryRequestSchema, rawInput, ({ repoPath }) =>
      container.openRepository(repoPath),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_ACTIVATE_TAB, (_event, rawInput) =>
    withValidatedInput(ActivateTabRequestSchema, rawInput, ({ repoPath, includeSnapshot }) =>
      container.activateTab(repoPath, includeSnapshot),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_CLOSE_TAB, (_event, rawInput) =>
    withValidatedInput(CloseTabRequestSchema, rawInput, ({ repoPath }) =>
      container.closeTab(repoPath),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_SELECT_DIRECTORY, async () => {
    try {
      const parent = getWindow();
      const options: Electron.OpenDialogOptions = {
        title: 'Open Local Git Repository',
        properties: ['openDirectory'],
      };
      const result = parent
        ? await dialog.showOpenDialog(parent, options)
        : await dialog.showOpenDialog(options);

      if (result.canceled || result.filePaths.length === 0) {
        return ok(null);
      }
      return ok(result.filePaths[0] ?? null);
    } catch (cause) {
      return err(unexpectedError(cause));
    }
  });

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_SWITCH_TO_DEMO, async () => {
    try {
      return await container.switchToDemo();
    } catch (cause) {
      return err(unexpectedError(cause));
    }
  });

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_SET_THEME, (event, rawInput) =>
    withValidatedInput(SetThemeRequestSchema, rawInput, async ({ theme }) => {
      const res = await container.setTheme(theme);
      if (!isErr(res) && windowActions?.broadcastSettingsChanged) {
        const settingsRes = await container.getSettings();
        if (!isErr(settingsRes)) {
          windowActions.broadcastSettingsChanged(settingsRes.value, event.sender.id);
        }
      }
      return res;
    }),
  );

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_GET_SETTINGS, async () => {
    try {
      return await container.getSettings();
    } catch (cause) {
      return err(unexpectedError(cause));
    }
  });

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_SET_UI_FONT_SIZE, (event, rawInput) =>
    withValidatedInput(SetUiFontSizeRequestSchema, rawInput, async ({ uiFontSize }) => {
      const res = await container.setUiFontSize(uiFontSize);
      if (!isErr(res) && windowActions?.broadcastSettingsChanged) {
        const settingsRes = await container.getSettings();
        if (!isErr(settingsRes)) {
          windowActions.broadcastSettingsChanged(settingsRes.value, event.sender.id);
        }
      }
      return res;
    }),
  );

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_OPEN_SETTINGS_WINDOW, async () => {
    try {
      await windowActions?.openSettingsWindow?.();
      return ok(undefined);
    } catch (cause) {
      return err(unexpectedError(cause));
    }
  });

  ipcMain.handle(IPC_CHANNELS.GIT_GET_SNAPSHOT, (_event, rawInput) =>
    withValidatedInput(GetSnapshotRequestSchema, rawInput, ({ repoPath, filter }) =>
      container.getSnapshot(repoPath, filter),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_GET_COMMIT_LOG_PAGE, (_event, rawInput) =>
    withValidatedInput(GetCommitLogPageRequestSchema, rawInput, ({ repoPath, filter, cursor }) =>
      container.getCommitLogPage({
        repoPath,
        ...(filter !== undefined ? { filter } : {}),
        ...(cursor !== undefined ? { cursor } : {}),
      }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_GET_COMMIT_DETAILS, (_event, rawInput) =>
    withValidatedInput(GetCommitDetailsRequestSchema, rawInput, ({ repoPath, commitHash }) =>
      container.getCommitDetails(repoPath, commitHash),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_GET_FILE_DIFF, (_event, rawInput) =>
    withValidatedInput(GetFileDiffRequestSchema, rawInput, (input) => container.getFileDiff(input)),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_GET_FILE_HISTORY, (_event, rawInput) =>
    withValidatedInput(GetFileHistoryRequestSchema, rawInput, ({ repoPath, filePath, limit }) =>
      container.getFileHistory({
        repoPath,
        filePath,
        ...(limit !== undefined ? { limit } : {}),
      }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_GET_FILE_BLAME, (_event, rawInput) =>
    withValidatedInput(GetFileBlameRequestSchema, rawInput, ({ repoPath, filePath, commitHash }) =>
      container.getFileBlame({
        repoPath,
        filePath,
        ...(commitHash !== undefined ? { commitHash } : {}),
      }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_COMMIT, (_event, rawInput) =>
    withValidatedInput(CommitRequestSchema, rawInput, (input) => container.commitChanges(input)),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_CHECKOUT, (_event, rawInput) =>
    withValidatedInput(CheckoutRequestSchema, rawInput, ({ repoPath, target, kind }) =>
      container.checkout({
        repoPath,
        target,
        ...(kind !== undefined ? { kind } : {}),
      }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_BRANCH_CREATE, (_event, rawInput) =>
    withValidatedInput(
      CreateBranchRequestSchema,
      rawInput,
      ({ repoPath, name, startPoint, checkout }) =>
        container.createBranch({
          repoPath,
          name,
          ...(startPoint !== undefined ? { startPoint } : {}),
          checkout,
        }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_BRANCH_DELETE, (_event, rawInput) =>
    withValidatedInput(DeleteBranchRequestSchema, rawInput, (input) =>
      container.deleteBranch(input),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_MERGE, (_event, rawInput) =>
    withValidatedInput(
      MergeBranchRequestSchema,
      rawInput,
      ({ repoPath, sourceBranch, noFastForward }) =>
        container.mergeBranch({
          repoPath,
          sourceBranch,
          ...(noFastForward !== undefined ? { noFastForward } : {}),
        }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_REBASE, (_event, rawInput) =>
    withValidatedInput(RebaseBranchRequestSchema, rawInput, (input) =>
      container.rebaseBranch(input),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_CHERRY_PICK, (_event, rawInput) =>
    withValidatedInput(CherryPickRequestSchema, rawInput, (input) =>
      container.cherryPickCommit(input),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_ABORT_OPERATION, (_event, rawInput) =>
    withValidatedInput(AbortOperationRequestSchema, rawInput, (input) =>
      container.abortOperation(input),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_CONTINUE_OPERATION, (_event, rawInput) =>
    withValidatedInput(ContinueOperationRequestSchema, rawInput, (input) =>
      container.continueOperation(input),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_SKIP_OPERATION, (_event, rawInput) =>
    withValidatedInput(SkipOperationRequestSchema, rawInput, (input) =>
      container.skipOperation(input),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_REBASE_GET_PLAN, (_event, rawInput) =>
    withValidatedInput(GetInteractiveRebasePlanRequestSchema, rawInput, (input) =>
      container.getInteractiveRebasePlan(input),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_REBASE_EXECUTE_INTERACTIVE, (_event, rawInput) =>
    withValidatedInput(
      ExecuteInteractiveRebaseRequestSchema,
      rawInput,
      ({ repoPath, baseCommit, entries }) =>
        container.executeInteractiveRebase({
          repoPath,
          baseCommit,
          entries: entries.map((e) => ({
            hash: e.hash,
            subject: e.subject,
            action: e.action,
            ...(e.newMessage !== undefined ? { newMessage: e.newMessage } : {}),
          })),
        }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_GET_CONFLICT_DETAILS, (_event, rawInput) =>
    withValidatedInput(GetConflictDetailsRequestSchema, rawInput, (input) =>
      container.getConflictDetails(input),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_RESOLVE_CONFLICT, (_event, rawInput) =>
    withValidatedInput(
      ResolveConflictRequestSchema,
      rawInput,
      ({ repoPath, filePath, resolutionMode, resolvedContent, allowConflictMarkers }) =>
        container.resolveConflict({
          repoPath,
          filePath,
          resolutionMode,
          ...(resolvedContent !== undefined ? { resolvedContent } : {}),
          ...(allowConflictMarkers !== undefined ? { allowConflictMarkers } : {}),
        }),
    ),
  );

  const emitProgress = (progress: RemoteProgressEventDto) => {
    const win = getWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.GIT_REMOTE_PROGRESS, progress);
    }
  };

  ipcMain.handle(IPC_CHANNELS.GIT_FETCH, (_event, rawInput) =>
    withValidatedInput(FetchRequestSchema, rawInput, ({ repoPath, remote, prune }) =>
      container.fetch(
        {
          repoPath,
          ...(remote !== undefined ? { remote } : {}),
          prune,
        },
        emitProgress,
      ),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_PULL, (_event, rawInput) =>
    withValidatedInput(PullRequestSchema, rawInput, ({ repoPath, remote, branch, strategy }) =>
      container.pull(
        {
          repoPath,
          ...(remote !== undefined ? { remote } : {}),
          ...(branch !== undefined ? { branch } : {}),
          strategy,
        },
        emitProgress,
      ),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_PUSH, (_event, rawInput) =>
    withValidatedInput(
      PushRequestSchema,
      rawInput,
      ({ repoPath, remote, branch, setUpstream, forceWithLease }) =>
        container.push(
          {
            repoPath,
            ...(remote !== undefined ? { remote } : {}),
            ...(branch !== undefined ? { branch } : {}),
            ...(setUpstream !== undefined ? { setUpstream } : {}),
            ...(forceWithLease !== undefined ? { forceWithLease } : {}),
          },
          emitProgress,
        ),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.CHANGELIST_CREATE, (_event, rawInput) =>
    withValidatedInput(CreateChangelistRequestSchema, rawInput, ({ repoPath, name }) =>
      container.createChangelist(repoPath, name),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.CHANGELIST_MOVE_FILE, (_event, rawInput) =>
    withValidatedInput(
      MoveFileToChangelistRequestSchema,
      rawInput,
      ({ repoPath, filePath, targetChangelistId }) =>
        container.moveFileToChangelist(repoPath, filePath, targetChangelistId),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.CHANGELIST_SET_ACTIVE, (_event, rawInput) =>
    withValidatedInput(SetActiveChangelistRequestSchema, rawInput, ({ repoPath, changelistId }) =>
      container.setActiveChangelist(repoPath, changelistId),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.CHANGELIST_DELETE, (_event, rawInput) =>
    withValidatedInput(DeleteChangelistRequestSchema, rawInput, ({ repoPath, changelistId }) =>
      container.deleteChangelist(repoPath, changelistId),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.SHELF_CREATE, (_event, rawInput) =>
    withValidatedInput(
      CreateShelfRequestSchema,
      rawInput,
      ({ repoPath, name, paths, includeUntracked }) =>
        container.createShelf({
          repoPath,
          name,
          ...(paths !== undefined ? { paths } : {}),
          includeUntracked,
        }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.SHELF_APPLY, (_event, rawInput) =>
    withValidatedInput(ApplyShelfRequestSchema, rawInput, ({ repoPath, shelfId, pop }) =>
      container.applyShelf({ repoPath, shelfId, pop }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.SHELF_DROP, (_event, rawInput) =>
    withValidatedInput(DropShelfRequestSchema, rawInput, ({ repoPath, shelfId }) =>
      container.dropShelf({ repoPath, shelfId }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.DIFF_APPLY_HUNK, (_event, rawInput) =>
    withValidatedInput(
      ApplyHunkRequestSchema,
      rawInput,
      ({ repoPath, filePath, hunkIndex, action, selectedLineIndices }) =>
        container.applyHunk({
          repoPath,
          filePath,
          hunkIndex,
          action,
          ...(selectedLineIndices !== undefined ? { selectedLineIndices } : {}),
        }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_SUBMODULES_LIST, (_event, rawInput) =>
    withValidatedInput(ListSubmodulesRequestSchema, rawInput, ({ repoPath }) =>
      container.listSubmodules(repoPath),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_SUBMODULES_INIT, (_event, rawInput) =>
    withValidatedInput(InitSubmoduleRequestSchema, rawInput, ({ repoPath, path }) =>
      container.initSubmodule({
        repoPath,
        ...(path !== undefined ? { path } : {}),
      }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_SUBMODULES_UPDATE, (_event, rawInput) =>
    withValidatedInput(
      UpdateSubmoduleRequestSchema,
      rawInput,
      ({ repoPath, path, init, recursive }) =>
        container.updateSubmodule({
          repoPath,
          ...(path !== undefined ? { path } : {}),
          init,
          recursive,
        }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_WORKTREES_LIST, (_event, rawInput) =>
    withValidatedInput(ListWorktreesRequestSchema, rawInput, ({ repoPath }) =>
      container.listWorktrees(repoPath),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_WORKTREES_ADD, (_event, rawInput) =>
    withValidatedInput(
      AddWorktreeRequestSchema,
      rawInput,
      ({ repoPath, path, branch, newBranch, detach }) =>
        container.addWorktree({
          repoPath,
          path,
          ...(branch !== undefined ? { branch } : {}),
          ...(newBranch !== undefined ? { newBranch } : {}),
          ...(detach !== undefined ? { detach } : {}),
        }),
    ),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_WORKTREES_REMOVE, (_event, rawInput) =>
    withValidatedInput(RemoveWorktreeRequestSchema, rawInput, ({ repoPath, worktreePath, force }) =>
      container.removeWorktree({ repoPath, worktreePath, force }),
    ),
  );
}
