import { describe, expect, it } from 'vitest';
import { makeCaseNo } from '../../src/lib/caseNo';

describe('makeCaseNo', () => {
  it('combines the immutable creation timestamp and stored-image hash prefix', () => {
    expect(makeCaseNo({ sha256: 'abcdef0123456789' }, '2026-12-21T21:46:33+09:00')).toBe('C-20261221-214633-ABCDEF');
  });
});
