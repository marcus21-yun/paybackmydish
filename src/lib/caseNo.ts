import type { OutboundRecord } from '../types/record';

/** 고정 사건번호: C-YYYYMMDD-HHMMSS-<출고 저장본 SHA-256 앞 6자>. */
export function makeCaseNo(record: Pick<OutboundRecord, 'sha256'>, createdAt: string): string {
  const date = createdAt.slice(0, 10).replaceAll('-', '');
  const time = createdAt.slice(11, 19).replaceAll(':', '');
  return `C-${date}-${time}-${record.sha256.slice(0, 6).toUpperCase()}`;
}
