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

async function expectPrivacy(page, label) {
  const text = await page.locator('.privacy').innerText();
  if (!text.includes('고객 실명·주소·전화번호가 보이면 제출 전 가려 주세요.')) {
    throw new Error(`${label} 개인정보 주의 문구 누락`);
  }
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

  await page.reload({ waitUntil: 'networkidle' });
  const reviewAfterReload = await page.locator('#review').inputValue();
  if (reviewAfterReload) throw new Error(`${label} 새로고침 후 원문이 남아 있음`);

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
  };

  await context.close();
  return result;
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
