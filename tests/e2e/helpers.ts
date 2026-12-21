import type { Page } from '@playwright/test';

export async function seedRecords(page: Page, count: number) {
  await page.evaluate(async (n) => {
    const req = indexedDB.open('paybackmydish', 2);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      req.onerror = () => reject(req.error); req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('records')) {
          const records = d.createObjectStore('records', { keyPath: 'id' });
          records.createIndex('orderNo', 'orderNo'); records.createIndex('capturedAt', 'capturedAt'); records.createIndex('expiresAt', 'expiresAt');
          const disputes = d.createObjectStore('disputes', { keyPath: 'id' }); disputes.createIndex('recordId', 'recordId');
          d.createObjectStore('settings', { keyPath: 'key' });
        }
        if (!d.objectStoreNames.contains('purgeLogs')) { const logs = d.createObjectStore('purgeLogs', { keyPath: 'id' }); logs.createIndex('purgedAt', 'purgedAt'); }
      };
    });
    const tx = db.transaction('records', 'readwrite');
    for (let i = 0; i < n; i++) {
      const capturedAt = new Date(Date.now() - i * 60_000).toISOString();
      tx.objectStore('records').put({
        id: `qa-${n}-${i}`, orderNo: `QA-${String(i).padStart(4, '0')}`, storeName: '모의 매장', capturedAt,
        exifCapturedAt: null, imageBlob: new Blob(['qa'], { type: 'image/jpeg' }), thumbDataUrl: '', width: 1, height: 1,
        originalByteSize: 2, storedByteSize: 2, sha256: 'a'.repeat(64), hashShort: 'aaaaaaaa', hashBasis: 'stored_jpeg',
        piiMasked: false, piiMaskCount: 0, pinned: false, retentionDays: 7,
        expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(), source: 'sample',
      });
    }
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); }); db.close();
  }, count);
}

export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
