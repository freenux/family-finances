// 表单只提交原始样本。预览和采用由同一个季度用例计算。
function assetMarket({ panel, modal, request, save, finish, money, delta, line, plans }, state, key) {
  const code = plans.codes[key],
    house = key === 'House',
    book = state.Markets?.[code],
    prior = book?.Adopted;
  const fixed = (n) =>
    n
      ? String(n)
          .padStart(3, '0')
          .replace(/(\d\d)$/, '.$1')
      : '';
  const end = new Date(Date.UTC(Number(state.Period.slice(0, 4)), Number(state.Period.at(-1)) * 3, 0));
  const date = end.toISOString().slice(0, 10),
    cutoff = new Date(end - 90 * 86400000).toISOString().slice(0, 10);
  const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  const basis = prior
    ? `<details class="breakdown"><summary>已采用 ${money(prior.Price)} · 查看确认依据</summary>
 ${line('成交中位数', money(prior.Median) + (house ? '/㎡ × ' + fixed(prior.Area) + ' ㎡' : ''))}
 ${prior.Samples.map((r) => line(r.Date + ' ' + escape(r.Memo), money(r.Price))).join('')}</details>`
    : '';
  const intro = `<p>未配置外部行情源。手录成交样本仅保存在本季。以 ${date} 为准，挂牌和超过 90 天的样本不参与估值。</p>
 <div class="box">${line('当前快照', money(plans.amount(state, key)))}${!house && state.Plans.Car ? line('按档案折旧', money(state.Impact.Car)) : ''}${basis}</div>`;
  const title = (house ? '房产' : '车辆') + '行情比对';
  const priceLabel = house ? '单价（元/㎡）' : '成交价（元）';
  if (state.Frozen) {
    modal(
      title,
      intro +
        '<h3>已归档 · 只读</h3>' +
        (book?.Samples || [])
          .map(
            (r) =>
              `<div class="box">${line(r.Date, money(r.Price) + (house ? '/㎡' : ''))}<small>${r.Listing ? '挂牌' : r.Selected ? '已选成交' : '未选成交'} · ${escape(r.Memo)}</small></div>`,
          )
          .join(''),
    );
    return;
  }
  modal(
    title,
    intro +
      (house
        ? `<label>建筑面积（㎡）<input name="area" inputmode="decimal" value="${fixed(book?.Area || state.Plans.House?.Area)}"></label>`
        : '') +
      '<div id="samples"></div><div class="between"><button class="link" type="button" id="add-sample">＋ 添加样本</button><button class="btn" id="compare" type="button">预览估值</button></div><div id="comparison" aria-live="polite"></div>',
    '仅保存样本',
    async () => {
      await save('samples', payload());
      finish('样本已保存，快照金额未变');
    },
  );
  const form = panel.querySelector('form'),
    list = form.querySelector('#samples'),
    result = form.querySelector('#comparison'),
    err = form.querySelector('.err');
  function payload() {
    return {
      code,
      area: form.elements.area?.value || '',
      samples: [...list.children].map((row) => {
        const [selected, listing, day, price, memo] = row.querySelectorAll('input');
        return {
          selected: selected.checked,
          listing: listing.checked,
          date: day.value,
          price: price.value,
          memo: memo.value,
        };
      }),
    };
  }
  let generation = 0;
  function refresh() {
    generation++;
    err.textContent = '';
    result.replaceChildren();
    let count = 0;
    for (const row of list.children) {
      const [sel, listing, day, price] = row.querySelectorAll('input');
      const reason = !day.value
        ? '缺少日期'
        : day.value > date
          ? '晚于季末'
          : day.value < cutoff
            ? '超过 90 天'
            : listing.checked
              ? '挂牌不计入'
              : !sel.checked
                ? '未选择'
                : !price.value
                  ? '待填价格'
                  : '计入';
      row.querySelector('small').textContent = reason;
      if (reason === '计入') count++;
    }
    form.querySelector('#compare').disabled = count < 2;
    form.querySelector('#add-sample').disabled = list.children.length >= 30;
    if (count < 2) result.textContent = '请至少选择两笔有效成交。';
  }
  function add(r = { Date: date, Selected: true, Memo: '' }) {
    const row = document.createElement('div');
    row.className = 'box sample';
    row.innerHTML = `<div class="between"><label class="plan-check"><input type="checkbox" ${r.Selected ? 'checked' : ''}>选择</label><label class="plan-check"><input type="checkbox" ${r.Listing ? 'checked' : ''}>挂牌</label><button class="link" type="button">删除</button></div>
  <div class="grid"><label>日期<input type="date" max="${date}" required value="${escape(r.Date)}"></label><label>${priceLabel}<input inputmode="decimal" required value="${fixed(r.Price)}"></label></div>
  <label>备注（选填）<input maxlength="80" value="${escape(r.Memo)}"></label><small></small>`;
    row.querySelector('button').onclick = () => {
      row.remove();
      refresh();
    };
    list.append(row);
    refresh();
  }
  form.oninput = refresh;
  form.querySelector('#add-sample').onclick = () => add();
  if (book?.Samples?.length) book.Samples.forEach(add);
  else {
    add();
    add();
  }
  form.querySelector('#compare').onclick = async () => {
    const id = ++generation,
      data = payload();
    result.textContent = '正在比对…';
    try {
      const { Comparison: v } = await request('samples', { ...data, preview: true });
      if (id !== generation || !form.isConnected) return;
      if (!v) throw Error('至少需要两笔有效成交');
      result.innerHTML = `<div class="box">${line(v.Samples.length + ' 笔成交中位数', money(v.Median) + (house ? '/㎡' : ''))}
   ${line('参考估值', money(v.Price), 'sum')}${line('较当前快照', delta(v.Difference))}
   ${!house && state.Plans.Car ? line('较折旧估值', delta(v.DepreciationDifference)) : ''}
   <p>${v.Shares[2] ? '保留家庭合计，个人页显示未分配。' : '沿用采用前的份额比例，尾差归 Husband。'} </p>
   ${v.Shares[2] ? '' : line('Husband', money(v.Shares[0])) + line('Wife', money(v.Shares[1]))}
   <button type="button" class="btn primary" id="adopt">确认采用估值</button></div>`;
      result.querySelector('#adopt').onclick = async () => {
        if (id !== generation) return;
        const controls = [...form.elements].filter((x) => !x.disabled);
        controls.forEach((x) => (x.disabled = true));
        try {
          await save('adopt', data);
          finish('成交估值已写入本季草稿');
        } catch (e) {
          err.textContent = e.message;
        } finally {
          controls.forEach((x) => (x.disabled = false));
        }
      };
      result.scrollIntoView({ block: 'nearest' });
    } catch (e) {
      if (id === generation) result.textContent = e.message;
    }
  };
}
