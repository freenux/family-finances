// 所有推算共用服务端的计算和校验。预览不保存，也不改变当前版本。
function assetPlanEditor({ panel, modal, request, save, finish, quick, button, money, delta, line }) {
  const codes = {
    House: 'asset.house',
    Car: 'asset.car',
    Bank: 'asset.deposit',
    Debt: 'liability.mortgage',
    Fund: 'asset.pension',
  };
  const titles = {
    House: '房产估值',
    Car: '车辆估值',
    Bank: '到期存款',
    Debt: '房贷计划',
    Fund: '公积金计划',
  };
  const modes = { cash: '本息转活期', principal: '本金续存', renew: '本息续存', pending: '只保存提醒' };
  const cars = ['新能源 SUV', '家用轿车', '燃油 SUV'];
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const base = (s, k) => s.Manual?.[codes[k]] || s.Previous[codes[k]] || [0, 0, 0];
  const start = (s, k) => sum(base(s, k));
  const amount = (s, k) => sum(s.Values[codes[k]] || []);
  const field = (key, label, n, scale = 100, min = 0, max = 9999999999.99) =>
    `<label>${label}<input name="${key}" type="number" inputmode="${scale === 1 ? 'numeric' : 'decimal'}" min="${min}" max="${max}" step="${scale === 1 ? '1' : '0.01'}" required value="${n / scale}"></label>`;
  const select = (key, label, options, value) =>
    `<label>${label}<select name="${key}">${options.map(([k, v]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;
  const grid = (...items) => '<div class="grid">' + items.join('') + '</div>';
  const recorded = (v, title) =>
    `<label class="plan-check"><input type="checkbox" name="Recorded" ${v.Recorded ? 'checked' : ''}>${title}已全额计入流水，不重复调整活期</label>`;
  const firstMonth = (s) => Number(s.Period.at(-1)) * 3 - 2;
  function defaults(s, k) {
    const year = Number(s.Period.slice(0, 4)),
      prior = start(s, k);
    const due = new Date(Date.UTC(year, firstMonth(s) + 2, 0)).toISOString().slice(0, 10);
    return {
      House: { Area: 0, Unit: 0, Method: 'estimate', Manual: prior },
      Car: {
        Model: 0,
        Year: year,
        Km: 0,
        Annual: 1200,
        Method: prior ? 'estimate' : 'manual',
        Manual: prior,
      },
      Bank: { Due: due, Owner: 0, Principal: 0, Rate: 0, Months: 12, Mode: 'cash', Recorded: false },
      Debt: { Kind: 'fixed', Rate: 0, Months: 0, Extra: 0, Recorded: false },
      Fund: { A: 0, B: 0, Offset: 0, Draw: 0, Recorded: false },
    }[k];
  }
  function fields(s, k, v) {
    const year = Number(s.Period.slice(0, 4));
    const method = () =>
      grid(
        select(
          'Method',
          '本季采用方式',
          [
            ['estimate', '采用推算值'],
            ['manual', '手动估值'],
            ['old', '沿用原值'],
          ],
          v.Method,
        ),
        '<div id="manual">' + field('Manual', '手动估值（元）', v.Manual) + '</div>',
      );
    switch (k) {
      case 'House':
        return (
          '<p>填写附近同类房源的参考单价。无需填写地址，不联网查询。已有份额按原比例分配，否则保留家庭合计。</p>' +
          grid(
            field('Area', '建筑面积（㎡）', v.Area, 100, 0, 2000),
            field('Unit', '参考单价（元/㎡）', v.Unit, 100, 0, 500000),
          ) +
          (s.Frozen
            ? ''
            : '<details><summary>用三笔附近成交价估算单价</summary><p>输入三笔每平方米成交价，自动取中位数。只保存最终单价。</p>' +
              grid(
                ...[1, 2, 3].map((i) =>
                  field('sample' + i, '成交单价 ' + i + '（元/㎡）', 0, 100, 0, 500000),
                ),
              ) +
              '</details>') +
          method()
        );
      case 'Car':
        return (
          '<p>无需车牌。没有原值时请先手动估值。已有份额按原比例分配，否则保留家庭合计。</p>' +
          grid(
            select(
              'Model',
              '车型',
              cars.map((name, i) => [i, name]),
              v.Model,
            ),
            field('Year', '首次上牌年份', v.Year, 1, 1980, year),
            field('Km', '累计里程（公里）', v.Km, 1, 0, 2000000),
            field('Annual', '基准年折旧率（%）', v.Annual, 100, 0, 50),
          ) +
          method()
        );
      case 'Bank':
        return (
          '<p>每季可跟踪一笔。请先在明细录入到期前的合计余额。下季及以后到期的存款只保存提醒。</p>' +
          grid(
            select(
              'Owner',
              '持有人',
              [
                [0, 'Husband'],
                [1, 'Wife'],
              ],
              v.Owner,
            ),
            `<label>到期日<input required type="date" name="Due" value="${v.Due}"></label>`,
            field('Principal', '到期本金（元）', v.Principal, 100, 0.01),
            field('Rate', '年利率（%）', v.Rate, 100, 0, 20),
            field('Months', '存期（月）', v.Months, 1, 1, 120),
          ) +
          '<div class="choices">' +
          Object.entries(modes)
            .map(
              ([mode, title], i) =>
                `<label class="choice"><input name="Mode" type="radio" value="${mode}" ${v.Mode === mode ? 'checked' : ''}>${title}<small>${['全部转入活期', '仅利息转入活期', '全部留在定期', '暂不计息'][i]}</small></label>`,
            )
            .join('') +
          '</div>' +
          recorded(v, '转入活期金额')
        );
      case 'Debt':
        return (
          '<p>按还款前本金 ' +
          money(start(s, k)) +
          ' 计算本季月供，活期扣款按本金份额分配。可在资产明细修改本金。</p>' +
          grid(
            select(
              'Kind',
              '还款方式',
              [
                ['fixed', '等额本息'],
                ['equal', '等额本金'],
              ],
              v.Kind,
            ),
            field('Rate', '年利率（%）', v.Rate, 100, 0, 20),
            field('Months', '季初剩余期数（月）', v.Months, 1, 1, 480),
            field('Extra', '季末提前还本（元）', v.Extra),
          ) +
          recorded(v, '活期扣款')
        );
      case 'Fund':
        return (
          '<p>月缴存额含个人和单位部分。冲抵和提取按两人均摊。冲抵减少活期扣款，提取转入活期。</p>' +
          grid(
            field('A', 'Husband 月缴（元）', v.A),
            field('B', 'Wife 月缴（元）', v.B),
            field('Offset', '本季冲抵房贷（元）', v.Offset),
            field('Draw', '本季提取到活期（元）', v.Draw),
          ) +
          recorded(v, '提取金额')
        );
    }
  }
  function read(form, source) {
    const v = { ...source };
    for (const key of Object.keys(source)) {
      const el = form.elements.namedItem(key);
      if (!el || el.disabled) continue;
      if (typeof v[key] === 'boolean') {
        v[key] = el.checked;
        continue;
      }
      if (typeof v[key] === 'string') {
        v[key] = el.value;
        continue;
      }
      if (!el.validity.valid || !/^\d+(?:\.\d{1,2})?$/.test(el.value))
        throw Error('请检查数值范围，金额和利率最多保留两位小数。');
      const [whole, part = ''] = el.value.split('.');
      v[key] = el.step === '0.01' ? Number(whole) * 100 + Number(part.padEnd(2, '0')) : Number(el.value);
    }
    return v;
  }
  function explanation(s, k) {
    const v = s.Plans[k],
      x = s.Impact,
      old = start(s, k),
      now = amount(s, k);
    let body = '',
      tip = '';
    if (k === 'House' || k === 'Car') {
      body =
        line('原值', money(old)) +
        line('参考估值', money(x[k])) +
        line('计入快照', money(now), 'sum') +
        line('估值变化', delta(now - old));
      if (k === 'House') {
        tip =
          '按 ' +
          v.Area / 100 +
          ' ㎡ × ' +
          money(v.Unit) +
          '/㎡ 估算。扣除房贷后的房产净值为 ' +
          money(now - amount(s, 'Debt')) +
          '。';
      } else {
        tip =
          '车龄 ' +
          (Number(s.Period.slice(0, 4)) - v.Year) +
          ' 年，调整后年折旧率 ' +
          (x.CarRate / 100).toFixed(2) +
          '%，本季预计折旧 ' +
          money(old - x.Car) +
          '。以 3 年为基准，每少一年增加 0.75 个百分点。里程比每年 1.5 万公里每多一万公里增加 0.5 个百分点，反之减少，年折旧率限定在 0% 至 60%。';
      }
    } else if (k === 'Bank') {
      body =
        line('持有人可用本金', money(base(s, k)[v.Owner])) +
        line('本季计入利息', money(x.Gain)) +
        line('转入活期', money(x.Returned)) +
        line('定期存款及银行理财', money(now), 'sum');
      tip =
        v.Mode === 'pending'
          ? x.Due
            ? '本季到期，请在归档前选择去向。'
            : '到期季度会提醒你选择去向。'
          : '按本金 × 年利率 × 存期 ÷ 12 计算单利。利息只记一次。';
    } else if (k === 'Debt') {
      const offset = s.Plans.Fund?.Offset || 0;
      body =
        line('还款总额', money(x.Principal + x.Interest)) +
        line('其中利息', money(x.Interest)) +
        line('其中本金', money(x.Principal)) +
        line('公积金冲抵', money(offset)) +
        line('活期扣款', money(x.Principal + x.Interest - offset)) +
        line('季末房贷余额', money(now), 'sum');
      tip =
        x.Parts.map((p, i) =>
          line(firstMonth(s) + i + ' 月', '本金 ' + money(p.Principal) + ' · 利息 ' + money(p.Interest)),
        ).join('') + '<p>提前还款在本季最后一笔月供后扣除。</p>';
    } else {
      body =
        line('原余额', money(old)) +
        line('本季缴存', delta(x.Contribution)) +
        line('冲抵及提取', delta(-v.Offset - v.Draw)) +
        line('季末余额', money(now), 'sum');
      tip = '冲抵后房贷活期扣款 ' + money(x.Principal + x.Interest - v.Offset) + '。';
    }
    if (!s.Frozen && !['House', 'Car'].includes(k)) {
      body += line('家庭预计活期', money(sum(s.Estimate)));
      if (s.Estimate.some((n) => n < 0)) tip += ' 有成员预计活期不足，请在归档前核对实际余额。';
    }
    return '<div class="box">' + body + '</div><div class="note">' + tip + '</div>';
  }
  function edit(s, k, wizard = false) {
    const frozen = s.Frozen,
      code = codes[k],
      saved = s.Plans[k],
      initial = saved || defaults(s, k);
    const value = ['House', 'Car'].includes(k);
    const payload = (form) => ({ code, plans: { [k]: read(form, initial) } });
    const done = () => (wizard ? quick() : finish(titles[k] + '已更新'));
    const back =
      saved && !frozen
        ? button('remove:' + k, value ? '移除档案' : '移除计划', 'use') + button('close', '取消')
        : '';
    modal(
      titles[k],
      (!frozen && !value ? button('basis:' + k, '核对计划执行前的余额', 'link') : '') +
        (s.Markets?.[code]?.Adopted && !frozen
          ? '<p class="note">确认采用档案估值将替换成交估值。手录样本会保留。</p>'
          : '') +
        fields(s, k, initial) +
        '<div id="result" aria-live="polite"></div>',
      frozen ? '' : wizard ? '确认并继续' : value ? '确认采用' : '保存计划',
      async (form) => {
        const data = payload(form);
        if (
          wizard &&
          k === 'Bank' &&
          data.plans.Bank.Mode === 'pending' &&
          data.plans.Bank.Due <= defaults(s, k).Due
        )
          throw Error('请选择到期去向');
        await save('plan', data);
        done();
      },
      back,
    );
    const form = panel.querySelector('form'),
      els = form.elements,
      result = form.querySelector('#result'),
      err = form.querySelector('.err');
    let timer,
      seq = 0;
    function recalc(event) {
      const current = ++seq;
      clearTimeout(timer);
      if (event?.target.name.startsWith('sample')) {
        const samples = [els.sample1, els.sample2, els.sample3];
        const cents = (el) => {
          if (!/^\d+(\.\d{1,2})?$/.test(el.value)) return 0;
          const [whole, part = ''] = el.value.split('.');
          return Number(whole) * 100 + Number(part.padEnd(2, '0'));
        };
        if (samples.every((el) => el.validity.valid && cents(el) > 0)) {
          els.Unit.value = samples.sort((a, b) => cents(a) - cents(b))[1].value;
        }
      }
      if (event?.target.name === 'Model') els.Annual.value = [12, 10, 11][Number(els.Model.value)];
      if (els.Method) {
        els.Manual.disabled = els.Method.value !== 'manual';
        form.querySelector('#manual').hidden = els.Manual.disabled;
      }
      if (els.Due) {
        const future = els.Due.value > defaults(s, k).Due;
        if (future) els.Mode.value = 'pending';
        for (const radio of els.Mode) radio.disabled = future && radio.value !== 'pending';
        els.Recorded.disabled = ['pending', 'renew'].includes(els.Mode.value);
        if (els.Recorded.disabled) els.Recorded.checked = false;
      }
      if (frozen) {
        for (const el of form.querySelectorAll('input,select')) el.disabled = true;
        result.innerHTML = explanation(s, k);
        return;
      }
      err.textContent = '';
      result.innerHTML = '';
      if (!form.checkValidity()) return;
      timer = setTimeout(async () => {
        if (!form.isConnected || !panel.open) return;
        try {
          const view = await request('plan', { ...payload(form), preview: true });
          if (seq === current) result.innerHTML = explanation(view, k);
        } catch (error) {
          if (seq === current) err.textContent = error.message;
        }
      }, 160);
    }
    form.addEventListener('input', recalc);
    recalc();
  }
  return { edit, codes, titles, modes, cars, start, amount };
}
