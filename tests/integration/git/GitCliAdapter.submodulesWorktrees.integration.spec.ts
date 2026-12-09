import { execFile } from 'node:child_process';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GitCliAdapter } from '@infra/git/GitCliAdapter';
import { isErr, isOk } from '@shared/kernel/result';
import { createTempGitRepo } from './helpers/createTempGitRepo';

const execFileAsync = promisify(execFile);
const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  vi.unstubAllEnvs();
  while (cleanups.length > 0) {
    const fn = cleanups.pop()!;
    await fn();
  }
});

async function runGitIn(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
  });
  return stdout;
}

describe('GitCliAdapter Submodules & Worktrees (Real Git Integration)', () => {
  const adapter = new GitCliAdapter();

  it('lists, adds (new branch & detached), switches current marker, and handles dirty remove escalation for worktrees', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);
    await repo.runGit(['checkout', '--', 'README.md']);
    await rm(join(repo.path, 'notes.txt'), { force: true });

    const wtParent = await mkdtemp(join(tmpdir(), 'gitanvil-wt-parent-'));
    cleanups.push(() => rm(wtParent, { recursive: true, force: true }));
    const wtFeaturePath = join(wtParent, 'wt-feature');
    const wtDetachedPath = join(wtParent, 'wt-detached');

    const initialList = await adapter.listWorktrees(repo.path);
    expect(isOk(initialList)).toBe(true);
    if (isOk(initialList)) {
      expect(initialList.value).toHaveLength(1);
      expect(initialList.value[0]?.isMain).toBe(true);
      expect(initialList.value[0]?.isCurrent).toBe(true);
    }

    const addNewBranch = await adapter.addWorktree(repo.path, {
      path: wtFeaturePath,
      branch: 'main',
      newBranch: 'feat/wt-test',
    });
    expect(isOk(addNewBranch)).toBe(true);

    const addDetached = await adapter.addWorktree(repo.path, {
      path: wtDetachedPath,
      branch: 'HEAD',
      detach: true,
    });
    expect(isOk(addDetached)).toBe(true);

    // Listing from linked worktree marks linked worktree as isCurrent
    const listFromLinked = await adapter.listWorktrees(wtFeaturePath);
    expect(isOk(listFromLinked)).toBe(true);
    if (isOk(listFromLinked)) {
      expect(listFromLinked.value).toHaveLength(3);
      const canonicalMain = await realpath(repo.path);
      const canonicalLinked = await realpath(wtFeaturePath);
      const mainEntry = listFromLinked.value.find((w) => w.path === canonicalMain);
      const linkedEntry = listFromLinked.value.find((w) => w.path === canonicalLinked);
      const detachedEntry = listFromLinked.value.find((w) => w.isDetached);
      expect(mainEntry?.isMain).toBe(true);
      expect(mainEntry?.isCurrent).toBe(false);
      expect(linkedEntry?.isMain).toBe(false);
      expect(linkedEntry?.isCurrent).toBe(true);
      expect(linkedEntry?.branch).toBe('feat/wt-test');
      expect(detachedEntry?.isDetached).toBe(true);
    }

    // Dirty the linked worktree and test non-forced vs forced removal
    await writeFile(join(wtFeaturePath, 'dirty-wt.txt'), 'untracked content\n');
    const dirtyRemove = await adapter.removeWorktree(repo.path, {
      worktreePath: wtFeaturePath,
      force: false,
    });
    expect(isErr(dirtyRemove)).toBe(true);
    if (isErr(dirtyRemove)) {
      expect(dirtyRemove.error.code).toBe('DIRTY_WORKING_TREE');
    }

    const forcedRemove = await adapter.removeWorktree(repo.path, {
      worktreePath: wtFeaturePath,
      force: true,
    });
    expect(isOk(forcedRemove)).toBe(true);

    const cleanRemoveDetached = await adapter.removeWorktree(repo.path, {
      worktreePath: wtDetachedPath,
      force: false,
    });
    expect(isOk(cleanRemoveDetached)).toBe(true);

    const finalList = await adapter.listWorktrees(repo.path);
    expect(isOk(finalList) && finalList.value).toHaveLength(1);
  });

  it('lists uninitialized, initialized/clean, and modified submodules with real Git CLI', async () => {
    const sandbox = await mkdtemp(join(tmpdir(), 'gitanvil-submod-'));
    cleanups.push(() => rm(sandbox, { recursive: true, force: true }));

    const subUpstream = join(sandbox, 'sub-upstream');
    const superOrigin = join(sandbox, 'super-origin');
    const superClone = join(sandbox, 'super-clone');

    // Create child library repository
    await mkdtemp(join(tmpdir(), 'gitanvil-noop-')).then((d) =>
      rm(d, { recursive: true, force: true }),
    );
    await execFileAsync('git', ['init', '-b', 'main', subUpstream], {
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    });
    await runGitIn(subUpstream, ['config', 'user.name', 'Tester']);
    await runGitIn(subUpstream, ['config', 'user.email', 'tester@gitanvil.dev']);
    await runGitIn(subUpstream, ['config', 'commit.gpgsign', 'false']);
    await writeFile(join(subUpstream, 'lib.ts'), 'export const lib = 1;\n');
    await runGitIn(subUpstream, ['add', 'lib.ts']);
    await runGitIn(subUpstream, ['commit', '-m', 'feat: initial lib']);

    // Create superproject and add submodule via file:// protocol
    await execFileAsync('git', ['init', '-b', 'main', superOrigin], {
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    });
    await runGitIn(superOrigin, ['config', 'user.name', 'Tester']);
    await runGitIn(superOrigin, ['config', 'user.email', 'tester@gitanvil.dev']);
    await runGitIn(superOrigin, ['config', 'commit.gpgsign', 'false']);
    await writeFile(join(superOrigin, 'README.md'), '# Superproject\n');
    await runGitIn(superOrigin, ['add', 'README.md']);
    await runGitIn(superOrigin, ['commit', '-m', 'chore: init superproject']);
    await runGitIn(superOrigin, [
      '-c',
      'protocol.file.allow=always',
      'submodule',
      'add',
      subUpstream,
      'libs/tokens',
    ]);
    await runGitIn(superOrigin, ['commit', '-m', 'feat: add libs/tokens submodule']);

    // Clone superproject WITHOUT --recurse-submodules so submodule starts uninitialized
    await execFileAsync('git', ['clone', superOrigin, superClone], {
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    });
    await runGitIn(superClone, ['config', 'user.name', 'Tester']);
    await runGitIn(superClone, ['config', 'user.email', 'tester@gitanvil.dev']);
    await runGitIn(superClone, ['config', 'commit.gpgsign', 'false']);
    await runGitIn(superClone, ['config', 'protocol.file.allow', 'always']);

    const uninitList = await adapter.listSubmodules(superClone);
    expect(isOk(uninitList)).toBe(true);
    if (isOk(uninitList)) {
      expect(uninitList.value).toHaveLength(1);
      expect(uninitList.value[0]?.path).toBe('libs/tokens');
      expect(uninitList.value[0]?.state).toBe('uninitialized');
      expect(uninitList.value[0]?.url).toContain('sub-upstream');
    }

    const initRes = await adapter.initSubmodule(superClone, { path: 'libs/tokens' });
    expect(isOk(initRes)).toBe(true);

    // Git blocks file:// submodule transport unless enabled in the parent environment (test fixture only)
    vi.stubEnv('GIT_CONFIG_PARAMETERS', "'protocol.file.allow=always'");
    const updateRes = await adapter.updateSubmodule(superClone, {
      path: 'libs/tokens',
      init: true,
      recursive: false,
    });
    expect(isOk(updateRes)).toBe(true);

    const cleanList = await adapter.listSubmodules(superClone);
    expect(isOk(cleanList)).toBe(true);
    if (isOk(cleanList)) {
      expect(cleanList.value[0]?.state).toBe('clean');
    }

    // Advance commit inside initialized submodule checkout so status becomes '+' ('modified')
    const subCheckout = join(superClone, 'libs', 'tokens');
    await writeFile(join(subCheckout, 'lib.ts'), 'export const lib = 2;\n');
    await runGitIn(subCheckout, ['add', 'lib.ts']);
    await runGitIn(subCheckout, ['commit', '-m', 'feat: bump lib']);

    const modifiedList = await adapter.listSubmodules(superClone);
    expect(isOk(modifiedList)).toBe(true);
    if (isOk(modifiedList)) {
      expect(modifiedList.value[0]?.state).toBe('modified');
    }
  });
});
