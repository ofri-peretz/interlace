import { expect, test } from '@playwright/test';

const add = async (page, text) => {
  await page.getByLabel('New task').fill(text);
  await page.getByRole('button', { name: 'Add' }).click();
};
test.beforeEach(({ page }) => page.goto('/'));

test('shows the heading', ({ page }) => expect(page.locator('h1')).toHaveText('Tasks'));
if (!process.env.BENCH_ONE) {
  test('starts empty', ({ page }) => expect(page.locator('#count')).toHaveText('0 open'));
  test('adds a task', async ({ page }) => {
    await add(page, 'Milk');
    await expect(page.locator('li')).toContainText('Milk');
  });
  test('refuses an empty task', async ({ page }) => {
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByRole('alert')).toHaveText('Type a task first');
  });
  test('completes a task', async ({ page }) => {
    await add(page, 'Milk');
    await page.locator('li input').check();
    await expect(page.locator('#count')).toHaveText('0 open');
  });
  test('hides completed tasks', async ({ page }) => {
    await add(page, 'Milk');
    await add(page, 'Bread');
    await page.locator('li input').first().check();
    await page.locator('#open').click();
    await expect(page.locator('li')).toHaveCount(1);
  });
  test('removes a task', async ({ page }) => {
    await add(page, 'Milk');
    await page.getByRole('button', { name: 'Remove' }).click();
    await expect(page.locator('li')).toHaveCount(0);
  });
  test('keeps tasks after a reload', async ({ page }) => {
    await add(page, 'Milk');
    await page.reload();
    await expect(page.locator('li')).toContainText('Milk');
  });
  test('waits for a delayed load', async ({ page }) => {
    await page.locator('#load').click();
    await expect(page.locator('li')).toContainText('Sample');
  });
  test('clears everything from the dialog', async ({ page }) => {
    await add(page, 'Milk');
    await page.locator('#clear').click();
    await page.locator('#yes').click();
    await expect(page.locator('li')).toHaveCount(0);
  });
}
if (process.env.BENCH_PLANT)
  test('planted failure', ({ page }) =>
    expect(page.locator('h1')).toHaveText('Wrong', { timeout: 500 }));
