import { describe, expect, it } from 'vitest';
import { describeError } from './logging.js';

describe('describeError', () => {
  it('omits the error message, which may contain personal data', () => {
    const err = Object.assign(new Error('Unique constraint failed: ana@example.com'), {
      code: 'P2002',
    });
    const out = describeError(err);
    expect(out).not.toContain('ana@example.com');
    expect(out).toContain('Error code=P2002');
    expect(out).toContain('at ');
  });

  it('includes the HTTP status of SDK errors', () => {
    const err = Object.assign(new Error('boom'), { status: 529 });
    expect(describeError(err)).toContain('status=529');
  });

  it('handles non-error values without printing them', () => {
    expect(describeError('secreto')).toBe('non-error thrown (string)');
  });
});
