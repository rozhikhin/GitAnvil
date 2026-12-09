import { dialog, ipcMain, type BrowserWindow } from 'electron';
import type { z } from 'zod';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  CommitRequestSchema,
  CreateChangelistRequestSchema,
  DeleteChangelistRequestSchema,
  GetCommitDetailsRequestSchema,
  GetFileDiffRequestSchema,
  GetSnapshotRequestSchema,
  MoveFileToChangelistRequestSchema,
  OpenRepositoryRequestSchema,
  SetActiveChangelistRequestSchema,
  SetThemeRequestSchema,
} from '@shared/ipc/schemas';
import { unexpectedError, validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';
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

export function registerIpcHandlers(
  container: AppContainer,
  getWindow: () => BrowserWindow | null,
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

  ipcMain.handle(IPC_CHANNELS.WORKSPACE_SET_THEME, (_event, rawInput) =>
    withValidatedInput(SetThemeRequestSchema, rawInput, ({ theme }) => container.setTheme(theme)),
  );

  ipcMain.handle(IPC_CHANNELS.GIT_GET_SNAPSHOT, (_event, rawInput) =>
    withValidatedInput(GetSnapshotRequestSchema, rawInput, ({ repoPath, filter }) =>
      container.getSnapshot(repoPath, filter),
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

  ipcMain.handle(IPC_CHANNELS.GIT_COMMIT, (_event, rawInput) =>
    withValidatedInput(CommitRequestSchema, rawInput, (input) => container.commitChanges(input)),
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
}
