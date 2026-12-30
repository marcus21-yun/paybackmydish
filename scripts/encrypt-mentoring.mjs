#!/usr/bin/env node
/**
 * 내부 자료(/mentoring/) 평문 HTML을 AES-256-GCM 암호문으로 바꿔 public/mentoring/encrypted.json 에 쓴다.
 *
 * 비밀번호는 오직 환경변수 MENTORING_ADMIN_PASSWORD 로만 받는다.
 *  - 기본값은 없다. 비밀번호를 코드·파일·로그·인자에 남기지 않는다.
 *  - 평문 원본은 저장소 밖 파일(--in) 또는 git 기록(--from-git)에서 읽고, 저장소 안에 평문을 쓰지 않는다.
 *
 * 사용:
 *   MENTORING_ADMIN_PASSWORD=... node scripts/encrypt-mentoring.mjs --in <평문.html>
 *   MENTORING_ADMIN_PASSWORD=... node scripts/encrypt-mentoring.mjs --from-git <rev>:<path>
 * 옵션:
 *   --out <path>       기본: public/mentoring/encrypted.json
 *   --iterations <n>   PBKDF2-HMAC-SHA256 반복 수, 기본 600000 (최소 210000)
 *   --verify           같은 비밀번호로 곧바로 복호화해 원문과 일치하는지 확인
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { webcrypto as crypto, createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AAD = 'paybackmydish-mentoring-v1';
const MIN_ITERATIONS = 210000;
const DEFAULT_ITERATIONS = 600000;
const DEFAULT_OUT = path.join(ROOT, 'public/mentoring/encrypted.json');

function fail(message) {
  console.error('✖ ' + message);
  process.exit(1);
}

function parseArgs(argv) {
  const opts = { in: null, fromGit: null, out: DEFAULT_OUT, iterations: DEFAULT_ITERATIONS, verify: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--in') opts.in = argv[++i];
    else if (a === '--from-git') opts.fromGit = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--iterations') opts.iterations = Number(argv[++i]);
    else if (a === '--verify') opts.verify = true;
    else fail(`알 수 없는 옵션: ${a}`);
  }
  if (!!opts.in === !!opts.fromGit) fail('평문 원본은 --in <파일> 또는 --from-git <rev>:<path> 중 하나로 지정하세요.');
  if (!Number.isInteger(opts.iterations) || opts.iterations < MIN_ITERATIONS) fail(`--iterations 는 ${MIN_ITERATIONS} 이상의 정수여야 합니다.`);
  return opts;
}

function b64(bytes) {
  return Buffer.from(bytes).toString('base64');
}

function fromB64(text) {
  return new Uint8Array(Buffer.from(text, 'base64'));
}

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  const password = process.env.MENTORING_ADMIN_PASSWORD || '';
  if (!password) fail('MENTORING_ADMIN_PASSWORD 환경변수가 필요합니다. 비밀번호는 인자·코드·파일에 적지 않습니다.');
  if ([...password].length < 8) fail('비밀번호는 8자 이상이어야 합니다.');

  let plaintext;
  let source;
  if (opts.in) {
    const inPath = path.resolve(opts.in);
    try {
      plaintext = await readFile(inPath, 'utf8');
    } catch (err) {
      fail(`평문 원본을 읽지 못했습니다: ${inPath} (${err.code || err.message})`);
    }
    source = inPath;
  } else {
    try {
      plaintext = execFileSync('git', ['show', opts.fromGit], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
    } catch {
      fail(`git 기록에서 평문 원본을 읽지 못했습니다: ${opts.fromGit}`);
    }
    source = `git:${opts.fromGit}`;
  }
  if (!plaintext || plaintext.length < 100) fail('평문 원본이 비어 있거나 너무 짧습니다.');

  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: opts.iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(AAD), tagLength: 128 },
    key,
    enc.encode(plaintext),
  );

  const payload = {
    v: 1,
    kdf: 'PBKDF2-HMAC-SHA256',
    cipher: 'AES-256-GCM',
    iterations: opts.iterations,
    salt: b64(salt),
    iv: b64(iv),
    aad: AAD,
    ciphertext: b64(new Uint8Array(cipherBuf)),
  };

  await mkdir(path.dirname(opts.out), { recursive: true });
  await writeFile(opts.out, JSON.stringify(payload, null, 2) + '\n', 'utf8');

  let verified = false;
  if (opts.verify) {
    // 같은 비밀번호로 새 키를 다시 유도해(파일에 쓴 값만 사용) 복호화하고 원문과 비교한다.
    const readBack = JSON.parse(await readFile(opts.out, 'utf8'));
    const base2 = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const key2 = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: fromB64(readBack.salt), iterations: readBack.iterations, hash: 'SHA-256' },
      base2,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const outBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(readBack.iv), additionalData: enc.encode(readBack.aad), tagLength: 128 },
      key2,
      fromB64(readBack.ciphertext),
    );
    const roundTrip = new TextDecoder('utf-8', { fatal: true }).decode(outBuf);
    if (roundTrip !== plaintext) fail('복호화 검증 실패: 원문과 일치하지 않습니다.');
    verified = true;
  }

  const outRel = path.relative(ROOT, opts.out) || opts.out;
  console.log('✔ 암호화 완료: ' + outRel);
  console.log(`  - 원본: ${source}`);
  console.log(`  - 평문 ${Buffer.byteLength(plaintext, 'utf8').toLocaleString('en-US')} bytes · sha256 ${sha256(plaintext)}`);
  console.log(`  - 암호문 ${payload.ciphertext.length.toLocaleString('en-US')} chars (base64) · PBKDF2-HMAC-SHA256 ${opts.iterations.toLocaleString('en-US')}회 · salt 16B · AES-256-GCM · iv 12B · tag 128bit`);
  if (verified) console.log('  - 즉시 복호화 검증: 통과');
}

main().catch((err) => fail(err && err.stack ? err.stack : String(err)));
