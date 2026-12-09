import { describe, expect, it } from 'vitest';
import {
  CommitRequestSchema,
  CreateChangelistRequestSchema,
  DeleteChangelistRequestSchema,
  GetCommitDetailsRequestSchema,
  GetFileDiffRequestSchema,
  GetSnapshotRequestSchema,
  MoveFileToChangelistRequestSchema,
  OpenRepositoryRequestSchema,
  SetActiveChangelistRequestSchema,
  SetThemeRequestSchema,
} from '@shared/ipc/schemas';
import { IPC_CHANNELS } from '@shared/ipc/channels';

describe('IPC Channels & Zod Schemas', () => {
  it('defines unique channel strings', () => {
    const values = Object.values(IPC_CHANNELS);
    expect(new Set(values).size).toBe(values.length);
  });

  it('validates OpenRepositoryRequestSchema', () => {
    expect(OpenRepositoryRequestSchema.safeParse({ repoPath: '/repos/gitanvil' }).success).toBe(
      true,
    );
    expect(OpenRepositoryRequestSchema.safeParse({ repoPath: '   ' }).success).toBe(false);
  });

  it('validates GetSnapshotRequestSchema with optional filter', () => {
    const parsed = GetSnapshotRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      filter: { query: 'dag', branch: 'main', limit: 50 },
    });
    expect(parsed.success).toBe(true);

    const invalidLimit = GetSnapshotRequestSchema.safeParse({
      repoPath: 'demo://gitanvil',
      filter: { limit: 0 },
    });
    expect(invalidLimit.success).toBe(false);
  });

  it('validates CommitRequestSchema', () => {
    expect(
      CommitRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        message: 'feat: render commit graph',
        paths: ['src/core/history/DagLayoutService.ts'],
        amend: false,
      }).success,
    ).toBe(true);

    expect(
      CommitRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        message: '   ',
        paths: ['a.ts'],
      }).success,
    ).toBe(false);

    expect(
      CommitRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        message: 'feat: valid',
        paths: [],
      }).success,
    ).toBe(false);

    expect(
      CommitRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        message: 'feat: amended message only',
        paths: [],
        amend: true,
      }).success,
    ).toBe(true);
  });

  it('validates diff, commit details, changelist, and theme requests', () => {
    expect(
      GetCommitDetailsRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        commitHash: 'abc1234',
      }).success,
    ).toBe(true);

    expect(
      GetFileDiffRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        staged: false,
        stashRef: 'stash@{0}',
      }).success,
    ).toBe(true);

    expect(
      CreateChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        name: 'UI Polish',
      }).success,
    ).toBe(true);

    expect(
      MoveFileToChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        filePath: 'src/App.tsx',
        targetChangelistId: 'default',
      }).success,
    ).toBe(true);

    expect(
      SetActiveChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        changelistId: 'default',
      }).success,
    ).toBe(true);

    expect(
      DeleteChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        changelistId: 'refactor-dag',
      }).success,
    ).toBe(true);

    expect(
      DeleteChangelistRequestSchema.safeParse({
        repoPath: 'demo://gitanvil',
        changelistId: '   ',
      }).success,
    ).toBe(false);

    expect(SetThemeRequestSchema.safeParse({ theme: 'dark' }).success).toBe(true);
    expect(SetThemeRequestSchema.safeParse({ theme: 'solarized' }).success).toBe(false);
  });
});
