// Vitest runs the tests inside the page, so it mounts the app instead of opening a URL.
import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { mount } from './app/app.js';

const css = (s) => document.querySelector(s);
const items = () => expect.poll(() => document.querySelectorAll('li').length);
const press = (name) => page.getByRole('button', { name, exact: true }).click();
const add = async (text) => {
  await page.getByLabelText('New task').fill(text);
  await press('Add');
};
const open = () => {
  document.body.innerHTML = '<div id="app"></div>';
  mount(css('#app'));
};
beforeEach(() => {
  localStorage.clear();
  open();
});

test('shows the heading', () => expect.element(css('h1')).toHaveTextContent('Tasks'));
if (!import.meta.env.VITE_BENCH_ONE) {
  test('starts empty', () => expect.element(css('#count')).toHaveTextContent('0 open'));
  test('adds a task', async () => {
    await add('Milk');
    await expect.element(page.getByRole('listitem')).toMatchTextContent(/Milk/);
  });
  test('refuses an empty task', async () => {
    await press('Add');
    await expect.element(page.getByRole('alert')).toHaveTextContent('Type a task first');
  });
  test('completes a task', async () => {
    await add('Milk');
    await page.getByRole('checkbox').click();
    await expect.element(css('#count')).toHaveTextContent('0 open');
  });
  test('hides completed tasks', async () => {
    await add('Milk');
    await add('Bread');
    await page.getByRole('checkbox').first().click();
    await press('Open');
    await items().toBe(1);
  });
  test('removes a task', async () => {
    await add('Milk');
    await press('Remove');
    await items().toBe(0);
  });
  test('keeps tasks after a reload', async () => {
    await add('Milk');
    open();
    await expect.element(page.getByRole('listitem')).toMatchTextContent(/Milk/);
  });
  test('waits for a delayed load', async () => {
    await press('Load sample');
    await expect.element(page.getByRole('listitem')).toMatchTextContent(/Sample/);
  });
  test('clears everything from the dialog', async () => {
    await add('Milk');
    await press('Clear all');
    await press('Yes');
    await items().toBe(0);
  });
}
if (import.meta.env.VITE_BENCH_PLANT)
  test('planted failure', () =>
    expect.element(css('h1'), { timeout: 500 }).toHaveTextContent('Wrong'));
