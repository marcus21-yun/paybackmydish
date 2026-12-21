import { describe, expect, it } from 'vitest';
import { buildMail } from '../../src/lib/mailTemplate';

describe('buildMail', () => {
  it('builds exactly five safe lines with the legal disclaimer', () => {
    const mail = buildMail({
      storeName: '모의 매장', orderNo: 'ORDER-1', capturedAtKst: '2026-12-20 15:39:00',
      sha256: 'a'.repeat(64), reason: 'foreign',
    });
    expect(mail.split('\n')).toHaveLength(5);
    expect(mail).toContain('본 자료는 참고용이며 법률 자문이 아닙니다.');
    expect(mail).not.toMatch(/100% 판별|100% 조작|무조건 환불|법적 효력 보장|사기 확정/);
  });
});
