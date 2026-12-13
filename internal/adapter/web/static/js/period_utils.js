// 共享的周期工具函数，供仪表盘/流水/统计三个页面的 Alpine 组件使用。

// defaultPeriodKey 返回给定粒度「上一个完整周期」的 key：当期还没走完，数字有误导性
// （环比/同比都会失真），所以三个页面的默认周期统一取上一期，而不是当期。
// 复用 shiftPeriodKey(-1) 而不是另写一套"减一"算法，避免两处进位逻辑各写一份、日后改跑偏。
function defaultPeriodKey(granularity) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const q = Math.floor((m - 1) / 3) + 1;
  const currentKey = { month: y + '-' + String(m).padStart(2, '0'), quarter: y + 'Q' + q, year: String(y) }[granularity];
  if (currentKey === undefined) return '';
  return shiftPeriodKey(granularity, currentKey, -1) || '';
}

// 给定粒度 + periodKey，返回偏移后的 key；-1 = 上期
function shiftPeriodKey(granularity, key, delta) {
  if (granularity === 'year') {
    const y = parseInt(key, 10) + delta;
    return y >= 1 && y <= 9999 ? String(y) : null;
  }
  if (granularity === 'quarter') {
    const m = /^(\d{1,4})Q([1-4])$/.exec(key);
    if (!m) return null;
    let y = parseInt(m[1], 10);
    let q = parseInt(m[2], 10) + delta;
    while (q > 4) { q -= 4; y += 1; }
    while (q < 1) { q += 4; y -= 1; }
    return y >= 1 && y <= 9999 ? y + 'Q' + q : null;
  }
  if (granularity === 'month') {
    const m = /^(\d{1,4})-(\d{1,2})$/.exec(key);
    if (!m) return null;
    let y = parseInt(m[1], 10);
    let mo = parseInt(m[2], 10) + delta;
    while (mo > 12) { mo -= 12; y += 1; }
    while (mo < 1)  { mo += 12; y -= 1; }
    return y >= 1 && y <= 9999 ? monthPeriodKey(y, mo) : null;
  }
  return null;
}

function monthPeriodKey(year, month) {
  return String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0');
}

function periodPicker() {
  return {
    draftKind: 'month',
    draftYear: '',
    draftQuarter: 1,
    draftMonth: 1,

    openPicker(kind, key) {
      const [year, slot = 1] = key.split(/[Q-]/).map(Number);
      this.draftKind = kind;
      this.draftYear = year;
      this.draftMonth = kind === 'quarter' ? (slot - 1) * 3 + 1 : slot;
      this.draftQuarter = Math.ceil(this.draftMonth / 3);
      this.$refs.periodDialog.showModal();
    },

    draftPeriodKey() {
      if (this.draftKind === 'month') return monthPeriodKey(this.draftYear, this.draftMonth);
      if (this.draftKind === 'quarter') return this.draftYear + 'Q' + this.draftQuarter;
      return String(this.draftYear);
    },
  };
}

// 把后端的 Period.Type（'monthly'/'quarterly'/'annual'）映射到前端 granularity（'month'/'quarter'/'year'）
function granularityFromPeriodType(t) {
  switch (t) {
    case 'monthly':   return 'month';
    case 'quarterly': return 'quarter';
    case 'annual':    return 'year';
  }
  return 'month';
}

// 反向映射：前端 granularity → 后端 type query 参数
function periodTypeFromGranularity(g) {
  switch (g) {
    case 'month':   return 'monthly';
    case 'quarter': return 'quarterly';
    case 'year':    return 'annual';
  }
  return 'monthly';
}
