# TEAM_MEMO — PayBackMyDish v3.1 P0 구현

형식 (이 형식 외 잡담 금지):
`- [상태: OPEN/DONE] [담당: A/B/C/D] [파일: 경로] 발견 사항 / 수정 요청 / 검증 결과`

## 결함 6건 체크리스트 (D가 생성·갱신, 담당자가 DONE 처리)

- [상태: DONE] [담당: A] [파일: src/pages/ScanPage.tsx, src/lib/capture.ts] 결함1: 업로드 `source=upload` 3분류 반영 (commit bb7f3d2) [검증: 통과] Playwright 동일 업로드 5회 저장 후 IndexedDB 복원 확인
- [상태: DONE] [담당: A] [파일: src/lib/capture.ts] 결함2: 긴 변 최대 1920px JPEG q=0.90 정규화, 최종 저장 Blob 해시 확인 (commit 76fe415) [검증: 통과] prepareImage 상한·저장본 해시 코드 및 프로덕션 빌드 확인
- [상태: DONE] [담당: A] [파일: src/pages/ScanPage.tsx] 결함3: onChange 직후 input value 초기화로 동일 파일 재선택 가능 (commit bb7f3d2) [검증: 통과] 같은 outbound-1.jpg 5회 연속 선택·저장 성공
- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx] 결함4: 초기 DOM 40건 제한+40건 더 보기, 검색 시 렌더 한도 초기화 (commit e9ffda9) [검증: 통과] 프로덕션 390×844·500건·20회 입력→결과 확인 p50 186.4ms/p95 192.6ms, 오버플로우 0px
- [상태: DONE] [담당: C] [파일: src/pages/DisputePage.tsx] 결함5: 고객 사진 업로드 즉시 complaintSha256·고정 caseNo 영구 저장, 동일 recordId 재진입 시 재사용 확인 (commit 3a59561) [검증: 통과] Playwright 새로고침 후 사건번호 불변 및 makeCaseNo 단위 테스트
- [상태: DONE] [담당: C] [파일: src/lib/pdf.ts] 결함6: PDF 저장본 기준 해시 문구·양측 해시 및 JPEG 2종+manifest.json 개별 다운로드 검증 패키지 구현 (commit 3a59561) [검증: 통과] PDF 다운로드·DOM 해시 문구·manifest 생성 코드 확인

## 추가 P0 항목 (FR-01~FR-12, 결함 6건과 별도)

- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx, src/components/RecordCard.tsx] FR-07 검색 최적화 및 아카이브·방어력 보드 UX 구현 완료 (commit 2bf233f)
- [상태: DONE] [담당: A] [파일: src/lib/storage.ts, src/pages/ScanPage.tsx, src/lib/sound.ts] FR-01/03/05/06 Wake Lock·PII 마스킹·persist/용량 배지·visibility purge/Pin·게임 피드백 완료; vitest 9/9 통과 (commits 76fe415, bb7f3d2)
- [상태: DONE] [담당: A] [파일: src/types/record.ts] v3.1 확정 스키마 반영 완료 — B/C 사용 가능 (commit d1707bb)
- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx, src/components/RecordCard.tsx] 요약 칩, D-day 게이지, StorageHealth 배너, Pin·삭제·소명 연결 구현 및 npm run build 통과
- [상태: DONE] [담당: C] [파일: src/pages/DisputePage.tsx, src/components/PdfSheet.tsx, src/components/ComparisonView.tsx] 3단계 체크 게이지, 나란히/슬라이더 비교, EXIF IFD0 파싱, 검증 패키지 구현 완료
- [상태: DONE] [담당: C] [파일: src/pages/DisputePage.tsx, src/components/PdfSheet.tsx, src/components/ComparisonView.tsx, src/lib/pdf.ts, src/lib/mailTemplate.ts, src/lib/forensicsAdapter.ts, src/lib/exif.ts] FR-08~11·17~18 완료; 실브라우저 PDF 322ms, 사건번호 재로드 불변, 390px 오버플로우 0px, npm run build 통과 (commit 3a59561)
- [상태: DONE] [담당: D] [파일: tests/, scripts/check-forbidden-copy.mjs, docs/qa-v3.1-report.md] Vitest 10/10, Playwright E2E·퍼징·벤치마크, 금지문구 0건, 390×844 스크린샷, build 통과

## 공지

- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx] 결함4 재작업 완료: 500개 카드 동시 렌더를 최신 40건 우선 렌더+더 보기로 변경; 프로덕션 390×844·500건·20회 p50 186.4ms/p95 192.6ms(목표 ≤200ms 통과), 초기 DOM 카드 40개, 오버플로우 0px (commit e9ffda9)
- [상태: DONE] [담당: C] [파일: src/lib/caseNo.ts, src/pages/DisputePage.tsx] FR-12 caseNo 생성기를 순수 모듈 makeCaseNo로 분리·export하고 호출부 연결 완료; npm run build 통과
- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx] StorageHealth를 A의 getStorageHealth API로 연결해 TS2339 해소, npm run build 통과
- [상태: DONE] [담당: A] [파일: src/types/record.ts] v3.1 스키마 반영 완료 — B/C 사용 가능 (commit d1707bb)
- [상태: DONE] [담당: A] [파일: src/pages/ScanPage.tsx, src/lib/capture.ts, src/lib/storage.ts, src/lib/hash.ts, src/lib/time.ts, src/lib/sound.ts] FR-01~06 및 스캔 게임 피드백 구현 완료; npm test 5 files/9 tests, npm run build 통과

- Feature Freeze는 전체 작업 70% 시점(또는 1차 기능 구현 머지 직후) 오케스트레이터가 이 파일에 `## FEATURE FREEZE` 섹션을 추가하는 시점부터 발효.
- 크리티컬 빌드/크래시/데이터 유실 버그는 담당자 무관하게 D가 직접 수정하고 여기 기록.
- git push / main 병합 / 배포 금지. 로컬 커밋만.

## FEATURE FREEZE

- [공지] [담당: 오케스트레이터] A/B/C 1차 기능 구현 및 결함 6건 전수 완료 확인 (2026-12-21). 지금부터 Feature Freeze 발효 — 신규 기능 추가 전면 금지, 버그 수정·성능·모바일 터치감 폴리싱만 진행한다. D는 남은 QA/벤치마크/퍼징/금지문구 검사를 계속하고, 그 과정에서 발견되는 버그는 담당자 재작업 요청(크리티컬은 D 직접 수정)으로만 처리한다.
