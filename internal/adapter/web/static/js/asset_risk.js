function assetRisk({ app, money, delta, line, sum, rows, previous, total, getState }) {
  const risk = JSON.parse(document.querySelector('#asset-risk').textContent);
  const financial = (data) => [0, 1, 2, 5].reduce((n, i) => n + sum(data[i]), 0);
  const cash = (data) => sum(data[0]);
  function metrics() {
    const s = getState(),
      data = rows();
    const calibrated = s.Changes.Calibration;
    const stocks = sum(data[1]) - sum(previous[1]) - sum(s.Transfer);
    const market = Object.values(s.Markets || {}).reduce(
      (n, b) => n + (b.Adopted ? b.Adopted.Price - sum(b.Adopted.Original) : 0),
      0,
    );
    return (
      '<section class="panel pad"><h2>家庭财富变化</h2><div class="risk-cards">' +
      [
        ['净资产', total, calibrated + stocks + market],
        ['金融资产', financial, calibrated + stocks],
        ['可用资金', cash, calibrated],
      ]
        .map(
          ([
            label,
            fn,
            change,
          ]) => `<div class="box"><small>${label}</small><strong>${money(fn(data))}</strong>
  ${line('较上次', s.Base ? delta(fn(data) - fn(previous)) : '—')}
  ${line('本次校准', s.Legacy ? '—' : delta(change))}</div>`,
        )
        .join('') +
      '</div><small>金融资产含活期、股基、定期及银行理财、黄金及另类。可用资金仅计活期。校准包含活期与推算值之差、扣除净转入后的股基变化和已采用的行情差额。</small></section>'
    );
  }
  function scenario(hidden) {
    if (hidden) return '<section class="panel pad"><h2>风险试算</h2><p>显示金额后可试算。</p></section>';
    return `<section class="panel pad"><h2>房价变化试算</h2><p>试算不会修改快照。</p>
  <label class="between summary-link">房价变化 <b id="shift">−5%</b></label>
  <input aria-label="房价变化" type="range" min="-20" max="20" value="-5" id="slider">
  <div class="between">${[-20, -10, 0, 10, 20].map((n) => `<button class="link" data-shift="${n}">${n > 0 ? '+' : ''}${n}%</button>`).join('')}</div>
  <label class="plan-check"><input type="checkbox" id="crash">股票及基金同时下跌 30%</label>
  <div class="box" id="projection"></div></section>
  <section class="panel pad"><h2>一人收入中断</h2>
  <p>${risk.Start} 至 ${risk.End} · 只计已确认日常支出，剔除专项。</p>
  <label>中断收入的成员<select id="stop"><option value="0">Husband</option><option value="1">Wife</option></select></label>
  <label>中断月数 <b id="duration">6 个月</b><input type="range" min="1" max="36" value="6" id="months"></label>
  ${risk.Months < 12 ? `<p class="note">仅 ${risk.Months} 个月有支出记录。请填写月均支出假设。</p>` : ''}
  <label>月均日常支出（元）<input id="cost" inputmode="decimal" value="${risk.Months === 12 ? decimal(risk.Monthly) : ''}"></label>
  <label>另一人税后月收入（元）<input id="income" inputmode="decimal" placeholder="请填写假设，或填 0"></label>
  <small>默认取自工资计划，修改只用于本次试算。按相同缺口计算后续完整月数。</small>
  <div class="box" id="runway"></div></section>`;
  }
  const decimal = (n) =>
    String(n)
      .padStart(3, '0')
      .replace(/(\d\d)$/, '.$1');
  const read = (s) =>
    /^\d{1,10}(\.\d{1,2})?$/.test(s)
      ? Number(s.split('.')[0]) * 100 + Number((s.split('.')[1] || '').padEnd(2, '0'))
      : null;
  const get = (id) => app.querySelector('#' + id);
  function update(reset = false) {
    if (!get('slider')) return;
    const pct = Number(get('slider').value),
      data = rows();
    const change = (v, p) => Math.sign(p) * Number((BigInt(v) * BigInt(Math.abs(p)) + 50n) / 100n);
    const d = change(sum(data[4]), pct),
      loss = get('crash').checked ? change(sum(data[1]), -30) : 0;
    get('shift').textContent = (pct > 0 ? '+' : '') + pct + '%';
    get('projection').innerHTML =
      line('净资产变化', delta(d + loss)) +
      line('试算后净资产', money(total(data) + d + loss)) +
      line('试算后房产净值', money(sum(data[4]) + d - sum(data[6]))) +
      line('股基变化', delta(loss));
    if (reset) {
      const pay = getState().Pay[1 - Number(get('stop').value)];
      get('income').value = pay ? decimal(pay) : '';
    }
    const n = Number(get('months').value),
      expense = read(get('cost').value),
      income = read(get('income').value);
    get('duration').textContent = n + ' 个月';
    const out = get('runway');
    if (expense === null || income === null) {
      out.textContent = '请补齐支出和收入，最多保留两位小数。';
      return;
    }
    const gap = Math.max(0, expense - income),
      available = cash(data),
      left = available - n * gap;
    const months = (v) => BigInt(Math.max(0, v)) / BigInt(gap) + ' 个完整月';
    out.innerHTML =
      line('每月缺口', money(gap)) +
      line(n + ' 个月后' + (left < 0 ? '短缺' : '剩余'), money(Math.abs(left))) +
      (gap
        ? line('当前可覆盖', months(available)) + line('届时可再覆盖', months(left))
        : '<p>剩余收入可覆盖日常支出。</p>');
  }
  app.addEventListener('input', (e) => update(e.target.id === 'stop'));
  app.addEventListener('click', (e) => {
    if (e.target.hasAttribute('data-shift')) {
      get('slider').value = e.target.dataset.shift;
      update();
    }
  });
  return { scenario, metrics, update };
}
