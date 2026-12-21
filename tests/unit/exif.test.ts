import { beforeEach, describe, expect, it, vi } from 'vitest';

const parse = vi.fn();
vi.mock('exifr', () => ({ default: { parse } }));

describe('readExifTime', () => {
  beforeEach(() => parse.mockReset());

  it('reads DateTimeOriginal and requests TIFF/EXIF IFDs', async () => {
    parse.mockResolvedValue({ DateTimeOriginal: new Date(2026, 11, 20, 15, 39, 0) });
    const { readExifTime } = await import('../../src/lib/exif');
    await expect(readExifTime(new Blob(['jpeg']))).resolves.toBe('2026-12-20 15:39:00');
    expect(parse).toHaveBeenCalledWith(expect.any(Blob), { tiff: true, exif: true });
  });

  it('falls back to ModifyDate and safely returns null on parse errors', async () => {
    const { readExifTime } = await import('../../src/lib/exif');
    parse.mockResolvedValueOnce({ ModifyDate: new Date(2026, 0, 2, 3, 4, 5) });
    await expect(readExifTime(new Blob())).resolves.toBe('2026-01-02 03:04:05');
    parse.mockRejectedValueOnce(new Error('invalid exif'));
    await expect(readExifTime(new Blob())).resolves.toBeNull();
  });
});
