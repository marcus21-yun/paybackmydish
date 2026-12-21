import type { CSSProperties } from 'react';
import { REASONS, REASON_LABEL, type DisputeReason, type OutboundRecord } from '../types/record';
import { formatKst } from '../lib/time';
import { DISCLAIMER_TEXT } from './Disclaimer';
import { A4_H, A4_W } from '../lib/pdf';
import { INSPECTOR_IMG, TRACKS, trackOf } from '../lib/tracks';

/**
 * 소명 PDF용 A4 시트(794×1123px). html2canvas 가 oklch 등 최신 색 함수를 읽지 못하므로
 * Tailwind 클래스를 쓰지 않고 인라인 hex 스타일만 사용한다.
 */
export type PdfSheetProps = {
  record: OutboundRecord;
  recordUrl: string;
  complaintUrl: string;
  complaintUploadedAt: string;
  complaintExif: string | null;
  complaintSha256: string;
  reason: DisputeReason;
  note: string;
  caseNo: string;
  createdDate: string; // YYYY-MM-DD
};

const C = { ink: '#0f172a', sub: '#475569', line: '#cbd5e1', soft: '#f1f5f9', accent: '#ea580c' };
const F = "'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";

const row: CSSProperties = { display: 'flex', alignItems: 'flex-start', gap: 8 };

function Photo({ url, label }: { url: string; label: string }) {
  return (
    <div
      style={{
        height: 500,
        background: C.soft,
        border: `1px solid ${C.line}`,
        borderRadius: 6,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <img src={url} alt={label} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
    </div>
  );
}

export default function PdfSheet(p: PdfSheetProps) {
  const track = trackOf(p.reason);
  return (
    <div
      id="pdf-sheet-wrap"
      aria-hidden="true"
      style={{ position: 'fixed', left: -10000, top: 0, width: A4_W, height: A4_H, pointerEvents: 'none' }}
    >
      <div
        id="pdf-sheet"
        style={{
          width: A4_W,
          height: A4_H,
          boxSizing: 'border-box',
          padding: '40px 44px',
          background: '#ffffff',
          color: C.ink,
          fontFamily: F,
          fontSize: 13,
          lineHeight: 1.5,
          position: 'relative',
        }}
      >
        {/* 제목 + 검시관 엠블럼 */}
        <div style={{ ...row, justifyContent: 'space-between', alignItems: 'center', borderBottom: `2px solid ${C.ink}`, paddingBottom: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.accent, letterSpacing: 0.5 }}>내음식값줘 · 배달 음식 클레임 출고 증빙</div>
            <div style={{ fontSize: 24, fontWeight: 700, marginTop: 2 }}>출고 원본 · 고객 컴플레인 비교 소명서</div>
            <div style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>생성일 {p.createdDate}</div>
          </div>
          <img
            src={INSPECTOR_IMG}
            alt="검시관 정밀 검사 엠블럼"
            style={{ width: 118, height: 84, objectFit: 'cover', objectPosition: '38% 45%', borderRadius: 6, border: `1px solid ${C.line}` }}
          />
        </div>
        <div style={{ marginTop: 8, fontSize: 13, color: C.sub }}>
          매장명 <b style={{ color: C.ink }}>{p.record.storeName}</b> · 주문번호 <b style={{ color: C.ink }}>{p.record.orderNo}</b> ·
          사건 번호 <b style={{ color: C.ink }}>{p.caseNo}</b>
        </div>
        {/* 적용 분야 구분 */}
        <div style={{ ...row, marginTop: 8, gap: 8 }}>
          {(['specialized', 'general'] as const).map((tid) => {
            const t = TRACKS[tid];
            const on = track.id === tid;
            return (
              <div
                key={tid}
                style={{
                  flex: 1,
                  padding: '6px 10px',
                  borderRadius: 6,
                  border: `1.5px solid ${on ? C.accent : C.line}`,
                  background: on ? '#fff7ed' : C.soft,
                  color: on ? C.ink : C.sub,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                  {on ? '■' : '□'} {t.tag} {t.title}
                </div>
                <div style={{ fontSize: 11, marginTop: 1 }}>{t.scope}</div>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 4, fontSize: 12, color: C.sub }}>
          적용 분야 구분: <b style={{ color: C.accent }}>{track.short}</b> — {track.focus}
        </div>

        {/* 사진 비교 */}
        <div style={{ ...row, gap: 16, marginTop: 16 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>출고 원본 사진</div>
            <Photo url={p.recordUrl} label="출고 원본" />
            <div style={{ marginTop: 6, fontSize: 12, color: C.sub }}>
              촬영시각 {formatKst(p.record.capturedAt)} (KST)
              <br />
              SHA-256 앞 16자리 <span style={{ fontFamily: 'monospace' }}>{p.record.sha256.slice(0, 16)}</span>
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>고객 컴플레인 사진</div>
            <Photo url={p.complaintUrl} label="고객 사진" />
            <div style={{ marginTop: 6, fontSize: 12, color: C.sub }}>
              업로드 시각 {formatKst(p.complaintUploadedAt)} (KST)
              <br />
              EXIF 촬영시각 {p.complaintExif ? `있음 (${p.complaintExif})` : '확인 불가'}
              <br />
              SHA-256 앞 16자리 <span style={{ fontFamily: 'monospace' }}>{p.complaintSha256.slice(0, 16)}</span>
            </div>
          </div>
        </div>

        {/* 사유·메모·해시·포렌식 */}
        <div style={{ marginTop: 16, border: `1px solid ${C.line}`, borderRadius: 6 }}>
          <div style={{ padding: '8px 12px', borderBottom: `1px solid ${C.line}` }}>
            <b>사유</b>&nbsp;&nbsp;
            {REASONS.map((r) => (
              <span key={r} style={{ marginRight: 12, fontWeight: r === p.reason ? 700 : 400, color: r === p.reason ? C.accent : C.sub }}>
                {r === p.reason ? '■' : '□'} {REASON_LABEL[r]}
              </span>
            ))}
          </div>
          <div style={{ padding: '8px 12px', borderBottom: `1px solid ${C.line}` }}>
            <b>점주 메모</b>&nbsp;&nbsp;{p.note.trim() || '-'}
          </div>
          <div style={{ padding: '8px 12px', borderBottom: `1px solid ${C.line}` }}>
            <b>증빙 해시(전체 SHA-256)</b>
            <div style={{ fontFamily: 'monospace', fontSize: 11, wordBreak: 'break-all', marginTop: 2 }}>출고: {p.record.sha256}</div>
            <div style={{ fontFamily: 'monospace', fontSize: 11, wordBreak: 'break-all', marginTop: 2 }}>고객: {p.complaintSha256}</div>
            <div style={{ fontSize: 11, color: C.sub, marginTop: 3 }}>※ 위 SHA-256은 앱에 저장된 JPEG 파일(저장본) 기준 해시입니다.</div>
          </div>
          <div style={{ padding: '8px 12px' }}>
            <b>외부 포렌식 판별</b>&nbsp;&nbsp;미연결(Mock) — Phase 2 연동 예정
          </div>
        </div>

        {/* 하단 고지 */}
        <div
          style={{
            position: 'absolute',
            left: 44,
            right: 44,
            bottom: 36,
            borderTop: `1px solid ${C.line}`,
            paddingTop: 10,
            fontSize: 11.5,
            color: C.sub,
          }}
        >
          <div>참고: 사실관계 확인용 참고 문구(식품위생법상 허위 신고 관련 규정이 있을 수 있음)</div>
          <div style={{ marginTop: 2, fontWeight: 600, color: C.ink }}>※ {DISCLAIMER_TEXT}</div>
        </div>
      </div>
    </div>
  );
}
