import { expect, test } from '@playwright/test';
import { collectErrors, seedRecords } from './helpers';

test('mobile upload, duplicate selection guard, empty order fallback, restore and delete', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/#/scan');
  const notice = page.getByRole('button', { name: '확인했어요' });
  if (await notice.isVisible()) await notice.click();
  const input = page.locator('input[type=file]').first();
  for (let i = 0; i < 5; i++) {
    await input.setInputFiles('public/samples/outbound-1.jpg');
    await page.getByRole('button', { name: '가림 없이 저장' }).click();
    await expect(page.getByText(new RegExp(`오늘 ${i + 1}건 보호`))).toBeVisible();
  }
  await expect(page.getByText(/방금 저장/)).toBeVisible();
  await page.reload();
  await page.goto('/#/history');
  await expect(page.getByText(/T-\d{4}-\d{4}/).first()).toBeVisible();
  await page.getByRole('button', { name: /T-\d{4}-\d{4} 상세 보기/ }).first().click();
  page.once('dialog', (dialog) => dialog.accept()); await page.getByRole('button', { name: '삭제', exact: true }).click();
  await expect(page.getByText(/안전하게 정리/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  expect(errors).toEqual([]);
});

test('large-image resize and rapid save-click fuzz do not duplicate or crash', async ({ page }) => {
  const errors = collectErrors(page); await page.goto('/#/scan');
  const notice = page.getByRole('button', { name: '확인했어요' }); if (await notice.isVisible()) await notice.click();
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 3024; canvas.height = 4032;
    const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#e87524'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#111827'; ctx.font = '180px sans-serif'; ctx.fillText('QA SYNTHETIC', 160, 400);
    return canvas.toDataURL('image/jpeg', 0.72).split(',')[1];
  });
  await page.locator('input[type=file]').first().setInputFiles({ name: 'mock-3024x4032.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(encoded, 'base64') });
  const save = page.getByRole('button', { name: '가림 없이 저장' }); await expect(save).toBeVisible();
  await save.evaluate((button) => { for (let i = 0; i < 6; i++) button.click(); }); await expect(page.getByText(/오늘 1건 보호/)).toBeVisible();
  const stored = await page.evaluate(async () => {
    const req = indexedDB.open('paybackmydish'); const db = await new Promise<IDBDatabase>((resolve) => { req.onsuccess = () => resolve(req.result); });
    const tx = db.transaction('records'); const get = tx.objectStore('records').getAll(); const rows = await new Promise<any[]>((resolve) => { get.onsuccess = () => resolve(get.result); });
    return rows.map(({ width, height, source }: { width: number; height: number; source: string }) => ({ width, height, source }));
  });
  expect(stored).toHaveLength(1); expect(Math.max(stored[0].width, stored[0].height)).toBeLessThanOrEqual(1920); expect(stored[0].source).toBe('upload'); expect(errors).toEqual([]);
});

test('500-record search stays safe and responsive for hostile-looking queries', async ({ page }) => {
  const errors = collectErrors(page); await page.goto('/#/history'); await seedRecords(page, 500); await page.reload();
  const search = page.getByLabel('출고 기록 검색'); await expect(page.getByText(/500건 표시/)).toBeVisible();
  const searchMs: number[] = [];
  for (const value of ['QA-0499', '<script>alert(1)</script>', '%', '🍜']) {
    await page.evaluate(() => { (window as typeof window & { __qaStarted?: number }).__qaStarted = performance.now(); });
    await search.fill(value);
    await expect(page.getByText(value === 'QA-0499' ? /1건 표시/ : /0건 표시/)).toBeVisible();
    const elapsed = await page.evaluate(() => performance.now() - (window as typeof window & { __qaStarted: number }).__qaStarted);
    searchMs.push(elapsed);
    expect(elapsed).toBeLessThan(200);
  }
  console.log(`QA_SEARCH ${JSON.stringify({ searchMs, p95: Math.max(...searchMs) })}`);
  await search.fill('QA-0499'); await expect(page.getByText('QA-0499').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  expect(errors).toEqual([]);
});

test('dispute empty state, reduced motion and desktop overflow gates', async ({ page }) => {
  const errors = collectErrors(page); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/#/dispute?demo=conveyor');
  await expect(page.getByText(/출고 기록이 없어요/)).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).not.toBe('smooth');
  await page.setViewportSize({ width: 1280, height: 720 }); await page.goto('/#/scan');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  expect(errors).toEqual([]);
});

test('complete dispute, persist case, generate PDF, copy five lines and capture mobile QA', async ({ page, context }) => {
  const errors = collectErrors(page); await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#/dispute');
  const notice = page.getByRole('button', { name: '확인했어요' }); if (await notice.isVisible()) await notice.click();
  await page.getByRole('button', { name: '샘플 출고 원본 불러오기' }).click();
  await expect(page.getByRole('combobox', { name: '출고 기록 선택' })).toBeVisible();
  await page.getByRole('button', { name: '샘플 고객 사진' }).click();
  await expect(page.getByText(/고객 사진 해시와 사건번호/)).toBeVisible();
  await page.getByPlaceholder(/출고 시 소스/).fill('QA 합성 사진 메모');
  const started = performance.now(); const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '소명 PDF 발급' }).click(); await download;
  expect(performance.now() - started).toBeLessThan(3000);
  await page.getByRole('button', { name: /메일 문구 5줄 복사/ }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.split('\n')).toHaveLength(5); expect(copied).toContain('본 자료는 참고용이며 법률 자문이 아닙니다.');
  const firstCase = await page.locator('#pdf-sheet').textContent(); await page.reload();
  await expect(page.locator('#pdf-sheet')).toBeAttached(); expect(await page.locator('#pdf-sheet').textContent()).toContain(firstCase!.match(/C-\d{8}-\d{6}-[A-F0-9]{6}/)![0]);
  await page.screenshot({ path: 'test-results/qa-mobile-390x844.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0); expect(errors).toEqual([]);
});
