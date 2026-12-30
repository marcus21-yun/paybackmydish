#!/usr/bin/env node
/**
 * 공개 배포물에 내부 자료(/mentoring/) 평문이 남아 있지 않은지 검사한다.
 *  1) public/mentoring/index.html 은 "암호화 로그인 게이트"여야 한다 (본문·실명 없음).
 *  2) public/mentoring/encrypted.json 은 PBKDF2-HMAC-SHA256(>=210,000회) + AES-256-GCM 형식이어야 한다.
 *  3) public/ 아래 어떤 파일에도 실명·기관명 토큰(아래 base64 목록)이 없어야 한다. 저장소가 공개이므로 토큰 자체도 평문으로 적지 않는다.
 *  4) dist/ 가 있으면(빌드 후) dist/mentoring/ 과 dist/ 전체에 같은 조건을 적용한다.
 */
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIN_ITERATIONS = 210000;
// 실명·기관명 토큰(UTF-8 base64) — 공개 저장소에 평문으로 적지 않는다.
const FORBIDDEN_TOKENS_B64 = ['7Jyk7ZiE7ISx', '7J207J6l7ISx', '7ZW064OE7IS87YSw'];
const FORBIDDEN = new RegExp(FORBIDDEN_TOKENS_B64.map((t) => Buffer.from(t, 'base64').toString('utf8')).join('|'), 'g');
const SCAN_EXT = new Set(['.html', '.htm', '.js', '.mjs', '.json', '.txt', '.md', '.xml', '.webmanifest', '.css', '.svg']);
const MENTORING_FILES = ['encrypted.json', 'index.html'];

const problems = [];
const bad = (msg) => problems.push(msg);

async function walk(dir, out = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function checkGate(label, html) {
  const need = [
    ['robots noindex, nofollow', /<meta\s+name="robots"\s+content="noindex,\s*nofollow"\s*\/?>/i],
    ['비밀번호 입력칸', /type="password"/],
    ['Web Crypto(crypto.subtle)', /crypto\.subtle/],
    ['PBKDF2', /PBKDF2/],
    ['AES-GCM', /AES-GCM/],
    ['암호문 로드(./encrypted.json)', /\.\/encrypted\.json/],
  ];
  for (const [name, re] of need) {
    if (!re.test(html)) bad(`${label}: 게이트에 ${name} 항목이 없습니다.`);
  }
  const forbidden = [
    ['슬라이드 본문(class="slide")', /class="slide/],
    ['슬라이드 제목(data-title)', /data-title=/],
  ];
  for (const [name, re] of forbidden) {
    if (re.test(html)) bad(`${label}: 게이트에 평문 흔적(${name})이 남아 있습니다.`);
  }
  if (Buffer.byteLength(html, 'utf8') > 20000) bad(`${label}: 게이트 HTML이 비정상적으로 큽니다(${Buffer.byteLength(html, 'utf8')} bytes).`);
}

function checkPayload(label, raw) {
  let p;
  try {
    p = JSON.parse(raw);
  } catch {
    bad(`${label}: JSON이 아닙니다.`);
    return null;
  }
  if (p.v !== 1) bad(`${label}: v 값이 1이 아닙니다.`);
  if (p.kdf !== 'PBKDF2-HMAC-SHA256') bad(`${label}: kdf 가 PBKDF2-HMAC-SHA256 이 아닙니다.`);
  if (p.cipher !== 'AES-256-GCM') bad(`${label}: cipher 가 AES-256-GCM 이 아닙니다.`);
  if (!Number.isInteger(p.iterations) || p.iterations < MIN_ITERATIONS) bad(`${label}: iterations 가 ${MIN_ITERATIONS} 미만입니다.`);
  const byteLen = (s) => (typeof s === 'string' ? Buffer.from(s, 'base64').length : -1);
  if (byteLen(p.salt) !== 16) bad(`${label}: salt 가 16바이트가 아닙니다.`);
  if (byteLen(p.iv) !== 12) bad(`${label}: iv 가 12바이트가 아닙니다.`);
  if (typeof p.aad !== 'string' || !p.aad) bad(`${label}: aad 가 없습니다.`);
  const ctLen = byteLen(p.ciphertext);
  if (ctLen < 17) bad(`${label}: ciphertext 가 비어 있거나 너무 짧습니다.`);
  return { ...p, ctLen };
}

async function scanForbidden(dir, label) {
  const files = await walk(dir);
  for (const file of files) {
    if (!SCAN_EXT.has(path.extname(file).toLowerCase())) continue;
    const text = await readFile(file, 'utf8');
    const hits = [...new Set(text.match(FORBIDDEN) || [])];
    if (hits.length) bad(`${label}: ${path.relative(ROOT, file)} 에 금지 문자열(${hits.join(', ')})이 있습니다.`);
  }
  return files.length;
}

async function checkMentoringDir(dir, label) {
  let names;
  try {
    names = (await readdir(dir)).sort();
  } catch {
    bad(`${label}: 폴더가 없습니다.`);
    return null;
  }
  const extra = names.filter((n) => !MENTORING_FILES.includes(n));
  if (extra.length) bad(`${label}: 예상치 못한 파일이 있습니다: ${extra.join(', ')}`);
  for (const need of MENTORING_FILES) {
    if (!names.includes(need)) bad(`${label}: ${need} 가 없습니다.`);
    if (extra.length) break;
  }
  let info = null;
  if (names.includes('index.html')) checkGate(`${label}/index.html`, await readFile(path.join(dir, 'index.html'), 'utf8'));
  if (names.includes('encrypted.json')) info = checkPayload(`${label}/encrypted.json`, await readFile(path.join(dir, 'encrypted.json'), 'utf8'));
  return info;
}

const publicDir = path.join(ROOT, 'public');
const distDir = path.join(ROOT, 'dist');

const payloadInfo = await checkMentoringDir(path.join(publicDir, 'mentoring'), 'public/mentoring');
const publicCount = await scanForbidden(publicDir, 'public');

let distReport = '';
let distExists = false;
try {
  await readdir(distDir);
  distExists = true;
} catch {
  distExists = false;
}
if (distExists) {
  await checkMentoringDir(path.join(distDir, 'mentoring'), 'dist/mentoring');
  const distCount = await scanForbidden(distDir, 'dist');
  distReport = ` · dist ${distCount}개 파일 검사`;
}

if (problems.length) {
  console.error('✖ 멘토링 게이트 검증 실패:');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}

console.log(
  `✔ 멘토링 게이트 검증 통과 — public ${publicCount}개 파일에서 실명·기관명 0건${distReport}\n` +
    `  - 게이트 HTML: noindex,nofollow · 비밀번호 입력 · Web Crypto(PBKDF2+AES-GCM) · 평문 0건\n` +
    `  - encrypted.json: PBKDF2-HMAC-SHA256 ${payloadInfo.iterations.toLocaleString('en-US')}회 · AES-256-GCM · salt 16B · iv 12B · 암호문 ${payloadInfo.ctLen.toLocaleString('en-US')} bytes${distExists ? ' (dist 동일)' : ''}`,
);
