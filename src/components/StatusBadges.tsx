import { useEffect, useState } from 'react';

type BatteryManager = EventTarget & { level: number; charging: boolean };

export default function StatusBadges() {
  const [online, setOnline] = useState(navigator.onLine);
  const [battery, setBattery] = useState('확인 불가');

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);

    let bt: BatteryManager | null = null;
    const update = () => bt && setBattery(`${Math.round(bt.level * 100)}%${bt.charging ? ' 충전' : ''}`);
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManager> };
    nav
      .getBattery?.()
      .then((b) => {
        bt = b;
        update();
        b.addEventListener('levelchange', update);
        b.addEventListener('chargingchange', update);
      })
      .catch(() => undefined);

    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      bt?.removeEventListener('levelchange', update);
      bt?.removeEventListener('chargingchange', update);
    };
  }, []);

  return (
    <div className="flex items-center gap-1.5 text-[11px] font-medium">
      <span
        className={`rounded-full px-2 py-0.5 ${online ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/25 text-amber-200'}`}
      >
        {online ? '온라인' : '오프라인'}
      </span>
      <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-200">배터리 {battery}</span>
    </div>
  );
}
