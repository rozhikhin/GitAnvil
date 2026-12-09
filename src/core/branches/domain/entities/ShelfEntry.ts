import type { FileChange } from '@core/changes/domain/entities/FileChange';

export interface ShelfEntry {
  readonly id: string;
  readonly name: string;
  readonly branchName: string;
  readonly createdAt: string;
  readonly files: readonly FileChange[];
}
