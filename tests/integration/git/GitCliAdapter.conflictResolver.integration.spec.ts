import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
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

describe('GitCliAdapter Merge Conflict Resolver (Real Git Integration)', () => {
  const adapter = new GitCliAdapter();

  async function initCleanRepo() {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);
    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });
    return repo;
  }

  it('inspects :1:/:2:/:3: stages, resolves 3-way merge conflict with CRLF preservation, and continues merge', async () => {
    const repo = await initCleanRepo();

    // Base commit with CRLF
    await repo.writeRepoFile(
      'config.ts',
      'export const mode = "base";\r\nexport const port = 3000;\r\n',
    );
    await repo.runGit(['add', 'config.ts']);
    await repo.runGit(['commit', '-m', 'chore: add base config']);

    await repo.runGit(['checkout', '-b', 'feat/theirs']);
    await repo.writeRepoFile(
      'config.ts',
      'export const mode = "theirs";\r\nexport const port = 3000;\r\n',
    );
    await repo.runGit(['add', 'config.ts']);
    await repo.runGit(['commit', '-m', 'feat: update mode to theirs']);

    await repo.runGit(['checkout', 'main']);
    await repo.writeRepoFile(
      'config.ts',
      'export const mode = "ours";\r\nexport const port = 3000;\r\n',
    );
    await repo.runGit(['add', 'config.ts']);
    await repo.runGit(['commit', '-m', 'feat: update mode to ours']);

    // Merge -> CONFLICT_ERROR
    const mergeRes = await adapter.mergeBranch(repo.path, { sourceBranch: 'feat/theirs' });
    expect(isErr(mergeRes) && mergeRes.error.code).toBe('CONFLICT_ERROR');

    // Path traversal rejected
    const escapeRes = await adapter.getConflictDetails(repo.path, '../outside.txt');
    expect(isErr(escapeRes) && escapeRes.error.code).toBe('VALIDATION_ERROR');

    // Inspect conflict details
    const detailsRes = await adapter.getConflictDetails(repo.path, 'config.ts');
    expect(isOk(detailsRes)).toBe(true);
    if (!isOk(detailsRes)) return;

    expect(detailsRes.value.kind).toBe('content');
    expect(detailsRes.value.isBinary).toBe(false);
    expect(detailsRes.value.eol).toBe('\r\n');
    expect(detailsRes.value.baseContent).toContain('"base"');
    expect(detailsRes.value.oursContent).toContain('"ours"');
    expect(detailsRes.value.theirsContent).toContain('"theirs"');
    expect(detailsRes.value.segments.some((s) => s.kind === 'conflict')).toBe(true);

    // Resolve content and preserve CRLF
    const resolveRes = await adapter.resolveConflict(repo.path, {
      filePath: 'config.ts',
      resolutionMode: 'content',
      resolvedContent: 'export const mode = "resolved";\nexport const port = 3000;\n',
    });
    expect(isOk(resolveRes)).toBe(true);

    const writtenDisk = await readFile(join(repo.path, 'config.ts'), 'utf8');
    expect(writtenDisk).toBe('export const mode = "resolved";\r\nexport const port = 3000;\r\n');

    // Continue merge
    const contRes = await adapter.continueOperation(repo.path, 'merge');
    expect(isOk(contRes)).toBe(true);

    const infoAfter = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(infoAfter) && infoAfter.value.activeOperation).toBeNull();
  });

  it('resolves multi-step rebase conflict and completes rebase with continueOperation', async () => {
    const repo = await initCleanRepo();

    await repo.writeRepoFile('app.txt', 'v0\n');
    await repo.runGit(['add', 'app.txt']);
    await repo.runGit(['commit', '-m', 'base app.txt']);

    await repo.runGit(['checkout', '-b', 'feat/rebase-work']);
    await repo.writeRepoFile('app.txt', 'feat-v1\n');
    await repo.runGit(['add', 'app.txt']);
    await repo.runGit(['commit', '-m', 'feat: step 1']);

    await repo.writeRepoFile('extra.txt', 'extra\n');
    await repo.runGit(['add', 'extra.txt']);
    await repo.runGit(['commit', '-m', 'feat: step 2']);

    await repo.runGit(['checkout', 'main']);
    await repo.writeRepoFile('app.txt', 'main-v1\n');
    await repo.runGit(['add', 'app.txt']);
    await repo.runGit(['commit', '-m', 'main: update app.txt']);

    await repo.runGit(['checkout', 'feat/rebase-work']);
    const rebaseRes = await adapter.rebaseBranch(repo.path, { ontoBranch: 'main' });
    expect(isErr(rebaseRes) && rebaseRes.error.code).toBe('CONFLICT_ERROR');

    const detailsRes = await adapter.getConflictDetails(repo.path, 'app.txt');
    expect(isOk(detailsRes)).toBe(true);

    const resolveRes = await adapter.resolveConflict(repo.path, {
      filePath: 'app.txt',
      resolutionMode: 'content',
      resolvedContent: 'main-v1 + feat-v1\n',
    });
    expect(isOk(resolveRes)).toBe(true);

    const contRes = await adapter.continueOperation(repo.path, 'rebase');
    expect(isOk(contRes)).toBe(true);

    const infoAfter = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(infoAfter) && infoAfter.value.activeOperation).toBeNull();
    const extraDisk = await readFile(join(repo.path, 'extra.txt'), 'utf8');
    expect(extraDisk).toBe('extra\n');
  });

  it('resolves cherry-pick conflict and completes cherry-pick with continueOperation', async () => {
    const repo = await initCleanRepo();

    await repo.writeRepoFile('notes.md', 'initial\n');
    await repo.runGit(['add', 'notes.md']);
    await repo.runGit(['commit', '-m', 'add notes.md']);

    await repo.runGit(['checkout', '-b', 'feat/pick-src']);
    await repo.writeRepoFile('notes.md', 'from-pick-branch\n');
    await repo.runGit(['add', 'notes.md']);
    await repo.runGit(['commit', '-m', 'feat: edit notes on branch']);
    const pickSha = (await repo.runGit(['rev-parse', 'HEAD'])).trim();

    await repo.runGit(['checkout', 'main']);
    await repo.writeRepoFile('notes.md', 'from-main\n');
    await repo.runGit(['add', 'notes.md']);
    await repo.runGit(['commit', '-m', 'main: edit notes']);

    const pickRes = await adapter.cherryPickCommit(repo.path, { commitHash: pickSha });
    expect(isErr(pickRes) && pickRes.error.code).toBe('CONFLICT_ERROR');

    const resolveRes = await adapter.resolveConflict(repo.path, {
      filePath: 'notes.md',
      resolutionMode: 'content',
      resolvedContent: 'from-main\nfrom-pick-branch\n',
    });
    expect(isOk(resolveRes)).toBe(true);

    const contRes = await adapter.continueOperation(repo.path, 'cherry-pick');
    expect(isOk(contRes)).toBe(true);

    const infoAfter = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(infoAfter) && infoAfter.value.activeOperation).toBeNull();
  });

  it('detects and resolves modify/delete (deleted-by-them) and binary conflicts', async () => {
    const repo = await initCleanRepo();

    // Base files: text file for delete conflict + binary file with NUL bytes
    await repo.writeRepoFile('legacy.txt', 'legacy content\n');
    await repo.writeRepoFile('logo.bin', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));
    await repo.runGit(['add', 'legacy.txt', 'logo.bin']);
    await repo.runGit(['commit', '-m', 'add legacy and logo.bin']);

    await repo.runGit(['checkout', '-b', 'feat/cleanup']);
    await repo.runGit(['rm', 'legacy.txt']);
    await repo.writeRepoFile('logo.bin', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x02]));
    await repo.runGit(['add', 'logo.bin']);
    await repo.runGit(['commit', '-m', 'feat: remove legacy and update logo']);

    await repo.runGit(['checkout', 'main']);
    await repo.writeRepoFile('legacy.txt', 'legacy modified on main\n');
    await repo.writeRepoFile('logo.bin', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x03]));
    await repo.runGit(['add', 'legacy.txt', 'logo.bin']);
    await repo.runGit(['commit', '-m', 'main: modify legacy and logo']);

    const mergeRes = await adapter.mergeBranch(repo.path, { sourceBranch: 'feat/cleanup' });
    expect(isErr(mergeRes) && mergeRes.error.code).toBe('CONFLICT_ERROR');

    // Inspect modify/delete conflict
    const legacyDetails = await adapter.getConflictDetails(repo.path, 'legacy.txt');
    expect(isOk(legacyDetails)).toBe(true);
    if (isOk(legacyDetails)) {
      expect(legacyDetails.value.kind).toBe('deleted-by-them');
      expect(legacyDetails.value.isBinary).toBe(false);
    }

    // Inspect binary conflict
    const binDetails = await adapter.getConflictDetails(repo.path, 'logo.bin');
    expect(isOk(binDetails)).toBe(true);
    if (isOk(binDetails)) {
      expect(binDetails.value.kind).toBe('binary');
      expect(binDetails.value.isBinary).toBe(true);
    }

    // Resolve legacy.txt by deleting and logo.bin by choosing theirs
    const delLegacy = await adapter.resolveConflict(repo.path, {
      filePath: 'legacy.txt',
      resolutionMode: 'delete',
    });
    expect(isOk(delLegacy)).toBe(true);

    const resolveBin = await adapter.resolveConflict(repo.path, {
      filePath: 'logo.bin',
      resolutionMode: 'theirs',
    });
    expect(isOk(resolveBin)).toBe(true);

    const contRes = await adapter.continueOperation(repo.path, 'merge');
    expect(isOk(contRes)).toBe(true);

    const binDisk = await readFile(join(repo.path, 'logo.bin'));
    expect(Array.from(binDisk)).toEqual([0x89, 0x50, 0x4e, 0x47, 0x00, 0x02]);
  });
});
