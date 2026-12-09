import { describe, expect, it } from 'vitest';
import { CommitMessage } from '@core/changes/domain/value-objects/CommitMessage';
import { isErr, isOk } from '@shared/kernel/result';

describe('CommitMessage', () => {
  it('parses subject and optional body cleanly', () => {
    const res = CommitMessage.create('feat: add SVG DAG renderer\n\nSupports merge edges.');
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value.subject).toBe('feat: add SVG DAG renderer');
      expect(res.value.body).toBe('Supports merge edges.');
      expect(res.value.exceedsRecommendedLength).toBe(false);
    }
  });

  it('flags subjects exceeding 72 characters while remaining valid', () => {
    const longSubject = 'feat: ' + 'x'.repeat(75);
    const res = CommitMessage.create(longSubject);
    expect(isOk(res)).toBe(true);
    if (isOk(res)) {
      expect(res.value.exceedsRecommendedLength).toBe(true);
    }
  });

  it('rejects empty or whitespace-only commit messages', () => {
    expect(isErr(CommitMessage.create('   \n  '))).toBe(true);
  });
});
