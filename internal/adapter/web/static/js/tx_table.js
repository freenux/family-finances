// Alpine 组件：流水列表的排序 / 筛选 / 汇总 / 就地编辑 + 周期切换。
// 首屏通过 SSR 嵌入的 #data-transactions / #data-categories bootstrap，
// 周期切换时 GET /api/transactions 刷新 rows。依赖 period_utils.js。
function txTable() {
  const pageSize = 25;
  const collator = new Intl.Collator('zh-CN');
  let pendingRequest;
  const txData = JSON.parse(document.getElementById('data-transactions').textContent || '[]');
  const catData = JSON.parse(document.getElementById('data-categories').textContent || '[]');
  const ruleEl = document.getElementById('data-rule');
  const ruleData = ruleEl ? JSON.parse(ruleEl.textContent || 'null') : null;
  const specialEl = document.getElementById('data-specials');
  const specialData = specialEl ? JSON.parse(specialEl.textContent || '[]') : [];

  const specialNameById = {};
  for (const s of specialData) specialNameById[s.id] = s.name;

  // 按一级分组组装二级科目，给下拉用
  const groups = [];
  const groupIndex = {};
  for (const c of catData) {
    if (c.level === 1) {
      const g = { groupId: c.id, groupName: c.name, items: [] };
      groupIndex[c.id] = g;
      groups.push(g);
    }
  }
  for (const c of catData) {
    if (c.level === 2 && groupIndex[c.parent_id]) {
      groupIndex[c.parent_id].items.push(c);
    }
  }

  const catNameById = {};
  for (const c of catData) catNameById[c.id] = c.name;

  // 筛选器默认值的唯一来源：初始 state 与「清空筛选」共用。
  // 每次都返回新数组——sourceFilter 这些是 x-model 直接改的引用，共享一份会串味。
  const defaultFilters = () => ({
    keyword: '',
    directionFilter: 'all',
    memberFilter: '',
    sourceFilter: ['alipay', 'wechat', 'manual', 'csv'],
    accountFilter: ['husband', 'wife'],
    // 三个状态默认全勾上。早先默认藏起 excluded，结果是导入时被规则自动判成
    // 转账的那批行用户根本看不见，也就无从纠正一笔被误判的学费。现在它有名有姓
    // （挂在「资金往来」科目下）且淡显，露出来比藏起来有用。
    statusFilter: ['pending_review', 'confirmed', 'excluded'],
    categoryFilter: '',
    specialFilter: '',
  });

  return {
    rows: txData,
    rowsHaveRaw: true,
    rawRows: null,
    filtered: [],
    totals: { income: 0, expense: 0, net: 0, excludedCount: 0 },
    page: 1,
    groupedCategories: groups,
    catNameById,
    specials: specialData,
    specialNameById,

    // 周期状态
    granularity: 'month',
    periodKey:   '',
    account:     'family',
    loading:     false,
    errorMsg:    '',
    activeRule:  ruleData,
    applyingRule: false,

    // 批量归入专项
    batchSpecialID: '',
    batching: false,

    ...defaultFilters(),

    sortKey: 'occurred_at',
    sortDir: 'desc',

    init() {
      const el = this.$el;
      this.granularity = granularityFromPeriodType(el.dataset.initialGranularity || 'monthly');
      this.periodKey = el.dataset.initialPeriod || defaultPeriodKey(this.granularity);
      this.account = el.dataset.initialAccount || 'family';
      // 顶部账户与「账户」复选框保持一致：family 展开成两项都勾，单个账户只勾那一项
      // （SSR 那批 rows 本来就已经按 account 过滤过了，这里只是让复选框 UI 别看着对不上）。
      this.accountFilter = this.account === 'family' ? ['husband', 'wife'] : [this.account];
      this.$watch(
        '[keyword, directionFilter, memberFilter, sourceFilter, accountFilter, statusFilter, ' +
        'categoryFilter, specialFilter, activeRule, sortKey, sortDir]',
        () => { this.page = 1; },
      );
      this.$watch('keyword', (keyword) => {
        if (keyword.trim() && !this.rowsHaveRaw && !this.loading) this.fetchTransactions(true);
      });

      if (this.activeRule) {
        // 从「分类规则」页应用规则跳转过来（?rule_id=...）：按规则本身预筛，
        // 其余筛选保持 defaultFilters() 的默认值
        this.keyword = this.activeRule.pattern || '';
        return;
      }

      // 从仪表盘「双击科目 / 双击柱子」跳转过来：按 URL 参数预设筛选状态。
      // member 目前仪表盘还不会传，但先支持上，以后仪表盘加了成员维度直接能用。
      const q = new URLSearchParams(window.location.search);
      const dir = q.get('direction');
      if (dir === 'income' || dir === 'expense') this.directionFilter = dir;
      if (q.has('category')) this.categoryFilter = q.get('category');
      if (q.has('special'))  this.specialFilter = q.get('special');
      if (q.has('member'))   this.memberFilter = q.get('member');
    },

    setGranularity(g) {
      if (this.granularity === g) return;
      this.granularity = g;
      this.periodKey = defaultPeriodKey(g);
      this.fetchTransactions();
    },

    shiftPeriod(delta) {
      const next = shiftPeriodKey(this.granularity, this.periodKey, delta);
      if (!next) return;
      this.periodKey = next;
      this.fetchTransactions();
    },

    // apiParams 后端 /api/transactions 认得的参数，只有这几个
    apiParams() {
      const q = new URLSearchParams({
        type:    periodTypeFromGranularity(this.granularity),
        period:  this.periodKey,
        account: this.account,
      });
      if (this.activeRule) q.set('rule_id', this.activeRule.id);
      return q;
    },

    // syncURL 把当前视图完整写回地址栏。除了后端参数，还要带上 direction / category /
    // special / member 这几个纯前端的穿透筛选（init() 读的就是它们）——否则从仪表盘穿透
    // 过来再点一次「上一期」，URL 就只剩周期，刷新或把链接发给别人时筛选全部回默认。
    syncURL() {
      const q = this.apiParams();
      if (this.directionFilter !== 'all') q.set('direction', this.directionFilter);
      if (this.categoryFilter) q.set('category', this.categoryFilter);
      if (this.specialFilter)  q.set('special',  this.specialFilter);
      if (this.memberFilter)   q.set('member',   this.memberFilter);
      const s = q.toString();
      window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : ''));
    },

    async fetchTransactions(rawOnly = false) {
      pendingRequest?.abort();
      const request = new AbortController();
      pendingRequest = request;
      this.loading = true;
      this.errorMsg = '';
      const q = this.apiParams();
      const compact = !rawOnly && this.granularity === 'year' && !this.activeRule && !this.keyword.trim();
      if (rawOnly) q.set('detail', 'raw');
      else if (compact) q.set('detail', 'compact');
      if (!rawOnly) this.syncURL();
      try {
        const r = await fetch('/api/transactions?' + q.toString(), { signal: request.signal });
        if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()));
        const data = await r.json();
        if (pendingRequest !== request) return;
        if (rawOnly) {
          this.rawRows = data.raw_rows;
          this.rowsHaveRaw = true;
          return;
        }
        this.page = 1;
        this.rawRows = null;
        this.rowsHaveRaw = !compact;
        this.rows = data.transactions || [];
        // 输入可能发生在年度请求发出之后。
        if (compact && this.keyword.trim()) return this.fetchTransactions(true);
      } catch (e) {
        if (pendingRequest === request) this.errorMsg = e.message;
      } finally {
        if (pendingRequest === request) this.loading = false;
      }
    },

    updateResults() {
      const filtered = this.filterTransactions();
      this.filtered = filtered;
      this.totals = this.sumTransactions(filtered);
    },

    filterTransactions() {
      const kw = this.keyword.trim().toLowerCase();
      const dir = this.directionFilter;
      const sources = new Set(this.sourceFilter);
      const accounts = new Set(this.accountFilter);
      const statuses = new Set(this.statusFilter);
      const catFilter = this.categoryFilter;
      const specialFilter = this.specialFilter;

      const memberFilter = this.memberFilter;
      const rule = this.activeRule;
      const rawRows = this.rawRows;
      const out = this.rows.filter((t) => {
        if (dir !== 'all' && t.direction !== dir) return false;
        if (memberFilter === '__none__') {
          if (t.member) return false;
        } else if (memberFilter && t.member !== memberFilter) {
          return false;
        }
        // csv:<模板名> 归并到 'csv' 复选项
        const srcKey = t.source && t.source.startsWith('csv:') ? 'csv' : t.source;
        if (!sources.has(srcKey)) return false;
        if (t.account && !accounts.has(t.account)) return false;
        if (!statuses.has(t.status)) return false;
        if (catFilter === '__none__') {
          if (t.category_id) return false;
        } else if (catFilter && t.category_id !== catFilter) {
          return false;
        }
        if (specialFilter === '__none__') {
          if (t.special_id) return false;
        } else if (specialFilter === '__any__') {
          if (!t.special_id) return false;
        } else if (specialFilter && t.special_id !== specialFilter) {
          return false;
        }
        if (kw) {
          const hay = (
            (t.counterparty || '') + ' ' +
            (t.description || '') + ' ' +
            (t.note || '') + ' ' +
            (t.raw_row || rawRows?.[t.id] || '')
          ).toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        if (rule && !this.matchesRule(t, rule)) return false;
        return true;
      });

      const key = this.sortKey;
      // 接口已按日期倒序返回流水，同一天的流水也保留原有顺序。
      if (key === 'occurred_at' && this.sortDir === 'desc') return out;
      const sign = this.sortDir === 'asc' ? 1 : -1;
      out.sort((a, b) => {
        let av = a[key], bv = b[key];
        if (key === 'category_id') {
          av = catNameById[av] || '';
          bv = catNameById[bv] || '';
        } else if (key === 'special_id') {
          av = specialNameById[av] || '';
          bv = specialNameById[bv] || '';
        }
        if (av == null) av = '';
        if (bv == null) bv = '';
        if (typeof av === 'number' && typeof bv === 'number') {
          return (av - bv) * sign;
        }
        return collator.compare(String(av), String(bv)) * sign;
      });
      return out;
    },

    get memberOptions() {
      const set = new Set();
      for (const t of this.rows) if (t.member) set.add(t.member);
      return [...set].sort(collator.compare);
    },

    sumTransactions(filtered) {
      // 只累计「已入账」。不计收支的行（转账/借还款/报销垫付/误记）不进合计，
      // 否则一笔提现会被算成支出，这里的数字跟仪表盘、现金流表对不上——
      // 后端所有聚合 SQL 都是 status='confirmed' 才算。
      // 待核对的行也不算：它还没定科目，本来就没进报表。
      let income = 0, expense = 0, excludedCount = 0;
      for (const t of filtered) {
        if (t.status === 'excluded') { excludedCount++; continue; }
        if (t.status !== 'confirmed') continue;
        if (t.direction === 'income') income += t.amount_fen;
        else expense += t.amount_fen;
      }
      return { income, expense, net: income - expense, excludedCount };
    },

    get pageCount() {
      return Math.max(1, Math.ceil(this.filtered.length / pageSize));
    },

    get resultsReady() {
      return !this.loading && (this.rowsHaveRaw || !this.keyword.trim());
    },

    get currentPage() {
      return Math.min(this.page, this.pageCount);
    },

    get pageStart() {
      return (this.currentPage - 1) * pageSize;
    },

    get visibleRows() {
      return this.filtered.slice(this.pageStart, this.pageStart + pageSize);
    },

    goToPage(value) {
      const page = Math.trunc(Number(value));
      if (Number.isFinite(page)) this.page = Math.max(1, Math.min(page, this.pageCount));
      return this.currentPage;
    },

    sortBy(key) {
      if (this.sortKey === key) {
        this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        this.sortKey = key;
        this.sortDir = 'desc';
      }
    },

    sortIcon(key) {
      if (this.sortKey !== key) return '↕';
      return this.sortDir === 'asc' ? '↑' : '↓';
    },

    sourceLabel(s) {
      if (s && s.startsWith('csv:')) return 'CSV·' + s.slice(4);
      return { alipay: '支付宝', wechat: '微信', manual: '手填' }[s] || s;
    },

    fmtYuan(fen) {
      const sign = fen < 0 ? '-' : '';
      fen = Math.abs(fen);
      const yuan = Math.floor(fen / 100);
      const cents = fen % 100;
      const s = yuan.toLocaleString('en-US');
      return `${sign}${s}.${String(cents).padStart(2, '0')}`;
    },

    resetFilters() {
      Object.assign(this, defaultFilters());
      this.activeRule = null;
      // 筛选清空了，URL 里的 rule_id / 穿透参数也要一起清掉，否则一刷新又被捡回来
      this.syncURL();
    },

    ruleLabel() {
      if (!this.activeRule) return '';
      const field = {
        any: '任意字段',
        counterparty: '交易对方',
        description: '商品说明',
        platform_category: '平台分类',
      }[this.activeRule.field] || '任意字段';
      const kind = this.activeRule.pattern_type === 'exact' ? '等于' : '包含';
      return `${field} ${kind}「${this.activeRule.pattern}」`;
    },

    matchesRule(t, rule) {
      const pattern = String(rule.pattern || '').trim().toLowerCase();
      if (!pattern) return false;
      const values = this.ruleFieldValues(t, rule.field);
      return values.some((value) => {
        value = String(value || '').toLowerCase();
        if (rule.pattern_type === 'exact') return value === pattern;
        return value.includes(pattern);
      });
    },

    ruleFieldValues(t, field) {
      if (field === 'counterparty') return [t.counterparty];
      if (field === 'description') return [t.description];
      if (field === 'platform_category') return [t.platform_category];
      return [t.counterparty, t.description, t.platform_category, t.note, t.raw_row];
    },

    // statusAfterCategory 镜像后端 PATCH /api/transactions/{id} 的副作用
    // （handler.go，判据是 domain.IsTransferCategory）：指定分类即转「已入账」，
    // 但往来科目反过来落「不计收支」——它们不构成收支。
    // 这是前后端两份实现，改一处必须改另一处，否则乐观更新会跟服务端的真实结果打架。
    statusAfterCategory(categoryID, current) {
      if (!categoryID) return current;
      return categoryID.startsWith('transfer.') ? 'excluded' : 'confirmed';
    },

    get ruleApplyTargets() {
      if (!this.activeRule || !this.activeRule.category_id) return [];
      const categoryID = this.activeRule.category_id;
      const settled = this.statusAfterCategory(categoryID, null);
      return this.filtered.filter((t) => !(t.category_id === categoryID && t.status === settled));
    },

    async applyRule() {
      const targets = [...this.ruleApplyTargets];
      if (!this.activeRule || targets.length === 0 || this.applyingRule) return;
      this.applyingRule = true;
      const categoryID = this.activeRule.category_id;
      let okCount = 0;
      try {
        for (const t of targets) {
          const prevCategory = t.category_id;
          const prevStatus = t.status;
          t.category_id = categoryID;
          t.status = this.statusAfterCategory(categoryID, prevStatus);
          const ok = await this._patch(t.id, { category_id: categoryID });
          if (!ok) {
            t.category_id = prevCategory;
            t.status = prevStatus;
            break;
          }
          okCount++;
        }
        if (okCount > 0) alert(`已应用 ${okCount} 条流水。`);
      } finally {
        this.applyingRule = false;
      }
    },

    async patchCategory(t, value) {
      const prev = t.category_id;
      const prevStatus = t.status;
      t.category_id = value;
      t.status = this.statusAfterCategory(value, prevStatus);
      const ok = await this._patch(t.id, { category_id: value });
      if (!ok) {
        t.category_id = prev;
        t.status = prevStatus;
      }
    },

    async patchNote(t, value) {
      if (value === t.note) return;
      const prev = t.note;
      t.note = value;
      const ok = await this._patch(t.id, { note: value });
      if (!ok) t.note = prev;
    },

    async patchStatus(t, value) {
      const prev = t.status;
      t.status = value;
      const ok = await this._patch(t.id, { status: value });
      if (!ok) t.status = prev;
    },

    async patchMember(t, value) {
      value = value.trim();
      if (value === t.member) return;
      const prev = t.member;
      t.member = value;
      const ok = await this._patch(t.id, { member: value });
      if (!ok) t.member = prev;
    },

    async patchAccount(t, value) {
      const prev = t.account;
      t.account = value;
      const ok = await this._patch(t.id, { account: value });
      if (!ok) t.account = prev;
    },

    // patchSpecial 行内改专项（收 <select> 元素本身，因为 __new__ 分支要写回它的值）。
    // 选到「＋ 新建专项…」就跳去 /specials 建，跳转前必须把下拉复位到这条流水的真实归属：
    // t.special_id 压根没变，Alpine 的 :selected 不会重算，浏览器后退（含 bfcache）回来时
    // 下拉会停在「＋ 新建专项…」，界面就在声称这条流水属于一个还不存在的专项。
    async patchSpecial(t, el) {
      const value = el.value;
      if (value === '__new__') {
        el.value = t.special_id || '';
        window.location.href = '/specials';
        return;
      }
      if (value === t.special_id) return;
      const prev = t.special_id;
      t.special_id = value;
      const ok = await this._patch(t.id, { special_id: value });
      if (!ok) t.special_id = prev;
    },

    // applyBatchSpecial 把当前筛选出的流水一次归入（或移出）某个专项。
    // 走 PATCH /api/transactions/batch，失败整体回滚本地状态。
    async applyBatchSpecial() {
      if (this.batching || !this.batchSpecialID) return;
      const targets = this.filtered.filter(
        (t) => t.special_id !== (this.batchSpecialID === '__clear__' ? '' : this.batchSpecialID),
      );
      if (targets.length === 0) {
        alert('当前筛选的流水已经是该专项，无需处理。');
        return;
      }
      const specialID = this.batchSpecialID === '__clear__' ? '' : this.batchSpecialID;
      const label = specialID ? (this.specialNameById[specialID] || specialID) : '日常';
      if (!confirm(`把 ${targets.length} 条流水归入「${label}」？`)) return;

      this.batching = true;
      const prev = targets.map((t) => t.special_id);
      targets.forEach((t) => { t.special_id = specialID; });
      try {
        const r = await fetch('/api/transactions/batch', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: targets.map((t) => t.id), special_id: specialID }),
        });
        if (!r.ok) {
          targets.forEach((t, i) => { t.special_id = prev[i]; });
          alert('批量归类失败：' + (await r.text()));
          return;
        }
        const data = await r.json();
        alert(`已归类 ${data.updated} 条流水。`);
      } catch (e) {
        targets.forEach((t, i) => { t.special_id = prev[i]; });
        alert('批量归类失败：' + e.message);
      } finally {
        this.batching = false;
      }
    },

    async _patch(id, body) {
      try {
        const r = await fetch(`/api/transactions/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!r.ok) {
          alert('保存失败：' + (await r.text()));
          return false;
        }
        return true;
      } catch (e) {
        alert('保存失败：' + e.message);
        return false;
      }
    },
  };
}
