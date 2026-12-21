import exifr from 'exifr';
import type { CaptureSource, OutboundRecord } from '../types/record';
import { sha256Hex } from './hash';
import { addRecord, getSetting } from './storage';
import { formatLocal, plusDaysKstIso, tempOrderNo, toKstIso } from './time';

export const DEFAULT_STORE_NAME = '내 매장';
export const MAX_IMAGE_EDGE = 1920;

export type MaskRect = { x: number; y: number; width: number; height: number };
export type PreparedImage = { blob: Blob; width: number; height: number; originalByteSize: number; exifCapturedAt: string | null };

function canvasToBlob(canvas: HTMLCanvasElement, quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('사진 변환에 실패했습니다')), 'image/jpeg', quality));
}

async function readExif(blob: Blob, source: CaptureSource): Promise<string | null> {
  if (source !== 'upload') return null;
  try {
    const data = await exifr.parse(blob, { tiff: true, exif: true });
    const date = data?.DateTimeOriginal ?? data?.CreateDate ?? data?.ModifyDate;
    return date instanceof Date ? formatLocal(date) : date ? String(date) : null;
  } catch { return null; }
}

/** 원본 EXIF를 먼저 읽고, 긴 변 1920px 이하 JPEG(q=.90)로 정규화. */
export async function prepareImage(input: Blob, source: CaptureSource): Promise<PreparedImage> {
  const [bitmap, exifCapturedAt] = await Promise.all([createImageBitmap(input), readExif(input, source)]);
  try {
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
    return { blob: await canvasToBlob(canvas), width, height, originalByteSize: input.size, exifCapturedAt };
  } finally { bitmap.close(); }
}

/** 0~1 정규화 좌표의 검정 사각형을 픽셀에 비가역 합성. */
export async function applyMasks(image: PreparedImage, masks: MaskRect[]): Promise<PreparedImage> {
  if (!masks.length) return image;
  const bitmap = await createImageBitmap(image.blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0); ctx.fillStyle = '#000';
    for (const mask of masks) ctx.fillRect(mask.x * image.width, mask.y * image.height, mask.width * image.width, mask.height * image.height);
    return { ...image, blob: await canvasToBlob(canvas) };
  } finally { bitmap.close(); }
}

async function makeThumb(blob: Blob, width: number, height: number): Promise<string> {
  const bitmap = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, 240 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.7);
  } finally { bitmap.close(); }
}

export async function savePreparedOutbound(prepared: PreparedImage, orderNoInput: string, source: CaptureSource, piiMaskCount = 0): Promise<OutboundRecord> {
  const now = new Date();
  const [sha256, thumbDataUrl, storeName] = await Promise.all([sha256Hex(prepared.blob), makeThumb(prepared.blob, prepared.width, prepared.height), getSetting<string>('storeName', DEFAULT_STORE_NAME)]);
  const capturedAt = toKstIso(now);
  const rec: OutboundRecord = {
    id: crypto.randomUUID(), orderNo: orderNoInput.trim() || tempOrderNo(now), storeName, capturedAt,
    exifCapturedAt: prepared.exifCapturedAt, imageBlob: prepared.blob, thumbDataUrl,
    width: prepared.width, height: prepared.height, originalByteSize: prepared.originalByteSize,
    storedByteSize: prepared.blob.size, sha256, hashShort: sha256.slice(0, 8), hashBasis: 'stored_jpeg',
    piiMasked: piiMaskCount > 0, piiMaskCount, pinned: false, retentionDays: 7,
    expiresAt: plusDaysKstIso(capturedAt, 7), source,
  };
  await addRecord(rec); return rec;
}

/** 마스킹을 건너뛰는 즉시 저장 경로. */
export async function saveOutbound(blob: Blob, orderNoInput: string, source: CaptureSource): Promise<OutboundRecord> {
  return savePreparedOutbound(await prepareImage(blob, source), orderNoInput, source);
}

export async function fetchSample(name: string): Promise<Blob> {
  const res = await fetch(`${import.meta.env.BASE_URL}samples/${name}`);
  if (!res.ok) throw new Error('샘플 사진을 불러오지 못했습니다');
  return res.blob();
}
