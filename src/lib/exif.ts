import exifr from 'exifr';
import { formatLocal } from './time';

/** 고객 사진 EXIF 촬영시각. 없거나 파싱 실패(스크린샷·재압축)면 null → "확인 불가" */
export async function readExifTime(file: Blob): Promise<string | null> {
  try {
    const t = await exifr.parse(file, { tiff: true, exif: true });
    const d: unknown = t?.DateTimeOriginal ?? t?.CreateDate ?? t?.ModifyDate;
    if (d instanceof Date && !Number.isNaN(d.getTime())) return formatLocal(d);
    return null;
  } catch {
    return null;
  }
}
