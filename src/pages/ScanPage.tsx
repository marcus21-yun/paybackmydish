import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PurposeBanner from '../components/PurposeBanner';
import CameraFrame, { type CameraHandle, type CameraState } from '../components/CameraFrame';
import { useToast } from '../components/Toast';
import { fetchSample, saveOutbound } from '../lib/capture';
import type { OutboundRecord } from '../types/record';

const MOTION_THRESHOLD = 6; // 평균 밝기 차이(0~255)
const STILL_MS = 1000;

export default function ScanPage() {
  const cam = useRef<CameraHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [camState, setCamState] = useState<CameraState>('loading');
  const [orderNo, setOrderNo] = useState('');
  const [auto, setAuto] = useState(false);
  const [last, setLast] = useState<OutboundRecord | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  const [toast, show] = useToast();
  const busyRef = useRef(false);
  const orderRef = useRef('');
  orderRef.current = orderNo;
  const savedTimer = useRef<number | undefined>(undefined);

  const afterSave = useCallback((rec: OutboundRecord) => {
    setLast(rec);
    setOrderNo('');
    setSaved(true);
    navigator.vibrate?.(30);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 3500);
  }, []);

  const guarded = useCallback(
    async (fn: () => Promise<OutboundRecord>) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      try {
        afterSave(await fn());
      } catch (e) {
        show(e instanceof Error ? e.message : '저장에 실패했습니다');
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [afterSave, show],
  );

  const shoot = useCallback(
    () =>
      guarded(async () => {
        const blob = await cam.current!.capture();
        return saveOutbound(blob, orderRef.current, 'camera');
      }),
    [guarded],
  );

  const fromFile = (f: File | undefined) => {
    if (!f) return;
    guarded(() => saveOutbound(f, orderRef.current, 'sample'));
  };

  const loadSample = () =>
    guarded(async () => saveOutbound(await fetchSample('outbound-1.jpg'), orderRef.current || 'SAMPLE-001', 'sample'));

  // 자동 촬영: 움직임이 한 번 감지된 뒤 화면이 1초간 멈추면 촬영, 다시 움직임이 있어야 재장전
  useEffect(() => {
    if (!auto || camState !== 'ready') return;
    let prev: Uint8Array | null = null;
    let armed = false;
    let stillSince: number | null = null;
    const id = window.setInterval(() => {
      const cur = cam.current?.sample();
      if (!cur) return;
      if (prev) {
        let sum = 0;
        for (let i = 0; i < cur.length; i++) sum += Math.abs(cur[i] - prev[i]);
        const moving = sum / cur.length > MOTION_THRESHOLD;
        if (moving) {
          armed = true;
          stillSince = null;
        } else if (armed) {
          stillSince ??= Date.now();
          if (Date.now() - stillSince >= STILL_MS) {
            armed = false;
            stillSince = null;
            shoot();
          }
        }
      }
      prev = cur;
    }, 250);
    return () => window.clearInterval(id);
  }, [auto, camState, shoot]);

  useEffect(() => () => window.clearTimeout(savedTimer.current), []);

  return (
    <div className="flex h-full flex-col">
      <PurposeBanner />
      {/* 카메라 */}
      <div className="relative min-h-0 flex-1 bg-black">
        {camState !== 'denied' ? (
          <CameraFrame ref={cam} onState={setCamState} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-slate-800 p-6 text-center text-slate-100">
            <p className="text-base font-bold">카메라를 사용할 수 없습니다</p>
            <p className="text-[13px] leading-relaxed text-slate-300">
              카메라 권한이 거부됐거나 HTTPS가 아닙니다. 브라우저 설정에서 권한을 허용하거나, 아래 버튼으로 사진을 올려
              체험할 수 있어요.
            </p>
            <div className="flex gap-2">
              <button onClick={() => fileRef.current?.click()} className="rounded-lg bg-white px-3 py-2 text-sm font-bold text-slate-900">
                사진 올리기
              </button>
              <button onClick={loadSample} className="rounded-lg bg-orange-500 px-3 py-2 text-sm font-bold text-white">
                샘플 사진 사용
              </button>
            </div>
          </div>
        )}
        {saved && last && (
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-emerald-600/95 px-3 py-2 text-[13px] font-semibold text-white shadow-lg">
            저장 완료 (고객 얼굴 미촬영 · 7일 후 자동 삭제)
          </div>
        )}
      </div>

      {/* 컨트롤 */}
      <div className="shrink-0 space-y-2 bg-white px-3 pb-2 pt-2.5">
        <div className="flex items-center gap-2">
          <input
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value)}
            inputMode="text"
            placeholder="주문번호 (비우면 임시번호)"
            aria-label="주문번호"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-[15px]"
          />
          <button
            onClick={() => setAuto((v) => !v)}
            aria-pressed={auto}
            className={`shrink-0 rounded-lg px-3 py-2.5 text-[13px] font-bold ${auto ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600'}`}
          >
            자동 {auto ? 'ON' : 'OFF'}
          </button>
        </div>
        <p className="-mt-1 text-[11px] text-slate-400">주문번호 자동 인식 — Phase 2</p>

        <div className="flex items-center gap-3">
          <button
            onClick={shoot}
            disabled={camState !== 'ready' || busy}
            aria-label="출고 촬영"
            className="mx-auto flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border-4 border-slate-300 bg-orange-500 text-sm font-bold text-white shadow-md disabled:bg-slate-300 active:scale-95"
          >
            {busy ? '저장 중' : '촬영'}
          </button>
        </div>

        {last ? (
          <Link to="/history" className="block truncate text-[12px] text-slate-600">
            방금 저장 · <b>{last.orderNo}</b> · <span className="font-mono">{last.hashShort}</span> → 기록 보기
          </Link>
        ) : (
          <p className="text-[12px] text-slate-400">저장된 기록은 [출고 기록]에서 확인합니다.</p>
        )}

        <button
          onClick={() => setShowNotice((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-600"
          aria-expanded={showNotice}
        >
          <span>얼굴 미촬영 · 영수증 가림 · 7일 자동 삭제</span>
          <span>{showNotice ? '▲' : '▼'}</span>
        </button>
        {showNotice && (
          <ul className="space-y-0.5 rounded-lg bg-slate-50 p-2.5 text-[12px] leading-snug text-slate-600">
            <li>• 고객·직원 얼굴이 프레임에 나오지 않게 각도를 고정하세요.</li>
            <li>• 영수증의 이름·연락처·주소는 가린 채 촬영하세요.</li>
            <li>• 사진은 이 기기에만 저장되고 7일 뒤 자동 삭제됩니다.</li>
          </ul>
        )}
      </div>

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => fromFile(e.target.files?.[0])} />
      {toast}
    </div>
  );
}
