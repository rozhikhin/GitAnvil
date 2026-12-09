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
    getFileHistory: unavailable,
    getFileBlame: unavailable,
    commit: unavailable,
    checkout: unavailable,
    createBranch: unavailable,
    deleteBranch: unavailable,
    mergeBranch: unavailable,
    rebaseBranch: unavailable,
    cherryPickCommit: unavailable,
    abortOperation: unavailable,
    continueOperation: unavailable,
    skipOperation: unavailable,
    getInteractiveRebasePlan: unavailable,
    executeInteractiveRebase: unavailable,
    getConflictDetails: unavailable,
    resolveConflict: unavailable,
    fetch: unavailable,
    pull: unavailable,
    push: unavailable,
    onRemoteProgress: () => () => {},
    createChangelist: unavailable,
    moveFileToChangelist: unavailable,
    setActiveChangelist: unavailable,
    deleteChangelist: unavailable,
    createShelf: unavailable,
    applyShelf: unavailable,
    dropShelf: unavailable,
    applyHunk: unavailable,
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
  getFileHistory: (req) => getBridge().getFileHistory(req),
  getFileBlame: (req) => getBridge().getFileBlame(req),
  commit: (req) => getBridge().commit(req),
  checkout: (req) => getBridge().checkout(req),
  createBranch: (req) => getBridge().createBranch(req),
  deleteBranch: (req) => getBridge().deleteBranch(req),
  mergeBranch: (req) => getBridge().mergeBranch(req),
  rebaseBranch: (req) => getBridge().rebaseBranch(req),
  cherryPickCommit: (req) => getBridge().cherryPickCommit(req),
  abortOperation: (req) => getBridge().abortOperation(req),
  continueOperation: (req) => getBridge().continueOperation(req),
  skipOperation: (req) => getBridge().skipOperation(req),
  getInteractiveRebasePlan: (req) => getBridge().getInteractiveRebasePlan(req),
  executeInteractiveRebase: (req) => getBridge().executeInteractiveRebase(req),
  getConflictDetails: (req) => getBridge().getConflictDetails(req),
  resolveConflict: (req) => getBridge().resolveConflict(req),
  fetch: (req) => getBridge().fetch(req),
  pull: (req) => getBridge().pull(req),
  push: (req) => getBridge().push(req),
  onRemoteProgress: (listener) => getBridge().onRemoteProgress(listener),
  createChangelist: (req) => getBridge().createChangelist(req),
  moveFileToChangelist: (req) => getBridge().moveFileToChangelist(req),
  setActiveChangelist: (req) => getBridge().setActiveChangelist(req),
  deleteChangelist: (req) => getBridge().deleteChangelist(req),
  createShelf: (req) => getBridge().createShelf(req),
  applyShelf: (req) => getBridge().applyShelf(req),
  dropShelf: (req) => getBridge().dropShelf(req),
  applyHunk: (req) => getBridge().applyHunk(req),
};
