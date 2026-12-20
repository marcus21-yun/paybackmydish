import { useCallback, useRef, useState, type ReactNode } from 'react';

/** 하단 토스트. const [toast, show] = useToast(); {toast} … show('복사됨') */
export function useToast(): [ReactNode, (msg: string, ms?: number) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((m: string, ms = 2200) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), ms);
  }, []);
  const node = msg ? (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 mx-auto w-fit max-w-[90%] rounded-full bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
    >
      {msg}
    </div>
  ) : null;
  return [node, show];
}
