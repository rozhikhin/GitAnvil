import type { GitAnvilApi } from '@shared/ipc/api';
import { unexpectedError } from '@shared/kernel/errors';
import { err } from '@shared/kernel/result';

function getBridge(): GitAnvilApi {
  if (typeof window !== 'undefined' && window.gitAnvil) {
    return window.gitAnvil;
  }

  const unavailable = () =>
    Promise.resolve(err(unexpectedError('GitAnvil preload bridge is unavailable')));

  return {
    getInitialState: unavailable,
    openRepository: unavailable,
    selectDirectory: unavailable,
    switchToDemo: unavailable,
    setTheme: unavailable,
    getSnapshot: unavailable,
    getCommitDetails: unavailable,
    getFileDiff: unavailable,
    commit: unavailable,
    createChangelist: unavailable,
    moveFileToChangelist: unavailable,
    setActiveChangelist: unavailable,
    deleteChangelist: unavailable,
  };
}

export const gitAnvilClient: GitAnvilApi = {
  getInitialState: () => getBridge().getInitialState(),
  openRepository: (req) => getBridge().openRepository(req),
  selectDirectory: () => getBridge().selectDirectory(),
  switchToDemo: () => getBridge().switchToDemo(),
  setTheme: (req) => getBridge().setTheme(req),
  getSnapshot: (req) => getBridge().getSnapshot(req),
  getCommitDetails: (req) => getBridge().getCommitDetails(req),
  getFileDiff: (req) => getBridge().getFileDiff(req),
  commit: (req) => getBridge().commit(req),
  createChangelist: (req) => getBridge().createChangelist(req),
  moveFileToChangelist: (req) => getBridge().moveFileToChangelist(req),
  setActiveChangelist: (req) => getBridge().setActiveChangelist(req),
  deleteChangelist: (req) => getBridge().deleteChangelist(req),
};
