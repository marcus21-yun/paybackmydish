export const DISCLAIMER_TEXT = '본 자료는 참고용이며 법률 자문이 아닙니다.';

/** 촬영·기록 화면에 상시 표시하는 짧은 고지 (금지 문구 0건) */
export const PERSISTENT_DISCLAIMER_TEXT = '점주 참고용 초안 · 법적 판단 아님 · 서버 전송 없음 · 7일 후 자동 삭제';

export default function Disclaimer({ className = '' }: { className?: string }) {
  return <p className={`text-[11px] leading-snug text-slate-500 ${className}`}>※ {DISCLAIMER_TEXT}</p>;
}

export function PersistentDisclaimer({ className = '' }: { className?: string }) {
  return (
    <p className={`rounded-lg bg-slate-100 px-3 py-2 text-center text-[11px] font-semibold leading-snug text-slate-600 ${className}`}>
      {PERSISTENT_DISCLAIMER_TEXT}
    </p>
  );
}
