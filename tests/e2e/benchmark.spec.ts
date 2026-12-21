import { expect, test } from '@playwright/test';

const p95 = (values: number[]) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];

test('production upload-save and PDF benchmark', async ({ page }, testInfo) => {
  await page.goto('/#/scan'); const notice = page.getByRole('button', { name: '확인했어요' }); if (await notice.isVisible()) await notice.click();
  const input = page.locator('input[type=file]').first(); const uploadMs: number[] = [];
  for (let i = 0; i < 5; i++) {
    const started = performance.now(); await input.setInputFiles('public/samples/outbound-1.jpg');
    await page.getByRole('button', { name: '가림 없이 저장' }).click(); await expect(page.getByText(new RegExp(`오늘 ${i + 1}건 보호`))).toBeVisible();
    uploadMs.push(performance.now() - started);
  }
  await page.goto('/#/dispute'); await expect(page.getByRole('combobox', { name: '출고 기록 선택' })).toBeVisible();
  await page.getByRole('button', { name: '샘플 고객 사진' }).click(); await expect(page.getByText(/고객 사진 해시와 사건번호/)).toBeVisible();
  const pdfMs: number[] = [];
  for (let i = 0; i < 5; i++) {
    const started = performance.now(); const download = page.waitForEvent('download'); await page.getByRole('button', { name: '소명 PDF 발급' }).click(); await download;
    pdfMs.push(performance.now() - started);
  }
  const metrics = { uploadMs, uploadP95: p95(uploadMs), pdfMs, pdfP95: p95(pdfMs) };
  await testInfo.attach('benchmark.json', { body: JSON.stringify(metrics, null, 2), contentType: 'application/json' });
  console.log(`QA_BENCHMARK ${JSON.stringify(metrics)}`);
  expect(metrics.uploadP95).toBeLessThanOrEqual(800); expect(metrics.pdfP95).toBeLessThanOrEqual(3000);
});
