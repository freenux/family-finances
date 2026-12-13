async (page) => {
  const origin = await page.evaluate(() => location.origin),
    external = [],
    errors = [],
    resources = new Set(),
    writes = [];
  let block = false;
  page.setDefaultTimeout(4000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.context().route('**/*', (route) => {
    const req = route.request(),
      url = req.url();
    if (!url.startsWith(origin + '/')) {
      external.push(url.split('/')[2]);
      return route.abort();
    }
    if (url.includes('/vendor/ocr/')) {
      if (block && url.endsWith('tesseract.min.js')) return route.abort();
      resources.add(url.split('/').pop());
    }
    if (req.method() !== 'GET') writes.push(req.postData());
    return route.continue();
  });
  const check = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const el = (s) => page.locator(s).first(),
    act = (s) => el('[data-do="' + s + '"]').click();
  async function layout(w) {
    const over = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('#asset-page,dialog[open],.panel')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.className + ' ' + e.scrollWidth + '/' + e.clientWidth),
    );
    check(!over.length, '横向溢出 ' + w + ' ' + over);
  }
  async function save(sel = 'dialog [type=submit]') {
    const [r] = await Promise.all([
      page.waitForResponse((r) => r.request().method() === 'PUT' && !r.request().postDataJSON().preview),
      el(sel).click(),
    ]);
    check(r.ok(), await r.text());
    await page.locator('dialog').waitFor({ state: 'hidden' });
  }
  async function image() {
    await el('.ocr summary').click();
    await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 620;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, 620, 180);
      ctx.fillStyle = 'black';
      ctx.font = '72px Arial';
      ctx.fillText('12345.67', 140, 118);
      const data = new DataTransfer();
      data.items.add(
        new File([await new Promise((r) => canvas.toBlob(r))], 'synthetic.png', { type: 'image/png' }),
      );
      const input = document.querySelector('#picture');
      input.files = data.files;
      input.dispatchEvent(new Event('change'));
    });
    const canvas = el('.crop canvas');
    await canvas.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await canvas.boundingBox();
    await page.mouse.move(x + width * 0.1, y + height * 0.07);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.9, y + height * 0.93, { steps: 5 });
    await page.mouse.up();
    await el('#recognize').click();
    await page.waitForFunction(() => !document.querySelector('#recognize').disabled, null, {
      timeout: 28000,
    });
  }
  for (const [w, q] of [
    [1280, '2022Q1'],
    [390, '2022Q2'],
    [320, '2022Q3'],
  ]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.goto(origin + '/assets?period=' + q);
    await layout(w);
    check(!(await page.getByText('更新行情').count()), '不应出现外部行情源');
    await act('salary');
    await el('[name=amount1]').fill('15000');
    await save();
    await act('edit:0');
    const count = writes.length;
    await image();
    await layout(w);
    check(
      (await el('.choices').innerText()).includes('12345.67'),
      '本机识别未得到测试金额 ' +
        w +
        ' ' +
        (await el('.ocr').innerText()) +
        ' ' +
        [...resources] +
        ' ' +
        errors,
    );
    await el('.choices button').click();
    await el('#correct').fill('-1');
    await el('#accept-number').click();
    check((await el('.ocr [role=status]').innerText()).includes('非负'), '负值未拦截');
    await el('#correct').fill('293982.25');
    await el('#accept-number').click();
    check(
      (await el('[name=amount0]').inputValue()) === '293982.25' &&
        (await el('[name=amount1]').inputValue()) === '0',
      '成员金额有误',
    );
    check(count === writes.length, '图片处理期间发生了写请求');
    await save();
    check(!writes.at(-1).includes('image') && writes.at(-1).length < 350, '请求中存在额外数据');
    await act('edit:1');
    if (w === 1280) {
      await image();
      await el('#recipient').selectOption('1');
      await el('.choices button').click();
      await el('#accept-number').click();
      check((await el('[name=amount1]').inputValue()) === '12345.67', '股票截图未填入 Wife');
      await el('dialog details:has([name=overseas]) summary').click();
      await el('[name=overseas]').fill('20000');
      await el('dialog [type=submit]').click();
      await page.getByText('海外权益不能超过股票及基金总市值').waitFor();
      await el('[name=overseas]').fill('0');
      await el('[name=amount1]').fill('0');
    }
    await el('[name=amount0]').fill('10000');
    await save();
    await act('market:House');
    await el('[name=area]').fill('100.01');
    const rows = page.locator('.sample');
    await rows.nth(0).locator('[inputmode=decimal]').fill('15000');
    await rows.nth(1).locator('[inputmode=decimal]').fill('15002');
    await rows.nth(0).locator('input[maxlength]').fill('"><img onerror="bad()">');
    await el('#add-sample').click();
    await rows.nth(2).locator('[type=date]').fill('2021-01-01');
    await rows.nth(2).locator('[inputmode=decimal]').fill('99999');
    check((await rows.nth(2).innerText()).includes('超过 90 天'), '过旧样本未排除');
    await rows.nth(1).locator('[type=checkbox]').nth(1).check();
    check(await el('#compare').isDisabled(), '挂牌计入估值');
    await rows.nth(1).locator('[type=checkbox]').nth(1).uncheck();
    await save();
    await page.reload();
    await act('market:House');
    check(!(await page.locator('dialog img').count()), '备注未转义');
    await rows.nth(2).locator('button').click();
    await el('#compare').click();
    await el('#adopt').waitFor();
    check((await el('#comparison').innerText()).includes('1,500,250.01'), '房产估值错误');
    await layout(w);
    await save('#adopt');
    await act('market:Car');
    await rows.nth(0).locator('[inputmode=decimal]').fill('72000');
    await rows.nth(1).locator('[inputmode=decimal]').fill('74000');
    await el('#compare').click();
    await el('#adopt').waitFor();
    check((await el('#comparison').innerText()).includes('未分配'), '无份额时不应均分');
    await save('#adopt');
    await act('analysis');
    await layout(w);
    check((await el('#income').inputValue()) === '15000.00', '工资计划未同步');
    await el('#cost').fill('21800');
    const text = await el('#runway').innerText();
    check(text.includes('43 个完整月') && text.includes('253,182.25') && text.includes('37 个完整月'), text);
    await el('#months').focus();
    await page.keyboard.press('ArrowRight');
    check((await el('#runway').innerText()).includes('246,382.25'), '中断月数未生效');
    await el('#stop').selectOption('1');
    check((await el('#income').inputValue()) === '', '切换成员后不应沿用原工资');
    await el('#income').fill('0');
    await el('#cost').fill('100000');
    check((await el('#runway').innerText()).includes('短缺'), '资金用尽应显示缺口');
    await el('#stop').selectOption('0');
    await el('#cost').fill('100');
    check((await el('#runway').innerText()).includes('可覆盖日常支出'), '零缺口异常');
    await el('[data-shift="-20"]').click();
    await el('#crash').check();
    check((await el('#projection').innerText()).includes('303,050'), '组合试算错误');
    await act('eye');
    check(
      !(await page.locator('#income').count()) && !(await el('.risk-cards').innerText()).includes('293,982'),
      '隐藏金额泄露',
    );
    await act('eye');
    await act('privacy');
    check((await el('#app').innerText()).includes('暂无外发记录'), '本地操作被写入外发记录');
    await act('home');
    await act('quick');
    await save();
    await page.reload();
    await act('market:House');
    check(!(await page.locator('dialog input').count()), '归档未锁定');
    await act('close');
  }
  await page.goto(origin + '/assets?period=2022Q4');
  await act('detail');
  await act('edit:2');
  await el('[name=amount0]').fill('12000');
  await el('[name=amount1]').fill('1000');
  await save();
  await act('home');
  await act('plan:Bank');
  await el('[name=Principal]').fill('10000');
  await el('[name=Rate]').fill('1.80');
  await el('[name=Months]').fill('12');
  await el('[name=Mode][value=renew]').check();
  await save();
  await act('detail');
  await act('edit:2');
  await image();
  await el('.choices button').click();
  await el('#accept-number').click();
  check(
    (await el('[name=amount0]').inputValue()) === '12165.67' &&
      (await el('[name=amount1]').inputValue()) === '1000',
    '到期前余额反推错误',
  );
  await save();
  await page.reload();
  await act('detail');
  check((await el('[data-do="edit:2"]').innerText()).includes('13,345.67'), '重复计息');
  block = true;
  await page.goto(origin + '/assets?period=2022Q4');
  await act('edit:1');
  await image();
  check((await el('.ocr').innerText()).includes('不可用'), '识别不可用时提示缺失');
  await el('#manual').click();
  await el('[name=amount0]').fill('10');
  await save();
  for (const name of [
    'tesseract.min.js',
    'worker.min.js',
    'tesseract-core-lstm.js',
    'tesseract-core-lstm.wasm',
    'eng.traineddata.gz',
  ])
    check(resources.has(name), '本地资源未加载 ' + name);
  check(!errors.length, errors.join(' '));
  check(!external.length, '检测到外发 ' + external);
  return '通过';
}
