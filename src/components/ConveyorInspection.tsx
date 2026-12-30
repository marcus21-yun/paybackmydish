import { useCallback, useEffect, useRef, useState } from 'react';
import { INSPECTOR_IMG } from '../lib/tracks';

type Phase = 'idle' | 'scanning' | 'ready' | 'detected';
type Spot = { x: number; y: number }; // 사진 기준 0~1 좌표

const MOCK_SRC = `${import.meta.env.BASE_URL}samples/mock-claim-foreign-object.jpg`;
/** 모의 이물질 사진에서 표시된 이물질 위치 */
const MOCK_SPOT: Spot = { x: 0.318, y: 0.5 };
const SCAN_MS = 2600;
const ZOOM = 2.5;
const LENS = 124;

type Props = {
  complaintUrl: string | null;
  onReport: () => void;
  autoDemo?: boolean;
};

/** Web Audio 짧은 긴급 경고음 (사이렌 3회) */
function playSiren(ctx: AudioContext) {
  const t0 = ctx.currentTime + 0.02;
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    const s = t0 + i * 0.26;
    osc.frequency.setValueAtTime(880, s);
    osc.frequency.linearRampToValueAtTime(1320, s + 0.12);
    osc.frequency.linearRampToValueAtTime(880, s + 0.24);
    gain.gain.setValueAtTime(0.0001, s);
    gain.gain.exponentialRampToValueAtTime(0.18, s + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(s);
    osc.stop(s + 0.26);
  }
}

export default function ConveyorInspection({ complaintUrl, onReport, autoDemo }: Props) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [useMock, setUseMock] = useState(!complaintUrl);
  const [spot, setSpot] = useState<Spot>(MOCK_SPOT);
  const [spotMarked, setSpotMarked] = useState(false);
  const [sound, setSound] = useState(true);
  const [reported, setReported] = useState(false);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  const src = useMock || !complaintUrl ? MOCK_SRC : complaintUrl;
  const isMock = src === MOCK_SRC;

  // 고객 사진을 새로 올리면 그 사진을 컨베이어에 올린다
  useEffect(() => {
    if (complaintUrl) {
      setUseMock(false);
      setPhase('idle');
      setSpotMarked(false);
      setReported(false);
    }
  }, [complaintUrl]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const ensureAudio = () => {
    try {
      const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const AC = w.AudioContext ?? w.webkitAudioContext;
      if (!AC) return;
      audioRef.current ??= new AC();
      if (audioRef.current.state === 'suspended') audioRef.current.resume().catch(() => undefined);
    } catch {
      /* 오디오 미지원 환경은 무음으로 진행 */
    }
  };

  const detect = useCallback((s?: Spot) => {
    window.clearTimeout(timer.current);
    if (s) {
      setSpot(s);
      setSpotMarked(true);
    }
    setPhase('detected');
    if (soundRef.current && audioRef.current) playSiren(audioRef.current);
    navigator.vibrate?.([60, 40, 60]);
  }, []);

  const start = useCallback(
    (mock: boolean) => {
      ensureAudio(); // 사용자 제스처 안에서 오디오 잠금 해제
      window.clearTimeout(timer.current);
      setUseMock(mock);
      setReported(false);
      setSpotMarked(false);
      const mockPhoto = mock || !complaintUrl;
      setSpot(mockPhoto ? MOCK_SPOT : { x: 0.5, y: 0.5 });
      setPhase('scanning');
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      timer.current = window.setTimeout(
        () => {
          // 모의 사진은 표시된 이물질 위치로 자동 검출, 실제 고객 사진은 스캔 후 사용자가 영역을 탭해 지정
          if (mockPhoto) detect();
          else setPhase('ready');
        },
        reduced ? 300 : SCAN_MS,
      );
    },
    [complaintUrl, detect],
  );

  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoDemo && !autoStarted.current) {
      autoStarted.current = true;
      // 링크 진입은 사용자 제스처가 아니므로 소리는 내지 않고 연출만 진행
      setUseMock(true);
      setSpot(MOCK_SPOT);
      setPhase('scanning');
      timer.current = window.setTimeout(() => setPhase('detected'), SCAN_MS);
    }
    return () => window.clearTimeout(timer.current);
  }, [autoDemo]);

  // object-contain 으로 그려진 사진의 실제 영역
  const rect = (() => {
    if (!nat || !box.w || !box.h) return { x: 0, y: 0, w: box.w, h: box.h };
    const k = Math.min(box.w / nat.w, box.h / nat.h);
    const w = nat.w * k;
    const h = nat.h * k;
    return { x: (box.w - w) / 2, y: (box.h - h) / 2, w, h };
  })();

  const onTap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase === 'scanning' || !rect.w) return;
    const b = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - b.left;
    const py = e.clientY - b.top;
    const x = (px - rect.x) / rect.w;
    const y = (py - rect.y) / rect.h;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    ensureAudio();
    detect({ x, y });
  };

  const cx = rect.x + spot.x * rect.w;
  const cy = rect.y + spot.y * rect.h;
  const detected = phase === 'detected';
  const scanning = phase === 'scanning';

  const report = () => {
    setReported(true);
    onReport();
  };

  return (
    <section
      id="conveyor-inspection"
      aria-label="컨베이어 벨트 이물질 정밀 검사"
      className="overflow-hidden rounded-xl bg-slate-900 text-white shadow-sm ring-1 ring-slate-700"
    >
      {/* 헤더 + 경고등 */}
      <div className="flex items-center gap-2 px-3 pt-3">
        <img
          src={INSPECTOR_IMG}
          alt=""
          aria-hidden="true"
          className="h-9 w-11 shrink-0 rounded-md object-cover object-[40%_45%] ring-1 ring-slate-600"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold leading-tight">컨베이어 이물질 정밀 검사</h2>
          <p className="text-[11px] leading-tight text-slate-400">특화 트랙 · 이물질/사진 조작 의심 대조용 연출</p>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className={`h-3.5 w-3.5 rounded-full bg-red-500 ${detected ? 'pb-siren-red' : 'opacity-30'}`} />
          <span className={`h-3.5 w-3.5 rounded-full bg-blue-500 ${detected ? 'pb-siren-blue' : 'opacity-30'}`} />
        </div>
        <button
          type="button"
          onClick={() => {
            ensureAudio();
            setSound((v) => !v);
          }}
          aria-pressed={sound}
          aria-label={sound ? '경고음 끄기' : '경고음 켜기'}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md bg-slate-800 px-2 text-[12px] ring-1 ring-slate-600"
        >
          {sound ? '🔊' : '🔇'}
        </button>
      </div>

      {detected && (
        <div
          className="pb-pop mx-3 mt-2 flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-2 py-1.5 text-[13px] font-extrabold tracking-wide"
          role="alert"
        >
          <span className="pb-siren-icon">🚨</span> 문제 이물질 발견
          <span className="text-[10.5px] font-semibold text-red-100">
            {spotMarked ? '(지정 영역 · 의심 표시)' : '(모의 시연 · 의심 표시)'}
          </span>
        </div>
      )}

      {/* 컨베이어 스테이지 */}
      <div className="relative mx-3 mt-2">
        <div className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 text-center">
          <div
            className={`mx-auto h-4 w-12 rounded-b-lg ${scanning ? 'bg-orange-400' : detected ? 'bg-red-500' : 'bg-slate-500'}`}
          />
          <div className="rounded bg-slate-900/70 px-1 text-[10px] font-bold text-slate-200">검시 스캐너</div>
        </div>

        <div
          ref={stageRef}
          onPointerDown={onTap}
          className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-slate-800"
          style={{ touchAction: 'manipulation' }}
        >
          <div key={`${src}-${scanning ? 'run' : 'stop'}`} className={`absolute inset-0 ${scanning ? 'pb-ride' : ''}`}>
            <img
              src={src}
              alt="컨베이어 위 검사 대상 사진"
              onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="absolute inset-0 h-full w-full object-contain transition-[filter] duration-500"
              style={detected ? { filter: 'blur(6px) brightness(0.45)' } : undefined}
              draggable={false}
            />
            {detected && rect.w > 0 && (
              <div
                className="pb-pop absolute overflow-hidden rounded-full border-4 border-orange-400 shadow-[0_0_0_3px_rgba(255,255,255,0.7),0_0_24px_6px_rgba(251,146,60,0.6)]"
                style={{ left: cx - LENS / 2, top: cy - LENS / 2, width: LENS, height: LENS }}
              >
                <img
                  src={src}
                  alt="이물질 의심 영역 확대"
                  draggable={false}
                  className="absolute max-w-none"
                  style={{
                    width: rect.w * ZOOM,
                    height: rect.h * ZOOM,
                    left: LENS / 2 - spot.x * rect.w * ZOOM,
                    top: LENS / 2 - spot.y * rect.h * ZOOM,
                  }}
                />
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded bg-black/60 px-1.5 text-[10px] font-bold">
                  🔍 {ZOOM}x
                </span>
              </div>
            )}
          </div>

          {scanning && (
            <div className="pb-scanline pointer-events-none absolute inset-y-0 z-10 w-1 bg-orange-400/90 shadow-[0_0_18px_6px_rgba(251,146,60,0.7)]" />
          )}

          {(phase === 'idle' || phase === 'ready') && (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 z-10 text-center">
              <span className="rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold">
                {phase === 'ready'
                  ? '스캔 완료 · 이물질 의심 영역을 탭하면 확대됩니다'
                  : isMock
                    ? '아래 버튼으로 컨베이어 검사를 시작하세요'
                    : '사진을 탭해 이물질 의심 영역을 지정할 수 있어요'}
              </span>
            </div>
          )}
        </div>

        {/* 컨베이어 벨트 */}
        <div className="relative mt-0.5 h-5 overflow-hidden rounded-sm bg-slate-700 ring-1 ring-slate-600">
          <div
            className={`absolute inset-0 ${scanning ? 'pb-belt' : ''}`}
            style={{
              backgroundImage: 'repeating-linear-gradient(90deg, #475569 0 18px, #1e293b 18px 36px)',
              backgroundSize: '36px 100%',
            }}
          />
          <span className="absolute -left-1 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-slate-400 ring-2 ring-slate-900" />
          <span className="absolute -right-1 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-slate-400 ring-2 ring-slate-900" />
        </div>
      </div>

      {/* 조작 */}
      <div className="space-y-1.5 px-3 pb-2.5 pt-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => start(true)}
            disabled={scanning}
            className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-lg bg-orange-500 px-2 py-2.5 text-[13px] font-bold text-white disabled:bg-slate-600 active:bg-orange-600"
          >
            {scanning ? '컨베이어 검사 중…' : '이물질 검출 시연(컨베이어 실행)'}
          </button>
          {complaintUrl && (
            <button
              type="button"
              onClick={() => start(false)}
              disabled={scanning}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-slate-700 px-3 py-2.5 text-[12px] font-bold text-white disabled:bg-slate-600"
            >
              고객 사진 검사
            </button>
          )}
        </div>
        {detected && (
          <p className="text-center text-[11px] text-slate-400">사진을 탭하면 확대 위치(이물질 의심 영역)를 바꿀 수 있어요.</p>
        )}

        {detected && (
          <button
            type="button"
            onClick={report}
            className="pb-pop pb-pulse flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-[16px] font-extrabold text-white active:bg-red-700"
          >
            <span className="pb-siren-icon text-lg">🚨</span> 사장님께 보고해!
          </button>
        )}
        {reported && (
          <p className="rounded-lg bg-emerald-600/90 px-3 py-2 text-center text-[13px] font-bold" role="status">
            ✅ 사장님 긴급 보고 준비 완료 — 아래 A4 소명 PDF·5줄 메일 문구를 확인하세요
          </p>
        )}
        <p className="text-[10.5px] leading-snug text-slate-400">
          ※ 연출용 표시입니다. 자동 판별 결과가 아니며, 이물질 여부는 출고 원본과 1:1 대조 후 점주가 판단합니다.
        </p>
      </div>
    </section>
  );
}
