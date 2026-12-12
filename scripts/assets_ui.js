async (page) => {
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const layout = async (width) => {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll('#asset-page,.panel,dialog[open]')].some(
        (x) => x.scrollWidth > x.clientWidth + 1,
      ),
    );
    if (overflow) throw Error(width + 'px 页面横向溢出');
  };
  const act = async (s) =>
    page
      .locator('[data-do="' + s + '"]')
      .first()
      .click({ timeout: 2000 });
  const fill = async (a, b) => {
    await page.locator('[name=amount0]').fill(a);
    await page.locator('[name=amount1]').fill(b);
  };
  const check = async (sel, t) => {
    const x = await page.locator(sel).innerText({ timeout: 1800 });
    if (!x.includes(t)) throw Error(t + ' 不在 ' + x);
  };
  const save = async () => {
    const old = await page.locator('dialog form').elementHandle();
    const [r] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/assets/'), {
        timeout: 2600,
      }),
      page.locator('dialog button[type=submit]').click(),
    ]);
    if (!r.ok()) throw Error(await r.text());
    await r.finished();
    await page.waitForFunction(
      (el) => !el.isConnected || !el.closest('dialog').open,
      old,
      { timeout: 2500 },
    );
  };
  await layout(1280);
  await act('opening');
  await fill('92000', '58000');
  await save();
  await act('salary');
  await fill('25000', '15000');
  for (const cb of await page.locator('dialog [type=checkbox]').all())
    await cb.check();
  await save();
  await check('tbody', '270,000');
  await act('import');
  await page.waitForURL('**/imports');
  const form = page.locator('form[action="/imports"]');
  await form.locator('[name=account]').selectOption('husband');
  await form.locator('[name=source]').selectOption('alipay');
  await form.locator('[name=include_salary]').check();
  await form.locator('[name=file]').setInputFiles('alipay.csv');
  await form.locator('[type=submit]').click();
  await page.waitForURL('**/transactions?**', { timeout: 2200 });
  await page.getByRole('link', { name: '核对资产' }).click();
  await page.waitForURL('**/assets?period=2024Q3', { timeout: 2000 });
  await check('tbody', '264,900.75');
  await act('salary');
  await check('dialog', '已匹配');
  await act('close');
  await act('edit:2');
  await fill('180000', '120000');
  await save();
  await act('edit:4');
  await fill('1600000', '1600000');
  await save();
  await act('edit:6');
  await fill('620000', '620000');
  await save();
  await act('quick');
  await page.locator('dialog [data-do=transfer]').click();
  await fill('12000', '8000');
  await save();
  await check('dialog', '244,900.75');
  await fill('-1', '78000');
  await page.locator('dialog button[type=submit]').click();
  await check('dialog .err', '金额无效');
  await fill('166900.55', '78000');
  await check('dialog', '−¥0.20');
  await save();
  await check('dialog', '更新股票');
  await fill('198000', '125000');
  await save();
  await check('dialog', '2,827,900.55');
  await act('close');
  await page.reload();
  await check('.money', '2,827,900.55');
  await act('member:0');
  await check('tbody', '180,000');
  await act('member:1');
  await check('tbody', '120,000');
  await act('member:-1');
  await act('eye');
  await check('.money', '••');
  await act('eye');
  for (const w of [1024, 720, 390, 320, 390]) await layout(w);
  await act('quick');
  await save();
  await check('#app', '已归档');
  await page.reload();
  await act('edit:0');
  await check('dialog', '只读');
  await act('close');
  await act('history');
  await check('#app', '2,827,900.55');
  await act('home');
  await act('goto:2024Q4');
  await page.waitForURL('**/assets?period=2024Q4', { timeout: 2300 });
  await check('tbody', '244,900.55');
  await act('salary');
  if ((await page.locator('[name=amount0]').inputValue()) !== '25000')
    throw Error('未沿用月薪');
  await act('close');
  if (errors.length) throw Error(errors.join(' '));
  return '通过';
}
