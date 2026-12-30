import { expect, test } from '@playwright/test';
import { collectErrors } from './helpers';

test('P2: 베타 초기화는 인쇄 요약까지 비우고, 예시 사진은 필드 수정 시 자동 제거된다', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/beta/');
  await expect(page.getByRole('heading', { name: '악성·허위 리뷰 게시중단 요청서 초안' })).toBeVisible();

  // 주문번호 placeholder는 짧게 한 번만 (hint 문장과 중복 없음)
  const placeholder = await page.locator('#order-no').getAttribute('placeholder');
  expect(placeholder).toBe('예: BG-****-4821');
  await expect(page.locator('#order-no + .hint')).toContainText('요청서에 그대로 들어갑니다');

  // 예시 → 3단계: 인쇄 요약이 채워진다
  await page.getByRole('button', { name: '예시 사건으로 10초 미리보기' }).click();
  await expect(page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' })).toBeVisible();
  await expect(page.locator('#print-sheet')).not.toHaveAttribute('data-empty', 'true');
  await expect(page.locator('#p-order')).toHaveText('BG-****-4821');
  await expect(page.locator('#p-thumbs img')).toHaveCount(2);

  // 초기화 → 인쇄 요약·썸네일·타임라인 미리보기까지 전부 비워지고 인쇄 매체에서도 숨겨진다
  await page.getByRole('button', { name: '처음부터 다시 작성' }).click();
  await expect(page.getByRole('heading', { name: '1단계 · 사건 정보 30초 입력' })).toBeVisible();
  await expect(page.locator('#print-sheet')).toHaveAttribute('data-empty', 'true');
  for (const id of ['p-platform', 'p-kind', 'p-when', 'p-order', 'p-store', 'p-purpose', 'p-review', 'p-facts', 'p-evidence', 'p-ask']) {
    await expect(page.locator(`#${id}`)).toHaveText('');
  }
  await expect(page.locator('#p-thumbs')).toBeEmpty();
  await expect(page.locator('#timeline-preview')).toBeEmpty();
  await page.emulateMedia({ media: 'print' });
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('print-sheet')!).display)).toBe('none');
  await page.emulateMedia({ media: 'screen' });

  // 예시 → 1단계로 돌아가 실제 필드를 수정하면 샘플 사진 2장이 자동으로 빠지고 안내가 뜬다
  await page.getByRole('button', { name: '예시 사건으로 10초 미리보기' }).click();
  await expect(page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' })).toBeVisible();
  await page.getByRole('button', { name: '이전' }).click();
  await page.getByRole('button', { name: '이전' }).click();
  await expect(page.getByRole('heading', { name: '1단계 · 사건 정보 30초 입력' })).toBeVisible();
  await page.locator('#store').fill('우리 실제 가게');
  await expect(page.locator('#sample-notice')).toBeVisible();
  await expect(page.locator('#sample-notice')).toContainText('예시 사진 2장을 자동으로 뺐습니다');
  await expect(page.locator('#photo-count')).toHaveText('첨부 0 / 5장');
  await expect(page.locator('#timeline img')).toHaveCount(0);
  await page.getByRole('button', { name: '다음 · 증빙 붙이기' }).click();
  await page.getByRole('button', { name: '다음 · 요청서 만들기' }).click();
  await expect(page.getByRole('heading', { name: '3단계 · 요청서와 A4 요약' })).toBeVisible();
  await expect(page.locator('#letter')).toContainText('우리 실제 가게');
  await expect(page.locator('#letter')).toContainText('첨부 사진 없음');
  await expect(page.locator('#p-thumbs img')).toHaveCount(0);
  await expect(page.locator('#p-evidence')).toHaveText('첨부 사진 없음');
  expect(errors).toEqual([]);
});

test('P2: 홈 설정 모달 닫기 수단, 촬영·기록 상시 고지, 모바일 44px 터치 타깃', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  const ack = page.getByRole('button', { name: '확인했어요' });
  await expect(page.getByRole('button', { name: '설정' })).toBeVisible();
  await page.waitForTimeout(500);
  if (await ack.count()) await ack.click();
  await expect(ack).toHaveCount(0);
  await expect(page.getByText('점주 참고용 초안')).toBeVisible();

  const smallTargets = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('button,a,input:not([type=hidden]),select,textarea,summary,label.drop,.chips span')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (r.width <= 0 || r.height <= 0 || cs.visibility === 'hidden' || cs.pointerEvents === 'none') return false;
          if ((el as HTMLInputElement).type === 'radio' || (el as HTMLInputElement).type === 'checkbox') return false;
          return r.height < 44 || r.width < 44;
        })
        .map((el) => `${el.tagName}:${(el as HTMLElement).innerText.trim().slice(0, 20)}:${Math.round(el.getBoundingClientRect().height)}`),
    );
  expect(await smallTargets()).toEqual([]);

  // 설정 모달: 닫기 버튼 + Esc + 배경 클릭
  const dialog = page.locator('[role=dialog]');
  await page.getByRole('button', { name: '설정' }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: '닫기' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: '설정' }).click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(390 - 5, 5);
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: '설정' }).click();
  await page.locator('#store').fill('저장 안 함');
  await dialog.getByRole('button', { name: '닫기' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: '설정' }).click();
  await expect(page.locator('#store')).not.toHaveValue('저장 안 함');
  await page.keyboard.press('Escape');

  // 기록 화면에서도 상시 고지 + 터치 타깃 44px
  await page.locator('a', { hasText: '출고 기록' }).last().click();
  await expect(page.getByText('점주 참고용 초안')).toBeVisible();
  expect(await smallTargets()).toEqual([]);
  expect(errors).toEqual([]);
});
