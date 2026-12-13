(() => {
  'use strict';

  const app = document.querySelector('#app'),
    panel = document.querySelector('#panel');
  const paths = {
    eye: 'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
    hide: 'M3 3L21 21 M10 5Q17 4 22 12L19 16 M5 8L2 12Q8 21 16 18 M10 10a3 3 0 0 0 4 4',
    arrow: 'M4 12h16m-6-6 6 6-6 6',
    right: 'M9 6l6 6-6 6',
    close: 'M6 6l12 12M18 6 6 18',
    import: 'M4 15v4q0 2 2 2h12q2 0 2-2v-4 M12 3v13 M7 8l5-5 5 5',
    wallet: 'M20 8H5a2 2 0 0 1 0-4h12v4 M3 6v12q0 2 2 2h15V8 M20 12h-5a2 2 0 1 0 0 4h5',
    chart: 'M3 18l7-8 4 4 7-9 M14 5h7v7 M3 21h18',
    house: 'M2 11L12 3l10 8 M5 9v12h5v-7h4v7h5V9',
    bank: 'M2 9l10-6 10 6H2 M5 12v6M12 12v6M19 12v6M3 21h18',
    stack: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
    card: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M2 10h20M6 15h4',
    shield: 'M12 2l8 4v6q0 6-8 10-8-4-8-10V6z M8 12l3 3 5-6',
    circle: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    done: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  };
  function icon(name, size = 17) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  }
  // 山景插画只使用内嵌矢量图，离线可用。
  const landscape = `<svg class="land" viewBox="0 0 800 220" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
<defs>
 <linearGradient id="sky" x2="0.18" y2="1"><stop stop-color="#cdd4ff"/><stop offset=".62" stop-color="#ffe6df"/><stop offset="1" stop-color="#f9d3d9"/></linearGradient>
 <linearGradient id="ridge" x2=".4" y2="1"><stop stop-color="#a9aeee"/><stop offset="1" stop-color="#ddd6ff"/></linearGradient>
 <linearGradient id="front" x2="0.7" y2="1"><stop stop-color="#9792e8"/><stop offset="1" stop-color="#544fc1"/></linearGradient>
 <linearGradient id="sun" x2=".15" y2="1"><stop stop-color="#fffdf0"/><stop offset="1" stop-color="#fff1cb"/></linearGradient>
 <path id="pine" d="M0 0l-5 16h2l-6 13h4l-7 14h10v7h4v-7h10L5 29h4L3 16h2Z"/>
</defs>
<path fill="url(#sky)" d="M0 0H800V220H0z"/>
<circle cx="473" cy="86" r="44" fill="#ffefdf" opacity=".33"/><circle cx="473" cy="86" r="34" fill="url(#sun)"/>
<path d="M60 118L180 75l28 8 43-20 65 33 40-17 65 26 44-10 20 6 26-16 12 3 42-21 38 13 52-26 45 20 100-35v165H0Z" fill="#cec5ef"/>
<path fill="url(#ridge)" d="M20 130L177 87l79 26 60-15 55 19 44-9 37 12 122-32 25 11 80-22 37 6 84-29v145H0Z"/>
<path d="M0 135Q160 73 302 123T600 128L800 74v113H0Z" fill="#a0a1eb"/>
<path d="M0 149Q167 93 320 144T596 128Q675 113 800 96V220H0Z" fill="#8688de"/>
<path d="M0 161H536L428 220H0Z" fill="#d1d4ff"/>
<path d="M330 168h139m-64 7h64m-100 10h58m-96-9h34" fill="none" stroke="#ffeddd" stroke-width="2"/>
<g stroke="#625faa" fill="none" stroke-width="1.5"><path d="M372 48q7-1 10 5 4-6 11-6M405 36q5-1 7 3 3-4 7-4M545 52q5-1 7 3 3-4 7-4"/></g>
<g fill="#7270c8"><use href="#pine" transform="translate(551 115) scale(.74)"/><use href="#pine" transform="translate(537 109) scale(1)"/><use href="#pine" transform="translate(704 91) scale(1.2)"/></g>
<g transform="translate(572 86)">
 <path d="M6 66V22L47 3l37 24v39Z" fill="#fff2eb"/>
 <path d="M47 3h44l32 23v42H82V27Z" fill="#a394de"/>
 <path d="M91 5v-12h9v20" fill="#6661b3"/>
 <path d="M-5 27L46-2h49l36 31H81L46 5 6 28Z" fill="#44428e"/>
 <path d="M46 5L81 29h50l-4 3H81L46 9Z" fill="#7069bd"/>
 <path d="M19 37h25v16H19Zm37-2h15v30H56Zm34 2h22v15H90Z" fill="#615da9"/>
 <path d="M21 39h9v12h-9zm11 0h10v12H32Zm60 0h8v11h-8Zm10 0h8v11h-8Z" fill="#ffcf92"/>
 <path d="M39 22h12v7H39Z" fill="#8981cb"/>
</g>
<path d="M800 121Q736 115 686 143Q620 141 550 150Q468 158 364 220H800Z" fill="url(#front)"/>
<path d="M623 151Q548 168 610 181T595 220H475Q641 188 576 180T623 151" fill="#c1b4f3"/>
<g fill="#5453a9"><use href="#pine" transform="translate(724 72) scale(1.75)"/><use href="#pine" transform="translate(699 120) scale(.81)"/><use href="#pine" transform="translate(755 95) scale(1.2)"/><use href="#pine" transform="translate(522 129) scale(.75)"/></g>
<path d="M460 220Q545 208 660 180T800 124V220Z" fill="#494792"/>
<g fill="#39397c"><use href="#pine" transform="translate(753 121) scale(1.45)"/><use href="#pine" transform="translate(782 68) scale(2.4)"/><use href="#pine" transform="translate(677 150) scale(1.02)"/></g>
</svg>`;

  // 金额均为分。只保留夫妻两人的汇总值。
  const people = ['Husband', 'Wife'];

  const catalog = JSON.parse(document.querySelector('#asset-catalog').textContent);
  const styles = {
    'asset.cash': ['wallet', '#5448de', '#edeaff'],
    'asset.equity_cn': ['chart', '#217bbc', '#e6f4ff'],
    'asset.deposit': ['bank', '#108572', '#e2f6ef'],
    'asset.pension': ['shield', '#6460c3', '#efeeff'],
    'asset.house': ['house', '#cb6348', '#ffede8'],
    'asset.gold': ['stack', '#9a6317', '#fff2de'],
  };
  let state = JSON.parse(document.querySelector('#asset-book').textContent);
  let member = -1,
    hidden = false,
    tab = 'home',
    toastTimer;
  const period = state.Period;
  const firstMonth = (Number(period.at(-1)) - 1) * 3 + 1;
  const sum = (arr) => arr.reduce((s, n) => s + n, 0);
  const total = (data) => sum(data.map((v, i) => sum(v) * (catalog[i].Group === 'asset' ? 1 : -1)));
  const previous = catalog.map((a) => state.Previous[a.Code] || [0, 0, 0]);
  const rows = () => catalog.map((a) => state.Values[a.Code] || [0, 0, 0]);
  const checked = (i) => state.Checked[catalog[i].Code] || state.Legacy;
  const baseline = total(previous);
  const history = (state.History || [])
    .filter((x) => /^\d{4}Q[1-4]$/.test(x.period))
    .map((x) => [x.period, x.net_worth]);
  const past = history.filter((x) => x[0] < period).slice(-5);
  const baseName = state.Base || '期初';
  const validBase = Boolean(state.Base);
  const next = (step) => shiftPeriodKey('quarter', period, step);
  const gotoQuarter = (q) => location.assign('/assets?period=' + encodeURIComponent(q));

  async function request(action, payload = {}) {
    const response = await fetch('/api/assets/' + period, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, version: state.Version, ...payload }),
    });
    if (!response.ok) throw Error((await response.text()).slice(0, 160));
    return response.json();
  }
  async function save(action, payload = {}) {
    state = await request(action, payload);
    if (state.Frozen) history.push([period, total(rows())]);
    render();
  }
  const money = (n) => (hidden ? '••••••' : (n < 0 ? '−' : '') + '¥' + format(n));
  function format(n) {
    const v = Math.abs(n);
    return (
      Math.floor(v / 100).toLocaleString('en-US') + (v % 100 ? '.' + String(v % 100).padStart(2, '0') : '')
    );
  }
  const delta = (n) =>
    hidden
      ? '••••'
      : n === 0
        ? '—'
        : `<span class="${n > 0 ? 'up' : 'down'}">${n > 0 ? '+' : ''}${money(n)}</span>`;
  const picked = (row) => (member < 0 ? sum(row) : row[member]);
  const button = (action, label, cls = 'btn') =>
    `<button type="button" class="${cls}" data-do="${action}">${label}</button>`;
  const line = (label, value, cls = '') =>
    `<div class="between ${cls}"><span>${label}</span><b>${value}</b></div>`;
  function status(i) {
    if (state.Legacy) return '<span class="chip old">历史合计</span>';
    const key = planKey(catalog[i].Code);
    if (pending().includes(catalog[i].Code)) return '<span class="chip wait">待确认</span>';
    if (key && state.Plans[key] && ['Debt', 'Fund', 'Bank'].includes(key))
      return (
        '<span class="chip ok">' + (key === 'Bank' && !state.Impact.Due ? '已设提醒' : '按计划') + '</span>'
      );
    if (checked(i)) return '<span class="chip ok">已核对</span>';
    return i < 2
      ? `<span class="chip wait">${i ? '待更新' : '待核对'}</span>`
      : '<span class="chip old">' + (validBase ? '沿用上次' : '未填写') + '</span>';
  }
  function table(data) {
    return `<section class="panel"><div class="between panelhead"><h2>资产明细</h2><div class="tabs" aria-label="明细范围">
 ${['家庭', 'Husband', 'Wife'].map((s, i) => `<button data-do="member:${i - 1}" class="${member === i - 1 ? 'on' : ''}" aria-pressed="${member === i - 1}">${s}</button>`).join('')}</div></div>
 <table><thead><tr><th>资产与负债</th><th>本季金额</th><th>较上次</th><th>状态</th><th></th></tr></thead><tbody>
 ${catalog
   .map(({ Name: name, Code: code }, i) => {
     const [id, color, tint] = styles[code] || ['card', '#64748d', '#edf1f7'];
     const sign = catalog[i].Group === 'liability' ? -1 : 1;
     const unallocated = member >= 0 && data[i][2] !== 0;
     const change =
       !validBase || unallocated || (member >= 0 && previous[i][2])
         ? '—'
         : delta(sign * (picked(data[i]) - picked(previous[i])));
     return `<tr data-do="edit:${i}"><td><button class="rowtitle" type="button"><span class="tile" style="--color:${color};--tint:${tint}">${icon(id, 19)}</span>${name}</button></td>
 <td>${unallocated ? '未分配' : money(picked(data[i]) * sign)}<span class="mobileDiff" style="display:none">${change}</span></td><td>${change}</td>
 <td>${status(i)}</td><td>${icon('right', 15)}</td></tr>`;
   })
   .join('')}</tbody></table></section>`;
  }
  function progress() {
    const n = [0, 1].filter(checked).length;
    return `<section class="panel trans"><div class="between"><h2>季度核对</h2><span class="count">${state.Frozen ? '已归档' : n + ' / 2'}</span></div>
 <div class="progress"><i style="width:${n * 50}%"></i></div>
 <p>${state.Frozen ? '快照已锁定，可在历史快照中查看。' : n === 2 && pending().length ? '请核对估值和到期存款。' : n === 2 ? (state.Closed ? '两项均已完成，请确认季度快照。' : '核对已完成，季度结束后可归档。') : '请核对现金和股票，其他科目可在明细中修改。'}</p>
 ${['核对现金余额', '更新股票市值'].map((label, i) => button('edit:' + i, `<span class="flex"><span class="circle">${icon(checked(i) ? 'done' : 'circle', 18)}</span>${label}</span><small>${checked(i) ? '已核对' : i ? '手动填写' : '流水推算'} ${icon('right', 14)}</small>`, 'task ' + (checked(i) ? 'done' : ''))).join('')}</section>`;
  }
  function chart(net) {
    const points = [...past, [period, net]],
      values = points.map((a) => a[1]),
      lo = Math.min(...values),
      hi = Math.max(...values);
    const coords = values.map((n, i) => [
      points.length === 1 ? 148 : 6 + (i * 285) / (points.length - 1),
      96 - (hi === lo ? 40 : (82 * (n - lo)) / (hi - lo)),
    ]);
    const path = coords
      .map(([x, y], i) => (i ? `C${x - 32} ${coords[i - 1][1]} ${x - 25} ${y} ${x} ${y}` : `M${x} ${y}`))
      .join(' ');
    if (points.length === 1)
      return '<section class="panel chart"><h2>净资产趋势</h2><p class="muted hint">有两期数据后可查看净资产变化。</p></section>';
    return `<section class="panel chart"><div class="between"><h2>净资产趋势</h2><small id="point">最近 ${points.length} 期</small></div>
 ${
   hidden
     ? '<p class="muted">金额已隐藏</p>'
     : `<div class="points"><svg viewBox="0 0 297 112" preserveAspectRatio="none" aria-label="季度净资产">
 <defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#7765ff" stop-opacity=".27"/><stop offset="1" stop-color="#9582ff" stop-opacity=".025"/></linearGradient></defs>
 <path d="M6 14H291M6 58H291M6 102H291" stroke="#e6e9f2" stroke-dasharray="4 3"/>
 <path d="${path} V111 H6Z" fill="url(#fill)"/><path d="${path}" stroke="#6552ed" stroke-width="2.5" fill="none"/>
 ${coords.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === points.length - 1 ? 5 : 3.3}" fill="${i === points.length - 1 ? '#6552ed' : 'white'}" stroke="#6552ed" stroke-width="2"/><rect x="${x - 25}" width="50" height="112" fill="transparent" data-tip="${points[i][0]} · ${money(values[i])}"/>`).join('')}</svg>
 <div class="ticks">${points.map(([p, v]) => `<button data-tip="${p} · ${money(v)}" data-do="tip">${p.slice(2).replace(' ', '')}</button>`).join('')}</div></div>`
 }
 </section>`;
  }
  const plans = assetPlanEditor({ panel, modal, request, save, finish, quick, button, money, delta, line });
  const planKey = (code) => Object.keys(plans.codes).find((k) => plans.codes[k] === code);
  const pending = () => state.PendingPlans || [];
  const ready = () => checked(0) && checked(1) && !pending().length;
  const value = (k) => plans.amount(state, k);
  const prev = (k) => sum(state.Previous[plans.codes[k]] || []);
  function card(k) {
    const v = state.Plans[k],
      house = k === 'House',
      adopted = state.Markets?.[plans.codes[k]]?.Adopted,
      used = adopted || (v && state.Checked[plans.codes[k]]),
      locked = state.Frozen;
    const caption = hidden
      ? '档案已隐藏'
      : adopted
        ? adopted.Samples.length + ' 笔成交 · 中位数 ' + money(adopted.Median) + (house ? '/㎡' : '')
        : !v
          ? locked
            ? '仅保留余额'
            : house
              ? '填写面积和参考单价'
              : '按车龄和里程推算折旧'
          : house
            ? v.Area / 100 + ' ㎡ · ' + money(v.Unit) + '/㎡'
            : plans.cars[v.Model] +
              ' · ' +
              (Number(period.slice(0, 4)) - v.Year) +
              ' 年 · ' +
              v.Km.toLocaleString('zh-CN') +
              ' 公里';
    const method = { manual: '手动估值', old: '沿用原值', estimate: house ? '参考估值' : '折旧估值' };
    const price =
      v && !used
        ? v.Method === 'manual'
          ? v.Manual
          : v.Method === 'old'
            ? plans.start(state, k)
            : state.Impact[k]
        : value(k);
    const label = locked ? '查看详情' : v ? '编辑档案' : '设置估值';
    const action = locked && !v ? 'edit:' + catalog.findIndex((a) => a.Code === plans.codes[k]) : 'plan:' + k;
    return `<article class="valuation">
      <button class="illustration" data-do="${action}" aria-label="查看${plans.titles[k]}"><img src="/static/img/asset-${house ? 'home' : 'car'}.svg" alt=""><span class="chip ${used ? 'ok' : ''}">${adopted ? '成交估值' : used ? '已确认' : v ? method[v.Method] : locked ? '已归档' : '选填'}</span></button>
      <div class="body"><div class="between"><h3>${house ? '自住房产' : '家庭用车'}</h3>${button(action, label, 'link')}</div>
      <p class="caption">${caption}</p>
      <div class="between"><b class="value">${money(price)}</b><span class="change">${validBase ? delta(price - prev(k)) : ''}</span></div>
      <small>${v && !used ? '待确认 · 已计入 ' + money(value(k)) : validBase ? baseName + ' 估值 ' + money(prev(k)) : '首次记录'}</small>
      <div class="between foot">${button('market:' + k, '行情比对 ' + icon('right', 13), 'link')}${locked ? '<small>已归档</small>' : used ? button((adopted ? 'revertMarket:' : 'undo:') + k, '撤销采用', 'use') : button(v ? 'use:' + k : action, v ? '采用估值' : '开始估值', 'use')}</div>
      </div></article>`;
  }
  function updates() {
    const d = state.Plans.Bank,
      locked = state.Frozen;
    const plan = (k) => {
      const loan = k === 'Debt',
        v = state.Plans[k];
      const info = v
        ? loan
          ? (v.Kind === 'fixed' ? '等额本息' : '等额本金') + ' · 已推算 ' + state.Impact.Parts.length + ' 期'
          : 'Husband + Wife · 3 个月'
        : locked
          ? '已归档'
          : '设置计划';
      const action =
        locked && !v ? 'edit:' + catalog.findIndex((a) => a.Code === plans.codes[k]) : 'plan:' + k;
      return `<button data-do="${action}" class="between plan"><span class="flex"><span class="iconbox ${loan ? '' : 'teal'}">${icon(loan ? 'house' : 'shield', 21)}</span>
      <span><b>${loan ? '房贷余额' : '公积金及养老金'}</b><small>${info}</small></span></span>
      <span class="flex"><span class="num">${money(value(k))}<small>${loan ? '本金减少 ' + money(state.Impact.Principal) : validBase ? '余额变化 ' + delta(value(k) - prev(k)) : '本季缴存 ' + money(state.Impact.Contribution)}</small></span>${icon('right', 15)}</span></button>`;
    };
    const n = pending().length;
    const bankInfo = !d
      ? '与银行理财合计 ' + money(value('Bank'))
      : hidden
        ? '档案已隐藏'
        : d.Due +
          ' · ' +
          (d.Mode === 'pending'
            ? state.Impact.Due
              ? '待选择去向'
              : '已设置提醒'
            : plans.modes[d.Mode] + ' · 利息 ' + money(state.Impact.Gain));
    return `<div class="stack"><section class="panel pad">
      <div class="between section-head"><h2>估值与到期${n ? '<span class="counter">' + n + ' 项待确认</span>' : ''}</h2>${button('detail', '资产明细 ' + icon('right', 13), 'link')}</div>
      <div class="pair">${card('House')}${card('Car')}</div>
      <div class="maturity between"><div class="flex"><span class="iconbox gold">${icon('bank', 22)}</span><div><h3>定期存款到期 ${d ? money(d.Principal) : ''}</h3>
      <small>${bankInfo}</small></div></div>
      ${button(locked && !d ? 'edit:2' : 'plan:Bank', locked ? '查看详情' : !d ? '设置到期' : d.Mode === 'pending' ? '选择去向' : '更改去向', 'use')}</div>
      </section>
      <section class="panel pad"><div class="between section-head"><h2>按计划更新</h2><small>已保存的计划计入本季余额</small></div>
      ${plan('Debt')}${plan('Fund')}</section></div>`;
  }
  function summary(net, debt, eye) {
    const contours = Array.from(
      { length: 24 },
      (_, i) => `<path d="M${358 + i * 6} -25 C${150 + i * 7} 37 ${435 - i * 3} 132 ${137 + i * 9} 240"/>`,
    ).join('');
    return `<section class="panel night">
      <svg class="contour" viewBox="0 0 375 220" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#c5c9ff" opacity=".19" stroke-width=".8">${contours}</g></svg>
      <div class="between"><span class="flex">家庭净资产 ${eye}</span><span class="mini">${state.Frozen ? '已归档' : '快照草稿'}</span></div>
      <div class="hero-num money" aria-live="polite">${money(net).replace('¥', '<span>¥</span>')}</div>
      <div class="flex"><small>${validBase ? '较 ' + baseName : '首次记录'}</small><b>${validBase ? delta(net - baseline) : ''}</b></div>
      <div class="stats"><div><small>总资产</small><b>${money(net + debt)}</b></div><div><small>总负债</small><b>${money(debt)}</b></div></div></section>`;
  }
  function factors(net, detailed = false) {
    const n = state.Changes,
      x = state.Impact;
    const head = `<div class="between section-head"><h2>净资产变化</h2>${detailed ? '<small>' + baseName + ' → ' + period + '</small>' : button('analysis', '查看分析 ' + icon('right', 13), 'link')}</div>`;
    if (!validBase || state.Legacy)
      return (
        '<section class="panel pad">' +
        head +
        '<p class="muted">' +
        (state.Legacy ? '旧快照没有保存计算依据。' : '首次记录作为基准，下季开始分析变化。') +
        '</p></section>'
      );
    const items = [
      ['收支结余', n.Surplus, '实收工资和其他收入减去日常及专项支出，扣除计划中已标记的重复流水。'],
      ['投资损益', n.Investment, '股票市值变化减净转入，另计到期利息 ' + money(x.Gain) + '。'],
      ['公积金缴存', n.Contributions, '含个人和单位缴存。'],
      ['房贷利息', n.LoanInterest, '归还本金 ' + money(x.Principal) + '，资产与负债同步减少。'],
      ['房产估值变化', n.House, '本次房产余额减上次余额。', 'House'],
      ['车辆估值变化', n.Car, '本次车辆余额减上次余额。', 'Car'],
      ['现金校准', n.Calibration, '实际活期余额减系统推算值。'],
      ['其他余额变化', n.Other, '包括手动调整的存款、公积金、黄金和负债。'],
    ];
    const max = Math.max(1, ...items.map((x) => Math.abs(x[1])));
    const bars = items
      .filter((item, i) => i < 6 || item[1])
      .map(
        ([
          label,
          num,
          why,
          k,
        ]) => `<div class="bar"><div class="between"><span>${label}</span><b>${pending().includes(plans.codes[k]) ? '<small>待确认</small>' : delta(num)}</b></div>
      <div class="rail"><i class="${num < 0 ? 'minus' : ''}" style="width:${hidden ? 0 : (100 * Math.abs(num)) / max}%"></i></div>${detailed && !hidden ? '<small>' + why + '</small>' : ''}</div>`,
      )
      .join('');
    return `<section class="panel pad ${detailed ? 'detail' : ''}">${head}${bars}
      <div class="conclusion">${hidden ? '金额已隐藏' : (pending().length ? '未确认的估值与到期收益暂不计入。' : '') + '剔除房车估值变化后，净资产变化 ' + delta(net - baseline - n.House - n.Car) + '。'}</div>
      ${detailed ? line('本期净变化', delta(net - baseline), 'summary-link') : ''}</section>`;
  }
  function analysis(net) {
    const x = state.Impact,
      p = state.Plans;
    const items = [
      ['房贷本金', x.Principal, '可用资金与房贷本金同步减少。'],
      [
        '定期本金转入活期',
        p.Bank?.Mode === 'cash' ? p.Bank.Principal : 0,
        '定期减少、现金增加，只有利息计入收益。',
      ],
      ['公积金提取', p.Fund?.Draw || 0, '提取额从公积金转入活期。'],
      ['股票净转入', sum(state.Transfer), '投资损益已扣除净转入。'],
    ];
    return `<div class="stack">${risk.metrics()}${factors(net, true)}${
      state.Legacy
        ? ''
        : `<section class="panel pad"><h2>哪些变化不影响净资产？</h2>
      ${items.map(([name, n, why]) => `<details class="breakdown"><summary>${name}　${money(n)}</summary><p>${why}</p></details>`).join('')}</section>`
    }</div>`;
  }
  const risk = assetRisk({ app, money, delta, line, sum, rows, previous, total, getState: () => state });
  let disposeOCR;
  panel.addEventListener('close', () => {
    if (!panel.open) {
      disposeOCR?.();
      disposeOCR = null;
    }
  });
  function render() {
    const data = rows(),
      net = total(data),
      debt = sum(data.map((v, i) => (catalog[i].Group === 'liability' ? sum(v) : 0))),
      locked = state.Frozen;
    document
      .querySelectorAll('#asset-page nav button')
      .forEach((b) => b.classList.toggle('active', b.dataset.do === tab));
    const eye = button('eye', icon(hidden ? 'hide' : 'eye', 19), 'eye').replace(
      '<button',
      '<button aria-label="' + (hidden ? '显示金额' : '隐藏金额') + '"',
    );
    if (tab === 'privacy') {
      app.innerHTML =
        '<div class="between title"><h1>隐私记录</h1>' +
        button('home', '返回总览') +
        '</div>' +
        document.querySelector('#market-audit').innerHTML;
      return;
    }
    if (tab === 'history') {
      app.innerHTML = `<div class="between title"><div class="flex"><h1>历史快照</h1>${eye}</div>${button('home', '返回总览')}</div>
 <section class="panel trans"><div class="between"><h2>已确认的季度</h2><small>家庭净资产</small></div>

 ${
   [...history]
     .reverse()
     .map(([q, v]) =>
       button(
         'goto:' + q,
         `<span>${q}</span><span class="flex">${money(v)} ${icon('right')}</span>`,
         'history-row between',
       ),
     )
     .join('') || '<p class="hint">暂无已确认的季度快照。</p>'
 }</section>`;
      return;
    }
    app.innerHTML = `<div class="between title"><div class="flex"><h1>${{ home: '家庭资产', detail: '资产明细', analysis: '变化分析' }[tab]}</h1><span class="period">
 ${button('goto:' + next(-1), '◀', 'small')} ${period} ${button('goto:' + next(1), '▶', 'small')}</span></div>
 <div class="actions">${locked ? button('history', '历史快照') + button('view', '查看快照', 'btn primary') : button('import', icon('import') + '导入账单') + (ready() ? '' : button('view', '预览快照')) + button('quick', (ready() ? (state.Closed ? '确认快照' : '查看草稿') : '快速更新') + icon('arrow'), 'btn primary')}</div></div>
 ${
   tab === 'detail'
     ? `<section class="hero">${landscape}
 <div class="flex">家庭净资产 ${eye}<span class="chip">${locked ? '已确认' : '快照草稿'}</span></div>
 <div class="money">${money(net).replace('¥', '<span>¥</span>')}</div>
 <div class="flex totals"><div><small>总资产</small><strong>${money(net + debt)}</strong></div><div><small>总负债</small><strong>${money(debt)}</strong></div><div><small>${validBase ? '较 ' + baseName + ' 变化' : '净资产变化'}</small><strong>${validBase ? delta(net - baseline) : '—'}</strong></div></div></section>`
     : ''
 }

 ${!locked && state.ReviewBasis ? '<p class="note hint">已有更新的历史快照。当前计划仍使用原草稿中的基数，请在资产明细中核对。</p>' : ''}
 ${state.Legacy ? '<p class="note hint">历史快照仅保留家庭合计，个人份额未分配。</p>' : ''}
 ${!locked && !validBase ? `<div class="note hint inline">${state.Opening.some(Boolean) ? '已设置期初活期余额。' : '尚无更早的快照，请设置期初活期余额。'}其他资产可在明细中补齐。${button('opening', '设置期初余额', 'link')}</div>` : ''}
 ${!locked && validBase && state.Base !== next(-1) ? `<p class="note hint">上季没有快照。自 ${state.Base} 末起汇总已确认流水，未归档季度的手动调整不计入，请核对余额。</p>` : ''}
 ${!locked && state.Flows.Pending ? `<p class="note hint">${state.Flows.Pending} 笔待审核流水尚未计入，确认后将重新推算现金。 <a href="/transactions?period=${period}&type=quarterly">查看流水</a></p>` : ''}
 ${
   tab === 'detail'
     ? `<div class="columns">${table(data)}<aside>${progress()}${chart(net)}</aside></div>`
     : `<div class="layout">${tab === 'analysis' ? analysis(net) : updates()}<aside class="stack">${summary(net, debt, eye)}${tab === 'analysis' ? risk.scenario(hidden) : progress() + factors(net)}</aside></div>`
 }`;
    risk.update(true);
  }
  function notify(message) {
    clearTimeout(toastTimer);
    const toast = document.querySelector('#notice');
    toast.textContent = message;
    toastTimer = setTimeout(() => (toast.textContent = ''), 3300);
  }
  function modal(title, body, confirm, submit, back = '') {
    document.querySelector('#notice').textContent = '';
    disposeOCR?.();
    disposeOCR = null;
    panel.innerHTML = `<form autocomplete="off"><div class="between"><h2 id="dialogTitle">${title}</h2>${button('close', icon('close'), 'close').replace('<button', '<button aria-label="关闭"')}</div>
 ${body}<div class="err" role="alert"></div>
 <div class="actions">${back || button('close', confirm ? '取消' : '关闭')}${confirm ? `<button type="submit" class="btn primary">${confirm}</button>` : ''}</div></form>`;
    const form = panel.querySelector('form');
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!submit) return;
      if (form.querySelector('.ocr[open]')) {
        form.querySelector('.err').textContent = '请先确认填入截图金额，或取消识别后手填。';
        return;
      }
      const controls = form.querySelectorAll('button:enabled');
      controls.forEach((b) => (b.disabled = true));
      try {
        await submit(form);
      } catch (err) {
        form.querySelector('.err').textContent = err.message;
      } finally {
        controls.forEach((b) => (b.disabled = false));
      }
    };
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
    panel.querySelector('.close').focus({ preventScroll: true });
  }
  function finish(msg) {
    panel.close();
    render();
    notify(msg);
  }
  function inputs(values) {
    return `<div class="grid">${people.map((person, i) => `<label>${person}（元）<input name="amount${i}" inputmode="decimal" maxlength="14" required value="${(values[i] < 0 ? '-' : '') + format(values[i]).replaceAll(',', '')}"></label>`).join('')}</div>`;
  }
  function amounts(form, signed = false) {
    return people.map((person, i) => {
      const s = form.elements['amount' + i].value.trim();
      if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(s) || (!signed && s.startsWith('-')))
        throw Error(person + ' 金额无效，请最多保留两位小数。');
      const [whole, part = ''] = s.split('.');
      return Number(whole) * 100 + (s.startsWith('-') ? -1 : 1) * Number(part.padEnd(2, '0'));
    });
  }
  function live(calc, signed = false) {
    const form = panel.querySelector('form');
    form.oninput = () => {
      const el = form.querySelector('div.note');
      form.querySelector('.err').textContent = '';
      try {
        el.innerHTML = calc(amounts(form, signed));
      } catch (err) {
        el.textContent = err.message;
      }
    };
    form.oninput();
  }
  function quick() {
    if (pending().length) plans.edit(state, planKey(pending()[0]), true);
    else if (!checked(0)) edit(0, true);
    else if (!checked(1)) edit(1, true);
    else review();
  }
  function edit(i, wizard = false, backToPlan = '') {
    const { Name: name, Code: code } = catalog[i],
      key = planKey(code);
    const planned = key && state.Plans[key];
    const adjust = planned && ['Bank', 'Debt', 'Fund'].includes(key) && !state.Frozen;
    const v = adjust ? state.Manual[code] || previous[i] : rows()[i];
    if (state.Frozen) {
      modal(
        name,
        `<p>${period} 已确认 · 只读</p><div class="box">${v[2] ? line('未分配', money(v[2])) : people.map((p, j) => line(p, money(v[j]))).join('')}${line('家庭合计', money(sum(v)), 'sum')}</div>`,
      );
      return;
    }
    const heading = wizard ? (i ? '2 / 3　更新股票市值' : '1 / 3　核对现金余额') : name;
    const carry = validBase && !previous[i][2] ? button('carry:' + i, '沿用上次', 'link') : '';
    let top = '',
      extra = '';
    if (i === 0) {
      const f = state.Flows;
      const flowsTable = [
        [baseName + '活期余额', state.Opening],
        ['已到账工资', state.Salary],
        ['其他收入', f.Income],
        ...[
          ['微信日常支出', f.Wechat],
          ['支付宝日常支出', f.Alipay],
          ['其他日常支出', f.Other],
          ['专项支出', f.Special],
          ['转入投资资产', state.Transfer],
        ].map(([k, a]) => [k, a.map((x) => -x)]),
        ['房贷活期扣款', state.Impact.Payments.map((x) => -x)],
        ['公积金提取', state.Impact.Withdrawals],
        ['到期转入', state.Impact.Receipts],
        ['预计余额', state.Estimate],
      ];
      top = `<p>含活期、余额宝和零钱通。仅扣已确认的支出。已勾选计入流水的计划不重复调整活期。缺失或部分重复的收支请用实际余额校准。</p>
 <div class="box"><div class="between"><b>现金变化</b>${button('salary', '工资计划 ' + icon('right', 13), 'link')}</div>
 ${flowsTable.map(([label, values], k) => line(label, k > 0 && k < flowsTable.length - 1 ? delta(sum(values)) : money(sum(values)), k === flowsTable.length - 1 ? 'sum' : '')).join('')}
 ${sum(f.Credit) ? `<small>已识别信用消费 ${money(sum(f.Credit))}，未扣活期。</small>` : ''}
 <details><summary class="small" style="cursor:pointer">查看两人明细</summary>
 ${people.map((p, j) => `<div class="sum">${p}</div>` + flowsTable.map(([label, a]) => line(label, money(a[j]))).join('')).join('')}</details></div>
 <div class="inline">${validBase ? '' : button('opening', '设置期初余额', 'link')}${button('transfer', '填写投资净转入', 'link')}</div>
 <div class="between"><b>实际活期余额</b>${state.Estimate[2] ? '' : button('estimated', '填入推算值', 'link')}</div>`;
    } else if (i === 1) {
      top = `<p>填写两人的股票和基金总市值，无需填写账户或持仓。投资损益按市值变化扣除净转入计算。</p>
 <div class="box">${line(baseName + '市值', money(sum(previous[1])))}${line('投资净转入', money(sum(state.Transfer)))}</div>
 <div class="inline">${button('transfer', '填写投资净转入', 'link')}${carry}</div>`;
      extra = `<details ${state.Overseas ? 'open' : ''}><summary>海外权益明细（选填）</summary><label>上述总额中包含的家庭海外权益（元）<input name="overseas" inputmode="decimal" value="${format(state.Overseas).replaceAll(',', '')}"></label></details>`;
    } else
      top = `<p>填写两人各自的份额，共同持有的部分请勿重复填写。</p>
 <div class="between">${baseName}合计 ${money(sum(previous[i]))}${carry}</div>`;
    if (state.Markets?.[code]?.Adopted) top += '<p class="note">手填份额将替换已采用的成交估值。</p>';
    if (key && !backToPlan)
      top +=
        (adjust
          ? '<p class="note">以下为计划执行前的余额。保存后会重新计算计划。当前季末余额 ' +
            money(value(key)) +
            '。</p>'
          : planned
            ? '<p class="note">手动填写份额将替换本季估值档案。</p>'
            : '') + button('plan:' + key, plans.titles[key] + ' ' + icon('right', 14), 'link');
    if (backToPlan) top += '<p class="note">请填写计划执行前的两人余额。保存后返回计划设置。</p>';
    if (v[2]) top += '<p>旧快照中有 ' + money(v[2]) + ' 未分配。请填写两人的完整余额以替换家庭合计。</p>';
    modal(
      heading,
      top +
        inputs(v[2] ? [0, 0] : v) +
        extra +
        (i <= 2 ? assetOCR.markup : '') +
        '<div class="note" aria-live="polite"></div>',
      wizard ? '保存并继续' : '确认更新',
      async (form) => {
        const amountsPair = amounts(form);
        const overseas = form.elements.overseas?.value.trim() || '0';
        if (!/^\d{1,11}(\.\d{1,2})?$/.test(overseas)) throw Error('海外权益金额无效');
        const [whole, part = ''] = overseas.split('.');
        await save('balance', {
          code,
          amounts: amountsPair,
          overseas: Number(whole) * 100 + Number(part.padEnd(2, '0')),
        });
        if (backToPlan) plans.edit(state, backToPlan);
        else if (wizard) quick();
        else finish(name + '已保存到草稿');
      },
      wizard && i === 1 ? button('first', '上一步') : '',
    );
    if (i <= 2) disposeOCR = assetOCR.mount(panel, i === 2 ? state.Plans.Bank : null, state.Impact);
    if (v[2]) panel.querySelectorAll('input[name^=amount]').forEach((el) => (el.value = ''));
    live((a) => {
      const value = sum(a);
      if (i === 0)
        return (
          '家庭合计 ' +
          money(value) +
          '　校准差额 ' +
          delta(value - sum(state.Estimate)) +
          '<br>差额只调整余额，不计入消费。'
        );
      if (i === 1 && validBase)
        return (
          '家庭合计 ' + money(value) + '　投资损益 ' + delta(value - sum(previous[i]) - sum(state.Transfer))
        );
      return '家庭合计 ' + money(value) + (validBase ? '　较上次 ' + delta(value - sum(previous[i])) : '');
    });
  }
  function setup(action) {
    const fromStock = panel.querySelector('input[name=overseas]') !== null;
    const opening = action === 'opening',
      back = panel.open,
      wizard = panel.querySelector('h2')?.textContent.includes(' / 3');
    const text = opening
      ? '录入季度开始时的两人活期总额，含余额宝和零钱通。'
      : '填写未计入收支的投资净转入。转入为正，转回为负。修改后需重新核对现金和股票。';
    modal(
      opening ? '设置期初活期余额' : '投资净转入',
      '<p>' + text + '</p>' + inputs(opening ? state.Opening : state.Transfer) + '<div class="note"></div>',
      '保存',
      async (form) => {
        await save(action, { amounts: amounts(form, !opening) });
        if (back && wizard) quick();
        else if (back) edit(fromStock ? 1 : 0);
        else finish('已重新推算余额');
      },
    );
    live((a) => '家庭合计 ' + money(sum(a)), !opening);
  }
  function salary() {
    if (state.Legacy) {
      notify('历史快照没有保存工资计划');
      return;
    }
    const back = panel.open,
      wizard = back && panel.querySelector('h2').textContent.includes('1 / 3');
    const matched = state.Flows.Matched;
    const body = `<p>填写税后月薪，勾选已到账月份。已确认的工资流水优先，计划金额仅用于资产推算，不另记收入流水。</p>
 ${inputs(state.Pay)}
 <div class="box">
 <div class="planline"><small>月份</small>${people.map((p) => '<b>' + p + '</b>').join('')}</div>
 ${matched.map((row, m) => `<div class="planline"><span>${firstMonth + m} 月</span>${row.map((n, i) => (n ? `<small>${money(n)} 已匹配</small>` : `<label><input aria-label="${people[i]} ${firstMonth + m} 月到账" type="checkbox" name="paid${m}${i}" ${state.Paid[m][i] ? 'checked' : ''}>已到账</label>`)).join('')}</div>`).join('')}</div>
 <div class="note"></div><p>${state.Frozen ? '已确认的季度不可修改。' : '月薪会带入下一季度，到账状态逐季确认。'}</p>`;
    function paid(form) {
      return matched.map((row, m) => row.map((n, i) => !n && form.elements['paid' + m + i].checked));
    }
    modal('工资计划', body, state.Frozen ? '' : '保存计划', async (form) => {
      await save('salary', { amounts: amounts(form), paid: paid(form) });
      if (back) edit(0, wizard);
      else finish('已保存本季计划，现金余额已重算');
    });
    panel.querySelectorAll('input').forEach((input) => (input.disabled = state.Frozen));
    live((a) => {
      const flags = paid(panel.querySelector('form'));
      const value = sum(matched.map((row, m) => sum(row.map((n, i) => n || (flags[m][i] ? a[i] : 0)))));
      return '本季计入现金的工资合计　' + money(value);
    });
  }
  function review() {
    const data = rows(),
      locked = state.Frozen;
    const incomplete = !locked && !ready();
    const canArchive = !locked && state.Closed;
    modal(
      locked ? '季度快照 · ' + period : incomplete ? '季度快照预览' : '3 / 3　核对季度快照',
      `<p>${locked ? '已确认的快照仅供查看。' : incomplete ? '尚有项目待核对。未采用的推算值不计入快照。' : canArchive ? '请核对 ' + period + ' 季末余额，归档后将锁定。' : '当季尚未结束，已保存草稿。季度结束后可归档。'}</p>
 ${!locked && state.Flows.Pending ? `<p class="down">尚有 ${state.Flows.Pending} 笔待审核流水未计入，归档后补录不会改写本季快照。</p>` : ''}
 <div class="box">${data.map((v, i) => line(catalog[i].Name + (locked ? '' : '　' + status(i)), money(sum(v) * (catalog[i].Group === 'liability' ? -1 : 1)))).join('')}
 ${line('家庭净资产', money(total(data)), 'sum')}</div>
 ${state.Legacy ? '' : `<div class="note">现金校准差额　${delta(sum(data[0]) - sum(state.Estimate))}${validBase ? '<br>投资损益　' + delta(state.Changes.Investment) : ''}</div>`}`,
      incomplete ? '继续核对' : canArchive ? '确认并归档' : '',
      async () => {
        if (incomplete) return quick();
        await save('archive');
        finish(period + ' 快照已归档');
      },
      locked ? '' : (incomplete ? '' : button('second', '上一步')) + button('close', '返回总览'),
    );
  }
  function setValues(values) {
    const form = panel.querySelector('form');
    values
      .slice(0, 2)
      .forEach(
        (n, i) => (form.elements['amount' + i].value = (n < 0 ? '-' : '') + format(n).replaceAll(',', '')),
      );
    form.oninput();
  }
  document.querySelector('#asset-page').addEventListener('click', (e) => {
    const target = e.target.closest('[data-do]');
    if (!target || target.disabled) return;
    const [action, n] = target.dataset.do.split(':');
    if (
      hidden &&
      !['home', 'detail', 'analysis', 'history', 'privacy', 'member', 'eye', 'close', 'tip'].includes(action)
    ) {
      notify('金额已隐藏，请先点击眼睛图标显示金额');
      return;
    }
    switch (action) {
      case 'home':
      case 'detail':
      case 'analysis':
      case 'privacy':
      case 'history':
        tab = action;
        render();
        break;
      case 'member':
        member = Number(n);
        render();
        break;
      case 'eye':
        hidden = !hidden;
        render();
        break;
      case 'close':
        panel.close();
        break;
      case 'quick':
        quick();
        break;
      case 'first':
        edit(0, true);
        break;
      case 'second':
        edit(1, true);
        break;
      case 'basis':
        edit(
          catalog.findIndex((a) => a.Code === plans.codes[n]),
          false,
          n,
        );
        break;
      case 'market':
        assetMarket({ panel, modal, request, save, finish, money, delta, line, plans }, state, n);
        break;
      case 'revertMarket':
        modal('撤销成交估值', '<p>恢复采用前的估值方式，保留本季样本。</p>', '确认撤销', async () => {
          await save('revertMarket', { code: plans.codes[n] });
          finish('已撤销成交估值');
        });
        break;
      case 'plan':
        plans.edit(state, n);
        break;
      case 'undo':
      case 'use':
      case 'remove': {
        const code = plans.codes[n];
        const perform = async () => {
          if (action === 'use') await save('plan', { code, plans: { [n]: state.Plans[n] } });
          else await save(action, { code });
          finish(plans.titles[n] + (action === 'use' ? '已采用' : action === 'undo' ? '已撤销' : '已移除'));
        };
        if (action === 'remove')
          modal(
            '移除' + plans.titles[n],
            '<p>本季将恢复计划执行前的余额。已归档的快照不受影响。</p>',
            '确认移除',
            perform,
          );
        else {
          target.disabled = true;
          perform().catch((err) => {
            target.disabled = false;
            notify(err.message);
          });
        }
        break;
      }
      case 'edit':
        edit(Number(n));
        break;
      case 'estimated':
        setValues(state.Estimate);
        break;
      case 'carry':
        setValues(previous[Number(n)]);
        break;
      case 'salary':
        salary();
        break;
      case 'import':
        location.assign('/imports');
        break;
      case 'view':
        review();
        break;
      case 'opening':
      case 'transfer':
        setup(action);
        break;
      case 'goto':
        gotoQuarter(n);
        break;
    }
  });
  for (const event of ['pointerover', 'focusin', 'click']) {
    app.addEventListener(event, (e) => {
      const tip = e.target.closest('[data-tip]');
      if (tip) document.querySelector('#point').textContent = tip.dataset.tip;
    });
  }
  render();
})();
