# 내음식값줘 · PayBackMyDish

배달 식당이 포장을 닫기 직전 **출고 원본 사진**을 남기고, 고객 컴플레인이 들어오면 **출고 원본 vs 고객 사진을 나란히 대조**해 **A4 1장 한글 소명 PDF**와 **이의제기 메일 5줄**을 만들어 주는 안드로이드 크롬용 PWA (Phase 1 MVP).

- 기획·요구사항: [`PRD.md`](./PRD.md) (v3.0)
- 저장소·패키지명: `paybackmydish` · 공식 국문명 내음식값줘

## 화면 3개
| 경로 | 기능 |
| --- | --- |
| `/scan` | 후면 카메라 원탭(또는 자동) 촬영 → 주문번호·촬영시각(KST)·SHA-256·만료일(+7일) 저장 |
| `/history` | 주문번호·날짜 검색(200ms debounce), 썸네일·해시 앞 8자리·D-day, 상세/삭제, [소명 PDF 만들기] |
| `/dispute` | 출고 원본 선택 + 고객 사진 업로드 → 나란히 비교 → 사유·메모 → PDF 다운로드 / 메일 문구 복사 |

(HashRouter를 쓰므로 실제 주소는 `…/#/scan` 형태입니다.)

## 실행 방법
```bash
npm i
npm run dev      # 개발 서버 (카메라는 localhost 또는 HTTPS에서만 동작)
npm run build    # 타입체크 + 정적 빌드 → dist/
npm run preview  # 빌드 결과 확인
```

### 배포 (GitHub Pages)
1. 저장소 Settings → Pages → Source 를 **GitHub Actions** 로 설정
2. `main` 브랜치에 push 하면 `.github/workflows/deploy.yml` 이 빌드·배포
3. `vite.config.ts` 의 `base: './'` 와 HashRouter 덕분에 `https://<계정>.github.io/paybackmydish/` 하위 경로에서도 그대로 동작

## 제약 (Phase 1)
- **로컬 전용**: 사진·기록은 기기 IndexedDB에만 저장. 서버·로그인·클라우드 동기화 없음
- **7일 자동 만료**: 앱 시작·기록 화면 진입 시 만료 기록(사진 Blob·썸네일·연결된 소명 초안 포함) 삭제
- **외부 포렌식(TruthScan)은 Mock**: 가짜 점수를 만들지 않으며 PDF에도 "미연결(Mock)"으로 표기
- 영수증 OCR·Gmail 연동·결제·pHash DB 없음
- **카메라 권한과 HTTPS 필요** (localhost 예외). 권한 거부 시 사진 올리기/샘플 사진으로 대체 가능
- 고객 사진 EXIF가 없거나 스크린샷이면 "확인 불가"로 표기
- 본 자료는 참고용이며 법률 자문이 아닙니다. AI 판별은 참고 지표이며 최종 판단·제출은 점주가 합니다. 플랫폼 자동 제출·자동 발송 없음

## 개인정보 운영 안내
- 고객·직원 얼굴이 프레임에 나오지 않게 거치대 각도를 고정하세요 (앱은 얼굴 인식·분석을 하지 않습니다)
- 영수증의 이름·연락처·주소는 가린 채 촬영하세요 (마스킹 도구는 로드맵)
- **매장 운영자는 직원에게 촬영 사실을 미리 고지**해 주세요 (첫 실행 안내에도 표시됩니다)

## 샘플 데이터
`public/samples/` 의 출고 원본 2장·고객 사진 2장은 **실제 음식 사진이 아닌 일러스트**입니다. 카메라 없이도 `/history`·`/dispute` 의 "샘플" 버튼으로 전 동선을 체험할 수 있습니다.

## 폴더 구조
```
src/pages        ScanPage · HistoryPage · DisputePage
src/components   CameraFrame · StatusBadges · RecordCard · ComparisonView · PdfSheet · Disclaimer · Layout · Toast
src/lib          storage(IndexedDB·만료) · hash(SHA-256) · time(KST·D-day) · pdf · mailTemplate · forensicsAdapter(Mock) · exif · capture
```
PDF는 `PdfSheet`(A4 794×1123px, 인라인 hex 스타일 — html2canvas가 oklch 색을 읽지 못하기 때문)를 배율 2로 캡처해 jsPDF 1장에 넣습니다. 폰트는 Pretendard 서브셋을 로컬 번들합니다.

## 다음 단계 (Phase 2)
1. Gemini Vision 영수증 OCR로 주문번호 자동 인식 (`/scan`의 입력 자리 확보됨)
2. Gmail 연동: 컴플레인 메일 → 출고 원본 매칭 → 소명 PDF 첨부 **답장 초안**만 생성 (자동 발송 금지, 읽기+초안 최소 권한)
3. TruthScan API 실연결: `src/lib/forensicsAdapter.ts` 를 서버리스 프록시 경유로 교체 (API 키를 클라이언트에 넣지 말 것). 뚜껑 아래·속살·이물 의심 건에만 호출

## 서비스명 식별자 (이름 변경 시 치환 목록)
- `package.json` → `name: paybackmydish`
- `vite.config.ts` → manifest `name: 내음식값줘 · PayBackMyDish`, `short_name: 내음식값줘`
- `index.html` → `<title>`
- IndexedDB 이름 `paybackmydish` (`src/lib/storage.ts`)
- `src/components/Layout.tsx` 헤더 문구, 이 README
