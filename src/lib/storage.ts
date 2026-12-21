import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DisputeDraft, OutboundRecord, PurgeLogEntry, StorageHealth } from '../types/record';
import { plusDaysKstIso, toKstIso } from './time';

interface Schema extends DBSchema {
  records: {
    key: string;
    value: OutboundRecord;
    indexes: { orderNo: string; capturedAt: string; expiresAt: string };
  };
  disputes: {
    key: string;
    value: DisputeDraft;
    indexes: { recordId: string };
  };
  settings: {
    key: string;
    value: { key: string; value: unknown };
  };
  purgeLogs: {
    key: string;
    value: PurgeLogEntry;
    indexes: { purgedAt: string };
  };
}

let dbPromise: Promise<IDBPatchedDB> | null = null;
type IDBPatchedDB = IDBPDatabase<Schema>;

function db(): Promise<IDBPatchedDB> {
  if (!dbPromise) {
    dbPromise = openDB<Schema>('paybackmydish', 2, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          const rec = d.createObjectStore('records', { keyPath: 'id' });
          rec.createIndex('orderNo', 'orderNo');
          rec.createIndex('capturedAt', 'capturedAt');
          rec.createIndex('expiresAt', 'expiresAt');
          const dis = d.createObjectStore('disputes', { keyPath: 'id' });
          dis.createIndex('recordId', 'recordId');
          d.createObjectStore('settings', { keyPath: 'key' });
        }
        if (oldVersion < 2) {
          const logs = d.createObjectStore('purgeLogs', { keyPath: 'id' });
          logs.createIndex('purgedAt', 'purgedAt');
        }
      },
    });
  }
  return dbPromise;
}

export async function addRecord(r: OutboundRecord): Promise<void> {
  await (await db()).put('records', r);
}

export async function updateRecord(r: OutboundRecord): Promise<void> {
  await (await db()).put('records', r);
}

export async function getRecord(id: string): Promise<OutboundRecord | undefined> {
  await purgeExpired(new Date(), 'history');
  return (await db()).get('records', id);
}

/** 최신순 목록. 호출 전에 만료 기록을 먼저 삭제한다. */
export async function listRecords(): Promise<OutboundRecord[]> {
  await purgeExpired(new Date(), 'history');
  const all = await (await db()).getAll('records');
  return all.sort((a, b) => (a.capturedAt < b.capturedAt ? 1 : -1));
}

export async function deleteRecord(id: string): Promise<void> {
  const d = await db();
  const tx = d.transaction(['records', 'disputes'], 'readwrite');
  await tx.objectStore('records').delete(id);
  const keys = await tx.objectStore('disputes').index('recordId').getAllKeys(id);
  for (const k of keys) await tx.objectStore('disputes').delete(k);
  await tx.done;
}

/** expiresAt 이 지난 기록(사진 Blob·썸네일 포함)과 연결된 소명 초안을 삭제. 삭제 건수 반환 */
export function effectiveExpiresAt(record: Pick<OutboundRecord, 'capturedAt' | 'expiresAt' | 'pinned' | 'retentionDays'>): string {
  return record.pinned ? plusDaysKstIso(record.capturedAt, record.retentionDays === 30 ? 30 : 14) : record.expiresAt;
}

/** 만료 기록 삭제 후 PII 없는 집계 로그만 최근 50건 유지. */
export async function purgeExpired(
  now: Date = new Date(),
  trigger: PurgeLogEntry['trigger'] = 'manual',
): Promise<number> {
  const d = await db();
  const nowIso = toKstIso(now);
  const keys = await d.getAllKeysFromIndex('records', 'expiresAt', IDBKeyRange.upperBound(nowIso));
  const deletable: string[] = [];
  for (const k of keys) {
    const record = await d.get('records', k);
    if (record && effectiveExpiresAt(record) <= nowIso) deletable.push(k);
  }
  for (const k of deletable) await deleteRecord(k);
  if (deletable.length) {
    const entry: PurgeLogEntry = { id: crypto.randomUUID(), purgedAt: nowIso, deletedCount: deletable.length, trigger };
    await d.put('purgeLogs', entry);
    const allKeys = await d.getAllKeysFromIndex('purgeLogs', 'purgedAt');
    for (const key of allKeys.slice(0, Math.max(0, allKeys.length - 50))) await d.delete('purgeLogs', key);
  }
  return deletable.length;
}

export async function setRecordPin(id: string, pinned: boolean, retentionDays: 14 | 30 = 14): Promise<OutboundRecord> {
  const d = await db();
  const record = await d.get('records', id);
  if (!record) throw new Error('출고 기록을 찾을 수 없습니다');
  const days: 7 | 14 | 30 = pinned ? retentionDays : 7;
  const updated = { ...record, pinned, retentionDays: days, expiresAt: plusDaysKstIso(record.capturedAt, days) };
  await d.put('records', updated);
  return updated;
}

export async function getStorageHealth(requestPersistence = false): Promise<StorageHealth> {
  const storage = navigator.storage;
  if (!storage) return { persisted: null, usageBytes: null, quotaBytes: null, usageRatio: null, warning: false };
  let persisted = storage.persisted ? await storage.persisted().catch(() => false) : null;
  if (requestPersistence && persisted === false && storage.persist) persisted = await storage.persist().catch(() => false);
  const estimate: StorageEstimate = storage.estimate ? await storage.estimate().catch(() => ({} as StorageEstimate)) : {};
  const usageBytes = estimate.usage ?? null;
  const quotaBytes = estimate.quota ?? null;
  const usageRatio = usageBytes !== null && quotaBytes ? usageBytes / quotaBytes : null;
  const free = usageBytes !== null && quotaBytes !== null ? quotaBytes - usageBytes : null;
  return { persisted, usageBytes, quotaBytes, usageRatio, warning: (usageRatio ?? 0) >= 0.8 || (free !== null && free < 100 * 1024 * 1024) };
}

export async function saveDispute(x: DisputeDraft): Promise<void> {
  await (await db()).put('disputes', x);
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await (await db()).get('settings', key);
  return row ? (row.value as T) : fallback;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await (await db()).put('settings', { key, value });
}
