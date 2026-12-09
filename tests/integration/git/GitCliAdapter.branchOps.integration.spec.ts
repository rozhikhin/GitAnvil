import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import { CheckoutUseCase } from '@core/branches/application/CheckoutUseCase';
import { CreateBranchUseCase } from '@core/branches/application/CreateBranchUseCase';
import type { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import { GitCliAdapter } from '@infra/git/GitCliAdapter';
import { isErr, isOk } from '@shared/kernel/result';
import { createTempGitRepo } from './helpers/createTempGitRepo';

const execFileAsync = promisify(execFile);
const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop()!;
    await fn();
  }
});

describe('GitCliAdapter Branch Operations (Real Git Integration)', () => {
  const adapter = new GitCliAdapter();

  it('creates branches (with/without checkout), checks out local/remote/detached targets, and deletes safely or forcibly', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    // Clean working tree for branch switching tests
    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });

    // Create without checkout
    const createOnly = await adapter.createBranch(repo.path, {
      name: 'feature/no-switch',
      checkout: false,
    });
    expect(isOk(createOnly)).toBe(true);
    const infoAfterCreate = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(infoAfterCreate) && infoAfterCreate.value.currentBranch).toBe('main');

    // Create with checkout from commit hash
    const logRes = await adapter.getCommitLog(repo.path);
    expect(isOk(logRes)).toBe(true);
    const rootCommitHash = isOk(logRes) ? logRes.value[logRes.value.length - 1]!.hash : '';

    const createAndCheckout = await adapter.createBranch(repo.path, {
      name: 'feature/from-root',
      startPoint: rootCommitHash,
      checkout: true,
    });
    expect(isOk(createAndCheckout)).toBe(true);
    const infoSwitched = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(infoSwitched) && infoSwitched.value.currentBranch).toBe('feature/from-root');

    // Make an unmerged commit on feature/from-root
    await repo.writeRepoFile('root-feat.txt', 'hello\n');
    await repo.runGit(['add', 'root-feat.txt']);
    await repo.runGit(['commit', '-m', 'feat: unmerged work']);

    // Switch back to main
    const backToMain = await adapter.checkout(repo.path, { target: 'main', kind: 'branch' });
    expect(isOk(backToMain)).toBe(true);

    // Safe delete merged branch feature/no-switch succeeds
    const safeDelOk = await adapter.deleteBranch(repo.path, {
      name: 'feature/no-switch',
      force: false,
    });
    expect(isOk(safeDelOk)).toBe(true);

    // Safe delete unmerged branch fails with BRANCH_NOT_MERGED
    const safeDelFail = await adapter.deleteBranch(repo.path, {
      name: 'feature/from-root',
      force: false,
    });
    expect(isErr(safeDelFail) && safeDelFail.error.code).toBe('BRANCH_NOT_MERGED');

    // Force delete succeeds
    const forceDelOk = await adapter.deleteBranch(repo.path, {
      name: 'feature/from-root',
      force: true,
    });
    expect(isOk(forceDelOk)).toBe(true);

    // Detached HEAD checkout on commit hash
    const detachRes = await adapter.checkout(repo.path, {
      target: rootCommitHash,
      kind: 'commit',
    });
    expect(isOk(detachRes)).toBe(true);
    const detachedInfo = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(detachedInfo) && detachedInfo.value.isDetachedHead).toBe(true);

    // Remote tracking checkout using local bare remote
    await adapter.checkout(repo.path, { target: 'main', kind: 'branch' });
    const bareDir = await mkdtemp(join(tmpdir(), 'gitanvil-bare-'));
    cleanups.push(() => rm(bareDir, { recursive: true, force: true }));
    await execFileAsync('git', ['init', '--bare', bareDir]);
    await repo.runGit(['remote', 'add', 'origin', bareDir]);
    await repo.runGit(['checkout', '-b', 'feature/remote-only']);
    await repo.writeRepoFile('remote.txt', 'remote branch\n');
    await repo.runGit(['add', 'remote.txt']);
    await repo.runGit(['commit', '-m', 'feat: remote commit']);
    await repo.runGit(['push', 'origin', 'feature/remote-only']);
    await repo.runGit(['checkout', 'main']);
    await repo.runGit(['branch', '-D', 'feature/remote-only']);
    await repo.runGit(['fetch', 'origin']);

    const trackRes = await adapter.checkout(repo.path, {
      target: 'origin/feature/remote-only',
      kind: 'remote-branch',
    });
    expect(isOk(trackRes)).toBe(true);
    const trackedInfo = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(trackedInfo) && trackedInfo.value.currentBranch).toBe('feature/remote-only');
  });

  it('detects DIRTY_WORKING_TREE when checkout would overwrite modified files', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    // Clean initial changes, create divergent branch modifying README.md
    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });
    await repo.runGit(['checkout', '-b', 'feature/readme-edit']);
    await repo.writeRepoFile('README.md', '# Feature README\nchanged\n');
    await repo.runGit(['add', 'README.md']);
    await repo.runGit(['commit', '-m', 'docs: feature readme']);

    await repo.runGit(['checkout', 'main']);
    await repo.writeRepoFile('README.md', '# Dirty local edit\n');

    const res = await adapter.checkout(repo.path, {
      target: 'feature/readme-edit',
      kind: 'branch',
    });
    expect(isErr(res) && res.error.code).toBe('DIRTY_WORKING_TREE');
  });

  it('handles clean merge/rebase/cherry-pick and conflict detection + abortOperation', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });

    // Create shared.txt on main
    await repo.writeRepoFile('shared.txt', 'base line\n');
    await repo.runGit(['add', 'shared.txt']);
    await repo.runGit(['commit', '-m', 'chore: add shared.txt']);

    // Diverge branch feature/conflict
    await repo.runGit(['checkout', '-b', 'feature/conflict']);
    await repo.writeRepoFile('shared.txt', 'feature version\n');
    await repo.runGit(['add', 'shared.txt']);
    await repo.runGit(['commit', '-m', 'feat: feature version']);
    const featureHash = (await repo.runGit(['rev-parse', 'HEAD'])).trim();

    // Also create clean branch feature/clean for cherry-pick and rebase
    await repo.runGit(['checkout', 'main']);
    await repo.runGit(['checkout', '-b', 'feature/clean']);
    await repo.writeRepoFile('clean.txt', 'clean line\n');
    await repo.runGit(['add', 'clean.txt']);
    await repo.runGit(['commit', '-m', 'feat: clean commit']);
    const cleanHash = (await repo.runGit(['rev-parse', 'HEAD'])).trim();

    // Back to main: modify shared.txt to conflict with feature/conflict
    await repo.runGit(['checkout', 'main']);
    await repo.writeRepoFile('shared.txt', 'main version\n');
    await repo.runGit(['add', 'shared.txt']);
    await repo.runGit(['commit', '-m', 'feat: main version']);

    // 1. Clean cherry-pick
    const cpOk = await adapter.cherryPickCommit(repo.path, { commitHash: cleanHash });
    expect(isOk(cpOk)).toBe(true);

    // 2. Conflicting cherry-pick -> CONFLICT_ERROR + activeOperation: 'cherry-pick' -> abort
    const cpConflict = await adapter.cherryPickCommit(repo.path, { commitHash: featureHash });
    expect(isErr(cpConflict) && cpConflict.error.code).toBe('CONFLICT_ERROR');
    const cpInfo = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(cpInfo) && cpInfo.value.activeOperation).toBe('cherry-pick');
    const cpAbort = await adapter.abortOperation(repo.path, 'cherry-pick');
    expect(isOk(cpAbort)).toBe(true);
    const cpAfterAbort = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(cpAfterAbort) && cpAfterAbort.value.activeOperation).toBeNull();

    // 3. Conflicting merge -> CONFLICT_ERROR + activeOperation: 'merge' -> abort
    const mergeConflict = await adapter.mergeBranch(repo.path, {
      sourceBranch: 'feature/conflict',
    });
    expect(isErr(mergeConflict) && mergeConflict.error.code).toBe('CONFLICT_ERROR');
    const mergeInfo = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(mergeInfo) && mergeInfo.value.activeOperation).toBe('merge');
    const mergeAbort = await adapter.abortOperation(repo.path, 'merge');
    expect(isOk(mergeAbort)).toBe(true);
    const mergeAfterAbort = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(mergeAfterAbort) && mergeAfterAbort.value.activeOperation).toBeNull();

    // 4. Conflicting rebase -> CONFLICT_ERROR + activeOperation: 'rebase' -> abort
    await adapter.checkout(repo.path, { target: 'feature/conflict', kind: 'branch' });
    const rebaseConflict = await adapter.rebaseBranch(repo.path, { ontoBranch: 'main' });
    expect(isErr(rebaseConflict) && rebaseConflict.error.code).toBe('CONFLICT_ERROR');
    const rebaseInfo = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(rebaseInfo) && rebaseInfo.value.activeOperation).toBe('rebase');
    const rebaseAbort = await adapter.abortOperation(repo.path, 'rebase');
    expect(isOk(rebaseAbort)).toBe(true);
    const rebaseAfterAbort = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(rebaseAfterAbort) && rebaseAfterAbort.value.activeOperation).toBeNull();
  });

  it('performs clean fast-forward merge, --no-ff merge commit, linear rebase, and rejects unsafe branch flags', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });

    // Create branch feature/ff with one commit
    await adapter.createBranch(repo.path, { name: 'feature/ff', checkout: true });
    await repo.writeRepoFile('ff.txt', 'fast-forward\n');
    await repo.runGit(['add', 'ff.txt']);
    await repo.runGit(['commit', '-m', 'feat: ff commit']);

    // Fast-forward merge onto main
    await adapter.checkout(repo.path, { target: 'main', kind: 'branch' });
    const ffMerge = await adapter.mergeBranch(repo.path, { sourceBranch: 'feature/ff' });
    expect(isOk(ffMerge)).toBe(true);
    const ffLog = await adapter.getCommitLog(repo.path);
    expect(isOk(ffLog) && ffLog.value[0]?.subject).toBe('feat: ff commit');

    // Create branch feature/noff, commit, and merge with --no-ff -> 2 parents
    await adapter.createBranch(repo.path, { name: 'feature/noff', checkout: true });
    await repo.writeRepoFile('noff.txt', 'no-ff\n');
    await repo.runGit(['add', 'noff.txt']);
    await repo.runGit(['commit', '-m', 'feat: noff commit']);
    await adapter.checkout(repo.path, { target: 'main', kind: 'branch' });
    const noffMerge = await adapter.mergeBranch(repo.path, {
      sourceBranch: 'feature/noff',
      noFastForward: true,
    });
    expect(isOk(noffMerge)).toBe(true);
    const noffLog = await adapter.getCommitLog(repo.path);
    expect(isOk(noffLog) && noffLog.value[0]?.parentHashes).toHaveLength(2);

    // Clean linear rebase: create feature/rebase from initial commit, advance main, rebase feature/rebase onto main
    const mainLog = await adapter.getCommitLog(repo.path);
    const baseHash = isOk(mainLog) ? mainLog.value[mainLog.value.length - 1]!.hash : '';
    await adapter.createBranch(repo.path, {
      name: 'feature/rebase',
      startPoint: baseHash,
      checkout: true,
    });
    await repo.writeRepoFile('rebased.txt', 'linear rebase\n');
    await repo.runGit(['add', 'rebased.txt']);
    await repo.runGit(['commit', '-m', 'feat: rebased work']);

    const rebaseRes = await adapter.rebaseBranch(repo.path, { ontoBranch: 'main' });
    expect(isOk(rebaseRes)).toBe(true);
    const rebasedLog = await adapter.getCommitLog(repo.path, { branch: 'feature/rebase' });
    expect(isOk(rebasedLog) && rebasedLog.value[0]?.subject).toBe('feat: rebased work');
    expect(
      isOk(rebasedLog) && rebasedLog.value.some((c) => c.subject === 'feat: noff commit'),
    ).toBe(true);

    // Security guard: use cases reject flag-like or shell-metacharacter branch names before Git
    const dummySnapshot = {
      execute: async () => ({ ok: true, value: {} }),
    } as unknown as GetWorkspaceSnapshotUseCase;
    const createUseCase = new CreateBranchUseCase(adapter, dummySnapshot);
    const checkoutUseCase = new CheckoutUseCase(adapter, dummySnapshot);

    const maliciousCreate = await createUseCase.execute({
      repoPath: repo.path,
      name: '--upload-pack=evil',
      checkout: false,
    });
    expect(isErr(maliciousCreate) && maliciousCreate.error.code).toBe('VALIDATION_ERROR');

    const maliciousCheckout = await checkoutUseCase.execute({
      repoPath: repo.path,
      target: 'feat;rm -rf /',
      kind: 'branch',
    });
    expect(isErr(maliciousCheckout) && maliciousCheckout.error.code).toBe('VALIDATION_ERROR');
  });
});
