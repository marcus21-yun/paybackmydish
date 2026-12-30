import { expect, test } from '@playwright/test';
import { collectErrors } from './helpers';

test('베타 요청서 페이지가 SPA 이후에도 열리고 예시 흐름이 동작한다', async ({ page, context }) => {
  const errors = collectErrors(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker?.ready.then(() => true));
  await page.goto('/beta/');
  await expect(page.getByRole('heading', { name: '악성·허위 리뷰 게시중단 요청서 초안' })).toBeVisible();
  await expect(page.getByText('새로고침하거나 탭을 닫으면 내용이 사라집니다.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: '예시 사건으로 10초 미리보기' }).click();
  await expect(page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' })).toBeVisible();
  await expect(page.locator('#letter')).toContainText('게시중단');
  await expect(page.locator('#letter')).toContainText('본 문서는 사장님 제출용 정리 초안이며, 법률 판단 및 최종 제출 책임은 작성자 본인에게 있습니다.');
  await page.getByRole('button', { name: '요청서 1탭 복사' }).click();
  await expect(page.getByText('요청서를 복사했습니다')).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(errors).toEqual([]);
});
