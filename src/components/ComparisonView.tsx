import { useState } from 'react';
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
  const [mode, setMode] = useState<'side' | 'overlay'>('side');
  const [split, setSplit] = useState(50);
  return (
    <div>
      <div className="mb-2 flex rounded-lg bg-slate-100 p-1" role="group" aria-label="사진 비교 방식">
        <button type="button" onClick={() => setMode('side')} aria-pressed={mode === 'side'} className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-md px-2 py-1.5 text-[12px] font-bold ${mode === 'side' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>나란히 보기</button>
        <button type="button" onClick={() => setMode('overlay')} aria-pressed={mode === 'overlay'} className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-md px-2 py-1.5 text-[12px] font-bold ${mode === 'overlay' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>슬라이더 겹쳐보기</button>
      </div>
      {mode === 'overlay' && recordUrl && complaintUrl ? (
        <div>
          <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-slate-200 ring-1 ring-slate-300">
            <img src={recordUrl} alt="출고 원본" className="absolute inset-0 h-full w-full object-contain" />
            <img src={complaintUrl} alt="고객 컴플레인 사진" className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
            <div className="absolute inset-y-0 w-0.5 bg-orange-500" style={{ left: `${split}%` }} aria-hidden="true" />
          </div>
          <input className="mt-2 h-11 w-full accent-orange-500" type="range" min="0" max="100" value={split} onChange={(e) => setSplit(Number(e.target.value))} aria-label="고객 사진 표시 비율" />
          <div className="flex justify-between text-[11px] text-slate-600"><span>고객 사진 {split}%</span><span>출고 원본</span></div>
          <p className="mt-1 text-[11px] text-slate-600">고객 EXIF 촬영시각 {complaintExif ?? '확인 불가'}</p>
        </div>
      ) : <div className="flex gap-2.5">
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
      </div>}
    </div>
  );
}
