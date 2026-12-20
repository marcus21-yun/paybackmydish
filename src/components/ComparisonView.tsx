import type { OutboundRecord } from '../types/record';
import { formatKst } from '../lib/time';

type Props = {
  record: OutboundRecord | null;
  recordUrl: string | null;
  complaintUrl: string | null;
  complaintUploadedAt: string | null;
  complaintExif: string | null; // null → 확인 불가
};

function Slot({ title, url, children }: { title: string; url: string | null; children: React.ReactNode }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="mb-1 text-[12px] font-bold text-slate-700">{title}</p>
      <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg bg-slate-200 ring-1 ring-slate-300">
        {url ? (
          <img src={url} alt={title} className="h-full w-full object-contain" />
        ) : (
          <span className="px-2 text-center text-[12px] text-slate-500">사진을 선택하세요</span>
        )}
      </div>
      <div className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-slate-600">{children}</div>
    </div>
  );
}

/** 출고 원본 vs 고객 사진 나란히 비교 */
export default function ComparisonView({ record, recordUrl, complaintUrl, complaintUploadedAt, complaintExif }: Props) {
  return (
    <div className="flex gap-2.5">
      <Slot title="출고 원본" url={recordUrl}>
        {record ? (
          <>
            <p>주문번호 {record.orderNo}</p>
            <p>촬영 {formatKst(record.capturedAt)}</p>
            <p className="font-mono">SHA-256 {record.hashShort}…</p>
          </>
        ) : (
          <p>출고 기록을 선택하세요</p>
        )}
      </Slot>
      <Slot title="고객 컴플레인 사진" url={complaintUrl}>
        {complaintUrl ? (
          <>
            <p>업로드 {complaintUploadedAt ? formatKst(complaintUploadedAt) : '-'}</p>
            <p>EXIF 촬영시각 {complaintExif ?? '확인 불가'}</p>
          </>
        ) : (
          <p>고객이 보낸 사진을 올려 주세요</p>
        )}
      </Slot>
    </div>
  );
}
