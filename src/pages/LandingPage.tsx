import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { INSPECTOR_IMG, TRACKS } from '../lib/tracks';

const HERO_VIDEO = `${import.meta.env.BASE_URL}videos/owner-to-doctor-hero-v2.mp4`;
const HERO_POSTER = `${import.meta.env.BASE_URL}images/owner-to-doctor-poster-v2.jpg`;

const STORY_STEPS = [
  {
    num: '01',
    badge: '주방 출고 직전',
    title: '출고 원본 봉인',
    desc: '포장 직후 한 번 촬영하면 SHA-256 원본 해시·촬영 시각(KST)·기기 정보가 기기 내부에 즉시 기록됩니다.',
    accent: 'from-orange-500/20 to-amber-500/5 border-orange-500/30',
    numColor: 'text-orange-400',
  },
  {
    num: '02',
    badge: '검시 박사 모드',
    title: '컨베이어 정밀 대조',
    desc: '이물질 2.5배 돋보기 확대·배경 블러·경고등 연출과 함께 출고 원본과 고객 클레임 사진을 1:1로 비교합니다.',
    accent: 'from-cyan-500/20 to-sky-500/5 border-cyan-400/30',
    numColor: 'text-cyan-300',
  },
  {
    num: '03',
    badge: '원클릭 소명 준비',
    title: 'A4 소명서 & 5줄 메일',
    desc: '배달 플랫폼 고객센터 제출용 한국어 A4 소명 PDF 1장과 바로 붙여 넣는 5줄 소명 메일을 한 번에 생성합니다.',
    accent: 'from-emerald-500/20 to-teal-500/5 border-emerald-400/30',
    numColor: 'text-emerald-300',
  },
];

export default function LandingPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setPlaying(true)).catch(() => undefined);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !muted;
    v.muted = next;
    setMuted(next);
  };

  return (
    <div className="min-h-dvh w-full overflow-x-hidden break-keep bg-slate-950 text-slate-100">
      {/* 상단 고정 네비게이션 */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/landing" className="flex min-h-11 items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-base font-black text-white shadow-sm shadow-orange-500/30">
              🔬
            </span>
            <div>
              <span className="block text-[15px] font-extrabold leading-none tracking-tight text-white">
                내음식값줘
              </span>
              <span className="mt-0.5 block text-[10px] font-medium text-slate-400">
                PayBackMyDish · 출고 증빙 검시
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2" aria-label="주요 이동">
            <Link
              to="/dispute?demo=conveyor"
              className="inline-flex min-h-11 items-center rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-100 transition hover:bg-white/10"
            >
              검시 시연
            </Link>
            <Link
              to="/scan"
              className="inline-flex min-h-11 items-center rounded-lg bg-orange-500 px-3 text-xs font-bold text-white shadow-sm shadow-orange-500/30 transition hover:bg-orange-400"
            >
              출고 촬영
            </Link>
          </nav>
        </div>
      </header>

      {/* 1. 풀-블리드 실사 영상 히어로 섹션 */}
      <section
        aria-label="실사 영상 소개"
        className="relative flex min-h-[580px] w-full items-end overflow-hidden border-b border-white/10 sm:min-h-[640px] lg:min-h-[690px] lg:items-center"
      >
        <video
          ref={videoRef}
          src={HERO_VIDEO}
          poster={HERO_POSTER}
          autoPlay
          muted={muted}
          loop
          playsInline
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* 가독성 확보용 시네마틱 그라데이션 오버레이 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/25 lg:bg-gradient-to-r lg:from-slate-950/92 lg:via-slate-950/58 lg:to-slate-950/15"
        />

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-44 sm:px-6 sm:pb-20 sm:pt-48 lg:py-20">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/40 bg-orange-500/20 px-3 py-1 text-xs font-bold text-orange-200 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
              내음식값줘 · 배달 식당 사장님 출고 증빙
            </span>

            <h1 className="mt-4 text-[28px] font-extrabold leading-[1.2] tracking-tight text-white sm:text-4xl lg:text-[44px]">
              우리 가게 음식이니까,
              <br />
              사장님이 직접 검시관이 됩니다
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base">
              배달 음식 이물질·조작 의심부터 누락·파손·부당 취소까지 — 출고 원본 기록, 1:1 정밀 대조, A4 소명 PDF를 한
              번에.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/scan"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-500/25 transition hover:bg-orange-400 active:bg-orange-600"
              >
                <span>📷</span>
                <span>지금 바로 출고 촬영하기</span>
              </Link>
              <Link
                to="/dispute?demo=conveyor"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-cyan-300/35 bg-slate-900/70 px-5 py-3.5 text-sm font-bold text-cyan-100 backdrop-blur-md transition hover:bg-slate-800/80"
              >
                <span>🔬</span>
                <span>컨베이어 이물질 검시 시연</span>
              </Link>
            </div>

            <ul className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-300">
              <li className="rounded-full border border-white/15 bg-slate-950/60 px-2.5 py-1 backdrop-blur-sm">
                🔒 기기 로컬 저장 · 서버 전송 없음
              </li>
              <li className="rounded-full border border-white/15 bg-slate-950/60 px-2.5 py-1 backdrop-blur-sm">
                #️⃣ SHA-256 원본 해시 기록
              </li>
              <li className="rounded-full border border-white/15 bg-slate-950/60 px-2.5 py-1 backdrop-blur-sm">
                📄 한국어 A4 소명 PDF
              </li>
            </ul>
          </div>
        </div>

        {/* 우측 하단 영상 컨트롤 */}
        <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2 sm:bottom-6 sm:right-6">
          <button
            type="button"
            onClick={togglePlay}
            aria-pressed={!playing}
            aria-label={playing ? '배경 영상 일시정지' : '배경 영상 재생'}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/75 px-3.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-slate-900"
          >
            <span>{playing ? '⏸' : '▶'}</span>
            <span>{playing ? '일시정지' : '재생'}</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={!muted}
            aria-label={muted ? '영상 소리 켜기' : '영상 음소거'}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/75 px-3.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-slate-900"
          >
            <span>{muted ? '🔇' : '🔊'}</span>
            <span>{muted ? '음소거' : '소리 켜짐'}</span>
          </button>
        </div>
      </section>

      {/* 2. 사장님 → 검시 박사 3단계 스토리 섹션 */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20" aria-labelledby="story-heading">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-extrabold tracking-widest text-orange-400">OWNER TO FORENSIC DOCTOR</p>
            <h2 id="story-heading" className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              주방에서 바로 시작하는 3단계 출고 검시
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-400">
            클레임이 들어온 뒤에는 늦습니다. 출고 직전 3초 촬영으로 원본을 남겨 두면 대조와 소명서 작성까지 한 번에
            이어집니다.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
          {STORY_STEPS.map((step) => (
            <article
              key={step.num}
              className={`rounded-2xl border bg-gradient-to-b p-5 shadow-lg ${step.accent}`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-2xl font-black tracking-tight ${step.numColor}`}>{step.num}</span>
                <span className="rounded-full border border-white/10 bg-slate-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                  {step.badge}
                </span>
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{step.desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 3. 적용 분야 2트랙 구분 카드 */}
      <section
        className="border-y border-white/10 bg-slate-900/60 py-14 lg:py-20"
        aria-labelledby="tracks-heading"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-extrabold tracking-widest text-cyan-300">2-TRACK COVERAGE</p>
              <h2 id="tracks-heading" className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                이물질 특화 검증과 일반 클레임 소명을 명확히 구분합니다
              </h2>
            </div>
            <img
              src={INSPECTOR_IMG}
              alt="돋보기와 현미경으로 배달 음식을 검사하는 검시관 엠블럼"
              width={640}
              height={521}
              className="h-16 w-20 shrink-0 rounded-xl object-cover object-[38%_45%] ring-1 ring-white/20"
            />
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* 특화 트랙 */}
            <div className="flex flex-col justify-between rounded-2xl border border-orange-500/40 bg-slate-950/80 p-6">
              <div>
                <span className="inline-block rounded-md bg-orange-500/20 px-2.5 py-1 text-xs font-extrabold text-orange-300 ring-1 ring-orange-500/40">
                  {TRACKS.specialized.tag}
                </span>
                <h3 className="mt-3 text-xl font-extrabold text-white">{TRACKS.specialized.title}</h3>
                <p className="mt-2 text-sm text-slate-300">{TRACKS.specialized.scope}</p>
                <p className="mt-3 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-orange-200 ring-1 ring-white/10">
                  핵심 증빙: {TRACKS.specialized.focus}
                </p>
              </div>
              <div className="mt-5">
                <Link
                  to="/dispute?demo=conveyor"
                  className="inline-flex min-h-11 items-center gap-1.5 py-2 text-sm font-bold text-orange-300 hover:text-orange-200"
                >
                  <span>컨베이어 이물질 검시 시연해 보기</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>

            {/* 일반 트랙 */}
            <div className="flex flex-col justify-between rounded-2xl border border-sky-400/35 bg-slate-950/80 p-6">
              <div>
                <span className="inline-block rounded-md bg-sky-500/20 px-2.5 py-1 text-xs font-extrabold text-sky-200 ring-1 ring-sky-400/40">
                  {TRACKS.general.tag}
                </span>
                <h3 className="mt-3 text-xl font-extrabold text-white">{TRACKS.general.title}</h3>
                <p className="mt-2 text-sm text-slate-300">{TRACKS.general.scope}</p>
                <p className="mt-3 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-sky-200 ring-1 ring-white/10">
                  핵심 증빙: {TRACKS.general.focus}
                </p>
              </div>
              <div className="mt-5">
                <Link
                  to="/scan"
                  className="inline-flex min-h-11 items-center gap-1.5 py-2 text-sm font-bold text-sky-300 hover:text-sky-200"
                >
                  <span>출고 원본 촬영 바로 시작하기</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 하단 CTA & 안내 */}
      <footer className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
        <div className="rounded-3xl border border-white/15 bg-gradient-to-br from-slate-900 via-slate-900 to-orange-950/40 p-6 text-center sm:p-10">
          <h2 className="text-xl font-extrabold text-white sm:text-2xl">
            오늘 첫 배달 출고부터 원본 증빙을 남겨 두세요
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-300">
            별도 회원가입 없이 브라우저에서 바로 촬영하고, 필요할 때만 고객 사진과 대조해 A4 소명서를 만들 수
            있습니다.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/scan"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400"
            >
              <span>📷</span>
              <span>지금 바로 출고 촬영하기</span>
            </Link>
            <Link
              to="/dispute?demo=conveyor"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
            >
              <span>🔬</span>
              <span>컨베이어 이물질 검시 시연</span>
            </Link>
          </div>
        </div>

        <div className="mt-8 space-y-1.5 text-center text-xs leading-relaxed text-slate-400">
          <p>소명 준비 보조 도구이며, 최종 환불·보상 판단은 배달 플랫폼 정책을 따릅니다.</p>
          <p>촬영된 사진은 서버로 전송되지 않고 기기에만 보관되며, 7일 후 자동 삭제됩니다.</p>
        </div>
      </footer>
    </div>
  );
}
