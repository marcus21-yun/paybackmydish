import { useState } from 'react';
import { Link } from 'react-router-dom';
import { INSPECTOR_IMG, TRACKS } from '../lib/tracks';

const STEPS = ['1. 출고 촬영', '2. 고객 사진 1:1 대조', '3. A4 소명 PDF'];

/** /scan 상단 서비스 용도 히어로 배너 — 2초 안에 용도와 적용 범위 트랙을 이해하도록 컴팩트하게 구성 */
export default function PurposeBanner() {
  const [open, setOpen] = useState(false);
  return (
    <section
      aria-label="내음식값줘 서비스 용도"
      className="shrink-0 border-b border-slate-700 bg-slate-900 px-3 pb-2 pt-2 text-white"
    >
      <div className="flex items-center gap-2.5">
        <img
          src={INSPECTOR_IMG}
          alt="검시관이 돋보기와 현미경으로 배달 음식 용기를 정밀 검사하는 일러스트"
          width={640}
          height={521}
          className="h-[58px] w-[70px] shrink-0 rounded-lg object-cover object-[38%_45%] ring-1 ring-slate-600"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-bold tracking-wide text-orange-400">내음식값줘 · 배달 식당 사장님용 출고 증빙</p>
          <h1 className="mt-0.5 text-[13px] font-bold leading-snug">
            배달 음식 이물질·누락 클레임 대비 —
            <br />
            출고 원본 기록 · 정밀 대조 · 소명서 생성
          </h1>
        </div>
      </div>

      <ol className="mt-1.5 flex items-center gap-1 text-[10.5px] font-semibold text-slate-200" aria-label="이용 흐름">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-1">
            {i > 0 && <span className="text-slate-500">→</span>}
            <span className="whitespace-nowrap rounded-full bg-slate-800 px-2 py-0.5 ring-1 ring-slate-700">{s}</span>
          </li>
        ))}
      </ol>

      <div className="mt-1.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-1 overflow-hidden text-left text-[10.5px] font-bold"
        >
          <span className="shrink-0 rounded-md bg-orange-500/20 px-1.5 py-0.5 text-orange-300 ring-1 ring-orange-500/50">
            특화 · 이물질/조작 의심
          </span>
          <span className="shrink-0 rounded-md bg-sky-500/15 px-1.5 py-0.5 text-sky-200 ring-1 ring-sky-400/40">
            일반 · 누락/파손/취소
          </span>
          <span className="text-slate-400">{open ? '▲' : '▼'}</span>
        </button>
        <Link
          to="/dispute?demo=conveyor"
          className="inline-flex min-h-11 shrink-0 items-center rounded-md bg-white/10 px-2.5 text-[10.5px] font-bold text-white ring-1 ring-white/20"
        >
          🔬 검시 시연
        </Link>
      </div>

      {open && (
        <div className="mt-1.5 space-y-1 rounded-lg bg-slate-800 p-2 text-[11px] leading-snug text-slate-200">
          {[TRACKS.specialized, TRACKS.general].map((t) => (
            <p key={t.id}>
              <b className={t.id === 'specialized' ? 'text-orange-300' : 'text-sky-200'}>
                {t.tag} {t.title}
              </b>
              {' — '}{t.scope}
              <span className="block text-slate-400">{t.focus}</span>
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
