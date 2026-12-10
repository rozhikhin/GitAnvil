// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MergeConflictResolverModal } from '@renderer/features/merge/MergeConflictResolverModal';
import type { ConflictFileDetailsDto, FileChangeDto } from '@shared/ipc/schemas';

const conflictedFiles: FileChangeDto[] = [
  {
    path: 'src/config.ts',
    oldPath: null,
    status: 'conflicted',
    staged: false,
    unstaged: true,
    insertions: null,
    deletions: null,
  },
];

const sampleDetails: ConflictFileDetailsDto = {
  filePath: 'src/config.ts',
  kind: 'content',
  isBinary: false,
  eol: '\n',
  baseContent: 'export const mode = "base";\nexport const retries = 1;\n',
  oursContent: 'export const mode = "ours";\nexport const retries = 2;\n',
  theirsContent: 'export const mode = "theirs";\nexport const retries = 5;\n',
  workingContent: [
    '<<<<<<< HEAD',
    'export const mode = "ours";',
    '=======',
    'export const mode = "theirs";',
    '>>>>>>> feat',
    '<<<<<<< HEAD',
    'export const retries = 2;',
    '=======',
    'export const retries = 5;',
    '>>>>>>> feat',
  ].join('\n'),
  oursLabel: 'HEAD',
  theirsLabel: 'feat',
  segments: [
    {
      kind: 'conflict',
      id: 0,
      oursLabel: 'HEAD',
      theirsLabel: 'feat',
      baseLines: ['export const mode = "base";'],
      oursLines: ['export const mode = "ours";'],
      theirsLines: ['export const mode = "theirs";'],
    },
    {
      kind: 'conflict',
      id: 1,
      oursLabel: 'HEAD',
      theirsLabel: 'feat',
      baseLines: ['export const retries = 1;'],
      oursLines: ['export const retries = 2;'],
      theirsLines: ['export const retries = 5;'],
    },
  ],
};

describe('MergeConflictResolverModal', () => {
  it('renders 3-way panes, accepts blocks, toggles Base, guards markers, and saves resolved content', async () => {
    const user = userEvent.setup();
    const onResolve = vi.fn().mockResolvedValue(true);

    render(
      <MergeConflictResolverModal
        isOpen={true}
        loading={false}
        activeOperation="merge"
        conflictedFiles={conflictedFiles}
        selectedFilePath="src/config.ts"
        details={sampleDetails}
        onSelectFile={vi.fn()}
        onResolve={onResolve}
        onContinueOperation={vi.fn().mockResolvedValue(true)}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Yours pane')).toBeInTheDocument();
    expect(screen.getByLabelText('Result pane')).toBeInTheDocument();
    expect(screen.getByLabelText('Theirs pane')).toBeInTheDocument();

    // Save button is disabled while conflict markers remain
    const saveBtn = screen.getByRole('button', { name: /Save & Mark Resolved/i });
    expect(saveBtn).toBeDisabled();

    // Toggle Show Base
    await user.click(screen.getByRole('button', { name: 'Show Base' }));
    expect(screen.getByText(/Common Ancestor Base/i)).toBeInTheDocument();
    expect(screen.getByText(/export const mode = "base";/)).toBeInTheDocument();

    // Accept Yours on block 1 and Accept Theirs on block 2
    const acceptYoursButtons = screen.getAllByRole('button', { name: 'Accept Yours' });
    const acceptTheirsButtons = screen.getAllByRole('button', { name: 'Accept Theirs' });
    await user.click(acceptYoursButtons[0]!);
    await user.click(acceptTheirsButtons[1]!);

    expect(saveBtn).toBeEnabled();
    const textarea = screen.getByLabelText('Resolved file content') as HTMLTextAreaElement;
    expect(textarea.value).toBe('export const mode = "ours";\nexport const retries = 5;');

    // Manual edit also works and updates result
    fireEvent.change(textarea, {
      target: { value: 'export const mode = "manual";\nexport const retries = 5;' },
    });
    expect(saveBtn).toBeEnabled();

    await user.click(saveBtn);
    expect(onResolve).toHaveBeenCalledWith({
      filePath: 'src/config.ts',
      resolutionMode: 'content',
      resolvedContent: 'export const mode = "manual";\nexport const retries = 5;',
    });
  });

  it('supports Accept All Yours, Accept All Theirs, and Reset', async () => {
    const user = userEvent.setup();
    render(
      <MergeConflictResolverModal
        isOpen={true}
        loading={false}
        activeOperation="merge"
        conflictedFiles={conflictedFiles}
        selectedFilePath="src/config.ts"
        details={sampleDetails}
        onSelectFile={vi.fn()}
        onResolve={vi.fn().mockResolvedValue(true)}
        onContinueOperation={vi.fn().mockResolvedValue(true)}
        onClose={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Accept All Theirs' }));
    const textarea = screen.getByLabelText('Resolved file content') as HTMLTextAreaElement;
    expect(textarea.value).toBe('export const mode = "theirs";\nexport const retries = 5;');

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(textarea.value).toContain('<<<<<<< HEAD');
    expect(screen.getByRole('button', { name: /Save & Mark Resolved/i })).toBeDisabled();
  });

  it('renders binary and delete conflict modes and Continue state when all conflicts are resolved', async () => {
    const user = userEvent.setup();
    const onResolve = vi.fn().mockResolvedValue(true);
    const onContinue = vi.fn().mockResolvedValue(true);

    const binaryDetails: ConflictFileDetailsDto = {
      ...sampleDetails,
      filePath: 'assets/logo.bin',
      kind: 'binary',
      isBinary: true,
      baseContent: null,
      oursContent: null,
      theirsContent: null,
      workingContent: null,
      segments: [],
    };

    const { rerender } = render(
      <MergeConflictResolverModal
        isOpen={true}
        loading={false}
        activeOperation="merge"
        conflictedFiles={conflictedFiles}
        selectedFilePath="assets/logo.bin"
        details={binaryDetails}
        onSelectFile={vi.fn()}
        onResolve={onResolve}
        onContinueOperation={onContinue}
        onClose={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Keep Theirs/i }));
    expect(onResolve).toHaveBeenCalledWith({
      filePath: 'assets/logo.bin',
      resolutionMode: 'theirs',
    });

    const deletedDetails: ConflictFileDetailsDto = {
      ...sampleDetails,
      filePath: 'legacy.ts',
      kind: 'deleted-by-them',
      isBinary: false,
      theirsContent: null,
    };

    rerender(
      <MergeConflictResolverModal
        isOpen={true}
        loading={false}
        activeOperation="merge"
        conflictedFiles={conflictedFiles}
        selectedFilePath="legacy.ts"
        details={deletedDetails}
        onSelectFile={vi.fn()}
        onResolve={onResolve}
        onContinueOperation={onContinue}
        onClose={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Delete File' }));
    expect(onResolve).toHaveBeenCalledWith({
      filePath: 'legacy.ts',
      resolutionMode: 'delete',
    });

    // Zero conflicted files remaining -> Continue button
    rerender(
      <MergeConflictResolverModal
        isOpen={true}
        loading={false}
        activeOperation="merge"
        conflictedFiles={[]}
        selectedFilePath={null}
        details={null}
        onSelectFile={vi.fn()}
        onResolve={onResolve}
        onContinueOperation={onContinue}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('All conflicts are resolved!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue merge' }));
    expect(onContinue).toHaveBeenCalledWith('merge');
  });

  it('renders vertical SplitHandles between Yours, Result, and Theirs and allows shrinking panes', () => {
    render(
      <MergeConflictResolverModal
        isOpen={true}
        loading={false}
        activeOperation="merge"
        conflictedFiles={conflictedFiles}
        selectedFilePath="src/config.ts"
        details={sampleDetails}
        onSelectFile={vi.fn()}
        onResolve={vi.fn().mockResolvedValue(true)}
        onContinueOperation={vi.fn().mockResolvedValue(true)}
        onClose={vi.fn()}
      />,
    );

    const handleLeft = screen.getByRole('separator', { name: 'Resize Yours and Result panes' });
    const handleRight = screen.getByRole('separator', { name: 'Resize Result and Theirs panes' });
    const yoursCol = handleLeft.previousElementSibling as HTMLElement;
    const parsePct = (w: string) => Number.parseFloat(w.match(/([\d.]+)%/)?.[1] ?? 'NaN');

    const initialPct = parsePct(yoursCol.style.width);
    fireEvent.keyDown(handleLeft, { key: 'ArrowLeft' });
    expect(parsePct(yoursCol.style.width)).toBeLessThan(initialPct);

    for (let i = 0; i < 25; i++) {
      fireEvent.keyDown(handleLeft, { key: 'ArrowLeft' });
    }
    expect(parsePct(yoursCol.style.width)).toBe(5);
    expect(handleRight).toBeInTheDocument();
  });
});
