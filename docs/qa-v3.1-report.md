# PayBackMyDish v3.1 P0 QA 보고서

- 측정일: 2026-12-21 KST
- 환경: Vite 프로덕션 preview, Playwright Chromium 161, 390×844 @2 및 1280×720
- 데이터: 저장소 샘플과 브라우저 Canvas로 생성한 3024×4032 합성 JPEG만 사용

## 결함 6건 재검증

| 결함 | Before | After | 판정 |
|---|---|---|---|
| 1 업로드 출처 | `sample` 오기입 | IndexedDB `source=upload` | 통과 |
| 2 고해상도 | 3024×4032 무리사이즈 | 긴 변 1920px 이하 | 통과 |
| 3 동일 파일 | 재선택 불가 | 같은 파일 5회 연속 저장 | 통과 |
| 4 500건 검색 | p95 230.2ms | p95 147.6ms(최종 4종 쿼리) | 통과 |
| 5 사건번호/고객 해시 | 미영구저장 | SHA-256 저장, 사건번호 새로고침 불변 | 통과 |
| 6 검증 패키지 | 저장본 해시 설명/manifest 없음 | PDF 저장본 기준 문구와 JPEG 2종+manifest | 통과 |

## 자동화 및 성능

- Vitest: 6 files, 10 tests 통과(hash/time/storage/mail/exif/caseNo).
- 업로드→저장: 5회 `[180.0, 113.0, 99.4, 95.1, 105.2]ms`, p95 **180.0ms**(≤800ms).
- 500건 검색: 4회 `[147.6, 90.5, 11.6, 11.4]ms`, p95 **147.6ms**(≤200ms).
- A4 한글 PDF: 5회 `[248.7, 175.3, 156.6, 177.9, 174.7]ms`, p95 **248.7ms**(≤3,000ms).

## 퍼징·안전·접근성

- 저장 버튼 6회 동시 클릭: 레코드 1건만 생성, 크래시 없음.
- 동일 파일 5회 재업로드, 빈 주문번호 임시번호, 3024×4032→1920px 리사이즈: 통과.
- 0건/500건 경계 및 `<script>`, `%`, emoji 검색: XSS·콘솔 오류 없음.
- 390×844 및 1280×720 가로 오버플로우 0px, reduced-motion 축소 확인.
- console error/pageerror: **0건**.
- 금지 문구: **0건**, PDF/메일/README 면책 문구 확인.
- 모바일 스크린샷: `test-results/qa-mobile-390x844.png`.

## 최종 게이트

- `npm test`: 통과(10/10)
- `npm run test:e2e`: 통과
- `npm run test:copy`: 통과
- `npm run build`: 통과
