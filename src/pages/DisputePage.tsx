import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ComparisonView from '../components/ComparisonView';
import ConveyorInspection from '../components/ConveyorInspection';
import Disclaimer from '../components/Disclaimer';
import PdfSheet from '../components/PdfSheet';
import { useToast } from '../components/Toast';
import { fetchSample, saveOutbound } from '../lib/capture';
import { readExifTime } from '../lib/exif';
import { runForensics, type Forensics } from '../lib/forensicsAdapter';
import { buildMail, copyText } from '../lib/mailTemplate';
import { exportVerificationPackage, renderSheetToPdf } from '../lib/pdf';
import { listRecords, saveDispute } from '../lib/storage';
import { formatKst, toKstIso } from '../lib/time';
import { sha256Hex } from '../lib/hash';
import { REASON_LABEL, type DisputeCase, type DisputeReason, type OutboundRecord } from '../types/record';
import { INSPECTOR_IMG, TRACKS, TRACK_ORDER, trackOf } from '../lib/tracks';

function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

function makeCaseNo(record: OutboundRecord, createdAt: string): string {
  const date = createdAt.slice(0, 10).replaceAll('-', '');
  const time = createdAt.slice(11, 19).replaceAll(':', '');
  return `C-${date}-${time}-${record.sha256.slice(0, 6).toUpperCase()}`;
}

function findDispute(recordId: string): Promise<DisputeCase | null> {
  return new Promise((resolve) => {
    const req = indexedDB.open('paybackmydish');
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('disputes')) { db.close(); resolve(null); return; }
      const tx = db.transaction('disputes', 'readonly');
      const get = tx.objectStore('disputes').index('recordId').get(recordId);
      get.onsuccess = () => resolve((get.result as DisputeCase | undefined) ?? null);
      get.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    };
  });
}

export default function DisputePage() {
  const [params] = useSearchParams();
  const autoDemo = params.get('demo') === 'conveyor';
  const reportRef = useRef<HTMLElement>(null);
  const [records, setRecords] = useState<OutboundRecord[] | null>(null);
  const [recordId, setRecordId] = useState(params.get('record') ?? '');
  const [complaint, setComplaint] = useState<Blob | null>(null);
  const [uploadedAt, setUploadedAt] = useState<string | null>(null);
  const [exif, setExif] = useState<string | null>(null);
  const [reason, setReason] = useState<DisputeReason>('foreign');
  const [note, setNote] = useState('');
  const [forensics, setForensics] = useState<Forensics>({ provider: 'truthscan', status: 'mock' });
  const [dispute, setDispute] = useState<DisputeCase | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    const list = await listRecords();
    setRecords(list);
    setRecordId((cur) => (cur && list.some((r) => r.id === cur) ? cur : (list[0]?.id ?? '')));
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  const record = useMemo(() => records?.find((r) => r.id === recordId) ?? null, [records, recordId]);
  const recordUrl = useObjectUrl(record?.imageBlob ?? null);
  const complaintUrl = useObjectUrl(complaint);

  useEffect(() => {
    let active = true;
    if (!recordId) { setDispute(null); setComplaint(null); return; }
    findDispute(recordId).then((saved) => {
      if (!active) return;
      setDispute(saved);
      setComplaint(saved?.complaintImageBlob ?? null);
      setUploadedAt(saved?.complaintUploadedAt ?? null);
      setExif(saved?.complaintExifTime ?? null);
      if (saved) { setReason(saved.reason); setNote(saved.note); setForensics(saved.forensics); }
    });
    return () => { active = false; };
  }, [recordId]);

  const pickComplaint = async (blob: Blob | undefined) => {
    if (!blob || !record) return;
    const now = toKstIso();
    const [complaintSha256, complaintExifTime, result] = await Promise.all([sha256Hex(blob), readExifTime(blob), runForensics(blob)]);
    const current = dispute ?? await findDispute(record.id);
    const next: DisputeCase = {
      id: current?.id ?? crypto.randomUUID(), caseNo: current?.caseNo ?? makeCaseNo(record, now), recordId: record.id,
      orderNo: record.orderNo, reason, note, complaintImageBlob: blob, complaintSha256, complaintUploadedAt: now,
      complaintExifTime, createdAt: current?.createdAt ?? now, updatedAt: now, forensics: result,
    };
    await saveDispute(next);
    setComplaint(blob); setUploadedAt(now); setExif(complaintExifTime); setForensics(result); setDispute(next);
    show('고객 사진 해시와 사건번호를 저장했습니다');
  };

  const loadSampleRecord = async () => {
    try {
      await saveOutbound(await fetchSample('outbound-1.jpg'), 'SAMPLE-001', 'sample');
      await reload();
    } catch (e) {
      show(e instanceof Error ? e.message : '샘플을 불러오지 못했습니다');
    }
  };
  const loadSampleComplaint = async () => {
    try {
      await pickComplaint(await fetchSample('customer-1.jpg'));
    } catch (e) {
      show(e instanceof Error ? e.message : '샘플을 불러오지 못했습니다');
    }
  };

  const ready = !!(record && recordUrl && complaint && complaintUrl && uploadedAt && dispute?.complaintSha256);

  const makePdf = async () => {
    if (!ready || !record || !dispute) return;
    setBusy(true);
    try {
      const saved = { ...dispute, reason, note, complaintExifTime: exif, forensics, updatedAt: toKstIso() };
      await saveDispute(saved);
      setDispute(saved);
      const el = document.getElementById('pdf-sheet');
      if (!el) throw new Error('PDF 시트를 만들지 못했습니다');
      const safeNo = record.orderNo.replace(/[^0-9A-Za-z가-힣_-]/g, '');
      const started = performance.now();
      await renderSheetToPdf(el, `소명서_${safeNo || 'order'}_${saved.caseNo}.pdf`);
      if (import.meta.env.DEV) console.info(`[pdf] 생성 ${Math.round(performance.now() - started)}ms`);
      show('PDF를 만들었어요');
    } catch (e) {
      show(e instanceof Error ? e.message : 'PDF 생성에 실패했습니다');
    } finally {
      setBusy(false);
    }
  };

  const copyMail = async () => {
    if (!record) return;
    try {
      await copyText(
        buildMail({
          storeName: record.storeName,
          orderNo: record.orderNo,
          capturedAtKst: formatKst(record.capturedAt),
          sha256: record.sha256,
          reason,
        }),
      );
      show('복사됨');
    } catch {
      show('복사에 실패했습니다');
    }
  };

  const track = trackOf(reason);

  const scrollToReport = () => {
    window.setTimeout(() => reportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const evidenceSteps = [!!record, !!reason, ready];
  const createdDate = (dispute?.createdAt ?? toKstIso()).slice(0, 10);

  const exportPackage = () => {
    if (!record || !dispute) return;
    try { exportVerificationPackage(record, { ...dispute, reason, note }); show('검증 파일 3개를 내보냈습니다'); }
    catch (e) { show(e instanceof Error ? e.message : '검증 패키지를 만들지 못했습니다'); }
  };

  return (
    <div className="space-y-4 p-3 pb-6">
      {/* 0. 1:1 정밀 대조 헤더 */}
      <section className="flex items-center gap-3 rounded-xl bg-slate-900 p-3 text-white shadow-sm">
        <img
          src={INSPECTOR_IMG}
          alt="검시관이 돋보기와 현미경으로 배달 음식 용기를 정밀 검사하는 일러스트"
          className="h-[64px] w-[78px] shrink-0 rounded-lg object-cover object-[38%_45%] ring-1 ring-slate-600"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-bold tracking-wide text-orange-400">내음식값줘 · 1:1 정밀 대조</p>
          <h1 className="mt-0.5 text-[14px] font-bold leading-snug">출고 원본과 고객 사진을 돋보기로 대조해 A4 소명서를 만듭니다</h1>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-300">이물질·사진 조작 의심은 특화 트랙, 누락·파손·취소는 일반 트랙으로 구분합니다.</p>
        </div>
      </section>

      {/* 1. 출고 원본 선택 + 고객 사진 */}
      <section className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-sm font-bold">1. 출고 원본 · 고객 사진</h2>
        {records && records.length === 0 ? (
          <div className="mt-2 rounded-lg bg-slate-50 p-3 text-center text-[13px] text-slate-600">
            <p>출고 기록이 없어요. 먼저 [출고 스캔]에서 촬영하거나 샘플로 체험해 보세요.</p>
            <button onClick={loadSampleRecord} className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-[13px] font-bold text-white">
              샘플 출고 원본 불러오기
            </button>
          </div>
        ) : (
          <select
            value={recordId}
            onChange={(e) => setRecordId(e.target.value)}
            aria-label="출고 기록 선택"
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-[14px]"
          >
            {records?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.orderNo} · {formatKst(r.capturedAt)}
              </option>
            ))}
          </select>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <button onClick={() => fileRef.current?.click()} className="rounded-lg bg-slate-900 px-3 py-2 text-[13px] font-bold text-white">
            고객 사진 선택
          </button>
          <button onClick={() => camRef.current?.click()} className="rounded-lg bg-slate-100 px-3 py-2 text-[13px] font-bold text-slate-700">
            카메라로 촬영
          </button>
          <button onClick={loadSampleComplaint} className="rounded-lg bg-slate-100 px-3 py-2 text-[13px] font-bold text-slate-700">
            샘플 고객 사진
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void pickComplaint(e.target.files?.[0]); e.target.value = ''; }} />
        <input
          ref={camRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => { void pickComplaint(e.target.files?.[0]); e.target.value = ''; }}
        />
      </section>

      {/* 2. 나란히 비교 */}
      <section className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
        <h2 className="mb-2 text-sm font-bold">2. 나란히 비교</h2>
        <ComparisonView
          record={record}
          recordUrl={recordUrl}
          complaintUrl={complaintUrl}
          complaintUploadedAt={uploadedAt}
          complaintExif={exif}
        />
      </section>

      {/* 3·4. 사유 + 메모 */}
      <section className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-sm font-bold">3. 사유 <span className="font-normal text-slate-400">(적용 분야별 구분)</span></h2>
        <div className="mt-2 space-y-2" role="radiogroup" aria-label="사유">
          {TRACK_ORDER.map((tid) => {
            const t = TRACKS[tid];
            const active = track.id === tid;
            const special = tid === 'specialized';
            return (
              <div
                key={tid}
                className={`rounded-lg border p-2.5 ${active ? (special ? 'border-orange-400 bg-orange-50' : 'border-sky-400 bg-sky-50') : 'border-slate-200 bg-slate-50'}`}
              >
                <p className="text-[12.5px] font-bold text-slate-800">
                  <span className={special ? 'text-orange-600' : 'text-sky-700'}>{t.tag}</span> {t.title}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{t.scope}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {t.reasons.map((r) => (
                    <button
                      key={r}
                      role="radio"
                      aria-checked={reason === r}
                      onClick={() => setReason(r)}
                      className={`rounded-full px-3.5 py-2 text-[13px] font-bold ${
                        reason === r ? (special ? 'bg-orange-500 text-white' : 'bg-sky-600 text-white') : 'bg-white text-slate-600 ring-1 ring-slate-200'
                      }`}
                    >
                      {REASON_LABEL[r]}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <p
          className={`mt-2 rounded-lg px-3 py-2 text-[12.5px] font-bold ${track.id === 'specialized' ? 'bg-orange-100 text-orange-800' : 'bg-sky-100 text-sky-800'}`}
          role="status"
        >
          선택된 적용 분야: {track.short}
          <span className="block text-[11px] font-medium opacity-80">{track.focus}</span>
        </p>
        <h2 className="mt-3 text-sm font-bold">
          4. 점주 메모 <span className="font-normal text-slate-400">(선택, 1줄)</span>
        </h2>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value.replace(/\n/g, ' '))}
          maxLength={80}
          placeholder="예: 출고 시 소스 2개 포함 확인"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-[14px]"
        />
      </section>

      {/* 컨베이어 벨트 이물질 정밀 검사 연출 */}
      <ConveyorInspection complaintUrl={complaintUrl} onReport={scrollToReport} autoDemo={autoDemo} />

      {/* 5. 외부 포렌식 Mock */}
      <section className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">5. 외부 포렌식 판별</h2>
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-600">미연결 (Mock)</span>
        </div>
        <p className="mt-1.5 text-[13px] leading-snug text-slate-600">
          AI 조작 판별은 Phase 2에서 TruthScan API 연동 예정입니다. 점수는 참고 지표로만 쓰이며, 최종 판단은 점주가 합니다.
        </p>
        <p className="mt-1 text-[12px] text-slate-500">뚜껑 아래·속살·이물 의심 건에만 사용합니다.</p>
      </section>

      {/* 6. 출력 */}
      <section ref={reportRef} id="report-actions" className="scroll-mt-2 space-y-2 rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-sm font-bold">6. 사장님 긴급 보고 · 소명서 생성</h2>
        <p className="text-[12px] text-slate-600">
          적용 분야: <b>{track.short}</b> — PDF와 5줄 메일 문구에 함께 표시됩니다.
        </p>
        <ol className="grid grid-cols-3 gap-1.5" aria-label="증빙팩 생성 단계">
          {['출고 원본 매칭', '사유·메모 입력', '소명팩 생성 준비'].map((label, index) => (
            <li key={label} className={`rounded-lg px-2 py-2 text-center text-[11px] font-bold ${evidenceSteps[index] ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
              <span className="block text-base" aria-hidden="true">{evidenceSteps[index] ? '✓' : '○'}</span>{label}
            </li>
          ))}
        </ol>
        {ready && <p className="rounded-lg bg-emerald-50 py-2 text-center text-[12px] font-extrabold text-emerald-700" role="status">CLEAR · 증빙팩 생성 완료</p>}
        <button
          onClick={makePdf}
          disabled={!ready || busy}
          className="w-full rounded-xl bg-orange-500 py-3.5 text-[15px] font-bold text-white disabled:bg-slate-300 active:bg-orange-600"
        >
          {busy ? 'PDF 만드는 중…' : '소명 PDF 발급'}
        </button>
        <button onClick={exportPackage} disabled={!ready} className="w-full rounded-xl bg-slate-100 py-3 text-[14px] font-bold text-slate-800 disabled:text-slate-400">
          검증 패키지 내보내기
        </button>
        <button
          onClick={copyMail}
          disabled={!record}
          className="w-full rounded-xl bg-slate-900 py-3.5 text-[15px] font-bold text-white disabled:bg-slate-300 active:bg-slate-700"
        >
          이의제기 메일 문구 5줄 복사
        </button>
        {!ready && <p className="text-center text-[12px] text-slate-500">출고 원본과 고객 사진을 모두 선택하면 PDF를 만들 수 있어요.</p>}
        <Disclaimer className="text-center" />
      </section>

      {ready && record && recordUrl && complaintUrl && uploadedAt && dispute?.complaintSha256 && (
        <PdfSheet
          record={record}
          recordUrl={recordUrl}
          complaintUrl={complaintUrl}
          complaintUploadedAt={uploadedAt}
          complaintExif={exif}
          complaintSha256={dispute.complaintSha256}
          reason={reason}
          note={note}
          caseNo={dispute.caseNo}
          createdDate={createdDate}
        />
      )}
      {toast}
    </div>
  );
}
