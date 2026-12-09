import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import type { RemoteProgressEvent } from '@core/repository/domain/ports/GitRepositoryPort';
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

async function runGitIn(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
  });
  return stdout;
}

describe('GitCliAdapter Remote Sync (Real Git Integration)', () => {
  const adapter = new GitCliAdapter();

  it('pushes with upstream, fetches updates, pulls with ff-only/merge/rebase, and handles NON_FAST_FORWARD', async () => {
    const bareDir = await mkdtemp(join(tmpdir(), 'gitanvil-remote-bare-'));
    const clone1 = await mkdtemp(join(tmpdir(), 'gitanvil-remote-c1-'));
    const clone2 = await mkdtemp(join(tmpdir(), 'gitanvil-remote-c2-'));
    cleanups.push(
      () => rm(bareDir, { recursive: true, force: true }),
      () => rm(clone1, { recursive: true, force: true }),
      () => rm(clone2, { recursive: true, force: true }),
    );

    await execFileAsync('git', ['init', '--bare', '-b', 'main', bareDir]);
    await runGitIn(clone1, ['init', '-b', 'main']);
    await runGitIn(clone1, ['config', 'user.name', 'Clone One']);
    await runGitIn(clone1, ['config', 'user.email', 'one@gitanvil.dev']);
    await runGitIn(clone1, ['config', 'commit.gpgsign', 'false']);
    await writeFile(join(clone1, 'README.md'), '# Remote Sync\n');
    await runGitIn(clone1, ['add', 'README.md']);
    await runGitIn(clone1, ['commit', '-m', 'chore: initial commit']);
    await runGitIn(clone1, ['remote', 'add', 'origin', bareDir]);

    // Repository info lists origin
    const infoInit = await adapter.getRepositoryInfo(clone1);
    expect(isOk(infoInit) && infoInit.value.remotes).toEqual(['origin']);

    // Initial push with setUpstream
    const progressEvents: RemoteProgressEvent[] = [];
    const initialPush = await adapter.push(clone1, { setUpstream: true }, (ev) =>
      progressEvents.push(ev),
    );
    expect(isOk(initialPush)).toBe(true);
    expect(progressEvents.some((e) => e.operation === 'push' && e.finished)).toBe(true);

    // Clone into clone2 and make a new commit + push
    await execFileAsync('git', ['clone', bareDir, clone2]);
    await runGitIn(clone2, ['config', 'user.name', 'Clone Two']);
    await runGitIn(clone2, ['config', 'user.email', 'two@gitanvil.dev']);
    await runGitIn(clone2, ['config', 'commit.gpgsign', 'false']);
    await writeFile(join(clone2, 'from-clone2.txt'), 'clone 2\n');
    await runGitIn(clone2, ['add', 'from-clone2.txt']);
    await runGitIn(clone2, ['commit', '-m', 'feat: commit from clone 2']);
    await runGitIn(clone2, ['push', 'origin', 'main']);

    // Fetch in clone1 discovers behind === 1
    const fetchEvents: RemoteProgressEvent[] = [];
    const fetchRes = await adapter.fetch(clone1, { prune: true }, (ev) => fetchEvents.push(ev));
    expect(isOk(fetchRes)).toBe(true);
    expect(fetchEvents.some((e) => e.operation === 'fetch' && e.finished)).toBe(true);
    const infoBehind = await adapter.getRepositoryInfo(clone1);
    expect(isOk(infoBehind) && infoBehind.value.behind).toBe(1);

    // Pull with ff-only updates clone1 to behind === 0
    const pullFf = await adapter.pull(clone1, { strategy: 'ff-only' });
    expect(isOk(pullFf)).toBe(true);
    const infoSynced = await adapter.getRepositoryInfo(clone1);
    expect(isOk(infoSynced) && infoSynced.value.behind).toBe(0);

    // Create divergence: clone2 pushes another commit, clone1 commits locally on different file
    await writeFile(join(clone2, 'c2-extra.txt'), 'extra 2\n');
    await runGitIn(clone2, ['add', 'c2-extra.txt']);
    await runGitIn(clone2, ['commit', '-m', 'feat: second commit from clone 2']);
    await runGitIn(clone2, ['push', 'origin', 'main']);

    await writeFile(join(clone1, 'c1-local.txt'), 'local 1\n');
    await runGitIn(clone1, ['add', 'c1-local.txt']);
    await runGitIn(clone1, ['commit', '-m', 'feat: local commit on clone 1']);

    // Pushing clone1 without pulling fails with NON_FAST_FORWARD
    const rejectedPush = await adapter.push(clone1, {});
    expect(isErr(rejectedPush) && rejectedPush.error.code).toBe('NON_FAST_FORWARD');

    // Pull with rebase integrates clone2's commit linearly, then push succeeds
    const pullRebase = await adapter.pull(clone1, { strategy: 'rebase' });
    expect(isOk(pullRebase)).toBe(true);
    const pushAfterRebase = await adapter.push(clone1, {});
    expect(isOk(pushAfterRebase)).toBe(true);
    const finalInfo = await adapter.getRepositoryInfo(clone1);
    expect(isOk(finalInfo) && finalInfo.value.ahead).toBe(0);
    expect(isOk(finalInfo) && finalInfo.value.behind).toBe(0);
  });

  it('reports REMOTE_NOT_CONFIGURED when repository has no remotes', async () => {
    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const info = await adapter.getRepositoryInfo(repo.path);
    expect(isOk(info) && info.value.remotes).toEqual([]);

    const pullRes = await adapter.pull(repo.path, { strategy: 'merge' });
    expect(isErr(pullRes) && pullRes.error.code).toBe('REMOTE_NOT_CONFIGURED');
  });
});
