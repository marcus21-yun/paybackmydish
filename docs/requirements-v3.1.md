# 내음식값줘 (PayBackMyDish) v3.1 상세 개발 요구사항 명세서

- **문서 버전**: v3.1 (2026-12-20)
- **기준 문서**: `PRD.md` (v3.1), `docs/mvp-benchmark-v3.1.md`
- **대상 저장소**: `marcus21-yun/paybackmydish` (React 19 + Vite + TypeScript + Tailwind CSS + IndexedDB PWA)
- **원칙**: 실제 고객·환자 개인정보 미사용, 서버 전송 없는 로컬 우선(Phase 1), 자동 발송·단정적 사기 판정 금지.

---

## 1. 기능 요구사항 목록 (FR-01 ~ FR-15)

| ID | 우선순위 | 단계 | 기능명 | 핵심 목표 |
|---|---|---|---|---|
| FR-01 | P0 | Phase 1.1 | 출고 원탭·자동 촬영 및 Wake Lock | 거치대 화면 꺼짐 방지 및 1초 내 촬영→저장 |
| FR-02 | P0 | Phase 1.1 | 파일 업로드·출처 3분류·EXIF 병기·리사이즈 | `camera|upload|sample` 구분, EXIF 추출, ≤1920px 정규화 |
| FR-03 | P0 | Phase 1.1 | 영수증 PII 수동 가리기(블러/마스킹) 툴 | 이름·전화·주소 비가역 마스킹 후 해시 산출 |
| FR-04 | P0 | Phase 1.1 | SHA-256 무결성 해시 생성 | 저장본 바이트 기준 64자 hex 해시 고정 |
| FR-05 | P0 | Phase 1.1 | IndexedDB 저장 지속성 및 용량 배지 | `navigator.storage.persist()` + 80% 경고 |
| FR-06 | P0 | Phase 1.1 | 7일 자동 삭제 보강 및 분쟁 Pin 14~30일 연장 | `visibilitychange` 재실행, 삭제 로그, Pin 보호 |
| FR-07 | P0 | Phase 1.1 | 출고 기록 고속 검색 | 500건 기준 검색 응답 p95 ≤ 200ms (디바운스 80ms) |
| FR-08 | P0 | Phase 1.1 | 고객 클레임 사진 업로드·EXIF·SHA-256 저장 | `complaintSha256` 영구 저장 + EXIF 다중 태그 파싱 |
| FR-09 | P0 | Phase 1.1 | 1:1 나란히 대조 및 충돌 방지 고정 사건번호 | `C-YYYYMMDD-HHMMSS-<해시6자>` 영구 저장 |
| FR-10 | P0 | Phase 1.1 | A4 한글 소명 PDF + 원본·`manifest.json` 번들 | "저장본 기준 해시" 명시 + 외부 검증 가능성 확보 |
| FR-11 | P0 | Phase 1.1 | 이의제기 메일 문구 5줄 생성·복사 | 정확히 5줄, 안전 표현 준수, 클립보드 폴백 |
| FR-12 | P0 | Phase 1.1 | 핵심 모듈 단위 테스트 및 390×844 수용 검증 | `vitest` 도입 + 모바일 E2E 체크리스트 |
| FR-13 | P1 | Phase 2 | 기기 내 영수증 주문번호 OCR 및 PII 자동 제안 | 주문번호 자동 채움 + 전화·주소 영역 자동 마스킹 제안 |
| FR-14 | P1 | Phase 2 | Gmail 초안 전용 + TruthScan 프록시 + 거치대 감시 | 자동 발송 금지, API 키 서버리스 격리, 배터리/네트워크 감시 |
| FR-15 | P2 | Phase 3 | 프랜차이즈 멀티 매장 + pHash 재사용 경보 DB | 원본 비공유, "의심" 참고 표시 한정, 회수율 집계 |

---

## 2. 기능 요구사항 상세 명세

### FR-01. 출고 원탭·자동 촬영 및 거치대 Screen Wake Lock (P0)
- **입력**: 후면 카메라 스트림(`getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } })`), 선택적 주문번호 텍스트, 자동 촬영 토글.
- **처리**:
  1. `/scan` 진입 시 `navigator.wakeLock?.request('screen')`을 요청해 거치대 화면 꺼짐을 방지한다.
  2. `visibilitychange`로 화면 복귀 시 Wake Lock을 자동 재획득한다.
  3. 원탭 촬영 또는 움직임 감지 후 1초 정지 시 캔버스 캡처(`image/jpeg`, quality `0.92`, 긴 변 ≤ 1920px)를 생성한다.
- **출력**: IndexedDB `OutboundRecord` 저장, 저장 완료 토스트 및 진동(`navigator.vibrate?.(30)`), 최근 저장 바 갱신.
- **에러 폴백**: 카메라 권한 거부 또는 비-HTTPS 환경에서는 파일 업로드(`upload`)·샘플 불러오기(`sample`) 버튼을 즉시 노출. Wake Lock 미지원 브라우저는 상단 배지에 "화면 자동 꺼짐 주의" 표시.
- **수용 기준(AC)**:
  - 촬영 버튼 클릭→IndexedDB 저장 완료까지 p95 ≤ 800ms.
  - Wake Lock 지원 브라우저에서 `/scan` 활성 중 `wakeLock` 상태가 `active`로 표시되고, 다른 탭 이동 후 복귀 시 재획득된다.

### FR-02. 파일 업로드 · 출처 3분류 · EXIF 병기 · 리사이즈 (P0)
- **입력**: `<input type="file" accept="image/*">`를 통해 선택된 이미지 파일(`File`).
- **처리**:
  1. `source`를 `'upload'`로 저장한다(카메라 직접 촬영은 `'camera'`, 내장 샘플 버튼은 `'sample'`).
  2. 리사이즈 전 원본 `File`에서 `exifr.parse(file, { tiff: true, exif: true })`로 `DateTimeOriginal ?? CreateDate ?? ModifyDate`를 추출해 `exifCapturedAt`(KST 포맷 문자열 또는 `null`)으로 기록한다.
  3. 긴 변이 `1920px`을 초과하면 비율 유지 리사이즈 후 `image/jpeg`(quality `0.90`)로 인코딩한다(`originalByteSize`와 `storedByteSize` 메타 기록).
  4. `onChange` 처리 직후 `e.target.value = ''`로 초기화해 동일 파일 재업로드가 가능하도록 한다.
- **출력**: 정규화된 `OutboundRecord` 저장 및 UI/PDF에 "저장시각(KST)"과 "EXIF 촬영시각" 병기.
- **에러 폴백**: 손상된 이미지·미지원 포맷(HEIC 디코딩 실패 등)은 토스트로 오류 사유를 알리고 저장하지 않는다. EXIF 누락 시 `exifCapturedAt: null`("확인 불가").
- **수용 기준(AC)**:
  - 3024×4032 JPEG 업로드 시 `source === 'upload'`, 저장 해상도 `1440×1920` 이하, 저장 용량 감소 확인.
  - 동일 파일을 연속 2회 선택해도 2회 모두 정상 저장된다.

### FR-03. 영수증 PII 수동 가리기(블러/마스킹) 툴 (P0)
- **입력**: 촬영 또는 업로드 직후(또는 `/history` 상세 모달) 이미지 + 사용자의 터치/마우스 드래그 사각형 영역(복수 지정 가능).
- **처리**:
  1. 마스킹 편집 캔버스에서 드래그 영역에 검정 불투명 블록(또는 16px 모자이크)을 픽셀 단위로 합성한다.
  2. 되돌리기(Undo)·전체 초기화 버튼 제공.
  3. 적용 확정 시 마스킹이 합성된 최종 JPEG Blob을 생성하고, **마스킹 완료된 Blob 기준으로 SHA-256을 재계산**하여 저장한다(`piiMasked: true`, `piiMaskCount: number`).
- **출력**: 개인정보가 비가역적으로 제거된 `imageBlob` 및 갱신된 `sha256`.
- **에러 폴백**: 마스킹을 건너뛰고 즉시 저장하는 원탭 경로는 유지하되, 저장 전 안내 배지에 "영수증 개인정보 가림 권장" 표시.
- **수용 기준(AC)**:
  - 마스킹 후 저장된 이미지를 새 탭/다운로드로 열었을 때 원본 고객 이름·연락처 픽셀이 복원 불가능하다.
  - 저장된 `sha256`이 마스킹 완료된 최종 `imageBlob`의 실제 SHA-256과 100% 일치한다.

### FR-04. SHA-256 무결성 해시 생성 (P0)
- **입력**: 최종 저장 대상 `Blob`.
- **처리**: `crypto.subtle.digest('SHA-256', await blob.arrayBuffer())`로 64자 소문자 hex 문자열 생성, `hashShort = sha256.slice(0, 8)`.
- **출력**: `OutboundRecord.sha256`, `OutboundRecord.hashShort`, `hashBasis: 'stored_jpeg'`.
- **에러 폴백**: 비-보안 컨텍스트(`http://` 원격 접속)로 `crypto.subtle` 미존재 시 HTTPS 필요 오류 배너 표시 및 저장 차단.
- **수용 기준(AC)**: Node/OS `sha256sum`과 앱 산출 `sha256`이 64자 전부 일치한다.

### FR-05. IndexedDB 저장 지속성 요청 및 용량 배지/경고 (P0)
- **입력**: 앱 부팅 시점 및 레코드 저장/삭제 이벤트.
- **처리**:
  1. 앱 시작 시 `navigator.storage?.persisted?.()` 확인 후 `false`이면 `navigator.storage?.persist?.()`를 1회 호출한다.
  2. `navigator.storage?.estimate?.()`로 `usage`, `quota`, 사용률(%)을 산출한다.
  3. 사용률 ≥ 80% 또는 남은 용량 < 100MB일 때 상단 배지 및 설정 모달에 경고 표시.
- **출력**: `StorageHealth` 상태 UI 배지(예: `저장 보호됨 · 12MB 사용` / `임시 저장 주의`).
- **에러 폴백**: `navigator.storage` 미지원 브라우저에서는 "용량 정보 미지원"으로 안전 표시.
- **수용 기준(AC)**:
  - 초기화 시 `persist()` 호출이 확인되고, 설정 모달에 현재 사용량(MB)과 보호 여부가 표시된다.

### FR-06. 7일 자동 삭제 보강 및 분쟁 지정(Pin) 14~30일 보존 연장 (P0)
- **입력**: 현재 시각(`Date`), 앱 실행·기록 화면 진입·`visibilitychange`(visible 복귀) 이벤트, 사용자의 Pin 토글 및 보존 기간 선택(`14 | 30`일).
- **처리**:
  1. 기본 `retentionDays = 7`, `expiresAt = capturedAt + 7일`.
  2. 사용자가 기록 상세 또는 `/dispute`에서 **[분쟁 보존(Pin)]**을 활성화하거나 소명 사건(`DisputeCase`)을 저장하면 `pinned = true`, `retentionDays = 14`(설정에서 `30`일 선택 가능), `expiresAt = capturedAt + retentionDays`로 연장한다.
  3. `purgeExpired(now)`는 `expiresAt <= now`인 레코드와 연결된 이미지 Blob·썸네일을 삭제하되, 삭제 시 사진·주문번호 등 개인정보 없이 `{ id, purgedAt, deletedCount, trigger }`만 `purgeLogs` 스토어(최대 최근 50건 롤링)에 기록한다.
- **출력**: 삭제 건수 반환, `purgeLogs` 기록, Pin 레코드에 `분쟁 보존 D-14` 배지 표시.
- **에러 폴백**: IndexedDB 트랜잭션 실패 시 기존 데이터 손상 없이 경고 토스트 출력 후 다음 진입 시 재시도.
- **수용 기준(AC)**:
  - `visibilitychange` 복귀 이벤트로 만료 레코드가 즉시 삭제되고 `purgeLogs`에 건수가 남는다.
  - Pin 지정 레코드는 7일 경과 시점의 `purgeExpired` 호출에서 삭제되지 않으며, 14일(또는 30일) 경과 후 삭제된다.

### FR-07. 출고 기록 고속 검색 (P0)
- **입력**: 검색어(주문번호 일부/전체, 날짜 `YYYY-MM-DD`, Pin 여부 필터).
- **처리**:
  1. `HistoryPage` 검색 디바운스를 기존 `200ms`에서 `80ms`로 단축한다.
  2. 레코드 로드 시 소문자 정규화 검색 키(`searchKey`)를 1회 계산해 필터링 중 반복 날짜 포맷팅(`formatKst`) 오버헤드를 제거한다.
- **출력**: 최신순 필터 결과 목록 및 건수 표시.
- **에러 폴백**: 검색 결과 0건 시 빈 상태 안내 및 검색어 초기화 버튼 제공.
- **수용 기준(AC)**: 500건 적재 상태에서 검색어 입력→화면 반영 p95 ≤ **200ms** (실측 목표 ≤ 120ms).

### FR-08. 고객 클레임 사진 업로드 · EXIF 다중 파싱 · SHA-256 저장 (P0)
- **입력**: 고객 제출 이미지 파일(`File`) 또는 카메라 촬영 이미지.
- **처리**:
  1. 업로드 즉시 `complaintSha256 = await sha256Hex(blob)` 계산.
  2. `exifr.parse(blob, { tiff: true, exif: true })`로 `DateTimeOriginal ?? CreateDate ?? ModifyDate` 순차 추출.
  3. `complaintUploadedAt = toKstIso()` 기록.
- **출력**: `DisputeCase`에 `complaintSha256`, `complaintExifTime`, `complaintUploadedAt` 영구 저장.
- **에러 폴백**: EXIF 미존재·스크린샷·카카오톡 재압축 사진은 `complaintExifTime: null` → UI/PDF에 "확인 불가" 표시.
- **수용 기준(AC)**:
  - EXIF 포함(SubIFD 및 IFD0 모두) 사진에서 촬영시각이 정상 추출되고, EXIF 없는 사진은 "확인 불가"로 표시된다.
  - `disputes` 스토어에 64자 `complaintSha256`이 저장된다.

### FR-09. 1:1 나란히 대조 및 충돌 방지 고정 사건번호 (P0)
- **입력**: 선택된 `OutboundRecord` + 고객 클레임 사진 + 사유(`foreign|missing|damaged|quantity|wrong|other`) + 점주 1줄 메모(≤80자).
- **처리**:
  1. 사건 최초 생성 시 `caseNo = C-YYYYMMDD-HHMMSS-<record.sha256.slice(0, 6).toUpperCase()>` 형식으로 생성해 `DisputeCase.caseNo`에 영구 저장한다.
  2. 동일 `recordId`로 기존 사건을 열면 기존 `caseNo`를 재사용한다.
  3. 모바일 390×844에서 좌(출고 원본)·우(고객 사진) 2열 비교와 탭 확대(원본 비율 확인) 지원.
- **출력**: 고정 사건번호가 부여된 `DisputeCase` 및 1:1 비교 UI.
- **에러 폴백**: 출고 기록이 0건일 때 샘플 출고 원본 불러오기 유도.
- **수용 기준(AC)**: 같은 날 동일 매장 다건 생성 시 사건번호 충돌 0건, PDF 재생성 시 사건번호 불변.

### FR-10. A4 1장 한글 소명 PDF 및 검증 번들 내보내기 (P0)
- **입력**: 확정된 `DisputeCase` + `OutboundRecord`.
- **처리**:
  1. A4 시트(794×1123px, scale 2, Pretendard 폰트 로드 완료 후 캡처)에 양측 사진, 출고 저장시각 + EXIF 촬영시각, 양측 SHA-256, 고정 `caseNo`, 사유, 점주 메모, 면책 문구를 출력한다.
  2. 해시 섹션에 **"※ 위 SHA-256은 앱 저장본 JPEG 기준 해시입니다."** 명시.
  3. 별도 **[검증 패키지 내보내기]** 기능으로 `manifest.json`(사건번호, 주문번호, 출고·고객 사진 파일명, 양측 64자 SHA-256, 타임스탬프, `source`, `piiMasked`, 앱 버전)과 원본 JPEG 2종을 다운로드(ZIP 또는 개별 다운로드 폴백)한다.
- **출력**: `소명서_<orderNo>_<caseNo>.pdf` + 검증 번들(`manifest.json` + JPEG 2종).
- **에러 폴백**: 이미지 디코딩 지연 시 최대 3초 대기 후 재시도, 실패 시 오류 토스트 및 버튼 잠금 해제.
- **수용 기준(AC)**:
  - A4 PDF 생성 소요 시간 p95 ≤ **3,000ms**, 한글 깨짐 0건.
  - 검증 번들 내 JPEG의 외부 `sha256sum`이 `manifest.json` 및 PDF와 일치한다.

### FR-11. 이의제기 메일 문구 5줄 생성·복사 (P0)
- **입력**: 매장명, 주문번호, 출고시각(KST), 출고 SHA-256, 사유.
- **처리**: 정확히 5줄 문구 생성(법적 단정·"사기/허위 확정" 표현 금지), `navigator.clipboard.writeText` 호출.
- **출력**: 클립보드 복사 및 "복사됨" 토스트.
- **에러 폴백**: Clipboard API 거부 시 임시 `<textarea>` + `document.execCommand('copy')` 폴백.
- **수용 기준(AC)**: 줄 수 === 5, 금지어("사기 확정", "100% 조작", "법적 효력 보장") 미포함.

### FR-12. 핵심 모듈 단위 테스트 및 390×844 실기기 수용 기준 (P0)
- **입력**: `vitest` 테스트 스위트 + Playwright 모바일 E2E 체크리스트.
- **처리**: `hash.ts`, `time.ts`, `storage.ts`(만료·Pin 보호·purgeLogs), `mailTemplate.ts`, `exif.ts`, `caseNo` 생성기 단위 테스트 작성 및 `npm test` 스크립트 등록.
- **출력**: CI/로컬에서 재현 가능한 자동화 테스트 결과.
- **수용 기준(AC)**: `npm test` 100% 통과, `npm run build` 무오류, 390×844 3개 화면 가로 오버플로우 0px.

### FR-13. 기기 내 영수증 주문번호 OCR 및 PII 자동 제안 (P1 · Phase 2)
- **입력**: 출고 촬영 프레임 내 영수증 영역.
- **처리**: 기기 내 경량 OCR(또는 사용자 옵트인 서버리스 프록시, 이미지 저장 금지)로 배민·쿠팡이츠·요기요 주문번호 패턴 추출 및 전화번호·주소 바운딩 박스 탐지.
- **출력**: 주문번호 입력칸 자동 채움(수정 가능) + PII 마스킹 영역 자동 제안.
- **에러 폴백**: 인식 신뢰도 낮음/오프라인 시 기존 수기 입력 및 임시번호 폴백.
- **수용 기준(AC)**: 선명한 영수증 50장 기준 주문번호 추출 정확도 ≥ 85%, 실패 시 촬영 흐름 차단 없음.

### FR-14. Gmail 초안 전용 · TruthScan 프록시 · 거치대 상태 감시 (P1 · Phase 2)
- **입력**: 사용자 Google OAuth(`gmail.readonly`, `gmail.compose`), 클레임 사진(점주 명시적 요청 시), 기기 배터리/네트워크 상태.
- **처리**:
  1. **Gmail**: 플랫폼 클레임 메일에서 주문번호 매칭 → PDF·5줄 문구가 담긴 **임시보관함(Draft)**만 생성(**자동 발송 기능 자체를 구현하지 않음**).
  2. **TruthScan**: 서버리스 프록시 경유 호출(클라이언트 키 노출 금지), 10초 타임아웃, 결과는 "참고 지표"로만 표시.
  3. **거치대 감시**: 배터리 < 20%, 충전 해제, 오프라인 상태 상시 배지 경고.
- **수용 기준(AC)**: Gmail OAuth 스코프에 `gmail.send` 미포함, TruthScan 프록시 장애 시 Mock 폴백으로 PDF 생성 정상 완료.

### FR-15. 프랜차이즈 멀티 매장 · pHash 재사용 경보 DB (P2 · Phase 3)
- **입력**: 매장별 익명 집계 메타데이터, 컴플레인 사진의 64-bit pHash/dHash(원본 이미지 업로드 금지).
- **처리**: 멀티 매장 권한 관리(본사/점주), 이의제기 회수 결과 기록, pHash 해밍 거리 기반 유사 이미지 경보 조회.
- **출력**: 본사 대시보드(촬영률·분쟁률·회수율) 및 `타 매장 접수 이미지와 시각적 유사성 의심(참고용)` 배지.
- **수용 기준(AC)**: 서버 DB에 고객 원본 사진·전화번호·주소 컬럼 자체가 존재하지 않으며, UI에 "사기 확정" 문구 0건.

---

## 3. TypeScript 데이터 모델 확정 스펙 (v3.1)

```ts
// src/types/record.ts (v3.1 확정 스펙)

export type CaptureSource = 'camera' | 'upload' | 'sample';

export type OutboundRecord = {
  id: string;                       // crypto.randomUUID()
  orderNo: string;                  // 주문번호 (미입력 시 TMP-YYYYMMDD-HHMMSS)
  storeName: string;                // 매장명 설정값
  capturedAt: string;               // 앱 저장시각 ISO 8601 KST (+09:00)
  exifCapturedAt: string | null;    // 업로드 원본 EXIF 촬영시각 (없으면 null)
  imageBlob: Blob;                  // 저장본 JPEG (긴 변 <= 1920px, 마스킹 반영본)
  thumbDataUrl: string;             // 목록용 썸네일 (긴 변 240px)
  width: number;                    // 저장본 너비(px)
  height: number;                   // 저장본 높이(px)
  originalByteSize: number;         // 리사이즈 전 바이트 크기
  storedByteSize: number;           // 저장본 바이트 크기
  sha256: string;                   // 64자 hex — 저장본(imageBlob) 기준 해시
  hashShort: string;                // sha256.slice(0, 8)
  hashBasis: 'stored_jpeg';         // 해시 산출 기준 명시
  piiMasked: boolean;               // 영수증 PII 마스킹 적용 여부
  piiMaskCount: number;             // 적용된 마스킹 영역 수
  pinned: boolean;                  // 분쟁 보존 지정 여부 (true 시 14~30일 연장)
  retentionDays: 7 | 14 | 30;       // 보존 일수 (기본 7, Pin 시 14 또는 30)
  expiresAt: string;                // capturedAt + retentionDays (KST ISO)
  source: CaptureSource;            // 'camera' | 'upload' | 'sample'
};

export type DisputeReason = 'foreign' | 'missing' | 'damaged' | 'quantity' | 'wrong' | 'other';

export type ForensicsResult = {
  provider: 'truthscan';
  status: 'mock' | 'done' | 'error';
  verdict?: 'real' | 'ai_edited' | 'digitally_edited' | 'uncertain';
  score?: number;                   // 0~100 (참고 지표 전용)
  heatmapUrl?: string;
  checkedAt?: string;               // KST ISO
};

export type DisputeCase = {
  id: string;                       // crypto.randomUUID()
  caseNo: string;                   // 고정 사건번호: C-YYYYMMDD-HHMMSS-<recordHash6>
  recordId: string;                 // 연결된 OutboundRecord.id
  orderNo: string;
  reason: DisputeReason;
  note: string;                     // 점주 1줄 메모 (<= 80자)
  complaintImageBlob?: Blob;        // 고객 컴플레인 사진
  complaintSha256?: string;         // 64자 hex — 고객 사진 바이트 해시
  complaintUploadedAt?: string;     // 고객 사진 업로드 시각 (KST ISO)
  complaintExifTime: string | null; // EXIF 촬영시각 (없으면 null -> "확인 불가")
  createdAt: string;                // 최초 생성 시각 (KST ISO)
  updatedAt: string;                // 최종 수정 시각 (KST ISO)
  forensics: ForensicsResult;
  outcome?: 'recovered' | 'partial' | 'rejected' | 'not_submitted'; // Phase 2/3 회수 추적
};

export type ExportManifest = {
  schemaVersion: '3.1';
  appVersion: string;
  exportedAt: string;               // KST ISO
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
  id: string;                       // crypto.randomUUID()
  purgedAt: string;                 // KST ISO
  deletedCount: number;             // 삭제된 레코드 수 (사진·주문번호 등 PII 미포함)
  trigger: 'startup' | 'visibility' | 'history' | 'manual';
};

export type StorageHealth = {
  persisted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
  usageRatio: number | null;        // 0 ~ 1
  warning: boolean;                 // usageRatio >= 0.8 || free < 100MB
};
```

---

## 4. 비기능 요구사항 (NFR) 및 v3.0 실측 대비 목표

| 구분 | 항목 | v3.1 목표치 | v3.0 실측치 (390×844) | 판정 및 조치 |
|---|---|---|---|---|
| **성능** | 출고 촬영/업로드 → 해시 → IndexedDB 저장 | **p95 ≤ 800 ms** | 6.0 ~ 22.5 ms (3024×4032 포함) | **합격** (리사이즈 추가 후에도 ≤ 250ms 유지) |
| **성능** | 500건 출고 기록 검색 필터 응답 | **p95 ≤ 200 ms** | p50 221.9 ms / p95 230.2 ms | **개선 필요** (200ms 디바운스 → 80ms 단축으로 즉시 합격) |
| **성능** | 500건 목록 초기 로드 | **≤ 500 ms** | 148.2 ms | **합격** |
| **성능** | A4 1장 한글 소명 PDF 생성 | **p95 ≤ 3,000 ms** | p50 220.8 ms / p95 364.5 ms | **합격** (272.8 KB, 한글 깨짐 0건) |
| **오프라인** | 오프라인 동작 범위 | **100% 동작** (스캔·검색·비교·PDF·5줄 메일) | PWA 프리캐시 26개(2.5MB) 구성됨 | **합격** (실기기 오프라인 시나리오 E2E 추가) |
| **모바일 UX** | 390×844 뷰포트 가독성·오버플로우 | 가로 스크롤 **0 px**, 버튼 터치 영역 ≥ 44px | 3개 화면 모두 `scrollWidth=390` (0 px) | **합격** |
| **저장 안정성** | IndexedDB 데이터 보존 | `persisted: true` 요청 + 용량 경고 | `persisted: false` (미호출) | **개선 필요** (FR-05 P0 적용) |
| **테스트** | 핵심 로직 자동화 테스트 | `vitest` 주요 유틸 100% 통과 | 테스트 0건 | **개선 필요** (FR-12 P0 적용) |

---

## 5. 보안 · 프라이버시 · 법적 안전 체크리스트

- [ ] **로컬 전용 경계(Phase 1)**: 어떤 사진·주문번호·메모도 외부 서버로 전송하지 않는다.
- [ ] **얼굴 미촬영**: 고정 하향 앵글 안내, 얼굴 인식/추적 코드 0줄.
- [ ] **영수증 PII 보호**: P0 수동 마스킹 툴 제공 + 첫 실행 안내에 직원 고지 문구 유지.
- [ ] **보존 기한 준수**: 기본 7일 자동 삭제(`visibilitychange` 포함) + 분쟁 Pin 건에 한해 14~30일 연장 후 자동 파기 + 사진 없는 삭제 건수 로그만 보관.
- [ ] **해시 투명성**: PDF와 `manifest.json`에 "저장본 JPEG 기준 SHA-256"임을 명시하고 원본 검증 번들을 제공한다.
- [ ] **금지 표현 차단**: UI·PDF·메일 5줄·README 어디에도 "법적 효력 보장", "100% AI 조작 판별", "블랙컨슈머/사기 확정" 문구를 쓰지 않는다.
- [ ] **Phase 2/3 안전장치**: Gmail은 초안(Draft) 전용(자동 발송 불가), TruthScan API 키는 서버리스 프록시에만 저장, pHash DB는 원본 사진·개인정보 비공유.

---

## 6. v3.1 추가 요구사항 — 용도 안내 · 적용 분야 2트랙 · 컨베이어 검시 연출

### FR-16. 서비스 용도 배너 및 검시관 브랜드 이미지 (P0)
- **입력**: 없음(정적 자산 `public/images/forensic-inspector.png`).
- **출력**: `/scan` 상단에 검시관 돋보기·현미경 일러스트 썸네일 + "배달 음식 이물질·누락 클레임 대비 — 출고 원본 기록 · 정밀 대조 · 소명서 생성" + 흐름 칩 `1. 출고 촬영 → 2. 고객 사진 1:1 대조 → 3. A4 소명 PDF`.
- **수용 기준(AC)**: 390×844에서 첫 화면만 보고 2초 안에 용도를 파악할 수 있고, 카메라 프리뷰가 사라지지 않으며, 가로 오버플로우 0px.
- 같은 이미지를 `/dispute` 상단 "1:1 정밀 대조" 헤더 카드와 A4 소명 PDF 상단 헤더 우측 엠블럼에 사용한다. PDF는 동일 오리진 이미지이며 `renderSheetToPdf`가 캡처 전 모든 `<img>`의 `decode()`를 기다리므로 누락 없이 렌더된다.

### FR-17. 적용 분야 2트랙 구분 명기 (P0)
| 트랙 | 대상 사유 | 범위 | 중심 증거 |
|---|---|---|---|
| **[특화 트랙] 음식 이물질 · 사진 조작 의심** | 이물질 | 이물질 혼입 주장, AI·합성 사진 조작 의심 | 출고 원본 사진 + 해시 + EXIF · 1:1 확대 대조 |
| **[일반 트랙] 메뉴 누락 · 파손 · 부당 취소** | 누락, 파손, 양 부족, 오배송, 기타 | 메뉴/사이드 누락, 용기 파손·오배달, 배달 완료 후 부당 취소 | 출고 구성품·밀봉 상태 원본 증거 + A4 소명서 |

- **출력 위치**: `/scan` 배너 하단 배지(탭 시 설명), `/dispute` 3. 사유(두 그룹 박스로 분리), A4 PDF 상단 "적용 분야 구분" 행(해당 트랙 ■ 표시), 5줄 메일 2)줄 `적용 분야: <트랙명>`.
- **수용 기준(AC)**: `/dispute`에서 사유를 바꾸면 "선택된 적용 분야: 이물질·조작 특화 검증 / 누락·파손·취소 일반 소명"이 즉시 바뀌고, 생성 PDF와 복사한 메일 문구에 같은 트랙명이 들어간다. 메일은 계속 정확히 5줄을 유지한다.
- 구현: `src/lib/tracks.ts` (`TRACKS`, `trackOf`).

### FR-18. 컨베이어 벨트 이물질 정밀 검사 & 긴급 보고 연출 (P1 · 시연용 UX)
1. `/dispute` 컨베이어 패널(및 `/scan` "🔬 검시 시연" → `/dispute?demo=conveyor`)에서 사진이 움직이는 컨베이어 벨트 위로 올라와 검시 스캐너 아래를 통과한다(약 2.6초).
2. 검출 시 이물질 영역만 원형 렌즈 2.5x(2.2~2.8x) 확대, 나머지는 `blur(6px) brightness(0.45)`.
   - 모의 시연: 스캔 완료 시 모의 사진에 표시된 이물질 위치로 자동 확대.
   - 실제 고객 사진: `고객 사진 검사`로 스캔 후, 사용자가 의심 영역을 탭하면 그 위치를 확대. 검출 후 재탭으로 위치 변경.
3. 검출 순간 적·청 경고등 교차 점멸 + `문제 이물질 발견` 배지 + Web Audio 짧은 사이렌음(클릭 제스처에서 AudioContext 준비, 우측 상단 소리 토글).
4. `사장님께 보고해!`(펄스 + 사이렌 아이콘) → "6. 사장님 긴급 보고 · 소명서 생성" 섹션으로 스크롤 + "사장님 긴급 보고 준비 완료" 표시.
5. 원클릭 `이물질 검출 시연(컨베이어 실행)` 버튼 제공.
- **수용 기준(AC)**: 390×844에서 경고등·확대 렌즈·배경 블러·보고 버튼이 한 화면 흐름 안에서 보이고, 콘솔 오류 0건, 가로 오버플로우 0px. 연출은 판별 결과가 아니라는 고지를 항상 표시한다.
- 구현: `src/components/ConveyorInspection.tsx`, `src/index.css`(애니메이션).
