import { readFile } from 'node:fs/promises';

const files = ['src/components/PdfSheet.tsx', 'src/lib/mailTemplate.ts', 'README.md'];
const dependencyText = { 'src/components/PdfSheet.tsx': await readFile('src/components/Disclaimer.tsx', 'utf8') };
const forbidden = /100%\s*(?:판별|조작)|무조건\s*환불|법적\s*효력\s*보장|사기\s*확정|콤보|CLEAR|방어력|레벨업/gi;
const disclaimer = '본 자료는 참고용이며 법률 자문이 아닙니다.';
let failed = false;
for (const file of files) {
  const text = await readFile(file, 'utf8');
  const hits = [...text.matchAll(forbidden)].map((m) => m[0]);
  if (hits.length) { console.error(`${file}: 금지 문구 ${hits.join(', ')}`); failed = true; }
  if (!(text + (dependencyText[file] ?? '')).includes(disclaimer)) { console.error(`${file}: 필수 면책 문구 누락`); failed = true; }
}
if (failed) process.exitCode = 1;
else console.log(`금지 문구 0건, 필수 면책 문구 확인 (${files.length}개 파일)`);
