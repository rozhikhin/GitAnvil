import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { InteractiveRebaseUseCase } from '@core/branches/application/InteractiveRebaseUseCase';
import { GetWorkspaceSnapshotUseCase } from '@core/repository/application/GetWorkspaceSnapshotUseCase';
import type {
  PersistedWorkspaceState,
  WorkspaceStorePort,
} from '@core/repository/domain/ports/WorkspaceStorePort';
import { GitCliAdapter } from '@infra/git/GitCliAdapter';
import { isErr, isOk } from '@shared/kernel/result';
import { createTempGitRepo } from './helpers/createTempGitRepo';

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop()!;
    await fn();
  }
});

function createMemoryStore(): WorkspaceStorePort {
  const state: PersistedWorkspaceState = {
    theme: 'dark',
    uiFontSize: 13,
    activeRepoPath: '',
    openTabs: [],
    recentRepositories: [],
    changelistsByRepo: {},
  };
  return {
    loadState: async () => state,
    addRecentRepository: async () => state,
    saveTabs: async () => state,
    setTheme: async (t) => t,
    setUiFontSize: async (s) => s,
    getChangelistState: async () => null,
    saveChangelistState: async () => {},
  };
}

describe('GitCliAdapter Interactive Rebase (Real Git Integration)', () => {
  const adapter = new GitCliAdapter();

  async function initCleanRepo() {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);
    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });
    return repo;
  }

  it('reorders commits, rewords with shell metacharacters safely, squashes, fixups, and drops', async () => {
    const repo = await initCleanRepo();
    const baseHash = (await repo.runGit(['rev-parse', 'HEAD'])).trim();

    await repo.writeRepoFile('f1.txt', 'one\n');
    await repo.runGit(['add', 'f1.txt']);
    await repo.runGit(['commit', '-m', 'feat: commit 1']);

    await repo.writeRepoFile('f2.txt', 'two\n');
    await repo.runGit(['add', 'f2.txt']);
    await repo.runGit(['commit', '-m', 'feat: commit 2']);

    await repo.writeRepoFile('f3.txt', 'three\n');
    await repo.runGit(['add', 'f3.txt']);
    await repo.runGit(['commit', '-m', 'feat: commit 3']);

    await repo.writeRepoFile('f4.txt', 'four\n');
    await repo.runGit(['add', 'f4.txt']);
    await repo.runGit(['commit', '-m', 'chore: drop me']);

    await repo.writeRepoFile('f5.txt', 'five\n');
    await repo.runGit(['add', 'f5.txt']);
    await repo.runGit(['commit', '-m', 'fix: fixup into squashed']);

    const snapshotUseCase = new GetWorkspaceSnapshotUseCase(adapter, createMemoryStore());
    const useCase = new InteractiveRebaseUseCase(adapter, snapshotUseCase);

    const planRes = await useCase.getPlan({ repoPath: repo.path, baseCommit: baseHash });
    expect(isOk(planRes)).toBe(true);
    if (!isOk(planRes)) return;
    expect(planRes.value.entries).toHaveLength(5);

    const [c1, c2, c3, c4, c5] = planRes.value.entries;
    const trickyMsg = "feat: reworded $(whoami) 'quoted' `backtick`";

    // Reorder c2 before c1, reword c2, squash c3 into c1 with custom message, drop c4, fixup c5 into c1/c3
    const execRes = await useCase.execute({
      repoPath: repo.path,
      baseCommit: baseHash,
      entries: [
        { hash: c2!.hash, subject: c2!.subject, action: 'reword', newMessage: trickyMsg },
        { hash: c1!.hash, subject: c1!.subject, action: 'pick' },
        {
          hash: c3!.hash,
          subject: c3!.subject,
          action: 'squash',
          newMessage: 'feat: combined 1 + 3 + 5',
        },
        { hash: c5!.hash, subject: c5!.subject, action: 'fixup' },
        { hash: c4!.hash, subject: c4!.subject, action: 'drop' },
      ],
    });
    expect(isOk(execRes)).toBe(true);
    if (!isOk(execRes)) return;

    const subjects = execRes.value.snapshot.commitGraph.slice(0, 2).map((r) => r.commit.subject);
    expect(subjects).toEqual(['feat: combined 1 + 3 + 5', trickyMsg]);

    // Dropped file f4.txt must not exist; f5.txt must exist
    await expect(readFile(join(repo.path, 'f4.txt'), 'utf8')).rejects.toThrow();
    expect(await readFile(join(repo.path, 'f5.txt'), 'utf8')).toBe('five\n');
  });

  it('pauses on edit action and completes after continueOperation', async () => {
    const repo = await initCleanRepo();
    const baseHash = (await repo.runGit(['rev-parse', 'HEAD'])).trim();

    await repo.writeRepoFile('edit-me.txt', 'v1\n');
    await repo.runGit(['add', 'edit-me.txt']);
    await repo.runGit(['commit', '-m', 'feat: step 1']);

    await repo.writeRepoFile('after.txt', 'after\n');
    await repo.runGit(['add', 'after.txt']);
    await repo.runGit(['commit', '-m', 'feat: step 2']);

    const snapshotUseCase = new GetWorkspaceSnapshotUseCase(adapter, createMemoryStore());
    const useCase = new InteractiveRebaseUseCase(adapter, snapshotUseCase);

    const planRes = await useCase.getPlan({ repoPath: repo.path, baseCommit: baseHash });
    expect(isOk(planRes)).toBe(true);
    if (!isOk(planRes)) return;

    const [step1, step2] = planRes.value.entries;
    const execRes = await useCase.execute({
      repoPath: repo.path,
      baseCommit: baseHash,
      entries: [
        { hash: step1!.hash, subject: step1!.subject, action: 'edit' },
        { hash: step2!.hash, subject: step2!.subject, action: 'pick' },
      ],
    });
    expect(isOk(execRes)).toBe(true);
    if (!isOk(execRes)) return;

    expect(execRes.value.snapshot.repository.activeOperation).toBe('rebase');

    // Amend during edit pause, then continueOperation
    await repo.writeRepoFile('edit-me.txt', 'v1-amended\n');
    await repo.runGit(['add', 'edit-me.txt']);
    await repo.runGit(['commit', '--amend', '--no-edit']);

    const contRes = await adapter.continueOperation(repo.path, 'rebase');
    expect(isOk(contRes)).toBe(true);

    const infoAfter = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(infoAfter) && infoAfter.value.activeOperation).toBeNull();
    expect(await readFile(join(repo.path, 'edit-me.txt'), 'utf8')).toBe('v1-amended\n');
    expect(await readFile(join(repo.path, 'after.txt'), 'utf8')).toBe('after\n');
  });

  it('skips conflicting commit during interactive rebase via skipOperation and supports --root rebase', async () => {
    const repo = await initCleanRepo();
    const baseHash = (await repo.runGit(['rev-parse', 'HEAD'])).trim();

    await repo.writeRepoFile('shared.txt', 'first\n');
    await repo.runGit(['add', 'shared.txt']);
    await repo.runGit(['commit', '-m', 'feat: create shared.txt']);

    await repo.writeRepoFile('shared.txt', 'second\n');
    await repo.runGit(['add', 'shared.txt']);
    await repo.runGit(['commit', '-m', 'feat: update shared.txt']);

    const snapshotUseCase = new GetWorkspaceSnapshotUseCase(adapter, createMemoryStore());
    const useCase = new InteractiveRebaseUseCase(adapter, snapshotUseCase);
    const planRes = await useCase.getPlan({ repoPath: repo.path, baseCommit: baseHash });
    expect(isOk(planRes)).toBe(true);
    if (!isOk(planRes)) return;

    const [createCommit, updateCommit] = planRes.value.entries;
    // Reorder updateCommit before createCommit -> causes conflict on updateCommit
    const conflictRes = await useCase.execute({
      repoPath: repo.path,
      baseCommit: baseHash,
      entries: [
        { hash: updateCommit!.hash, subject: updateCommit!.subject, action: 'pick' },
        { hash: createCommit!.hash, subject: createCommit!.subject, action: 'pick' },
      ],
    });
    expect(isErr(conflictRes) && conflictRes.error.code).toBe('CONFLICT_ERROR');

    const skipRes = await adapter.skipOperation(repo.path, 'rebase');
    expect(isOk(skipRes)).toBe(true);
    const infoAfterSkip = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(infoAfterSkip) && infoAfterSkip.value.activeOperation).toBeNull();

    // --root interactive rebase (baseCommit: null)
    const rootPlan = await useCase.getPlan({ repoPath: repo.path, baseCommit: null });
    expect(isOk(rootPlan)).toBe(true);
    if (!isOk(rootPlan)) return;
    expect(rootPlan.value.entries.length).toBeGreaterThanOrEqual(2);

    const lastIdx = rootPlan.value.entries.length - 1;
    const rootExec = await useCase.execute({
      repoPath: repo.path,
      baseCommit: null,
      entries: rootPlan.value.entries.map((e, i) =>
        i === lastIdx
          ? {
              hash: e.hash,
              subject: e.subject,
              action: 'reword',
              newMessage: 'feat: root reworded',
            }
          : { hash: e.hash, subject: e.subject, action: 'pick' },
      ),
    });
    expect(isOk(rootExec)).toBe(true);
    if (isOk(rootExec)) {
      const headRow = rootExec.value.snapshot.commitGraph.find(
        (r) => r.commit.hash === rootExec.value.snapshot.repository.headCommitHash,
      );
      expect(headRow?.commit.subject).toBe('feat: root reworded');
    }
  });
});
