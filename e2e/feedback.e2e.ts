import { expect, test } from '@playwright/test';

test('dragging feedback moves the button without opening it, including on touchscreens', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Accept all', exact: true }).click();
  const button = page.getByRole('button', { name: 'Feedback', exact: true });
  const start = (await button.boundingBox())!;
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  if (isMobile) {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 32, y: 200 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(32, 200, { steps: 5 });
    await page.mouse.up();
  }
  await expect.poll(async () => (await button.boundingBox())!.x).toBeLessThan(30);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.locator('[data-navigation-tab="recommended"]').click();
  await expect(page).toHaveURL(/\/guides$/);
  expect((await button.boundingBox())!.x).toBeLessThan(30);
  await page.reload();
  await expect(button).toBeInViewport({ ratio: 1 });
  expect((await button.boundingBox())!.x).toBeLessThan(30);
  await button.press('ArrowRight');
  expect((await button.boundingBox())!.x).toBeGreaterThan(25);
  await button.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Feedback' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  await page.setViewportSize({ width: 320, height: 480 });
  await expect(button).toBeInViewport({ ratio: 1 });
});

test('guests can report a bug and suggest an idea without attaching URL secrets', async ({ page, isMobile }) => {
  const submissions: unknown[] = [];
  await page.route('**/api/feedback', async route => {
    const request = route.request();
    expect(request.method()).toBe('POST');
    expect(request.headers().referer).toBeUndefined();
    expect(request.headers().authorization).toBeUndefined();
    submissions.push(request.postDataJSON());
    await route.fulfill(submissions.length === 1
      ? { status: 429, json: { code: 'RATE_LIMITED' } }
      : { status: 201, json: { ok: true } });
  });
  await page.goto('/guides/first-30-days-in-california?lang=zh-CN&secret=test#private');
  await page.getByRole('button', { name: '拒绝非必要项' }).click();
  const button = page.getByRole('button', { name: '建议箱' });
  if (isMobile) await button.tap();
  else await button.click();
  const dialog = page.getByRole('dialog', { name: '建议箱' });
  await dialog.getByText('报告错误').click();
  const message = dialog.getByRole('textbox');
  const submit = dialog.getByRole('button', { name: '提交反馈' });
  await message.fill('   ');
  await expect(submit).toBeDisabled();
  await message.fill('  链接失效  ');
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('请求过多');
  await expect(message).toHaveValue('  链接失效  ');
  await submit.click();
  await expect(dialog.getByRole('status')).toContainText('已收到');
  await dialog.getByRole('button', { name: '关闭' }).click();
  await button.click();
  await expect(message).toHaveValue('');
  await message.fill('增加地图');
  await submit.click();
  await expect(dialog.getByRole('status')).toContainText('已收到');
  const bug = { kind: 'bug', language: 'zh-CN', page: '/guides/first-30-days-in-california', message: '链接失效' };
  expect(submissions).toEqual([bug, bug, { ...bug, kind: 'suggestion', message: '增加地图' }]);
});

test('feedback is accessible on legal, donation, sign-in and not-found pages', async ({ page }) => {
  for (const path of ['/privacy', '/donate', '/profile', '/admin', '/unknown-route']) {
    await page.goto(path);
    if (path === '/privacy') await page.getByRole('button', { name: 'Reject non-essential' }).click();
    await page.getByRole('button', { name: 'Feedback', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Feedback' })).toBeVisible();
    await page.keyboard.press('Escape');
  }
});
