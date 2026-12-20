import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DisputeDraft, OutboundRecord } from '../types/record';
import { toKstIso } from './time';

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
}

let dbPromise: Promise<IDBPatchedDB> | null = null;
type IDBPatchedDB = IDBPDatabase<Schema>;

function db(): Promise<IDBPatchedDB> {
  if (!dbPromise) {
    dbPromise = openDB<Schema>('paybackmydish', 1, {
      upgrade(d) {
        const rec = d.createObjectStore('records', { keyPath: 'id' });
        rec.createIndex('orderNo', 'orderNo');
        rec.createIndex('capturedAt', 'capturedAt');
        rec.createIndex('expiresAt', 'expiresAt');
        const dis = d.createObjectStore('disputes', { keyPath: 'id' });
        dis.createIndex('recordId', 'recordId');
        d.createObjectStore('settings', { keyPath: 'key' });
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
  await purgeExpired();
  return (await db()).get('records', id);
}

/** 최신순 목록. 호출 전에 만료 기록을 먼저 삭제한다. */
export async function listRecords(): Promise<OutboundRecord[]> {
  await purgeExpired();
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
export async function purgeExpired(now: Date = new Date()): Promise<number> {
  const d = await db();
  const nowIso = toKstIso(now);
  const keys = await d.getAllKeysFromIndex('records', 'expiresAt', IDBKeyRange.upperBound(nowIso));
  for (const k of keys) await deleteRecord(k);
  return keys.length;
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
