import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import StatusBadges from './StatusBadges';
import { DEFAULT_STORE_NAME } from '../lib/capture';
import { getSetting, purgeExpired, setSetting } from '../lib/storage';

const TABS = [
  { to: '/scan', label: '출고 스캔', icon: '📷' },
  { to: '/history', label: '출고 기록', icon: '🗂' },
  { to: '/dispute', label: '소명 PDF', icon: '📄' },
];

function SettingsModal({ first, onSaved, onDismiss }: { first: boolean; onSaved: (name: string) => void; onDismiss: () => void }) {
  const [name, setName] = useState('');
  useEffect(() => {
    getSetting<string>('storeName', '').then(setName);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);
  const done = async () => {
    const v = name.trim() || DEFAULT_STORE_NAME;
    await setSetting('storeName', v);
    await setSetting('ack', true);
    onSaved(v);
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 text-slate-900 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="settings-title" className="text-lg font-bold">
            {first ? '시작하기 전에' : '설정'}
          </h2>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={first ? '시작 안내 닫기' : '설정 닫기'}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2 text-sm font-bold text-slate-500 hover:bg-slate-100 active:bg-slate-200"
          >
            <span aria-hidden="true">✕</span> 닫기
          </button>
        </div>
        <label className="mt-2 block text-sm font-semibold" htmlFor="store">
          매장명 <span className="font-normal text-slate-500">(소명 PDF·메일에 들어갑니다)</span>
        </label>
        <input
          id="store"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={DEFAULT_STORE_NAME}
          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base"
        />
        <ul className="mt-4 space-y-1.5 rounded-lg bg-slate-100 p-3 text-[13px] leading-snug text-slate-700">
          <li>• 사진은 이 기기에만 저장되며 서버로 전송되지 않습니다.</li>
          <li>• 촬영 후 7일이 지나면 자동 삭제됩니다.</li>
          <li>• 고객 얼굴은 촬영하지 않고, 영수증의 이름·연락처·주소는 가려 주세요.</li>
          <li>• 매장 운영자는 직원에게 촬영 사실을 미리 고지해 주세요.</li>
        </ul>
        <button
          onClick={done}
          className="mt-4 min-h-12 w-full rounded-xl bg-orange-500 py-3 text-base font-bold text-white active:bg-orange-600"
        >
          {first ? '확인했어요' : '저장'}
        </button>
      </div>
    </div>
  );
}

export default function Layout() {
  const [modal, setModal] = useState<null | 'first' | 'settings'>(null);

  useEffect(() => {
    purgeExpired().catch(() => undefined);
    getSetting<boolean>('ack', false).then((ack) => !ack && setModal('first'));
  }, []);

  return (
    <div className="h-dvh w-full lg:py-4">
      <div className="mx-auto flex h-full w-full max-w-md flex-col bg-slate-50 lg:max-w-[480px] lg:overflow-hidden lg:rounded-[28px] lg:shadow-2xl lg:ring-1 lg:ring-slate-300/80">
        <header className="flex shrink-0 items-center justify-between gap-2 bg-slate-900 px-3 py-1 pt-[max(0.25rem,env(safe-area-inset-top))] text-white">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setModal('settings')}
              className="inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-lg px-1 text-left"
              aria-label="설정"
            >
              <span className="text-[15px] font-bold leading-none">내음식값줘</span>
              <span className="text-[11px] text-slate-400">⚙</span>
            </button>
            <NavLink
              to="/landing"
              className="inline-flex min-h-11 items-center rounded-full bg-orange-500/20 px-3 text-[10.5px] font-bold text-orange-300 ring-1 ring-orange-400/40 hover:bg-orange-500/30"
            >
              🎬 소개 영상
            </NavLink>
          </div>
          <StatusBadges />
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>

        <nav className="grid shrink-0 grid-cols-3 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'text-orange-600' : 'text-slate-500'}`
              }
            >
              <span className="text-lg leading-none">{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
        </nav>

        {modal && <SettingsModal first={modal === 'first'} onSaved={() => setModal(null)} onDismiss={() => setModal(null)} />}
      </div>
    </div>
  );
}
