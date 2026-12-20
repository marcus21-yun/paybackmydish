import type { OutboundRecord } from '../types/record';
import { dDay, formatKst } from '../lib/time';

type Props = {
  record: OutboundRecord;
  onOpen: () => void;
  onDispute: () => void;
};

export default function RecordCard({ record, onOpen, onDispute }: Props) {
  const d = dDay(record.expiresAt);
  const urgent = d === 'D-0' || d === 'D-1';
  return (
    <div className="flex gap-3 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-slate-200">
      <button onClick={onOpen} className="shrink-0" aria-label={`${record.orderNo} 상세 보기`}>
        <img src={record.thumbDataUrl} alt="" className="h-20 w-20 rounded-lg bg-slate-200 object-cover" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <button onClick={onOpen} className="min-w-0 truncate text-left text-[15px] font-bold">
            {record.orderNo}
          </button>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${urgent ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}`}
          >
            {d}
          </span>
        </div>
        <p className="mt-0.5 text-[12px] text-slate-500">{formatKst(record.capturedAt)}</p>
        <p className="font-mono text-[12px] text-slate-500">SHA-256 {record.hashShort}…</p>
        <button
          onClick={onDispute}
          className="mt-1.5 rounded-lg bg-orange-500 px-3 py-1.5 text-[12px] font-bold text-white active:bg-orange-600"
        >
          소명 PDF 만들기
        </button>
      </div>
    </div>
  );
}
