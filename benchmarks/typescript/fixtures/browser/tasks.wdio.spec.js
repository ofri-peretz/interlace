const add = async (text) => {
  await $('[aria-label="New task"]').setValue(text);
  await $('button=Add').click();
};
beforeEach(async () => {
  // WebdriverIO keeps one browser session per file; the others start each test with empty storage.
  await browser.url('/');
  await browser.execute(() => localStorage.clear());
  await browser.refresh();
});

it('shows the heading', () => expect($('h1')).toHaveText('Tasks'));
if (!process.env.BENCH_ONE) {
  it('starts empty', () => expect($('#count')).toHaveText('0 open'));
  it('adds a task', async () => {
    await add('Milk');
    await expect($('li')).toHaveText(expect.stringContaining('Milk'));
  });
  it('refuses an empty task', async () => {
    await $('button=Add').click();
    await expect($('[role=alert]')).toHaveText('Type a task first');
  });
  it('completes a task', async () => {
    await add('Milk');
    await $('li input').click();
    await expect($('#count')).toHaveText('0 open');
  });
  it('hides completed tasks', async () => {
    await add('Milk');
    await add('Bread');
    await $$('li input')[0].click();
    await $('#open').click();
    await expect($$('li')).toBeElementsArrayOfSize(1);
  });
  it('removes a task', async () => {
    await add('Milk');
    await $('button=Remove').click();
    await expect($$('li')).toBeElementsArrayOfSize(0);
  });
  it('keeps tasks after a reload', async () => {
    await add('Milk');
    await browser.refresh();
    await expect($('li')).toHaveText(expect.stringContaining('Milk'));
  });
  it('waits for a delayed load', async () => {
    await $('#load').click();
    await expect($('li')).toHaveText(expect.stringContaining('Sample'));
  });
  it('clears everything from the dialog', async () => {
    await add('Milk');
    await $('#clear').click();
    await $('#yes').click();
    await expect($$('li')).toBeElementsArrayOfSize(0);
  });
}
if (process.env.BENCH_PLANT)
  it('planted failure', () => expect($('h1')).toHaveText('Wrong', { wait: 500 }));
