import { describe, expect, it } from 'vitest';
import {
  ChangelistManager,
  DEFAULT_CHANGELIST_ID,
} from '@core/changes/domain/aggregates/ChangelistManager';
import type { FileChange } from '@core/changes/domain/entities/FileChange';
import { isErr, isOk } from '@shared/kernel/result';

const fileA: FileChange = {
  path: 'src/a.ts',
  oldPath: null,
  status: 'modified',
  staged: false,
  unstaged: true,
  insertions: 3,
  deletions: 1,
};

const fileB: FileChange = {
  path: 'src/b.ts',
  oldPath: null,
  status: 'added',
  staged: true,
  unstaged: false,
  insertions: 12,
  deletions: 0,
};

describe('ChangelistManager', () => {
  it('always initializes with Default Changelist as active', () => {
    const manager = ChangelistManager.createDefault();
    const lists = manager.list();

    expect(lists).toHaveLength(1);
    expect(lists[0]?.id).toBe(DEFAULT_CHANGELIST_ID);
    expect(lists[0]?.isDefault).toBe(true);
    expect(lists[0]?.isActive).toBe(true);
  });

  it('reconciles working tree files into Default Changelist and prunes removed paths', () => {
    const manager = ChangelistManager.createDefault();
    manager.reconcileWithWorkingTree([fileA, fileB]);
    expect(manager.list()[0]?.files.map((f) => f.path)).toEqual(['src/a.ts', 'src/b.ts']);

    manager.reconcileWithWorkingTree([fileB]);
    expect(manager.list()[0]?.files.map((f) => f.path)).toEqual(['src/b.ts']);
  });

  it('creates custom changelists and moves files exclusively between them', () => {
    const manager = ChangelistManager.createDefault();
    manager.reconcileWithWorkingTree([fileA, fileB]);

    const created = manager.createChangelist('Refactor DAG');
    expect(isOk(created)).toBe(true);
    if (!isOk(created)) return;

    const moved = manager.moveFile('src/a.ts', created.value.id);
    expect(isOk(moved)).toBe(true);

    const lists = manager.list();
    const defaultList = lists.find((l) => l.id === DEFAULT_CHANGELIST_ID)!;
    const customList = lists.find((l) => l.id === created.value.id)!;

    expect(defaultList.files.map((f) => f.path)).toEqual(['src/b.ts']);
    expect(customList.files.map((f) => f.path)).toEqual(['src/a.ts']);
  });

  it('rejects duplicate changelist names and prevents deleting Default Changelist', () => {
    const manager = ChangelistManager.createDefault();
    expect(isOk(manager.createChangelist('UI'))).toBe(true);
    expect(isErr(manager.createChangelist('ui'))).toBe(true);
    expect(isErr(manager.deleteChangelist(DEFAULT_CHANGELIST_ID))).toBe(true);
  });

  it('places newly introduced working tree files into the active changelist', () => {
    const manager = ChangelistManager.createDefault();
    const created = manager.createChangelist('Feature X');
    if (!isOk(created)) throw new Error('expected ok');

    expect(isOk(manager.setActive(created.value.id))).toBe(true);
    manager.reconcileWithWorkingTree([fileA]);

    const featureList = manager.list().find((l) => l.id === created.value.id)!;
    expect(featureList.isActive).toBe(true);
    expect(featureList.files.map((f) => f.path)).toEqual(['src/a.ts']);
  });
});
