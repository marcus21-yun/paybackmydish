import type { DisputeDraft } from '../types/record';

export type Forensics = DisputeDraft['forensics'];

/**
 * 외부 포렌식 API(TruthScan) 어댑터 — Phase 1은 Mock 고정.
 * Phase 2 실연결 시: 키를 클라이언트에 넣지 말고 서버리스 프록시 경유로 호출한다.
 * 가짜 점수를 만들어 내지 않는다(항상 status: 'mock', score 없음).
 */
export async function runForensics(_image?: Blob): Promise<Forensics> {
  return { provider: 'truthscan', status: 'mock' };
}
