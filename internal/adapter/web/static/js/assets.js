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
    historyPage = false,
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

  async function save(action, payload = {}) {
    const response = await fetch('/api/assets/' + period, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, version: state.Version, ...payload }),
    });
    if (!response.ok) throw Error((await response.text()).slice(0, 160));
    state = await response.json();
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
    if (checked(i)) return '<span class="chip ok">已核对</span>';
    return i < 2
      ? `<span class="chip wait">${i ? '待更新' : '待核对'}</span>`
      : '<span class="chip old">' + (validBase ? '沿用上次' : '未填写') + '</span>';
  }
  function table(data) {
    return `<section class="panel"><div class="between panelhead"><h2>资产明细</h2><div class="tabs" aria-label="明细范围">
 ${['家庭', 'Husband', 'Wife'].map((s, i) => `<button data-do="member:${i - 1}" class="${member === i - 1 ? 'on' : ''}" aria-pressed="${member === i - 1}">${s}</button>`).join('')}</div></div>
 <table><thead><tr><th>资产科目</th><th>本季金额</th><th>较上次</th><th>状态</th><th></th></tr></thead><tbody>
 ${catalog
   .map(({ Name: name, Code: code }, i) => {
     const [id, color, tint] = styles[code] || ['card', '#64748d', '#edf1f7'];
     const unallocated = member >= 0 && data[i][2] !== 0;
     const change =
       !validBase || unallocated || (member >= 0 && previous[i][2])
         ? '—'
         : delta(picked(data[i]) - picked(previous[i]));
     return `<tr data-do="edit:${i}"><td><button class="rowtitle" type="button"><span class="tile" style="--color:${color};--tint:${tint}">${icon(id, 19)}</span>${name}</button></td>
 <td>${unallocated ? '未分配' : money(picked(data[i]))}<span class="mobileDiff" style="display:none">${change}</span></td><td>${change}</td>
 <td>${status(i)}</td><td>${icon('right', 15)}</td></tr>`;
   })
   .join('')}</tbody></table></section>`;
  }
  function progress() {
    const n = [0, 1].filter(checked).length;
    return `<section class="panel trans"><div class="between"><h2>季度核对</h2><span class="count">${state.Frozen ? '已归档' : n + ' / 2'}</span></div>
 <div class="progress"><i style="width:${n * 50}%"></i></div>
 <p>${state.Frozen ? '快照已锁定，可在历史快照中查看。' : n === 2 ? (state.Closed ? '两项均已完成，请确认季度快照。' : '核对已完成，季度结束后可归档。') : '请核对现金和股票，其他科目可在明细中修改。'}</p>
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
  function render() {
    const data = rows(),
      net = total(data),
      debt = sum(data.map((v, i) => (catalog[i].Group === 'liability' ? sum(v) : 0))),
      locked = state.Frozen;
    document
      .querySelectorAll('#asset-page nav button')
      .forEach((b) => b.classList.toggle('active', b.dataset.do === (historyPage ? 'history' : 'home')));
    const eye = button('eye', icon(hidden ? 'hide' : 'eye', 19), 'eye').replace(
      '<button',
      '<button aria-label="' + (hidden ? '显示金额' : '隐藏金额') + '"',
    );
    if (historyPage) {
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
    app.innerHTML = `<div class="between title"><div class="flex"><h1>家庭资产</h1><span class="period">
 ${button('goto:' + next(-1), '◀', 'small')} ${period} ${button('goto:' + next(1), '▶', 'small')}</span></div>
 <div class="actions">${locked ? button('history', '历史快照') + button('view', '查看快照', 'btn primary') : button('import', icon('import') + '导入账单') + button('quick', (checked(0) && checked(1) ? (state.Closed ? '确认快照' : '查看草稿') : '快速更新') + icon('arrow'), 'btn primary')}</div></div>
 <section class="hero">${landscape}
 <div class="flex">家庭净资产 ${eye}<span class="chip">${locked ? '已确认' : '快照草稿'}</span></div>
 <div class="money">${money(net).replace('¥', '<span>¥</span>')}</div>
 <div class="flex totals"><div><small>总资产</small><strong>${money(net + debt)}</strong></div><div><small>总负债</small><strong>${money(debt)}</strong></div><div><small>${validBase ? '较 ' + baseName + ' 变化' : '净资产变化'}</small><strong>${validBase ? delta(net - baseline) : '—'}</strong></div></div></section>

 ${state.Legacy ? '<p class="note hint">历史快照仅保留家庭合计，个人份额未分配。</p>' : ''}
 ${!locked && !validBase ? `<div class="note hint inline">${state.Opening.some(Boolean) ? '已设置期初活期余额。' : '尚无更早的快照，请设置期初活期余额。'}其他资产可在明细中补齐。${button('opening', '设置期初余额', 'link')}</div>` : ''}
 ${!locked && validBase && state.Base !== next(-1) ? `<p class="note hint">上季没有快照。自 ${state.Base} 末起汇总已确认流水，未归档季度的手动调整不计入，请核对余额。</p>` : ''}
 ${!locked && state.Flows.Pending ? `<p class="note hint">${state.Flows.Pending} 笔待审核流水尚未计入，确认后将重新推算现金。 <a href="/transactions?period=${period}&type=quarterly">查看流水</a></p>` : ''}
 <div class="columns">${table(data)}<aside>${progress()}${chart(net)}</aside></div>`;
  }
  function notify(message) {
    clearTimeout(toastTimer);
    const toast = document.querySelector('#notice');
    toast.textContent = message;
    toastTimer = setTimeout(() => (toast.textContent = ''), 3300);
  }
  function modal(title, body, confirm, submit, back = '') {
    document.querySelector('#notice').textContent = '';
    panel.innerHTML = `<form autocomplete="off"><div class="between"><h2 id="dialogTitle">${title}</h2>${button('close', icon('close'), 'close').replace('<button', '<button aria-label="关闭"')}</div>
 ${body}<div class="err" role="alert"></div>
 <div class="actions">${back || button('close', confirm ? '取消' : '关闭')}${confirm ? `<button type="submit" class="btn primary">${confirm}</button>` : ''}</div></form>`;
    const form = panel.querySelector('form');
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!submit) return;
      const controls = form.querySelectorAll('button');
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
      const el = form.querySelector('.note');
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
    if (!checked(0)) edit(0, true);
    else if (!checked(1)) edit(1, true);
    else review();
  }
  function edit(i, wizard = false) {
    const { Name: name, Code: code } = catalog[i],
      v = rows()[i];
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
        ['预计余额', state.Estimate],
      ];
      top = `<p>含活期、余额宝和零钱通。仅扣已确认的支出。早期账单的信用消费、未记录的还款等，请用实际余额校准。</p>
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
    if (v[2]) top += '<p>旧快照中有 ' + money(v[2]) + ' 未分配。请填写两人的完整余额以替换家庭合计。</p>';
    modal(
      heading,
      top + inputs(v[2] ? [0, 0] : v) + extra + '<div class="note" aria-live="polite"></div>',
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
        if (wizard) quick();
        else finish(name + '已保存到草稿');
      },
      wizard && i === 1 ? button('first', '上一步') : '',
    );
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
    if (!locked && (!checked(0) || !checked(1))) return quick();
    const canArchive = !locked && state.Closed;
    modal(
      locked ? '季度快照 · ' + period : '3 / 3　核对季度快照',
      `<p>${locked ? '已确认的快照仅供查看。' : canArchive ? '请核对 ' + period + ' 季末余额，归档后将锁定。' : '当季尚未结束，已保存草稿。季度结束后可归档。'}</p>
 ${!locked && state.Flows.Pending ? `<p class="down">尚有 ${state.Flows.Pending} 笔待审核流水未计入，归档后补录不会改写本季快照。</p>` : ''}
 <div class="box">${data.map((v, i) => line(catalog[i].Name + (locked ? '' : '　' + status(i)), money(sum(v)))).join('')}
 ${line('家庭净资产', money(total(data)), 'sum')}</div>
 ${state.Legacy ? '' : `<div class="note">现金校准差额　${delta(sum(data[0]) - sum(state.Estimate))}${validBase ? '<br>投资损益　' + delta(sum(data[1]) - sum(previous[1]) - sum(state.Transfer)) : ''}</div>`}`,
      canArchive ? '确认并归档' : '',
      async () => {
        await save('archive');
        finish(period + ' 快照已归档');
      },
      locked ? '' : button('second', '上一步') + button('close', '返回总览'),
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
      ['edit', 'opening', 'transfer', 'goto', 'view', 'salary', 'quick', 'import'].includes(action)
    ) {
      notify('金额已隐藏，请先点击眼睛图标显示金额');
      return;
    }
    switch (action) {
      case 'home':
      case 'history':
        historyPage = action === 'history';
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
