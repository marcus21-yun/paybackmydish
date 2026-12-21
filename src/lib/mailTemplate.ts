import { REASON_LABEL, type DisputeReason } from '../types/record';
import { trackOf } from './tracks';

const ASK: Record<DisputeReason, string> = {
  foreign: '고객이 지적한 부분이 출고 시점 사진에 존재했는지 여부',
  missing: '지적된 품목이 출고 시점 사진에 포함되어 있었는지 여부',
  damaged: '고객 사진의 외관 상태가 출고 시점 사진과 다른지 여부',
  quantity: '양·수량이 출고 시점 사진과 다른지 여부',
  wrong: '주문 내역과 다른 메뉴가 나갔는지 여부',
  other: '고객 주장 내용과 출고 시점 사진 사이의 차이 여부',
};

export type MailInput = {
  storeName: string;
  orderNo: string;
  capturedAtKst: string; // "YYYY-MM-DD HH:MM:SS"
  sha256: string;
  reason: DisputeReason;
};

/** 이의제기 메일 문구 — 정확히 5줄 */
export function buildMail(i: MailInput): string {
  return [
    `안녕하세요. ${i.storeName}입니다.`,
    `주문번호 ${i.orderNo} 건에 대해 출고 원본 기록을 근거로 이의제기드립니다.`,
    `1) 출고 시각: ${i.capturedAtKst} (KST) / 출고 원본 사진 SHA-256: ${i.sha256.slice(0, 16)}`,
    `2) 적용 분야: ${trackOf(i.reason).short} — 첨부 소명 PDF와 출고 원본 사진을 함께 확인해 주시기 바랍니다.`,
    `3) 고객 제출 사진과 출고 원본을 대조하여 ${REASON_LABEL[i.reason]} 관련 ${ASK[i.reason]}를 검토해 주시기 바랍니다. 본 자료는 참고용이며 법률 자문이 아닙니다.`,
  ].join('\n');
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) throw new Error('클립보드 복사 실패');
  }
}
