#!/usr/bin/env node
/**
 * /beta/ 정적 페이지 검증.
 * 사용: node scripts/verify-beta.mjs
 * 전제: dist/ 빌드 후 vite preview 또는 BASE_URL.
 */
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const ARTIFACT_DIR = process.env.BETA_ARTIFACT_DIR || '/opt/cursor/artifacts';
const LOCAL_SHOT_DIR = join(ROOT, 'test-results', 'beta');
const PORT = Number(process.env.BETA_PORT || 4178);
const BASE = `http://127.0.0.1:${PORT}`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
};

function startStaticServer() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', BASE);
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const file = normalize(join(DIST, rel));
      if (!file.startsWith(DIST)) {
        res.writeHead(403); res.end('forbidden'); return;
      }
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404); res.end('not found');
    }
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function isLocalUrl(url) {
  return url.startsWith(BASE) || url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('about:');
}

async function expectPrivacy(page, label, selector = '#step-2 .privacy') {
  const text = await page.locator(selector).innerText();
  if (!text.includes('고객 실명·주소·전화번호가 보이면 제출 전 가려 주세요.')) {
    throw new Error(`${label} 개인정보 주의 문구 누락`);
  }
}

function pdfPageCount(buffer) {
  const text = buffer.toString('latin1');
  return (text.match(/\/Type\s*\/Page(?!s)/g) || []).length;
}

async function overflow(page) {
  return page.evaluate(() => {
    const el = document.documentElement;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, innerWidth: window.innerWidth };
  });
}

async function runViewport(browser, viewport, label) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: viewport.width === 390 ? 2 : 1,
    isMobile: viewport.width === 390,
    hasTouch: viewport.width === 390,
    locale: 'ko-KR',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const external = [];
  const fetchXhr = [];
  const formSubmits = [];

  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('request', (req) => {
    const url = req.url();
    const type = req.resourceType();
    if (type === 'fetch' || type === 'xhr') fetchXhr.push({ type, url });
    if (!isLocalUrl(url)) external.push({ type, url });
  });
  page.on('requestfinished', (req) => {
    if (req.resourceType() === 'document' && req.method() === 'POST') formSubmits.push(req.url());
  });

  await page.goto(`${BASE}/beta/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '악성·허위 리뷰 게시중단 요청서 초안' }).waitFor();

  const storageBefore = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    idb: typeof indexedDB.databases === 'function' ? (await indexedDB.databases()).map((d) => d.name) : [],
  }));

  let box = await overflow(page);
  if (box.scrollWidth > box.clientWidth) {
    throw new Error(`${label} 첫 화면 가로 넘침 ${box.scrollWidth} > ${box.clientWidth}`);
  }

  await page.getByRole('button', { name: '예시 사건으로 10초 미리보기' }).click();
  await page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' }).waitFor();
  if (await page.locator('#btn-sample').isVisible()) {
    throw new Error(`${label} 예시 버튼이 3단계에서도 보임`);
  }
  await expectPrivacy(page, label, '#step-3 .privacy');
  await page.getByRole('button', { name: '이전' }).click();
  await page.getByRole('button', { name: '이전' }).click();
  await page.getByRole('heading', { name: '1단계 · 사건 정보 30초 입력' }).waitFor();
  const filledReview = await page.locator('#review').inputValue();
  if (!filledReview.includes('떡볶이')) throw new Error(`${label} 예시 원문이 1단계에 채워지지 않음`);
  box = await overflow(page);
  if (box.scrollWidth > box.clientWidth) {
    throw new Error(`${label} 1단계 예시 채움 가로 넘침 ${box.scrollWidth} > ${box.clientWidth}`);
  }
  if (label === 'mobile') {
    await page.screenshot({ path: join(LOCAL_SHOT_DIR, '01-mobile-step1-sample.png'), fullPage: true });
    await page.screenshot({ path: join(ARTIFACT_DIR, 'beta-01-mobile-step1-sample.png'), fullPage: true });
  }
  await page.getByRole('button', { name: '다음 · 증빙 붙이기' }).click();
  await page.getByRole('heading', { name: '2단계 · 증빙 사진·메모 타임라인' }).waitFor();
  await expectPrivacy(page, label);
  await page.getByRole('button', { name: '다음 · 요청서 만들기' }).click();
  await page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' }).waitFor();
  const letter = await page.locator('#letter').innerText();
  if (!letter.includes('게시중단')) throw new Error(`${label} 요청서에 게시중단 문구 없음`);
  if (!letter.includes('본 문서는 사장님 제출용 정리 초안이며, 법률 판단 및 최종 제출 책임은 작성자 본인에게 있습니다.')) {
    throw new Error(`${label} 요청서 고지문 누락`);
  }
  if (!letter.includes('배달의민족')) throw new Error(`${label} 플랫폼 말투 누락`);

  box = await overflow(page);
  if (box.scrollWidth > box.clientWidth) {
    throw new Error(`${label} 3단계 가로 넘침 ${box.scrollWidth} > ${box.clientWidth}`);
  }

  await page.getByRole('button', { name: '요청서 1탭 복사' }).click();
  await page.getByText('요청서를 복사했습니다').waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  if (!copied.includes('요청 취지') || !copied.includes('요청 사항')) {
    throw new Error(`${label} 복사된 요청서 구성 부족`);
  }

  if (label === 'desktop' || label === 'mobile') {
    const shotName = label === 'mobile' ? '02-mobile-step3-result.png' : '02-desktop-step3-result.png';
    await page.screenshot({ path: join(LOCAL_SHOT_DIR, shotName), fullPage: true });
    if (label === 'desktop') {
      await page.screenshot({ path: join(ARTIFACT_DIR, 'beta-02-desktop-step3-result.png'), fullPage: true });
    }
  }

  await page.emulateMedia({ media: 'print' });
  const printVisible = await page.evaluate(() => {
    const sheet = document.getElementById('print-sheet');
    const header = document.querySelector('header.app');
    const thumbs = document.querySelectorAll('#p-thumbs img').length;
    return {
      sheetDisplay: getComputedStyle(sheet).display,
      headerDisplay: getComputedStyle(header).display,
      thumbs,
      disclaimer: sheet.innerText.includes('본 문서는 사장님 제출용 정리 초안이며, 법률 판단 및 최종 제출 책임은 작성자 본인에게 있습니다.'),
    };
  });
  if (printVisible.sheetDisplay === 'none') throw new Error(`${label} 인쇄 시 요약본이 숨겨짐`);
  if (printVisible.headerDisplay !== 'none') throw new Error(`${label} 인쇄 시 입력 UI가 남음`);
  if (printVisible.thumbs < 1) throw new Error(`${label} 인쇄 썸네일 없음`);
  if (!printVisible.disclaimer) throw new Error(`${label} 인쇄 고지문 누락`);

  const pdfPath = join(LOCAL_SHOT_DIR, `${label}-a4.pdf`);
  await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });
  const pdfStat = await stat(pdfPath);
  if (pdfStat.size < 1000) throw new Error(`${label} PDF가 너무 작음`);

  if (label === 'desktop') {
    await page.screenshot({ path: join(LOCAL_SHOT_DIR, '03-print-preview.png'), fullPage: true });
    await page.screenshot({ path: join(ARTIFACT_DIR, 'beta-03-print-preview.png'), fullPage: true });
  }

  await page.emulateMedia({ media: 'screen' });

  const storageAfter = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    idb: typeof indexedDB.databases === 'function' ? (await indexedDB.databases()).map((d) => d.name) : [],
  }));

  await page.getByRole('button', { name: '처음부터 다시 작성' }).click();
  await page.getByRole('heading', { name: '1단계 · 사건 정보 30초 입력' }).waitFor();
  const afterReset = await page.evaluate(() => ({
    review: document.getElementById('review').value,
    photos: document.getElementById('photo-count').textContent,
    sampleOn: document.getElementById('sample-flag').classList.contains('on'),
    sampleVisible: !document.getElementById('btn-sample').hidden,
  }));
  if (afterReset.review || afterReset.photos !== '첨부 0 / 5장' || afterReset.sampleOn || !afterReset.sampleVisible) {
    throw new Error(`${label} 예시 후 초기화가 끝나지 않음: ${JSON.stringify(afterReset)}`);
  }

  await page.reload({ waitUntil: 'networkidle' });
  const reviewAfterReload = await page.locator('#review').inputValue();
  if (reviewAfterReload) throw new Error(`${label} 새로고침 후 원문이 남아 있음`);

  const orderKept = await checkOrderNumberKept(page, label);
  await page.getByRole('button', { name: '처음부터 다시 작성' }).click();
  const fifthPhoto = await checkFifthPhotoNoError(page, label);
  await page.getByRole('button', { name: '처음부터 다시 작성' }).click();

  const manualPhoto = await checkManualPhotoTime(page, label);
  box = await overflow(page);
  if (box.scrollWidth > box.clientWidth) {
    throw new Error(`${label} 직접 첨부 후 가로 넘침 ${box.scrollWidth} > ${box.clientWidth}`);
  }

  const result = {
    label,
    viewport,
    consoleErrors,
    pageErrors,
    external,
    fetchXhr,
    formSubmits,
    storageBefore,
    storageAfter,
    overflow: box,
    pdfBytes: pdfStat.size,
    printVisible,
    manualPhoto,
    orderKept,
    fifthPhoto,
    resetAfterSample: afterReset,
  };

  await context.close();
  return result;
}

async function fillRequiredStep1(page) {
  await page.locator('label', { has: page.locator('input[name="platform"][value="배달의민족"]') }).click();
  await page.locator('label', { has: page.locator('input[name="kind"][value="허위·사실무근"]') }).click();
  await page.locator('#occurred').fill('2026-12-29T19:12');
  await page.locator('#review').fill('직접 첨부 검증용 가상 리뷰 원문입니다.');
}

async function checkManualPhotoTime(page, label) {
  await fillRequiredStep1(page);
  await page.getByRole('button', { name: '다음 · 증빙 붙이기' }).click();
  await page.getByRole('heading', { name: '2단계 · 증빙 사진·메모 타임라인' }).waitFor();

  const sample = join(ROOT, 'public', 'samples', 'outbound-1.jpg');
  await page.locator('#photos').setInputFiles(sample);
  await page.locator('#timeline input[type="datetime-local"]').waitFor();
  const timeValue = await page.locator('#timeline input[type="datetime-local"]').inputValue();
  if (timeValue) throw new Error(`${label} 직접 첨부 사진의 촬영 시각이 자동으로 채워짐: ${timeValue}`);
  const hint = await page.locator('.photo-time-hint').innerText();
  if (!hint.includes('실제 촬영 시각을 직접 입력해 주세요')) {
    throw new Error(`${label} 촬영 시각 입력 안내 누락`);
  }

  await page.locator('#photos').setInputFiles(sample);
  const timeInputs = page.locator('#timeline input[type="datetime-local"]');
  if (await timeInputs.count() !== 2) throw new Error(`${label} 직접 첨부 사진 2장이 아님`);
  if (await timeInputs.nth(0).inputValue() || await timeInputs.nth(1).inputValue()) {
    throw new Error(`${label} 두 번째 직접 첨부 사진에도 촬영 시각이 채워짐`);
  }
  await timeInputs.nth(1).fill('2026-12-28T18:30');
  await timeInputs.nth(1).dispatchEvent('change');
  const captions = await page.locator('#timeline li').evaluateAll((items) => items.map((li) => {
    const input = li.querySelector('input[type="datetime-local"]');
    return input ? input.value : '';
  }));
  if (captions[0] !== '2026-12-28T18:30' || captions[1] !== '') {
    throw new Error(`${label} 시각 없는 사진이 시각 있는 사진 뒤로 정렬되지 않음: ${JSON.stringify(captions)}`);
  }

  await page.getByRole('button', { name: '다음 · 요청서 만들기' }).click();
  await page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' }).waitFor();
  const letter = await page.locator('#letter').innerText();
  const preview = await page.locator('#timeline-preview').innerText();
  if (!letter.includes('촬영 시각 미기재')) throw new Error(`${label} 요청서에 촬영 시각 미기재 없음`);
  if (!preview.includes('촬영 시각 미기재')) throw new Error(`${label} 타임라인 미리보기에 촬영 시각 미기재 없음`);
  if (letter.includes('Invalid Date') || preview.includes('Invalid Date') || letter.includes('[]') || preview.includes('[]')) {
    throw new Error(`${label} 빈 촬영 시각이 Invalid Date 또는 빈 대괄호로 표시됨`);
  }

  await page.emulateMedia({ media: 'print' });
  const printText = await page.locator('#print-sheet').innerText();
  await page.emulateMedia({ media: 'screen' });
  if (!printText.includes('촬영 시각 미기재')) throw new Error(`${label} 인쇄 PDF에 촬영 시각 미기재 없음`);
  if (printText.includes('Invalid Date') || printText.includes('[]')) {
    throw new Error(`${label} 인쇄물에 빈 촬영 시각 표시 오류`);
  }

  return { timeValue, hint, letterHasMissingTime: true, printHasMissingTime: true, sort: captions };
}

async function checkOrderNumberKept(page, label) {
  await fillRequiredStep1(page);
  await page.locator('#order-no').fill('4821');
  await page.getByRole('button', { name: '다음 · 증빙 붙이기' }).click();
  await page.getByRole('button', { name: '다음 · 요청서 만들기' }).click();
  await page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' }).waitFor();
  const letter = await page.locator('#letter').innerText();
  if (!letter.includes('주문번호: 4821')) throw new Error(`${label} 주문번호 4821이 요청서에 그대로 없음`);
  if (letter.includes('4***') || letter.includes('일부 가림 표기')) {
    throw new Error(`${label} 주문번호가 다시 가려짐: ${letter.match(/주문번호:.*/)?.[0]}`);
  }
  return { order: '4821', kept: true };
}

async function checkFifthPhotoNoError(page, label) {
  await fillRequiredStep1(page);
  await page.getByRole('button', { name: '다음 · 증빙 붙이기' }).click();
  await page.getByRole('heading', { name: '2단계 · 증빙 사진·메모 타임라인' }).waitFor();
  const sample = join(ROOT, 'public', 'samples', 'outbound-1.jpg');
  await page.locator('#photos').setInputFiles([sample, sample, sample, sample]);
  await page.locator('#timeline input[type="datetime-local"]').nth(3).waitFor();
  await page.locator('#photos').setInputFiles(sample);
  await page.locator('#timeline input[type="datetime-local"]').nth(4).waitFor();
  const err = (await page.locator('#err-2').innerText()).trim();
  const count = await page.locator('#timeline input[type="datetime-local"]').count();
  if (count !== 5) throw new Error(`${label} 5장째 사진이 붙지 않음: ${count}`);
  if (err) throw new Error(`${label} 5장째 추가인데 오류 문구가 있음: ${err}`);
  return { count, err };
}

async function checkMaxPrintPdf(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR' });
  const page = await context.newPage();
  await page.goto(`${BASE}/beta/`, { waitUntil: 'networkidle' });
  await fillRequiredStep1(page);
  await page.locator('#review').fill('가'.repeat(1000));
  await page.locator('#rebuttal').fill('확인한 사실을 한 줄로 적은 최대 길이 검증용 문장입니다.');
  await page.getByRole('button', { name: '다음 · 증빙 붙이기' }).click();
  const sample = join(ROOT, 'public', 'samples', 'outbound-1.jpg');
  await page.locator('#photos').setInputFiles([sample, sample, sample, sample, sample]);
  const captions = page.locator('#timeline input[type="text"]');
  await captions.nth(4).waitFor();
  for (let i = 0; i < 5; i++) {
    await captions.nth(i).fill(`긴 설명 ${i + 1} ` + '나'.repeat(60));
  }
  await page.getByRole('button', { name: '다음 · 요청서 만들기' }).click();
  await page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' }).waitFor();
  const printReview = await page.locator('#p-review').innerText();
  if (!printReview.includes('전문은 요청서 참조')) throw new Error('최대 원문 인쇄 요약이 잘리지 않음');
  await page.emulateMedia({ media: 'print' });
  const pdfPath = join(LOCAL_SHOT_DIR, 'max-input-a4.pdf');
  await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });
  const pages = pdfPageCount(await readFile(pdfPath));
  await context.close();
  if (pages !== 1) throw new Error(`최대 입력 PDF가 1페이지가 아님: ${pages}`);
  return { pages, pdfPath };
}

async function checkSpaThenBeta(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.goto(`${BASE}/beta/`, { waitUntil: 'networkidle' });
  const title = await page.title();
  await context.close();
  if (!title.includes('게시중단 요청서')) {
    throw new Error(`SPA 방문 후 /beta/ 가 앱 셸로 바뀜: ${title}`);
  }
  return title;
}

const report = { ok: false, results: [], spaThenBeta: null, errors: [] };

await mkdir(LOCAL_SHOT_DIR, { recursive: true });
await mkdir(ARTIFACT_DIR, { recursive: true });

try {
  await stat(join(DIST, 'beta', 'index.html'));
} catch {
  console.error('dist/beta/index.html 이 없습니다. 먼저 npm run build 를 실행하세요.');
  process.exit(1);
}

const server = await startStaticServer();
const browser = await chromium.launch({ headless: true });

try {
  report.results.push(await runViewport(browser, { width: 390, height: 844 }, 'mobile'));
  report.results.push(await runViewport(browser, { width: 1280, height: 800 }, 'desktop'));
  report.spaThenBeta = await checkSpaThenBeta(browser);
  report.maxPrint = await checkMaxPrintPdf(browser);

  for (const r of report.results) {
    if (r.consoleErrors.length || r.pageErrors.length) {
      report.errors.push(`${r.label} 콘솔/페이지 오류: ${JSON.stringify({ consoleErrors: r.consoleErrors, pageErrors: r.pageErrors })}`);
    }
    if (r.external.length) report.errors.push(`${r.label} 외부 요청: ${JSON.stringify(r.external)}`);
    if (r.fetchXhr.length) report.errors.push(`${r.label} fetch/XHR: ${JSON.stringify(r.fetchXhr)}`);
    if (r.formSubmits.length) report.errors.push(`${r.label} form submit: ${JSON.stringify(r.formSubmits)}`);
    if (r.storageAfter.local || r.storageAfter.session || (r.storageAfter.idb && r.storageAfter.idb.length)) {
      report.errors.push(`${r.label} 브라우저 저장소 사용: ${JSON.stringify(r.storageAfter)}`);
    }
  }
  report.ok = report.errors.length === 0;
} catch (err) {
  report.errors.push(String(err && err.stack ? err.stack : err));
  report.ok = false;
} finally {
  await browser.close();
  server.close();
}

const reportPath = join(LOCAL_SHOT_DIR, 'verify-report.json');
await writeFile(reportPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
