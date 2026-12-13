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
      page.waitForResponse(
        (r) =>
          r.url().includes('/api/assets/') &&
          !r.request().postDataJSON().preview,
        {
          timeout: 2600,
        },
      ),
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
  await act('detail');
  await check('tbody', '270,000');
  await act('import');
  await page.waitForURL('**/imports');
  const form = page.locator('form[action="/imports"]');
  await form.locator('[name=account]').selectOption('husband');
  await form.locator('[name=source]').selectOption('alipay');
  await form.locator('[name=include_salary]').check();
  await form.locator('[name=file]').setInputFiles('alipay.csv');
  await form.locator('[type=submit]').click();
  await page.waitForURL('**/transactions?**', { timeout: 10000 });
  await page.getByRole('link', { name: '核对资产' }).click();
  await page.waitForURL('**/assets?period=2024Q3', { timeout: 10000 });
  await act('detail');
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
  await act('detail');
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
  await page.waitForURL('**/assets?period=2024Q4', { timeout: 10000 });
  await act('detail');
  await check('tbody', '244,900.55');
  await act('salary');
  if ((await page.locator('[name=amount0]').inputValue()) !== '25000')
    throw Error('未沿用月薪');
  await act('close');
  const field = async (name, v) =>
    page
      .locator('dialog [name="' + name + '"]')
      .fill(String(v), { timeout: 2000 });
  const plan = async (key) => act('plan:' + key);
  const result = async (text) =>
    page
      .locator('#result')
      .getByText(text, { exact: false })
      .first()
      .waitFor({ timeout: 3000 });
  const radio = async (mode) =>
    page.locator('dialog input[value="' + mode + '"]').check({ timeout: 1800 });

  await layout(1280);
  await act('home');
  await plan('House');
  await field('Area', '120.5');
  await page.locator('dialog summary').click();
  for (const [i, n] of [27000, 25000, 26000].entries())
    await field('sample' + (i + 1), n);
  await result('3,133,000');
  await act('close');
  await page.reload();
  await check('.money', '2,827,900.55');
  await plan('House');
  await field('Area', '120');
  await field('Unit', '26000');
  await save();
  await check('.money', '2,747,900.55');
  await act('undo:House');
  await page
    .locator('.money')
    .getByText(/2,827,900/)
    .first()
    .waitFor({ timeout: 2000 });
  await act('use:House');
  await page
    .locator('.money')
    .getByText(/2,747,900/)
    .first()
    .waitFor({ timeout: 2000 });
  await plan('Car');
  await field('Year', 2021);
  await field('Km', 45000);
  await field('Manual', 140000);
  await save();
  await plan('Debt');
  await act('basis:Debt');
  await check('dialog', '计划执行前');
  await save();
  await field('Months', 240);
  await field('Rate', 3.1);
  await result('9,581.02');
  await layout(390);
  await save();
  await check('.money', '2,878,319.53');
  await plan('Fund');
  await field('A', 2500);
  await field('B', 1800);
  await field('Offset', 1000);
  await field('Draw', 500);
  await result('11,400');
  await save();
  await check('.money', '2,891,219.53');
  await plan('Bank');
  await field('Principal', 190000);
  await page
    .locator('dialog .err')
    .getByText(/本金不能超过/)
    .waitFor({ timeout: 2600 });
  await field('Principal', 100000);
  await field('Rate', 1.8);
  await field('Due', '2024-12-31');
  await field('Months', 3);
  await result('100,450');
  await radio('principal');
  await result('300,000');
  await radio('renew');
  await result('300,450');
  await layout(320);
  await save();
  await check('.money', '2,891,669.53');
  await act('analysis');
  await check('.detail', '9,581.02');
  await page.locator('#slider').focus();
  await page.keyboard.press('ArrowRight');
  await check('#projection', '124,800');
  await act('eye');
  if ((await page.locator('#app').innerText()).includes('¥'))
    throw Error('隐藏模式仍显示金额');
  await act('eye');
  for (const w of [320, 390, 720, 1024, 1280]) await layout(w);
  await act('home');
  await layout(390);

  for (const w of [1280, 1024, 720, 390, 320, 390]) await layout(w);
  await act('quick');
  await check('dialog', '房贷活期扣款');
  await save();
  await save();
  await check('dialog', '2,891,669.53');
  await save();
  await page.reload();
  await check('#app', '已归档');
  await plan('Debt');
  await result('9,581.02');
  if (await page.locator('dialog input:enabled').count())
    throw Error('已归档仍可修改');
  await act('close');
  await act('goto:2025Q1');
  await page.waitForURL('**/assets?period=2025Q1');
  await check('#app', '3 项待确认');
  await check('.maturity', '2025-03-31');
  await plan('Debt');
  if ((await page.locator('dialog [name=Months]').inputValue()) !== '237')
    throw Error('未扣减房贷期数');
  await act('close');
  await act('quick');
  await check('dialog', '房产估值');
  await save();
  await check('dialog', '车辆估值');
  await page.locator('[name=Method]').selectOption('estimate');
  await result('折旧率');
  await save();
  await check('dialog', '到期存款');
  await radio('cash');
  await save();
  await check('dialog', '现金余额');
  await act('close');
  await plan('Bank');
  await act('remove:Bank');
  await save();
  await check('.maturity', '设置到期');
  if (errors.length) throw Error(errors.join(' '));
  return '通过';
}
