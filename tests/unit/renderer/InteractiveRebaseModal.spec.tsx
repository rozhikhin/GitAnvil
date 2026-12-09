// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InteractiveRebaseModal } from '@renderer/features/rebase/InteractiveRebaseModal';
import type { InteractiveRebasePlanDto } from '@shared/ipc/schemas';

const samplePlan: InteractiveRebasePlanDto = {
  baseCommit: '00001111',
  branchName: 'feat/rebase-ui',
  entries: [
    {
      hash: 'aaaa1111',
      shortHash: 'aaaa111',
      subject: 'feat: first commit',
      body: '',
      authorName: 'Alex Mercer',
      authoredAt: '2026-12-09T10:00:00Z',
      action: 'pick',
    },
    {
      hash: 'bbbb2222',
      shortHash: 'bbbb222',
      subject: 'fix: second commit',
      body: 'Details',
      authorName: 'Elena Vance',
      authoredAt: '2026-12-09T11:00:00Z',
      action: 'pick',
    },
  ],
};

describe('InteractiveRebaseModal', () => {
  it('reorders commits, validates leading squash/fixup and blank reword, and submits updated plan', async () => {
    const user = userEvent.setup();
    const onExecute = vi.fn().mockResolvedValue(true);

    render(
      <InteractiveRebaseModal
        isOpen={true}
        loading={false}
        plan={samplePlan}
        onExecute={onExecute}
        onClose={vi.fn()}
      />,
    );

    const startBtn = screen.getByRole('button', { name: 'Start Interactive Rebase' });
    expect(startBtn).toBeEnabled();

    // Leading squash is blocked with validation alert
    await user.selectOptions(screen.getByLabelText('Action for aaaa111'), 'squash');
    expect(screen.getByRole('alert')).toHaveTextContent(/without a preceding kept commit/i);
    expect(startBtn).toBeDisabled();

    // Reset restores original order and actions
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(startBtn).toBeEnabled();

    // Move bbbb222 up before aaaa111
    await user.click(screen.getByRole('button', { name: 'Move bbbb222 up' }));

    // Reword bbbb222 and test empty message guard
    await user.selectOptions(screen.getByLabelText('Action for bbbb222'), 'reword');
    const msgBox = screen.getByLabelText('Message for bbbb222');
    fireEvent.change(msgBox, { target: { value: '   ' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/requires a non-empty commit message/i);
    expect(startBtn).toBeDisabled();

    fireEvent.change(msgBox, { target: { value: 'fix: cleaned up message' } });
    expect(startBtn).toBeEnabled();

    // Mark aaaa111 as fixup
    await user.selectOptions(screen.getByLabelText('Action for aaaa111'), 'fixup');

    await user.click(startBtn);
    expect(onExecute).toHaveBeenCalledWith('00001111', [
      {
        hash: 'bbbb2222',
        subject: 'fix: second commit',
        action: 'reword',
        newMessage: 'fix: cleaned up message',
      },
      {
        hash: 'aaaa1111',
        subject: 'feat: first commit',
        action: 'fixup',
      },
    ]);
  });
});
