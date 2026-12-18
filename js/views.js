/* 视图渲染：header / nav / 概览 / 记账 / 统计 / 明细 / 设置 / 弹层 */
(function (ZH) {
    'use strict';
    var U = ZH.util, S = ZH.store;

    function ico(n) {
        var p = {
            home: 'M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
            chat: 'M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H8l-4 4V5a1 1 0 0 1 1-1z',
            chart: 'M4 20h16M7 16V9m5 7V5m5 11v-4',
            list: 'M4 6h16M4 12h16M4 18h16',
            gear: 'M12 15.5A3.5 3.5 0 1 0 12 8.5a3.5 3.5 0 0 0 0 7zM19.4 13a7.9 7.9 0 0 0 0-2l2-1.6-2-3.4-2.4 1a8 8 0 0 0-1.7-1L14.9 3h-3.8l-.4 2.6a8 8 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.9 7.9 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a8 8 0 0 0 1.7 1l.4 2.6h3.8l.4-2.6a8 8 0 0 0 1.7-1l2.4 1 2-3.4z',
            plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18'
        }[n] || '';
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + p + '"/></svg>';
    }

    function render() {
        var st = ZH.state;
        if (!st.ledger) { renderNoLedger(); return; }
        renderHeader(); renderNav();
        var main = U.$('#main');
        if (st.view === 'overview') main.innerHTML = viewOverview();
        else if (st.view === 'record') { main.innerHTML = ZH.chat.chatListView(); ZH.chat.mountChat(); }
        else if (st.view === 'stats') main.innerHTML = viewStats();
        else if (st.view === 'detail') main.innerHTML = viewDetail();
        else if (st.view === 'settings') main.innerHTML = viewSettings();
    }

    function renderNoLedger() {
        U.$('#hdr').innerHTML = '<div class="h-left"></div><div class="h-mid">一句话账本</div><div class="h-right"></div>';
        U.$('#nav').innerHTML = '';
        U.$('#main').innerHTML =
            '<div class="empty"><div style="font-size:40px">📒</div><p>还没有账本</p></div>' +
            '<div class="pad">' +
            '<button class="btn primary" style="width:100%;margin-bottom:10px" data-act="newLedger">新建账本</button>' +
            '<button class="btn" style="width:100%" data-act="importLedgerBtn">导入账本</button>' +
            '</div>';
    }

    function renderHeader() {
        var st = ZH.state;
        var t = { overview: '概览', record: '记账', stats: '统计', detail: '明细', settings: '设置' }[st.view] || '';
        var left = '';
        if (st.view === 'overview') {
            left = '<button class="btn" data-act="switchLedger" style="max-width:40vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + U.esc(st.ledger.header.name) + ' ▾</button>';
        }
        U.$('#hdr').innerHTML = '<div class="h-left">' + left + '</div><div class="h-mid">' + t + '</div><div class="h-right"></div>';
    }

    function renderNav() {
        var st = ZH.state;
        var items = [['overview', '概览', 'home'], ['record', '记账', 'chat'], ['stats', '统计', 'chart'], ['detail', '明细', 'list'], ['settings', '设置', 'gear']];
        U.$('#nav').innerHTML = items.map(function (it) {
            return '<button data-act="nav" data-view="' + it[0] + '" class="' + (st.view === it[0] ? 'on' : '') + '">' + ico(it[2]) + '<span>' + it[1] + '</span></button>';
        }).join('');
    }

    function monthKey(d) { return d.slice(0, 7); }

    function viewOverview() {
        var st = ZH.state, S = ZH.store;
        var cur = U.todayStr().slice(0, 7), inc = 0, exp = 0;
        st.ledger.records.forEach(function (r) {
            if (monthKey(r.date) !== cur) return;
            if (r.type === '收入') inc += r.amount; else exp += r.amount;
        });
        var bal = inc - exp;
        var goal = st.ledger.header.savingGoal;
        var lastExp = st.currentId ? S.Store.get(S.K.lastExport(st.currentId), null) : null;
        var days = lastExp ? Math.floor((Date.now() - lastExp) / 86400000) : null;
        var h = '';
        h += '<div class="card">' +
            '<div class="between"><span class="sub">' + cur.replace('-', '年') + '月</span>' +
            '<button class="btn" data-act="editLedger">编辑账本</button></div>' +
            '<div class="grid3" style="margin-top:10px">' +
            '<div><div class="big' + (exp < 0 ? ' refund' : '') + '">' + U.fmt(Math.abs(exp)) + '</div><div class="sub">' + (exp < 0 ? '净退款' : '支出') + '</div></div>' +
            '<div><div class="big">' + U.fmt(inc) + '</div><div class="sub">收入</div></div>' +
            '<div><div class="big ' + (bal >= 0 ? 'income' : 'expense') + '">' + U.fmt(bal) + '</div><div class="sub">结余</div></div>' +
            '</div></div>';
        h += '<div class="card"><div class="between"><span>本月储蓄目标</span><span class="sub">' + (goal && goal.amount ? U.fmt(goal.amount) + '/' + (goal.period === 'year' ? '年' : '月') : '未设置') + '</span></div>';
        if (goal && goal.amount) {
            var pct = Math.max(0, Math.min(100, Math.round((bal / goal.amount) * 100)));
            h += '<div class="progress" style="margin-top:8px"><i style="width:' + pct + '%"></i></div><div class="sub" style="margin-top:4px">已完成 ' + pct + '%</div>';
        }
        h += '<div style="margin-top:10px"><button class="btn" data-act="editGoal">设置储蓄目标</button></div></div>';
        if (days !== null && days > 10) {
            h += '<div class="card warn-card">距上次导出：' + days + ' 天，建议<a href="javascript:void(0)" data-act="exportFull">导出备份</a>。</div>';
        }
        return h;
    }

    /* ---------- 统计 ---------- */
    function pad2(n) { return n < 10 ? '0' + n : '' + n; }
    function dateStr(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
    function parseDate(s) { var p = String(s).split('-'); return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1); }
    function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
    function addMonths(d, n) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }
    function weekStart(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 6) % 7)); }

    var STAT_RANGES = [['month', '本月'], ['lastMonth', '上月'], ['3m', '近3月'], ['year', '近1年'], ['all', '全部']];
    var STAT_RANGE_LABEL = { month: '本月', lastMonth: '上月', '3m': '近3月', year: '近1年', all: '全部' };
    var STAT_GRAN_LABEL = { day: '按日', week: '按周', month: '按月', year: '按年' };

    function statRangeBounds(range) {
        var today = parseDate(U.todayStr()), start = null, end = today;
        if (range === 'month') start = new Date(today.getFullYear(), today.getMonth(), 1);
        else if (range === 'lastMonth') {
            start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
            end = new Date(today.getFullYear(), today.getMonth(), 0);
        }
        else if (range === '3m') start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
        else if (range === 'year') start = new Date(today.getFullYear(), today.getMonth() - 11, 1);
        return { label: STAT_RANGE_LABEL[range] || '全部', start: start, end: range === 'all' ? null : end };
    }

    /* 过滤时间范围，并决定趋势图的聚合粒度 */
    function statCollect(range) {
        var st = ZH.state, meta = statRangeBounds(range);
        var startStr = meta.start ? dateStr(meta.start) : null;
        var endStr = meta.end ? dateStr(meta.end) : null;
        var records = st.ledger.records.filter(function (r) {
            if (startStr && r.date < startStr) return false;
            if (endStr && r.date > endStr) return false;
            return true;
        });
        /* 全部范围：以最早记录 ~ 今天为趋势图边界（有未来记录时延伸到最晚记录） */
        if (range === 'all' && records.length) {
            var dates = records.map(function (r) { return r.date; }).sort();
            var today = U.todayStr();
            startStr = dates[0];
            endStr = dates[dates.length - 1] > today ? dates[dates.length - 1] : today;
        }
        var gran = 'month';
        if (range === 'month' || range === 'lastMonth') gran = 'day';
        else if (range === '3m') gran = 'week';
        else if (range === 'year') gran = 'month';
        else if (startStr && endStr) {
            var days = Math.round((parseDate(endStr) - parseDate(startStr)) / 86400000);
            gran = days <= 62 ? 'day' : days <= 730 ? 'month' : 'year';
        }
        return { meta: meta, records: records, startStr: startStr, endStr: endStr, gran: gran };
    }

    function statBucketKeys(startStr, endStr, gran) {
        if (!startStr || !endStr) return [];
        var keys = [], d, end = parseDate(endStr);
        if (gran === 'day') {
            for (d = parseDate(startStr); d <= end; d = addDays(d, 1)) keys.push(dateStr(d));
        } else if (gran === 'week') {
            for (d = weekStart(parseDate(startStr)); d <= end; d = addDays(d, 7)) keys.push(dateStr(d));
        } else if (gran === 'month') {
            var sm = parseDate(startStr);
            for (d = new Date(sm.getFullYear(), sm.getMonth(), 1); d <= end; d = addMonths(d, 1)) keys.push(dateStr(d).slice(0, 7));
        } else {
            for (var y = parseDate(startStr).getFullYear(), ey = end.getFullYear(); y <= ey; y++) keys.push(String(y));
        }
        return keys;
    }

    function statBucketKey(date, gran) {
        if (gran === 'day') return date;
        if (gran === 'week') return dateStr(weekStart(parseDate(date)));
        if (gran === 'month') return date.slice(0, 7);
        return date.slice(0, 4);
    }

    function statBucketLabel(key, gran) {
        if (gran === 'year') return key;
        if (gran === 'month') return key.slice(2).replace('-', '/');
        return key.slice(5);
    }

    function statTrendData(ctx) {
        var keys = statBucketKeys(ctx.startStr, ctx.endStr, ctx.gran), buckets = {};
        keys.forEach(function (k) { buckets[k] = { inc: 0, exp: 0 }; });
        ctx.records.forEach(function (r) {
            var k = statBucketKey(r.date, ctx.gran);
            if (!buckets[k]) buckets[k] = { inc: 0, exp: 0 };
            if (r.type === '收入') buckets[k].inc += r.amount;
            else buckets[k].exp += r.amount;
        });
        return keys.map(function (k) {
            return { label: statBucketLabel(k, ctx.gran), inc: buckets[k].inc, exp: buckets[k].exp };
        });
    }

    function statCategoryData(records, type) {
        var map = {}, total = 0, positiveTotal = 0, refundTotal = 0, count = 0;
        records.forEach(function (r) {
            if (r.type !== type) return;
            if (!map[r.category]) map[r.category] = { label: r.category, value: 0, count: 0 };
            map[r.category].value += r.amount;
            map[r.category].count++;
            total += r.amount;
            if (r.amount < 0) refundTotal -= r.amount;
            else positiveTotal += r.amount;
            count++;
        });
        var segs = Object.keys(map).map(function (k) { return map[k]; });
        segs.sort(function (a, b) { return b.value - a.value; });
        return { segs: segs, total: total, positiveTotal: positiveTotal, refundTotal: refundTotal, count: count };
    }

    /* 一个收支栏目：汇总 + 单线趋势 + 饼图/分类横栏（点击展开该分类账目） */
    function statSection(ctx, type) {
        var st = ZH.state;
        var isExp = type === 'expense', typeName = isExp ? '支出' : '收入';
        var cls = isExp ? 'expense' : 'income';
        var data = statCategoryData(ctx.records, isExp ? '支出' : '收入');
        var h = '<div class="card stat-section">' +
            '<div class="between"><div class="stat-title"><b>' + typeName + '</b><span class="sub">共 ' + data.count + ' 笔</span></div>' +
            (isExp ? '<div class="stat-total"><span class="expense">' + U.fmt(data.positiveTotal) + '</span>' +
                (data.refundTotal > 0 ? '<span class="refund" title="退款冲减支出">−' + U.fmt(data.refundTotal) + '</span>' : '') + '</div>' :
                '<div class="stat-total ' + cls + '">' + U.fmt(data.total) + '</div>') + '</div>';
        if (!data.count) return h + '<div class="empty">该时间范围内暂无' + typeName + '记录</div></div>';

        h += '<div class="stat-trend">' + ZH.charts.lineChart(statTrendData(ctx), {
            height: 150,
            series: [{ key: isExp ? 'exp' : 'inc', color: isExp ? 'var(--expense)' : 'var(--income)', name: typeName }]
        }) + '</div>';

        /* 饼图只表示净额为正的分类；净退款分类仍在下方列表展示 */
        var segs = data.segs.filter(function (s) { return s.value > 0; });
        var pieTotal = segs.reduce(function (sum, s) { return sum + s.value; }, 0);
        var hasNegative = data.segs.some(function (s) { return s.value < 0; });
        var open = st.statOpen;
        var rows = data.segs.map(function (s, i) {
            var pct = pieTotal > 0 ? s.value / pieTotal * 100 : 0;
            var key = type + ':' + s.label;
            var isOpen = open === key;
            var color = s.value > 0 ? U.colorAt(i) : (s.value < 0 ? 'var(--accent)' : 'var(--sub)');
            var amountText = s.value < 0 ? (isExp ? '净退款 ' : '收入冲减 ') + U.fmt(Math.abs(s.value)) : U.fmt(s.value);
            var recordsHtml = '';
            if (isOpen) {
                var recs = ctx.records.filter(function (r) {
                    return r.type === (isExp ? '支出' : '收入') && r.category === s.label;
                });
                recs.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
                recordsHtml = '<div class="stat-records">' + recs.map(function (r) {
                    var idx = st.ledger.records.indexOf(r);
                    var kind = U.recordKind(r);
                    return '<div class="stat-rec" data-act="editRecord" data-idx="' + idx + '">' +
                        '<span class="sr-date">' + U.esc(r.date) + '</span>' +
                        '<span class="record-kind ' + kind + '">' + U.kindLabel(kind) + '</span>' +
                        '<span class="sr-note">' + U.esc(r.note || '—') + '</span>' +
                        '<span class="sr-amt ' + kind + '">' + U.fmt(Math.abs(r.amount)) + '</span>' +
                        '</div>';
                }).join('') + '</div>';
            }
            return '<div class="cat-item' + (isOpen ? ' open' : '') + '">' +
                '<div class="cat-row" data-act="statToggle" data-type="' + type + '" data-cat="' + U.esc(s.label) + '">' +
                '<div class="cat-line"><span class="cat-name"><i class="dot" style="background:' + color + '"></i>' + U.esc(s.label) + '</span>' +
                '<span class="cat-amount"><b' + (s.value < 0 ? ' class="refund"' : '') + '>' + amountText + '</b><span class="sub"> ' + (s.value > 0 ? pct.toFixed(1) + '% · ' : '') + s.count + '笔</span></span></div>' +
                (s.value > 0 ? '<div class="cat-bar"><i style="width:' + pct.toFixed(1) + '%;background:' + color + '"></i></div>' : '') +
                '</div>' + recordsHtml + '</div>';
        }).join('');

        h += '<div class="stat-cats">' +
            (pieTotal > 0 ? '<div class="stat-pie">' + ZH.charts.pieChart(segs, pieTotal, 168) +
                (isExp && hasNegative ? '<div class="sub">饼图不含净退款分类</div>' : '') + '</div>' : '') +
            '<div class="cat-list">' + (rows || '<div class="empty">暂无可展示的分类</div>') + '</div>' +
            '</div></div>';
        return h;
    }

    function viewStats() {
        var st = ZH.state;
        var range = STAT_RANGE_LABEL[st.statRange] ? st.statRange : 'month';
        var ctx = statCollect(range);
        var inc = 0, exp = 0;
        ctx.records.forEach(function (r) { if (r.type === '收入') inc += r.amount; else exp += r.amount; });
        var bal = inc - exp;
        var h = '<div class="card stat-overview">' +
            '<div class="tabs stat-tabs">' + STAT_RANGES.map(function (t) {
                return '<button class="' + (range === t[0] ? 'on' : '') + '" data-act="statRange" data-range="' + t[0] + '">' + t[1] + '</button>';
            }).join('') + '</div>' +
            '<div class="stat-range"><span class="sub">' +
            (ctx.startStr && ctx.endStr ? U.esc(ctx.startStr) + ' ~ ' + U.esc(ctx.endStr) : '全部记录') +
            ' · ' + (STAT_GRAN_LABEL[ctx.gran] || '') + '统计 · 共 ' + ctx.records.length + ' 笔</span></div>' +
            '<div class="grid3" style="margin-top:10px">' +
            '<div><div class="big ' + (exp < 0 ? 'refund' : 'expense') + '">' + U.fmt(Math.abs(exp)) + '</div><div class="sub">' + (exp < 0 ? '净退款' : '支出') + '</div></div>' +
            '<div><div class="big income">' + U.fmt(inc) + '</div><div class="sub">收入</div></div>' +
            '<div><div class="big ' + (bal >= 0 ? 'income' : 'expense') + '">' + U.fmt(bal) + '</div><div class="sub">结余</div></div>' +
            '</div></div>';
        h += '<div class="stat-sections">' + statSection(ctx, 'expense') + statSection(ctx, 'income') + '</div>';
        return h;
    }

    function viewDetail() {
        var st = ZH.state;
        var recs = st.ledger.records.slice();
        if (st.detailMonth) recs = recs.filter(function (r) { return r.date.slice(0, 7) === st.detailMonth; });
        if (st.detailQuery) {
            var q = st.detailQuery.toLowerCase();
            recs = recs.filter(function (r) {
                return (r.note || '').toLowerCase().indexOf(q) >= 0 || r.category.toLowerCase().indexOf(q) >= 0 || U.fmt(r.amount).indexOf(q) >= 0;
            });
        }
        recs.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
        var h = '';
        h += '<div class="pad"><input id="searchInput" placeholder="搜索备注 / 分类 / 金额" value="' + U.esc(st.detailQuery) + '"></div>';
        h += '<div class="pad" style="padding-top:0"><input id="monthInput" type="month" value="' + U.esc(st.detailMonth) + '"></div>';
        if (!recs.length) { h += '<div class="empty">没有匹配的记录</div>'; return h; }
        var lastDate = '';
        recs.forEach(function (r) {
            if (r.date !== lastDate) { h += '<div class="daysep">' + r.date + '</div>'; lastDate = r.date; }
            var idx = st.ledger.records.indexOf(r);
            var kind = U.recordKind(r);
            h += '<div class="rec" data-act="editRecord" data-idx="' + idx + '">' +
                '<div class="r-mid"><div><span class="record-kind ' + kind + '">' + U.kindLabel(kind) + '</span>' + U.esc(r.category) + '</div><div class="r-note">' + U.esc(r.note || '') + '</div></div>' +
                '<div class="r-amt ' + kind + '">' + U.fmt(Math.abs(r.amount)) + '</div>' +
                '</div>';
        });
        return h;
    }

    function viewSettings() {
        var st = ZH.state, s = st.settings;
        var h = '';
        h += '<div class="card"><b>AI 配置</b>' +
            '<label class="f">API Base URL</label><input id="set_base" value="' + U.esc(s.apiBaseUrl) + '">' +
            '<label class="f">API Key</label><input id="set_key" type="password" value="' + U.esc(s.apiKey) + '">' +
            '<label class="f">模型名</label><input id="set_model" value="' + U.esc(s.model) + '">' +
            '<div style="margin-top:12px"><button class="btn primary" data-act="saveAIConfig">保存</button></div></div>';
        h += '<div class="card"><b>外观</b><div class="sub" style="margin-top:6px">主题模式</div><div class="theme-opts">' +
            [['system', '跟随系统'], ['light', '日间'], ['dark', '夜间']].map(function (t) {
                return '<button class="btn' + ((s.theme || 'system') === t[0] ? ' on' : '') + '" data-act="setTheme" data-theme="' + t[0] + '">' + t[1] + '</button>';
            }).join('') + '</div></div>';
        h += '<div class="card"><b>分类设置</b><div class="row" style="margin-top:10px;flex-wrap:wrap">' +
            '<button class="btn" data-act="editCategories">编辑分类表</button>' +
            '<button class="btn" data-act="mergeCategory">合并分类</button>' +
            '<button class="btn" data-act="editUserRules">自定义分类规则</button>' +
            '</div>' +
            '<div style="margin-top:10px"><b class="sub">当前规则</b></div>' +
            (st.ledger.header.userRules.length ? st.ledger.header.userRules.map(function (r) { return '<div class="sub">• ' + U.esc(r.rule) + ' → ' + U.esc(r.category) + '</div>'; }).join('') : '<div class="sub">暂无</div>') +
            '</div>';
        h += '<div class="card"><b>数据与备份</b><div class="row" style="margin-top:10px;flex-wrap:wrap">' +
            '<button class="btn" data-act="exportFull">完整导出</button>' +
            '<button class="btn" data-act="openSplit">部分导出/拆分</button>' +
            '<button class="btn danger" data-act="deleteLedger" data-id="' + st.currentId + '">删除账本</button>' +
            '</div></div>';
        // 缓存管理卡片：总量 + 当前账本可用空间 + 其余账本 + 对话记录 + 配置与其它
        h += '<div class="card"><b>缓存管理</b>';
        var u = ZH.app.storageUsage();
        var totalPct = Math.max(0, Math.min(100, u.totalPct));
        var totalColor = (u.warnActive && u.totalPct >= u.warnPct) ? 'var(--danger)' : 'var(--accent)';
        // 总量行：已用 / 上限 及百分比
        h += '<div class="between" style="margin-top:8px"><span class="sub">总量</span>' +
            '<span class="sub">' + U.esc(S.fmtUnits(u.m.total)) + ' / ' + U.esc(S.fmtUnits(u.totalCap)) + '（' + u.totalPct.toFixed(1) + '%）</span></div>';
        h += '<div class="progress" style="margin-top:6px"><i style="width:' + totalPct + '%;background:' + totalColor + '"></i></div>';
        // 当前账本行：分母为实际允许使用容量（总量充足时即阈值，不足时被压缩），超用时转红
        if (u.ledgerUsed > 0) {
            var lp = Math.max(0, Math.min(100, u.ledgerPct));
            var lColor = u.ledgerUsed >= u.ledgerEffCap ? 'var(--danger)' : 'var(--accent)';
            h += '<div class="between" style="margin-top:10px"><span class="sub">当前账本</span>' +
                '<span class="sub">' + U.esc(S.fmtUnits(u.ledgerUsed)) + ' / ' + U.esc(S.fmtUnits(u.ledgerEffCap)) + '（' + u.ledgerPct.toFixed(1) + '%）</span></div>';
            h += '<div class="progress" style="margin-top:6px"><i style="width:' + lp + '%;background:' + lColor + '"></i></div>';
        }
        // 其余账本行：大小 / 总量上限（比率）
        var otherLedgers = u.m.groups.ledger - u.ledgerUsed;
        var otherPct = u.totalCap > 0 ? (otherLedgers / u.totalCap) * 100 : 0;
        h += '<div class="between" style="margin-top:6px"><span class="sub">其余账本</span>' +
            '<span class="sub">' + U.esc(S.fmtUnits(otherLedgers)) + ' / ' + U.esc(S.fmtUnits(u.totalCap)) + '（' + otherPct.toFixed(1) + '%）</span></div>';
        // 对话记录行：大小 / 总量上限（比率）
        var chatPct = u.totalCap > 0 ? (u.m.groups.chat / u.totalCap) * 100 : 0;
        h += '<div class="between" style="margin-top:6px"><span class="sub">对话记录</span>' +
            '<span class="sub">' + U.esc(S.fmtUnits(u.m.groups.chat)) + ' / ' + U.esc(S.fmtUnits(u.totalCap)) + '（' + chatPct.toFixed(1) + '%）</span></div>';
        // 配置与其它行：大小 / 总量上限（比率）
        var cfgOther = u.m.groups.config + u.m.groups.other;
        var cfgPct = u.totalCap > 0 ? (cfgOther / u.totalCap) * 100 : 0;
        h += '<div class="between" style="margin-top:6px"><span class="sub">配置与其它</span>' +
            '<span class="sub">' + U.esc(S.fmtUnits(cfgOther)) + ' / ' + U.esc(S.fmtUnits(u.totalCap)) + '（' + cfgPct.toFixed(1) + '%）</span></div>';
        h += '<div class="sub" style="margin-top:8px">总量上限 ' + U.esc(S.fmtUnits(u.totalCap)) + '，' + (u.warnActive ? '达 ' + u.warnPct + '% 时上方提醒' : '告警提醒已关闭') + '；单个账本超过其阈值时告警（阈值见容量设置）。</div>';
        h += '<div class="row" style="margin-top:12px;flex-wrap:wrap">' +
            '<button class="btn" data-act="editStorageCfg">容量与阈值设置</button>' +
            '<button class="btn danger" data-act="clearAll">清空所有缓存</button>' +
            '</div>';
        h += '<div class="sub" style="margin-top:8px">清空将删除全部账本、对话记录、API 配置（含 Key）等本地数据，且不可恢复。建议先导出备份。</div>';
        h += '</div>';
        /* 设置最后一条：自动更新说明 + 本版本更新内容。更新检查固定开启，不提供开关。 */
        h += '<div class="card"><b>更新</b>' +
            '<div class="between" style="margin-top:8px"><span>当前版本</span><span class="sub">' + U.esc(window.APP_VERSION) + '</span></div>' +
            '<div class="sub" style="margin-top:8px">启动时自动检查并更新，不提供关闭选项。</div>' +
            '<div style="margin-top:12px"><div class="sub"><b>本次版本更新内容（' + U.esc(window.APP_VERSION) + '）</b></div>' +
            '<div class="sub">' + U.esc(window.APP_NOTES || '无') + '</div></div>' +
            '</div>';
        return h;
    }

    /* ---------- Modals ---------- */
    function openModal(html) {
        U.$('#modal-root').innerHTML = '<div class="mask" data-act="closeModal"><div class="modal">' + html + '</div></div>';
    }
    function closeModal() { U.$('#modal-root').innerHTML = ''; }

    function modalNewLedger() {
        var opts = Object.keys(ZH.templates.TEMPLATES).map(function (k) { return '<option value="' + U.esc(k) + '">' + U.esc(k) + '</option>'; }).join('');
        openModal('<h3>新建账本</h3>' +
            '<label class="f">账本名</label><input id="nl_name" placeholder="例如：生活账本">' +
            '<label class="f">模板</label><select id="nl_tpl">' + opts + '</select>' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="doNewLedger">创建</button></div>');
    }
    function modalEditGoal() {
        var g = ZH.state.ledger.header.savingGoal || { amount: '', period: 'month' };
        openModal('<h3>本月储蓄目标</h3>' +
            '<label class="f">目标金额</label><input id="g_amt" type="number" inputmode="decimal" value="' + (g.amount || '') + '">' +
            '<label class="f">周期</label><select id="g_period"><option value="month"' + (g.period !== 'year' ? ' selected' : '') + '>每月</option><option value="year"' + (g.period === 'year' ? ' selected' : '') + '>每年</option></select>' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="saveGoal">保存</button></div>');
    }
    function modalEditCategories() {
        var he = ZH.state.ledger.header;
        openModal('<h3>编辑分类表</h3><p class="sub">移除仍有记录引用的分类会被拒绝；「其他」固定兜底。</p>' +
            '<label class="f">支出分类（用、分隔）</label><input id="c_exp" value="' + U.esc(he.expenseCategories.join('、')) + '">' +
            '<label class="f">收入分类（用、分隔）</label><input id="c_inc" value="' + U.esc(he.incomeCategories.join('、')) + '">' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="saveCategories">保存</button></div>');
    }
    // 判断分类属于哪张分类表：'expense' / 'income' / ''（不在任何表）
    function catKindOf(name) {
        var he = ZH.state.ledger.header;
        if (he.expenseCategories.indexOf(name) >= 0) return 'expense';
        if (he.incomeCategories.indexOf(name) >= 0) return 'income';
        return '';
    }
    // 来源分类切换时重建「目标」下拉为同一收支表内的分类，禁止跨表合并
    function fillMergeTargets(fromCat) {
        var toSel = U.$('#mg_to'); if (!toSel) return;
        var kind = catKindOf(fromCat);
        var cats = kind === 'income' ? ZH.state.ledger.header.incomeCategories : ZH.state.ledger.header.expenseCategories;
        toSel.innerHTML = cats.map(function (c) { return '<option value="' + U.esc(c) + '">' + U.esc(c) + '</option>'; }).join('');
    }
    function modalMergeCategory() {
        var he = ZH.state.ledger.header;
        function grp(label, list) {
            return '<optgroup label="' + label + '">' + list.map(function (c) { return '<option value="' + U.esc(c) + '">' + U.esc(c) + '</option>'; }).join('') + '</optgroup>';
        }
        var fromOpts = grp('支出分类', he.expenseCategories) + grp('收入分类', he.incomeCategories);
        var toOpts = he.expenseCategories.map(function (c) { return '<option value="' + U.esc(c) + '">' + U.esc(c) + '</option>'; }).join('');
        openModal('<h3>合并分类</h3><p class="sub">所有引用「来源」的记录将改写为「目标」，来源分类从账本头移除。仅允许同一收支表内合并。</p>' +
            '<label class="f">来源分类</label><select id="mg_from">' + fromOpts + '</select>' +
            '<label class="f">目标分类</label><select id="mg_to">' + toOpts + '</select>' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="doMergeCategory">确认合并</button></div>');
    }
    function modalEditUserRules() {
        var txt = ZH.state.ledger.header.userRules.map(function (r) { return r.rule + ' - ' + r.category; }).join('\n');
        openModal('<h3>自定义分类规则</h3><p class="sub">一行一条，格式：规则 - 分类。用户规则优先于默认规则。</p>' +
            '<textarea id="ur_text" placeholder="打气筒 - 购物">' + U.esc(txt) + '</textarea>' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="saveUserRules">保存</button></div>');
    }
    function modalStorageCfg() {
        var s = ZH.state.settings;
        var capMb = ((s.storageCapUnits || S.DEFAULT_CAP_UNITS) * 2 / 1024 / 1024).toFixed(0); // 总量上限换算回 MB
        var ledgerKb = ((s.ledgerCapUnits || S.DEFAULT_LEDGER_CAP_UNITS) * 2 / 1024).toFixed(0); // 单账本上限换算回 KB
        openModal('<h3>容量与阈值设置</h3>' +
            '<p class="sub">浏览器不提供 localStorage 精确上限，此处为假定容量，用于估算占用比例。总量超上限将暂停写入；单账本仅提示，不阻断。</p>' +
            '<label class="f">总量上限（整数 MB，1-4）</label><input id="sc_cap" type="number" inputmode="numeric" min="1" max="4" step="1" value="' + U.esc(capMb) + '">' +
            '<label class="f">单账本上限（整数 KB，不得大于总量）</label><input id="sc_ledger" type="number" inputmode="numeric" min="1" step="1" value="' + U.esc(ledgerKb) + '">' +
            '<label class="f">告警阈值（%，0-100，0 或 100 关闭）</label><input id="sc_warn" type="number" inputmode="numeric" min="0" max="100" step="1" value="' + U.esc(s.storageWarnPct == null ? 80 : s.storageWarnPct) + '">' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="saveStorageCfg">保存</button></div>');
    }
    function modalSplit() {
        openModal('<h3>部分导出 / 拆分</h3><p class="sub">选中时间范围内的记录将从本账本移出。</p>' +
            '<label class="f">开始日期</label><input id="sp_from" type="date">' +
            '<label class="f">结束日期</label><input id="sp_to" type="date">' +
            '<label class="f">新账本名（可留空，默认=时间范围）</label><input id="sp_name">' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="doSplit">导出并移出</button></div>');
    }
    function modalSwitchLedger() {
        var st = ZH.state;
        var items = st.index.map(function (it) {
            return '<div class="rec" data-act="pickLedger" data-id="' + it.id + '"><div class="r-mid">' + U.esc(it.name) + (it.id === st.currentId ? ' <span class="sub">(当前)</span>' : '') + '</div></div>';
        }).join('');
        openModal('<h3>切换账本</h3>' +
            '<div class="ledger-toolbar">' +
            '<button class="btn" data-act="newLedger">新建账本</button>' +
            '<button class="btn" data-act="importLedgerBtn">导入账本</button>' +
            '</div>' +
            (items || '<div class="sub">无</div>') +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">关闭</button></div>');
    }
    function modalEditLedger() {
        openModal('<h3>编辑账本名</h3>' +
            '<label class="f">账本名</label><input id="el_name" value="' + U.esc(ZH.state.ledger.header.name) + '">' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="saveLedgerName">保存</button></div>');
    }
    function kindOptions(selected) {
        return [['expense', '支出'], ['refund', '退款（冲减支出）'], ['income', '收入']].map(function (item) {
            return '<option value="' + item[0] + '"' + (item[0] === selected ? ' selected' : '') + '>' + item[1] + '</option>';
        }).join('');
    }
    // 退款与支出使用同一张分类表；selected 用于回填当前分类
    function catOptions(kind, selected) {
        var cats = (kind === 'income' ? ZH.state.ledger.header.incomeCategories : ZH.state.ledger.header.expenseCategories);
        return cats.map(function (c) { return '<option' + (c === selected ? ' selected' : '') + '>' + U.esc(c) + '</option>'; }).join('');
    }
    // 类型切换时重建分类下拉：新类型表中仍有原分类则保留，否则回退首项
    function fillCategoryOptions(sel, kind) {
        if (!sel) return;
        var prev = sel.value;
        var cats = (kind === 'income' ? ZH.state.ledger.header.incomeCategories : ZH.state.ledger.header.expenseCategories);
        var keep = cats.indexOf(prev) >= 0 ? prev : cats[0];
        sel.innerHTML = cats.map(function (c) { return '<option' + (c === keep ? ' selected' : '') + '>' + U.esc(c) + '</option>'; }).join('');
    }
    function modalEditRecord(idx) {
        var r = ZH.state.ledger.records[idx]; if (!r) return;
        var kind = U.recordKind(r);
        openModal('<h3>编辑记录</h3>' +
            '<label class="f">日期</label><input id="r_date" type="date" value="' + U.esc(r.date) + '">' +
            '<label class="f">类型</label><select id="r_type">' + kindOptions(kind) + '</select>' +
            '<label class="f">分类</label><select id="r_cat">' + catOptions(kind, r.category) + '</select>' +
            '<label class="f">金额</label><input id="r_amt" type="number" min="0" step="0.01" inputmode="decimal" value="' + U.esc(Math.abs(r.amount)) + '">' +
            '<label class="f">备注</label><input id="r_note" value="' + U.esc(r.note || '') + '">' +
            '<div class="modal-actions"><button class="btn danger" data-act="delRecord" data-idx="' + idx + '">删除</button><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="saveRecord" data-idx="' + idx + '">保存</button></div>');
    }
    function modalRecordFromChat(rec) {
        var kind = U.recordKind(rec);
        openModal('<h3>编辑记录</h3>' +
            '<label class="f">日期</label><input id="r_date" type="date" value="' + U.esc(rec.date) + '">' +
            '<label class="f">类型</label><select id="r_type">' + kindOptions(kind) + '</select>' +
            '<label class="f">分类</label><select id="r_cat">' + catOptions(kind, rec.category) + '</select>' +
            '<label class="f">金额</label><input id="r_amt" type="number" min="0" step="0.01" inputmode="decimal" value="' + U.esc(Math.abs(rec.amount)) + '">' +
            '<label class="f">备注</label><input id="r_note" value="' + U.esc(rec.note || '') + '">' +
            '<div class="modal-actions"><button class="btn" data-act="closeModal">取消</button><button class="btn primary" data-act="saveChatRecord" data-original="' + encodeURIComponent(JSON.stringify(rec)) + '">保存</button></div>');
    }

    ZH.views = {
        ico: ico, render: render, renderNoLedger: renderNoLedger, renderHeader: renderHeader, renderNav: renderNav,
        viewOverview: viewOverview, viewStats: viewStats, viewDetail: viewDetail, viewSettings: viewSettings,
        openModal: openModal, closeModal: closeModal, modalNewLedger: modalNewLedger, modalEditGoal: modalEditGoal,
        modalEditCategories: modalEditCategories, modalMergeCategory: modalMergeCategory, modalEditUserRules: modalEditUserRules,
        modalEditLedger: modalEditLedger, modalStorageCfg: modalStorageCfg,
        modalSplit: modalSplit, modalSwitchLedger: modalSwitchLedger, modalEditRecord: modalEditRecord, modalRecordFromChat: modalRecordFromChat,
        fillCategoryOptions: fillCategoryOptions, fillMergeTargets: fillMergeTargets
    };
})(window.ZH = window.ZH || {});

