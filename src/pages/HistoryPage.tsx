import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import RecordCard from '../components/RecordCard';
import { PersistentDisclaimer } from '../components/Disclaimer';
import { useToast } from '../components/Toast';
import { deleteRecord, getStorageHealth, listRecords, setRecordPin, updateRecord } from '../lib/storage';
import { dDay, formatKst } from '../lib/time';
import { fetchSample, saveOutbound } from '../lib/capture';
import type { OutboundRecord, StorageHealth } from '../types/record';

type ArchiveRecord = OutboundRecord & { note?: string; pinned?: boolean; retentionDays?: number; source: 'camera' | 'upload' | 'sample' };
type SearchRow = { record: ArchiveRecord; searchKey: string };
type Filter = 'all' | 'expiring' | 'disputed' | 'pinned';
const PAGE_SIZE = 40;

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase('ko-KR');

function readDisputedRecordIds(): Promise<Set<string>> {
  return new Promise((resolve) => {
    const request = indexedDB.open('paybackmydish');
    request.onerror = () => resolve(new Set());
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('disputes')) {
        db.close();
        resolve(new Set());
        return;
      }
      const tx = db.transaction('disputes', 'readonly');
      const rows = tx.objectStore('disputes').getAll();
      rows.onerror = () => resolve(new Set());
      rows.onsuccess = () => resolve(new Set((rows.result as Array<{ recordId?: string }>).flatMap((row) => row.recordId ? [row.recordId] : [])));
      tx.oncomplete = () => db.close();
    };
  });
}

function Detail({ record, onClose, onChanged, onDelete, onDispute }: {
  record: ArchiveRecord; onClose: () => void; onChanged: () => void; onDelete: () => void; onDispute: () => void;
}) {
  const [url, setUrl] = useState('');
  const [orderNo, setOrderNo] = useState(record.orderNo);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(record.imageBlob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [record]);
  const saveOrder = async () => {
    const value = orderNo.trim();
    if (!value || value === record.orderNo) return;
    await updateRecord({ ...record, orderNo: value });
    onChanged();
  };
  const togglePin = async () => {
    await setRecordPin(record.id, !record.pinned, 14);
    onChanged();
    onClose();
  };
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 sm:items-center">
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-slate-950 p-4 text-white sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <div><p className="text-[10px] font-black tracking-[0.14em] text-orange-400">ARCHIVE DETAIL</p><h2 className="text-base font-extrabold">출고 방어 기록</h2></div>
          <button onClick={onClose} className="inline-flex min-h-11 items-center rounded-full bg-white/10 px-3.5 text-sm font-bold ring-1 ring-white/15">닫기</button>
        </div>
        <img src={url} alt="출고 원본" className="mt-3 max-h-[44dvh] w-full rounded-xl bg-slate-900 object-contain ring-1 ring-slate-700" />
        <div className="mt-3 flex min-w-0 gap-2">
          <input value={orderNo} onChange={(e) => setOrderNo(e.target.value)} onBlur={saveOrder} aria-label="주문번호 수정" className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-[15px] font-bold" />
          <span className="self-center rounded-md bg-emerald-400 px-2 py-1 text-[11px] font-black text-emerald-950">{dDay(record.expiresAt)}</span>
        </div>
        <dl className="mt-3 space-y-1.5 text-[12px] text-slate-300">
          <div>저장시각 {formatKst(record.capturedAt)} (KST)</div><div>보관 만료 {formatKst(record.expiresAt)}</div>
          <div className="rounded-lg bg-slate-900 p-2 ring-1 ring-slate-700"><dt className="font-bold text-orange-400">SHA-256 · 저장본 해시 각인</dt><dd className="mt-1 break-all font-mono text-[11px] text-slate-200">{record.sha256}</dd></div>
        </dl>
        <button onClick={togglePin} className={`mt-4 min-h-11 w-full rounded-xl py-2.5 text-xs font-extrabold ring-1 ${record.pinned ? 'bg-amber-300 text-amber-950 ring-amber-200' : 'bg-white/10 text-slate-200 ring-white/15'}`}>
          {record.pinned ? '📌 분쟁 보존 해제' : '📌 분쟁 보존 14일로 연장'}
        </button>
        <div className="mt-2 flex gap-2">
          <button onClick={onDispute} className="min-w-0 flex-1 rounded-xl bg-orange-500 py-3 text-sm font-extrabold text-white">소명 PDF 만들기</button>
          <button onClick={onDelete} className="shrink-0 rounded-xl bg-red-500/15 px-4 py-3 text-sm font-bold text-red-300 ring-1 ring-red-500/30">삭제</button>
        </div>
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const nav = useNavigate();
  const [all, setAll] = useState<ArchiveRecord[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [disputedIds, setDisputedIds] = useState<Set<string>>(new Set());
  const [storage, setStorage] = useState<StorageHealth>({ persisted: null, usageBytes: null, quotaBytes: null, usageRatio: null, warning: false });
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounced(query, 80);
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState({ key: 'all:', count: PAGE_SIZE });
  const [open, setOpen] = useState<ArchiveRecord | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [toast, show] = useToast();

  const reload = useCallback(async () => {
    try {
      const [records, ids, storageState] = await Promise.all([listRecords(), readDisputedRecordIds(), getStorageHealth()]);
      setAll(records as ArchiveRecord[]); setDisputedIds(ids); setStorage(storageState); setLoadError('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : '기록 보관함을 불러오지 못했습니다.'); setAll([]);
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const indexed = useMemo<SearchRow[]>(() => (all ?? []).map((record) => ({
    record,
    searchKey: normalize([record.orderNo, formatKst(record.capturedAt), record.capturedAt.slice(0, 10), record.note ?? '', record.hashShort].join(' ')),
  })), [all]);
  const expiringCount = useMemo(() => indexed.filter(({ record }) => dDay(record.expiresAt) === 'D-1').length, [indexed]);
  const rows = useMemo(() => {
    const key = normalize(debouncedQuery.trim());
    return indexed.filter(({ searchKey }) => !key || searchKey.includes(key)).filter(({ record }) => {
      if (filter === 'expiring') return dDay(record.expiresAt) === 'D-1';
      if (filter === 'disputed') return disputedIds.has(record.id);
      if (filter === 'pinned') return Boolean(record.pinned);
      return true;
    }).map(({ record }) => record);
  }, [debouncedQuery, filter, indexed, disputedIds]);
  const pageKey = `${filter}:${debouncedQuery}`;
  const visibleCount = page.key === pageKey ? page.count : PAGE_SIZE;
  const visibleRows = useMemo(() => rows.slice(0, visibleCount), [rows, visibleCount]);

  const goDispute = (record: ArchiveRecord) => nav(`/dispute?recordId=${encodeURIComponent(record.id)}&record=${encodeURIComponent(record.id)}`);
  const remove = async (record: ArchiveRecord) => {
    if (!window.confirm('이 출고 기록과 사진을 삭제할까요? 되돌릴 수 없습니다.')) return;
    setOpen(null); setRemovingId(record.id);
    window.setTimeout(async () => {
      try { await deleteRecord(record.id); await reload(); show('기록을 안전하게 정리했습니다.'); }
      catch (error) { show(error instanceof Error ? error.message : '기록을 삭제하지 못했습니다.'); }
      finally { setRemovingId(null); }
    }, 280);
  };
  const addSample = async () => {
    try { await saveOutbound(await fetchSample('outbound-1.jpg'), 'SAMPLE-001', 'sample'); await reload(); }
    catch (error) { show(error instanceof Error ? error.message : '샘플을 불러오지 못했습니다.'); }
  };
  const storageWarning = storage.persisted === false || (storage.usageRatio ?? 0) >= 0.8;

  return (
    <div className="min-w-0 overflow-x-hidden bg-slate-100 p-3">
      <header className="rounded-2xl bg-slate-900 p-3 text-white shadow-sm">
        <p className="text-[10px] font-black tracking-[0.16em] text-orange-400">DEFENSE ARCHIVE</p><h1 className="mt-0.5 text-lg font-black tracking-tight">출고 방어력 보드</h1>
        <p className="mt-1 text-[11px] text-slate-400">저장본 해시와 보관 기한을 한눈에 관리하세요.</p>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {([['all', '보관 중', all?.length ?? 0], ['expiring', '곧 만료 D-1', expiringCount], ['disputed', '소명 완료', disputedIds.size]] as const).map(([id, label, count]) => (
            <button key={id} onClick={() => setFilter(id)} className={`min-w-0 rounded-xl px-1 py-2 text-center ring-1 ${filter === id ? 'bg-orange-500 ring-orange-400' : 'bg-slate-800 ring-slate-700'}`}>
              <span className="block truncate text-[9px] font-bold text-slate-200">{label}</span><strong className="text-base font-black">{count}건</strong>
            </button>
          ))}
        </div>
      </header>
      {storageWarning && <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[12px] text-amber-950" role="alert">
        <strong className="block font-black">⚠ 저장 방어 상태를 확인하세요</strong>
        {storage.persisted === false && <p className="mt-0.5">브라우저 자동 정리 시 기록이 지워질 수 있습니다.</p>}
        {(storage.usageRatio ?? 0) >= 0.8 && <p className="mt-0.5">저장 공간을 {Math.round((storage.usageRatio ?? 0) * 100)}% 사용 중입니다.</p>}
      </div>}
      <div className="mt-3 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-slate-200">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="주문번호 · 날짜 · 메모 · 해시 각인 검색" aria-label="출고 기록 검색" className="w-full min-w-0 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-[15px] outline-none focus:border-orange-500" />
        <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
          <p className="min-w-0 truncate text-[11px] text-slate-500">{all ? `${rows.length}건 표시 · 최신순` : '불러오는 중…'}</p>
          <button onClick={() => setFilter(filter === 'pinned' ? 'all' : 'pinned')} className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-[10px] font-bold ${filter === 'pinned' ? 'bg-amber-300 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>📌 Pin만</button>
        </div>
      </div>
      {loadError && <div className="mt-3 rounded-2xl border border-red-200 bg-white p-5 text-center" role="alert"><p className="text-sm font-bold text-red-700">보관함을 열지 못했습니다.</p><p className="mt-1 break-words text-[11px] text-slate-500">{loadError}</p><button onClick={reload} className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 text-xs font-bold text-white">다시 시도</button></div>}
      {!loadError && <div className="mt-3 space-y-3">{visibleRows.map((record) => <RecordCard key={record.id} record={record} removing={removingId === record.id} onOpen={() => setOpen(record)} onDispute={() => goDispute(record)} />)}</div>}
      {!loadError && visibleRows.length < rows.length && <button onClick={() => setPage({ key: pageKey, count: visibleCount + PAGE_SIZE })} className="mt-3 w-full rounded-xl bg-white py-3 text-sm font-extrabold text-slate-700 shadow-sm ring-1 ring-slate-300">더 보기 · {visibleRows.length}/{rows.length}건</button>}
      {!loadError && all && all.length === 0 && <div className="mt-8 rounded-2xl border-2 border-dashed border-slate-300 bg-white p-7 text-center"><p className="text-3xl">🗃️</p><p className="mt-2 text-sm font-extrabold text-slate-800">아직 각인된 출고 기록이 없어요.</p><p className="mt-1 text-[11px] text-slate-500">출고 사진을 저장하면 방어 카드가 쌓입니다.</p><button onClick={addSample} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 text-sm font-bold text-white">샘플 카드 불러오기</button></div>}
      {!loadError && all && all.length > 0 && rows.length === 0 && <div className="mt-8 text-center text-sm text-slate-500"><p>조건에 맞는 방어 카드가 없어요.</p><button onClick={() => { setQuery(''); setFilter('all'); }} className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-white px-4 text-xs font-bold text-slate-700 ring-1 ring-slate-300">검색·필터 초기화</button></div>}
      <PersistentDisclaimer className="mt-3" />
      {open && <Detail record={open} onClose={() => setOpen(null)} onChanged={reload} onDelete={() => remove(open)} onDispute={() => goDispute(open)} />}
      {toast}
    </div>
  );
}
