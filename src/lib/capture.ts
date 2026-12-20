import type { OutboundRecord } from '../types/record';
import { sha256Hex } from './hash';
import { addRecord, getSetting } from './storage';
import { plusDaysKstIso, tempOrderNo, toKstIso } from './time';

export const DEFAULT_STORE_NAME = '내 매장';

async function makeThumb(blob: Blob): Promise<{ dataUrl: string; width: number; height: number }> {
  const bmp = await createImageBitmap(blob);
  const { width, height } = bmp;
  const scale = 240 / Math.max(width, height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width * Math.min(1, scale)));
  c.height = Math.max(1, Math.round(height * Math.min(1, scale)));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { dataUrl: c.toDataURL('image/jpeg', 0.7), width, height };
}

/** 사진 Blob → 해시·썸네일·만료일 포함 레코드로 IndexedDB 저장 */
export async function saveOutbound(
  blob: Blob,
  orderNoInput: string,
  source: OutboundRecord['source'],
): Promise<OutboundRecord> {
  const now = new Date();
  const [sha256, thumb, storeName] = await Promise.all([
    sha256Hex(blob),
    makeThumb(blob),
    getSetting<string>('storeName', DEFAULT_STORE_NAME),
  ]);
  const capturedAt = toKstIso(now);
  const rec: OutboundRecord = {
    id: crypto.randomUUID(),
    orderNo: orderNoInput.trim() || tempOrderNo(now),
    storeName,
    capturedAt,
    imageBlob: blob,
    thumbDataUrl: thumb.dataUrl,
    width: thumb.width,
    height: thumb.height,
    sha256,
    hashShort: sha256.slice(0, 8),
    expiresAt: plusDaysKstIso(capturedAt, 7),
    source,
  };
  await addRecord(rec);
  return rec;
}

export async function fetchSample(name: string): Promise<Blob> {
  const res = await fetch(`${import.meta.env.BASE_URL}samples/${name}`);
  if (!res.ok) throw new Error('샘플 사진을 불러오지 못했습니다');
  return res.blob();
}
