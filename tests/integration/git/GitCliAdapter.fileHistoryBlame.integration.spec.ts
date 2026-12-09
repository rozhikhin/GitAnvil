import { join } from 'node:path';
import { rm } from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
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

describe('GitCliAdapter File History & Git Blame (Real Git Integration)', () => {
  const adapter = new GitCliAdapter();

  async function initCleanRepo() {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);
    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });
    return repo;
  }

  it('tracks file history across git mv renames and loads pre-rename revision diffs', async () => {
    const repo = await initCleanRepo();

    await repo.writeRepoFile('old-name.ts', 'export const step = 1;\n');
    await repo.runGit(['add', 'old-name.ts']);
    await repo.runGit(['commit', '-m', 'feat: create old-name.ts']);

    await repo.writeRepoFile(
      'old-name.ts',
      'export const step = 2;\nexport const stable = true;\n',
    );
    await repo.runGit(['add', 'old-name.ts']);
    await repo.runGit(['commit', '-m', 'feat: update old-name.ts']);

    await repo.runGit(['mv', 'old-name.ts', 'new-name.ts']);
    await repo.runGit(['commit', '-m', 'refactor: rename old-name.ts to new-name.ts']);

    await repo.writeRepoFile(
      'new-name.ts',
      'export const step = 3;\nexport const stable = true;\n',
    );
    await repo.runGit(['add', 'new-name.ts']);
    await repo.runGit(['commit', '-m', 'feat: update new-name.ts']);

    // Path traversal rejected
    const escapeHistory = await adapter.getFileHistory(repo.path, '../outside.ts');
    expect(isErr(escapeHistory) && escapeHistory.error.code).toBe('VALIDATION_ERROR');

    const historyRes = await adapter.getFileHistory(repo.path, 'new-name.ts');
    expect(isOk(historyRes)).toBe(true);
    if (!isOk(historyRes)) return;

    const entries = historyRes.value.entries;
    expect(entries).toHaveLength(4);
    expect(entries[0]?.commit.subject).toBe('feat: update new-name.ts');
    expect(entries[0]?.pathAtCommit).toBe('new-name.ts');

    expect(entries[1]?.status).toBe('renamed');
    expect(entries[1]?.previousPath).toBe('old-name.ts');
    expect(entries[1]?.pathAtCommit).toBe('new-name.ts');

    expect(entries[2]?.commit.subject).toBe('feat: update old-name.ts');
    expect(entries[2]?.pathAtCommit).toBe('old-name.ts');

    expect(entries[3]?.status).toBe('added');
    expect(entries[3]?.pathAtCommit).toBe('old-name.ts');

    // Diff for pre-rename commit using entry.pathAtCommit works accurately
    const preRenameDiff = await adapter.getFileDiff(repo.path, entries[2]!.pathAtCommit, {
      commitHash: entries[2]!.commit.hash,
    });
    expect(isOk(preRenameDiff) && preRenameDiff.value.hunks.length).toBeGreaterThan(0);
  });

  it('annotates committed and uncommitted lines via git blame --porcelain and supports historical commitHash', async () => {
    const repo = await initCleanRepo();

    await repo.writeRepoFile('blame-target.ts', 'line 1\nline 2\n');
    await repo.runGit(['add', 'blame-target.ts']);
    await repo.runGit(['commit', '-m', 'feat: initial blame lines']);
    const firstSha = (await repo.runGit(['rev-parse', 'HEAD'])).trim();

    await repo.writeRepoFile('blame-target.ts', 'line 1\nline 2 edited\nline 3\n');
    await repo.runGit(['add', 'blame-target.ts']);
    await repo.runGit(['commit', '-m', 'fix: edit line 2 and add line 3']);
    const secondSha = (await repo.runGit(['rev-parse', 'HEAD'])).trim();

    // Add uncommitted working tree line
    await repo.writeRepoFile('blame-target.ts', 'line 1\nline 2 edited\nline 3\nline 4 dirty\n');

    const blameRes = await adapter.getFileBlame(repo.path, 'blame-target.ts');
    expect(isOk(blameRes)).toBe(true);
    if (!isOk(blameRes)) return;

    const lines = blameRes.value.lines;
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatchObject({
      lineNumber: 1,
      commitHash: firstSha,
      content: 'line 1',
      isUncommitted: false,
      summary: 'feat: initial blame lines',
    });
    expect(lines[1]).toMatchObject({
      lineNumber: 2,
      commitHash: secondSha,
      content: 'line 2 edited',
      isUncommitted: false,
      summary: 'fix: edit line 2 and add line 3',
    });
    expect(lines[2]).toMatchObject({
      lineNumber: 3,
      commitHash: secondSha,
      content: 'line 3',
      isUncommitted: false,
    });
    expect(lines[3]).toMatchObject({
      lineNumber: 4,
      content: 'line 4 dirty',
      isUncommitted: true,
    });

    // Historical blame at firstSha only has 2 lines
    const historicalBlame = await adapter.getFileBlame(repo.path, 'blame-target.ts', firstSha);
    expect(isOk(historicalBlame)).toBe(true);
    if (isOk(historicalBlame)) {
      expect(historicalBlame.value.lines).toHaveLength(2);
      expect(historicalBlame.value.lines.every((l) => l.commitHash === firstSha)).toBe(true);
    }
  });
});
