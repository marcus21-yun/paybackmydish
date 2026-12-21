import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { OutboundRecord } from '../../src/types/record';
import { addRecord, deleteRecord, effectiveExpiresAt, listRecords, purgeExpired, setRecordPin } from '../../src/lib/storage';
import { plusDaysKstIso, toKstIso } from '../../src/lib/time';

const ids: string[] = [];
function record(captured: string, overrides: Partial<OutboundRecord> = {}): OutboundRecord {
  const id = crypto.randomUUID(); ids.push(id);
  return {
    id, orderNo: `QA-${id.slice(0, 6)}`, storeName: '모의 매장', capturedAt: captured,
    exifCapturedAt: null, imageBlob: new Blob(['qa'], { type: 'image/jpeg' }), thumbDataUrl: 'data:image/jpeg;base64,',
    width: 2, height: 1, originalByteSize: 2, storedByteSize: 2, sha256: 'a'.repeat(64), hashShort: 'aaaaaaaa',
    hashBasis: 'stored_jpeg', piiMasked: false, piiMaskCount: 0, pinned: false, retentionDays: 7,
    expiresAt: plusDaysKstIso(captured, 7), source: 'upload', ...overrides,
  };
}

afterEach(async () => { await Promise.all(ids.splice(0).map((id) => deleteRecord(id))); });

describe('storage retention', () => {
  it('deletes expired records but preserves records whose pin extends retention', async () => {
    const now = new Date('2026-12-21T00:00:00Z');
    const old = toKstIso(new Date('2026-12-01T00:00:00Z'));
    const expired = record(old);
    const pinned = record(old, { pinned: true, retentionDays: 30 });
    await addRecord(expired); await addRecord(pinned);
    expect(effectiveExpiresAt(pinned)).toBe(plusDaysKstIso(old, 30));
    await expect(purgeExpired(now, 'manual')).resolves.toBe(1);
    expect((await listRecords()).some((r) => r.id === pinned.id)).toBe(true);
  });

  it('updates pin state and retention to 14 or 30 days', async () => {
    const rec = record(toKstIso(new Date('2026-12-20T00:00:00Z'))); await addRecord(rec);
    const pinned = await setRecordPin(rec.id, true, 30);
    expect(pinned).toMatchObject({ pinned: true, retentionDays: 30 });
    const unpinned = await setRecordPin(rec.id, false);
    expect(unpinned).toMatchObject({ pinned: false, retentionDays: 7 });
  });
});
