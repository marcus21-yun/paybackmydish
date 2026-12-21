import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../../src/lib/hash';

describe('sha256Hex', () => {
  it('returns the standard SHA-256 digest as 64 lowercase hex characters', async () => {
    expect(await sha256Hex(new Blob(['abc']))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
