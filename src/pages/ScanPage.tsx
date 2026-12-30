import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PurposeBanner from '../components/PurposeBanner';
import { PersistentDisclaimer } from '../components/Disclaimer';
import CameraFrame, { type CameraHandle, type CameraState } from '../components/CameraFrame';
import { useToast } from '../components/Toast';
import { applyMasks, fetchSample, prepareImage, savePreparedOutbound, type MaskRect, type PreparedImage } from '../lib/capture';
import { createScanSound, type ScanSound } from '../lib/sound';
import { getStorageHealth, listRecords, purgeExpired, setRecordPin } from '../lib/storage';
import { kstDateKey } from '../lib/time';
import type { CaptureSource, OutboundRecord, StorageHealth } from '../types/record';

const MOTION_THRESHOLD = 6;
const STILL_MS = 1000;
type Pending = { image: PreparedImage; source: CaptureSource; orderNo: string };

function mb(bytes: number | null) { return bytes === null ? null : Math.max(0.1, bytes / 1024 / 1024).toFixed(1); }

function MaskEditor({ pending, onCancel, onSave }: { pending: Pending; onCancel(): void; onSave(masks: MaskRect[]): void }) {
  const stage = useRef<HTMLDivElement>(null);
  const [masks, setMasks] = useState<MaskRect[]>([]);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<MaskRect | null>(null);
  const url = useMemo(() => URL.createObjectURL(pending.image.blob), [pending.image.blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const point = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const rect = (a: { x: number; y: number }, b: { x: number; y: number }): MaskRect => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });
  return <div className="absolute inset-0 z-40 flex flex-col bg-slate-950/95 p-3 text-white" role="dialog" aria-label="영수증 개인정보 가리기">
    <div className="mb-2 flex items-center justify-between"><div><b className="text-sm">영수증 개인정보 가리기</b><p className="text-[11px] text-slate-300">이름·전화·주소를 드래그해 검정 블록으로 덮으세요.</p></div><button onClick={onCancel} className="inline-flex min-h-11 items-center rounded-lg bg-slate-700 px-3 text-xs font-bold">취소</button></div>
    <div ref={stage} className="relative min-h-0 flex-1 overflow-hidden rounded-lg bg-black" style={{ touchAction: 'none' }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const p = point(e); setStart(p); setDraft({ ...p, width: 0, height: 0 }); }}
      onPointerMove={(e) => { if (start) setDraft(rect(start, point(e))); }}
      onPointerUp={() => { if (draft && draft.width > .01 && draft.height > .01) setMasks((v) => [...v, draft]); setStart(null); setDraft(null); }}>
      <img src={url} alt="마스킹 대상" className="h-full w-full object-contain" draggable={false} />
      {[...masks, ...(draft ? [draft] : [])].map((m, i) => <span key={i} className="absolute bg-black" style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%`, width: `${m.width * 100}%`, height: `${m.height * 100}%` }} />)}
    </div>
    <div className="mt-2 grid grid-cols-4 gap-2 text-xs font-bold">
      <button onClick={() => setMasks((v) => v.slice(0, -1))} disabled={!masks.length} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-700 px-1 py-2 leading-tight disabled:opacity-40">되돌리기</button>
      <button onClick={() => setMasks([])} disabled={!masks.length} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-700 px-1 py-2 leading-tight disabled:opacity-40">전체 초기화</button>
      <button onClick={() => onSave([])} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-600 px-1 py-2 leading-tight">가림 없이 저장</button>
      <button onClick={() => onSave(masks)} disabled={!masks.length} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-orange-500 px-1 py-2 leading-tight disabled:opacity-40">{masks.length}곳 적용</button>
    </div>
  </div>;
}

export default function ScanPage() {
  const cam = useRef<CameraHandle>(null); const fileRef = useRef<HTMLInputElement>(null);
  const [camState, setCamState] = useState<CameraState>('loading'); const [orderNo, setOrderNo] = useState('');
  const [auto, setAuto] = useState(false); const [last, setLast] = useState<OutboundRecord | null>(null);
  const [busy, setBusy] = useState(false); const [pending, setPending] = useState<Pending | null>(null);
  const [feedback, setFeedback] = useState(false); const [combo, setCombo] = useState(0); const [today, setToday] = useState(0);
  const [soundOn, setSoundOn] = useState(false); const [health, setHealth] = useState<StorageHealth | null>(null);
  const [wake, setWake] = useState<'active' | 'inactive' | 'unsupported'>('inactive'); const [showNotice, setShowNotice] = useState(false);
  const [toast, show] = useToast(); const busyRef = useRef(false); const orderRef = useRef(''); orderRef.current = orderNo;
  const soundRef = useRef<ScanSound | null>(null); const feedbackTimer = useRef<number | undefined>(undefined);

  const refreshHealth = useCallback(async (persist = false) => setHealth(await getStorageHealth(persist)), []);
  useEffect(() => { void purgeExpired(new Date(), 'startup'); void refreshHealth(true); void listRecords().then((rows) => setToday(rows.filter((r) => kstDateKey(r.capturedAt) === kstDateKey()).length)); }, [refreshHealth]);
  useEffect(() => { const visible = () => { if (document.visibilityState === 'visible') { void purgeExpired(new Date(), 'visibility'); void refreshHealth(); } }; document.addEventListener('visibilitychange', visible); return () => document.removeEventListener('visibilitychange', visible); }, [refreshHealth]);

  useEffect(() => {
    if (!('wakeLock' in navigator)) { setWake('unsupported'); return; }
    let sentinel: WakeLockSentinel | null = null;
    const acquire = async () => { if (document.visibilityState !== 'visible') return; try { sentinel = await navigator.wakeLock.request('screen'); setWake('active'); sentinel.addEventListener('release', () => { sentinel = null; setWake('inactive'); }, { once: true }); } catch { setWake('inactive'); } };
    const visible = () => { if (document.visibilityState === 'visible' && !sentinel) void acquire(); };
    void acquire(); document.addEventListener('visibilitychange', visible);
    return () => { document.removeEventListener('visibilitychange', visible); void sentinel?.release(); };
  }, []);

  const afterSave = useCallback((rec: OutboundRecord) => {
    setLast(rec); setOrderNo(''); setToday((n) => n + 1); setCombo((n) => n + 1); setFeedback(true);
    navigator.vibrate?.(25); if (soundOn) { soundRef.current ??= createScanSound(); soundRef.current?.play(); }
    window.clearTimeout(feedbackTimer.current); feedbackTimer.current = window.setTimeout(() => setFeedback(false), 900); void refreshHealth();
  }, [refreshHealth, soundOn]);

  const prepare = useCallback(async (blob: Blob, source: CaptureSource) => {
    if (busyRef.current) return; busyRef.current = true; setBusy(true);
    try { setPending({ image: await prepareImage(blob, source), source, orderNo: orderRef.current }); }
    catch (e) { show(e instanceof Error ? e.message : '사진을 준비하지 못했습니다'); }
    finally { busyRef.current = false; setBusy(false); }
  }, [show]);
  const savePending = async (masks: MaskRect[]) => {
    if (!pending || busyRef.current) return; busyRef.current = true; setBusy(true);
    try { const final = await applyMasks(pending.image, masks); afterSave(await savePreparedOutbound(final, pending.orderNo, pending.source, masks.length)); setPending(null); }
    catch (e) { show(e instanceof Error ? e.message : '저장에 실패했습니다'); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const shoot = useCallback(async () => { if (cam.current) await prepare(await cam.current.capture(), 'camera'); }, [prepare]);
  const fromFile = (file?: File) => { if (file) void prepare(file, 'upload'); };
  const loadSample = () => void fetchSample('outbound-1.jpg').then((b) => prepare(b, 'sample')).catch(() => show('샘플 사진을 불러오지 못했습니다'));

  useEffect(() => { if (!auto || camState !== 'ready') return; let prev: Uint8Array | null = null, armed = false, still: number | null = null; const id = window.setInterval(() => { const cur = cam.current?.sample(); if (!cur) return; if (prev) { let sum = 0; for (let i = 0; i < cur.length; i++) sum += Math.abs(cur[i] - prev[i]); if (sum / cur.length > MOTION_THRESHOLD) { armed = true; still = null; } else if (armed) { still ??= Date.now(); if (Date.now() - still >= STILL_MS) { armed = false; void shoot(); } } } prev = cur; }, 250); return () => clearInterval(id); }, [auto, camState, shoot]);
  useEffect(() => () => { clearTimeout(feedbackTimer.current); soundRef.current?.close(); }, []);

  const storageLabel = !health ? '저장소 확인 중' : health.persisted === null ? '용량 정보 미지원' : health.warning ? `저장 용량 주의 · ${mb(health.usageBytes)}MB` : `${health.persisted ? '저장 보호됨' : '임시 저장 주의'} · ${mb(health.usageBytes)}MB`;
  return <div className="relative flex h-full flex-col"><PurposeBanner />
    <div className="flex flex-wrap gap-1 bg-slate-900 px-3 pb-2 text-[10.5px] font-bold text-white">
      <span className="rounded-full bg-emerald-600 px-2 py-1">오늘 {today}건 보호</span><span className="rounded-full bg-orange-500 px-2 py-1">🔥 {combo} 콤보</span>
      <span className={`rounded-full px-2 py-1 ${health?.warning || health?.persisted === false ? 'bg-amber-600' : 'bg-slate-700'}`}>{storageLabel}</span>
      <span className={`rounded-full px-2 py-1 ${wake === 'active' ? 'bg-sky-600' : 'bg-amber-600'}`}>{wake === 'active' ? '화면 꺼짐 방지' : '화면 자동 꺼짐 주의'}</span>
    </div>
    <div className="relative min-h-0 flex-1 bg-black">{camState !== 'denied' ? <CameraFrame ref={cam} onState={setCamState} /> : <div className="flex h-full flex-col items-center justify-center gap-3 bg-slate-800 p-6 text-center text-slate-100"><b>카메라를 사용할 수 없습니다</b><button onClick={() => fileRef.current?.click()} className="inline-flex min-h-11 items-center rounded-lg bg-white px-3 text-sm font-bold text-slate-900">사진 올리기</button><button onClick={loadSample} className="inline-flex min-h-11 items-center rounded-lg bg-orange-500 px-3 text-sm font-bold">샘플 사진</button></div>}
      {feedback && <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden"><div className="pb-scanline absolute inset-y-0 w-1 bg-orange-400 shadow-[0_0_18px_6px_rgba(251,146,60,.8)]" style={{ animationDuration: '400ms' }}/><div className="absolute inset-0 animate-pulse bg-white/40 motion-reduce:animate-none"/><div className="pb-pop absolute inset-0 flex items-center justify-center"><span className="-rotate-6 rounded-lg border-4 border-emerald-300 bg-emerald-700/90 px-5 py-3 text-xl font-black text-white shadow-xl">방어 완료!</span></div></div>}
    </div>
    <div className="shrink-0 space-y-2 bg-white px-3 py-2"><div className="flex gap-2"><input value={orderNo} onChange={(e) => setOrderNo(e.target.value)} placeholder="주문번호 (비우면 임시번호)" className="min-h-11 min-w-0 flex-1 rounded-lg border px-3 py-2"/><button onClick={() => setAuto((v) => !v)} className={`min-h-11 rounded-lg px-3 text-xs font-bold ${auto ? 'bg-orange-500 text-white' : 'bg-slate-100'}`}>자동 {auto ? 'ON' : 'OFF'}</button></div>
      <div className="flex items-center justify-center gap-2.5"><button onClick={() => fileRef.current?.click()} className="inline-flex min-h-11 items-center rounded-lg bg-slate-100 px-3 text-xs font-bold">사진 올리기</button><button onClick={() => void shoot()} disabled={camState !== 'ready' || busy} className="pb-pulse h-[66px] w-[66px] rounded-full border-4 border-slate-300 bg-orange-500 text-sm font-bold text-white disabled:bg-slate-300 motion-reduce:animate-none">{busy ? '처리 중' : '촬영'}</button><button onClick={loadSample} className="inline-flex min-h-11 items-center rounded-lg bg-slate-100 px-3 text-xs font-bold">샘플</button><button onClick={() => { setSoundOn((v) => !v); soundRef.current ??= createScanSound(); }} aria-pressed={soundOn} aria-label={soundOn ? '촬영 소리 끄기' : '촬영 소리 켜기'} className={`inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-bold ${soundOn ? 'bg-orange-500 text-white' : 'bg-slate-100'}`}>{soundOn ? '🔊' : '🔇'} 소리 {soundOn ? 'ON' : 'OFF'}</button></div>
      {last && <div className="flex items-center gap-2 text-[11px]"><Link to="/history" className="inline-flex min-h-11 min-w-0 flex-1 items-center truncate">방금 저장 · <b>{last.orderNo}</b> · {last.hashShort} → 기록 보기</Link><button onClick={() => void setRecordPin(last.id, !last.pinned, 14).then(setLast)} className={`min-h-11 shrink-0 rounded px-3 font-bold ${last.pinned ? 'bg-orange-500 text-white' : 'bg-slate-100'}`}>{last.pinned ? '분쟁 보존 D-14' : '분쟁 보존(Pin)'}</button></div>}
      <button onClick={() => setShowNotice((v) => !v)} className="flex min-h-11 w-full items-center justify-between rounded-lg bg-amber-50 px-3 text-[11px] font-bold text-amber-800"><span>영수증 개인정보 가림 권장</span><span>{showNotice ? '▲' : '▼'}</span></button>{showNotice && <p className="text-[11px] text-slate-600">고객 이름·연락처·주소를 가린 후 저장하세요. 기본 7일 후 자동 삭제됩니다.</p>}
      <PersistentDisclaimer />
    </div>
    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; fromFile(f); }}/>
    {pending && <MaskEditor pending={pending} onCancel={() => setPending(null)} onSave={(m) => void savePending(m)}/>} {toast}
  </div>;
}
