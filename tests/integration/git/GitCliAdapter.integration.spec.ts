import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { GetCommitLogUseCase } from '@core/history/application/GetCommitLogUseCase';
import { GitCliAdapter } from '@infra/git/GitCliAdapter';
import { isErr, isOk } from '@shared/kernel/result';
import { createTempGitRepo, type TempGitRepo } from './helpers/createTempGitRepo';

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop()!;
    await fn();
  }
});

describe('GitCliAdapter (Real Git Integration)', () => {
  const adapter = new GitCliAdapter();

  it('rejects non-git directories with NOT_A_GIT_REPOSITORY', async () => {
    const plainDir = await mkdtemp(join(tmpdir(), 'gitanvil-nongit-'));
    cleanups.push(() => rm(plainDir, { recursive: true, force: true }));

    const res = await adapter.isValidRepository(plainDir);
    expect(isErr(res)).toBe(true);
    if (isErr(res)) {
      expect(res.error.code).toBe('NOT_A_GIT_REPOSITORY');
    }
  });

  it('reads info, branches, tags, log, commit details, status, diffs, and commits safely', async () => {
    const repo: TempGitRepo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const infoRes = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(infoRes)).toBe(true);
    if (isOk(infoRes)) {
      expect(infoRes.value.currentBranch).toBe('main');
      expect(infoRes.value.isDemo).toBe(false);
    }

    const branchesRes = await adapter.getBranches(repo.path);
    expect(isOk(branchesRes)).toBe(true);
    if (isOk(branchesRes)) {
      expect(branchesRes.value.map((b) => b.name)).toContain('main');
      expect(branchesRes.value.map((b) => b.name)).toContain('feature/alpha');
    }

    const tagsRes = await adapter.getTags(repo.path);
    expect(isOk(tagsRes)).toBe(true);
    if (isOk(tagsRes)) {
      expect(tagsRes.value.map((t) => t.name)).toContain('v0.1.0');
    }

    const logRes = await adapter.getCommitLog(repo.path);
    expect(isOk(logRes)).toBe(true);
    if (isOk(logRes)) {
      expect(logRes.value.length).toBeGreaterThanOrEqual(3);
      expect(logRes.value[0]?.subject).toBe('Merge feature/alpha into main');
      expect(logRes.value[0]?.parentHashes).toHaveLength(2);

      const detailsRes = await adapter.getCommitDetails(repo.path, logRes.value[1]!.hash);
      expect(isOk(detailsRes)).toBe(true);
      if (isOk(detailsRes)) {
        expect(detailsRes.value.changedFiles.map((f) => f.path)).toContain('alpha.ts');
      }
    }

    const changesRes = await adapter.getWorkingTreeChanges(repo.path);
    expect(isOk(changesRes)).toBe(true);
    if (isOk(changesRes)) {
      const paths = changesRes.value.map((c) => c.path);
      expect(paths).toContain('README.md');
      expect(paths).toContain('notes.txt');
    }

    const modDiff = await adapter.getFileDiff(repo.path, 'README.md');
    expect(isOk(modDiff)).toBe(true);
    if (isOk(modDiff)) {
      expect(modDiff.value.additions).toBe(2);
      expect(modDiff.value.deletions).toBe(1);
    }

    const untrackedDiff = await adapter.getFileDiff(repo.path, 'notes.txt');
    expect(isOk(untrackedDiff)).toBe(true);
    if (isOk(untrackedDiff)) {
      expect(untrackedDiff.value.status).toBe('untracked');
      expect(untrackedDiff.value.additions).toBe(1);
    }

    // Commit modified README.md and verify it appears at HEAD
    const commitRes = await adapter.commitChanges(repo.path, {
      message: 'docs: update README from integration test',
      paths: ['README.md'],
    });
    expect(isOk(commitRes)).toBe(true);

    const updatedLog = await adapter.getCommitLog(repo.path);
    expect(isOk(updatedLog) && updatedLog.value[0]?.subject).toBe(
      'docs: update README from integration test',
    );
  });

  it('safely handles filenames and commit messages containing shell metacharacters without injection', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const weirdFile = 'weird ; $(echo pwned).txt';
    await repo.writeRepoFile(weirdFile, 'safe content\n');

    const commitRes = await adapter.commitChanges(repo.path, {
      message: 'test: message with $(whoami) & ; `id`',
      paths: [weirdFile],
    });
    expect(isOk(commitRes)).toBe(true);

    const logRes = await adapter.getCommitLog(repo.path);
    expect(isOk(logRes) && logRes.value[0]?.subject).toBe('test: message with $(whoami) & ; `id`');
  });

  it('handles UTF-8/Cyrillic untracked filenames, binary untracked files, and rejects path traversal', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const cyrillicFile = 'заметки-кириллица.txt';
    await repo.writeRepoFile(cyrillicFile, 'Первая строка\r\nВторая строка\r\n');
    await repo.writeRepoFile('sample.bin', Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x0d]));

    const changesRes = await adapter.getWorkingTreeChanges(repo.path);
    expect(isOk(changesRes)).toBe(true);
    if (isOk(changesRes)) {
      expect(changesRes.value.map((f) => f.path)).toContain(cyrillicFile);
      expect(changesRes.value.map((f) => f.path)).toContain('sample.bin');
    }

    const textDiff = await adapter.getFileDiff(repo.path, cyrillicFile);
    expect(isOk(textDiff)).toBe(true);
    if (isOk(textDiff)) {
      expect(textDiff.value.status).toBe('untracked');
      expect(textDiff.value.isBinary).toBe(false);
      expect(textDiff.value.additions).toBe(2);
      expect(textDiff.value.hunks[0]?.lines.map((l) => l.content)).toEqual([
        'Первая строка',
        'Вторая строка',
      ]);
    }

    const binDiff = await adapter.getFileDiff(repo.path, 'sample.bin');
    expect(isOk(binDiff)).toBe(true);
    if (isOk(binDiff)) {
      expect(binDiff.value.status).toBe('untracked');
      expect(binDiff.value.isBinary).toBe(true);
      expect(binDiff.value.hunks).toEqual([]);
    }

    const traversal = await adapter.getFileDiff(repo.path, '../../etc/passwd');
    expect(isErr(traversal)).toBe(true);
    if (isErr(traversal)) {
      expect(traversal.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('paginates real Git commit logs with skip/limit and maintains DAG continuity across pages', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    // Create 13 additional commits (plus initial commits in createTempGitRepo -> 15+ commits)
    for (let i = 1; i <= 10; i++) {
      await repo.writeRepoFile(`file-${i}.txt`, `line ${i}\n`);
      await adapter.commitChanges(repo.path, {
        message: `chore: commit ${i}`,
        paths: [`file-${i}.txt`],
      });
    }
    await repo.runGit(['checkout', '-b', 'feat/branch-page']);
    await repo.writeRepoFile('branch.txt', 'branch\n');
    await adapter.commitChanges(repo.path, {
      message: 'feat: branch commit',
      paths: ['branch.txt'],
    });
    await repo.runGit(['checkout', 'main']);
    await repo.writeRepoFile('main-after.txt', 'main\n');
    await adapter.commitChanges(repo.path, {
      message: 'chore: main commit',
      paths: ['main-after.txt'],
    });
    await repo.runGit(['merge', '--no-ff', 'feat/branch-page', '-m', 'merge: feat/branch-page']);

    const fullLog = await adapter.getCommitLog(repo.path, { limit: 100 });
    expect(isOk(fullLog)).toBe(true);
    if (!isOk(fullLog)) return;
    const total = fullLog.value.length;
    expect(total).toBeGreaterThanOrEqual(15);

    const logUseCase = new GetCommitLogUseCase(adapter);
    const allPagedRows = [];
    let cursor = null;
    let skip = 0;
    let pageCount = 0;

    while (true) {
      const pageRes = await logUseCase.executePage(repo.path, { skip, limit: 6 }, cursor);
      expect(isOk(pageRes)).toBe(true);
      if (!isOk(pageRes)) break;
      pageCount++;
      allPagedRows.push(...pageRes.value.rows);
      cursor = pageRes.value.cursor;
      skip = pageRes.value.nextSkip;
      if (!pageRes.value.hasMore) break;
    }

    expect(pageCount).toBeGreaterThanOrEqual(3);
    expect(allPagedRows.map((r) => r.commit.hash)).toEqual(fullLog.value.map((c) => c.hash));
    // Verify no duplicate commit hashes and continuous incoming edges past tip
    expect(new Set(allPagedRows.map((r) => r.commit.hash)).size).toBe(total);
    expect(allPagedRows[6]?.hasIncomingEdge).toBe(true);
  });
});
