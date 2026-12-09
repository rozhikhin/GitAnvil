import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createAppContainer } from '@main/container';
import { isErr, isOk } from '@shared/kernel/result';
import { createTempGitRepo } from '../git/helpers/createTempGitRepo';

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const fn = cleanups.pop()!;
    await fn();
  }
});

describe('Main Composition Root (createAppContainer)', () => {
  it('boots Demo Workspace, manages changelists (create/move/setActive/delete), and persists theme', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.1.0');

    const initRes = await container.getInitialState();
    expect(isOk(initRes)).toBe(true);
    if (!isOk(initRes)) return;

    expect(initRes.value.activeRepoPath).toBe('demo://gitanvil');
    expect(initRes.value.snapshot.changelists.length).toBeGreaterThanOrEqual(2);

    const created = await container.createChangelist('demo://gitanvil', 'Phase 1 Polish');
    expect(isOk(created)).toBe(true);
    if (!isOk(created)) return;

    const newList = created.value.find((cl) => cl.name === 'Phase 1 Polish')!;
    const moved = await container.moveFileToChangelist(
      'demo://gitanvil',
      'src/renderer/features/diff/DiffViewer.tsx',
      newList.id,
    );
    expect(isOk(moved)).toBe(true);
    if (isOk(moved)) {
      expect(moved.value.find((cl) => cl.id === newList.id)?.files.map((f) => f.path)).toContain(
        'src/renderer/features/diff/DiffViewer.tsx',
      );
    }

    const deleted = await container.deleteChangelist('demo://gitanvil', newList.id);
    expect(isOk(deleted)).toBe(true);
    if (isOk(deleted)) {
      expect(deleted.value.some((cl) => cl.id === newList.id)).toBe(false);
    }

    const themeRes = await container.setTheme('light');
    expect(isOk(themeRes) && themeRes.value).toBe('light');
  });

  it('opens a real local Git repository, inspects diffs, commits changes, and switches back to Demo', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'gitanvil-container-real-'));
    cleanups.push(() => rm(tempDir, { recursive: true, force: true }));

    const repo = await createTempGitRepo();
    cleanups.push(repo.cleanup);

    const container = createAppContainer(join(tempDir, 'workspace.json'), '0.1.0');

    const openRes = await container.openRepository(repo.path);
    expect(isOk(openRes)).toBe(true);
    if (!isOk(openRes)) return;
    expect(openRes.value.repository.isDemo).toBe(false);
    expect(openRes.value.repository.currentBranch).toBe('main');

    const diffRes = await container.getFileDiff({ repoPath: repo.path, filePath: 'README.md' });
    expect(isOk(diffRes) && diffRes.value.additions).toBe(2);

    const commitRes = await container.commitChanges({
      repoPath: repo.path,
      message: 'docs: commit from container test',
      paths: ['README.md'],
    });
    expect(isOk(commitRes)).toBe(true);
    if (isOk(commitRes)) {
      expect(commitRes.value.snapshot.commitGraph[0]?.commit.subject).toBe(
        'docs: commit from container test',
      );
    }

    const demoRes = await container.switchToDemo();
    expect(isOk(demoRes) && demoRes.value.repository.isDemo).toBe(true);

    const badRepo = await container.openRepository(tempDir);
    expect(isErr(badRepo)).toBe(true);
  });
});
