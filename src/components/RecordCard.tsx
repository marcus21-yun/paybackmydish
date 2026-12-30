import type { OutboundRecord } from '../types/record';
import { dDay, formatKst } from '../lib/time';

type ArchiveRecord = OutboundRecord & {
  note?: string;
  pinned?: boolean;
  retentionDays?: number;
  source: 'camera' | 'upload' | 'sample';
};

type Props = { record: ArchiveRecord; onOpen: () => void; onDispute: () => void; removing?: boolean };

const SOURCE_STYLE: Record<ArchiveRecord['source'], { label: string; className: string }> = {
  camera: { label: '카메라', className: 'bg-sky-100 text-sky-800 ring-sky-200' },
  upload: { label: '업로드', className: 'bg-violet-100 text-violet-800 ring-violet-200' },
  sample: { label: '샘플', className: 'bg-slate-200 text-slate-700 ring-slate-300' },
};

function remainingRatio(expiresAt: string, retentionDays = 7) {
  const remaining = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.min(100, (remaining / (retentionDays * 86_400_000)) * 100));
}

export default function RecordCard({ record, onOpen, onDispute, removing = false }: Props) {
  const d = dDay(record.expiresAt);
  const urgent = d === 'D-0' || d === 'D-1';
  const source = SOURCE_STYLE[record.source] ?? SOURCE_STYLE.sample;
  const gauge = remainingRatio(record.expiresAt, record.retentionDays);

  return (
    <article className={`overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-md transition-all duration-300 ${removing ? 'translate-x-6 scale-95 opacity-0' : 'translate-x-0 opacity-100'}`}>
      <div className="flex gap-3 p-3">
        <button onClick={onOpen} className="shrink-0 self-start" aria-label={`${record.orderNo} 상세 보기`}>
          <img src={record.thumbDataUrl} alt="" className="h-[88px] w-[88px] rounded-xl bg-slate-800 object-cover ring-1 ring-slate-600" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <button onClick={onOpen} className="flex min-h-11 min-w-0 items-center text-left text-[15px] font-extrabold tracking-tight">
              <span className="truncate">{record.orderNo}</span>
            </button>
            <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-black ${urgent ? 'bg-red-500 text-white' : 'bg-emerald-400 text-emerald-950'}`}>{d}</span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-slate-400">{formatKst(record.capturedAt)}</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ring-1 ${source.className}`}>{source.label}</span>
            {record.pinned && <span className="rounded-md bg-amber-300 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-950 ring-1 ring-amber-200">📌 분쟁 보존</span>}
          </div>
          <div className="mt-2 rounded-lg bg-slate-950 px-2 py-1.5 ring-1 ring-slate-700">
            <span className="text-[9px] font-bold tracking-[0.12em] text-orange-400">해시 각인</span>
            <p className="truncate font-mono text-[13px] font-black tracking-wider text-orange-200">{record.hashShort}…</p>
          </div>
        </div>
      </div>
      <div className="border-t border-slate-700 bg-slate-800/80 px-3 py-2.5">
        <div className="flex items-center justify-between text-[10px] font-bold">
          <span className="text-slate-300">방어 유지력</span>
          <span className={urgent ? 'text-red-300' : 'text-emerald-300'}>{Math.round(gauge)}%</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-700" aria-label={`방어 유지력 ${Math.round(gauge)}%`}>
          <div className={`h-full rounded-full transition-[width] ${urgent ? 'bg-red-500' : 'bg-emerald-400'}`} style={{ width: `${gauge}%` }} />
        </div>
        <div className="mt-2 flex gap-2">
          <button onClick={onOpen} className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-lg bg-white/10 px-2 text-[11px] font-extrabold ring-1 ring-white/15">상세 보기</button>
          <button onClick={onDispute} className="inline-flex min-h-11 min-w-0 flex-[1.45] items-center justify-center rounded-lg bg-orange-500 px-2 text-[11px] font-extrabold text-white active:bg-orange-600">소명 PDF 만들기</button>
        </div>
      </div>
    </article>
  );
}
