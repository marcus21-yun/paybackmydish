import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ComparisonView from '../components/ComparisonView';
import Disclaimer from '../components/Disclaimer';
import PdfSheet from '../components/PdfSheet';
import { useToast } from '../components/Toast';
import { fetchSample, saveOutbound } from '../lib/capture';
import { readExifTime } from '../lib/exif';
import { runForensics, type Forensics } from '../lib/forensicsAdapter';
import { buildMail, copyText } from '../lib/mailTemplate';
import { renderSheetToPdf } from '../lib/pdf';
import { listRecords, saveDispute } from '../lib/storage';
import { formatKst, formatKstDate, toKstIso } from '../lib/time';
import { REASONS, REASON_LABEL, type DisputeReason, type OutboundRecord } from '../types/record';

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

export default function DisputePage() {
  const [params] = useSearchParams();
  const [records, setRecords] = useState<OutboundRecord[] | null>(null);
  const [recordId, setRecordId] = useState(params.get('record') ?? '');
  const [complaint, setComplaint] = useState<Blob | null>(null);
  const [uploadedAt, setUploadedAt] = useState<string | null>(null);
  const [exif, setExif] = useState<string | null>(null);
  const [reason, setReason] = useState<DisputeReason>('foreign');
  const [note, setNote] = useState('');
  const [forensics, setForensics] = useState<Forensics>({ provider: 'truthscan', status: 'mock' });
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

  const pickComplaint = async (blob: Blob | undefined) => {
    if (!blob) return;
    setComplaint(blob);
    setUploadedAt(toKstIso());
    setExif(await readExifTime(blob)); // 없거나 스크린샷이어도 null → "확인 불가"
    setForensics(await runForensics(blob));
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

  const ready = !!(record && recordUrl && complaint && complaintUrl && uploadedAt);

  const makePdf = async () => {
    if (!ready || !record) return;
    setBusy(true);
    try {
      await saveDispute({
        id: crypto.randomUUID(),
        recordId: record.id,
        orderNo: record.orderNo,
        reason,
        note,
        complaintImageBlob: complaint ?? undefined,
        complaintExifTime: exif,
        createdAt: toKstIso(),
        forensics,
      });
      const el = document.getElementById('pdf-sheet');
      if (!el) throw new Error('PDF 시트를 만들지 못했습니다');
      const safeNo = record.orderNo.replace(/[^0-9A-Za-z가-힣_-]/g, '');
      await renderSheetToPdf(el, `소명서_${safeNo || 'order'}.pdf`);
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

  const today = formatKstDate(toKstIso());
  const caseNo = record ? `C-${today.replaceAll('-', '')}-${record.hashShort.slice(0, 4).toUpperCase()}` : '';

  return (
    <div className="space-y-4 p-3 pb-6">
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
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickComplaint(e.target.files?.[0])} />
        <input
          ref={camRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => pickComplaint(e.target.files?.[0])}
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
        <h2 className="text-sm font-bold">3. 사유</h2>
        <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="사유">
          {REASONS.map((r) => (
            <button
              key={r}
              role="radio"
              aria-checked={reason === r}
              onClick={() => setReason(r)}
              className={`rounded-full px-3.5 py-2 text-[13px] font-bold ${reason === r ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              {REASON_LABEL[r]}
            </button>
          ))}
        </div>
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
      <section className="space-y-2">
        <button
          onClick={makePdf}
          disabled={!ready || busy}
          className="w-full rounded-xl bg-orange-500 py-3.5 text-[15px] font-bold text-white disabled:bg-slate-300 active:bg-orange-600"
        >
          {busy ? 'PDF 만드는 중…' : 'A4 1장 한글 소명 PDF 다운로드'}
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

      {ready && record && recordUrl && complaintUrl && uploadedAt && (
        <PdfSheet
          record={record}
          recordUrl={recordUrl}
          complaintUrl={complaintUrl}
          complaintUploadedAt={uploadedAt}
          complaintExif={exif}
          reason={reason}
          note={note}
          caseNo={caseNo}
          createdDate={today}
        />
      )}
      {toast}
    </div>
  );
}
