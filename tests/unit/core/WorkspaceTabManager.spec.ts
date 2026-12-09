import { describe, expect, it } from 'vitest';
import type { WorkspaceTabRecord } from '@core/repository/domain/entities/WorkspaceTab';
import { WorkspaceTabManager } from '@core/repository/domain/services/WorkspaceTabManager';
import { DEMO_REPO_NAME, DEMO_REPO_PATH } from '@core/repository/domain/value-objects/RepoPath';
import { isErr, isOk } from '@shared/kernel/result';

const DEMO_TAB: WorkspaceTabRecord = {
  path: DEMO_REPO_PATH,
  name: DEMO_REPO_NAME,
  isDemo: true,
};

describe('WorkspaceTabManager', () => {
  it('reconciles openTabs by deduplicating canonical paths and ensuring activeRepoPath is present', () => {
    const res = WorkspaceTabManager.reconcile(
      [
        { path: '/repos/alpha/', name: 'alpha', isDemo: false },
        { path: '/repos/alpha', name: 'alpha-updated', isDemo: false },
        { path: 'C:\\Work\\Beta\\', name: 'Beta', isDemo: false },
        { path: 'C:\\Work\\Beta', name: 'Beta2', isDemo: false },
      ],
      '/repos/gamma/',
      { path: '/repos/gamma', name: 'gamma', isDemo: false },
    );

    expect(res.activeRepoPath).toBe('/repos/gamma');
    expect(res.openTabs).toEqual([
      { path: '/repos/alpha', name: 'alpha', isDemo: false },
      { path: 'C:\\Work\\Beta', name: 'Beta', isDemo: false },
      { path: '/repos/gamma', name: 'gamma', isDemo: false },
    ]);
  });

  it('falls back to Demo tab when reconciled with empty tabs and invalid active path', () => {
    const res = WorkspaceTabManager.reconcile([], '', DEMO_TAB);
    expect(res.activeRepoPath).toBe(DEMO_REPO_PATH);
    expect(res.openTabs).toEqual([DEMO_TAB]);
  });

  it('appends new tabs and deduplicates canonical matches in place without changing order', () => {
    const step1 = WorkspaceTabManager.openTab([DEMO_TAB], {
      path: '/repos/alpha',
      name: 'alpha',
      isDemo: false,
    });
    expect(step1.openTabs).toHaveLength(2);
    expect(step1.activeRepoPath).toBe('/repos/alpha');

    const step2 = WorkspaceTabManager.openTab(step1.openTabs, {
      path: '/repos/beta',
      name: 'beta',
      isDemo: false,
    });
    expect(step2.openTabs.map((t) => t.path)).toEqual([
      DEMO_REPO_PATH,
      '/repos/alpha',
      '/repos/beta',
    ]);

    const step3 = WorkspaceTabManager.openTab(step2.openTabs, {
      path: '/repos/alpha/',
      name: 'Alpha Renamed',
      isDemo: false,
    });
    expect(step3.openTabs.map((t) => t.path)).toEqual([
      DEMO_REPO_PATH,
      '/repos/alpha',
      '/repos/beta',
    ]);
    expect(step3.openTabs[1]?.name).toBe('Alpha Renamed');
    expect(step3.activeRepoPath).toBe('/repos/alpha');
  });

  it('activates an existing tab by canonical path and rejects missing tabs', () => {
    const tabs: WorkspaceTabRecord[] = [
      DEMO_TAB,
      { path: 'C:\\Work\\Repo', name: 'Repo', isDemo: false },
    ];
    const okRes = WorkspaceTabManager.activateTab(tabs, 'C:\\Work\\Repo\\');
    expect(isOk(okRes) && okRes.value).toBe('C:\\Work\\Repo');

    const errRes = WorkspaceTabManager.activateTab(tabs, '/repos/missing');
    expect(isErr(errRes) && errRes.error.code).toBe('VALIDATION_ERROR');
  });

  it('closes inactive, active, and last local tabs cleanly', () => {
    const tabs: WorkspaceTabRecord[] = [
      DEMO_TAB,
      { path: '/repos/alpha', name: 'alpha', isDemo: false },
      { path: '/repos/beta', name: 'beta', isDemo: false },
    ];

    // Closing inactive tab keeps activeRepoPath
    const closeInactive = WorkspaceTabManager.closeTab(tabs, '/repos/beta', '/repos/alpha');
    expect(isOk(closeInactive)).toBe(true);
    if (!isOk(closeInactive)) return;
    expect(closeInactive.value.activeChanged).toBe(false);
    expect(closeInactive.value.activeRepoPath).toBe('/repos/beta');
    expect(closeInactive.value.openTabs.map((t) => t.path)).toEqual([
      DEMO_REPO_PATH,
      '/repos/beta',
    ]);

    // Closing active rightmost tab activates previous tab
    const closeRightmost = WorkspaceTabManager.closeTab(
      closeInactive.value.openTabs,
      '/repos/beta',
      '/repos/beta',
    );
    expect(isOk(closeRightmost)).toBe(true);
    if (!isOk(closeRightmost)) return;
    expect(closeRightmost.value.activeChanged).toBe(true);
    expect(closeRightmost.value.activeRepoPath).toBe(DEMO_REPO_PATH);

    // Closing active middle tab activates next tab at same index
    const closeMiddle = WorkspaceTabManager.closeTab(tabs, '/repos/alpha', '/repos/alpha');
    expect(isOk(closeMiddle)).toBe(true);
    if (isOk(closeMiddle)) {
      expect(closeMiddle.value.activeChanged).toBe(true);
      expect(closeMiddle.value.activeRepoPath).toBe('/repos/beta');
    }

    // Closing last local tab falls back to Demo
    const closeLastLocal = WorkspaceTabManager.closeTab(
      [{ path: '/repos/only', name: 'only', isDemo: false }],
      '/repos/only',
      '/repos/only',
    );
    expect(isOk(closeLastLocal)).toBe(true);
    if (isOk(closeLastLocal)) {
      expect(closeLastLocal.value.activeChanged).toBe(true);
      expect(closeLastLocal.value.activeRepoPath).toBe(DEMO_REPO_PATH);
      expect(closeLastLocal.value.openTabs).toEqual([DEMO_TAB]);
    }

    // Closing sole remaining Demo tab keeps it open
    const closeSoleDemo = WorkspaceTabManager.closeTab([DEMO_TAB], DEMO_REPO_PATH, DEMO_REPO_PATH);
    expect(isOk(closeSoleDemo)).toBe(true);
    if (isOk(closeSoleDemo)) {
      expect(closeSoleDemo.value.activeChanged).toBe(false);
      expect(closeSoleDemo.value.activeRepoPath).toBe(DEMO_REPO_PATH);
      expect(closeSoleDemo.value.openTabs).toEqual([DEMO_TAB]);
    }
  });

  it('computes adjacent and indexed tab targets for keyboard navigation', () => {
    const tabs: WorkspaceTabRecord[] = [
      DEMO_TAB,
      { path: '/repos/alpha', name: 'alpha', isDemo: false },
      { path: '/repos/beta', name: 'beta', isDemo: false },
    ];

    expect(WorkspaceTabManager.getAdjacentTabPath(tabs, '/repos/beta', 'next')).toBe(
      DEMO_REPO_PATH,
    );
    expect(WorkspaceTabManager.getAdjacentTabPath(tabs, DEMO_REPO_PATH, 'prev')).toBe(
      '/repos/beta',
    );
    expect(WorkspaceTabManager.getAdjacentTabPath([DEMO_TAB], DEMO_REPO_PATH, 'next')).toBeNull();

    expect(WorkspaceTabManager.getTabPathAtIndex(tabs, 1)).toBe(DEMO_REPO_PATH);
    expect(WorkspaceTabManager.getTabPathAtIndex(tabs, 2)).toBe('/repos/alpha');
    expect(WorkspaceTabManager.getTabPathAtIndex(tabs, 9)).toBeNull();
  });
});
