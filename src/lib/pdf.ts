import type { DisputeCase, ExportManifest, OutboundRecord } from '../types/record';

export const A4_W = 794;
export const A4_H = 1123;

const APP_VERSION = '0.1.0';

function safePart(value: string): string {
  return value.replace(/[^0-9A-Za-z가-힣_-]/g, '') || 'order';
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildExportManifest(record: OutboundRecord, dispute: DisputeCase): ExportManifest {
  const order = safePart(record.orderNo);
  return {
    schemaVersion: '3.1', appVersion: APP_VERSION, exportedAt: new Date().toISOString(), caseNo: dispute.caseNo,
    storeName: record.storeName, orderNo: record.orderNo, reason: dispute.reason,
    outbound: { filename: `outbound_${order}.jpg`, source: record.source, capturedAt: record.capturedAt, exifCapturedAt: record.exifCapturedAt, sha256: record.sha256, hashBasis: record.hashBasis, piiMasked: record.piiMasked, width: record.width, height: record.height, bytes: record.imageBlob.size },
    complaint: { filename: `complaint_${order}.jpg`, uploadedAt: dispute.complaintUploadedAt ?? dispute.createdAt, exifCapturedAt: dispute.complaintExifTime, sha256: dispute.complaintSha256 ?? '', bytes: dispute.complaintImageBlob?.size ?? 0 },
    disclaimer: '본 자료는 참고용이며 법률 자문이 아닙니다.',
  };
}

/** ZIP 의존성 없이 검증 가능한 원본 2종과 manifest를 개별 다운로드한다. */
export function exportVerificationPackage(record: OutboundRecord, dispute: DisputeCase): void {
  if (!dispute.complaintImageBlob || !dispute.complaintSha256) throw new Error('고객 사진 증빙이 없습니다');
  const manifest = buildExportManifest(record, dispute);
  download(record.imageBlob, manifest.outbound.filename);
  download(dispute.complaintImageBlob, manifest.complaint.filename);
  download(new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }), 'manifest.json');
}

/**
 * A4 비율 DOM(794×1123)을 html2canvas(배율 2)로 캡처해 jsPDF 1장에 넣는다.
 * 폰트 로드(document.fonts.ready) 뒤 캡처해 한글 깨짐을 막는다.
 */
export async function renderSheetToPdf(el: HTMLElement, filename: string): Promise<void> {
  await Promise.all([
    document.fonts.load('400 14px Pretendard', '출고 원본'),
    document.fonts.load('500 14px Pretendard', '출고 원본'),
    document.fonts.load('600 14px Pretendard', '출고 원본'),
    document.fonts.load('700 14px Pretendard', '출고 원본'),
  ]);
  await document.fonts.ready;
  await Promise.all(Array.from(el.querySelectorAll('img')).map((i) => i.decode().catch(() => undefined)));

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const canvas = await html2canvas(el, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    width: A4_W,
    height: A4_H,
    windowWidth: A4_W,
    windowHeight: A4_H,
    x: 0,
    y: 0,
    scrollX: 0,
    scrollY: 0,
    onclone: (doc) => {
      const wrap = doc.getElementById('pdf-sheet-wrap');
      if (wrap) {
        wrap.style.left = '0px';
        wrap.style.top = '0px';
      }
    },
  });
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  pdf.save(filename);
}
