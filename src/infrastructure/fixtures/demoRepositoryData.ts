import type { Branch } from '@core/branches/domain/entities/Branch';
import type { ShelfEntry } from '@core/branches/domain/entities/ShelfEntry';
import type { Tag } from '@core/branches/domain/entities/Tag';
import type { ConflictFileDetails } from '@core/changes/domain/entities/ConflictFile';
import type { FileChange } from '@core/changes/domain/entities/FileChange';
import type { Commit } from '@core/history/domain/entities/Commit';
import type { RepositoryInfo } from '@core/repository/domain/entities/RepositoryInfo';
import { DEMO_REPO_NAME, DEMO_REPO_PATH } from '@core/repository/domain/value-objects/RepoPath';

export const DEMO_REPOSITORY_INFO: RepositoryInfo = {
  id: 'demo-gitanvil',
  name: DEMO_REPO_NAME,
  path: DEMO_REPO_PATH,
  isDemo: true,
  currentBranch: 'feature/dag-renderer',
  headCommitHash: 'f9a1c2d3e4b5061728394a5b6c7d8e9f01234567',
  isDetachedHead: false,
  ahead: 2,
  behind: 1,
};

export const DEMO_BRANCHES: Branch[] = [
  {
    name: 'feature/dag-renderer',
    fullName: 'refs/heads/feature/dag-renderer',
    kind: 'local',
    isHead: true,
    upstream: 'origin/feature/dag-renderer',
    ahead: 2,
    behind: 1,
    lastCommitHash: 'f9a1c2d',
    isFavorite: true,
  },
  {
    name: 'main',
    fullName: 'refs/heads/main',
    kind: 'local',
    isHead: false,
    upstream: 'origin/main',
    ahead: 0,
    behind: 0,
    lastCommitHash: 'e8b2d3c',
    isFavorite: true,
  },
  {
    name: 'develop',
    fullName: 'refs/heads/develop',
    kind: 'local',
    isHead: false,
    upstream: 'origin/develop',
    ahead: 1,
    behind: 0,
    lastCommitHash: 'd7c3e4f',
    isFavorite: false,
  },
  {
    name: 'feature/changelists',
    fullName: 'refs/heads/feature/changelists',
    kind: 'local',
    isHead: false,
    upstream: null,
    ahead: 0,
    behind: 0,
    lastCommitHash: 'c6d4f5a',
    isFavorite: false,
  },
  {
    name: 'fix/diff-unicode',
    fullName: 'refs/heads/fix/diff-unicode',
    kind: 'local',
    isHead: false,
    upstream: null,
    ahead: 0,
    behind: 0,
    lastCommitHash: 'b5e5a6b',
    isFavorite: false,
  },
  {
    name: 'origin/main',
    fullName: 'refs/remotes/origin/main',
    kind: 'remote',
    isHead: false,
    upstream: null,
    ahead: 0,
    behind: 0,
    lastCommitHash: 'e8b2d3c',
    isFavorite: false,
  },
  {
    name: 'origin/develop',
    fullName: 'refs/remotes/origin/develop',
    kind: 'remote',
    isHead: false,
    upstream: null,
    ahead: 0,
    behind: 0,
    lastCommitHash: 'c6d4f5a',
    isFavorite: false,
  },
  {
    name: 'origin/feature/dag-renderer',
    fullName: 'refs/remotes/origin/feature/dag-renderer',
    kind: 'remote',
    isHead: false,
    upstream: null,
    ahead: 0,
    behind: 0,
    lastCommitHash: 'a4f6b7c',
    isFavorite: false,
  },
];

export const DEMO_TAGS: Tag[] = [
  { name: 'v0.2.0-rc1', targetHash: 'e8b2d3c' },
  { name: 'v0.1.0', targetHash: '4400112' },
];

export const DEMO_COMMITS: Commit[] = [
  {
    hash: 'f9a1c2d3e4b5061728394a5b6c7d8e9f01234567',
    shortHash: 'f9a1c2d',
    parentHashes: [
      'e8b2d3c4f5a60718293a4b5c6d7e8f9012345678',
      'a4f6b7c8d9e011223344556677889900aabbccdd',
    ],
    authorName: 'Elena Vance',
    authorEmail: 'elena@gitanvil.dev',
    authoredAt: '2026-12-09T13:45:00Z',
    subject: 'feat(dag): merge lane color palette and bezier curves',
    body: 'Combines deterministic lane tracking with tokenized workbench branch colors.',
    refs: [{ name: 'feature/dag-renderer', kind: 'head' }],
  },
  {
    hash: 'e8b2d3c4f5a60718293a4b5c6d7e8f9012345678',
    shortHash: 'e8b2d3c',
    parentHashes: ['d7c3e4f5a6b71829304a5b6c7d8e9f0123456789'],
    authorName: 'Alex Mercer',
    authorEmail: 'alex@gitanvil.dev',
    authoredAt: '2026-12-09T11:20:00Z',
    subject: 'release: tag v0.2.0-rc1 with typed Zod IPC contracts',
    body: 'Locks IPC boundary schemas between Electron main and React renderer.',
    refs: [
      { name: 'main', kind: 'local-branch' },
      { name: 'origin/main', kind: 'remote-branch' },
      { name: 'v0.2.0-rc1', kind: 'tag' },
    ],
  },
  {
    hash: 'a4f6b7c8d9e011223344556677889900aabbccdd',
    shortHash: 'a4f6b7c',
    parentHashes: ['93e7c8d9e0f12233445566778899001122334455'],
    authorName: 'Elena Vance',
    authorEmail: 'elena@gitanvil.dev',
    authoredAt: '2026-12-09T10:05:00Z',
    subject: 'test(dag): cover parallel branch convergence in DagLayoutService',
    body: '',
    refs: [{ name: 'origin/feature/dag-renderer', kind: 'remote-branch' }],
  },
  {
    hash: 'd7c3e4f5a6b71829304a5b6c7d8e9f0123456789',
    shortHash: 'd7c3e4f',
    parentHashes: [
      'c6d4f5a6b7c82930415a6b7c8d9e0f1234567890',
      'b5e5a6b7c8d93041526a7b8c9d0e1f2345678901',
    ],
    authorName: 'Marcus Chen',
    authorEmail: 'marcus@gitanvil.dev',
    authoredAt: '2026-12-08T18:10:00Z',
    subject: 'Merge fix/diff-unicode into develop',
    body: 'Preserves grapheme alignment in Side-by-Side diff rows.',
    refs: [{ name: 'develop', kind: 'local-branch' }],
  },
  {
    hash: 'b5e5a6b7c8d93041526a7b8c9d0e1f2345678901',
    shortHash: 'b5e5a6b',
    parentHashes: ['82d8e9f0a1b23344556677889900112233445566'],
    authorName: 'Marcus Chen',
    authorEmail: 'marcus@gitanvil.dev',
    authoredAt: '2026-12-08T16:40:00Z',
    subject: 'fix(diff): handle CRLF normalization and empty hunks cleanly',
    body: '',
    refs: [{ name: 'fix/diff-unicode', kind: 'local-branch' }],
  },
  {
    hash: 'c6d4f5a6b7c82930415a6b7c8d9e0f1234567890',
    shortHash: 'c6d4f5a',
    parentHashes: ['93e7c8d9e0f12233445566778899001122334455'],
    authorName: 'Sofia Novak',
    authorEmail: 'sofia@gitanvil.dev',
    authoredAt: '2026-12-08T14:15:00Z',
    subject: 'feat(changes): implement ChangelistManager aggregate with persistence',
    body: 'Supports Default Changelist invariant and custom changelist creation.',
    refs: [
      { name: 'feature/changelists', kind: 'local-branch' },
      { name: 'origin/develop', kind: 'remote-branch' },
    ],
  },
  {
    hash: '93e7c8d9e0f12233445566778899001122334455',
    shortHash: '93e7c8d',
    parentHashes: ['82d8e9f0a1b23344556677889900112233445566'],
    authorName: 'Alex Mercer',
    authorEmail: 'alex@gitanvil.dev',
    authoredAt: '2026-12-08T11:00:00Z',
    subject: 'feat(git): add GitStatusParser for porcelain v2 nul-delimited output',
    body: '',
    refs: [],
  },
  {
    hash: '82d8e9f0a1b23344556677889900112233445566',
    shortHash: '82d8e9f',
    parentHashes: ['71c9f0a1b2c34455667788990011223344556677'],
    authorName: 'Alex Mercer',
    authorEmail: 'alex@gitanvil.dev',
    authoredAt: '2026-12-07T19:30:00Z',
    subject: 'security(git): enforce shell=false execFile runner with -- path guards',
    body: 'Prevents command injection from malicious branch names or file paths.',
    refs: [],
  },
  {
    hash: '71c9f0a1b2c34455667788990011223344556677',
    shortHash: '71c9f0a',
    parentHashes: ['60b0a1b2c3d45566778899001122334455667788'],
    authorName: 'Sofia Novak',
    authorEmail: 'sofia@gitanvil.dev',
    authoredAt: '2026-12-07T15:12:00Z',
    subject: 'feat(ui): introduce Dark & Light workbench CSS tokens',
    body: '',
    refs: [],
  },
  {
    hash: '60b0a1b2c3d45566778899001122334455667788',
    shortHash: '60b0a1b',
    parentHashes: ['55a1b2c3d4e56677889900112233445566778899'],
    authorName: 'Elena Vance',
    authorEmail: 'elena@gitanvil.dev',
    authoredAt: '2026-12-07T10:00:00Z',
    subject: 'docs(openspec): author canonical specs for log, diff, and changelists',
    body: '',
    refs: [],
  },
  {
    hash: '55a1b2c3d4e56677889900112233445566778899',
    shortHash: '55a1b2c',
    parentHashes: ['4400112233445566778899001122334455667788'],
    authorName: 'Alex Mercer',
    authorEmail: 'alex@gitanvil.dev',
    authoredAt: '2026-12-06T17:45:00Z',
    subject: 'chore(arch): configure ESLint hexagonal dependency boundaries',
    body: '',
    refs: [],
  },
  {
    hash: '4400112233445566778899001122334455667788',
    shortHash: '4400112',
    parentHashes: [],
    authorName: 'Alex Mercer',
    authorEmail: 'alex@gitanvil.dev',
    authoredAt: '2026-12-06T09:00:00Z',
    subject: 'chore: bootstrap GitAnvil repository and OpenSpec configuration',
    body: 'Initial repository milestone tagged as v0.1.0.',
    refs: [{ name: 'v0.1.0', kind: 'tag' }],
  },
];

export const DEMO_WORKING_TREE_CHANGES: FileChange[] = [
  {
    path: 'src/renderer/features/log/CommitGraphSvg.tsx',
    oldPath: null,
    status: 'modified',
    staged: false,
    unstaged: true,
    insertions: 14,
    deletions: 4,
  },
  {
    path: 'src/renderer/features/diff/DiffViewer.tsx',
    oldPath: null,
    status: 'modified',
    staged: true,
    unstaged: false,
    insertions: 9,
    deletions: 2,
  },
  {
    path: 'src/core/history/domain/services/DagLayoutService.ts',
    oldPath: null,
    status: 'modified',
    staged: false,
    unstaged: true,
    insertions: 6,
    deletions: 3,
  },
  {
    path: 'src/renderer/components/CommandPalette.tsx',
    oldPath: null,
    status: 'added',
    staged: true,
    unstaged: false,
    insertions: 42,
    deletions: 0,
  },
  {
    path: 'openspec/changes/002-interactive-rebase/proposal.md',
    oldPath: null,
    status: 'untracked',
    staged: false,
    unstaged: true,
    insertions: 18,
    deletions: 0,
  },
];

export const DEMO_RAW_DIFFS: Record<string, string> = {
  'src/renderer/features/log/CommitGraphSvg.tsx': `diff --git a/src/renderer/features/log/CommitGraphSvg.tsx b/src/renderer/features/log/CommitGraphSvg.tsx
index 8ab1234..9cd5678 100644
--- a/src/renderer/features/log/CommitGraphSvg.tsx
+++ b/src/renderer/features/log/CommitGraphSvg.tsx
@@ -12,10 +12,14 @@ const LANE_COLORS = [
   '#3574F0',
   '#59A869',
   '#C77D55',
-  '#9876AA',
+  '#B57EDC',
+  '#499C54',
 ];
 
 export function CommitGraphSvg({ row, rowHeight }: CommitGraphSvgProps) {
   const cx = laneToX(row.lane);
   const cy = rowHeight / 2;
+  const nodeRadius = row.commit.refs.length > 0 ? 4.5 : 3.5;
+
   return (
-    <circle cx={cx} cy={cy} r={3.5} fill={color} />
+    <circle cx={cx} cy={cy} r={nodeRadius} fill={color} stroke="var(--bg-surface)" strokeWidth={1.5} />
   );
 }`,
  'src/renderer/features/diff/DiffViewer.tsx': `diff --git a/src/renderer/features/diff/DiffViewer.tsx b/src/renderer/features/diff/DiffViewer.tsx
index 1234567..89abcde 100644
--- a/src/renderer/features/diff/DiffViewer.tsx
+++ b/src/renderer/features/diff/DiffViewer.tsx
@@ -24,7 +24,10 @@ export function DiffViewer({ diff, mode, onModeChange }: DiffViewerProps) {
   return (
     <div className="flex flex-col h-full">
       <header className="flex items-center justify-between px-3 py-1.5">
-        <span>{diff.filePath}</span>
+        <div className="flex items-center gap-2">
+          <span className="font-mono text-xs">{diff.filePath}</span>
+          <span className="text-xs text-emerald-400">+{diff.additions}</span>
+          <span className="text-xs text-rose-400">-{diff.deletions}</span>
+        </div>
       </header>
     </div>
   );`,
  'src/core/history/domain/services/DagLayoutService.ts': `diff --git a/src/core/history/domain/services/DagLayoutService.ts b/src/core/history/domain/services/DagLayoutService.ts
index aa11bb2..cc33dd4 100644
--- a/src/core/history/domain/services/DagLayoutService.ts
+++ b/src/core/history/domain/services/DagLayoutService.ts
@@ -42,8 +42,10 @@ export class DagLayoutService {
       const visibleParents = commit.parentHashes.filter((p) => commitHashes.has(p));
-      if (visibleParents.length === 0) {
-        lanes[laneIndex] = null;
-      }
+      if (visibleParents.length === 0) {
+        lanes[laneIndex] = null;
+      } else {
+        // Keep mainline lane 0 straight when secondary lanes converge
+      }`,
  'src/renderer/components/CommandPalette.tsx': `diff --git a/src/renderer/components/CommandPalette.tsx b/src/renderer/components/CommandPalette.tsx
new file mode 100644
index 0000000..11aa22b
--- /dev/null
+++ b/src/renderer/components/CommandPalette.tsx
@@ -0,0 +1,11 @@
+import { Search } from 'lucide-react';
+
+export function CommandPalette({ isOpen }: { isOpen: boolean }) {
+  if (!isOpen) return null;
+  return (
+    <div role="dialog" aria-label="Command Palette">
+      <Search size={14} />
+      <input placeholder="Search actions, branches, or repositories..." />
+    </div>
+  );
+}`,
  'openspec/changes/002-interactive-rebase/proposal.md': `diff --git a/openspec/changes/002-interactive-rebase/proposal.md b/openspec/changes/002-interactive-rebase/proposal.md
new file mode 100644
index 0000000..77cc88d
--- /dev/null
+++ b/openspec/changes/002-interactive-rebase/proposal.md
@@ -0,0 +1,7 @@
+# Proposal: 002-interactive-rebase
+
+## Why
+Add a visual Interactive Rebase editor for squashing, rewording, and reordering commits.
+
+## What Changes
+- Introduce InteractiveRebasePlan aggregate in src/core/history.`,
};

export const DEMO_SHELF_ENTRIES: ShelfEntry[] = [
  {
    id: 'shelf-1',
    name: 'WIP: 3-way merge conflict resolver layout',
    branchName: 'feature/merge-tool',
    createdAt: '2026-12-08T19:40:00Z',
    files: [
      {
        path: 'src/renderer/features/merge/ThreeWayMergeView.tsx',
        oldPath: null,
        status: 'added',
        staged: false,
        unstaged: true,
        insertions: 124,
        deletions: 0,
      },
      {
        path: 'src/core/changes/domain/entities/ConflictBlock.ts',
        oldPath: null,
        status: 'modified',
        staged: false,
        unstaged: true,
        insertions: 31,
        deletions: 8,
      },
    ],
  },
  {
    id: 'shelf-2',
    name: 'Experiment: virtualized 100k commit table row heights',
    branchName: 'feature/dag-renderer',
    createdAt: '2026-12-07T14:22:00Z',
    files: [
      {
        path: 'src/renderer/features/log/GitLogView.tsx',
        oldPath: null,
        status: 'modified',
        staged: false,
        unstaged: true,
        insertions: 19,
        deletions: 11,
      },
    ],
  },
];

export const DEMO_CONFLICT_FILES: ConflictFileDetails[] = [
  {
    filePath: 'src/infrastructure/git/parsers/GitDiffParser.ts',
    kind: 'content',
    isBinary: false,
    eol: '\n',
    baseContent: [
      'export function normalizeDiffInput(raw: string): string {',
      '  return raw;',
      '}',
      '',
      'export const MAX_DIFF_LINES = 5000;',
    ].join('\n'),
    oursContent: [
      'export function normalizeDiffInput(raw: string): string {',
      "  return raw.replace(/\\r\\n/g, '\\n').trimEnd();",
      '}',
      '',
      'export const MAX_DIFF_LINES = 10000;',
    ].join('\n'),
    theirsContent: [
      'export function normalizeDiffInput(raw: string): string {',
      "  return raw.replace(/\\r\\n/g, '\\n');",
      '}',
      '',
      'export const MAX_DIFF_LINES = 8000;',
    ].join('\n'),
    workingContent: [
      '<<<<<<< feature/dag-renderer',
      "  return raw.replace(/\\r\\n/g, '\\n').trimEnd();",
      '=======',
      "  return raw.replace(/\\r\\n/g, '\\n');",
      '>>>>>>> fix/diff-unicode',
      '',
      '<<<<<<< feature/dag-renderer',
      'export const MAX_DIFF_LINES = 10000;',
      '=======',
      'export const MAX_DIFF_LINES = 8000;',
      '>>>>>>> fix/diff-unicode',
    ].join('\n'),
    oursLabel: 'feature/dag-renderer',
    theirsLabel: 'fix/diff-unicode',
    segments: [
      {
        kind: 'conflict',
        id: 0,
        oursLabel: 'feature/dag-renderer',
        theirsLabel: 'fix/diff-unicode',
        baseLines: [
          'export function normalizeDiffInput(raw: string): string {',
          '  return raw;',
          '}',
        ],
        oursLines: [
          'export function normalizeDiffInput(raw: string): string {',
          "  return raw.replace(/\\r\\n/g, '\\n').trimEnd();",
          '}',
        ],
        theirsLines: [
          'export function normalizeDiffInput(raw: string): string {',
          "  return raw.replace(/\\r\\n/g, '\\n');",
          '}',
        ],
      },
      { kind: 'common', lines: [''] },
      {
        kind: 'conflict',
        id: 1,
        oursLabel: 'feature/dag-renderer',
        theirsLabel: 'fix/diff-unicode',
        baseLines: ['export const MAX_DIFF_LINES = 5000;'],
        oursLines: ['export const MAX_DIFF_LINES = 10000;'],
        theirsLines: ['export const MAX_DIFF_LINES = 8000;'],
      },
    ],
  },
  {
    filePath: 'src/core/changes/domain/entities/FileDiff.ts',
    kind: 'content',
    isBinary: false,
    eol: '\n',
    baseContent: "export type DiffStatus = 'modified' | 'added' | 'deleted';\n",
    oursContent: "export type DiffStatus = 'modified' | 'added' | 'deleted' | 'renamed';\n",
    theirsContent: "export type DiffStatus = 'modified' | 'added' | 'deleted' | 'conflicted';\n",
    workingContent: [
      '<<<<<<< feature/dag-renderer',
      "export type DiffStatus = 'modified' | 'added' | 'deleted' | 'renamed';",
      '=======',
      "export type DiffStatus = 'modified' | 'added' | 'deleted' | 'conflicted';",
      '>>>>>>> fix/diff-unicode',
    ].join('\n'),
    oursLabel: 'feature/dag-renderer',
    theirsLabel: 'fix/diff-unicode',
    segments: [
      {
        kind: 'conflict',
        id: 0,
        oursLabel: 'feature/dag-renderer',
        theirsLabel: 'fix/diff-unicode',
        baseLines: ["export type DiffStatus = 'modified' | 'added' | 'deleted';"],
        oursLines: ["export type DiffStatus = 'modified' | 'added' | 'deleted' | 'renamed';"],
        theirsLines: ["export type DiffStatus = 'modified' | 'added' | 'deleted' | 'conflicted';"],
      },
    ],
  },
];
