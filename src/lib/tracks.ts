import type { DisputeReason } from '../types/record';

/** 적용 분야 구분 — 특화 트랙(이물질·사진 조작 의심) vs 일반 트랙(누락·파손·취소) */
export type ClaimTrack = 'specialized' | 'general';

export type TrackInfo = {
  id: ClaimTrack;
  tag: string; // [특화 트랙] / [일반 트랙]
  title: string;
  short: string; // 화면·PDF·메일용 짧은 이름
  scope: string;
  focus: string;
  reasons: DisputeReason[];
};

export const TRACKS: Record<ClaimTrack, TrackInfo> = {
  specialized: {
    id: 'specialized',
    tag: '[특화 트랙]',
    title: '음식 이물질 · 사진 조작 의심',
    short: '이물질·조작 특화 검증',
    scope: '이물질 혼입 주장, AI·합성 사진 조작 의심',
    focus: '출고 원본 사진 + 해시 + EXIF · 1:1 확대 대조 중심',
    reasons: ['foreign'],
  },
  general: {
    id: 'general',
    tag: '[일반 트랙]',
    title: '메뉴 누락 · 파손 · 부당 취소',
    short: '누락·파손·취소 일반 소명',
    scope: '메뉴/사이드 누락, 용기 파손·오배달, 배달 완료 후 부당 취소',
    focus: '출고 구성품·밀봉 상태 원본 증거 + A4 소명서 중심',
    reasons: ['missing', 'damaged', 'quantity', 'wrong', 'other'],
  },
};

export const TRACK_ORDER: ClaimTrack[] = ['specialized', 'general'];

export function trackOf(reason: DisputeReason): TrackInfo {
  return reason === 'foreign' ? TRACKS.specialized : TRACKS.general;
}

export const INSPECTOR_IMG = `${import.meta.env.BASE_URL}images/forensic-inspector.png`;
