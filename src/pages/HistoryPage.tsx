import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import RecordCard from '../components/RecordCard';
import { useToast } from '../components/Toast';
import { deleteRecord, listRecords, updateRecord } from '../lib/storage';
import { dDay, formatKst } from '../lib/time';
import { fetchSample, saveOutbound } from '../lib/capture';
import type { OutboundRecord } from '../types/record';

function useDebounced<T>(v: T, ms: number): T {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = window.setTimeout(() => setD(v), ms);
    return () => window.clearTimeout(t);
  }, [v, ms]);
  return d;
}

function Detail({
  record,
  onClose,
  onChanged,
  onDispute,
}: {
  record: OutboundRecord;
  onClose: () => void;
  onChanged: () => void;
  onDispute: () => void;
}) {
  const [url, setUrl] = useState('');
  const [orderNo, setOrderNo] = useState(record.orderNo);
  useEffect(() => {
    const u = URL.createObjectURL(record.imageBlob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [record]);

  const saveOrder = async () => {
    const v = orderNo.trim();
    if (!v || v === record.orderNo) return;
    await updateRecord({ ...record, orderNo: v });
    onChanged();
  };
  const remove = async () => {
    if (!window.confirm('이 출고 기록과 사진을 삭제할까요? 되돌릴 수 없습니다.')) return;
    await deleteRecord(record.id);
    onChanged();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">출고 원본</h2>
          <button onClick={onClose} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold">
            닫기
          </button>
        </div>
        <img src={url} alt="출고 원본" className="mt-3 max-h-[50dvh] w-full rounded-lg bg-slate-200 object-contain" />
        <div className="mt-3 flex gap-2">
          <input
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value)}
            onBlur={saveOrder}
            aria-label="주문번호 수정"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-[15px] font-bold"
          />
          <span className="self-center rounded-full bg-slate-100 px-2 py-1 text-[11px] font-bold">{dDay(record.expiresAt)}</span>
        </div>
        <dl className="mt-2 space-y-1 text-[12px] text-slate-600">
          <div>촬영시각 {formatKst(record.capturedAt)} (KST)</div>
          <div>만료 {formatKst(record.expiresAt)}</div>
          <div>
            SHA-256
            <p className="break-all font-mono text-[11px] text-slate-800">{record.sha256}</p>
          </div>
        </dl>
        <div className="mt-4 flex gap-2">
          <button onClick={onDispute} className="flex-1 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white">
            소명 PDF 만들기
          </button>
          <button onClick={remove} className="rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-600">
            삭제
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const nav = useNavigate();
  const [all, setAll] = useState<OutboundRecord[] | null>(null);
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 200);
  const [open, setOpen] = useState<OutboundRecord | null>(null);
  const [toast, show] = useToast();

  const reload = useCallback(async () => setAll(await listRecords()), []);
  useEffect(() => {
    reload();
  }, [reload]);

  const rows = useMemo(() => {
    if (!all) return [];
    const k = dq.trim().toLowerCase();
    if (!k) return all;
    return all.filter((r) => `${r.orderNo} ${formatKst(r.capturedAt)}`.toLowerCase().includes(k));
  }, [all, dq]);

  const goDispute = (r: OutboundRecord) => nav(`/dispute?record=${encodeURIComponent(r.id)}`);

  const addSample = async () => {
    try {
      await saveOutbound(await fetchSample('outbound-1.jpg'), 'SAMPLE-001', 'sample');
      await reload();
    } catch (e) {
      show(e instanceof Error ? e.message : '샘플을 불러오지 못했습니다');
    }
  };

  return (
    <div className="p-3">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="주문번호 또는 날짜(예: 2026-12-20)"
        aria-label="출고 기록 검색"
        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-[15px]"
      />
      <p className="mt-2 text-[12px] text-slate-500">
        {all ? `${rows.length}건` : '불러오는 중…'} · 최신순 · 7일이 지난 기록은 자동 삭제됩니다
      </p>

      <div className="mt-2 space-y-2">
        {rows.map((r) => (
          <RecordCard key={r.id} record={r} onOpen={() => setOpen(r)} onDispute={() => goDispute(r)} />
        ))}
      </div>

      {all && all.length === 0 && (
        <div className="mt-10 text-center text-sm text-slate-500">
          <p>아직 출고 기록이 없어요.</p>
          <button onClick={addSample} className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white">
            샘플 출고 원본 불러오기
          </button>
        </div>
      )}
      {all && all.length > 0 && rows.length === 0 && (
        <p className="mt-10 text-center text-sm text-slate-500">검색 결과가 없어요.</p>
      )}

      {open && (
        <Detail
          record={open}
          onClose={() => setOpen(null)}
          onChanged={reload}
          onDispute={() => goDispute(open)}
        />
      )}
      {toast}
    </div>
  );
}
