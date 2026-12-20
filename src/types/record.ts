export type OutboundRecord = {
  id: string; // crypto.randomUUID()
  orderNo: string; // 주문번호(수기 입력, 비우면 임시번호)
  storeName: string; // 설정값
  capturedAt: string; // ISO 8601, KST(+09:00)
  imageBlob: Blob; // 출고 원본 (IndexedDB)
  thumbDataUrl: string; // 목록용 썸네일 (긴 변 240px)
  width: number;
  height: number;
  sha256: string; // 64자 hex — 사진 바이트 해시
  hashShort: string; // sha256.slice(0, 8)
  expiresAt: string; // capturedAt + 7일
  source: 'camera' | 'sample';
};

export type DisputeReason = 'foreign' | 'missing' | 'damaged' | 'quantity' | 'wrong' | 'other';

export type DisputeDraft = {
  id: string;
  recordId: string; // 매칭된 출고 기록
  orderNo: string;
  reason: DisputeReason;
  note: string; // 점주 1줄 메모
  complaintImageBlob?: Blob; // 고객 컴플레인 사진
  complaintExifTime?: string | null; // 없으면 null → "확인 불가"
  createdAt: string;
  forensics: {
    provider: 'truthscan';
    status: 'mock' | 'done' | 'error'; // Phase 1은 항상 'mock'
    verdict?: 'real' | 'ai_edited' | 'digitally_edited' | 'uncertain';
    score?: number; // 0~100 (참고 지표)
    heatmapUrl?: string;
  };
};

export const REASON_LABEL: Record<DisputeReason, string> = {
  foreign: '이물질',
  missing: '누락',
  damaged: '파손',
  quantity: '양 부족',
  wrong: '오배송',
  other: '기타',
};

export const REASONS = Object.keys(REASON_LABEL) as DisputeReason[];
