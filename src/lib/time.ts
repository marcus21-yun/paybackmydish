const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** Date → "2026-12-20T15:39:00+09:00" (KST ISO 8601, 밀리초 제외) */
export function toKstIso(d: Date = new Date()): string {
  const k = new Date(d.getTime() + KST_OFFSET_MS);
  return k.toISOString().slice(0, 19) + '+09:00';
}

/** ISO → "2026-12-20 15:39:00" (KST 표시용) */
export function formatKst(iso: string): string {
  return toKstIso(new Date(iso)).slice(0, 19).replace('T', ' ');
}

export function formatKstDate(iso: string): string {
  return formatKst(iso).slice(0, 10);
}

export function plusDaysKstIso(iso: string, days: number): string {
  return toKstIso(new Date(new Date(iso).getTime() + days * DAY_MS));
}

/** KST 달력 날짜(YYYY-MM-DD). 당일 저장 건수 계산에서 순수 함수로 사용. */
export function kstDateKey(value: Date | string = new Date()): string {
  return toKstIso(value instanceof Date ? value : new Date(value)).slice(0, 10);
}

/** 만료까지 남은 일수 배지: D-7 ~ D-0 */
export function dDay(expiresAt: string, now: number = Date.now()): string {
  const left = Math.ceil((new Date(expiresAt).getTime() - now) / DAY_MS);
  return `D-${Math.min(7, Math.max(0, left))}`;
}

/** 임시 주문번호: T-MMDD-HHmm (KST) */
export function tempOrderNo(d: Date = new Date()): string {
  const s = toKstIso(d); // YYYY-MM-DDTHH:mm:ss
  return `T-${s.slice(5, 7)}${s.slice(8, 10)}-${s.slice(11, 13)}${s.slice(14, 16)}`;
}

/** 기기 로컬 시각(EXIF용) → "YYYY-MM-DD HH:MM:SS" */
export function formatLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
