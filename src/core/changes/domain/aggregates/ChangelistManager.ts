import { validationError, type AppError } from '@shared/kernel/errors';
import { err, ok, type Result } from '@shared/kernel/result';
import type { FileChange } from '../entities/FileChange';

export const DEFAULT_CHANGELIST_ID = 'default';
export const DEFAULT_CHANGELIST_NAME = 'Default Changelist';

export interface Changelist {
  readonly id: string;
  readonly name: string;
  readonly isDefault: boolean;
  readonly isActive: boolean;
  readonly comment: string;
  readonly files: readonly FileChange[];
}

export interface PersistedChangelistEntry {
  readonly id: string;
  readonly name: string;
  readonly comment: string;
  readonly filePaths: readonly string[];
}

export interface PersistedChangelistState {
  readonly activeChangelistId: string;
  readonly changelists: readonly PersistedChangelistEntry[];
}

interface MutableChangelist {
  id: string;
  name: string;
  isDefault: boolean;
  comment: string;
  filePaths: string[];
}

/**
 * Aggregate managing working-tree Changelists for a repository's changes.
 */
export class ChangelistManager {
  private activeId: string;
  private readonly lists: MutableChangelist[];
  private filesByPath = new Map<string, FileChange>();

  private constructor(lists: MutableChangelist[], activeId: string) {
    this.lists = lists;
    this.activeId = activeId;
  }

  static createDefault(): ChangelistManager {
    return new ChangelistManager(
      [
        {
          id: DEFAULT_CHANGELIST_ID,
          name: DEFAULT_CHANGELIST_NAME,
          isDefault: true,
          comment: '',
          filePaths: [],
        },
      ],
      DEFAULT_CHANGELIST_ID,
    );
  }

  static restore(persisted: PersistedChangelistState | null): ChangelistManager {
    if (!persisted || persisted.changelists.length === 0) {
      return ChangelistManager.createDefault();
    }

    const seenIds = new Set<string>();
    const lists: MutableChangelist[] = [];

    for (const entry of persisted.changelists) {
      if (seenIds.has(entry.id)) continue;
      seenIds.add(entry.id);
      lists.push({
        id: entry.id,
        name: entry.id === DEFAULT_CHANGELIST_ID ? DEFAULT_CHANGELIST_NAME : entry.name,
        isDefault: entry.id === DEFAULT_CHANGELIST_ID,
        comment: entry.comment,
        filePaths: [...entry.filePaths],
      });
    }

    if (!seenIds.has(DEFAULT_CHANGELIST_ID)) {
      lists.unshift({
        id: DEFAULT_CHANGELIST_ID,
        name: DEFAULT_CHANGELIST_NAME,
        isDefault: true,
        comment: '',
        filePaths: [],
      });
    }

    const activeId = lists.some((l) => l.id === persisted.activeChangelistId)
      ? persisted.activeChangelistId
      : DEFAULT_CHANGELIST_ID;

    return new ChangelistManager(lists, activeId);
  }

  reconcileWithWorkingTree(workingTreeFiles: readonly FileChange[]): void {
    this.filesByPath = new Map(workingTreeFiles.map((f) => [f.path, f]));
    const activePaths = new Set(workingTreeFiles.map((f) => f.path));
    const assignedPaths = new Set<string>();

    for (const list of this.lists) {
      const nextPaths: string[] = [];
      for (const filePath of list.filePaths) {
        if (activePaths.has(filePath) && !assignedPaths.has(filePath)) {
          assignedPaths.add(filePath);
          nextPaths.push(filePath);
        }
      }
      list.filePaths = nextPaths;
    }

    const targetList =
      this.lists.find((l) => l.id === this.activeId) ??
      this.lists.find((l) => l.isDefault) ??
      this.lists[0]!;

    for (const file of workingTreeFiles) {
      if (!assignedPaths.has(file.path)) {
        targetList.filePaths.push(file.path);
        assignedPaths.add(file.path);
      }
    }
  }

  createChangelist(name: string): Result<Changelist, AppError> {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      return err(validationError('Changelist name must not be empty'));
    }

    const duplicate = this.lists.some((list) => list.name.toLowerCase() === trimmed.toLowerCase());
    if (duplicate) {
      return err(validationError(`Changelist "${trimmed}" already exists`));
    }

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    let id = slug.length > 0 ? slug : 'changelist';
    let suffix = 2;
    while (this.lists.some((l) => l.id === id)) {
      id = `${slug || 'changelist'}-${suffix++}`;
    }

    const created: MutableChangelist = {
      id,
      name: trimmed,
      isDefault: false,
      comment: '',
      filePaths: [],
    };
    this.lists.push(created);
    return ok(this.toPublicChangelist(created));
  }

  moveFile(filePath: string, targetChangelistId: string): Result<void, AppError> {
    const target = this.lists.find((l) => l.id === targetChangelistId);
    if (!target) {
      return err(validationError(`Target changelist "${targetChangelistId}" not found`));
    }

    for (const list of this.lists) {
      list.filePaths = list.filePaths.filter((p) => p !== filePath);
    }
    target.filePaths.push(filePath);
    return ok(undefined);
  }

  setActive(changelistId: string): Result<void, AppError> {
    const exists = this.lists.some((l) => l.id === changelistId);
    if (!exists) {
      return err(validationError(`Changelist "${changelistId}" not found`));
    }
    this.activeId = changelistId;
    return ok(undefined);
  }

  deleteChangelist(changelistId: string): Result<void, AppError> {
    if (changelistId === DEFAULT_CHANGELIST_ID) {
      return err(validationError('Default Changelist cannot be deleted'));
    }
    const index = this.lists.findIndex((l) => l.id === changelistId);
    if (index === -1) {
      return err(validationError(`Changelist "${changelistId}" not found`));
    }

    const [removed] = this.lists.splice(index, 1);
    const defaultList = this.lists.find((l) => l.isDefault)!;
    if (removed) {
      for (const filePath of removed.filePaths) {
        if (!defaultList.filePaths.includes(filePath)) {
          defaultList.filePaths.push(filePath);
        }
      }
    }

    if (this.activeId === changelistId) {
      this.activeId = DEFAULT_CHANGELIST_ID;
    }
    return ok(undefined);
  }

  list(): Changelist[] {
    return this.lists.map((l) => this.toPublicChangelist(l));
  }

  serialize(): PersistedChangelistState {
    return {
      activeChangelistId: this.activeId,
      changelists: this.lists.map((l) => ({
        id: l.id,
        name: l.name,
        comment: l.comment,
        filePaths: [...l.filePaths],
      })),
    };
  }

  private toPublicChangelist(list: MutableChangelist): Changelist {
    const files: FileChange[] = [];
    for (const filePath of list.filePaths) {
      const file = this.filesByPath.get(filePath);
      if (file) {
        files.push(file);
      }
    }
    return {
      id: list.id,
      name: list.name,
      isDefault: list.isDefault,
      isActive: list.id === this.activeId,
      comment: list.comment,
      files,
    };
  }
}
