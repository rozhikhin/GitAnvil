import { validationError, type AppError } from '@shared/kernel/errors';
import { err, isErr, ok, type Result } from '@shared/kernel/result';
import type { WorkspaceTabRecord } from '../entities/WorkspaceTab';
import { DEMO_REPO_NAME, DEMO_REPO_PATH, RepoPath } from '../value-objects/RepoPath';

export interface ReconciledWorkspaceTabs {
  readonly openTabs: readonly WorkspaceTabRecord[];
  readonly activeRepoPath: string;
}

export interface CloseWorkspaceTabResult extends ReconciledWorkspaceTabs {
  readonly activeChanged: boolean;
}

const DEFAULT_DEMO_TAB: WorkspaceTabRecord = {
  path: DEMO_REPO_PATH,
  name: DEMO_REPO_NAME,
  isDemo: true,
};

/**
 * Pure domain service governing multi-tab repository lifecycle, canonical path deduplication,
 * fallback invariants, and keyboard navigation ordering.
 */
export class WorkspaceTabManager {
  static canonicalPath(rawPath: string): Result<string, AppError> {
    const parsed = RepoPath.create(rawPath);
    if (isErr(parsed)) {
      return parsed;
    }
    return ok(parsed.value.value);
  }

  static reconcile(
    rawTabs: readonly WorkspaceTabRecord[],
    rawActivePath: string,
    fallbackTab: WorkspaceTabRecord = DEFAULT_DEMO_TAB,
  ): ReconciledWorkspaceTabs {
    const deduped: WorkspaceTabRecord[] = [];
    const seen = new Set<string>();

    for (const tab of rawTabs) {
      const canonical = this.canonicalPath(tab.path);
      if (isErr(canonical)) continue;
      const path = canonical.value;
      if (seen.has(path)) continue;
      seen.add(path);
      deduped.push({
        path,
        name: tab.name.trim() || path,
        isDemo: tab.isDemo || path.startsWith('demo://'),
      });
    }

    const activeRes = this.canonicalPath(rawActivePath);
    if (!isErr(activeRes)) {
      const activePath = activeRes.value;
      if (!seen.has(activePath)) {
        const fallbackCanonical = this.canonicalPath(fallbackTab.path);
        const activeName =
          !isErr(fallbackCanonical) && fallbackCanonical.value === activePath
            ? fallbackTab.name
            : (RepoPath.create(activePath) as { ok: true; value: RepoPath }).value.basename;
        deduped.push({
          path: activePath,
          name: activeName,
          isDemo: activePath.startsWith('demo://'),
        });
        seen.add(activePath);
      }
      return {
        openTabs: deduped,
        activeRepoPath: activePath,
      };
    }

    if (deduped.length > 0 && deduped[0]) {
      return {
        openTabs: deduped,
        activeRepoPath: deduped[0].path,
      };
    }

    const fallbackCanonical = this.canonicalPath(fallbackTab.path);
    const normalizedFallback: WorkspaceTabRecord = isErr(fallbackCanonical)
      ? DEFAULT_DEMO_TAB
      : {
          path: fallbackCanonical.value,
          name: fallbackTab.name.trim() || fallbackCanonical.value,
          isDemo: fallbackTab.isDemo || fallbackCanonical.value.startsWith('demo://'),
        };

    return {
      openTabs: [normalizedFallback],
      activeRepoPath: normalizedFallback.path,
    };
  }

  static openTab(
    currentTabs: readonly WorkspaceTabRecord[],
    incoming: WorkspaceTabRecord,
  ): ReconciledWorkspaceTabs {
    const reconciled = this.reconcile(currentTabs, currentTabs[0]?.path ?? incoming.path, incoming);
    const canonical = this.canonicalPath(incoming.path);
    if (isErr(canonical)) {
      return reconciled;
    }

    const targetPath = canonical.value;
    const normalizedRecord: WorkspaceTabRecord = {
      path: targetPath,
      name: incoming.name.trim() || targetPath,
      isDemo: incoming.isDemo || targetPath.startsWith('demo://'),
    };

    const existingIndex = reconciled.openTabs.findIndex((t) => t.path === targetPath);
    if (existingIndex !== -1) {
      const nextTabs = reconciled.openTabs.map((t, idx) =>
        idx === existingIndex ? normalizedRecord : t,
      );
      return {
        openTabs: nextTabs,
        activeRepoPath: targetPath,
      };
    }

    return {
      openTabs: [...reconciled.openTabs, normalizedRecord],
      activeRepoPath: targetPath,
    };
  }

  static activateTab(
    currentTabs: readonly WorkspaceTabRecord[],
    rawTargetPath: string,
  ): Result<string, AppError> {
    const canonical = this.canonicalPath(rawTargetPath);
    if (isErr(canonical)) {
      return canonical;
    }

    const match = currentTabs.find((t) => {
      const c = this.canonicalPath(t.path);
      return !isErr(c) && c.value === canonical.value;
    });

    if (!match) {
      return err(validationError(`Repository tab is not open: ${canonical.value}`));
    }

    return ok(canonical.value);
  }

  static closeTab(
    currentTabs: readonly WorkspaceTabRecord[],
    rawActivePath: string,
    rawTargetPath: string,
  ): Result<CloseWorkspaceTabResult, AppError> {
    const canonicalTarget = this.canonicalPath(rawTargetPath);
    if (isErr(canonicalTarget)) {
      return canonicalTarget;
    }

    const reconciled = this.reconcile(currentTabs, rawActivePath);
    const targetPath = canonicalTarget.value;
    const targetIndex = reconciled.openTabs.findIndex((t) => t.path === targetPath);

    if (targetIndex === -1) {
      return err(validationError(`Repository tab is not open: ${targetPath}`));
    }

    // Keep sole Demo tab open so the workbench is never empty
    if (reconciled.openTabs.length === 1 && reconciled.openTabs[0]?.path === DEMO_REPO_PATH) {
      return ok({
        openTabs: reconciled.openTabs,
        activeRepoPath: DEMO_REPO_PATH,
        activeChanged: false,
      });
    }

    const remaining = reconciled.openTabs.filter((_, idx) => idx !== targetIndex);
    if (remaining.length === 0) {
      return ok({
        openTabs: [DEFAULT_DEMO_TAB],
        activeRepoPath: DEMO_REPO_PATH,
        activeChanged: true,
      });
    }

    if (reconciled.activeRepoPath !== targetPath) {
      return ok({
        openTabs: remaining,
        activeRepoPath: reconciled.activeRepoPath,
        activeChanged: false,
      });
    }

    const nextActiveIndex = Math.min(targetIndex, remaining.length - 1);
    const nextActive = remaining[nextActiveIndex] ?? DEFAULT_DEMO_TAB;

    return ok({
      openTabs: remaining,
      activeRepoPath: nextActive.path,
      activeChanged: true,
    });
  }

  static getAdjacentTabPath(
    tabs: readonly WorkspaceTabRecord[],
    activeRepoPath: string,
    direction: 'next' | 'prev',
  ): string | null {
    if (tabs.length <= 1) return null;
    const currentIndex = tabs.findIndex((t) => t.path === activeRepoPath);
    if (currentIndex === -1) {
      return tabs[0]?.path ?? null;
    }
    const offset = direction === 'next' ? 1 : -1;
    const nextIndex = (currentIndex + offset + tabs.length) % tabs.length;
    return tabs[nextIndex]?.path ?? null;
  }

  static getTabPathAtIndex(
    tabs: readonly WorkspaceTabRecord[],
    oneBasedIndex: number,
  ): string | null {
    if (!Number.isInteger(oneBasedIndex) || oneBasedIndex < 1) {
      return null;
    }
    return tabs[oneBasedIndex - 1]?.path ?? null;
  }
}
