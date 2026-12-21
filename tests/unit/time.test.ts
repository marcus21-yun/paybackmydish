import { describe, expect, it } from 'vitest';
import { dDay, kstDateKey, plusDaysKstIso, tempOrderNo, toKstIso } from '../../src/lib/time';

describe('KST time helpers', () => {
  const utc = new Date('2026-12-20T06:39:00.999Z');

  it('formats deterministic KST timestamps without milliseconds', () => {
    expect(toKstIso(utc)).toBe('2026-12-20T15:39:00+09:00');
    expect(kstDateKey(utc)).toBe('2026-12-20');
  });

  it('creates temporary order numbers and retention dates in KST', () => {
    expect(tempOrderNo(utc)).toBe('T-1220-1539');
    expect(plusDaysKstIso(toKstIso(utc), 7)).toBe('2026-12-27T15:39:00+09:00');
  });

  it('clamps expiry badges to D-7 through D-0', () => {
    expect(dDay('2026-12-27T15:39:00+09:00', utc.getTime())).toBe('D-7');
    expect(dDay('2026-12-19T15:39:00+09:00', utc.getTime())).toBe('D-0');
  });
});
