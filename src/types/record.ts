export type CaptureSource = 'camera' | 'upload' | 'sample';

export type OutboundRecord = {
  id: string; // crypto.randomUUID()
  orderNo: string; // 주문번호(수기 입력, 비우면 임시번호)
  storeName: string; // 설정값
  capturedAt: string; // ISO 8601, KST(+09:00)
  exifCapturedAt: string | null;
  imageBlob: Blob;
  thumbDataUrl: string; // 목록용 썸네일 (긴 변 240px)
  width: number;
  height: number;
  originalByteSize: number;
  storedByteSize: number;
  sha256: string;
  hashShort: string;
  hashBasis: 'stored_jpeg';
  piiMasked: boolean;
  piiMaskCount: number;
  pinned: boolean;
  retentionDays: 7 | 14 | 30;
  expiresAt: string;
  source: CaptureSource;
};

export type DisputeReason = 'foreign' | 'missing' | 'damaged' | 'quantity' | 'wrong' | 'other';

export type ForensicsResult = {
  provider: 'truthscan';
  status: 'mock' | 'done' | 'error';
  verdict?: 'real' | 'ai_edited' | 'digitally_edited' | 'uncertain';
  score?: number;
  heatmapUrl?: string;
  checkedAt?: string;
};

export type DisputeCase = {
  id: string;
  caseNo: string;
  recordId: string;
  orderNo: string;
  reason: DisputeReason;
  note: string;
  complaintImageBlob?: Blob;
  complaintSha256?: string;
  complaintUploadedAt?: string;
  complaintExifTime: string | null;
  createdAt: string;
  updatedAt: string;
  forensics: ForensicsResult;
  outcome?: 'recovered' | 'partial' | 'rejected' | 'not_submitted';
};

/** @deprecated v3.1에서 DisputeCase로 개명. 기존 화면의 점진적 이행을 위한 별칭. */
export type DisputeDraft = DisputeCase;

export type ExportManifest = {
  schemaVersion: '3.1';
  appVersion: string;
  exportedAt: string;
  caseNo: string;
  storeName: string;
  orderNo: string;
  reason: DisputeReason;
  outbound: {
    filename: string;
    source: CaptureSource;
    capturedAt: string;
    exifCapturedAt: string | null;
    sha256: string;
    hashBasis: 'stored_jpeg';
    piiMasked: boolean;
    width: number;
    height: number;
    bytes: number;
  };
  complaint: {
    filename: string;
    uploadedAt: string;
    exifCapturedAt: string | null;
    sha256: string;
    bytes: number;
  };
  disclaimer: string;
};

export type PurgeLogEntry = {
  id: string;
  purgedAt: string;
  deletedCount: number;
  trigger: 'startup' | 'visibility' | 'history' | 'manual';
};

export type StorageHealth = {
  persisted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
  usageRatio: number | null;
  warning: boolean;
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
