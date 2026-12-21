# TEAM_MEMO — PayBackMyDish v3.1 P0 구현

형식 (이 형식 외 잡담 금지):
`- [상태: OPEN/DONE] [담당: A/B/C/D] [파일: 경로] 발견 사항 / 수정 요청 / 검증 결과`

## 결함 6건 체크리스트 (D가 생성·갱신, 담당자가 DONE 처리)

- [상태: DONE] [담당: A] [파일: src/pages/ScanPage.tsx, src/lib/capture.ts] 결함1: 업로드 `source=upload` 3분류 반영 (commit bb7f3d2)
- [상태: DONE] [담당: A] [파일: src/lib/capture.ts] 결함2: 긴 변 최대 1920px JPEG q=0.90 정규화, 최종 저장 Blob 해시 확인 (commit 76fe415)
- [상태: DONE] [담당: A] [파일: src/pages/ScanPage.tsx] 결함3: onChange 직후 input value 초기화로 동일 파일 재선택 가능 (commit bb7f3d2)
- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx] 결함4: 디바운스 80ms 단축 및 레코드 로드 시 searchKey 사전 계산 완료 (commit 2bf233f)
- [상태: OPEN] [담당: C] [파일: src/pages/DisputePage.tsx] 결함5: DisputeDraft에 complaintSha256·고정 caseNo 미영구저장 (caseNo가 날짜 기준 매번 재계산되어 충돌 위험)
- [상태: OPEN] [담당: C] [파일: src/lib/pdf.ts] 결함6: PDF에 "저장본 기준 해시" 명시 및 manifest.json 검증 번들 내보내기 없음

## 추가 P0 항목 (FR-01~FR-12, 결함 6건과 별도)

- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx, src/components/RecordCard.tsx] FR-07 검색 최적화 및 아카이브·방어력 보드 UX 구현 완료 (commit 2bf233f)
- [상태: DONE] [담당: A] [파일: src/lib/storage.ts, src/pages/ScanPage.tsx, src/lib/sound.ts] FR-01/03/05/06 Wake Lock·PII 마스킹·persist/용량 배지·visibility purge/Pin·게임 피드백 완료; vitest 9/9 통과 (commits 76fe415, bb7f3d2)
- [상태: DONE] [담당: A] [파일: src/types/record.ts] v3.1 확정 스키마 반영 완료 — B/C 사용 가능 (commit d1707bb)
- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx, src/components/RecordCard.tsx] 요약 칩, D-day 게이지, StorageHealth 배너, Pin·삭제·소명 연결 구현 및 npm run build 통과
- [상태: OPEN] [담당: C] [파일: src/pages/DisputePage.tsx, src/components/PdfSheet.tsx, src/components/ComparisonView.tsx] 3단계 체크 게이지, EXIF IFD0 파싱 보강, 검증 번들 내보내기
- [상태: OPEN] [담당: C] [파일: src/pages/DisputePage.tsx, src/components/PdfSheet.tsx, src/components/ComparisonView.tsx, src/lib/pdf.ts, src/lib/mailTemplate.ts, src/lib/forensicsAdapter.ts, src/lib/exif.ts] FR-08~11·17~18 판정대 UX, 고정 사건번호, 증빙 PDF·검증 패키지·5줄 메일 구현 착수
- [상태: OPEN] [담당: D] [파일: 전역] vitest 도입, Playwright E2E 봇, 퍼징, 금지문구 자동 검사, 390×844 스크린샷

## 공지

- [상태: DONE] [담당: B] [파일: src/pages/HistoryPage.tsx] StorageHealth를 A의 getStorageHealth API로 연결해 TS2339 해소, npm run build 통과
- [상태: DONE] [담당: A] [파일: src/types/record.ts] v3.1 스키마 반영 완료 — B/C 사용 가능 (commit d1707bb)
- [상태: DONE] [담당: A] [파일: src/pages/ScanPage.tsx, src/lib/capture.ts, src/lib/storage.ts, src/lib/hash.ts, src/lib/time.ts, src/lib/sound.ts] FR-01~06 및 스캔 게임 피드백 구현 완료; npm test 5 files/9 tests, npm run build 통과

- Feature Freeze는 전체 작업 70% 시점(또는 1차 기능 구현 머지 직후) 오케스트레이터가 이 파일에 `## FEATURE FREEZE` 섹션을 추가하는 시점부터 발효.
- 크리티컬 빌드/크래시/데이터 유실 버그는 담당자 무관하게 D가 직접 수정하고 여기 기록.
- git push / main 병합 / 배포 금지. 로컬 커밋만.
