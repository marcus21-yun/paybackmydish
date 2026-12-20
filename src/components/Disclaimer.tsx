export const DISCLAIMER_TEXT = '본 자료는 참고용이며 법률 자문이 아닙니다.';

export default function Disclaimer({ className = '' }: { className?: string }) {
  return <p className={`text-[11px] leading-snug text-slate-500 ${className}`}>※ {DISCLAIMER_TEXT}</p>;
}
