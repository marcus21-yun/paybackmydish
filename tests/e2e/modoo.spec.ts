import { expect, test } from '@playwright/test';
import { collectErrors } from './helpers';

for (const width of [390, 1440]) {
  test.describe(`심사 자료 ${width}px`, () => {
    test.use({ viewport: { width, height: 844 }, isMobile: width === 390, hasTouch: width === 390 });

    test('데모 방문 후에도 심사 자료와 각 질문, 표가 정상 표시된다', async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto('/');
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await page.goto('/modoo/');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      const checkWidth = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      };
      await checkWidth();
      const questions = page.locator('summary');
      await expect(questions).toHaveCount(11);
      for (let index = 0; index < 11; index++) {
        const question = questions.nth(index);
        await expect(question.locator('b')).toHaveText(`Q${index + 1}`);
        if (index) await question.click();
        await expect(page.locator('details[open] p')).toBeVisible();
        await checkWidth();
      }
      for (const id of ['market', 'pilot', 'qa']) {
        const button = page.locator(`button[aria-controls="${id}"]`);
        if (width === 390) await button.tap();
        else await button.press('Enter');
        await expect(page.locator(`#${id}`)).toBeVisible();
        await expect(page.locator('main section:visible')).toHaveCount(1);
        await checkWidth();
      }
      expect(errors).toEqual([]);
    });
  });
}
