/* 中国足球改革模拟器 · 页面视图 */
(function (global) {
  'use strict';
  const D = global.CFR_DATA, E = global.CFR_ENGINE, U = global.CFR_UI;
  const icon = U.icon, esc = U.esc, num = U.num, clamp = U.clamp, clampPct = U.clampPct;
  const effectChips = U.effectChips, fxFromEffects = U.fxFromEffects, sparkline = U.sparkline;

  /* ============================================================
   * 通用小组件
   * ============================================================ */
  function sectionHead(title, sub, extra) {
    return '<div class="section-head"><div><h2 class="section-title">' + esc(title) + '</h2>' + (sub ? '<p class="section-sub">' + esc(sub) + '</p>' : '') + '</div>' + (extra || '') + '</div>';
  }
  function pageHead(kicker, title, desc, extra) {
    return '<header class="page-head"><div><div class="eyebrow">' + esc(kicker) + '</div><h1 class="page-title">' + esc(title) + '</h1><p class="page-desc">' + desc + '</p></div>' + (extra ? '<div class="page-head-extra">' + extra + '</div>' : '') + '</header>';
  }
  function domainName(id) { return (D.DOMAINS[id] && D.DOMAINS[id].name) || id; }
  function getCityDef(s, c) { const x = c || s.city; return x && x.cityId ? E.CITY_MAP[x.cityId] : null; }
  function getModel(s, c) { const x = c || s.city; return x && x.modelId ? E.MODEL_MAP[x.modelId] : null; }

  function factionChips(factions) {
    if (!factions) return '';
    return fxFromEffects(factions);
  }
  // 只展示好处：把正面效果翻译成文字，不显示负数值、不显示风险与隐藏代价
  function benefitBlock(eff, opts) {
    opts = opts || {};
    const texts = E.getBenefitTexts(eff || {}, opts);
    if (!texts.length) return '';
    return '<div class="benefit-line ' + (opts.cls || '') + '"><span class="benefit-label">' + esc(opts.label || '好处') + '</span>' + texts.map(function (t) { return '<span class="benefit-item">' + esc(t) + '</span>'; }).join('') + '</div>';
  }
  function currentDeltaText(s, key) {
    const start = s.history[0] && s.history[0].metrics[key] != null ? s.history[0].metrics[key] : s.metrics[key];
    const d = s.metrics[key] - start;
    if (Math.abs(d) < 0.05) return '<span class="kpi-delta flat">与就任时持平</span>';
    const f = E.formatDelta(key, d);
    return '<span class="kpi-delta ' + f.css + '">' + icon(d > 0 ? 'arrowUp' : 'arrowDown', 11) + '较就任 ' + esc(f.text) + '</span>';
  }

  function styleBadge(style, extra) {
    const t = D.TACTICS[style]; if (!t) return '';
    return '<span class="style-tag ' + (extra || '') + '" style="--st:' + t.color + ';--st-soft:' + t.soft + '" title="' + esc(t.desc) + '">' + esc(t.name) + '</span>';
  }
  function styleNameOf(style) { return E.styleName(style); }
  function ageGroupPanel(s, g) {
    const coach = s.youth.coaches[g.key];
    const contract = coach && !coach.interim && E.getCoachContractInfo ? E.getCoachContractInfo(s, coach, g.key) : null;
    const sevNote = coach && !coach.interim && E.coachSeveranceNote ? E.coachSeveranceNote(s, coach, g.key) : '';
    const players = s.youth.players.filter(function (p) { return E.ageToGroup(p.age) === g.key; }).sort(function (a, b) { return b.potential - a.potential; });
    const ti = E.getTacticInfo(s, 'age:' + g.key);
    const philosophy = s.youth.philosophy || 'possession';
    const styleKey = ti.style;
    const avgPot = players.length ? Math.round(players.reduce(function (a, p) { return a + p.potential; }, 0) / players.length) : 0;
    const topPot = players.length ? Math.round(Math.max.apply(null, players.map(function (p) { return p.potential; }))) : 0;
    const mastery = coach.mastery || {};
    const curMastery = Math.round(ti.coachMastery != null ? ti.coachMastery : (mastery[styleKey] || 45));
    const attrs = coach.attrs || { tactical: coach.quality, youthDev: coach.quality, communication: coach.quality, fitness: coach.quality, gk: coach.quality };
    const staff = coach.staff || { assistants: coach.assistants || 2, gk: 1, fitness: 1, analyst: 0 };
    const interim = !!coach.interim;
    const aligned = !interim && coach.style === philosophy;
    const coachAg = E.getCoachAgencyInfo ? E.getCoachAgencyInfo(coach) : null;
    let html = '<article class="age-panel">';
    html += '<div class="age-head"><div class="age-title"><span class="age-badge">' + g.key.toUpperCase() + '</span><div><h4>' + esc(g.name) + ' <em>' + esc(g.range) + '</em></h4><p>' + esc(g.focus) + '</p></div></div><span class="fit-chip ' + (ti.bonus >= 4 ? 'great' : ti.bonus >= 2 ? 'good' : ti.bonus >= 0 ? 'mid' : 'low') + '" title="适配度由该风格球员比重与主教练对风格的熟练度共同决定">适配 ' + ti.fit + '% · 战力 ' + (ti.bonus >= 0 ? '+' : '') + ti.bonus.toFixed(1) + '</span></div>';
    html += '<div class="coach-line"><span class="coach-ico">' + icon('user', 15) + '</span><div class="coach-info"><strong>' + esc(coach.name) + (interim ? '<em class="interim-tag">代理</em>' : '') + '<em>' + coach.age + ' 岁 · ' + esc(coach.license) + ' · ' + esc(coach.origin || '本土教练') + '</em></strong><span>专长 ' + esc(styleNameOf(coach.style)) + '（' + Math.round(mastery[coach.style] || 0) + '）· 副修 ' + esc(styleNameOf(coach.secondaryStyle)) + '（' + Math.round(mastery[coach.secondaryStyle] || 0) + '）· 薪资 ' + E.formatMoneyShort(coach.wage || 0) + '/半年' + (contract ? ' · 合同至 ' + contract.untilLabel + '（剩 ' + contract.yearsLeft + ' 年）' : '') + '</span><span class="coach-staff">助教 ' + staff.assistants + ' · 门将 ' + staff.gk + ' · 体能 ' + staff.fitness + ' · 分析 ' + staff.analyst + ' · 经纪公司 ' + (coachAg ? esc(coachAg.name) : '无（足协代理组）') + '</span></div><div class="coach-q"><span>综合</span><div class="bar mini ' + U.barTone(coach.quality) + '"><i style="width:' + clampPct(coach.quality) + '%"></i></div><b>' + Math.round(coach.quality) + '</b></div></div>';
    html += '<div class="coach-attrs"><span>战术 <b>' + Math.round(attrs.tactical) + '</b></span><span>育才 <b>' + Math.round(attrs.youthDev) + '</b></span><span>沟通 <b>' + Math.round(attrs.communication) + '</b></span><span>体能 <b>' + Math.round(attrs.fitness) + '</b></span><span>门将 <b>' + Math.round(attrs.gk) + '</b></span><em>对「' + esc(ti.styleName) + '」熟练 ' + curMastery + '</em></div>';
    html += '<div class="coach-actions-row"><span class="align-tag ' + (aligned ? 'is-on' : interim ? 'is-mid' : 'is-off') + '">' + (aligned ? '与足协理念一致' : interim ? '按足协理念临时带队' : '与足协理念不同') + '</span><span class="coach-led-note">主教练主导战术</span><button type="button" class="btn btn-xs btn-outline" data-action="open-coach-market" data-group="' + g.key + '">' + icon('users', 12) + ' 更换主帅</button>' + (!interim && contract ? '<button type="button" class="btn btn-xs btn-ghost" data-action="renew-age-coach" data-group="' + g.key + '" data-years="2" title="续约 2 年，手续费约 ' + E.formatMoneyShort(Math.max(0.001, (coach.wage || 0.006) * 0.5)) + '">续约 2 年</button>' : '') + (!interim ? '<button type="button" class="btn btn-xs btn-ghost" data-action="dismiss-coach" data-group="' + g.key + '" title="' + esc(sevNote) + '">解雇主帅</button>' : '') + '</div>';
    if (!interim && contract) html += '<div class="age-note">' + icon('info', 13) + ' 合同至 ' + contract.untilLabel + '（剩 ' + contract.yearsLeft + ' 年）· 提前解约：' + esc(sevNote) + '；合同到期未续约将自由身离任，无需支付违约金。</div>';
    if (interim) {
      html += '<div class="style-select"><span class="flabel">足协临时打法</span><div class="style-pill-row">' + D.TACTIC_ORDER.map(function (k) {
        const t = D.TACTICS[k];
        const m = mastery[k] || 0;
        return '<button type="button" class="style-pill ' + (styleKey === k ? 'active' : '') + (m >= 60 ? ' is-mastered' : '') + '" data-action="set-age-style" data-group="' + g.key + '" data-style="' + k + '" style="--st:' + t.color + ';--st-soft:' + t.soft + '" title="' + esc(t.desc) + '（代理教练组熟练度 ' + Math.round(m) + '）">' + esc(t.name) + '</button>';
      }).join('') + '</div></div>';
      html += '<div class="age-warn">' + icon('alert', 13) + ' 主帅空缺：代理教练组暂按足协青训理念「' + esc(ti.styleName) + '」带队，训练质量有限（综合 ' + Math.round(coach.quality) + '）。请尽快在教练市场任命正式主教练。</div>';
    } else {
      html += '<div class="style-readonly"><span class="flabel">主帅主打</span><div class="style-pill-row">' + D.TACTIC_ORDER.map(function (k) {
        const t = D.TACTICS[k];
        const m = mastery[k] || 0;
        return '<span class="style-pill static ' + (styleKey === k ? 'active' : '') + (m >= 60 ? ' is-mastered' : '') + '" style="--st:' + t.color + ';--st-soft:' + t.soft + '" title="' + esc(t.desc) + '（' + esc(coach.name) + '熟练度 ' + Math.round(m) + '）">' + esc(t.name) + '</span>';
      }).join('') + '</div></div>';
      if (aligned) html += '<div class="age-note good">' + icon('check', 13) + ' ' + esc(coach.name) + '的「' + esc(ti.styleName) + '」与足协青训理念一致：训练沟通更顺，青少年成长与国少／国青战力均获得额外加成。</div>';
      else html += '<div class="age-note">' + icon('info', 13) + ' 主教练' + esc(coach.name) + '坚持「' + esc(ti.styleName) + '」，与足协理念「' + esc(styleNameOf(philosophy)) + '」不同。足协不能直接改战术：可任命理念相符的主帅；当然，如果他的战术更适合这批球员（当前适配 ' + ti.fit + '%），成绩也会更好。</div>';
    }
    if (curMastery < 55) html += '<div class="age-warn">' + icon('alert', 13) + ' 主教练对「' + esc(ti.styleName) + '」的熟练度只有 ' + curMastery + '（低于 55），临场与训练适配明显受限；可用“青训教练研修营／外派教练赴欧研修”提升熟练度，或更换主帅。</div>';
    html += '<div class="age-players">';
    if (players.length) {
      players.forEach(function (p) {
        html += '<div class="yp-row"><span class="pos-badge">' + esc(p.pos) + '</span><div class="yp-main"><strong>' + esc(p.name) + '<em>' + p.age + ' 岁</em></strong><span>' + esc(p.clubName) + ' · ' + esc(p.trait) + '</span></div>' + styleBadge(p.style) + '<div class="yp-nums"><span>' + Math.round(p.ovr) + '<small>→</small>' + Math.round(p.potential) + '</span><div class="bar mini ' + U.barTone(p.potential) + '"><i style="width:' + clampPct(p.potential) + '%"></i></div></div></div>';
      });
    } else {
      html += '<div class="empty-block small"><p>这个年龄段暂时没有在训球员。扩大青训人口、提升校园覆盖后，会有新苗子进入梯队。</p></div>';
    }
    html += '</div>';
    html += '<div class="age-foot"><span>在训 ' + players.length + ' 人</span><span>平均潜力 ' + avgPot + '</span><span>最高潜力 ' + topPot + '</span><span>教练培养：教练员培养体系 Lv.' + E.policyLevel(s, 'coach_pipeline') + '</span></div>';
    html += '</article>';
    return html;
  }
  function tacticMatrix(s) {
    const rows = E.AGE_GROUPS.map(function (g) { return { scope: g.key, label: g.name, chosen: s.tactics.age[g.key], kind: 'age' }; })
      .concat([{ scope: 'legion', label: '留洋军团', chosen: null, kind: 'legion' }, { scope: 'senior', label: '成年国家队', chosen: s.tactics.senior, kind: 'senior' }]);
    let html = '<div class="matrix-wrap"><table class="tactic-matrix"><thead><tr><th class="tl">人才库 / 战术风格</th>' + D.TACTIC_ORDER.map(function (k) {
      const t = D.TACTICS[k];
      return '<th style="color:' + t.color + '">' + esc(t.name) + '<em>克 ' + esc((t.beats || []).map(styleNameOf).join(' / ')) + '</em></th>';
    }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (row) {
      const sc = E.getStyleCounts(s, row.scope);
      html += '<tr><td class="tl"><strong>' + esc(row.label) + '</strong><span>' + (row.kind === 'age' ? '当前主打：' + esc(styleNameOf(row.chosen)) : row.kind === 'legion' ? '按潜力统计' : '当前主打：' + esc(styleNameOf(row.chosen))) + '</span></td>';
      D.TACTIC_ORDER.forEach(function (k) {
        const c = sc.counts[k];
        const active = row.chosen === k;
        html += '<td class="' + (active ? 'is-chosen' : '') + ' ' + (c.count ? '' : 'is-empty') + '"><strong>' + c.count + ' 人</strong><span>' + (c.count ? (row.kind === 'senior' ? '均能 ' : '均潜 ') + c.avg + ' · 最高 ' + Math.round(c.top) : '—') + '</span></td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    return html;
  }
  function coachSystemPanel(s) {
    const y = s.youth;
    const cs = y.coachSystem || { total: 0, license: {}, lecturers: 0, foreign: 0, graduates: 0, styleMix: {} };
    const total = Math.max(1, cs.total || 0);
    const lic = {}; ['pro', 'a', 'b', 'c', 'd'].forEach(function (k) { lic[k] = Math.round((cs.license && cs.license[k]) || 0); });
    const high = lic.b + lic.a + lic.pro;
    const highPct = Math.round(high / total * 100);
    const ladder = [
      { key: 'd', name: 'D级', subtitle: '入门 / 校园教练', color: '#7B8794', desc: '普及校园与社区足球，可带兴趣班与低龄启蒙。' },
      { key: 'c', name: 'C级', subtitle: '青训基础教练', color: '#255C8A', desc: '掌握基础训练组织，可独立带 U9—U13 训练课。' },
      { key: 'b', name: 'B级', subtitle: '青训骨干教练', color: '#A8792B', desc: '可独立执教精英梯队，设计阶段训练计划。' },
      { key: 'a', name: 'A级', subtitle: '精英 / 职业队教练', color: '#2F7D5B', desc: '可执教职业队与国字号青年队，主导战术体系。' },
      { key: 'pro', name: '职业级', subtitle: '顶级联赛主帅', color: '#1F6B52', desc: '最高等级，可执教顶级联赛与成年国家队。' }
    ];
    const mixes = D.TACTIC_ORDER.map(function (k) { const share = (cs.styleMix && cs.styleMix[k]) || 0; return { k: k, t: D.TACTICS[k], share: share, count: Math.round(total * share) }; });
    const maxShare = Math.max.apply(null, mixes.map(function (x) { return x.share; }).concat([0.01]));
    const coachKeys = Object.keys(y.coaches);
    const avgCoach = coachKeys.length ? Math.round(coachKeys.reduce(function (a, k) { return a + y.coaches[k].quality; }, 0) / coachKeys.length) : 0;
    let html = '<section class="panel coach-sys-panel" id="coach-sys-section"><div class="panel-head"><div><h3>青训教练培养体系</h3><p>参考 UEFA／亚足联与中国足协的 D—C—B—A—职业级执照阶梯，以及德国（C / B / A / Pro 及青训方向）、日本（少儿级与 C／D—S 级）的教练培养路径：在册规模、持证结构、讲师、外籍／留洋教练与战术流派储备，共同决定六个年龄段梯队的训练质量。</p></div><div class="coach-sys-badge"><span>六段主帅平均水准</span><b>' + avgCoach + '</b></div></div>';
    html += '<div class="coach-sys-stats">' +
      '<div><span>在册青训教练</span><strong>' + num(total, 0) + '<small> 人</small></strong><em>教练员培养体系 Lv.' + E.policyLevel(s, 'coach_pipeline') + '</em></div>' +
      '<div><span>B级及以上持证</span><strong>' + num(high, 0) + '<small> 人</small></strong><em>占 ' + highPct + '% · 含 A／职业级 ' + num(lic.a + lic.pro, 0) + ' 人</em></div>' +
      '<div><span>青训讲师</span><strong>' + num(Math.round(cs.lecturers || 0), 0) + '<small> 人</small></strong><em>负责教练继续教育与课程督导</em></div>' +
      '<div><span>外籍／留洋教练</span><strong>' + num(Math.round(cs.foreign || 0), 0) + '<small> 人</small></strong><em>受留洋政策与海外合作关系影响</em></div>' +
      '<div><span>最近阶段晋级</span><strong>' + num(Math.round(cs.graduates || 0), 0) + '<small> 人</small></strong><em>教练研修与外派可加速晋级</em></div>' +
      '</div>';
    html += '<div class="coach-sys-grid"><div class="lic-block"><h5>教练执照阶梯</h5><div class="lic-ladder">' + ladder.map(function (step) {
      const pct = Math.round(lic[step.key] / total * 1000) / 10;
      return '<div class="lic-step" style="--lc:' + step.color + '"><div class="lic-top"><strong>' + step.name + '</strong><span>' + num(lic[step.key], 0) + ' 人</span></div><div class="lic-bar"><i style="width:' + clampPct(lic[step.key] / total * 100) + '%"></i></div><em>' + step.subtitle + ' · ' + pct + '%</em><p>' + step.desc + '</p></div>';
    }).join('') + '</div></div>' +
      '<div class="style-mix"><h5>战术流派教练储备</h5><p>在册教练的专长流派分布。青训大纲与技术路线会推动传控、压迫、垂直快攻等流派教练增长；外派研修可让主帅拓展第二、第三流派。</p>' + mixes.map(function (x) {
      return '<div class="mix-row"><span class="mix-name" style="color:' + x.t.color + '">' + esc(x.t.name) + '</span><div class="bar mini"><i style="width:' + clampPct(x.share / maxShare * 100) + '%;background:' + x.t.color + '"></i></div><em>' + num(x.count, 0) + ' 人 · ' + Math.round(x.share * 100) + '%</em></div>';
    }).join('') + '</div></div>';
    html += '<div class="coach-actions"><div class="coach-actions-head"><h5>教练培养行动</h5><span>青训板块每季度首次行动消耗 1 行动点，同板块顺势推进不额外扣点（每项每季度 1 次，板块上限 3—5 次）：研修营提升五项能力，外派赴欧拓展战术流派熟练度</span></div><div class="coach-action-grid">' + actionCard(s, 'edu_meeting') + actionCard(s, 'coach_seminar') + actionCard(s, 'coach_abroad') + '</div></div>';
    html += '</section>';
    return html;
  }

  function kpiCard(cfg) {
    return '<button type="button" class="kpi-card" data-action="switch-tab" data-tab="' + cfg.tab + '" title="查看' + esc(cfg.tabName || cfg.label) + '">' +
      '<div class="kpi-top"><span class="kpi-label">' + esc(cfg.label) + '</span><span class="kpi-ico" style="color:' + cfg.color + '">' + icon(cfg.icon, 17) + '</span></div>' +
      '<div class="kpi-value-row"><span class="kpi-value">' + cfg.value + '</span>' + (cfg.unit ? '<span class="kpi-unit">' + esc(cfg.unit) + '</span>' : '') + '</div>' +
      '<div class="kpi-sub">' + cfg.sub + '</div>' +
      '<div class="kpi-bottom">' + (cfg.spark ? sparkline(cfg.spark.values, cfg.color) : '<span></span>') + (cfg.delta || '<span></span>') + '</div>' +
      '</button>';
  }

  function actionCard(s, id, opts) {
    opts = opts || {};
    const act = D.ACTIONS[id];
    const st = E.getActionState(s, id);
    const combo = st.apCost === 0;
    const hitLimit = st.limit != null && st.used >= st.limit;
    let html = '<article class="action-card ' + (st.ok ? '' : 'is-disabled') + '">';
    html += '<div class="action-head"><div class="action-glyph">' + esc(act.glyph) + '</div><div><h4>' + esc(act.name) + '</h4><div class="action-meta"><span>' + icon('target', 13) + ' ' + (combo ? '0 行动点 · 板块连动' : (act.ap || 1) + ' 行动点') + '</span><span>' + icon('coin', 13) + ' ' + (act.cost > 0 ? E.formatMoney(act.cost) : '不另收费') + '</span></div></div></div>';
    html += '<p class="action-desc">' + esc(act.desc) + '</p>';
    const actBenefit = benefitBlock(act.effects, { label: '好处' });
    if (actBenefit) html += '<div class="action-fx">' + actBenefit + '</div>';
    if (st.catCap) html += '<div class="action-usage"><span>' + esc(st.categoryName || '') + '板块 · 本季度 ' + st.catUsed + ' / ' + st.catCap + '</span>' + (st.limit > 1 ? '<em>本项 ' + st.used + ' / ' + st.limit + '</em>' : '') + '</div>';
    html += '<div class="action-foot">';
    if (hitLimit) html += '<span class="done-tag">' + icon('check', 13) + ' 本季度已执行' + (st.limit > 1 ? '（' + st.used + ' / ' + st.limit + '）' : '') + '</span>';
    else if (st.ok) html += '<button type="button" class="btn btn-sm btn-dark" data-action="do-action" data-id="' + id + '">' + esc(opts.btnText || (combo ? '顺势推进' : '执行行动')) + ' ' + icon('arrowRight', 14) + '</button>';
    else html += '<button type="button" class="btn btn-sm btn-disabled" disabled>' + esc(opts.btnText || '执行行动') + '</button><div class="lock-reason">' + icon('lock', 13) + ' ' + esc(st.reason) + '</div>';
    html += '</div></article>';
    return html;
  }

  function newsItem(n, opts) {
    opts = opts || {};
    const ch = U.newsChannel(n.source);
    const toneIco = n.tone === 'pos' ? '↑' : n.tone === 'neg' ? '↓' : '·';
    return '<article class="news-item tone-' + (n.tone || 'neu') + ' ' + (opts.compact ? 'is-compact' : '') + '">' +
      '<div class="news-meta"><span class="channel-badge" style="--ch:' + ch.color + '">' + esc(ch.name) + '</span>' +
      (n.tag ? '<span class="news-tag">' + esc(n.tag) + '</span>' : '') +
      '<span class="news-time">' + U.timeLabel(n.turn, n.quarter) + '</span></div>' +
      '<h4 class="news-title">' + esc(n.title) + '</h4>' +
      (n.summary ? '<p class="news-summary">' + esc(n.summary) + '</p>' : '') +
      '</article>';
  }

  function policyMini(s, domain) {
    const list = D.POLICIES.filter(function (p) { return p.domain === domain; });
    return '<div class="policy-mini-grid">' + list.map(function (p) {
      const lvl = E.policyLevel(s, p.id), dom = D.DOMAINS[p.domain];
      const next = lvl < 3 ? p.levels[lvl] : null;
      return '<div class="policy-mini"><div class="policy-mini-top"><span class="mini-glyph" style="background:' + dom.soft + ';color:' + dom.color + '">' + esc(p.glyph) + '</span><div><strong>' + esc(p.name) + '</strong><span>Lv.' + lvl + ' / 3' + (next ? ' · 下一步 ' + esc(next.name) : ' · 已满级') + '</span></div></div><div class="lvl-bar"><i class="' + (lvl >= 1 ? 'on' : '') + '"></i><i class="' + (lvl >= 2 ? 'on' : '') + '"></i><i class="' + (lvl >= 3 ? 'on' : '') + '"></i></div></div>';
    }).join('') + '</div>';
  }

  /* ============================================================
   * 总览
   * ============================================================ */
  function getGoals(s) {
    const m = s.metrics, rank = E.getFifaRank(s);
    return [
      { label: '青训人口达到 30 万', value: m.youthPop, target: 30, pct: clampPct(m.youthPop / 30 * 100), text: num(m.youthPop, 1) + ' 万', done: m.youthPop >= 30 },
      { label: '男足世界排名进入前 70', value: rank, target: 70, pct: clampPct((100 - rank) / (100 - 70) * 100), text: '第 ' + rank + ' 位', done: rank <= 70 },
      { label: '清廉指数达到 65 且风险可控', value: m.integrity, target: 65, pct: clampPct(m.integrity / 65 * 100), text: '清廉 ' + Math.round(m.integrity) + ' / 风险 ' + Math.round(s.risk), done: m.integrity >= 65 && s.risk < 50 },
      { label: '体教融合度达到 65', value: m.balance, target: 65, pct: clampPct(m.balance / 65 * 100), text: Math.round(m.balance), done: m.balance >= 65 },
      { label: '任一座足球城进入成熟运营', value: E.getMaxCityPhase(s), target: 4, pct: clampPct(E.getMaxCityPhase(s) / 4 * 100), text: U.phaseName(E.getMaxCityPhase(s)) + (E.getCityList(s).length > 1 ? '（共 ' + E.getCityList(s).length + ' 座）' : ''), done: E.getMaxCityPhase(s) >= 4 }
    ];
  }
  function deskBrief(s) {
    const m = s.metrics, p = s.events.pending.length;
    const c = s.career || {};
    if (s.gameOver) return '任期已经结束。你可以继续翻阅各个页面，回看这段改革历程，或开启一个新任期。';
    if (p > 0) return '办公桌上还有 ' + p + ' 件待办事项。每一项选择都会被媒体与派系记住——先处理它们，再决定是否推进阶段。';
    if (c.status === 'department') {
      const dep = E.DEPARTMENT_MAP[c.departmentId] || {};
      const r = c.rival || {};
      return '你现在是' + (dep.name || '部门') + '的' + (dep.role || '负责人') + '，代理主席' + (r.name || '') + '正在主政。你只能推动本职相关的政策与行动；利用这四年深耕部门、积累部门答卷，对手任期结束后可凭竞选承诺重返主席岗位，也可以交棒给接班人。';
    }
    const tiNow = E.getTermInfo ? E.getTermInfo(s) : null;
    if (s.metrics.youthQuality < 46) return '青训质量仍是短板：先把校园足球与梯队建设做扎实，未来的国字号才有源头活水。';
    if ((c.termNumber || s.term) === 1 && s.turn === 0) return '新任期刚刚开始。青训、联赛、治理、城市与国家队都在等你的第一份日程表。';
    const picks = [];
    if (m.seniorStrength >= 62) picks.push('国家队的表现让舆论罕见地有了耐心');
    if (m.youthPop >= 35) picks.push('操场上的孩子明显多了起来');
    if (m.balance >= 65) picks.push('体教两套系统开始学会同桌议事');
    const opCities = E.getCityList(s).filter(function (c) { return c.phase >= 3; });
    if (opCities.length) picks.push(getCityDef(s, opCities[0]).name + '的足球城正在改变城市周末的样子' + (opCities.length > 1 ? '（已有 ' + opCities.length + ' 座运营中）' : ''));
    if (m.fanTrust < 42) picks.push('看台上的耐心正在被消耗');
    if (m.leagueHealth < 42) picks.push('联赛仍在为过去的欠账买单');
    if (m.integrity < 42) picks.push('公信力依旧是最大的短板');
    if (s.factions.capital < 32) picks.push('资本阵营还在等待更清晰的合作信号');
    if (s.factions.edu < 32) picks.push('教育系统的配合正在变冷');
    if (!picks.length) picks.push('各项指标仍在低位徘徊，改革还没有形成势头');
    return '目前' + picks.slice(0, 2).join('；') + '。每季度有 3 点行动点：重大政策改革每次消耗 1 点；特别行动按板块“连动”——同季度首次进入某板块消耗 1 点，之后在同板块内可顺势推进 3—5 次，不额外扣点。';
  }

  const CHART_SERIES = [
    { key: 'youthQuality', name: '青训质量', color: '#2F7D5B' },
    { key: 'seniorStrength', name: '男足实力', color: '#BF3A2B' },
    { key: 'leagueHealth', name: '联赛健康', color: '#255C8A' },
    { key: 'integrity', name: '清廉指数', color: '#B08A3E' }
  ];

  function viewOverview(s) {
    const m = s.metrics, dims = E.getDimensionScores(s), p = E.periodInfo(s.turn, s.quarter || 0);
    const ti = E.getTermInfo(s);
    const activeTurn = s.gameOver ? 16 : ti.active;
    const activeIdx = Math.min(16, Math.max(1, activeTurn));
    const pending = s.events.pending || [];
    const goals = getGoals(s);
    const hist = s.history;
    const series = function (key) { return hist.map(function (h) { return h.metrics[key]; }); };
    const fifa = E.getFifaRank(s), asia = E.getAsiaRank(s);
    const cityDef = getCityDef(s), cityModel = getModel(s);
    const cityRates = E.getCityRates(s);

    let html = '<div class="view view-overview">';

    if (!s.gameOver) {
      const _prof = E.normalizeProfile ? E.normalizeProfile(s.profile) : (s.profile || { name: '陈远', primary: 'grassroots', secondary: 'media' });
      const _pd = D.DIRECTION_MAP ? D.DIRECTION_MAP[_prof.primary] : null;
      const _sd = _prof.secondary && D.DIRECTION_MAP ? D.DIRECTION_MAP[_prof.secondary] : null;
      html += '<div class="profile-banner"><span class="pb-seal" style="background:' + (_pd ? _pd.color : '#1F6B52') + '">' + (_pd ? esc(_pd.glyph) : '主') + '</span><div><span class="eyebrow">CHAIRMAN PROFILE · 主席档案</span><strong>' + esc(_prof.name) + ' <em>中国足协主席</em></strong><p>发展倾向：<b>' + esc(_pd ? _pd.name + '（' + _pd.title + '）' : _prof.primary) + '</b>' + (_sd ? ' · 次要：<b>' + esc(_sd.name + '（' + _sd.title + '）') + '</b>' : '') + '。主/次倾向对应方向派系开局关系 +8 / +4，对应方向政策实施成功率 +12% / +6%。</p></div></div>';
    }

    if (s.gameOver) {
      const go = s.gameOver;
      html += '<div class="result-banner"><div class="result-banner-main"><span class="grade-badge ' + U.gradeClass(go.evaluation.grade) + '">' + esc(go.evaluation.grade) + '</span><div><div class="eyebrow">任期结束 · ' + esc(go.reason) + '</div><h2>' + esc(go.evaluation.legacy.title) + '</h2><p>' + esc(go.evaluation.legacy.desc) + '</p></div></div><button class="btn btn-gold" data-action="open-final">查看任期评价 ' + icon('arrowRight', 15) + '</button></div>';
    }

    html += '<section class="hero-card">' +
      '<div class="hero-main">' +
      '<div class="eyebrow light">' + esc(ti.inDept ? ti.label : E.termNumberLabel(ti.termNumber)) + ' · ' + esc(p.label) + (s.gameOver ? '' : ' · 第 ' + activeIdx + ' / 16 季度') + '</div>' +
      '<h1 class="hero-title">' + (s.gameOver ? '任期终章' : ti.inDept ? ('蛰伏期 · ' + esc(ti.department ? ti.department.role : '部门')) : '主席办公室') + '</h1>' +
      '<p class="hero-text">' + esc(deskBrief(s)) + '</p>' +
      '<div class="hero-mini">' +
      '<div><span>FIFA 排名</span><strong>第 ' + fifa + ' 位</strong></div>' +
      '<div><span>亚洲排名</span><strong>第 ' + asia + ' 位</strong></div>' +
      '<div><span>体教融合</span><strong>' + Math.round(m.balance) + '</strong></div>' +
      '</div>' +
      '<div class="hero-actions">' +
      (pending.length && !s.gameOver ? '<button class="btn btn-primary" data-action="handle-events">' + icon('message', 16) + ' 处理待办事件（' + pending.length + '）</button>' : '') +
      (!pending.length && !s.gameOver ? '<button class="btn btn-ghost-light" data-action="request-end-turn">' + icon('play', 15) + ' 推进至下一季度</button>' : '') +
      '<button class="btn btn-ghost-light" data-action="switch-tab" data-tab="policies">' + icon('policy', 15) + ' 前往政策中心</button>' +
      '</div></div>' +
      '<div class="hero-goals"><div class="goals-head"><span class="eyebrow">' + (ti.inDept ? '蛰伏期关注目标' : '长期改革目标') + '</span><span class="goals-count">' + goals.filter(function (g) { return g.done; }).length + ' / ' + goals.length + ' 已达成</span></div>' +
      goals.map(function (g) {
        return '<div class="goal-row ' + (g.done ? 'is-done' : '') + '"><div class="goal-top"><span>' + esc(g.label) + '</span><strong>' + (g.done ? icon('check', 13) + ' ' : '') + esc(g.text) + '</strong></div><div class="bar"><i style="width:' + g.pct.toFixed(0) + '%"></i></div></div>';
      }).join('') +
      '</div></section>';

    if (pending.length && !s.gameOver) {
      html += '<div class="pending-strip"><div class="pending-strip-left"><span class="pulse-dot"></span><strong>' + pending.length + ' 项待办事件等待决策</strong><span>事件未处理前无法推进阶段</span></div><button class="btn btn-sm btn-primary" data-action="handle-events">立即处理 ' + icon('arrowRight', 14) + '</button></div>';
    }

    // 本届承诺（就任 / 竞选时公布的 2 项承诺，始终摆在总览显眼处，避免玩家跑偏方向）
    if (!s.gameOver && !ti.inDept && E.evaluatePromises) {
      const promiseList = E.evaluatePromises(s, ti.startTurn);
      if (promiseList.length) {
        const doneN = promiseList.filter(function (p) { return p.met; }).length;
        const remainingQ = Math.max(0, ti.totalQuarters - ti.elapsedQuarters);
        html += '<section class="panel ov-promise-panel">' +
          '<div class="panel-head"><div><h3>本届承诺</h3><p>你在就任或竞选时公布的 ' + promiseList.length + ' 项目标，任期考核会逐项核对——日常事务再多，也别偏离这两件事。</p></div><span class="ov-promise-count ' + (doneN === promiseList.length ? 'is-done' : '') + '">' + doneN + ' / ' + promiseList.length + ' 已达成</span></div>' +
          '<div class="ov-promise-grid">' + promiseList.map(function (p) {
            const color = p.color || '#1F6B52';
            const pct = Math.max(0, Math.min(100, Math.round(p.pct || 0)));
            const statusText = p.met ? icon('check', 12) + ' 已达成' : esc(p.progress || '推进中');
            return '<article class="ov-promise-card ' + (p.met ? 'is-done ' : '') + (p.isResult ? 'is-result' : '') + '" style="--pc:' + color + '">' +
              '<div class="ov-promise-top"><span class="ov-promise-glyph">' + esc(p.glyph || '诺') + '</span><div class="ov-promise-title"><strong>' + esc(p.title) + '</strong><span>' + (p.isResult ? '成绩承诺 · 连任硬指标' : '改革承诺 · 考核加分项') + '</span></div><em class="ov-promise-status ' + (p.met ? 'is-done' : 'is-progress') + '">' + statusText + '</em></div>' +
              '<p class="ov-promise-desc">' + esc(p.desc) + '</p>' +
              '<div class="ov-promise-progress"><div class="bar"><i style="width:' + pct + '%"></i></div><span>' + pct + '%</span></div>' +
              '<div class="ov-promise-meta"><div><span>目标</span><b>' + esc(p.target || '—') + '</b></div><div><span>当前</span><b>' + esc(p.current || '—') + '</b></div></div>' +
              '<div class="ov-promise-foot"><span>' + icon('clock', 12) + ' 距本届任期考核还剩 ' + remainingQ + ' 个季度</span><button type="button" class="link-btn" data-action="switch-tab" data-tab="' + esc(p.tab || 'overview') + '">' + esc(p.actionLabel || ('前往' + (p.tabName || '相关页面'))) + ' ' + icon('arrowRight', 12) + '</button></div>' +
              '</article>';
          }).join('') + '</div>' +
          '<div class="ov-promise-note">' + icon('info', 12) + ' 每达成 1 项承诺任期考核 +1.5 分（最多 +3 分）；成绩承诺未达成会直接影响连任资格。</div>' +
          '</section>';
      }
    }

    // KPI 卡片
    html += '<div class="kpi-grid">';
    html += kpiCard({
      tab: 'national', tabName: '国家队', label: '男足国家队实力', icon: 'national', color: '#BF3A2B',
      value: Math.round(m.seniorStrength), unit: '/ 100', sub: 'FIFA 第 ' + fifa + ' 位 · 亚洲第 ' + asia + ' 位 · 女足 ' + Math.round(m.womenStrength),
      spark: { values: series('seniorStrength') }, delta: currentDeltaText(s, 'seniorStrength')
    });
    html += kpiCard({
      tab: 'youth', tabName: '青训与体教', label: '注册青少年球员', icon: 'youth', color: '#2F7D5B',
      value: num(m.youthPop, 1), unit: '万人', sub: '校园覆盖 ' + Math.round(m.campusCoverage) + ' · 教练水平 ' + Math.round(m.coachQuality),
      spark: { values: series('youthPop') }, delta: currentDeltaText(s, 'youthPop')
    });
    html += kpiCard({
      tab: 'youth', tabName: '青训与体教', label: '青训质量', icon: 'target', color: '#3A7D5C',
      value: Math.round(m.youthQuality), unit: '/ 100', sub: '青年队实力 ' + Math.round(m.youthStrength) + ' · 留洋军团 ' + E.getOverseasSummary(s).count + ' 人 · 梯队 ' + s.youth.players.length + ' 人',
      spark: { values: series('youthQuality') }, delta: currentDeltaText(s, 'youthQuality')
    });
    html += kpiCard({
      tab: 'league', tabName: '职业联赛', label: '职业联赛健康度', icon: 'league', color: '#255C8A',
      value: Math.round(m.leagueHealth), unit: '/ 100', sub: '商业价值 ' + Math.round(m.commercial) + ' · 场均 ' + num(m.attendance, 2) + ' 万',
      spark: { values: series('leagueHealth') }, delta: currentDeltaText(s, 'leagueHealth')
    });
    html += kpiCard({
      tab: 'governance', tabName: '治理与派系', label: '清廉指数', icon: 'shield', color: '#9A3B2F',
      value: Math.round(m.integrity), unit: '/ 100', sub: '政治资本 ' + Math.round(s.political) + ' · 球迷信任 ' + Math.round(m.fanTrust),
      spark: { values: series('integrity') }, delta: currentDeltaText(s, 'integrity')
    });
    const cityList = E.getCityList(s);
    const maxCityPhase = E.getMaxCityPhase(s);
    if (cityDef) {
      html += kpiCard({
        tab: 'city', tabName: '足球城', label: cityList.length > 1 ? ('足球城 · ' + cityList.length + ' 座项目') : ('足球城 · ' + cityDef.name), icon: 'city', color: '#A8792B',
        value: cityRates.tax > 0 ? num(cityRates.tax, 1) : U.phaseName(maxCityPhase), unit: cityRates.tax > 0 ? '亿税收/年' : '',
        sub: cityRates.tax > 0 ? ('就业 ' + num(cityRates.jobs, 1) + ' 万 · 游客 ' + num(cityRates.tourism, 0) + ' 万/年 · 最高 ' + U.phaseName(maxCityPhase)) : ((cityDef ? cityDef.name : '') + ' · ' + (cityModel ? cityModel.name : '') + ' · ' + U.phaseName(maxCityPhase)),
        spark: null, delta: '<span class="kpi-delta flat">' + esc(cityList.length + ' 座 · ' + U.phaseName(maxCityPhase)) + '</span>'
      });
    } else {
      html += '<button type="button" class="kpi-card kpi-card-empty" data-action="switch-tab" data-tab="city">' +
        '<div class="kpi-top"><span class="kpi-label">足球城 · 城市政绩工程</span><span class="kpi-ico" style="color:#A8792B">' + icon('city', 17) + '</span></div>' +
        '<div class="kpi-value-row"><span class="kpi-value kpi-value-text">尚未立项</span></div>' +
        '<div class="kpi-sub">选择一座城市，用足球拉动文旅、就业与税收——但别让它变成空城。</div>' +
        '<div class="kpi-bottom"><span class="kpi-link">前往选址 ' + icon('arrowRight', 13) + '</span><span></span></div></button>';
    }
    html += '</div>';

    // 图表
    html += '<div class="chart-row">' +
      '<section class="panel chart-panel"><div class="panel-head"><div><h3>改革曲线</h3><p>四项核心指标随阶段变化（0—100）</p></div>' + U.legend(CHART_SERIES) + '</div>' + U.lineChart(hist, CHART_SERIES) + '</section>' +
      '<section class="panel radar-panel"><div class="panel-head"><div><h3>六维评估</h3><p>当前任期表现的综合画像</p></div></div>' + U.radarChart(dims) +
      '<div class="radar-legend">' + U.RADAR_AXES.map(function (ax) { return '<div><span>' + ax.name + '</span><strong>' + Math.round(dims[ax.key]) + '</strong></div>'; }).join('') + '</div>' +
      '</section></div>';

    // 底部：新闻 + 赛果 + 荣誉
    const latestNews = s.news.slice(0, 4);
    const lastRes = s.national.lastResults || [];
    html += '<div class="dash-bottom">' +
      '<section class="panel news-panel"><div class="panel-head"><div><h3>最新报道</h3><p>官方媒体、专业媒体与自媒体的不同声部</p></div><button class="link-btn" data-action="switch-tab" data-tab="media">全部舆情 ' + icon('arrowRight', 13) + '</button></div><div class="news-list">' +
      latestNews.map(function (n) { return newsItem(n, { compact: true }); }).join('') + '</div></section>' +
      '<div class="dash-side">' +
      '<section class="panel results-panel"><div class="panel-head"><div><h3>上期赛场</h3><p>国字号与联赛最新战报</p></div><button class="link-btn" data-action="switch-tab" data-tab="national">国家队 ' + icon('arrowRight', 13) + '</button></div>' +
      (lastRes.length ? '<div class="result-list">' + lastRes.map(function (r) {
        const t = U.teamInfo(r.team);
        return '<div class="result-row"><span class="team-chip">' + esc(t.glyph) + '</span><div class="result-main"><div class="result-name">' + esc(r.name) + '</div><div class="result-label">' + esc(r.label) + '</div></div><span class="tier-badge ' + U.resultTone(r.tier) + '">' + (r.tier >= 4 ? icon('star', 11) + ' 突破' : r.tier === 1 ? '失利' : r.tier === 2 ? '过关' : '达标') + '</span></div>';
      }).join('') + '</div>' : '<div class="empty-block">' + icon('calendar', 22) + '<p>新周期还没有比赛记录。<br>处理待办事件后，点击“推进季度”查看首期战报（国际比赛与联赛在每半年节点结算）。</p></div>') +
      '</section>' +
      '<section class="panel honors-panel"><div class="panel-head"><div><h3>荣誉墙</h3><p>已解锁 ' + s.achievements.length + ' / ' + D.ACHIEVEMENTS.length + ' 项里程碑</p></div></div>' +
      (s.influencers && s.influencers.posts && s.influencers.posts.length ? '<div class="ov-influencer-strip">' + icon('media', 13) + ' 全网热度 ' + Math.round(s.influencers.heat) + '/100 · 网红 ' + (s.influencers.posts[0] ? esc(s.influencers.posts[0].name) + '：' + esc(s.influencers.posts[0].text.slice(0, 28)) + '…' : '') + '</div>' : '') +
      (s.achievements.length ? '<div class="honor-chips">' + s.achievements.map(function (a) { return '<span class="honor-chip" title="' + esc(a.desc) + '">' + icon('star', 12) + esc(a.name) + '</span>'; }).join('') + '</div>' : '<div class="empty-block small"><p>还没有解锁荣誉。<br>青训人口、亚洲杯、世界杯、足球城与清廉治理都可能留下里程碑。</p></div>') +
      '</section></div></div>';

    html += '</div>';
    return html;
  }

  /* ============================================================
   * 政策中心
   * ============================================================ */
  function policyCard(s, p) {
    const dom = D.DOMAINS[p.domain];
    const lvl = E.policyLevel(s, p.id);
    const chk = E.canBuyPolicy(s, p.id);
    const next = lvl < p.levels.length ? p.levels[lvl] : null;
    const attempt = E.getPolicyAttemptInfo ? E.getPolicyAttemptInfo(s, p.id) : null;
    let html = '<article class="policy-card ' + (lvl > 0 ? 'is-active' : '') + '" style="--dom-color:' + dom.color + ';--dom-soft:' + dom.soft + '">';
    html += '<div class="policy-head"><div class="policy-glyph">' + esc(p.glyph) + '</div><div class="policy-title-wrap"><div class="policy-domain">' + esc(dom.name) + ' · <span class="policy-lvl-tag">' + (lvl > 0 ? '已实施 Lv.' + lvl : '未实施') + '</span></div><h3>' + esc(p.name) + '</h3></div><div class="lvl-pips" title="改革等级 ' + lvl + '/3"><i class="' + (lvl >= 1 ? 'on' : '') + '"></i><i class="' + (lvl >= 2 ? 'on' : '') + '"></i><i class="' + (lvl >= 3 ? 'on' : '') + '"></i></div></div>';
    html += '<p class="policy-desc">' + esc(p.desc) + '</p>';
    html += '<div class="policy-refs">' + p.refs.map(function (r) { return '<span>' + esc(r) + '</span>'; }).join('') + '</div>';
    html += '<div class="policy-steps">' + p.levels.map(function (lv, i) {
      const cls = i < lvl ? 'done' : (i === lvl ? 'next' : '');
      return '<div class="pstep ' + cls + '"><span class="pstep-dot">' + (i < lvl ? icon('check', 11) : (i + 1)) + '</span><span class="pstep-name">' + esc(lv.name) + '</span></div>';
    }).join('') + '</div>';
    if (next) {
      const cost = E.getPolicyCost(next), up = E.getPolicyUpkeep(next);
      html += '<div class="policy-next">';
      html += '<div class="next-label"><span>下一步</span><strong>Lv.' + (lvl + 1) + ' · ' + esc(next.name) + '</strong></div>';
      // 政策只展示“对足球有好处”的正面内容：不显示派系反应，也不显示任何负面数值
      const benefitEff = Object.assign({}, next.effects || {});
      if (next.instant && typeof next.instant === 'object') {
        Object.keys(next.instant).forEach(function (k) {
          if (D.FACTIONS[k]) return;
          const v = next.instant[k];
          if (typeof v === 'number') benefitEff[k] = (benefitEff[k] || 0) + v;
        });
      }
      const policyBenefit = benefitBlock(benefitEff, { footballOnly: true, label: '对足球的好处' });
      if (policyBenefit) html += policyBenefit;
      if (attempt && !attempt.maxed) {
        const dirDef = attempt.dirAff && attempt.dirAff.direction && D.DIRECTION_MAP ? D.DIRECTION_MAP[attempt.dirAff.direction] : null;
        const dirTxt = attempt.dirAff && attempt.dirAff.primary ? '契合主倾向「' + (dirDef ? dirDef.name : '') + '」 · 成功率 +12%' : attempt.dirAff && attempt.dirAff.secondary ? '契合次倾向「' + (dirDef ? dirDef.name : '') + '」 · 成功率 +6%' : '与你的发展倾向不直接相关';
        const mm = s.metrics;
        const psOn = !!(attempt.publicSupport || (mm.mediaOfficial >= 75 && mm.mediaSelf >= 75 && mm.fanTrust >= 75));
        const psTxt = '舆情监督：官媒评价 ' + Math.round(mm.mediaOfficial) + ' · 自媒体口碑 ' + Math.round(mm.mediaSelf) + ' · 球迷信任 ' + Math.round(mm.fanTrust) + (psOn ? '（三项均 ≥75，实施成功率 +12%）' : '（三项均 ≥75 时实施成功率 +12%）');
        html += '<div class="plan-box ' + ((attempt.failures || 0) > 0 ? 'has-fail' : '') + '">' +
          '<div class="plan-line"><span>当前部署计划</span><strong>' + esc(attempt.planName) + '</strong><em>预计成功率 ' + attempt.chancePct + '%</em></div>' +
          '<div class="plan-sub"><span>' + icon('target', 12) + ' ' + esc(dirTxt) + '</span><span class="ps-line ' + (psOn ? 'is-on' : '') + '">' + icon(psOn ? 'check' : 'info', 11) + ' ' + esc(psTxt) + '</span>' +
          (attempt.localFA ? '<span class="localfa-line ' + (attempt.localFA.penaltyActive ? 'is-warn' : attempt.localFA.bonusActive ? 'is-on' : '') + '">' + icon('users', 11) + ' 地方足协：' + esc(attempt.localFA.summary) + ' <button type="button" class="link-btn" data-action="switch-tab" data-tab="localfa">查看地方足协 ' + icon('arrowRight', 10) + '</button></span>' : '') +
          ((attempt.failures || 0) > 0 ? '<span class="plan-fail">' + icon('alert', 11) + ' 上次受阻：' + esc(attempt.lastReason) + '（已尝试 ' + attempt.attempts + ' 次，推进动能 +' + Math.round((attempt.momentum || 0) * 100) + '%）</span>' : '') + '</div>' +
          ((attempt.failures || 0) > 0 ? '<div class="plan-next">点击「重新部署」将以当前修订方案继续推进；若再次受阻，将自动切换下一套备选方案：<b>' + esc(attempt.nextPlanName) + '</b></div>' : '') +
          '<div class="plan-warn">' + icon('info', 11) + ' <span>改革不可能一次成功：可能因派系阻挠、市场遇冷、舆论与家长质疑、行政协调或预算程序而失败。失败仍消耗 ' + next.ap + ' 行动点并损耗约 ' + attempt.failCost + ' 亿前期经费，但会积累推进动能（下次成功率 +12%，最高 +42%），可重新点击继续部署下一套方案。</span></div>' +
          '</div>';
      }
      if (attempt && attempt.youthReq) {
        const rq = attempt.youthReq;
        const reqChip = function (label, have, need, isQuality) {
          const ok = have >= need;
          const fh = isQuality ? Math.round(have) : Number(have).toLocaleString('en-US');
          const fn = isQuality ? need : Number(need).toLocaleString('en-US');
          return '<span class="yreq-chip ' + (ok ? 'is-ok' : 'is-miss') + '">' + icon(ok ? 'check' : 'alert', 11) + ' ' + label + ' <b>' + fh + '</b> / ' + fn + '</span>';
        };
        html += '<div class="plan-box youth-req-box ' + (rq.met ? 'is-met' : 'is-unmet') + '">' +
          '<div class="plan-line"><span>青训资源保障（目标 ' + rq.label + '）</span><em>' + (rq.met ? '资源已满足' : '资源不足 · 暂不可实施') + '</em></div>' +
          '<div class="yreq-chips">' + reqChip('教练数量', rq.have.coaches, rq.coaches, false) + reqChip('教练质量', rq.have.quality, rq.quality, true) + reqChip('青训基地', rq.have.bases, rq.bases, false) + reqChip('体育场/场地', rq.have.stadiums, rq.stadiums, false) + '</div>' +
          '<div class="plan-next">教练数量与质量通过「青训教练培养体系」提升；青训基地与体育场通过「企业与投资」的合作项目或「社会与区域」的公共设施、县域覆盖与足球城增加，也可在「青训资源保障」面板直接新建基地、改造体育场或扩编教练队伍（无硬上限，但每阶段需持续支付维护费）。<button type="button" class="link-btn" data-action="switch-tab" data-tab="youth">查看青训资源保障 ' + icon('arrowRight', 11) + '</button></div>' +
          '</div>';
      }
      if (attempt && attempt.resistanceGuard && attempt.resistanceGuard.active) {
        html += '<div class="plan-box resistance-box"><div class="plan-line"><span>青训改革推进环境</span><em>按正常成功率推进 · 生效效果约 ' + Math.round(attempt.resistanceGuard.factor * 100) + '%</em></div><div class="plan-sub"><span>' + icon('info', 11) + ' ' + esc(attempt.resistanceGuard.summary) + '</span></div></div>';
      } else if (attempt && attempt.resistanceGuard && !attempt.resistanceGuard.active) {
        html += '<div class="plan-box resistance-box is-support"><div class="plan-line"><span>青训改革推进环境</span><em>已获追风少年公开支持 · 效果 100%</em></div><div class="plan-sub"><span>' + icon('check', 11) + ' ' + esc(attempt.resistanceGuard.summary) + '</span></div></div>';
      }
      html += '<div class="policy-meta"><span>' + icon('coin', 13) + ' 资金 <b>' + cost + ' 亿</b></span><span>' + icon('target', 13) + ' 行动点 <b>' + next.ap + '</b></span><span>' + icon('trend', 13) + ' 维护 <b>' + up + ' 亿/阶段</b></span>' + (next.income ? '<span class="income">收入 +' + next.income + ' 亿/阶段</span>' : '') + '</div>';
      html += '<div class="policy-cta">';
      const ctaLabel = attempt && attempt.failures > 0 ? '重新部署 · 继续推进' : (lvl === 0 ? '实施改革' : '升级至 Lv.' + (lvl + 1));
      if (chk.ok) html += '<button type="button" class="btn btn-dark btn-block" data-action="buy-policy" data-id="' + p.id + '">' + ctaLabel + ' ' + icon('arrowRight', 15) + '</button>';
      else html += '<button type="button" class="btn btn-disabled btn-block" disabled>' + ctaLabel + '</button><div class="lock-reason">' + icon('lock', 13) + ' ' + esc(chk.reason || '条件未满足') + '</div>';
      html += '</div></div>';
    } else {
      html += '<div class="policy-maxed">' + icon('check', 15) + ' 已满级 · 改革进入制度定型阶段</div>';
    }
    html += '</article>';
    return html;
  }

  function viewPolicies(s, ui) {
    const filter = ui.policyDomain || 'all';
    const list = D.POLICIES.filter(function (p) { return filter === 'all' || p.domain === filter; });
    const totalLv = D.POLICIES.reduce(function (a, p) { return a + E.policyLevel(s, p.id); }, 0);
    let html = '<div class="view view-policies">';
    const totalPolicyLv = D.POLICIES.reduce(function (a, p) { return a + p.levels.length; }, 0);
    html += pageHead('POLICY DESK', '政策改革', D.POLICIES.length + ' 项改革、' + totalPolicyLv + ' 个台阶，覆盖青训与体教、联赛与俱乐部、治理、经济、国家队等细分专项计划。<br>每一级政策都是一份需要“部署实施”的命名计划：点击实施会消耗行动点，并可能因派系阻挠、市场遇冷、舆论质疑或行政协调而失败；失败后需重新部署修订方案继续推进，直到成功落地。', '<div class="head-stat"><span>已实施改革台阶</span><strong>' + totalLv + ' <small>/ ' + totalPolicyLv + '</small></strong></div><div class="head-stat"><span>每阶段净结余</span><strong class="' + (E.getNet(s) >= 0 ? 'pos' : 'neg') + '">' + (E.getNet(s) >= 0 ? '+' : '') + E.getNet(s) + ' <small>亿</small></strong></div>');
    const _prof = E.normalizeProfile ? E.normalizeProfile(s.profile) : (s.profile || { name: '陈远', primary: 'grassroots', secondary: 'media' });
    const _pd = D.DIRECTION_MAP ? D.DIRECTION_MAP[_prof.primary] : null;
    const _sd = _prof.secondary && D.DIRECTION_MAP ? D.DIRECTION_MAP[_prof.secondary] : null;
    html += '<div class="policy-profile-banner"><span class="pb-glyph">' + (_pd ? esc(_pd.glyph) : '主') + '</span><div><strong>' + esc(_prof.name) + ' 的发展倾向</strong><span>主倾向：<b>' + esc(_pd ? _pd.name + '（' + _pd.title + '）' : _prof.primary) + '</b>' + (_sd ? ' · 次倾向：<b>' + esc(_sd.name + '（' + _sd.title + '）') + '</b>' : '') + '。对应方向政策实施成功率 +12% / +6%，派系关系开局 +8 / +4；其他方向仍可推进，只是没有倾向加成。</span></div></div>';
    const rbal = E.getNationalReleaseBalanceOverview ? E.getNationalReleaseBalanceOverview(s) : null;
    if (rbal) {
      html += '<div class="policy-release-banner"><span class="prb-glyph">衡</span><div><strong>国家队 vs 联赛俱乐部（含海外）放人平衡：' + esc(rbal.current.label) + '</strong><span>国家队保障体系、技术路线与青训大纲、俱乐部治理/转播/转会治理、留洋与海外青训、全国青少年联赛等政策会缓冲或放大该平衡的效果：当前男足战力修正 ' + ((rbal.seniorMod || 0) > 0 ? '+' : '') + (rbal.seniorMod || 0) + '、U 系列 ' + ((rbal.youthMod || 0) > 0 ? '+' : '') + (rbal.youthMod || 0) + '，拒放风险 ×' + rbal.conflictMult + '。<button type="button" class="link-btn" data-action="switch-tab" data-tab="national">前往国家队页随时调整 ' + icon('arrowRight', 12) + '</button></span></div></div>';
    }
    const legacyList = E.getLegacyReformsOverview ? E.getLegacyReformsOverview(s) : [];
    if (legacyList.length) {
      const done = legacyList.filter(function (x) { return x.resolved; }).length;
      html += '<section class="panel legacy-panel"><div class="panel-head"><div><h3>接过的足球遗产：前几任政策、战绩与体制惯性的延续影响</h3><p>这些不是新主席造成的，但都会在新任期开局直接改变指标、资金与各方关系；每一条都列出了化解方向——推进对应政策至指定等级，就能把前任遗留转成改革成果。</p></div><span class="faint-tag">已化解 ' + done + ' / ' + legacyList.length + '</span></div><div class="legacy-grid">' + legacyList.map(function (x) {
        return '<article class="legacy-card ' + (x.resolved ? 'is-resolved' : '') + '"><div class="legacy-top"><span class="legacy-glyph">' + esc(x.glyph) + '</span><div><span class="legacy-meta">' + esc(x.era) + ' · ' + esc(x.category) + '</span><h4>' + esc(x.title) + '</h4></div><em class="legacy-tag ' + (x.resolved ? 'ok' : 'open') + '">' + (x.resolved ? '已化解' : '延续中') + '</em></div><p class="legacy-desc">' + esc(x.desc) + '</p>' + (x.resolvePolicy ? '<div class="legacy-resolve">' + icon(x.resolved ? 'check' : 'arrowRight', 12) + ' <span>' + (x.resolved ? esc(x.resolveText) : '化解方向：推进「' + esc(x.resolvePolicyName) + '」至 Lv.' + x.resolveLevel + '（当前 Lv.' + x.currentLevel + '）——' + esc(x.resolveText)) + '</span></div>' : '') + '</article>';
      }).join('') + '</div></section>';
    }
    html += '<div class="filter-bar">';
    const pills = [{ id: 'all', name: '全部政策', glyph: '全', color: '#14231D', soft: '#EAE6DA', count: D.POLICIES.length }].concat(D.POLICIES.reduce(function (arr, p) {
      const d = D.DOMAINS[p.domain];
      let found = arr.find(function (x) { return x.id === p.domain; });
      if (!found) { found = { id: p.domain, name: d.name, glyph: d.glyph, color: d.color, soft: d.soft, count: 0 }; arr.push(found); }
      found.count++; return arr;
    }, []));
    pills.forEach(function (pl) {
      html += '<button type="button" class="filter-pill ' + (filter === pl.id ? 'active' : '') + '" data-action="policy-filter" data-filter="' + pl.id + '" style="--pill-color:' + pl.color + ';--pill-soft:' + pl.soft + '"><span>' + esc(pl.glyph) + '</span>' + esc(pl.name) + ' <em>' + pl.count + '</em></button>';
    });
    html += '</div>';
    html += '<div class="policy-grid">' + list.map(function (p) { return policyCard(s, p); }).join('') + '</div>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 青训与体教
   * ============================================================ */
  function youthHypePanel(s) {
    const yh = E.getYouthHypeOverview(s);
    const coop = yh.cooperation || { active: false, eligible: false, needPro: 0, suspicionActive: false, suspicionLeft: 0 };
    const statusCls = coop.active ? 'is-endorsed' : yh.regulated ? 'is-regulated' : yh.endorsed ? 'is-endorsed' : 'is-active';
    const statusText = coop.active ? '已合作共建' : yh.regulated ? ('备案沟通中 · 剩余 ' + yh.regulatedLeft + ' 个阶段') : yh.endorsed ? '已获足协合作认定' : '常规运营中';
    const pct = Math.max(0, Math.min(100, Math.round(yh.vanity)));
    const partnerHtml = yh.partners.length
      ? yh.partners.map(function (e) { return '<span class="yh-partner"><b>' + esc(e.glyph || '企') + '</b>' + esc(e.name) + '<em>' + esc(e.sectorName) + '</em></span>'; }).join('')
      : '<span class="faint">暂无企业公开合作；随着赛事规模与内容传播扩大，相关企业可能加入其青训赛事合作网络。</span>';
    const feed = yh.history.length
      ? '<div class="yh-feed">' + yh.history.slice(0, 4).map(function (h) { return '<div class="yh-feed-row ' + (h.tone === 'pos' ? 'pos' : h.tone === 'neg' ? 'neg' : '') + '"><span>' + esc(h.year || '') + '</span><p>' + esc(h.text) + '</p></div>'; }).join('') + '</div>'
      : '<div class="empty-block small"><p>暂时还没有记录。推进阶段后，追风少年的赛事、合作与青训动态会显示在这里。</p></div>';
    let html = '<section class="panel yh-panel" id="youth-hype-section">';
    html += '<div class="panel-head"><div><h3>社会青训赛事观察：「' + esc(yh.brand) + '」</h3><p>「' + esc(yh.brand) + '」是一家以国际青少年足球邀请赛、赛事报名、夏令营与短视频内容为主的社会青训机构：通过组织 U9—U12 孩子参加各国 U 系列青少年杯赛与国际青少年邀请赛，让孩子获得更多比赛机会与展示平台，也走出过少数进入职业梯队的球员；另一方面，赛事成绩与内容传播导向会让孩子较早面对胜负与外界关注，占用一部分系统训练时间，对训练节奏、心态与基本功积累带来影响；机构也会联合合作企业，就青训赛事组织与商业开发向足协表达意见，对青训政策推进形成一定影响。若他们能稳定向职业联赛与国家队输送球员，足协也可以选择与其合作共建，而不是简单否定——但这会短暂引发地方足协的疑虑与观望。</p></div><span class="yh-status ' + statusCls + '">' + esc(statusText) + '</span></div>';
    html += '<div class="yh-top">' +
      '<div class="yh-brand-card"><span class="yh-brand-glyph">追</span><div><strong>' + esc(yh.brand) + ' <em>创始人：' + esc(yh.owner) + '</em></strong><p>以国际青少年赛事奖杯、赛事报名、夏令营与内容传播为主要业务：给孩子提供比赛与展示平台，同时需要平衡赛事曝光、商业活动与日常训练；天赋突出的苗子仍有机会进入职业梯队，多数孩子则需要在比赛、曝光与基础训练之间找到合适节奏。</p></div></div>' +
      '<div class="yh-stats">' +
        '<div><span>热度 / 影响力</span><strong>' + Math.round(yh.heat) + ' <small>/ 100</small></strong></div>' +
        '<div><span>国际青少年赛事奖杯</span><strong>' + yh.trophies + ' <small>座</small></strong></div>' +
        '<div><span>赛事 / 商业收入</span><strong>' + num(yh.commercial, 1) + ' <small>亿</small></strong></div>' +
        '<div><span>参与少儿</span><strong>' + yh.kids + ' <small>人</small></strong></div>' +
        '<div><span>走出职业球员 / 国家队考察</span><strong>' + (yh.proPlayers || 0) + ' <small>/ ' + (yh.nationalPlayers || 0) + ' 人</small></strong></div>' +
        '<div><span>对青训政策推进的影响</span><strong>' + Math.round((yh.policyDrag || 0) * 100) + ' <small>%</small></strong></div>' +
      '</div></div>';
    html += '<div class="yh-mid">' +
      '<div class="yh-vanity"><div class="yh-vanity-top"><span>赛事曝光对少儿球员的影响</span><strong>' + Math.round(yh.vanity) + ' / 100</strong></div><div class="bar ' + U.barTone(100 - Math.round(yh.vanity)) + '"><i style="width:' + pct + '%"></i></div><p>' + esc(yh.riskLabel) + ' · 曝光、奖杯与商业活动增多时，少儿球员的训练专注度、自律与基本功积累会受到一定影响；天赋突出的球员仍具备进入职业梯队的潜力。</p></div>' +
      '<div class="yh-partners"><span class="yh-sub">合作企业网络（' + yh.partners.length + '）</span><div class="yh-partner-list">' + partnerHtml + '</div></div>' +
      '</div>';
    html += feed;
    html += '<div class="yh-coop ' + (coop.active ? 'is-active' : coop.eligible ? 'is-ready' : '') + '">' +
      '<div class="yh-coop-head"><strong>民间商业青训合作共建</strong><span class="yh-coop-tag ' + (coop.active ? 'is-on' : '') + '">' + (coop.active ? '已合作共建' : coop.eligible ? '可探索合作' : '尚未达到门槛') + '</span></div>' +
      '<p>' + (coop.active
        ? '足协已与「' + esc(yh.brand) + '」开展合作共建：官方青训提供教练培训、文化教育与选材通道，追风少年继续以商业赛事与青训营培养球员。' + (coop.suspicionActive ? ' <b class="neg">地方足协对此持怀疑态度（观察期剩余 ' + coop.suspicionLeft + ' 个阶段），地方配合度与政策落地暂时打折。</b>' : ' 地方足协的疑虑已逐步缓和。')
        : '追风少年正在尝试把少数孩子送进职业梯队与国家队视野。若他们能稳定向职业联赛与国家队输送球员（当前职业球员 ' + (yh.proPlayers || 0) + ' 人 · 国家队考察 ' + (yh.nationalPlayers || 0) + ' 人；至少需要 2 名职业球员' + (coop.needPro ? '，还差 ' + coop.needPro + ' 名' : '，已达到门槛') + '），足协可以选择与其合作共建，而不是简单否定。注意：合作会短暂引发地方足协的疑虑与观望，并拉低关系，需要慎重权衡。') +
      '</p></div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 规范指引、合作共建与地方足协对话会已移至页面上方「民间商业青训体系」独立面板操作；相关抉择也会在阶段推进中或私人邮件里出现。<a class="link-btn" href="#private-youth-section">前往民间商业青训体系面板 ' + icon('arrowRight', 12) + '</a> <button type="button" class="link-btn" data-action="switch-tab" data-tab="media">去舆情监督看网红发声 ' + icon('arrowRight', 12) + '</button></div>';
    html += '</section>';
    return html;
  }

  function grassrootsYouthPanel(s) {
    const gy = E.getGrassrootsYouthOverview(s);
    const groupsHtml = (gy.groups || []).map(function (g) {
      const links = [];
      if (g.localFaName) links.push('<span class="gy-link gy-link-fa">地方足协：' + esc(g.localFaName) + '</span>');
      if (g.clubName) links.push('<span class="gy-link">俱乐部青训：' + esc(g.clubName) + '</span>');
      if (g.schoolName) links.push('<span class="gy-link">学校网点：' + esc(g.schoolName) + '</span>');
      return '<article class="gy-card"><div class="gy-card-head"><span class="gy-glyph">' + esc(g.glyph || '青') + '</span><div><strong>' + esc(g.name) + ' <em>' + esc(g.platform) + '</em></strong><span>' + esc(g.region || '基层与社区') + ' · ' + esc(g.focus || '公益青训') + '</span>' + (g.model ? '<span class="gy-model">' + esc(g.model) + '</span>' : '') + '</div></div><p>' + esc(g.desc || '') + '</p>' + (links.length ? '<div class="gy-links">' + links.join('') + '</div>' : '') + '</article>';
    }).join('');
    const feed = gy.history.length
      ? '<div class="yh-feed gy-feed">' + gy.history.slice(0, 3).map(function (h) { return '<div class="yh-feed-row"><span>' + esc(h.year || '') + '</span><p>' + esc(h.text) + '</p></div>'; }).join('') + '</div>'
      : '<div class="empty-block small"><p>推进阶段后，民间青训团体培养与推荐苗子的动态会记录在这里。</p></div>';
    let html = '<section class="panel gy-panel">';
    html += '<div class="panel-head"><div><h3>基层民间青训团体观察</h3><p>这里汇集 ' + (gy.groups || []).length + ' 家基层民间青训机构：既有山区与县城的公益团队，也有依托地方足协、各级联赛俱乐部青训梯队与学校校园足球网点共建的社区、县域青训组织。它们以义务或低收费训练为主，教孩子基本功、文化课与团队合作，为基层孩子保留持续踢球的平台，并持续向职业梯队与校园足球推荐苗子，补充青训人口、校园覆盖与青训质量。</p></div><span class="gy-status">基层反馈 ' + Math.round(gy.trust) + ' / 100</span></div>';
    html += '<div class="gy-grid">' + groupsHtml + '</div>';
    html += '<div class="gy-stats">' +
      '<div><span>累计推荐/输送苗子</span><strong>' + gy.offered + ' <small>人</small></strong></div>' +
      '<div><span>覆盖孩子</span><strong>' + gy.kids + ' <small>人</small></strong></div>' +
      '<div><span>基层教练</span><strong>' + gy.coaches + ' <small>人</small></strong></div>' +
      '<div><span>每年贡献</span><strong>+青训人口 / 覆盖 / 质量</strong></div>' +
      '</div>';
    html += feed;
    html += '<div class="table-note">' + icon('info', 13) + ' 不同类型的青训机构各有侧重：赛事曝光型机构提供国际比赛与展示平台，基层民间团体则与地方足协、俱乐部梯队和校园网点紧密协作，侧重普及与基础训练。可前往 <button type="button" class="link-btn" data-action="switch-tab" data-tab="policies">政策改革</button> 推进县域足球、校园足球与球探网络，或到 <button type="button" class="link-btn" data-action="switch-tab" data-tab="media">舆情监督</button> 了解基层青训动态。</div>';
    html += '</section>';
    return html;
  }

  function lowAgePanel(s) {
    const ov = E.getLowAgeDevelopmentOverview(s);
    const res = ov.resistance || { active: false, factor: 1, summary: '' };
    const cards = ov.principles.map(function (it) {
      return '<article class="la-card ' + (it.status ? 'is-on' : '') + '">' +
        '<div class="la-head"><span class="la-glyph">' + esc(it.glyph) + '</span><div><strong>' + esc(it.title) + '</strong><em>' + (it.status ? '已落地' : '待推进') + '</em></div></div>' +
        '<p>' + esc(it.principle) + '</p><span class="la-status">' + esc(it.note) + '</span>' +
        '<button type="button" class="link-btn" data-action="goto-domain" data-domain="' + it.domain + '">推进「' + esc(it.policyName) + '」 ' + icon('arrowRight', 11) + '</button></article>';
    }).join('');
    let html = '<section class="panel lowage-panel" id="lowage-section"><div class="panel-head"><div><h3>青训希望方策：低龄培养方向</h3><p>英格兰、西班牙、法国、阿根廷/巴西等青训体系的共同做法：14 岁以前以球感、技术、决策与创造力培养为主，不急于用比分和固定位置定型；同时通过校园、社区与县区平台保留 12 岁后的踢球通道，扩大青训选材面。下面是五项原则的落地情况。</p></div><div class="la-index"><span>低龄培养成熟度（实际生效）</span><strong>' + Math.round(ov.effectiveIndex != null ? ov.effectiveIndex : ov.index) + ' <small>/ 100</small></strong>' + (res.active ? '<em class="la-index-sub">名义 ' + Math.round(ov.index) + ' · 当前生效系数 ' + Math.round(res.factor * 100) + '%</em>' : '') + '</div></div>';
    html += '<div class="la-resistance ' + (res.active ? 'is-resisting' : 'is-support') + '">' + icon(res.active ? 'info' : 'check', 14) + ' <span>' + (res.active ? '政策推进环境：' : '已获支持：') + esc(res.summary || '') + '</span></div>';
    html += '<div class="la-summary"><div><span>青训希望方策</span><strong>Lv.' + ov.lowTech + ' / 3</strong></div><div><span>青苗成长方策</span><strong>Lv.' + ov.keepKids + ' / 3</strong></div><div><span>当前培养阶段</span><strong>' + esc(ov.summary) + '</strong></div></div>';
    html += '<div class="la-grid">' + cards + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 青训希望方策 Lv.1—3 会逐级提升 U9—U15 球员的成长收益（U13 以下收益更高）；青苗成长方策侧重扩大青训人口与校园覆盖。两项分别属于「职业青训」与「体育教育」政策板块，可在政策改革中单独推进；实施前需要满足对应等级的教练数量、教练质量、青训基地与体育场要求（见上方青训资源保障）。</div></section>';
    return html;
  }

  function youthResourcePanel(s) {
    const r = E.getYouthResourceOverview(s);
    const fmtInt = function (v) { return Number(v || 0).toLocaleString('en-US'); };
    const reqCell = function (have, need) {
      const ok = have >= need;
      return '<span class="yreq-val ' + (ok ? 'is-ok' : 'is-miss') + '">' + icon(ok ? 'check' : 'alert', 10) + ' ' + esc(String(have)) + ' / ' + esc(String(need)) + '</span>';
    };
    const tierRows = r.tiers.map(function (t) {
      return '<div class="yreq-row ' + (t.met ? 'is-met' : '') + '"><div class="yreq-tier"><strong>' + esc(t.label) + '</strong><em>' + (t.met ? '已满足' : '未满足') + '</em>' + (t.refNote ? '<span class="yreq-tier-ref">' + esc(t.refNote) + '</span>' : '') + '</div>' +
        '<div class="yreq-cell"><span>教练数量</span>' + reqCell(fmtInt(r.coaches), fmtInt(t.coaches)) + '</div>' +
        '<div class="yreq-cell"><span>教练质量</span>' + reqCell(Math.round(r.coachQuality), t.quality) + '</div>' +
        '<div class="yreq-cell"><span>青训基地</span>' + reqCell(r.bases, t.bases) + '</div>' +
        '<div class="yreq-cell"><span>体育场/场地</span>' + reqCell(r.stadiums, t.stadiums) + '</div></div>';
    }).join('');
    const src = r.facilitySources || {};
    const ent = src.enterprise || { youth: 0, city: 0, bases: 0, stadiums: 0 };
    const soc = src.society || { facilities: 0, stadiumAsset: 0, countyCoverage: 0, bases: 0, stadiums: 0 };
    const cities = src.cities || { operational: 0, bases: 0, stadiums: 0 };
    const built = r.built || { bases: 0, stadiums: 0, coaches: 0, arrears: 0 };
    const csLv = E.policyLevel(s, 'coach_pipeline');
    const metCount = r.tiers.filter(function (t) { return t.met; }).length;
    const mt = r.maintenance || { total: 0, coachCost: 0, baseCost: 0, stadiumCost: 0, detail: '' };
    const sp = r.surplus || { strength: 0, qualityBonus: 0, popBonus: 0, growthBonus: 0, label: '' };
    let html = '<section class="panel yreq-panel" id="youth-resource-section"><div class="panel-head"><div><h3>青训资源保障：教练 · 基地 · 体育场</h3><p>开展「职业青训」与「体育教育」政策需要相应的青训资源支撑：每一级政策对青训教练数量、教练质量、青训基地与体育场都有门槛，资源达标后对应政策才会解锁实施或升级。数量门槛参照德国、日本、韩国、西班牙/英格兰的青训体系规模，按游戏口径缩放。资源数量没有硬上限、越多越好：教练、基地与场地越充足，青训质量与梯队成长获得的富余加成越高；但资源不是建好就一劳永逸——每阶段都要按数量支付维护费，建得越多维护越贵，账户赤字时还会因维护欠费而失修或流失。</p></div><div class="la-index"><span>青训资源满足度</span><strong>' + metCount + ' <small>/ ' + r.tiers.length + ' 级</small></strong></div></div>';
    html += '<div class="yreq-stats">' +
      '<div><span>在册青训教练</span><strong>' + fmtInt(r.coaches) + ' <small>人</small></strong><em>教练员培养体系 Lv.' + csLv + ' · 自聘 ' + fmtInt(built.coaches) + ' 人 · 维护 ' + mt.coachCost + ' 亿/阶段（每 2 万人约 1 亿）</em></div>' +
      '<div><span>教练质量</span><strong>' + Math.round(r.coachQuality) + ' <small>/ 100</small></strong><em>由培养体系、研修与青训政策提升</em></div>' +
      '<div><span>青训基地</span><strong>' + r.bases + ' <small>个</small></strong><em>企业 / 社会 / 足球城 / 自建 ' + built.bases + ' 座 · 维护 ' + mt.baseCost + ' 亿/阶段（0.1 亿/座）</em></div>' +
      '<div><span>体育场与场地</span><strong>' + r.stadiums + ' <small>个</small></strong><em>企业 / 社会 / 足球城 / 自建 ' + built.stadiums + ' 处 · 维护 ' + mt.stadiumCost + ' 亿/阶段（0.05 亿/处）</em></div>' +
      '</div>';
    html += '<div class="yreq-maint-grid">' +
      '<div class="yreq-maint-card"><span>青训资源维护成本（每阶段）</span><strong>' + mt.total + ' <small>亿/阶段</small></strong><p>' + esc(mt.detail || '') + '。已计入「财务与预算 · 支出预算 · 青训与校园足球」；无论资源来自企业、社会、足球城还是自建，都要按数量持续维护。' + (built.arrears ? ' <b class="neg">当前已连续 ' + built.arrears + ' 个阶段维护欠费，自建资源正在流失。</b>' : '') + '</p></div>' +
      '<div class="yreq-maint-card is-bonus"><span>富余资源加成（越多越好）</span><strong>+' + sp.qualityBonus + ' <small>青训质量目标</small> · +' + sp.growthBonus + ' <small>梯队成长/阶段</small></strong><p>资源强度 ' + sp.strength + '（达到 Lv.3 门槛为 1.0）· ' + esc(sp.label) + '。在册教练、基地与场地越多，加成越高；超过门槛后仍有效，但边际收益递减，而维护费会随数量线性累加。</p></div>' +
      '</div>';
    html += '<div class="yreq-table"><div class="yreq-row yreq-head"><div class="yreq-tier"><strong>政策等级</strong><em>当前 / 需要</em></div><div class="yreq-cell"><span>教练数量</span></div><div class="yreq-cell"><span>教练质量</span></div><div class="yreq-cell"><span>青训基地</span></div><div class="yreq-cell"><span>体育场/场地</span></div></div>' + tierRows + '</div>';
    // 建设行动卡片：数量无硬上限，建设费递增，维护费持续
    const buildCards = (r.builds || []).map(function (b) {
      const st = E.getActionState(s, b.actionId);
      const act = D.ACTIONS[b.actionId] || {};
      const costTxt = E.formatMoney(b.nextCost);
      const afterCostTxt = E.formatMoney(Math.round(b.nextCost * (1 + b.costGrowth) * 100) / 100);
      let foot;
      if (st.ok) foot = '<button type="button" class="btn btn-sm btn-dark" data-action="do-action" data-id="' + b.actionId + '">' + (st.apCost === 0 ? '顺势建设' : '执行建设') + ' · ' + costTxt + ' ' + icon('arrowRight', 13) + '</button>';
      else foot = '<button type="button" class="btn btn-sm btn-disabled" disabled>执行建设</button><div class="lock-reason">' + icon('lock', 13) + ' ' + esc(st.reason) + '</div>';
      return '<article class="yreq-build-card ' + (st.ok ? '' : 'is-disabled') + '">' +
        '<div class="yreq-build-top"><span class="yreq-build-glyph">' + esc(b.glyph) + '</span><div class="yreq-build-title"><strong>' + esc(b.name) + '</strong><em>' + esc(b.currentText) + '</em></div><div class="yreq-build-cost"><span>本次建设</span><b>' + costTxt + '</b><em>' + (st.apCost === 0 ? '0 行动点 · 板块连动' : (act.ap || 1) + ' 行动点') + '</em></div></div>' +
        '<p class="yreq-build-desc">' + esc(act.desc || '') + '</p>' +
        '<div class="yreq-build-fx"><span class="pos">' + icon('check', 11) + ' ' + esc(b.addText) + '</span><span>每阶段维护 +' + b.upkeepAdd + ' 亿</span><span>下次建设费 ' + afterCostTxt + '</span><span>无建设上限</span></div>' +
        '<div class="action-foot">' + foot + '</div></article>';
    }).join('');
    html += '<div class="yreq-build-head"><div><h4>青训资源建设与维护</h4><span>数量没有硬上限，可以一直建、越多越好；每多建一个，本次建设费 +10%，并且此后每阶段都要持续支付维护费——用维护成本代替硬上限，避免无限铺摊子。</span></div><span class="yreq-build-total">当前维护合计 <b>' + mt.total + '</b> 亿/阶段</span></div>';
    html += '<div class="yreq-build-grid">' + buildCards + '</div>';
    // 国际参照
    const refCards = (r.references || []).map(function (x) {
      return '<article class="yreq-ref-card"><div class="yreq-ref-head"><span class="yreq-ref-glyph">' + esc(x.glyph) + '</span><strong>' + esc(x.name) + '</strong></div><div class="yreq-ref-row"><span>教练</span><p>' + esc(x.coaches) + '</p></div><div class="yreq-ref-row"><span>基地</span><p>' + esc(x.bases) + '</p></div><div class="yreq-ref-row"><span>场地</span><p>' + esc(x.stadiums) + '</p></div></article>';
    }).join('');
    html += '<div class="yreq-refs"><div class="yreq-refs-head"><strong>国际参照：欧洲与日韩的青训资源规模</strong><span>下列为现实公开数据（DFB、JFA、K 联赛/韩国足协、欧足联与欧洲球场统计等），仅作为门槛与数值设定的参照；游戏内为简化模型，不是现实数字。</span></div><div class="yreq-ref-grid">' + refCards + '</div><div class="table-note">' + icon('info', 13) + ' 现实里资源并不是越多越好：场地与基地建成后每年都要养护，教练也要持续培训与发薪。游戏把这一权衡做成「数量无上限、越多加成越高，但每阶段维护成本随数量累加」；半年结算时如果足协账户为赤字，会触发维护欠费（自建基地/场地失修、外聘教练离岗），所以别只顾着铺摊子。</div></div>';
    html += '<div class="yreq-sources">' +
      '<div class="yreq-src"><span class="yreq-src-glyph">教</span><div><strong>教练数量与质量：青训教练培养体系</strong><p>在册青训教练 ' + fmtInt(r.coaches) + ' 人（含自聘 ' + fmtInt(built.coaches) + ' 人）、教练质量 ' + Math.round(r.coachQuality) + '。推进「教练员培养体系」「校园足球扩面」及教练研修、外派取经，可增加教练数量并提升质量；也可在上方建设区直接扩编。<a class="link-btn" href="#coach-sys-section">前往青训教练培养体系 ' + icon('arrowRight', 11) + '</a></p></div></div>' +
      '<div class="yreq-src"><span class="yreq-src-glyph">企</span><div><strong>基地与体育场：企业与投资</strong><p>已签约青训合作 ' + ent.youth + ' 项、城市合作 ' + ent.city + ' 项，累计提供青训基地 +' + ent.bases + '、体育场/场地 +' + ent.stadiums + '；这些设施同样需要按数量计入每阶段维护费。<button type="button" class="link-btn" data-action="switch-tab" data-tab="enterprises">前往企业与投资 ' + icon('arrowRight', 11) + '</button></p></div></div>' +
      '<div class="yreq-src"><span class="yreq-src-glyph">社</span><div><strong>基地与体育场：社会与区域</strong><p>公共设施 ' + Math.round(soc.facilities || 0) + '、县域覆盖 ' + Math.round(soc.countyCoverage || 0) + '、球场资产 ' + Math.round(soc.stadiumAsset || 0) + '，已运营足球城 ' + (cities.operational || 0) + ' 座，累计提供青训基地 +' + ((soc.bases || 0) + (cities.bases || 0)) + '、体育场/场地 +' + ((soc.stadiums || 0) + (cities.stadiums || 0)) + '（另自建基地 ' + built.bases + ' 座、场地 ' + built.stadiums + ' 处）。<button type="button" class="link-btn" data-action="switch-tab" data-tab="society">前往社会与区域 ' + icon('arrowRight', 11) + '</button></p></div></div>' +
      '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 资源不足时，政策卡片会列出具体缺口与提升途径；资源达标后即可正常部署实施（仍按正常成功率判定，可能因派系、舆论或行政协调而失败并可重新部署）。资源数量没有硬上限，超出 Lv.3 门槛后仍有富余加成（边际递减），但每阶段维护费会随数量继续增加。</div></section>';
    return html;
  }

  function privateCommercialYouthPanel(s) {
    const cs = E.getYouthCommercialSystemOverview(s);
    const rel = cs.localFARelation;
    const pips = function (lv) { return [0, 1, 2, 3].map(function (i) { return '<i class="' + (i <= lv ? 'on' : '') + '"></i>'; }).join(''); };
    const stageCls = cs.stage >= 3 ? 's3' : cs.stage === 2 ? 's2' : cs.stage === 1 ? 's1' : '';
    let html = '<section class="panel youth-system-panel private-youth-panel" id="private-youth-section"><div class="panel-head"><div><h3>民间商业青训体系：「' + esc(cs.brand) + '」× 地方足协关系</h3><p>民间商业青训是职业青训与校园青训之外的第三类社会力量：以国际青少年足球邀请赛、赛事报名、夏令营与内容传播为主，给孩子比赛与展示平台，也走出过进入职业梯队的球员；同时赛事曝光与商业活动会占用部分系统训练时间，需要与系统训练、文化课平衡。它不是校园/职业青训的替代品，也不是必须否定的对象——若能稳定向职业联赛与国家队输送球员，可合作共建；与地方足协的关系则决定合作阻力与青训政策落地是否顺畅。</p></div><span class="ys-synergy-tag ' + stageCls + '">发展阶段：' + esc(cs.stageLabel) + '</span></div>';
    html += '<div class="ys-grid">' +
      '<article class="ys-card ys-commercial"><div class="ys-head"><span class="ys-glyph">民</span><div class="ys-title"><strong>民间商业青训体系</strong><em>社会力量办赛 · 青训营与内容传播 · 职业输送补充</em></div><div class="ys-level"><span>阶段 ' + cs.stage + ' / 3</span><div class="ys-pips">' + pips(cs.stage) + '</div></div></div>' +
      '<p class="ys-desc">' + esc(cs.stageDesc) + '</p>' +
      '<div class="ys-focus"><span>侧重</span><b>比赛与展示平台</b><b>职业输送补充</b><b>商业与内容传播</b><b>与地方/校园/民间交流</b></div>' +
      '<div class="cs-stats">' +
        '<div><span>走出职业球员</span><strong>' + cs.proPlayers + ' <small>人</small></strong></div>' +
        '<div><span>国家队考察</span><strong>' + cs.nationalPlayers + ' <small>人</small></strong></div>' +
        '<div><span>参与少儿</span><strong>' + cs.kids + ' <small>人</small></strong></div>' +
        '<div><span>赛事/商业收入</span><strong>' + num(cs.commercial, 1) + ' <small>亿</small></strong></div>' +
      '</div>' +
      '<div class="ys-current">当前：' + esc(cs.stageLabel) + ' · 合作共建门槛：职业球员 ≥2 人（当前 ' + cs.proPlayers + ' 人' + (cs.needPro ? '，还差 ' + cs.needPro + ' 人' : '，已满足') + '）；体系融合：已合作 + 地方足协关系 ≥70 + 职业球员 ≥3 人</div>' +
      '<div class="table-note">' + icon('info', 13) + ' 民间商业青训与 8 家基层民间青训机构并非同一路线：前者以赛事曝光与商业运营为主，后者与地方足协、俱乐部青训梯队及学校网点协作、以默默贡献为主；双方可以在尊重未成年球员保护与训练规律的前提下互相交流学习。 <a class="link-btn" href="#youth-hype-section">查看追风少年详细观察 ' + icon('arrowRight', 11) + '</a></div>' +
      '</article>' +
      '<article class="ys-card ys-localrel"><div class="ys-head"><span class="ys-glyph">协</span><div class="ys-title"><strong>与地方足协的关系机制</strong><em>信任 · 协作 · 摩擦</em></div><div class="ys-level"><span>' + esc(rel.label) + '</span><strong class="cs-rel-val ' + (rel.value < 35 ? 'neg' : rel.value >= 55 ? 'pos' : '') + '">' + Math.round(rel.value) + ' <small>/ 100</small></strong></div></div>' +
      '<div class="cs-rel-bar"><div class="bar ' + (rel.value < 35 ? 'neg' : rel.value >= 65 ? 'pos' : 'mid') + '"><i style="width:' + clampPct(rel.value) + '%"></i></div><span>' + esc(rel.label) + (rel.suspicious ? ' · 合作观察期剩余 ' + rel.suspicionLeft + ' 阶段' : '') + '</span></div>' +
      '<p class="ys-desc">' + esc(rel.desc) + '</p>' +
      '<div class="cs-rel-rules">' +
        '<span class="' + (rel.value >= 65 ? 'is-on' : '') + '"><b>≥65 共融协作</b>：青训/体教政策成功率 +1.2%、效果 +1.5%（按地方落地权重放大）；合作时地方足协抵触更小、观察期 2 阶段。</span>' +
        '<span class="' + (rel.value >= 55 && rel.value < 65 ? 'is-on' : '') + '"><b>55—64 协作交流</b>：合作共建阻力较小，地方足协愿意沟通与交流。</span>' +
        '<span class="' + (rel.value >= 35 && rel.value < 55 ? 'is-on' : '') + '"><b>35—54 谨慎观望</b>：常规合作成本，观察期 4 阶段。</span>' +
        '<span class="' + (rel.value < 35 ? 'is-bad' : '') + '"><b>&lt;35 戒备抵触</b>：青训/体教政策成功率 -1.8%、效果 -2.0%；合作时地方足协关系下降更多。</span>' +
      '</div>' +
      '<div class="ys-current">动态变化：受地方足协平均关系、是否合作/备案、对话会与近期沟通、职业球员输送影响；「民间青训与地方足协对话会」可立即 +8 关系并缩短合作观察期 1 个阶段；合作共建会按当前关系扣减民间青训-地方关系（关系好扣得少、关系差扣得多）。</div>' +
      '</article>' +
      '</div>';
    html += '<div class="cs-action-grid">' + actionCard(s, 'youth_hype_local_dialogue') + actionCard(s, 'youth_hype_regulate') + actionCard(s, 'youth_hype_cooperate') + '</div>';
    if (cs.history.length) html += '<div class="ys-history cs-history">' + cs.history.map(function (h) { return '<span>' + esc(h.year || '') + ' · ' + esc(h.text) + '</span>'; }).join('') + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 地方足协页面也会显示「民间商业青训 × 地方足协关系」；该关系只影响青训与体教类政策，不影响联赛、经济或国家队政策的整体地方配合修正。' + (rel.suspicious ? ' <b class="neg">当前处于合作观察期：地方配合度与政策落地额外打折。</b>' : '') + '</div></section>';
    return html;
  }

  function youthSystemPanel(s) {
    const ov = E.getYouthSystemOverview(s);
    const pips = function (lv) { return [1, 2, 3].map(function (i) { return '<i class="' + (i <= lv ? 'on' : '') + '"></i>'; }).join(''); };
    let html = '<section class="panel youth-system-panel" id="youth-system-section"><div class="panel-head"><div><h3>青训体系双轨：职业青训体系 × 校园青训体系</h3><p>两条路都是对的，不是二选一：<b>职业青训体系</b>（借鉴英格兰 EPPP 青训学院分级、西班牙俱乐部梯队、德国精英青训中心）抓精英训练与职业晋升上限；<b>校园青训体系</b>（借鉴日本全国高中足球锦标赛、韩国高中/大学联赛与职业选秀衔接）抓普及、学训一体、吸引更多青少年踢球，并把培养好的球员源源不断输送给职业联赛。两条体系可以互补贯通，也会与基层民间青训机构交流学习；只走其中一条同样能发展，只是收益侧重不同。</p></div><span class="ys-synergy-tag s' + ov.synergy + '">双轨衔接：' + esc(ov.synergyLabel) + '</span></div>';
    html += '<div class="ys-grid">' +
      '<article class="ys-card ys-pro"><div class="ys-head"><span class="ys-glyph">院</span><div class="ys-title"><strong>职业青训体系</strong><em>俱乐部学院制 · 精英提高上限</em></div><div class="ys-level"><span>Lv.' + ov.proLv + ' / 3</span><div class="ys-pips">' + pips(ov.proLv) + '</div></div></div>' +
      '<p class="ys-desc">' + esc(ov.proDesc) + '</p>' +
      '<div class="ys-focus"><span>侧重</span><b>青训质量</b><b>教练水平</b><b>青年队实力</b><b>预备队→一线队晋升</b></div>' +
      '<div class="ys-refs">' + ov.refsPro.map(function (r) { return '<span>' + esc(r) + '</span>'; }).join('') + '</div>' +
      '<div class="ys-current">当前：' + esc(ov.proName) + '</div>' +
      '<button type="button" class="btn btn-sm btn-dark" data-action="goto-domain" data-domain="pro_youth">推进职业青训体系 ' + icon('arrowRight', 12) + '</button></article>' +
      '<article class="ys-card ys-campus"><div class="ys-head"><span class="ys-glyph">校</span><div class="ys-title"><strong>校园青训体系</strong><em>学训一体校园联赛制 · 普及与输送</em></div><div class="ys-level"><span>Lv.' + ov.campusLv + ' / 3</span><div class="ys-pips">' + pips(ov.campusLv) + '</div></div></div>' +
      '<p class="ys-desc">' + esc(ov.campusDesc) + '</p>' +
      '<div class="ys-focus"><span>侧重</span><b>青训人口</b><b>校园覆盖</b><b>学训与升学</b><b>向职业梯队输送</b></div>' +
      '<div class="ys-refs">' + ov.refsCampus.map(function (r) { return '<span>' + esc(r) + '</span>'; }).join('') + '</div>' +
      '<div class="ys-current">当前：' + esc(ov.campusName) + '</div>' +
      '<button type="button" class="btn btn-sm btn-dark" data-action="goto-domain" data-domain="sports_edu">推进校园青训体系 ' + icon('arrowRight', 12) + '</button></article>' +
      '</div>';
    html += '<div class="ys-synergy"><div class="ys-synergy-head"><strong>双轨互补与贯通：' + esc(ov.synergyLabel) + '</strong><span>校园累计向职业梯队输送 <b>' + ov.fedPlayers + '</b> 名球员 · 与民间青训交流学习 <b>' + ov.exchangeCount + '</b> 次</span></div><p>' + esc(ov.synergyDesc) + '</p>';
    if (ov.history.length) html += '<div class="ys-history">' + ov.history.slice(0, 3).map(function (h) { return '<span>' + esc(h.year || '') + ' · ' + esc(h.text) + '</span>'; }).join('') + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 职业青训体系与校园青训体系并非互斥：校园校队联赛与学训一体通道会持续把优秀球员输送到职业俱乐部梯队与官方青训观察名单；职业青训教练、青训总监也会走进校园与基层民间青训机构交流。每半年结算一次输送与交流效果；单走职业或单走校园同样可行，但双轨贯通后青训人口、校园覆盖与精英质量会相互放大。</div></div></section>';
    return html;
  }

  function viewYouth(s) {
    const m = s.metrics;
    const edu = s.factions.edu, cap = s.factions.capital;
    const schools = Math.round(28000 + (m.campusCoverage - 42) * 520);
    const elite = Math.round(m.youthPop * 10000 * (0.012 + m.youthQuality / 9000));
    const prog = Math.round(E.getTeamStrength(s, 'u20'));
    const overseas = (s.overseas && s.overseas.legion) ? s.overseas.legion.length : 0;
    const youngPlayers = E.getNationalPool(s).filter(function (p) { return p.age <= 24; }).sort(function (a, b) { return b.potential - a.potential; }).slice(0, 4);
    const yAll = s.youth.players;
    const coachKeys = Object.keys(s.youth.coaches);
    const avgCoach = Math.round(coachKeys.reduce(function (a, k) { return a + s.youth.coaches[k].quality; }, 0) / coachKeys.length);
    const eliteYouth = yAll.filter(function (p) { return p.potential >= 75; }).length;
    const goldenInfo = E.getYouthGoldenOverview ? E.getYouthGoldenOverview(s) : { elite: 0, golden: 0, high: 0, cooldown: 0 };
    const stylesCovered = D.TACTIC_ORDER.filter(function (k) { return yAll.some(function (p) { return p.style === k && p.potential >= 70; }); }).length;
    let balanceText, balanceTone;
    if (edu >= 55 && cap >= 55 && m.balance >= 65) { balanceText = '教育系统与资本阵营形成合力：校园提供基数，俱乐部提供精英出口。'; balanceTone = 'good'; }
    else if (edu < 35 || cap < 35) { balanceText = (edu < 35 ? '教育系统' : '资本阵营') + '正等待更多沟通与尊重：把联席会议、校园赛事与激励安排做扎实，体教融合就能继续向前。'; balanceTone = 'mid'; }
    else { balanceText = '天平处在动态平衡中：校园提供基数，俱乐部提供精英出口，双方合作越深，体教融合度越高。'; balanceTone = 'mid'; }
    const youthEvents = s.events.log.filter(function (e) { return ['青训', '体教', '女足'].indexOf(e.category) >= 0; }).slice(0, 4);

    let html = '<div class="view view-youth">';
    html += pageHead('YOUTH & EDUCATION', '青训与体教', '青训人口决定十年后的国家队，体教融合决定青训人口能否持续。<br>校园足球、俱乐部梯队、教练培养、留洋与青少年联赛，是同一套系统的五个齿轮。', '<div class="head-stat"><span>留洋球员</span><strong>' + overseas + ' <small>人</small></strong></div><div class="head-stat"><span>青年队实力</span><strong>' + Math.round(m.youthStrength) + ' <small>/ 100</small></strong></div>');
    html += techSystemPanel(s, { compact: true });
    html += youthSystemPanel(s);
    html += privateCommercialYouthPanel(s);

    // 顶部快捷导航：梯队主帅任免与战术在页面最上方，不再埋在教练培养体系下面
    html += '<div class="youth-quick-nav"><a class="yqn-item primary" href="#age-section">' + icon('users', 14) + ' 梯队主帅任免与战术</a><a class="yqn-item" href="#youth-resource-section">' + icon('building', 14) + ' 青训资源保障</a><a class="yqn-item" href="#lowage-section">' + icon('target', 14) + ' 青训希望方策</a><a class="yqn-item" href="#coach-sys-section">' + icon('book', 14) + ' 青训教练培养体系</a><a class="yqn-item" href="#youth-policy-section">' + icon('policy', 14) + ' 职业青训 / 体育教育政策</a><span class="yqn-hint">主教练主导战术 · 足协选理念、选主帅、可随时换帅</span></div>';

    // 年龄段梯队、教练与战术风格（放在页面最前，进入青训页即可看到）
    const philKey = s.youth.philosophy || 'possession';
    const alignedCoachCount = E.AGE_GROUPS.filter(function (g) { const c = s.youth.coaches[g.key]; return c && !c.interim && c.style === philKey; }).length;
    html += '<section class="panel age-section" id="age-section"><div class="panel-head"><div><h3>年龄段梯队 · 主教练 · 战术风格</h3><p>U9—U19 六个年龄段各有独立主帅。主教练主导战术：主帅上任后，该年龄段主打打法自动切换为他的足球理念；足协负责设定青训理念、到教练市场选聘或解雇主帅。理念一致最好；即使不一致，只要主帅的战术更适合这批球员，国少／国青的战力加成也会更高。</p></div><div class="age-head-btns"><button class="btn btn-sm btn-primary" data-action="open-coach-market">' + icon('users', 14) + ' 梯队教练市场 · 选帅/解雇（' + (s.youth.coachMarket || []).length + ' 人）</button><button class="link-btn" data-action="switch-tab" data-tab="overseas">留洋出口 ' + icon('arrowRight', 13) + '</button></div></div>' +
      '<div class="age-summary"><div><span>梯队在训</span><strong>' + yAll.length + '<small> 人</small></strong></div><div><span>各年龄段教练平均水准</span><strong>' + avgCoach + '<small> / 100</small></strong></div><div><span>潜力 75+ 新星</span><strong>' + eliteYouth + '<small> 人</small></strong></div><div><span>已有 70+ 新星的流派</span><strong>' + stylesCovered + '<small> / ' + D.TACTIC_ORDER.length + '</small></strong></div><div><span>理念一致主帅</span><strong>' + alignedCoachCount + '<small> / 6</small></strong></div></div>' +
      '<div class="golden-note">' + icon('target', 14) + ' <span><b>黄金一代上限与选材规律：</b>潜力 88+ 的黄金一代级苗子在训上限 1 人、需至少 6 年冷却（当前' + (goldenInfo.cooldown > 0 ? '冷却中，剩余 ' + goldenInfo.cooldown + ' 个阶段' : '可等待下一次黄金一代') + '）；潜力 85+ 极高天赋在训上限 4 人（当前 ' + goldenInfo.elite + ' 人），82+ 高潜上限 7 人（当前 ' + goldenInfo.high + ' 人）。青训水平提升的是成才概率与基数，不可能连续不断刷出黄金一代。</span></div>' +
      '<div class="philosophy-bar"><div class="phil-head"><strong>足协青训理念</strong><span>主帅主导战术，足协定方向：理念一致的教练带来沟通与成长加成；不一致时，只要主帅战术更适合该批球员，成绩同样会更好。当前 ' + alignedCoachCount + ' / 6 位主帅与理念一致。</span></div><div class="phil-pills">' + D.TACTIC_ORDER.map(function (k) {
        const t = D.TACTICS[k];
        return '<button type="button" class="style-pill ' + (philKey === k ? 'active' : '') + '" data-action="set-youth-philosophy" data-style="' + k + '" style="--st:' + t.color + ';--st-soft:' + t.soft + '" title="' + esc(t.desc) + '">' + esc(t.name) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="age-grid">' + E.AGE_GROUPS.map(function (g) { return ageGroupPanel(s, g); }).join('') + '</div>' +
      '<div class="pipeline-note" style="margin-top:12px">' + icon('info', 14) + ' 每个年龄段面板右上角都有“更换主帅”，也可点上方“梯队教练市场”为任意年龄段选帅；正式主帅在职时足协不能硬改他的战术，解雇后由代理教练组按足协理念临时带队。教练五项能力（战术／育才／沟通／体能／门将）与流派熟练度会随“教练员培养体系”“校园足球扩面”“技术路线与青训大纲”提升；U9—U13 更受益于校园与启蒙投入，U15—U19 更受益于技术路线与精英教练。每个年龄段优先补足 6 人，青训人口越高补充名额越多；U19 中能力达标者会在半年结算时升入一线队并进入国家队考察名单。 </div>' +
      '</section>';

    html += youthResourcePanel(s);
    html += lowAgePanel(s);

    html += '<div class="split-row">' +
      '<section class="panel pipeline-panel"><div class="panel-head"><div><h3>从操场到国家队</h3><p>当前青训漏斗的示意（按模型指标估算）</p></div></div>' +
      '<div class="pipeline">' +
      '<div class="pipe-node"><span class="pipe-ico" style="background:#E7F1EB;color:#2F7D5B">' + icon('youth', 19) + '</span><strong>' + num(schools, 0) + '</strong><span>足球特色校（约）</span><em>校园覆盖 ' + Math.round(m.campusCoverage) + '</em></div>' +
      '<span class="pipe-arrow">' + icon('arrowRight', 16) + '</span>' +
      '<div class="pipe-node"><span class="pipe-ico" style="background:#E7EFF6;color:#255C8A">' + icon('users', 19) + '</span><strong>' + num(m.youthPop, 1) + '万</strong><span>注册青少年</span><em>青训质量 ' + Math.round(m.youthQuality) + '</em></div>' +
      '<span class="pipe-arrow">' + icon('arrowRight', 16) + '</span>' +
      '<div class="pipe-node"><span class="pipe-ico" style="background:#F5EEDF;color:#A8792B">' + icon('target', 19) + '</span><strong>' + num(elite, 0) + '</strong><span>精英青训在训（约）</span><em>教练水平 ' + Math.round(m.coachQuality) + '</em></div>' +
      '<span class="pipe-arrow">' + icon('arrowRight', 16) + '</span>' +
      '<div class="pipe-node"><span class="pipe-ico" style="background:#F6E8E4;color:#9A3B2F">' + icon('flag', 19) + '</span><strong>' + overseas + '人</strong><span>海外留洋</span><em>U20 战力 ' + prog + '</em></div>' +
      '</div>' +
      '<div class="pipeline-note">' + icon('info', 14) + ' 海外军团人数为实际在海外联赛效力的球员（含梯队、轮换、主力与核心）；合作培养与试训通道可前往“留洋与海外”拓展。注册人口与精英人数随政策、城市青训营地与赛事成绩变化。 </div>' +
      '</section>' +
      '<section class="panel balance-panel"><div class="panel-head"><div><h3>企教天平</h3><p>企业/俱乐部资本 vs 教育部门</p></div><div class="balance-badge ' + balanceTone + '">体教融合度 <b>' + Math.round(m.balance) + '</b></div></div>' +
      '<div class="scale-wrap">' +
      '<div class="scale-side"><div class="scale-top"><span>资本与俱乐部</span><strong>' + Math.round(cap) + '</strong></div><div class="bar ' + U.barTone(cap) + '"><i style="width:' + clampPct(cap) + '%"></i></div><p>俱乐部与企业的投入，是职业联赛与精英青训的重要支撑。</p></div>' +
      '<div class="scale-center"><span class="scale-pivot">' + icon('shield', 20) + '</span><span>融合度</span><strong>' + Math.round(m.balance) + '</strong></div>' +
      '<div class="scale-side right"><div class="scale-top"><span>教育系统</span><strong>' + Math.round(edu) + '</strong></div><div class="bar ' + U.barTone(edu) + '"><i style="width:' + clampPct(edu) + '%"></i></div><p>掌握学籍、课时与升学，是校园足球扩大覆盖的关键。</p></div>' +
      '</div>' +
      '<div class="balance-note ' + balanceTone + '">' + esc(balanceText) + '</div>' +
      '<div class="balance-actions"><button class="btn btn-sm btn-dark" data-action="do-action" data-id="edu_meeting" ' + (E.getActionState(s, 'edu_meeting').ok ? '' : 'disabled') + '>' + icon('users', 14) + ' 召开体教联席会议</button><span class="mini-note">' + (E.getActionState(s, 'edu_meeting').ok ? '1 行动点 · 1.5 亿 · 促进教育系统与足协的沟通协作' : E.getActionState(s, 'edu_meeting').reason) + '</span></div>' +
      '</section></div>';

    // 指标条
    html += '<div class="stat-strip">' +
      '<div class="stat-tile"><span>校园足球覆盖</span><strong>' + Math.round(m.campusCoverage) + '</strong><div class="bar ' + U.barTone(m.campusCoverage) + '"><i style="width:' + clampPct(m.campusCoverage) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>教练员水平</span><strong>' + Math.round(m.coachQuality) + '</strong><div class="bar ' + U.barTone(m.coachQuality) + '"><i style="width:' + clampPct(m.coachQuality) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>女足实力</span><strong>' + Math.round(m.womenStrength) + '</strong><div class="bar ' + U.barTone(m.womenStrength) + '"><i style="width:' + clampPct(m.womenStrength) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>体教融合度</span><strong>' + Math.round(m.balance) + '</strong><div class="bar ' + U.barTone(m.balance) + '"><i style="width:' + clampPct(m.balance) + '%"></i></div></div>' +
      '</div>';

    // 社会青训机构观察：赛事曝光型「追风少年足球」 + 基层民间青训团体
    html += youthHypePanel(s);
    html += grassrootsYouthPanel(s);

    // 青训教练培养体系
    html += coachSystemPanel(s);

    html += '<section class="panel matrix-section"><div class="panel-head"><div><h3>选材数据库：各年龄段战术人才分布</h3><p>国家队与俱乐部选材的“风格库存”。高亮列为该年龄段当前主打风格；风格越分散，变阵空间越大。表中的风格是球员当前舒适区，不是终身标签：23 岁前在新体系里持续训练、比赛并表现良好，会逐步适应甚至改换主打风格；踢其他体系也不会“完全不会踢”，只是舒适度与成长速度不同。</p></div><button class="link-btn" data-action="switch-tab" data-tab="league">俱乐部青训体系 ' + icon('arrowRight', 13) + '</button></div>' + tacticMatrix(s) + '</section>';

    html += '<div class="two-col">' +
      '<div class="youth-two-policy">' +
      '<section class="panel" id="youth-policy-section"><div class="panel-head"><div><h3>职业青训政策</h3><p>职业青训体系、俱乐部梯队、教练培养、低龄技术、精英学院、青少年联赛与留洋出口</p></div><button class="link-btn" data-action="goto-domain" data-domain="pro_youth">前往职业青训政策 ' + icon('arrowRight', 13) + '</button></div>' + policyMini(s, 'pro_youth') + '</section>' +
      '<section class="panel" id="sports-edu-policy-section"><div class="panel-head"><div><h3>体育教育政策</h3><p>校园青训体系、校园足球、师资场地、女足青训、心理保护与 12 岁不断档</p></div><button class="link-btn" data-action="goto-domain" data-domain="sports_edu">前往体育教育政策 ' + icon('arrowRight', 13) + '</button></div>' + policyMini(s, 'sports_edu') + '</section>' +
      '</div>' +
      '<section class="panel"><div class="panel-head"><div><h3>青年才俊</h3><p>24 岁以下、潜力最高的球员</p></div><button class="link-btn" data-action="switch-tab" data-tab="national">完整名单 ' + icon('arrowRight', 13) + '</button></div>' +
      '<div class="prospect-grid">' + youngPlayers.map(function (p) {
        return '<div class="prospect-card"><div class="prospect-top"><span class="pos-badge">' + esc(p.pos) + '</span><span class="status-tag s-' + (p.status === '留洋' ? 'abroad' : p.status === '新星' ? 'star' : p.status === '归化' || p.status === '归化候选' ? 'natural' : 'local') + '">' + esc(p.status) + '</span></div><div class="prospect-name">' + esc(p.name) + ' <span>' + p.age + ' 岁</span></div><div class="prospect-club">' + esc(p.club) + '</div><div class="prospect-nums"><span>能力 <b>' + Math.round(p.ovr) + '</b></span><span>潜力 <b>' + Math.round(p.potential) + '</b></span></div><div class="bar"><i style="width:' + clampPct(p.ovr / 99 * 100) + '%"></i></div><p>' + esc(p.note) + '</p></div>';
      }).join('') + '</div></section></div>';

    if (youthEvents.length) {
      html += '<section class="panel event-log-panel"><div class="panel-head"><div><h3>改革现场</h3><p>近期青训与体教领域的决策记录</p></div></div><div class="event-log-list">' + youthEvents.map(function (e) {
        return '<div class="event-log-row"><span class="event-log-time">' + U.timeLabel(e.turn, e.quarter) + '</span><div><strong>' + esc(e.title) + '</strong><span>你的选择：' + esc(e.choice) + '</span></div></div>';
      }).join('') + '</div></section>';
    }
    // 体教融合落地（P1）：升学通道、学籍双重注册、基层教练编制、校园保险、青少年保护
    const eduOv = E.getEduReformOverview(s);
    const eduState = eduOv.state;
    const eduItems = [
      { key: 'channels', title: '升学通道', glyph: '学', actionId: 'edu_channel', desc: '中考体育足球、高考体育单招与高校高水平运动队招生衔接，让踢球的孩子看得到升学出路。' },
      { key: 'dualRegistration', title: '学籍与双重注册', glyph: '籍', actionId: 'dual_registration', desc: '校园校队与俱乐部青训梯队可同时注册、文化课学分互认，不再“踢球还是读书”二选一。' },
      { key: 'peTeacher', title: '基层教练编制与待遇', glyph: '编', actionId: 'pe_coach', desc: '基层足球教练与体育教师落实编制、职称与待遇，吸引退役球员与专业教练进校园、进县区。' },
      { key: 'insurance', title: '校园足球保险与康复', glyph: '保', actionId: 'campus_insurance', desc: '意外伤害保险、校医与运动康复体系，让学校敢开课、家长敢放手。' },
      { key: 'ageAudit', title: '青少年保护与年龄审核', glyph: '护', actionId: 'youth_protection', desc: '注册年龄审核、骨龄抽检、监护人同意与受教育权保障，打击改年龄、黑经纪与未成年违规留洋。' }
    ];
    html += '<section class="panel edu-reform-panel"><div class="panel-head"><div><h3>体教融合落地：从指标到升学与保障</h3><p>青训人口与校园覆盖不能只靠数字：升学通道、学籍与双重注册、基层教练编制、校园保险与青少年保护，才是让家长愿意把孩子送进足球场的底层制度。每项制度建立后会在每个半年节点持续产生小幅正向效果。</p></div><span class="p0-status ' + (eduOv.stats.score >= 70 ? 'ok' : 'warn') + '">体教落地指数 ' + Math.round(eduOv.stats.score) + ' / 100</span></div>';
    html += '<div class="edu-check-grid">' + eduItems.map(function (it) {
      const done = !!eduState[it.key];
      return '<div class="edu-check ' + (done ? 'is-done' : '') + '"><div class="edu-check-head"><span class="edu-glyph">' + it.glyph + '</span><div><strong>' + esc(it.title) + '</strong><em class="' + (done ? 'pos' : 'neg') + '">' + (done ? '已落地' : '未落地') + '</em></div></div><p>' + esc(it.desc) + '</p></div>';
    }).join('') + '</div>';
    html += '<div class="p0-action-grid p0-action-grid-3">' + eduItems.map(function (it) { return actionCard(s, it.actionId); }).join('') + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 现实参照：教育部与体育总局体教融合政策、中考体育改革、高考体育单招、高校高水平运动队、青少年校园足球保险与运动员注册年龄管理。政策「校园足球」「体教融合双轨制」「青少年保护」会与上述落地制度叠加放大效果。</div></section>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 职业联赛
   * ============================================================ */
  function tableLegend(items) {
    return '<div class="table-legend">' + items.map(function (it) { return '<span><i class="' + it.cls + '"></i>' + esc(it.label) + '</span>'; }).join('') + '</div>';
  }
  function divisionTable(clubs, opts) {
    opts = opts || {};
    const rows = opts.sort === false ? clubs.slice() : E.sortClubsList(clubs);
    let html = '<div class="table-wrap"><table class="standings"><thead><tr><th>#</th><th class="tl">球队</th><th>赛</th><th>胜</th><th>平</th><th>负</th><th>进/失</th><th>净胜</th><th>积分</th><th class="tl">财政健康</th></tr></thead><tbody>';
    rows.forEach(function (c, i) {
      const gd = c.gf - c.ga;
      let cls = '', tag = '';
      if (opts.zoneFn) { const z = opts.zoneFn(c, i + 1, rows.length); if (z) { cls = z.cls || ''; tag = z.tag || ''; } }
      html += '<tr class="' + cls + '"><td class="rank">' + (i + 1) + '</td><td class="tl"><div class="club-cell"><span class="club-dot" style="background:' + c.color + '">' + esc(c.short) + '</span><div><strong>' + esc(c.name) + (tag ? '<em class="zone-tag ' + cls + '">' + esc(tag) + '</em>' : '') + '</strong><span>' + esc(c.city) + ' · ' + esc(styleNameOf(c.style)) + ' · 青训 ' + (c.academyTier || 2) + ' 级</span></div></div></td><td>' + c.played + '</td><td>' + c.w + '</td><td>' + c.d + '</td><td>' + c.l + '</td><td>' + c.gf + '/' + c.ga + '</td><td>' + (gd > 0 ? '+' : '') + gd + '</td><td class="pts">' + c.points + '</td><td class="tl"><div class="health-cell"><div class="bar mini ' + U.barTone(c.health) + '"><i style="width:' + clampPct(c.health) + '%"></i></div><span>' + Math.round(c.health) + '</span></div></td></tr>';
    });
    return html + '</tbody></table></div>';
  }
  function tierHistoryPanel(s, key) {
    const d = s.domestic;
    let html = '<section class="panel"><div class="panel-head"><div><h3>联赛大事记</h3><p>' + esc(D.DOMESTIC_DIVISIONS[key].name) + '历届冠军与升降级</p></div></div>';
    if (key === 'csl') {
      const hist = (s.league.history || []).slice(0, 6);
      html += hist.length ? '<div class="history-list">' + hist.map(function (h) { return '<div class="history-row"><span>' + h.year + '</span><div><strong>' + esc(h.champion) + '</strong><em>' + h.championPoints + ' 分 · 金靴 ' + esc(h.topScorer) + '（' + h.topScorerGoals + ' 球）</em></div></div>'; }).join('') + '</div>' : '<div class="empty-block small"><p>还没有赛季冠军记录。<br>推进到第一个赛季结束，冠军将载入历史。</p></div>';
    } else if (key === 'amateur') {
      const hist = (d.history.amateur || []).slice(0, 4);
      html += hist.length ? '<div class="history-list">' + hist.map(function (h) { return '<div class="history-row"><span>' + h.year + '</span><div><strong>' + esc(h.champions.map(function (x) { return x.club; }).join(' / ')) + '</strong><em>六大赛区冠军 · 升入中冠：' + esc(h.promoted.join('、')) + '</em></div></div>'; }).join('') + '</div>' : '<div class="empty-block small"><p>还没有大区赛记录。<br>首个赛季结束后，六大赛区冠军会载入这里。</p></div>';
    } else {
      const hist = (d.history[key] || []).slice(0, 5);
      html += hist.length ? '<div class="history-list">' + hist.map(function (h) {
        let extra = '';
        if (h.promoted && h.promoted.length) extra += ' · 升级：' + h.promoted.join('、');
        if (h.relegated && h.relegated.length) extra += ' · 降级：' + h.relegated.join('、');
        if (h.playoff) extra += ' · 附加赛：' + h.playoff.winner + '胜';
        return '<div class="history-row"><span>' + h.year + '</span><div><strong>' + esc(h.champion) + ' <small>冠军</small></strong><em>' + esc(h.runnerUp) + ' 亚军' + esc(extra) + '</em></div></div>';
      }).join('') + '</div>' : '<div class="empty-block small"><p>还没有赛季记录。<br>推进到第一个赛季结束，升降级结果会载入这里。</p></div>';
    }
    html += '</section>';
    return html;
  }
  function tierSummaryPanel(s, key) {
    const sm = s.domestic.lastSeasonSummary;
    let html = '<section class="panel"><div class="panel-head"><div><h3>上赛季升降级</h3><p>' + (sm ? sm.season + ' 赛季结束后的准入与升降级结果' : '赛季结束后更新') + '</p></div></div>';
    if (!sm) { html += '<div class="empty-block small"><p>还没有完整赛季记录。<br>每赛季下半年结束后，这里会汇总升级、降级与附加赛结果。</p></div></section>'; return html; }
    const rows = [];
    if (key === 'csl') { rows.push(['冠军', sm.csl.champion]); rows.push(['亚军', sm.csl.runnerUp]); rows.push(['降入中甲', sm.csl.relegated.join('、')]); }
    else if (key === 'cl1') { rows.push(['冠军', sm.cl1.champion]); rows.push(['升入中超', sm.cl1.promoted.join('、')]); rows.push(['降入中乙', sm.cl1.relegated.join('、')]); }
    else if (key === 'cl2') { rows.push(['冠军', sm.cl2.champion]); rows.push(['升入中甲', sm.cl2.promoted.join('、')]); rows.push(['降入中冠', sm.cl2.relegated.join('、')]); }
    else if (key === 'cmcl') { rows.push(['冠军', sm.cmcl.champion]); rows.push(['升入中乙', sm.cmcl.promoted.join('、')]); rows.push(['附加赛', sm.cmcl.playoff.cmcl4 + ' ' + sm.cmcl.playoff.score + ' U20联赛冠军' + (sm.cmcl.playoff.reprieved ? '（' + sm.cmcl.playoff.reprieved + ' 递补留级）' : '')]); rows.push(['降入业余', sm.cmcl.relegated.join('、')]); }
    else { rows.push(['赛区冠军', sm.amateur.champions.map(function (x) { return x.region.replace('赛区', '') + '·' + x.club; }).join('；')]); rows.push(['升入中冠', sm.amateur.promoted.join('、')]); }
    html += '<div class="summary-list">' + rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><strong>' + esc(r[1] || '—') + '</strong></div>'; }).join('') + '</div></section>';
    return html;
  }

  function viewLeague(s, ui) {
    const m = s.metrics, d = s.domestic;
    const tierKey = (ui && ui.leagueTier) || 'csl';
    const dv = D.DOMESTIC_DIVISIONS[tierKey] || D.DOMESTIC_DIVISIONS.csl;
    const cslClubs = E.sortedClubs(s);
    const avgHealth = Math.round(cslClubs.reduce(function (a, c) { return a + c.health; }, 0) / cslClubs.length);
    let polIncome = 0;
    D.POLICIES.filter(function (p) { return p.domain === 'league'; }).forEach(function (p) { for (let i = 0; i < E.policyLevel(s, p.id); i++) polIncome += (p.levels[i].income || 0); });
    const leagueRev = Math.round((polIncome + m.commercial * 0.075 + m.attendance * 0.8) * 10) / 10;
    const leagueNews = s.news.filter(function (n) { return ['中超', '中甲', '中乙', '中冠', '业余联赛', '联赛', '战术板'].indexOf(n.tag) >= 0; }).slice(0, 4);
    const season = s.league.season;

    let html = '<div class="view view-league">';
    html += pageHead('DOMESTIC PYRAMID', '职业联赛与国内金字塔', '中超 16 队、中甲 16 队、中乙 24 队（南北分区 + 争冠/保级组）、中冠 16 队、六大赛区业余联赛 48 队。<br>四级职业／半职业联赛与业余联赛之间完整打通升降级；每支球队都有战术风格、青训等级与财政健康。', '<div class="head-stat"><span>联赛商业贡献</span><strong>' + num(leagueRev, 1) + ' <small>亿/阶段</small></strong></div><div class="head-stat"><span>场均上座</span><strong>' + num(m.attendance, 2) + ' <small>万人</small></strong></div>');

    html += '<div class="stat-strip six">' +
      '<div class="stat-tile"><span>联赛健康度</span><strong>' + Math.round(m.leagueHealth) + '</strong><div class="bar ' + U.barTone(m.leagueHealth) + '"><i style="width:' + clampPct(m.leagueHealth) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>商业价值</span><strong>' + Math.round(m.commercial) + '</strong><div class="bar ' + U.barTone(m.commercial) + '"><i style="width:' + clampPct(m.commercial) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>场均上座</span><strong>' + num(m.attendance, 2) + '<small>万</small></strong><div class="bar ' + U.barTone(m.attendance / 4.5 * 100) + '"><i style="width:' + clampPct(m.attendance / 4.5 * 100) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>中超俱乐部平均健康</span><strong>' + avgHealth + '</strong><div class="bar ' + U.barTone(avgHealth) + '"><i style="width:' + clampPct(avgHealth) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>商业信心（市场经营派）</span><strong>' + Math.round(s.factions.capital) + '</strong><div class="bar ' + U.barTone(s.factions.capital) + '"><i style="width:' + clampPct(s.factions.capital) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>财政公平/治理等级</span><strong>' + E.policyLevel(s, 'club_governance') + '<small>/3</small></strong><div class="bar"><i style="width:' + clampPct(E.policyLevel(s, 'club_governance') / 3 * 100) + '%"></i></div></div>' +
      '</div>';

    // 联赛金字塔入口
    html += '<div class="pyramid-strip">' + ['csl', 'cl1', 'cl2', 'cmcl', 'amateur'].map(function (key) {
      const def = D.DOMESTIC_DIVISIONS[key];
      const clubs = E.getDivisionClubs(s, key);
      const maxP = clubs.length ? Math.max.apply(null, clubs.map(function (c) { return c.played; })) : 0;
      let st = '待开赛';
      if (key === 'csl' || key === 'cl1' || key === 'cmcl') st = maxP === 0 ? '待开赛' : (maxP <= 15 ? '半程' : '完赛');
      else if (key === 'cl2') st = maxP === 0 ? '待开赛' : (maxP <= 11 ? '分区赛' : (maxP < 18 ? '决赛阶段' : '完赛'));
      else st = maxP === 0 ? '待开赛' : (maxP <= 7 ? '半程' : '完赛');
      return '<button type="button" class="pyramid-card ' + (key === tierKey ? 'active' : '') + '" data-action="league-tier" data-tier="' + key + '" style="--tier-color:' + def.color + '"><div class="pyr-top"><span class="pyr-tier">T' + def.tier + '</span><em>' + clubs.length + ' 队</em></div><strong>' + esc(def.name) + '</strong><span class="pyr-sub">' + st + (key === 'amateur' ? ' · 6 大赛区' : ' · 升 ' + def.up + ' / 降 ' + def.down) + '</span><span class="pyr-note">' + esc(def.note) + '</span></button>';
    }).join('') + '</div>';

    let mainHtml = '', sideHtml = '';
    const stageOf = function (clubs) { const mx = Math.max.apply(null, clubs.map(function (c) { return c.played; })); return mx === 0 ? season + ' 赛季 · 新赛季未开赛' : mx <= 15 ? season + ' 赛季 · 半程' : season + ' 赛季 · 完赛'; };

    if (tierKey === 'csl') {
      mainHtml = '<section class="panel standings-panel"><div class="panel-head"><div><h3>中超积分榜</h3><p>' + stageOf(cslClubs) + ' · 16 队双循环 30 轮</p></div><span class="faint-tag">' + esc(dv.full) + '</span></div>' +
        divisionTable(cslClubs, { zoneFn: function (c, i) { return i <= 3 ? { cls: 'zone-asia', tag: i === 1 ? '领跑' : '' } : (i >= 15 ? { cls: 'zone-down', tag: '降级' } : null); } }) +
        tableLegend([{ cls: 'zone-asia', label: '亚冠区（前 3 名）' }, { cls: 'zone-down', label: '降级区（后 2 名降入中甲）' }]) +
        '<div class="table-note">' + icon('info', 13) + ' 中超 16 队，升 2 降 2。赛季结束后，中甲前两名直接升入中超，中超末两位降入中甲；新赛季开始前会自动完成换位。俱乐部经营越稳健，联赛就越有活力。</div></section>';
      const scorers = Object.keys(s.league.scorers || {}).map(function (n) { return { name: n, goals: s.league.scorers[n] }; }).sort(function (a, b) { return b.goals - a.goals; }).slice(0, 6);
      sideHtml = '<div class="league-side">' +
        '<section class="panel"><div class="panel-head"><div><h3>射手榜</h3><p>' + (scorers.length ? '本赛季进球最多的球员' : '联赛开始后更新') + '</p></div></div>' + (scorers.length ? '<div class="scorer-list">' + scorers.map(function (sc, i) { return '<div class="scorer-row"><span class="scorer-rank">' + (i + 1) + '</span><strong>' + esc(sc.name) + '</strong><span>' + sc.goals + ' 球</span></div>'; }).join('') + '</div>' : '<div class="empty-block small"><p>半程战罢后，这里会出现金靴争夺。</p></div>') + '</section>' +
        tierHistoryPanel(s, 'csl') +
        '<section class="panel action-panel"><div class="panel-head"><div><h3>主席行动</h3><p>直接与俱乐部和球员沟通</p></div></div>' + actionCard(s, 'club_dialogue') + '</section>' +
        '</div>';
    } else if (tierKey === 'cl1') {
      const cl1 = d.divisions.cl1;
      mainHtml = '<section class="panel standings-panel"><div class="panel-head"><div><h3>中甲积分榜</h3><p>' + stageOf(cl1) + ' · 16 队双循环 30 轮</p></div><span class="faint-tag">' + esc(dv.full) + '</span></div>' +
        divisionTable(cl1, { zoneFn: function (c, i) { return i <= 2 ? { cls: 'zone-up', tag: '升级' } : (i >= 15 ? { cls: 'zone-down', tag: '降级' } : null); } }) +
        tableLegend([{ cls: 'zone-up', label: '升级区（前 2 名升入中超）' }, { cls: 'zone-down', label: '降级区（后 2 名降入中乙）' }]) +
        '<div class="table-note">' + icon('info', 13) + ' 中甲 16 队，升 2 降 2：前两名直接升入中超，末两位降入中乙；中乙争冠组前两名升入中甲。现实中 2028 赛季中甲将扩军至 18 队，本作简化为固定 16 队。</div></section>';
      sideHtml = '<div class="league-side"><section class="panel rule-note-panel"><div class="panel-head"><div><h3>中甲赛制</h3><p>第二级别职业联赛</p></div></div><ul class="rule-list"><li>16 队双循环 30 轮，每阶段 15 轮。</li><li>前 2 名直接升入中超；后 2 名直接降入中乙。</li><li>升级队实力 +2.2、健康 +5；降级队实力 -1.5、健康 -4。</li><li>财政健康低于 25 的俱乐部会在赛季结束后继续承压。</li></ul></section>' + tierSummaryPanel(s, 'cl1') + tierHistoryPanel(s, 'cl1') + '</div>';
    } else if (tierKey === 'cl2') {
      const cl2 = d.divisions.cl2;
      const fg = d.cl2.finalGroups;
      const maxP = Math.max.apply(null, cl2.map(function (c) { return c.played; }));
      if (fg && fg.season === season) {
        const byId = {}; cl2.forEach(function (c) { byId[c.id] = c; });
        const blocks = [
          { title: '争冠组', sub: '前 2 名升入中甲', clubs: (fg.championship || []).map(function (id) { return byId[id]; }).filter(Boolean), zoneFn: function (c, i) { return i <= 2 ? { cls: 'zone-up', tag: '升级' } : null; }, legend: [{ cls: 'zone-up', label: '升级区（前 2 名升入中甲）' }] },
          { title: '保级 A 组', sub: '后 2 名降入中冠', clubs: (fg.relegA || []).map(function (id) { return byId[id]; }).filter(Boolean), zoneFn: function (c, i, n) { return i >= n - 1 ? { cls: 'zone-down', tag: '降级' } : null; }, legend: [{ cls: 'zone-down', label: '降级区（后 2 名降入中冠）' }] },
          { title: '保级 B 组', sub: '后 2 名降入中冠', clubs: (fg.relegB || []).map(function (id) { return byId[id]; }).filter(Boolean), zoneFn: function (c, i, n) { return i >= n - 1 ? { cls: 'zone-down', tag: '降级' } : null; }, legend: [{ cls: 'zone-down', label: '降级区（后 2 名降入中冠）' }] }
        ];
        const stageLabel = maxP >= 18 ? season + ' 赛季 · 完赛' : season + ' 赛季 · 决赛阶段（第一阶段积分带入）';
        mainHtml = '<section class="panel standings-panel"><div class="panel-head"><div><h3>中乙联赛积分榜</h3><p>' + stageLabel + ' · 24 队南北分区 → 争冠组 / 保级组</p></div><span class="faint-tag">' + esc(dv.full) + '</span></div>' +
          blocks.map(function (b) { return '<div class="group-block"><div class="group-head"><strong>' + b.title + '</strong><span>' + b.sub + '</span><span class="group-count">' + b.clubs.length + ' 队 · ' + (b.clubs[0] ? b.clubs[0].played : 0) + ' 轮</span></div>' + divisionTable(b.clubs, { zoneFn: b.zoneFn }) + tableLegend(b.legend) + '</div>'; }).join('') +
          '<div class="table-note">' + icon('info', 13) + ' 中乙 24 队：第一阶段南北区各 12 队打 11 轮，南北区前 4 名共 8 队进入争冠组，其余 16 队进入保级 A/B 组；决赛阶段各组再打 7 轮（带入第一阶段积分）。争冠组前 2 名升入中甲，两个保级组各后 2 名共 4 队降入中冠。</div></section>';
      } else {
        const north = E.sortClubsList(cl2.filter(function (c) { return c.cl2Group === 'north'; }));
        const south = E.sortClubsList(cl2.filter(function (c) { return c.cl2Group === 'south'; }));
        mainHtml = '<section class="panel standings-panel"><div class="panel-head"><div><h3>中乙联赛积分榜</h3><p>' + season + ' 赛季 · 南北分区赛（每区 12 队打 11 轮）</p></div><span class="faint-tag">' + esc(dv.full) + '</span></div>' +
          '<div class="group-block"><div class="group-head"><strong>北区</strong><span>前 4 名进入争冠组</span><span class="group-count">' + north.length + ' 队</span></div>' + divisionTable(north, { zoneFn: function (c, i) { return i <= 4 ? { cls: 'zone-up', tag: '争冠组' } : null; } }) + '</div>' +
          '<div class="group-block"><div class="group-head"><strong>南区</strong><span>前 4 名进入争冠组</span><span class="group-count">' + south.length + ' 队</span></div>' + divisionTable(south, { zoneFn: function (c, i) { return i <= 4 ? { cls: 'zone-up', tag: '争冠组' } : null; } }) + '</div>' +
          tableLegend([{ cls: 'zone-up', label: '分区前 4 名进入争冠组（其余 16 队进入保级 A/B 组）' }]) +
          '<div class="table-note">' + icon('info', 13) + ' 中乙 24 队分南北两区，每区 12 队。分区赛结束后，南北区前 4 名进入 8 队争冠组，其余球队按分区进入两个 8 队保级组；第二阶段带入第一阶段积分。争冠组前 2 名升入中甲，两个保级组各后 2 名共 4 队降入中冠。</div></section>';
      }
      sideHtml = '<div class="league-side"><section class="panel rule-note-panel"><div class="panel-head"><div><h3>中乙赛制</h3><p>第三级别职业联赛 · 分级赛制</p></div></div><ul class="rule-list"><li>24 队分南北两区，各 12 队先打 11 轮分区赛。</li><li>南北区前 4 名进入 8 队争冠组；其余 16 队进入保级 A/B 组。</li><li>决赛阶段各组再打 7 轮，带入第一阶段积分。</li><li>争冠组前 2 名升入中甲；两个保级组各后 2 名共 4 队降入中冠。</li></ul></section>' + tierSummaryPanel(s, 'cl2') + tierHistoryPanel(s, 'cl2') + '</div>';
    } else if (tierKey === 'cmcl') {
      const cmcl = d.divisions.cmcl;
      mainHtml = '<section class="panel standings-panel"><div class="panel-head"><div><h3>中冠联赛全国总决赛积分榜</h3><p>' + stageOf(cmcl) + ' · 16 队双循环 30 轮</p></div><span class="faint-tag">' + esc(dv.full) + '</span></div>' +
        divisionTable(cmcl, { zoneFn: function (c, i, n) { if (i <= 3) return { cls: 'zone-up', tag: '升级' }; if (i === 4) return { cls: 'zone-play', tag: '附加赛' }; if (i >= n - 3) return { cls: 'zone-down', tag: '降级' }; return null; } }) +
        tableLegend([{ cls: 'zone-up', label: '直接升级（前 3 名升入中乙）' }, { cls: 'zone-play', label: '升级附加赛（第 4 名 vs U20 联赛冠军）' }, { cls: 'zone-down', label: '降级区（后 4 名降入业余联赛）' }]) +
        '<div class="table-note">' + icon('info', 13) + ' 中冠 16 队为全国总决赛阶段（现实中由 80 支大区赛球队决出 16 强）。前 3 名直接升入中乙；第 4 名与 U20 联赛冠军进行单场附加赛，胜者获得中乙资格；若 U20 冠军胜出，则由中乙保级组成绩最好的降级队递补留级，以保持中乙 24 队规模。后 4 名降入业余联赛。</div></section>';
      sideHtml = '<div class="league-side"><section class="panel rule-note-panel"><div class="panel-head"><div><h3>中冠赛制</h3><p>第四级别 · 半职业／业余最高级别</p></div></div><ul class="rule-list"><li>现实中共有 80 队参加大区赛，决出 16 队进入全国总决赛；游戏直接模拟 16 强总决赛。</li><li>前 3 名直接升入中乙；第 4 名与 U20 联赛冠军打附加赛。</li><li>后 4 名降入业余联赛；业余联赛六大赛区冠军按成绩取前 4 名升入中冠。</li><li>升级队实力 +2.5、健康 +6；降级队实力 -1.5、健康 -3。</li></ul></section>' + tierSummaryPanel(s, 'cmcl') + tierHistoryPanel(s, 'cmcl') + '</div>';
    } else {
      const regions = d.regions;
      let regionId = (ui && ui.amateurRegion) || regions[0].id;
      if (!regions.some(function (r) { return r.id === regionId; })) regionId = regions[0].id;
      const reg = regions.filter(function (r) { return r.id === regionId; })[0];
      const regClubs = E.sortClubsList(E.getAmateurRegionClubs(s, regionId));
      const maxP = regClubs.length ? regClubs[0].played : 0;
      const stageLabel = maxP === 0 ? season + ' 赛季 · 新赛季未开赛' : maxP <= 7 ? season + ' 赛季 · 半程' : season + ' 赛季 · 完赛';
      const champs = regions.map(function (rg) { const top = E.sortClubsList(E.getAmateurRegionClubs(s, rg.id))[0]; return { region: rg, top: top }; }).filter(function (x) { return x.top; });
      champs.sort(function (a, b) { return E.sortClubsList([a.top, b.top])[0] === a.top ? -1 : 1; });
      mainHtml = '<section class="panel standings-panel"><div class="panel-head"><div><h3>业余联赛 · ' + esc(reg.name) + '</h3><p>' + stageLabel + ' · 8 队双循环 14 轮 · 赛区冠军进入升级评比</p></div><span class="faint-tag">' + esc(dv.full) + '</span></div>' +
        '<div class="feed-tabs region-tabs">' + regions.map(function (rg) { return '<button type="button" class="filter-pill ' + (rg.id === regionId ? 'active' : '') + '" data-action="amateur-region" data-region="' + rg.id + '">' + esc(rg.name.replace('赛区', '')) + ' <em>8</em></button>'; }).join('') + '</div>' +
        divisionTable(regClubs, { zoneFn: function (c, i) { return i === 1 ? { cls: 'zone-up', tag: '赛区冠军' } : null; } }) +
        tableLegend([{ cls: 'zone-up', label: '赛区冠军（晋级中冠升级评比）' }]) +
        '<div class="table-note">' + icon('info', 13) + ' 业余联赛设华北、华东、华南、华中、西南、西北六大赛区，每区 8 队双循环 14 轮。六大赛区冠军按积分、净胜球、进球数排名，前 4 名升入中冠；中冠后 4 名降入业余联赛，按地域优先补入有空缺的赛区。</div></section>';
      sideHtml = '<div class="league-side"><section class="panel"><div class="panel-head"><div><h3>大区冠军升级榜</h3><p>六大赛区头名按成绩排序，前 4 名升入中冠</p></div></div><div class="promo-rank">' + champs.map(function (x, i) {
        const up = i < 4;
        return '<div class="promo-row ' + (up ? 'up' : '') + '"><span class="promo-no">' + (i + 1) + '</span><div><strong>' + esc(x.top.name) + '<em>' + esc(x.region.name.replace('赛区', '')) + '</em></strong><span>' + x.top.points + ' 分 · 净胜 ' + (x.top.gf - x.top.ga > 0 ? '+' : '') + (x.top.gf - x.top.ga) + ' · 进 ' + x.top.gf + ' 球</span></div><span class="promo-tag ' + (up ? 'up' : '') + '">' + (up ? '升入中冠' : '待定') + '</span></div>';
      }).join('') + '</div><div class="table-note">' + icon('info', 13) + ' 排名随每阶段赛果实时变化；赛季结束时前 4 名正式升入中冠。</div></section>' + tierSummaryPanel(s, 'amateur') + tierHistoryPanel(s, 'amateur') + '</div>';
    }

    html += '<div class="league-layout"><div class="league-main">' + mainHtml + '</div>' + sideHtml + '</div>';

    // 俱乐部青训体系与战术传统（16 家中超俱乐部）
    html += '<section class="panel academy-panel"><div class="panel-head"><div><h3>俱乐部青训学院与战术传统</h3><p>16 家中超俱乐部各有战术传统与青训等级。青训学院按自己的风格培养 U9—U19 新星，覆盖八大流派，构成联赛、国家队与海外联赛的多元人才库；一线队流派相克也会在中超及各级联赛中带来额外优势。</p></div><button class="link-btn" data-action="switch-tab" data-tab="youth">年龄段梯队 ' + icon('arrowRight', 13) + '</button></div>' +
      '<div class="academy-grid">' + cslClubs.slice().sort(function (a, b) { return (b.academyTier || 2) - (a.academyTier || 2) || a.name.localeCompare(b.name, 'zh-CN'); }).map(function (c) {
        const t = D.TACTICS[c.style] || D.TACTICS.possession;
        const yc = s.youth.players.filter(function (p) { return p.clubId === c.id; });
        const top = yc.slice().sort(function (a, b) { return b.potential - a.potential; })[0];
        return '<div class="academy-card" style="--st:' + t.color + ';--st-soft:' + t.soft + '"><div class="academy-top"><span class="club-dot" style="background:' + c.color + '">' + esc(c.short) + '</span><div class="academy-name"><strong>' + esc(c.name) + '<em>' + esc(c.city) + '</em></strong><span>青训学院 ' + (c.academyTier || 2) + ' 级 · 在训 ' + yc.length + ' 人' + (top ? ' · 头号新星 ' + esc(top.name) + '（' + Math.round(top.potential) + '）' : '') + '</span></div>' + styleBadge(c.style) + '</div><p>' + esc(t.desc) + '</p><div class="academy-foot"><span>选材侧重：' + esc(t.needs.slice(0, 3).join(' / ')) + '</span><span>' + esc(t.risk) + '</span></div></div>';
      }).join('') + '</div></section>';

    html += '<div class="two-col">' +
      '<section class="panel"><div class="panel-head"><div><h3>联赛政策</h3><p>治理、版权、球迷文化、外援战略</p></div><button class="link-btn" data-action="goto-domain" data-domain="league">前往政策中心 ' + icon('arrowRight', 13) + '</button></div>' + policyMini(s, 'league') + '</section>' +
      '<section class="panel"><div class="panel-head"><div><h3>联赛舆情</h3><p>媒体与球迷正在讨论什么</p></div></div><div class="news-list">' + (leagueNews.length ? leagueNews.map(function (n) { return newsItem(n, { compact: true }); }).join('') : '<div class="empty-block small"><p>暂无联赛相关报道。推进阶段后，各级联赛的半程与赛季综述会出现在这里。</p></div>') + '</div></section>' +
      '</div>';
    // 足协杯、超级杯与亚冠（P1）
    const cups = E.getCupsOverview(s);
    const asiaLast = cups.asia.lastSeason;
    html += '<section class="panel cups-panel"><div class="panel-head"><div><h3>足协杯 · 超级杯 · 亚冠精英/二级联赛</h3><p>赛季末自动模拟：足协杯 64 队单场淘汰（中超、中甲、中乙、中冠同场，低级别球队可爆冷）；超级杯由联赛冠军对阵足协杯冠军；足协杯冠军与联赛前列球队晋级亚冠，按亚足联系数与东亚排名决定名额。</p></div><span class="faint-tag">已结算 ' + Math.max(0, cups.cfaCup.history.length) + ' 个赛季</span></div>';
    html += '<div class="cups-top-grid">' +
      '<div class="cup-card"><span class="cup-glyph">杯</span><div><span>足协杯卫冕冠军</span><strong>' + esc(cups.cfaCup.winner || '尚未产生') + '</strong><em>' + (cups.cfaCup.runnerUp ? '决赛对手：' + esc(cups.cfaCup.runnerUp) + ' · 爆冷 ' + (cups.cfaCup.upsets || 0) + ' 场' : '赛季结束后产生') + '</em></div></div>' +
      '<div class="cup-card"><span class="cup-glyph">超</span><div><span>超级杯冠军</span><strong>' + esc(cups.superCup.winner || '尚未产生') + '</strong><em>' + (cups.superCup.history[0] ? '击败 ' + esc(cups.superCup.history[0].loser) : '联赛冠军 vs 足协杯冠军') + '</em></div></div>' +
      '<div class="cup-card"><span class="cup-glyph">亚</span><div><span>亚足联技术积分 / 东亚排名</span><strong>' + num(cups.asia.coefficient, 1) + ' <small>· 第 ' + cups.asia.rank + ' 位</small></strong><em>亚冠精英 ' + cups.asia.slotsElite + ' 席 · 亚冠二级 ' + cups.asia.slotsTwo + ' 席</em></div></div>' +
      '</div>';
    if (asiaLast) {
      html += '<div class="p0-subhead"><h4>' + asiaLast.season + ' 赛季亚冠战报</h4><span>合计 ' + asiaLast.wins + ' 胜 ' + asiaLast.draws + ' 平 ' + asiaLast.losses + ' 负 · 技术积分 ' + asiaLast.pointsEarned + ' 分 · 系数 ' + asiaLast.prevCoefficient + ' → ' + asiaLast.coefficient + '</span></div>';
      html += '<div class="p0-table-wrap"><table class="p0-table"><thead><tr><th class="tl">参赛俱乐部</th><th class="tl">赛事</th><th>胜</th><th>平</th><th>负</th><th>技术积分</th><th>奖金(亿)</th><th class="tl">表现</th></tr></thead><tbody>' + asiaLast.clubs.map(function (x) { return '<tr><td class="tl"><strong>' + esc(x.name) + '</strong></td><td class="tl">' + esc(x.comp) + '</td><td>' + x.wins + '</td><td>' + x.draws + '</td><td>' + x.losses + '</td><td>' + x.points + '</td><td>' + num(x.prize || 0, 2) + '</td><td class="tl">' + esc(x.note) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    } else {
      html += '<div class="empty-block small"><p>亚冠与足协杯将在本赛季结束（下半年结算）后产生冠军并结算亚足联系数。足协杯向中冠、业余与校园球队开放，低级别球队有机会一路爆冷。</p></div>';
    }
    html += '<div class="p0-action-grid" style="margin-top:10px">' + actionCard(s, 'cup_az_support') + '<div class="cups-history-note">' + icon('info', 14) + ' <div><strong>足协杯历史冠军</strong><p>' + (cups.cfaCup.history.length ? cups.cfaCup.history.slice(0, 4).map(function (h) { return h.season + '：' + esc(h.winner); }).join('；') : '暂无记录') + '</p></div></div></div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 现实参照：中国足协杯（中超—中冠/业余跨级淘汰）、中国超级杯、亚冠精英联赛与亚冠二级联赛及亚足联会员协会技术积分。杯赛是低级别俱乐部与城市球迷的节日，也是亚冠名额与联赛商业价值的重要来源。</div></section>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 国家队
   * ============================================================ */
  function ntCoachPanel(s) {
    const ov = E.getNationalCoachOverview(s);
    let html = '<section class="panel nt-coach-panel"><div class="panel-head"><div><h3>国字号主教练任免</h3><p>男足国家队、女足、U23 国奥、U22 与 U20 国青各有独立主帅，均由主教练主导战术：正式主帅上任后，球队打法自动切换为他的足球理念，足协不能直接硬改；解雇后由代理教练组临时带队。教练市场覆盖自由名帅、国内联赛主帅与海外联赛主帅，全部由经纪公司代理对接。</p></div><div class="age-head-btns"><button class="btn btn-sm btn-primary" data-action="open-national-coach-market" data-team="senior">' + icon('users', 14) + ' 国字号教练市场（' + ov.market.length + ' 人）</button></div></div>';
    html += '<div class="nt-coach-grid">' + ov.teams.map(function (t) {
      const c = t.coach, ti = t.tactic, ag = t.agency;
      const cStyle = c ? c.style : ti.style;
      const tk = D.TACTICS[cStyle] || D.TACTICS.possession;
      return '<article class="nt-coach-card ' + (t.interim ? 'is-interim' : '') + '" style="--tc:' + tk.color + ';--tcs:' + tk.soft + '">' +
        '<div class="ntc-top"><span class="ntc-glyph">' + esc(t.def.glyph) + '</span><div class="ntc-title"><h4>' + esc(t.def.name) + '</h4><span>' + esc(t.def.desc) + '</span></div>' + (t.interim ? '<em class="ntc-tag interim">代理教练组</em>' : '<em class="ntc-tag">主教练主导</em>') + '</div>' +
        '<div class="ntc-coach"><div class="ntc-name"><strong>' + esc(c ? c.name : '—') + '</strong>' + (c ? '<em>' + c.age + ' 岁 · ' + esc(c.origin || '教练') + ' · ' + esc(c.license || '') + '</em>' : '') + '</div><div class="ntc-quality"><span>综合</span><b>' + Math.round(c ? c.quality : 0) + '</b></div></div>' +
        (c && c.interim ? '<div class="ntc-interim-note">' + icon('alert', 12) + ' 主帅空缺：代理教练组临时带队，沿用原打法，临场与训练质量有限，请尽快选聘正式主教练。</div>' : '') +
        '<div class="ntc-tags"><span class="style-tag" style="--st:' + tk.color + ';--st-soft:' + tk.soft + '">主打 ' + esc(ti.styleName) + (c ? ' · 熟练 ' + Math.round(ti.coachMastery || 0) : '') + '</span><span class="ntc-fit">适配 <b>' + ti.fit + '%</b> · 战力 <b>' + (ti.bonus >= 0 ? '+' : '') + ti.bonus.toFixed(1) + '</b></span></div>' +
        '<div class="ntc-agency">' + (ag ? icon('briefcase', 12) + ' 经纪公司：<b>' + esc(ag.name) + '</b> <em>' + esc(ag.type) + '</em>' : icon('briefcase', 12) + ' <span>足协代理教练组（无经纪合约）</span>') + '</div>' +
        '<div class="ntc-foot"><span>' + (t.contract ? '合同至 ' + t.contract.untilLabel + '（剩 ' + t.contract.yearsLeft + ' 年）· 半年薪资 ' + E.formatMoneyShort(c ? (c.wage || 0) : 0) + ' · 提前解约：' + esc(t.severanceNote) : '代理教练组由足协内部临时组建') + '</span><div class="ntc-btns"><button type="button" class="btn btn-xs btn-outline" data-action="open-national-coach-market" data-team="' + t.key + '">' + (t.interim ? '选聘主帅' : '更换主帅') + '</button>' + (!t.interim && t.contract ? '<button type="button" class="btn btn-xs btn-ghost" data-action="renew-national-coach" data-team="' + t.key + '" data-years="2" title="续约 2 年，手续费约 ' + E.formatMoneyShort(Math.max(0.002, ((c && c.wage) || 0.01) * 0.5)) + '">续约 2 年</button>' : '') + (!t.interim ? '<button type="button" class="btn btn-xs btn-ghost" data-action="dismiss-national-coach" data-team="' + t.key + '" title="' + esc(t.severanceNote) + '">解雇主帅</button>' : '') + '</div></div>' +
        '</article>';
    }).join('') + '</div></section>';
    return html;
  }
  function nationalReleasePanel(s) {
    const b = E.getNationalReleaseBalanceOverview(s);
    const cur = b.current || { label: '均衡协商', side: 'balance', desc: '' };
    const sideCls = cur.side === 'national' ? 'is-nat' : cur.side === 'club' ? 'is-club' : 'is-bal';
    const fmt = function (v) { return (v > 0 ? '+' : '') + v; };
    let html = '<section class="panel release-panel">';
    html += '<div class="panel-head"><div><h3>国家队征召与俱乐部放人：平衡调节</h3><p>名单里的“俱乐部拒放/召回”不是小事：拒放会直接削弱下一期国家队与 U 系列战力，并影响球迷信任与官媒评价；强保国家队会让联赛、俱乐部、海外球队与国脚体能承压，强保联赛俱乐部则让联赛与留洋发展更稳、但国家队战力下降。没有一刀切的标准答案，可以随时调整，自己找合适的度；相关政策的等级会缓冲或放大效果。</p></div><span class="rb-current ' + sideCls + '">当前：' + esc(cur.label) + '</span></div>';
    html += '<div class="rb-track">' + b.levels.map(function (d) {
      return '<button type="button" class="rb-step side-' + d.side + (d.active ? ' is-active' : '') + '" data-action="set-release-tilt" data-tilt="' + d.value + '">' +
        '<span class="rb-step-label">' + esc(d.label) + '</span>' +
        '<span class="rb-step-brief">' + esc(d.brief) + '</span>' +
        '<span class="rb-step-meta"><em>拒放风险 ×' + d.conflictMult + '</em><em>男足 ' + fmt(d.seniorMod) + ' · U系列 ' + fmt(d.youthMod) + '</em></span>' +
        (d.active ? '<span class="rb-step-active">' + icon('check', 12) + ' 当前倾向</span>' : '') +
        '</button>';
    }).join('') + '</div>';
    if (cur.desc) html += '<div class="rb-current-desc">' + icon('info', 13) + ' <span><b>' + esc(cur.label) + '：</b>' + esc(cur.desc) + '</span></div>';
    html += '<div class="rb-impact-grid">' +
      '<div><span>对国家队（含 U 系列）</span><strong>' + esc(b.effects.conflictText) + '</strong><p>' + esc(b.effects.nationalText) + '</p></div>' +
      '<div><span>对联赛与俱乐部（含海外）</span><strong>' + (b.tilt > 0 ? '承压 · 需政策缓冲' : b.tilt < 0 ? '受益 · 发展更稳' : '维持现状') + '</strong><p>' + esc(b.effects.leagueText) + '</p></div>' +
      '<div><span>对球员发展</span><strong>' + (b.tilt > 0 ? '国脚/留洋状态承压' : b.tilt < 0 ? '俱乐部与留洋成长受益' : '常规节奏') + '</strong><p>' + esc(b.effects.playerText) + '</p></div>' +
      '</div>';
    html += '<div class="rb-policy-box"><div class="rb-policy-head"><strong>关联政策</strong><span>等级越高，平衡效果越稳、副作用越小</span></div><div class="rb-policy-list">' + b.policy.listed.map(function (p) {
      return '<button type="button" class="rb-policy" data-action="goto-domain" data-domain="' + p.domain + '"><strong>' + esc(p.name) + '</strong><em>Lv.' + p.level + ' / ' + p.max + '</em><span>' + esc(p.note) + '</span><i>' + icon('arrowRight', 11) + '</i></button>';
    }).join('') + '</div></div>';
    if (b.history && b.history.length) {
      html += '<div class="rb-history"><span>调整记录：</span>' + b.history.slice(0, 3).map(function (h) { return '<em>' + esc(h.year || '') + ' · ' + esc(h.label) + '</em>'; }).join('') + '</div>';
    }
    html += '</section>';
    return html;
  }

  function techSystemPanel(s, opts) {
    opts = opts || {};
    const ov = E.getTechDirectionOverview(s);
    const dir = ov.direction;
    const youthDiff = ov.youthPhilosophy !== dir;
    let html = '<section class="panel tech-system-panel' + (opts.compact ? ' is-compact' : '') + '"><div class="panel-head"><div><h3>中国足球战术体系风格（技术路线）</h3><p>这里决定中国足球的整体技术方向：青训大纲、青训新苗与地方足协的选材偏好、国家队体系契合都围绕它展开。国家队场上首发打法仍由主教练主导：方向与主帅风格契合时获得体系合力加成，不符时会损失部分合力，可换帅或在代理期调整。每季度可调整一次；若你转任部门，代理主席与其他派系也会按各自的足球理念调整该方向，未必与你相同。</p></div><div class="tech-current" style="--ts:' + D.TACTICS[dir].color + ';--ts-soft:' + D.TACTICS[dir].soft + '"><span>当前总体方向</span><strong>' + esc(ov.styleName) + '</strong><em>' + esc(ov.sourceLabel) + '</em></div></div>';
    html += '<div class="tech-system-list">' + D.TACTIC_ORDER.map(function (k) {
      const t = D.TACTICS[k];
      const active = dir === k;
      const yActive = ov.youthPhilosophy === k;
      const locked = !ov.canSet;
      const cls = 'tech-pill' + (active ? ' active' : '') + (locked && !active ? ' is-disabled' : '');
      const attrs = locked ? ' disabled' : ' data-action="set-tech-direction" data-style="' + k + '"';
      return '<button type="button" class="' + cls + '"' + attrs + ' style="--ts:' + t.color + ';--ts-soft:' + t.soft + '" title="' + esc(t.desc) + '"><span class="tech-pill-glyph">' + esc(t.glyph) + '</span><strong>' + esc(t.name) + '</strong>' + (active ? '<em>总体方向</em>' : '') + (yActive ? '<i>青训理念</i>' : '') + '</button>';
    }).join('') + '</div>';
    html += '<div class="tech-system-foot">' + icon('info', 13) + ' <span>当前：国家队总体方向 <b>' + esc(ov.styleName) + '</b>（' + esc(ov.sourceLabel) + '）· 青训理念 <b>' + esc(ov.youthName) + '</b>' + (youthDiff ? '（与总体方向不同——说明你分管的部门或其他派系在坚持不同风格）' : '（与总体方向一致）') + '。';
    if (!ov.canSet) html += '<b class="neg">' + esc(ov.lockReason) + '</b>';
    if (ov.rivalPreferred) html += ' 代理主席' + esc(ov.rivalName) + '倾向「' + esc(ov.rivalPreferredName) + '」，任期内可能会调整总体方向。';
    html += '</span></div>';
    html += '<div class="tech-system-history">' + (ov.history.length ? ov.history.slice(0, 3).map(function (h) { return '<span>' + esc(h.year || '') + ' · ' + esc(h.text) + '</span>'; }).join('') : '<span>尚无调整记录：当前方向由就任时选择的发展倾向决定。</span>') + '</div></section>';
    return html;
  }

  function viewNational(s) {
    const m = s.metrics, wcq = E.getWcqView(s), fifa = E.getFifaRank(s), asia = E.getAsiaRank(s);
    const teams = ['senior', 'women', 'u23', 'u22', 'u20', 'u19', 'u17', 'u15'];
    const strength = function (t) { return Math.round(E.getTeamStrength(s, t) * 10) / 10; };
    const last = s.national.lastResults || [];
    const history = s.national.results || [];
    const byYear = {};
    history.slice(0, 24).forEach(function (r) { if (!byYear[r.year]) byYear[r.year] = []; byYear[r.year].push(r); });
    const years = Object.keys(byYear).sort(function (a, b) { return b - a; });
    const squad = E.getNationalPool(s).sort(function (a, b) { return b.ovr - a.ovr; });
    const seniorTi = E.getTacticInfo(s, 'senior');
    const seniorCounts = E.getStyleCounts(s, 'senior');
    const seniorCoach = (s.national && s.national.coaches && s.national.coaches.senior) || null;
    const seniorLocked = !!(seniorCoach && !seniorCoach.interim);
    const youthNt = E.getYouthNtOverview ? E.getYouthNtOverview(s) : null;
    const youthResults = history.filter(function (r) { return E.isYouthResult ? E.isYouthResult(r) : false; });

    let html = '<div class="view view-national">';
    html += pageHead('NATIONAL TEAMS', '国家队与国字号', '成年队、女足、U23 国奥、U22、U20 国青、U19、U17 国少、U15 国少共用一条人才与风格链条。<br>各年龄段国字号与青训赛事的成绩，会直接计入任期考核与连任 / 参选结果。', '<div class="head-stat"><span>FIFA 排名</span><strong>第 ' + fifa + ' <small>位</small></strong></div><div class="head-stat"><span>亚洲排名</span><strong>第 ' + asia + ' <small>位</small></strong></div>');
    html += techSystemPanel(s);

    // 国字号主教练任免（男足 / 女足 / U23 国奥 / U22 / U20 国青）
    html += ntCoachPanel(s);

    // WCQ 路径卡
    html += '<section class="panel wcq-panel"><div class="panel-head"><div><h3>' + wcq.cycle + ' 世界杯预选赛征程</h3><p>' + esc(wcq.label) + ' · 赛历为游戏内简化版本</p></div><span class="wcq-flag ' + (wcq.qualified ? 'ok' : wcq.stage === 'eliminated' ? 'out' : 'live') + '">' + (wcq.qualified ? (wcq.played ? '已参赛' : '已晋级') : wcq.stage === 'eliminated' ? '已出局' : '进行中') + '</span></div>' +
      '<div class="wcq-steps">' + wcq.steps.map(function (st, i) {
        const label = { done: '已完成', active: '进行中', failed: '止步', pending: '未开始', skip: '直通/跳过' }[st.state];
        return '<div class="wcq-step ' + st.state + '"><div class="wcq-dot">' + (st.state === 'done' ? icon('check', 14) : st.state === 'failed' ? icon('x', 14) : st.state === 'skip' ? '—' : (i + 1)) + '</div><strong>' + esc(st.name) + '</strong><span>' + label + '</span></div>' + (i < wcq.steps.length - 1 ? '<div class="wcq-line ' + (st.state === 'done' ? 'done' : '') + '"></div>' : '');
      }).join('') + '</div>' +
      '<div class="wcq-note">' + (wcq.qualified ? '国足已拿到 ' + wcq.cycle + ' 世界杯入场券。' + (wcq.played ? '正赛已经打完，下一步是决定能否留下。' : '正赛将在后续阶段进行。') : wcq.stage === 'eliminated' ? '本轮周期已经结束。下一周期将从 36 强赛重新出发。' : '晋级路径：36 强赛 → 18 强赛 → 第四阶段 → 洲际附加赛 → 世界杯。') + '</div></section>';

    // 国家队战术风格与选材（主教练主导；代理教练组期间可由足协临时选择）
    html += '<section class="panel style-lab-panel"><div class="panel-head"><div><h3>国家队战术风格与选材适配</h3><p>' + (seniorLocked ? ('男足国家队由主教练<b>' + esc(seniorCoach.name) + '</b>主导战术，主打「' + esc(seniorTi.styleName) + '」。足协不能硬改主帅的足球理念；想换打法，请在国字号教练市场任命理念相符的主教练，或先解雇主帅。') : '当前由代理教练组带队，足协可以临时指定成年队主打打法（任命正式主教练后，打法将自动切换为主教练的足球理念）。') + ' 适配度 = 人才库中该流派球员的加权比重，直接加成国字号战力。</p></div><button class="link-btn" data-action="switch-tab" data-tab="overseas">留洋军团 ' + E.getOverseasSummary(s).count + ' 人 ' + icon('arrowRight', 13) + '</button></div>' +
      '<div class="style-lab-grid">' + D.TACTIC_ORDER.map(function (k) {
        const t = D.TACTICS[k]; const c = seniorCounts.counts[k];
        const active = seniorTi.style === k;
        const lockedAttr = seniorLocked ? ' disabled' : ' data-action="set-senior-style" data-style="' + k + '"';
        return '<button type="button" class="style-card ' + (active ? 'active' : '') + (seniorLocked && !active ? ' is-disabled' : '') + '"' + lockedAttr + ' style="--st:' + t.color + ';--st-soft:' + t.soft + '"><div class="style-card-top"><span class="style-glyph">' + esc(t.glyph) + '</span><div><strong>' + esc(t.name) + '</strong><span>人才 ' + c.count + ' 人 · 均能 ' + (c.count ? c.avg : '—') + '</span></div>' + (active ? '<span class="style-on">' + icon('check', 12) + ' 主打</span>' : '') + '</div><p>' + esc(t.desc) + '</p><div class="style-card-foot"><span>克制 ' + esc((t.beats || []).map(styleNameOf).join(' / ')) + '</span><span>流派适配 ' + c.count + ' 人</span></div></button>';
      }).join('') + '</div>' +
      '<div class="style-lab-note">' + icon('info', 14) + (seniorLocked ? ' 主教练 <b>' + esc(seniorCoach.name) + '</b> 主导「' + esc(seniorTi.styleName) + '」' : ' 当前由代理教练组临时执教，主打 <b>' + esc(seniorTi.styleName) + '</b>') + '：适配 <b>' + seniorTi.fit + '%</b>（' + seniorTi.poolSize + ' 名候选，含国内与留洋军团），战力加成 <b class="' + (seniorTi.bonus >= 0 ? 'pos' : 'neg') + '">' + (seniorTi.bonus >= 0 ? '+' : '') + seniorTi.bonus.toFixed(1) + '</b>。U23 国奥、U22、U20 国青与女足同样由各自的主教练主导战术（在页面顶部“国字号主教练任免”中换帅）；U19、U17、U15 等青少年梯队由青训主帅主导，可在“青训与体教”页任免。<button type="button" class="link-btn" data-action="open-national-coach-market" data-team="senior">' + icon('users', 13) + ' 国字号教练市场 ' + icon('arrowRight', 13) + '</button></div>' +
      '</section>';

    // 各年龄段国字号与青训赛事
    if (youthNt) {
      const sched = [['U15', '东亚足联 U15 锦标赛（双数年）'], ['U17', 'U17 亚洲杯 → FIFA U17 世界杯（四强晋级）'], ['U19', '潍坊杯国际青年足球邀请赛（年度）'], ['U20', 'U20 亚洲杯 → FIFA U20 世界杯（四强晋级）'], ['U22', '熊猫杯国际青年足球锦标赛（年度）'], ['青训', '中国青少年足球联赛（中青赛）'], ['女足', 'FIFA U17 / U20 女足世界杯']];
      html += '<section class="panel youth-nt-panel"><div class="panel-head"><div><h3>各年龄段国字号与青训赛事</h3><p>U 系列国际赛事与国内青训赛事按赛历在半年节点结算，战绩直接计入任期考核与连任 / 参选；其中 U17、U20 亚洲杯打进四强可晋级当年的 FIFA U17 / U20 世界杯。</p></div><span class="youth-nt-score"><span>U 系列战绩评分</span><strong>' + youthNt.score + '<small>/100</small></strong></span></div>' +
        '<div class="youth-nt-summary">' + icon('flag', 14) + ' <span>' + esc(youthNt.summary) + '</span></div>' +
        '<div class="youth-sched">' + sched.map(function (x) { return '<span class="youth-sched-item"><b>' + esc(x[0]) + '</b>' + esc(x[1]) + '</span>'; }).join('') + '</div>' +
        (youthResults.length ? '<div class="youth-results">' + youthResults.slice(0, 8).map(function (r) {
          return '<div class="youth-res-row tier-' + U.resultTone(r.tier) + '"><span class="cal-period">' + r.year + ' ' + (r.half === 0 ? '上半年' : '下半年') + '</span><span class="cal-team">' + esc(U.teamInfo(r.team).short) + '</span><div class="cal-main"><strong>' + esc(r.name) + '</strong><em>' + esc(r.label) + '</em></div><span class="tier-dot ' + U.resultTone(r.tier) + '"></span></div>';
        }).join('') + '</div>' : '') +
        '</section>';
    }

    // 梯队实力
    html += '<div class="team-grid">' + teams.map(function (t) {
      const tm = U.teamInfo(t), v = strength(t);
      const ti = ['women', 'u15', 'u17', 'u19', 'u20', 'u22', 'u23'].indexOf(t) >= 0 ? E.getTacticInfo(s, t) : null;
      const note = t === 'senior' ? ('世界第 ' + fifa + ' · 亚洲第 ' + asia + ' · ' + seniorTi.styleName + ' ' + (seniorTi.bonus >= 0 ? '+' : '') + seniorTi.bonus.toFixed(1)) : ti ? ((ti.coachName ? ti.coachName + ' · ' : '') + ti.styleName + ' · 适配 ' + ti.fit + '% · 战力 ' + (ti.bonus >= 0 ? '+' : '') + ti.bonus.toFixed(1)) : '来自女足政策、青训质量与联赛环境';
      return '<div class="team-card ' + (t === 'senior' ? 'is-main' : '') + '"><div class="team-top"><span class="team-glyph">' + esc(tm.glyph) + '</span><div><strong>' + esc(tm.name) + '</strong><span>' + esc(note) + '</span></div></div><div class="team-value">' + v.toFixed(1) + '<small>/100</small></div><div class="bar ' + U.barTone(v) + '"><i style="width:' + clampPct(v) + '%"></i></div></div>';
    }).join('') + '</div>';

    // 本期战报 + 赛历
    html += '<div class="two-col national-lower">' +
      '<section class="panel"><div class="panel-head"><div><h3>本期战报</h3><p>最近一个阶段结束后的国字号赛果</p></div></div>' +
      (last.length ? '<div class="report-cards">' + last.map(function (r) {
        const tm = U.teamInfo(r.team);
        return '<article class="report-card tier-' + U.resultTone(r.tier) + '"><div class="report-top"><span class="team-chip">' + esc(tm.glyph) + '</span><div><div class="report-team">' + esc(tm.name) + ' · ' + esc(r.name) + '</div><h4>' + esc(r.label) + '</h4></div><span class="report-score">' + (r.score != null ? num(r.score, 1) : '—') + '</span></div><p>' + esc(r.detail) + (r.tactic ? ' · 战术：' + esc(r.tactic.name) + '（适配战力 ' + (r.tactic.bonus >= 0 ? '+' : '') + r.tactic.bonus.toFixed(1) + '）' : '') + '</p></article>';
      }).join('') + '</div>' : '<div class="empty-block">' + icon('calendar', 24) + '<p>还没有国字号战报。<br>处理待办事件并推进阶段后，这里会显示最新赛果。</p></div>') +
      '</section>' +
      '<section class="panel"><div class="panel-head"><div><h3>大赛年鉴</h3><p>任期内国字号重要比赛记录</p></div></div>' +
      (history.length ? '<div class="calendar-list">' + years.map(function (y) {
        return '<div class="cal-year"><div class="cal-year-label">' + y + '</div><div class="cal-items">' + byYear[y].map(function (r) {
          return '<div class="cal-row"><span class="cal-period">' + (r.half === 0 ? '上半年' : '下半年') + '</span><span class="cal-team">' + esc(U.teamInfo(r.team).short) + '</span><div class="cal-main"><strong>' + esc(r.name) + '</strong><em>' + esc(r.label) + (r.tactic ? ' · ' + esc(r.tactic.name) : '') + '</em></div><span class="tier-dot ' + U.resultTone(r.tier) + '"></span></div>';
        }).join('') + '</div></div>';
      }).join('') + '</div>' : '<div class="empty-block small"><p>暂无历史记录。</p></div>') +
      '</section></div>';

    // 国家队征召与俱乐部放人平衡（保国家队 ↔ 保联赛俱乐部/海外，可随时调整）
    html += nationalReleasePanel(s);

    // 国家队 23 人大名单、征召与球员数据（P1/P2）
    const natOv = E.getNationalSquadOverview(s);
    const sq = natOv.squad || [];
    const sqMeta = natOv.meta;
    html += '<section class="panel squad-callup-panel"><div class="panel-head"><div><h3>国家队 23 人大名单、征召与球员数据</h3><p>每个半年节点根据能力、状态、体能、年龄、位置与伤病，从国内与留洋球员中选拔 23 人；国脚累积出场次数与国家队进球，赛季中累积进球、助攻、红黄牌与伤病。海外或中超俱乐部可能因赛程冲突拒放球员：在上方「国家队征召与俱乐部放人：平衡调节」随时调整倾向，并推进「国家队征召与俱乐部赛历协调」及国家队、联赛、留洋相关政策，可减少冲突；拒放会削弱下一期国家队与 U 系列战力，也会影响球迷信任与官媒评价。</p></div><span class="faint-tag">' + (sqMeta ? sqMeta.season + ' 赛季 · 名单 ' + sq.length + ' 人 · 队长 ' + esc(sqMeta.captain || '—') + ' · 平均能力 ' + (sqMeta.avgOvr || '—') : '尚未公布名单') + '</span></div>';
    if (sq.length) {
      html += '<div class="squad-callup-stats"><div><span>平均状态</span><strong>' + (sqMeta ? sqMeta.avgForm : '—') + '</strong></div><div><span>伤停/禁赛缺席</span><strong>' + (sqMeta ? sqMeta.injuredOut : '—') + '</strong></div><div><span>俱乐部拒放/召回冲突</span><strong class="' + (sqMeta && sqMeta.conflicts && sqMeta.conflicts.length ? 'neg' : 'pos') + '">' + (sqMeta && sqMeta.conflicts ? sqMeta.conflicts.length : 0) + '</strong></div><div><span>名单人数</span><strong>' + sq.length + ' / 23</strong></div></div>';
      if (sqMeta && sqMeta.conflicts && sqMeta.conflicts.length) html += '<div class="p0-warn-line">' + icon('alert', 14) + ' <span>俱乐部拒放/提前召回：' + esc(sqMeta.conflicts.map(function (x) { return x.name + '（' + x.club + '）'; }).join('、')) + '。国家队排兵布阵受到影响，下一期国家队战力也会被削弱（可在上方调整放人平衡或推进相关协调政策）。</span></div>';
      html += '<div class="p0-table-wrap"><table class="p0-table"><thead><tr><th class="tl">球员</th><th>位置</th><th>年龄</th><th>能力</th><th class="tl">俱乐部</th><th>状态</th><th>体能</th><th>国家队出场</th><th>国家队进球</th><th>赛季进球</th></tr></thead><tbody>' + sq.map(function (p) {
        return '<tr><td class="tl"><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.pos) + '</td><td>' + p.age + '</td><td>' + num(p.ovr, 1) + '</td><td class="tl">' + esc(p.club) + (p.at === 'overseas' ? ' <em class="p0-badge neu">留洋</em>' : '') + '</td><td>' + p.form + '</td><td>' + p.fitness + '</td><td>' + p.caps + '</td><td>' + p.goalsIntl + '</td><td>' + (p.seasonGoals || 0) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    } else {
      html += '<div class="empty-block small"><p>国家队大名单尚未公布。上半年结算后，将根据球员能力、状态、体能与位置选出 23 人名单，并累积国家队出场与进球。</p></div>';
    }
    html += '<div class="p0-action-grid" style="margin-top:10px">' + actionCard(s, 'national_calendar') + '<div class="awards-box">' + icon('star', 16) + ' <div><strong>上赛季球员奖项</strong><p>' + (natOv.awards ? '金靴：' + esc(natOv.awards.goldenBoot ? natOv.awards.goldenBoot.name + '（' + natOv.awards.goldenBoot.club + '，' + natOv.awards.goldenBoot.goals + ' 球）' : '—') + '；助攻王：' + esc(natOv.awards.assistKing ? natOv.awards.assistKing.name + '（' + natOv.awards.assistKing.assists + ' 次）' : '—') + '；MVP：' + esc(natOv.awards.mvp ? natOv.awards.mvp.name + '（' + natOv.awards.mvp.club + '）' : '—') : '赛季结束后产生金靴、助攻王与赛季 MVP') + '</p></div></div></div>';
    html += '</section>';

    // 退役名宿、第二职业与新老交替
    const retired = s.retiredPlayers || [];
    const alumni = E.getAlumniOverview ? E.getAlumniOverview(s) : { list: retired, counts: {}, total: retired.length, program: false, defs: {} };
    const pathOrder = ['fa_official', 'head_coach', 'youth_coach', 'influencer', 'mcn_ambassador', 'gambling_ambassador', 'fixing_organizer', 'corrupt_broker', 'laundering_host', 'vice_party_organizer', 'doping_supplier', 'enterprise_rep', 'agency_rep'];
    html += '<section class="panel retire-panel alumni-panel"><div class="panel-head"><div><h3>退役名宿、第二职业与新老交替</h3><p>球员随年龄成长、巅峰、下滑并最终退役。退役后，系统会根据能力、自律、粉丝热度、留洋经历、经纪关系与足协转型帮扶情况，将其引向不同职业：足协成员（可能加入主席派/玩家阵营，也可能归属其他派系）、主教练、青训教练、足球网红/解说、网红带货代言、企业代表或经纪人公司代表；若自律差又碰上灰色经纪人、转型帮扶缺位，也可能被地下庄家、娱乐资本与夜场老板拉下水，沦为假球赌球组织者、腐败掮客、娱乐圈洗钱操盘手、色情派对组织者或违禁药物供应者。第二职业会反过来影响教练市场、足协治理、网红生态、企业合作与经纪行业。<b>选错路，可能毁掉一生积累；走对路，则继续为中国足球发光。</b></p></div><span class="faint-tag">累计退役 ' + alumni.total + ' 人 · 转型帮扶 ' + (alumni.program ? '已启动' : '未启动') + '</span></div>';
    html += '<div class="alumni-counts">' + pathOrder.map(function (k) { const def = (alumni.defs && alumni.defs[k]) || { name: k, color: '#666', soft: '#eee', glyph: '退', tone: 'neu' }; const n = (alumni.counts && alumni.counts[k]) || 0; return '<div class="alumni-count ' + (n ? '' : 'is-zero') + ' ' + (def.tone || 'neu') + '" style="--ac:' + def.color + ';--ac-soft:' + def.soft + '"><span>' + esc(def.glyph) + '</span><strong>' + n + '</strong><em>' + esc(def.name) + '</em></div>'; }).join('') + '</div>';
    const _alr = alumni.lastReport || {};
    const _illegalN = (_alr.fixing || 0) + (_alr.broker || 0) + (_alr.laundering || 0) + (_alr.party || 0) + (_alr.doping || 0);
    if (_illegalN > 0) html += '<div class="alumni-illegal-note">' + icon('alert', 14) + ' <span>当前仍在活动的违法失范退役名宿：假球赌球 ' + (_alr.fixing || 0) + ' 人 · 腐败掮客 ' + (_alr.broker || 0) + ' 人 · 洗钱 ' + (_alr.laundering || 0) + ' 人 · 色情派对 ' + (_alr.party || 0) + ' 人 · 违禁药物 ' + (_alr.doping || 0) + ' 人；已查处 ' + (_alr.cracked || 0) + ' 人。加强法治合规、反兴奋剂与转型帮扶可提高查处与转化概率。</span></div>';
    const _offList = alumni.officials || [];
    const _coachList = alumni.coaches || [];
    const _repList = alumni.agencyReps || [];
    html += '<div class="alumni-participation"><div class="alumni-part-head"><strong>退役名宿的持续参与</strong><span>他们不只是名单上的名字：教练会进入市场并被你任命，足协成员按派系参与治理，经纪人会实际影响球员成长与行业生态。</span></div><div class="alumni-part-grid">' +
      '<div class="alumni-part-card"><div class="alumni-part-title"><span class="alumni-part-glyph">帅</span><strong>主教练 / 青训教练</strong><em>' + _coachList.length + ' 人</em></div>' + (_coachList.length ? _coachList.slice(0, 6).map(function (x) { return '<div class="alumni-part-row"><b>' + esc(x.name) + '</b><span>' + esc(x.careerName) + ' · ' + esc(x.org) + '</span></div>'; }).join('') + '<p class="alumni-part-note">可在梯队教练市场按“退役名宿教练”筛选并直接任命；在岗或待命期间，每年为教练水平与青训质量提供小幅加成。</p>' : '<p class="alumni-part-note">暂无退役名宿投身教练岗位。随着老将退役，他们可能进入梯队与国字号教练市场。</p>') + '</div>' +
      '<div class="alumni-part-card"><div class="alumni-part-title"><span class="alumni-part-glyph">协</span><strong>足协派系成员</strong><em>' + _offList.length + ' 人</em></div>' + (_offList.length ? _offList.slice(0, 6).map(function (x) { return '<div class="alumni-part-row"><b>' + esc(x.name) + '</b><span>' + esc(x.role || '足协成员') + (x.factionName ? ' · ' + esc(x.factionName) : '') + '</span></div>'; }).join('') + '<p class="alumni-part-note">计入法治页治理班底与治理能力；每年提升清廉指数、青训质量与教练水平，并为主席派或所属派系积累关系。</p>' : '<p class="alumni-part-note">暂无退役名宿进入足协任职；自律与声望高的名宿更可能进入足协，并归属主席派或其他派系。</p>') + '</div>' +
      '<div class="alumni-part-card"><div class="alumni-part-title"><span class="alumni-part-glyph">纪</span><strong>经纪人公司代表</strong><em>' + _repList.length + ' 人</em></div>' + (_repList.length ? _repList.slice(0, 6).map(function (x) { return '<div class="alumni-part-row"><b>' + esc(x.name) + '</b><span>' + esc(x.role || '经纪人') + ' · ' + esc(x.org) + '</span></div>'; }).join('') + '<p class="alumni-part-note">正规公司的名宿经纪人会提升旗下球员成长与自律、提高行业合规与信任；灰色公司则会放大球员风险，拖累行业口碑。</p>' : '<p class="alumni-part-note">暂无退役名宿成为经纪人；他们加入正规或灰色经纪公司后，会实际影响球员成长与行业生态。</p>') + '</div>' +
      '</div></div>';
    html += '<div class="alumni-action-row">' + actionCard(s, 'alumni_support') + '<div class="alumni-note">' + icon('info', 14) + ' <span>「退役球员转型帮扶计划」启动后，未来退役球员更可能进入足协、教练、青训、解说、企业与正规经纪岗位；每年还会帮助已经误入博彩代言/灰色代言的退役球员转回青训、解说或企业岗位。博彩平台代言人会持续拉低清廉指数与球迷信任，合规收紧后还可能被调查、叫停代言并追责。</span></div></div>';
    if (retired.length) {
      html += '<div class="retire-list alumni-list">' + retired.slice(0, 12).map(function (p) {
        const c = p.career || { path: 'unknown', name: '待转型', glyph: '退', color: '#666', soft: '#eee', org: '', role: '', desc: '', impact: '', note: '', tone: 'neu' };
        const badge = '<span class="alumni-badge ' + (c.tone || 'neu') + '" style="--ac:' + (c.color || '#666') + ';--ac-soft:' + (c.soft || '#eee') + '"><i>' + esc(c.glyph || '退') + '</i>' + esc(c.name) + (c.banned ? ' · 已被叫停/查处' : '') + '</span>';
        return '<div class="retire-row alumni-row"><span class="pos-badge">' + esc(p.pos) + '</span><div class="retire-main"><strong>' + esc(p.name) + '<em>' + p.age + ' 岁 · ' + esc(p.quarterLabel || '') + ' · ' + (p.reason === 'injury' ? '重伤退役' : '年龄退役') + ' · 退役时能力 ' + Math.round(p.ovr) + '</em></strong><span>' + esc(p.club) + ' · ' + esc(E.styleName(p.style)) + '</span>' + (c.org ? '<div class="alumni-org">→ ' + esc(c.role || c.name) + ' · ' + esc(c.org) + (c.factionName ? ' · ' + esc(c.factionName) : '') + '</div>' : '') + '<p class="alumni-desc">' + esc(c.note || c.desc || '') + '</p></div>' + badge + '</div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty-block small"><p>还没有球员退役。随着赛季推进，老将们会陆续迎来告别时刻，新秀也会不断补充进来；退役后他们可能成为足协官员、主教练、青训教练、足球网红、企业代表、经纪人，也可能误入博彩代言等歧途。</p></div>';
    }
    html += '</section>';

    // 名单
    html += '<section class="panel squad-panel"><div class="panel-head"><div><h3>国家队人才池（虚构球员）</h3><p>能力值随年龄、青训质量、留洋与联赛环境变化 · 留洋军团 ' + E.getOverseasSummary(s).count + ' 人 · 球员会老化、下滑、退役，每年有青训与校园新面孔补充</p></div><span class="faint-tag">归化政策也可能带来新面孔</span></div>' +
      '<div class="squad-grid">' + squad.map(function (p) {
        const stCls = (p.status === '留洋') ? 'abroad' : (p.status === '新星' || p.status === '青训晋升') ? 'star' : (p.status === '归化' || p.status === '归化候选') ? 'natural' : 'local';
        return '<article class="player-card"><div class="player-top"><span class="pos-badge">' + esc(p.pos) + '</span><span class="status-tag s-' + stCls + '">' + esc(p.status) + (p.legionStatus ? ' · ' + esc(p.legionStatus) : '') + '</span></div><div class="player-name">' + esc(p.name) + '<span>' + p.age + ' 岁</span></div><div class="player-club">' + esc(p.club) + ' ' + styleBadge(p.style) + '</div><div class="player-ovr"><div><span>能力</span><strong>' + Math.round(p.ovr) + '</strong></div><div><span>潜力</span><strong>' + Math.round(p.potential) + '</strong></div></div><div class="bar mini ' + U.barTone(p.ovr) + '"><i style="width:' + clampPct(p.ovr / 99 * 100) + '%"></i></div><p class="player-note">' + esc(p.note) + '</p></article>';
      }).join('') + '</div></section>';

    html += '<section class="panel"><div class="panel-head"><div><h3>国家队与技术政策</h3><p>技术路线、归化、保障体系与留洋</p></div><button class="link-btn" data-action="goto-domain" data-domain="national">前往政策中心 ' + icon('arrowRight', 13) + '</button></div>' + policyMini(s, 'national') + '</section>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 足球城
   * ============================================================ */
  function statBox(label, value, unit, sub) {
    return '<div class="city-stat"><span class="city-stat-label">' + esc(label) + '</span><div class="city-stat-value">' + value + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</div>' + (sub ? '<span class="city-stat-sub">' + esc(sub) + '</span>' : '') + '</div>';
  }
  function cityPhaseTimeline(phase) {
    const steps = [{ n: '规划选址', d: '1 个阶段' }, { n: '建设施工', d: '2 个阶段' }, { n: '开园运营', d: '持续运营' }, { n: '成熟足球之城', d: '4 阶段 + 达标' }];
    return '<div class="phase-timeline">' + steps.map(function (st, i) {
      const idx = i + 1, cls = phase > idx ? 'done' : phase === idx ? 'active' : '';
      return '<div class="phase-step ' + cls + '"><span class="phase-num">' + (phase > idx ? icon('check', 13) : idx) + '</span><div><strong>' + st.n + '</strong><span>' + st.d + '</span></div></div>' + (i < steps.length - 1 ? '<div class="phase-line ' + (phase > idx ? 'done' : '') + '"></div>' : '');
    }).join('') + '</div>';
  }

  function cityProjectCard(s, c, selected) {
    const def = E.CITY_MAP[c.cityId], mo = E.MODEL_MAP[c.modelId];
    if (!def || !mo) return '';
    const rates = E.getCityRatesFor(s, c);
    const pct = c.phase === 1 ? 25 : c.phase === 2 ? 60 : 100;
    return '<button type="button" class="city-proj-card ' + (selected ? 'selected' : '') + '" data-action="city-select" data-key="' + esc(c.key || c.cityId) + '" style="--city:' + def.color + '">' +
      '<div class="cpc-top"><span class="city-glyph" style="background:' + def.color + '">' + esc(def.glyph) + '</span><div><h4>' + esc(def.name) + ' <em>' + esc(mo.name) + '</em></h4><span>' + esc(def.archetype) + ' · ' + esc(U.phaseName(c.phase)) + '</span></div>' + (selected ? '<span class="sel-mark">' + icon('check', 14) + '</span>' : '') + '</div>' +
      '<div class="cpc-stats">' + (c.phase >= 3
        ? '<span>年税收 <b>' + num(rates.tax, 1) + ' 亿</b></span><span>品质 <b>' + Math.round(c.quality) + '</b></span><span>真实性 <b>' + Math.round(c.authenticity) + '</b></span>'
        : '<span>已投入 <b>' + num(c.invested, 1) + ' 亿</b></span><span>总投资 <b>' + c.totalCost + ' 亿</b></span><span>' + (c.phase === 1 ? '规划 ' + Math.min(1, c.turnsInPhase) + ' / 1' : '建设 ' + Math.min(c.turnsInPhase, 2) + ' / 2') + '</span>') + '</div>' +
      '<div class="cpc-bar"><div class="bar mini ' + U.barTone(c.phase >= 3 ? c.quality : 50 + c.phase * 12) + '"><i style="width:' + pct + '%"></i></div></div></button>';
  }

  function cityDetailPanel(s, c) {
    const def = E.CITY_MAP[c.cityId], mo = E.MODEL_MAP[c.modelId];
    if (!def || !mo) return '';
    const rates = c.lastRates || E.getCityRatesFor(s, c);
    const effBrand = E.getEffBrand(s);
    let html = '';
    html += '<div class="city-head-card" style="--city:' + def.color + '"><div class="city-head-main"><span class="city-glyph big" style="background:' + def.color + '">' + esc(def.glyph) + '</span><div><div class="eyebrow light">' + esc(def.archetype) + ' · ' + esc(mo.name) + '</div><h2>' + esc(def.name) + ' · 足球之城</h2><p>' + esc(mo.desc) + '</p>' + (mo.perk ? '<p class="city-perk">' + icon('star', 13) + ' ' + esc(mo.perk) + '</p>' : '') + '</div></div><div class="city-head-meta"><div><span>项目状态</span><strong>' + esc(U.phaseName(c.phase)) + '</strong></div><div><span>累计投入</span><strong>' + num(c.invested, 1) + ' 亿</strong></div><div><span>项目债务</span><strong class="' + (c.debt > 0 ? 't-warn' : '') + '">' + num(c.debt, 1) + ' 亿</strong></div><div><span>足协分成</span><strong>' + (c.phase >= 3 ? num(rates.fedShare, 2) + ' 亿/半年' : '开园后') + '</strong></div></div></div>';
    html += '<section class="panel phase-panel">' + cityPhaseTimeline(c.phase) + '</section>';

    if (c.phase === 1) {
      const st = E.getBreakGroundState(s, c.key || c.cityId);
      html += '<div class="two-col"><section class="panel build-panel"><div class="panel-head"><div><h3>规划选址阶段</h3><p>项目已完成立项，正在推进选址、环评与用地审批</p></div><span class="status-pill active">规划中</span></div><div class="build-body"><div class="build-progress"><div class="progress-ring">' + (c.turnsInPhase >= 1 ? icon('check', 28) : '1') + '</div><div><strong>' + (c.turnsInPhase >= 1 ? '规划工作已完成，可以开工建设' : '规划工作推进中') + '</strong><p>' + (c.turnsInPhase >= 1 ? '先期工程款 ' + c.startCost + ' 亿元将在开工时支付；完工尾款 ' + c.finishCost + ' 亿元将在建设期结束前支付。' : '推进到下一个半年节点后，规划工作完成，届时可回到本页点击“开工建设”。') + '</p></div></div>' +
        (st.ok || c.turnsInPhase >= 1 ? '<button class="btn btn-primary btn-lg" data-action="city-break-ground" data-id="' + esc(c.key || c.cityId) + '" ' + (st.ok ? '' : 'disabled') + '>' + icon('flag', 16) + ' 开工建设 · ' + c.startCost + ' 亿 / ' + (st.apCost === 0 ? '0（顺势）' : '1') + ' AP</button>' + (!st.ok ? '<div class="lock-reason center">' + icon('lock', 13) + ' ' + esc(st.reason) + '</div>' : '') : '') +
        '</div></section><section class="panel"><div class="panel-head"><div><h3>投资分期</h3><p>已支付 ' + num(c.invested, 1) + ' 亿 / 总计 ' + c.totalCost + ' 亿</p></div></div><div class="cost-steps vertical"><div class="done"><span>规划费</span><strong>' + c.planCost + ' 亿</strong><em>已支付</em></div><div><span>先期工程款</span><strong>' + c.startCost + ' 亿</strong><em>开工时支付</em></div><div><span>完工尾款</span><strong>' + c.finishCost + ' 亿</strong><em>建设完成后支付</em></div></div><div class="table-note">' + icon('info', 13) + ' 当前资金余额 ' + num(s.funds, 1) + ' 亿元，按建设进度支付各项工程款。</div></section></div>';
    } else if (c.phase === 2) {
      const pct = clampPct(c.turnsInPhase / 2 * 100);
      html += '<section class="panel build-panel"><div class="panel-head"><div><h3>建设施工阶段</h3><p>球场、青训营地与社区配套正在施工（每半年推进 1 次，共 2 个半年阶段）</p></div><span class="status-pill active">建设中 ' + Math.min(c.turnsInPhase, 2) + ' / 2</span></div><div class="build-body"><div class="build-progress"><div class="progress-ring">' + Math.min(c.turnsInPhase, 2) + '/2</div><div><strong>' + (c.turnsInPhase >= 1 ? '再推进 1 个半年阶段即可开园' : '建设期共需 2 个半年阶段（4 个季度）') + '</strong><p>完工时需支付尾款 <b>' + c.finishCost + ' 亿元</b>。当前资金余额 ' + num(s.funds, 1) + ' 亿元。</p></div></div><div class="bar big"><i style="width:' + pct + '%"></i></div></div></section>';
      html += '<div class="two-col"><section class="panel"><div class="panel-head"><div><h3>投资台账</h3><p>已支付 ' + num(c.invested, 1) + ' 亿 / 总计 ' + c.totalCost + ' 亿</p></div></div><div class="cost-steps vertical"><div class="done"><span>规划费</span><strong>' + c.planCost + ' 亿</strong><em>已支付</em></div><div class="done"><span>先期工程款</span><strong>' + c.startCost + ' 亿</strong><em>已支付</em></div><div><span>完工尾款</span><strong>' + c.finishCost + ' 亿</strong><em>' + (c.turnsInPhase >= 1 ? '下个半年节点完工时支付' : '建设完成时支付') + '</em></div></div></section><section class="panel"><div class="panel-head"><div><h3>建设期行动</h3><p>可以提前做社区共建，为开园积累民意</p></div></div>' + actionCard(s, 'city_community') + '</section></div>';
    } else {
      const p4 = c.phase >= 4;
      const maturity = [
        { label: '开园运营满 4 个半年阶段', ok: c.opTurns >= 4, text: Math.min(c.opTurns, 4) + ' / 4' },
        { label: '运营品质 ≥ 66', ok: c.quality >= 66, text: Math.round(c.quality) },
        { label: '城市品牌 ≥ 62', ok: effBrand >= 62, text: Math.round(effBrand) },
        { label: '城市真实性 ≥ 45', ok: c.authenticity >= 45, text: Math.round(c.authenticity) }
      ];
      html += '<div class="city-stat-grid">' +
        statBox('年化接待游客', Math.round(rates.tourism), '万人次', p4 ? '成熟期加成 ×1.15' : '当前运营能力折算') +
        statBox('带动就业', num(rates.jobs, 1), '万人', '含直接与间接就业') +
        statBox('年综合税收', num(rates.tax, 1), '亿元', '足协分成 ' + num(rates.fedShare, 2) + ' 亿/半年') +
        statBox('城市品牌指数', Math.round(effBrand), '/100', '基础 ' + Math.round(c.brand) + ' + 政策加成 ' + Math.round(c.brandBoost || 0)) +
        statBox('运营品质', Math.round(c.quality), '/100', '每半年自然衰减 0.6') +
        statBox('城市真实性', Math.round(c.authenticity), '/100', c.authenticity < 42 ? '仍有提升空间' : '本地人仍在使用') +
        '</div>';
      html += '<div class="city-ledger"><span>累计接待游客 <b>' + num(c.tourismTotal, 1) + '</b> 万人次</span><span>累计综合税收 <b>' + num(c.taxTotal, 1) + '</b> 亿元</span><span>已投入 <b>' + num(c.invested, 1) + '</b> 亿元</span><span>累计运营 <b>' + c.opTurns + '</b> 个半年阶段</span></div>';
      if (p4) html += '<div class="alert-banner good">' + icon('star', 16) + '<div><strong>成熟足球之城</strong>：项目通过持续运营考核，城市品牌、游客、就业与税收进入成熟期，并已计入你的任期遗产。</div></div>';
      else html += '<section class="panel maturity-panel"><div class="panel-head"><div><h3>成熟足球之城考核</h3><p>开园满 4 个半年阶段后，满足全部条件即可升级为成熟足球之城</p></div></div><div class="maturity-grid">' + maturity.map(function (x) { return '<div class="maturity-item ' + (x.ok ? 'ok' : '') + '"><span class="m-check">' + (x.ok ? icon('check', 13) : icon('clock', 13)) + '</span><div><strong>' + esc(x.label) + '</strong><span>' + esc(x.text) + '</span></div></div>'; }).join('') + '</div></section>';
      html += '<section class="panel"><div class="panel-head"><div><h3>运营期行动</h3><p>品质、真实性、品牌与财政，取决于你怎么运营它。城市板块每季度首次行动消耗 1 行动点，同板块可顺势推进 3—5 次（各项每季度 1 次）</p></div><span class="faint-tag">本季度城市板块 ' + E.getActionCategoryCap(s, 'city') + ' 次上限</span></div><div class="action-grid">' +
        ['city_community', 'city_youth', 'city_event', 'city_invest', 'city_promo'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>';
    }
    const cityNews = s.news.filter(function (n) { return (n.tag === '足球城' && (n.title.indexOf(def.name) >= 0 || n.summary.indexOf(def.name) >= 0)) || (n.tag === '监督' && (n.title.indexOf(def.name) >= 0 || n.title.indexOf('足球城') >= 0)); }).slice(0, 3);
    if (cityNews.length) html += '<section class="panel"><div class="panel-head"><div><h3>城市舆情 · ' + esc(def.name) + '</h3><p>媒体与本地人如何看待这座足球城</p></div></div><div class="news-list">' + cityNews.map(function (n) { return newsItem(n, { compact: true }); }).join('') + '</div></section>';
    return html;
  }

  function viewCity(s, ui) {
    const cities = E.getCityList(s);
    const maxCount = E.getMaxCityCount(s);
    const selKey = (ui && ui.citySelected) || (cities.length ? (cities[0].key || cities[0].cityId) : null);
    const showPlanning = (ui && ui.cityPlanning) || cities.length === 0;
    const aggRates = E.getCityRates(s);
    let html = '<div class="view view-city">';
    html += pageHead('FOOTBALL CITY', '足球城', '足球城不再只能建一座：可以同时推进多座城市、多种定位——青训基地、赛事文旅、全民足球、大赛之都、校园足球、足球产业……<br>每座城市限一个项目；不同定位有不同投资、收益结构与运营期每半年持续加成。运营比剪彩更重要。', '<div class="head-stat"><span>足球城项目</span><strong>' + cities.length + ' <small>/ ' + maxCount + ' 座</small></strong></div><div class="head-stat"><span>年综合税收</span><strong>' + num(aggRates.tax, 1) + ' <small>亿</small></strong></div>');
    if (cities.length) {
      html += '<div class="city-proj-grid">' + cities.map(function (c) { return cityProjectCard(s, c, selKey === (c.key || c.cityId)); }).join('') + '</div>';
      html += '<div class="city-add-bar"><span>可同时推进 <b>' + maxCount + '</b> 座足球城（默认 2 座；实施「全国足球重点城市」或「体育产业招商与企业投资」Lv.2 可扩建至最多 5 座）· 每座城市限一个项目</span>' + (cities.length < maxCount ? '<button class="btn btn-sm btn-primary" data-action="' + (showPlanning ? 'close-city-planning' : 'open-city-planning') + '">' + (showPlanning ? '收起立项面板' : icon('flag', 14) + ' 启动新足球城（' + cities.length + ' / ' + maxCount + '）') + '</button>' : '<span class="faint-tag">已达当前上限</span>') + '</div>';
    }
    if (showPlanning) {
      const draft = (ui && ui.cityDraft) || {};
      const used = {}; cities.forEach(function (c) { used[c.cityId] = 1; });
      const availCities = D.CITIES.filter(function (d) { return !used[d.id]; });
      const pv = draft.cityId && draft.modelId ? E.previewCity(s, draft.cityId, draft.modelId) : null;
      html += '<div class="city-intro"><div class="city-intro-main">' + icon('city', 22) + '<div><strong>' + (cities.length ? '再建一座足球城：让不同定位互补' : '第一座足球城：这是一项政绩工程，也是一次城市发展实验') + '</strong><p>选址决定成本与流量结构，定位决定投资与运营期加成。启动规划消耗 1 行动点与规划费，按建设节奏稳步推进即可。</p></div></div><div class="city-intro-tags"><span>规划 1 个半年阶段</span><span>建设 2 个半年阶段</span><span>运营与成熟</span><span>6 种定位</span><span>长期运营回报</span></div></div>';
      if (cities.length >= maxCount) {
        html += '<div class="alert-banner warn">' + icon('alert', 16) + '<div><strong>当前足球城数量已达上限（' + maxCount + ' 座）</strong>：实施「全国足球重点城市」或「体育产业招商与企业投资」Lv.2 后可继续扩建（最多 5 座）。</div></div>';
      }
      html += '<section class="panel city-select-panel"><div class="panel-head"><div><h3><span class="step-num">1</span> 选择城市</h3><p>已建足球城的城市不可重复选择；不同城市有不同资源禀赋</p></div></div>' + (availCities.length ? '<div class="city-grid">' + availCities.map(function (d) {
        const sel = draft.cityId === d.id;
        return '<button type="button" class="city-card ' + (sel ? 'selected' : '') + '" data-action="city-pick" data-id="' + d.id + '" style="--city:' + d.color + '"><div class="city-card-top"><span class="city-glyph" style="background:' + d.color + '">' + esc(d.glyph) + '</span><div><h4>' + esc(d.name) + '</h4><span>' + esc(d.archetype) + '</span></div>' + (sel ? '<span class="sel-mark">' + icon('check', 14) + '</span>' : '') + '</div><p>' + esc(d.desc) + '</p><div class="city-traits">' + d.traits.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div><div class="city-mods"><span>文旅 ×' + d.tourismMod + '</span><span>就业 ×' + d.jobsMod + '</span><span>税收 ×' + d.taxMod + '</span><span>成本 ×' + d.costMod + '</span></div><div class="city-onselect"><em>启动后</em>' + fxFromEffects(d.onSelect || {}) + '</div></button>';
      }).join('') + '</div>' : '<div class="empty-block small"><p>所有候选城市都已启动足球城项目。</p></div>') + '</section>';
      html += '<section class="panel city-select-panel"><div class="panel-head"><div><h3><span class="step-num">2</span> 选择项目定位</h3><p>6 种足球城类型：青训基地型、赛事文旅型、全民足球型、大赛之都型、校园足球型、足球产业型</p></div></div><div class="model-grid">' + D.CITY_MODELS.map(function (mo) {
        const sel = draft.modelId === mo.id;
        const cost = draft.cityId ? Math.round(mo.baseCost * E.CITY_MAP[draft.cityId].costMod * 2) / 2 : mo.baseCost;
        return '<button type="button" class="model-card ' + (sel ? 'selected' : '') + '" data-action="model-pick" data-id="' + mo.id + '"><div class="model-top"><span class="model-glyph">' + esc(mo.glyph) + '</span><div><h4>' + esc(mo.name) + '</h4><span>' + esc(mo.tag) + '</span></div>' + (sel ? '<span class="sel-mark">' + icon('check', 14) + '</span>' : '') + '</div><p>' + esc(mo.desc) + '</p><div class="model-stats"><div><span>基础年游客</span><strong>' + mo.baseTourism + ' 万</strong></div><div><span>基础年就业</span><strong>' + mo.baseJobs + ' 万</strong></div><div><span>基础年税收</span><strong>' + mo.baseTax + ' 亿</strong></div><div><span>总投资' + (draft.cityId ? '（含城市系数）' : '') + '</span><strong>' + cost + ' 亿</strong></div></div>' + (mo.perk ? '<div class="model-perk">' + icon('star', 12) + ' ' + esc(mo.perk) + '</div>' : '') + '</button>';
      }).join('') + '</div></section>';
      html += '<section class="panel city-preview-panel"><div class="panel-head"><div><h3><span class="step-num">3</span> 立项推演</h3><p>选好城市与定位后，这里会给出投资分期、开园预估与运营期加成</p></div></div>';
      if (pv) {
        const chk = E.getCityStartState(s, draft.cityId, draft.modelId);
        html += '<div class="preview-grid"><div class="preview-main"><div class="preview-title"><span class="city-glyph" style="background:' + pv.def.color + '">' + esc(pv.def.glyph) + '</span><div><h4>' + esc(pv.def.name) + ' · ' + esc(pv.model.name) + '</h4><p>' + esc(pv.def.archetype) + ' · 总投资约 ' + pv.costs.total + ' 亿元</p></div></div>' +
          '<div class="cost-steps"><div><span>规划费（现在支付）</span><strong>' + pv.costs.plan + ' 亿</strong><em>1 个半年阶段</em></div><div><span>先期工程款（开工支付）</span><strong>' + pv.costs.start + ' 亿</strong><em>开工时</em></div><div><span>完工尾款（开园前支付）</span><strong>' + pv.costs.finish + ' 亿</strong><em>建设 2 个半年阶段</em></div></div>' +
          '<div class="preview-forecast"><h5>开园首年预估（未计运营行动与政策系数）</h5><div class="forecast-row">' + statBox('年化游客', Math.round(pv.forecast.tourism), '万人次', '文旅系数 ×1.00') + statBox('带动就业', pv.forecast.jobs.toFixed(1), '万人', '就业系数 ×1.00') + statBox('年综合税收', pv.forecast.tax.toFixed(1), '亿元', '税收系数 ×1.00') + statBox('城市品牌', Math.round(pv.initial.brand), '/100', '随运营与传播变化') + '</div></div>' +
          (pv.perk ? '<div class="preview-perk">' + icon('star', 14) + ' <b>运营期持续加成：</b>' + esc(pv.perk) + '</div>' : '') +
          '<div class="preview-initial"><span>初始运营品质 <b>' + Math.round(pv.initial.quality) + '</b></span><span>城市真实性 <b>' + Math.round(pv.initial.authenticity) + '</b></span><span>需 4 个运营半年阶段 + 品质/品牌/真实性达标才能成熟</span></div>' +
          '</div><div class="preview-side"><div class="risk-box"><h5>' + icon('star', 15) + ' 运营建议</h5><p>持续做好社区共建、青训营地与赛事活动，让球场真正融入市民生活，项目会逐步走向成熟与长期回报。</p></div><button class="btn btn-primary btn-block btn-lg" data-action="request-city-start" ' + (chk.ok ? '' : 'disabled') + '>' + icon('flag', 16) + ' 启动规划 · ' + pv.costs.plan + ' 亿 / ' + (chk.apCost === 0 ? '0（顺势）' : '1 AP') + '</button>' + (!chk.ok ? '<div class="lock-reason center">' + icon('lock', 13) + ' ' + esc(chk.reason) + '</div>' : '<div class="mini-note center">规划 1 个半年阶段后方可开工建设 · 当前项目 ' + cities.length + ' / ' + maxCount + ' 座</div>') + '</div></div>';
      } else {
        html += '<div class="empty-block">' + icon('mapPin', 26) + '<p>先在上方选择一座城市和一种项目定位，<br>这里会显示投资分期、开园首年预估与运营期加成。</p></div>';
      }
      html += '</section>';
      if (cities.length) html += '<div class="city-plan-foot"><button class="btn btn-outline" data-action="close-city-planning">收起立项面板</button></div>';
      html += '</div>';
      return html;
    }
    const c = E.getCityByKey(s, selKey) || cities[0];
    if (c) html += cityDetailPanel(s, c);
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 舆情监督
   * ============================================================ */
  function viewMedia(s, ui) {
    const m = s.metrics, filter = ui.mediaFilter || 'all';
    const selfNews = s.news.filter(function (n) { return n.source === 'self'; }).slice(0, 5);
    const isWatch = function (n) { return n.tag === '监督' || (n.source === 'self' && n.tone === 'neg') || n.tag === '调查' || (n.tag === '评论' && n.tone === 'neg'); };
    const filtered = s.news.filter(function (n) {
      if (filter === 'all') return true; if (filter === 'official') return n.source === 'official'; if (filter === 'pro') return n.source === 'pro'; if (filter === 'self') return n.source === 'self'; if (filter === 'watch') return isWatch(n); return true;
    }).slice(0, 28);
    const counts = { all: s.news.length, official: s.news.filter(function (n) { return n.source === 'official'; }).length, pro: s.news.filter(function (n) { return n.source === 'pro'; }).length, self: s.news.filter(function (n) { return n.source === 'self'; }).length, watch: s.news.filter(isWatch).length };
    const tabs = [['all', '全部'], ['official', '官方媒体'], ['pro', '专业体育'], ['self', '自媒体'], ['watch', '监督调查']];

    let html = '<div class="view view-media">';
    html += pageHead('MEDIA & OVERSIGHT', '舆情监督', '官方媒体定调，专业媒体拆解，自媒体放大情绪也提供线索。<br>以透明与沟通回应舆论，用扎实的工作赢得各方认可。', '<div class="head-stat"><span>官方媒体评价</span><strong>' + Math.round(m.mediaOfficial) + ' <small>/100</small></strong></div><div class="head-stat"><span>自媒体口碑</span><strong>' + Math.round(m.mediaSelf) + ' <small>/100</small></strong></div>');

    html += '<div class="media-top">' +
      '<div class="media-scores">' +
      '<div class="media-score-card"><span class="eyebrow">官方媒体评价</span><div class="score-line"><strong>' + Math.round(m.mediaOfficial) + '</strong><span>/ 100</span></div><div class="bar ' + U.barTone(m.mediaOfficial) + '"><i style="width:' + clampPct(m.mediaOfficial) + '%"></i></div><p>受清廉指数、政治资本、国家队成绩与体教融合影响。</p></div>' +
      '<div class="media-score-card"><span class="eyebrow">自媒体与球迷口碑</span><div class="score-line"><strong>' + Math.round(m.mediaSelf) + '</strong><span>/ 100</span></div><div class="bar ' + U.barTone(m.mediaSelf) + '"><i style="width:' + clampPct(m.mediaSelf) + '%"></i></div><p>受球迷信任、联赛健康、国家队成绩与丑闻影响，波动更大。</p></div>' +
      '<div class="media-score-card"><span class="eyebrow">球迷信任</span><div class="score-line"><strong>' + Math.round(m.fanTrust) + '</strong><span>/ 100</span></div><div class="bar ' + U.barTone(m.fanTrust) + '"><i style="width:' + clampPct(m.fanTrust) + '%"></i></div><p>最终由成绩、清廉与联赛体验共同决定，不只是“公关”的结果。</p></div>' +
      '</div>' +
      '<div class="hot-list-card panel"><div class="panel-head"><div><h3>自媒体热搜</h3><p>球迷社区正在讨论的话题</p></div></div>' + (selfNews.length ? '<div class="hot-list">' + selfNews.map(function (n, i) {
        return '<div class="hot-row"><span class="hot-rank ' + (i === 0 ? 'top' : '') + '">' + (i + 1) + '</span><div><strong>' + esc(n.title.length > 26 ? n.title.slice(0, 26) + '…' : n.title) + '</strong><span>' + esc(n.tag || '热议') + ' · ' + U.timeLabel(n.turn) + '</span></div><span class="hot-heat">' + (98 - i * 11) + '</span></div>';
      }).join('') + '</div>' : '<div class="empty-block small"><p>暂无热搜话题。</p></div>') + '</div>' +
      '</div>';

    // 派系舆论施压
    const mp = E.getMediaPressureOverview(s);
    html += '<section class="panel pressure-panel"><div class="panel-head"><div><h3>派系舆论施压（官方媒体 + 自媒体）</h3><p>当政策或行动触动某个派系的利益时，该派系会动用官方媒体与自媒体持续施压（通常 2—3 个季度）。主席新闻发布会可化解全部施压；体教联席会议、俱乐部恳谈会、公开审计、廉政约谈、球迷开放日等行动可化解对应派系。</p></div><span class="faint-tag">' + (mp.count ? mp.count + ' 起进行中' : '暂无施压') + '</span></div>' +
      (mp.active.length ? '<div class="pressure-list">' + mp.active.map(function (c) {
        return '<div class="pressure-row sev-' + c.severity + '"><span class="pressure-glyph">' + esc(c.glyph) + '</span><div class="pressure-main"><strong>' + esc(c.factionName) + ' · ' + esc(c.headline) + '</strong><span>针对：' + esc(c.label) + ' · 剩余 ' + c.ttl + ' 个季度 · 渠道：' + esc(c.outletNames.join(' / ')) + '</span></div><span class="pressure-sev">强度 ' + c.severity + '</span></div>';
      }).join('') + '</div>' : '<div class="empty-block small"><p>目前没有派系发动媒体施压。推动改革时如果触动派系核心利益，官媒与自媒体上很快就会出现反对声浪。</p></div>') +
      (mp.log.length ? '<div class="pressure-log"><span>近期记录</span>' + mp.log.slice(0, 4).map(function (l) { return '<em>' + esc(l.factionName) + ' · ' + esc(l.label) + ' · ' + esc(l.outcome) + '</em>'; }).join('') + '</div>' : '') +
      '</section>';

    // 足球网红与意见领袖
    const infOv = E.getInfluencerOverview(s);
    html += '<section class="panel influencer-panel"><div class="panel-head"><div><h3>足球网红与意见领袖</h3><p>他们不是“敌人”：大多真心爱国足、希望中国足球进步，只是表达方式不同——战术科普、青训探营、球迷情怀、娱乐整活、监督打假，也有人把镜头对准低龄赛事与民间青训。谁在踏实做事、谁在借流量圈钱、谁在带节奏，没有标签可看；需要你多听其言、观其行，自己判断。</p></div><div class="inf-stats"><span>全网热度 <b>' + Math.round(infOv.heat) + '</b>/100</span><span>覆盖粉丝 <b>' + num(infOv.totalFollowers, 0) + '</b> 万</span><span>已发声 <b>' + infOv.totalPosts + '</b> 条</span></div></div>' +
      '<div class="inf-roster">' + infOv.roster.map(function (x) {
        return '<div class="inf-chip" style="--ic:' + x.color + ';--ics:' + x.soft + '"><span class="inf-glyph">' + esc(x.glyph) + '</span><div><strong>' + esc(x.name) + '</strong><span>' + esc(x.platform) + ' · ' + x.followers + ' 万 · ' + esc(x.type) + '</span></div></div>';
      }).join('') + '</div>' +
      (infOv.posts.length ? '<div class="inf-feed">' + infOv.posts.slice(0, 8).map(function (p) {
        return '<article class="inf-post tone-' + p.tone + '" style="--ic:' + p.color + ';--ics:' + p.soft + '"><div class="inf-post-head"><span class="inf-avatar">' + esc(p.glyph) + '</span><div><strong>' + esc(p.name) + '</strong><span>' + esc(p.platform) + ' · ' + p.followers + ' 万粉丝 · ' + esc(p.type) + '</span></div><span class="inf-tone ' + p.tone + '">' + (p.tone === 'pos' ? '建设性' : p.tone === 'neg' ? '批评' : '讨论') + '</span></div><p>' + esc(p.text) + '</p><div class="inf-post-foot"><span>' + (p.topic ? '#' + esc(p.topic) + ' ' : '') + esc(p.timeLabel || '') + '</span><em>传播指数 ' + Math.round(p.reach / 10) + '</em></div></article>';
      }).join('') + '</div>' : '<div class="empty-block small"><p>还没有网红发声。推动政策、任免主教练、签下企业合作或打完比赛后，他们会来参与讨论。</p></div>') +
      '</section>';

    html += '<section class="panel action-panel"><div class="panel-head"><div><h3>主席行动 · 与舆论打交道</h3><p>舆论板块每季度首次行动消耗 1 行动点，同板块顺势推进不额外扣点（本板块上限 3—5 次）；新闻发布会可化解全部派系施压</p></div></div><div class="action-grid three">' + ['press_conference', 'fan_open_day', 'audit_release'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>';

    html += '<section class="panel feed-panel"><div class="panel-head"><div><h3>媒体监督台</h3><p>共 ' + s.news.length + ' 条报道 · 按时间倒序</p></div></div>' +
      '<div class="feed-tabs">' + tabs.map(function (t) { return '<button type="button" class="filter-pill ' + (filter === t[0] ? 'active' : '') + '" data-action="media-filter" data-filter="' + t[0] + '">' + t[1] + ' <em>' + counts[t[0]] + '</em></button>'; }).join('') + '</div>' +
      '<div class="feed-list">' + (filtered.length ? filtered.map(function (n) { return newsItem(n); }).join('') : '<div class="empty-block"><p>这个分类下暂时没有报道。</p></div>') + '</div></section>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 治理与派系
   * ============================================================ */
  function privateEmailPanel(s) {
    const ov = E.getEmailOverview(s);
    const compose = E.getPrivateEmailComposeOptions ? E.getPrivateEmailComposeOptions(s) : [];
    let html = '<section class="panel mail-panel" id="mail-section"><div class="panel-head"><div><h3>私人邮件</h3><p>有些话不方便在公开场合说，有些关系也不适合摆在台面上。私人邮件可以直接回复，也可以主动给地方足协、追风少年或派系前辈写信拉近信任；邮件里谈的多是“如何帮助中国足球”，但回复会悄悄影响各方关系、资源与后续局面。</p></div><div class="mail-head-right"><span class="mail-unread ' + (ov.unread ? 'has-unread' : '') + '">未读 ' + ov.unread + ' / ' + ov.total + '</span><button type="button" class="btn btn-sm btn-dark" data-action="open-emails">打开私人邮箱 ' + icon('message', 13) + '</button></div></div>';
    html += '<div class="mail-compose-row">' + compose.map(function (o) { return '<button type="button" class="mail-compose-btn" data-action="compose-email" data-kind="' + o.kind + '" data-target="' + (o.target || '') + '"' + (o.available ? '' : ' disabled') + '><strong>' + esc(o.label) + '</strong><span>' + esc(o.available ? o.desc : (o.reason || o.desc)) + '</span></button>'; }).join('') + '</div>';
    if (ov.items.length) {
      html += '<div class="mail-recent">' + ov.items.slice(0, 3).map(function (m) { return '<button type="button" class="mail-recent-row ' + (m.handled ? '' : 'is-unread') + '" data-action="open-emails"><span class="mail-recent-glyph" style="background:' + m.fromColor + '">' + esc(m.fromGlyph) + '</span><div><strong>' + esc(m.subject) + '</strong><em>' + esc(m.fromName) + ' · ' + esc(m.fromRole) + ' · ' + (m.handled ? '已回复' : '待回复') + '</em></div></button>'; }).join('') + '</div>';
    } else {
      html += '<div class="empty-block small"><p>暂时没有来信。推进阶段、处理追风少年相关事件或全运会之后，可能会收到私人邮件。</p></div>';
    }
    html += '<div class="table-note">' + icon('info', 13) + ' 私人邮件不会出现在公开新闻里；是否接受私下往来、如何回复，由你决定。给地方足协、追风老李或派系前辈写信均为每季度一次。</div></section>';
    return html;
  }

  function viewGovernance(s) {
    const m = s.metrics, risk = s.risk;
    const facs = D.FACTION_IDS.map(function (id) { return { def: D.FACTIONS[id], v: s.factions[id] }; }).sort(function (a, b) { return a.v - b.v; });
    const minF = facs[0];
    const warnings = facs.filter(function (f) { return f.v <= 27; });
    const recent = s.events.log.slice(0, 5);
    const invChance = risk >= 75 ? Math.round((risk - 65)) : 0;
    const resistNow = E.getFactionResistance(s);
    const FACTION_IMPACT = [
      { id: 'bureau', friction: '国字号集训与行政审批“慢半拍”：男足备战效率下降、政治资本被消耗', help: '行政流程与国字号保障协调更顺' },
      { id: 'edu', friction: '校园足球与学籍协调遇阻：校园覆盖、青训质量与体教融合增长放缓', help: '校园足球与升学通道推进更顺' },
      { id: 'local', friction: '地方承办与配套配合降温：足球城品牌与城市落地推进受阻', help: '城市项目与地方配套更容易落地' },
      { id: 'capital', friction: '俱乐部与投资人不配合：商业价值与联赛健康增长放缓', help: '招商、赞助与俱乐部协同更积极' },
      { id: 'grassroots', friction: '基层青训与足校消极应付：青训人口、青训质量与教练水平提升变慢', help: '基层选材、青训与社会足球铺得更开' },
      { id: 'media', friction: '官媒与自媒体持续质疑：官媒评价、自媒体口碑与政治资本被拉低', help: '舆论环境更友好，改革更容易被理解' },
      { id: 'players', friction: '球员与教练对前景不安：球员关系与国家队状态受到牵动', help: '更衣室与教练组更愿意配合改革' }
    ];
    let html = '<div class="view view-governance">';
    html += pageHead('GOVERNANCE & FACTIONS', '治理与派系', '七个派系各有利益与底线：多沟通、拿出扎实成绩，才能让改革走得更稳。<br>各派系的信任与支持，是你推进改革的重要基础。', '<div class="head-stat"><span>政治资本</span><strong>' + Math.round(s.political) + ' <small>/100</small></strong></div><div class="head-stat"><span>最低派系关系</span><strong class="' + (minF.v < 28 ? 'neg' : '') + '">' + Math.round(minF.v) + ' <small>' + esc(minF.def.short) + '</small></strong></div>');
    const lfGov = E.getLocalFAOverview(s);
    html += '<div class="localfa-gov-banner"><span class="lgb-glyph">地</span><div><strong>地方足协：按球风分化的地方派系</strong><span>12 家重点地方足协平均关系 <b>' + lfGov.avgRelation.toFixed(1) + '</b> · 配合良好 ' + lfGov.highList.length + ' 家 · 消极观望 ' + lfGov.lowList.length + ' 家。地方足协按传控、身体冲击、高位压迫等球风分化，各地球风会影响青训方式与政策偏好；关系不足时不少政策会在地方执行环节被拖慢。<button type="button" class="link-btn" data-action="switch-tab" data-tab="localfa">前往地方足协 ' + icon('arrowRight', 12) + '</button></span></div></div>';
    html += privateEmailPanel(s);

    const avgFaction = Math.round(D.FACTION_IDS.reduce(function (a, f) { return a + (s.factions[f] || 0); }, 0) / D.FACTION_IDS.length);
    html += '<div class="gov-top">' +
      '<div class="gov-left">' +
      '<section class="panel"><div class="panel-head"><div><h3>治理与沟通</h3><p>公开账本、主动沟通派系，用透明与诚意换取信任与合作</p></div></div>' +
      '<div class="risk-numbers"><div><span>清廉指数</span><strong>' + Math.round(m.integrity) + '</strong></div><div><span>政治资本</span><strong>' + Math.round(s.political) + '</strong></div><div><span>派系平均关系</span><strong>' + avgFaction + '</strong></div><div><span>球迷信任</span><strong>' + Math.round(m.fanTrust) + '</strong></div></div>' +
      '<div class="table-note">' + icon('info', 13) + ' 多与各派系沟通、拿出扎实成绩、把账本摊在阳光下，改革就能得到更多理解与支持。</div>' +
      '</section>' +
      '<section class="panel action-panel"><div class="panel-head"><div><h3>治理行动</h3><p>主动沟通派系、公开账本，换取信任与配合</p></div></div><div class="action-grid one">' + ['audit_release', 'discipline_talk'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>' +
      '</div>';

    html += '<div class="two-col gov-lower">' +
      '<section class="panel factions-panel"><div class="panel-head"><div><h3>派系温度</h3><p>从低到高排列 · 50 为中性线</p></div></div><div class="faction-list">' +
      facs.map(function (f) {
        const st = U.factionStatus(f.v);
        return '<div class="faction-row ' + (f.v < 28 ? 'is-crisis' : '') + '"><span class="faction-glyph" style="background:' + (f.v < 28 ? '#F6E8E4' : '#EFEBE0') + ';color:' + (f.v < 28 ? '#9A3B2F' : '#14231D') + '">' + esc(f.def.glyph) + '</span><div class="faction-main"><div class="faction-top"><strong>' + esc(f.def.name) + '</strong><span class="faction-status ' + st.tone + '">' + st.text + ' ' + Math.round(f.v) + '</span></div><div class="faction-bar-wrap"><div class="faction-bar"><i class="' + st.tone + '" style="width:' + clampPct(f.v) + '%"></i></div><span class="faction-mark m50" title="中性线 50"></span></div><p>' + esc(f.def.desc) + '</p></div></div>';
      }).join('') + '</div></section>' +
      '<div class="gov-side">' +
      '<section class="panel faction-impact-panel"><div class="panel-head"><div><h3>派系施压的实际影响</h3><p>关系低于警戒线（普通难度 46、困难 50、试用 34）时，不只是媒体发声：该派系会在自己掌管的环节产生实际摩擦，同时让所有政策落地效果按比例打折、政治资本与媒体口碑被消耗；关系回到线以上，摩擦才会停止。当前正在消极执行：<b>' + esc(resistNow.names.length ? resistNow.names.join('、') : '无') + '</b></p></div></div><div class="faction-impact-grid">' + FACTION_IMPACT.map(function (x) {
        const on = resistNow.dissenting.indexOf(x.id) >= 0;
        const def = D.FACTIONS[x.id] || { name: x.id, glyph: '?' };
        return '<div class="faction-impact ' + (on ? 'is-active' : '') + '"><div class="fi-head"><span class="fi-glyph">' + esc(def.glyph) + '</span><strong>' + esc(def.name) + '</strong><em class="' + (on ? 'neg' : 'pos') + '">' + (on ? '正在摩擦' : '沟通顺畅') + '</em></div><p><b>关系偏低时：</b>' + esc(x.friction) + '</p><p class="fi-help"><b>关系良好时：</b>' + esc(x.help) + '</p></div>';
      }).join('') + '</div>' +
      (resistNow.factionEffects && resistNow.factionEffects.length ? '<div class="pressure-log"><span>本阶段正在发生的具体摩擦</span>' + resistNow.factionEffects.map(function (e) { return '<em>' + esc(e.name) + '：' + esc(e.effect) + '</em>'; }).join('') + '</div>' : '') +
      '</section>' +
      '<section class="panel"><div class="panel-head"><div><h3>近期决策档案</h3><p>事件处理记录</p></div></div>' +
      (recent.length ? '<div class="event-log-list">' + recent.map(function (e) { return '<div class="event-log-row"><span class="event-log-time">' + U.timeLabel(e.turn, e.quarter) + '</span><div><strong>' + esc(e.title) + '</strong><span>' + esc(e.category) + ' · 你的选择：' + esc(e.choice) + '</span></div></div>'; }).join('') + '</div>' : '<div class="empty-block small"><p>还没有事件处理记录。</p></div>') +
      '<div class="pressure-log">' + (function () { const mp2 = E.getMediaPressureOverview(s); return mp2.count ? '<span>当前媒体施压</span>' + mp2.active.slice(0, 4).map(function (c) { return '<em>' + esc(c.factionName) + ' · 强度 ' + c.severity + ' · 剩 ' + c.ttl + ' 季度</em>'; }).join('') : ''; })() + '</div>' +
      '</section>' +
      '<section class="panel"><div class="panel-head"><div><h3>治理政策</h3><p>反腐、裁判与球员保障</p></div><button class="link-btn" data-action="goto-domain" data-domain="governance">前往政策中心 ' + icon('arrowRight', 13) + '</button></div>' + policyMini(s, 'governance') + '</section>' +
      '</div></div>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 地方足协（按球风分化的地方派系）
   * ============================================================ */
  function viewLocalFA(s) {
    const ov = E.getLocalFAOverview(s);
    const avg = ov.avgRelation;
    const modAll = E.getLocalFAPolicyModifier(s, null);
    const yhRel = E.getYouthHypeLocalFARelation(s);
    const sorted = ov.list.slice().sort(function (a, b) { return b.relation - a.relation; });
    const tierLabel = avg < 38 ? '地方配合度低' : avg < 46 ? '地方配合偏弱' : avg < 56 ? '地方配合平稳' : '地方配合良好';
    let html = '<div class="view view-localfa">';
    html += pageHead('LOCAL ASSOCIATIONS', '地方足协', '你是中国足协主席，能定方向、发政策，但不能保证政策自动“上传下达”。各地方足协会员协会才是青训、体教与社会足球落地的执行者：各地球风不同（传控、身体冲击、高位压迫、防守反击、边路速度……），地方政策偏好与青训培养方式也带着各自风格。地方足协既是你可以依靠的改革盟友，也是不能冷落的关键合作方：关系好，可借球风匹配与共建试点加速政策；关系差，青训落地、赛事组织与场地协调都会“慢半拍”，让不少政策推进不顺。', '<div class="head-stat"><span>地方足协平均关系</span><strong class="' + (avg < 46 ? 'neg' : avg >= 56 ? 'pos' : '') + '">' + avg.toFixed(1) + ' <small>/100</small></strong></div><div class="head-stat"><span>积极配合</span><strong>' + ov.highList.length + ' <small>/ ' + ov.list.length + ' 家</small></strong></div>');
    if (ov.coopSuspicious) {
      html += '<div class="localfa-suspicion">' + icon('alert', 14) + ' <span><b>商业青训合作观察期：</b>地方足协对你与追风少年的合作共建持怀疑与保留态度（剩余 ' + ov.coopSuspicionLeft + ' 个阶段）。期间地方配合度与政策落地额外打折，关系目标下降；等观察期结束或合作拿出稳定成果后才会缓和。</span></div>';
    }

    html += '<div class="localfa-top">' +
      '<section class="panel localfa-summary"><div class="panel-head"><div><h3>地方配合度：改革能不能推得动，地方很关键</h3><p>政策不是发完文件就结束：青训与体教、县域社会足球等政策高度依赖地方足协执行，青训/体教/地方足球政策的“地方落地权重”更高，关系不足时成功率与效果会被明显压缩；不同球风的地方足协还会对匹配政策积极响应。</p></div><span class="localfa-verdict ' + (avg < 46 ? 'is-warn' : avg >= 56 ? 'is-on' : '') + '">' + esc(tierLabel) + '</span></div>' +
      '<div class="localfa-stats">' +
        '<div><span>平均关系</span><strong>' + avg.toFixed(1) + '</strong><em>低于 46 会拖慢政策</em></div>' +
        '<div><span>配合良好（≥56）</span><strong>' + ov.highList.length + ' <small>家</small></strong><em>提供成功率与效果加成</em></div>' +
        '<div><span>消极观望（&lt;38）</span><strong class="' + (ov.lowList.length ? 'neg' : '') + '">' + ov.lowList.length + ' <small>家</small></strong><em>拖慢执行、拉低效果</em></div>' +
        '<div><span>共建试点</span><strong>' + ov.pilotList.length + ' <small>/ 3 加分位</small></strong><em>匹配政策额外 +2% / +3%</em></div>' +
      '</div>' +
      '<div class="localfa-rule">' + icon('info', 13) + ' <span>当前地方足协总体修正：成功率 <b class="' + (modAll.chanceDelta < 0 ? 'neg' : modAll.chanceDelta > 0 ? 'pos' : '') + '">' + (modAll.chanceDelta > 0 ? '+' : '') + Math.round(modAll.chanceDelta * 100) + '%</b>，政策效果 <b>×' + modAll.effectMul.toFixed(2) + '</b>。平均关系低于 46 时成功率最多 -33%、效果最低约 ×0.60（青训/体教/地方足球政策另有 ×1.4—1.5 的落地权重）；高于 56 时转为正加成。关系长期不维护会缓慢下滑。</span></div>' +
      '<div class="localfa-coop-rel">' + icon('users', 13) + ' <span><b>民间商业青训 × 地方足协关系：</b><b class="' + (yhRel.value < 35 ? 'neg' : yhRel.value >= 55 ? 'pos' : '') + '">' + Math.round(yhRel.value) + ' / 100</b> · ' + esc(yhRel.label) + (yhRel.suspicious ? ' · 合作观察期剩余 ' + yhRel.suspicionLeft + ' 个阶段' : '') + '。该关系影响青训/体教政策落地与民间青训合作阻力，可在青训页「民间商业青训体系」面板通过对话会改善。</span></div>' +
      '</section>' +
      '<div class="localfa-actions-col">' +
      '<section class="panel"><div class="panel-head"><div><h3>地方足协沟通与支持行动</h3><p>主动沟通、走访与专项拨款，是维持地方配合度最直接的方式</p></div></div><div class="action-grid one">' + actionCard(s, 'local_fa_consult') + actionCard(s, 'local_fa_tour') + actionCard(s, 'local_fa_grant') + '</div>' +
      '<div class="table-note">' + icon('info', 13) + ' 也可到 <button type="button" class="link-btn" data-action="switch-tab" data-tab="law">法治与监督</button> 推进「地方足协会员协会改革」，或到 <button type="button" class="link-btn" data-action="switch-tab" data-tab="governance">治理与派系</button> 沟通地方实干派。</div></section>' +
      '</div></div>';

    // 全运会足球赛：地方足协球风与青训成果的四年大考
    const ng = E.getNationalGamesInfo(s);
    html += '<section class="panel lf-games-panel"><div class="panel-head"><div><h3>全运会足球赛：地方足协球风与青训的四年大考</h3><p>全运会每 4 年一届，是检验各地足协青训成果与战术体系风格最直接的舞台。各地方足协的表现由青训基础、与足协关系、球风、你落实的相关政策、专项拨款与共建试点共同决定；成绩达标的地方足协会延续并强化现有球风，成绩不佳的协会则会在赛后考虑更换战术体系风格。本届备战支持：<b>' + ng.support + ' / 60</b>（「地方青训与全运会专项拨款」+10，走访 +3，联席会议 +1；青训/体教/地方足球政策等级也会提升表现）。</p></div><span class="lf-games-next">' + esc(ng.nextLabel) + ' · 剩余 ' + ng.turnsLeft + ' 个阶段</span></div>';
    if (ng.last) {
      const lg = ng.last;
      html += '<div class="lf-games-report"><div class="lf-games-head"><strong>' + lg.year + ' 年全运会足球赛结果</strong><span>平均表现分 ' + lg.avgScore + ' · 当届技术方向「' + esc(lg.directionName) + '」 · 专项支持 ' + lg.support + '</span></div><div class="lf-games-list">' + lg.ranking.map(function (r) {
        return '<div class="lf-games-row ' + (r.rank <= 3 ? 'is-top' : r.rank >= 9 ? 'is-low' : '') + '"><span class="lf-rank">第 ' + r.rank + ' 名</span><div class="lf-games-main"><strong>' + esc(r.name) + '</strong><em>' + esc(r.styleName) + ' · 表现分 ' + r.score + ' · ' + esc(r.result) + (r.changedStyle ? ' · 由' + esc(r.fromStyleName || '原风格') + '转来' : '') + '</em></div><span class="lf-decision">' + esc(r.decision) + '</span></div>';
      }).join('') + '</div></div>';
    } else {
      html += '<div class="lf-games-empty">' + icon('calendar', 16) + ' <span>首届 ' + ng.nextYear + ' 年全运会足球赛尚未开赛。赛前可通过「地方青训与全运会专项拨款」、走访/联席会议与落实青训、体教、地方足球政策提升各地备战水平；赛后各地方足协将依据成绩决定延续还是调整现有战术体系风格。</span></div>';
    }
    if (ng.history && ng.history.length > 1) {
      html += '<div class="lf-games-history">' + ng.history.slice(1, 4).map(function (h) { return '<span>' + h.year + '：' + esc(h.champion) + '（' + esc(h.championStyle) + '）夺冠' + (h.changes && h.changes.length ? ' · ' + h.changes.map(function (ch) { return ch.name + '转向' + ch.to; }).join('、') : '') + '</span>'; }).join('') + '</div>';
    }
    html += '</section>';

    html += '<section class="panel localfa-grid-panel"><div class="panel-head"><div><h3>重点地方足协会员协会（' + ov.list.length + ' 家）</h3><p>关系 ≥50 且资金、行动点允许时，可开展「共建试点」：该协会球风匹配的政策成功率 +2%、效果 +3%（最多叠加 3 个试点）。球风匹配且关系高的地方足协还会持续提供加成；关系低于 38 的匹配协会则会消极应付。各地方足协的球风并非一成不变：全运会表现会决定他们延续还是更换战术体系风格。</p></div><span class="faint-tag">按关系从高到低</span></div><div class="localfa-grid">';
    sorted.forEach(function (a) {
      const st = a.status;
      const pilotState = E.getLocalFAPilotState(s, a.id);
      const focusHtml = a.policyFocusNames.slice(0, 4).map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('');
      html += '<article class="localfa-card ' + (a.pilot ? 'is-pilot' : '') + ' ' + (a.relation < 38 ? 'is-low' : '') + '" style="--fa:' + a.color + ';--fa-soft:' + a.soft + '">' +
        '<div class="localfa-head"><span class="localfa-glyph" style="background:' + a.color + '">' + esc(a.short) + '</span><div class="localfa-head-main"><div class="localfa-name"><strong>' + esc(a.name) + '</strong><em>' + esc(a.region) + '</em></div><div class="localfa-tags"><span class="localfa-style">' + esc(a.styleName) + ' · ' + esc(a.styleLabel) + '</span>' + (a.styleChanged ? '<span class="localfa-changed-tag">风格转型 · 原' + esc(a.originalStyleName) + '</span>' : '') + (a.pilot ? '<span class="localfa-pilot-tag">' + icon('star', 10) + ' 共建试点</span>' : '') + '</div></div><span class="localfa-status ' + (st.tone === 'bad' ? 'is-low' : st.tone === 'good' ? 'is-good' : 'is-mid') + '">' + esc(st.label) + ' ' + Math.round(a.relation) + '</span></div>' +
        '<div class="localfa-bar"><div class="bar"><i style="width:' + clampPct(a.relation) + '%;background:' + (a.relation < 38 ? '#B4412B' : a.relation < 46 ? '#C98B3F' : a.color) + '"></i></div><span>影响力权重 ' + a.weight + '</span></div>' +
        '<p class="localfa-desc">' + esc(a.desc) + '</p>' +
        '<p class="localfa-youth"><b>青训侧重：</b>' + esc(a.youthMethod) + '</p>' +
        (a.lastGames ? '<p class="localfa-games-note"><b>上届全运会：</b>第 ' + a.lastGames.rank + ' 名 · ' + esc(a.lastGames.result) + ' · ' + esc(a.lastGames.decision) + '</p>' : '') +
        '<div class="localfa-focus"><span class="localfa-sub">地方政策偏好</span>' + focusHtml + '</div>' +
        '<div class="localfa-pilot-row">' + (a.pilot ? '<span class="localfa-piloted">' + icon('check', 12) + ' 已共建试点：' + esc(a.styleName) + ' 匹配政策成功率 +2%、效果 +3%</span>' : (pilotState.ok ? '<button type="button" class="btn btn-sm btn-dark" data-action="local-fa-pilot" data-fa="' + a.id + '">共建试点 ' + icon('arrowRight', 12) + '</button><span class="localfa-pilot-cost">1 行动点 · 1.2 亿 · 关系 +6</span>' : '<button type="button" class="btn btn-sm btn-disabled" disabled>共建试点</button><span class="localfa-pilot-lock">' + icon('lock', 11) + ' ' + esc(pilotState.reason || '暂不可开展') + '</span>')) + '</div>' +
        '</article>';
    });
    html += '</div></section>';

    const feed = ov.history.length
      ? '<div class="yh-feed localfa-feed">' + ov.history.slice(0, 5).map(function (h) { return '<div class="yh-feed-row ' + (h.tone === 'pos' ? 'pos' : h.tone === 'neg' ? 'neg' : '') + '"><span>' + esc(h.year || '') + '</span><p>' + esc(h.text) + '</p></div>'; }).join('') + '</div>'
      : '<div class="empty-block small"><p>推进季度或召开联席会议后，地方足协关系变化会记录在这里。</p></div>';
    html += '<section class="panel localfa-history"><div class="panel-head"><div><h3>地方足协动态</h3><p>平均关系、配合情况、全运会与共建试点记录</p></div></div>' + feed + '<div class="table-note">' + icon('info', 13) + ' 各地方足协的青训侧重也会影响年轻球员的球风分布：传控、压迫、身体冲击等流派的新苗比例会随地方足协影响力与关系变化；每半年各地方足协还会按本地球风为青训质量、青年队实力、青训人口等指标带来小幅加成。地方足协关系同时计入法治指数与会员协会活跃度；全运会成绩则决定他们是否延续当前战术体系风格。</div></section>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 规则手册
   * ============================================================ */
  function viewRulebook(s) {
    let html = '<div class="view view-rulebook">';
    const totalRuleLv = D.POLICIES.reduce(function (a, p) { return a + p.levels.length; }, 0);
    html += pageHead('RULEBOOK & REFERENCES', '规则手册', '这一版模拟器参考了哪些真实制度？哪些机制被保留、哪些被简化？<br>所有人物、俱乐部、媒体与城市均为虚构，不对应任何现实个人或机构。', '<div class="head-stat"><span>改革政策</span><strong>' + D.POLICIES.length + ' <small>项 / ' + totalRuleLv + ' 级</small></strong></div><div class="head-stat"><span>现实事件</span><strong>' + D.EVENTS.length + ' <small>个</small></strong></div>');
    html += '<div class="rule-callout">' + icon('info', 17) + '<div><strong>阅读提示</strong>：本作是策略模拟游戏，不是现实预测或政策建议。涉及腐败、权色交易、赌球、兴奋剂等内容均以抽象文字呈现，不含操作性细节，也不提供任何真实博彩功能。建议 18 岁以上玩家体验。</div></div>';
    html += '<div class="rule-index">' + D.RULEBOOK.map(function (sec) { return '<a href="#rb-' + sec.id + '" class="rule-chip"><span style="background:' + sec.color + '">' + esc(sec.glyph) + '</span>' + esc(sec.name) + '</a>'; }).join('') + '</div>';
    html += '<div class="rule-grid">' + D.RULEBOOK.map(function (sec) {
      return '<section class="panel rule-section" id="rb-' + sec.id + '" style="--rule:' + sec.color + '"><div class="rule-head"><span class="rule-glyph">' + esc(sec.glyph) + '</span><div><h3>' + esc(sec.name) + '</h3><p>' + esc(sec.intro) + '</p></div></div><div class="rule-items">' + sec.items.map(function (it) {
        return '<article class="rule-item"><h4>' + esc(it.title) + '</h4><p>' + esc(it.text) + '</p>' + (it.links && it.links.length ? '<div class="rule-links">' + it.links.map(function (l) { return '<span>' + icon('link', 11) + esc(l) + '</span>'; }).join('') + '</div>' : '') + '</article>';
      }).join('') + '</div></section>';
    }).join('') + '</div>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 留洋与海外
   * ============================================================ */
  function viewOverseas(s, ui) {
    const sm = E.getOverseasSummary(s);
    const region = ui.overseasRegion || 'all';
    const tierFilter = ui.overseasTier || 'all';
    const regions = ['all', '欧洲五大', '欧洲跳板', '北美', '东亚', '西亚', '南美'];
    const legion = s.overseas.legion.slice().sort(function (a, b) { return b.ovr - a.ovr; });
    const leagues = D.OVERSEAS_LEAGUES.filter(function (l) { return (region === 'all' || l.region === region) && (tierFilter === 'all' || (l.tier || 1) === Number(tierFilter)); });
    const statusCls = function (st) { return st === '核心' ? 'core' : st === '主力' ? 'main' : st === '轮换' ? 'rot' : 'res'; };
    const ovAct = function (l, kind, label, meta) {
      const st = E.getOverseasActionState(s, l.id, kind);
      const hit = st.limit != null && st.used >= st.limit;
      const combo = st.apCost === 0;
      return '<div class="ov-act"><button type="button" class="btn btn-sm ' + (st.ok ? 'btn-dark' : 'btn-disabled') + '" data-action="overseas-act" data-kind="' + kind + '" data-league="' + l.id + '" ' + (st.ok ? '' : 'disabled') + '>' + (hit ? '本季度已执行' : (combo ? '顺势' + label : label)) + '</button><span class="ov-act-meta">' + meta + '</span>' + (!st.ok && !hit ? '<span class="ov-reason">' + icon('lock', 11) + ' ' + esc(st.reason) + '</span>' : '') + (st.catCap ? '<span class="ov-cat-hint">留洋板块 本季度 ' + st.catUsed + ' / ' + st.catCap + '</span>' : '') + '</div>';
    };
    let html = '<div class="view view-overseas">';
    html += pageHead('OVERSEAS & LEGION', '留洋与海外', '球员不能只在国内打转。' + D.OVERSEAS_LEAGUES.length + ' 个海外联赛（' + D.OVERSEAS_LEAGUES.filter(function (l) { return (l.tier || 1) === 1; }).length + ' 个顶级 + ' + D.OVERSEAS_LEAGUES.filter(function (l) { return l.tier === 2; }).length + ' 个二级）各有竞技水准、商业价值、偏好风格与对华关系；<br>用“深化合作”打开通道，用“选送新星”把青训成果送出去。二级联赛门槛更低，是登陆五大联赛与各国顶级联赛的跳板。', '<div class="head-stat"><span>海外球员</span><strong>' + sm.count + ' <small>人</small></strong></div><div class="head-stat"><span>海外商业价值</span><strong>' + num(sm.commercialValue, 1) + ' <small>亿</small></strong></div>');

    html += '<div class="stat-strip six overseas-strip">' +
      '<div class="stat-tile"><span>海外军团人数</span><strong>' + sm.count + '<small>人</small></strong><div class="bar ' + U.barTone(Math.min(100, sm.count * 5)) + '"><i style="width:' + clampPct(sm.count * 5) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>五大联赛球员</span><strong>' + sm.fiveCount + '<small>人</small></strong><div class="bar ' + U.barTone(Math.min(100, sm.fiveCount * 20)) + '"><i style="width:' + clampPct(sm.fiveCount * 20) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>核心 / 主力级</span><strong>' + sm.starCount + '<small>人</small></strong><div class="bar ' + U.barTone(Math.min(100, sm.starCount * 20)) + '"><i style="width:' + clampPct(sm.starCount * 20) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>军团平均能力</span><strong>' + (sm.count ? num(sm.avgOvr, 1) : '—') + '<small>/100</small></strong><div class="bar ' + U.barTone(sm.avgOvr) + '"><i style="width:' + clampPct(sm.avgOvr) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>国家队战力加成</span><strong class="pos">+' + num(sm.power, 1) + '<small>/9</small></strong><div class="bar great"><i style="width:' + clampPct(sm.power / 9 * 100) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>海外收入 / 阶段</span><strong>' + num(sm.income, 2) + '<small>亿</small></strong><div class="bar mid"><i style="width:' + clampPct(Math.min(100, sm.income / 3 * 100)) + '%"></i></div></div>' +
      '</div>';

    html += '<section class="panel legion-panel"><div class="panel-head"><div><h3>海外军团</h3><p>留洋球员按联赛水平、合作关系与队内定位成长；核心／主力球员会反哺国家队战力、商业收入与媒体口碑。</p></div><button class="link-btn" data-action="switch-tab" data-tab="national">国家队人才库 ' + icon('arrowRight', 13) + '</button></div>';
    if (legion.length) {
      html += '<div class="legion-table-wrap"><table class="legion-table"><thead><tr><th class="tl">球员</th><th>位置</th><th class="tl">风格</th><th class="tl">联赛 / 俱乐部</th><th>定位</th><th>能力 / 潜力</th><th>出场 / 进球</th><th class="tl">来源</th></tr></thead><tbody>' + legion.map(function (p) {
        const l = E.LEAGUE_MAP[p.leagueId] || { name: p.leagueId, fullName: '', color: '#666' };
        return '<tr><td class="tl"><strong>' + esc(p.name) + '</strong><span>' + p.age + ' 岁</span></td><td>' + esc(p.pos) + '</td><td class="tl">' + styleBadge(p.style) + '</td><td class="tl"><strong>' + esc(l.name) + '</strong><span>' + esc(p.clubName) + '</span></td><td><span class="legion-status st-' + statusCls(p.status) + '">' + esc(p.status) + '</span></td><td><strong>' + Math.round(p.ovr) + '</strong><span> / ' + Math.round(p.potential) + '</span></td><td>' + (p.apps || 0) + ' 场 / ' + (p.goals || 0) + ' 球</td><td class="tl"><span>' + esc(p.source || '留洋') + (p.sinceTurn >= 0 ? ' · ' + U.timeLabel(p.sinceTurn) : '') + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
    } else {
      html += '<div class="empty-block">' + icon('plane', 26) + '<p>还没有球员在海外效力。<br>选择一个联赛，先“深化合作”提升关系，再“选送新星”。</p></div>';
    }
    html += '<div class="table-note">' + icon('info', 13) + ' 成长速度 = 潜力差 × 联赛成长系数 + 对华关系加成；定位从“梯队 → 轮换 → 主力 → 核心”逐级提升。球员年龄满 23 岁后成长放缓，30 岁后开始下滑。 </div></section>';

    html += '<div class="filter-bar ov-filters">' + regions.map(function (rg) {
      const cnt = rg === 'all' ? D.OVERSEAS_LEAGUES.length : D.OVERSEAS_LEAGUES.filter(function (l) { return l.region === rg; }).length;
      return '<button type="button" class="filter-pill ' + (region === rg ? 'active' : '') + '" data-action="overseas-filter" data-filter="' + rg + '">' + (rg === 'all' ? '全部联赛' : rg) + ' <em>' + cnt + '</em></button>';
    }).join('') + '<span class="filter-divider"></span>' + [['all', '全部级别'], ['1', '顶级联赛'], ['2', '二级联赛']].map(function (tf) {
      const cnt = tf[0] === 'all' ? D.OVERSEAS_LEAGUES.length : D.OVERSEAS_LEAGUES.filter(function (l) { return (l.tier || 1) === Number(tf[0]); }).length;
      return '<button type="button" class="filter-pill tier-pill ' + (tierFilter === tf[0] || (tf[0] !== 'all' && String(tierFilter) === tf[0]) ? 'active' : '') + '" data-action="overseas-tier-filter" data-filter="' + tf[0] + '">' + tf[1] + ' <em>' + cnt + '</em></button>';
    }).join('') + '</div>';

    html += '<div class="ov-league-grid">' + leagues.map(function (l) {
      const rel = E.getLeagueRelation(s, l.id); const cnt = legion.filter(function (p) { return p.leagueId === l.id; }).length;
      const t = D.TACTICS[l.style];
      const stE = E.getOverseasActionState(s, l.id, 'export');
      const rev = Math.round((l.commercial * 0.058 + rel * 0.012) * 10) / 10;
      const cand = stE.candidate;
      const parent = l.parentId ? E.LEAGUE_MAP[l.parentId] : null;
      return '<article class="ov-league-card ' + ((l.tier || 1) === 2 ? 'is-second' : '') + '" style="--lg:' + l.color + '">' +
        '<div class="ov-head"><span class="ov-flag" style="background:' + l.color + '">' + esc(l.flag) + '</span><div class="ov-title"><h4>' + esc(l.name) + ' <em>' + esc(l.fullName) + '</em></h4><span>' + esc(l.region) + ' · ' + esc(l.country) + ' · 军团 ' + cnt + ' 人</span></div><div class="ov-tags"><span class="ov-tier-badge ' + ((l.tier || 1) === 2 ? 'second' : 'top') + '">' + ((l.tier || 1) === 2 ? '二级' : '一级') + '</span>' + styleBadge(l.style) + '</div></div>' +
        '<p class="ov-note">' + esc(l.note) + (parent ? ' <b class="ov-up-path">升级通道：赛季末表现达标可升入' + esc(parent.fullName) + '</b>' : '') + '</p>' +
        '<div class="ov-metrics"><div><span>竞技水准</span><div class="bar mini ' + U.barTone(l.level) + '"><i style="width:' + l.level + '%"></i></div><b>' + l.level + '</b></div><div><span>商业开发</span><div class="bar mini mid"><i style="width:' + l.commercial + '%"></i></div><b>' + l.commercial + '</b></div></div>' +
        '<div class="ov-rel"><div class="ov-rel-top"><span>对华关系 <b class="' + (rel >= l.exportReq ? 'pos' : '') + '">' + Math.round(rel) + '</b> · 选送门槛 ' + l.exportReq + '</span><span>成长 ×' + l.devRate.toFixed(2) + ' · 偏好 ' + esc(t.name) + '</span></div><div class="bar ' + (rel >= l.exportReq ? 'great' : '') + '"><i style="width:' + clampPct(rel) + '%"></i></div></div>' +
        '<div class="ov-actions">' +
        ovAct(l, 'coop', '深化合作', '1AP · 1.5亿 · 关系+10 · 青训/教练+') +
        ovAct(l, 'export', '选送新星', cand ? ('候选：' + esc(cand.name) + '（' + cand.age + '岁 · 潜力 ' + Math.round(cand.potential) + ' · ' + esc(styleNameOf(cand.style)) + '）') : '暂无可输送新星（需 16—22 岁）') +
        ovAct(l, 'business', '商业赛事', '1AP · 3.5亿 · 预计收入 ' + rev + ' 亿 · 关系+4') +
        '</div>' +
        '<div class="ov-foot"><span>' + icon('info', 12) + ' 选送后：商业 +1 · 口碑 +2 · 青训 +0.15 · 关系 +4</span><span>初始关系 ' + l.initialRelation + '</span></div>' +
        '</article>';
    }).join('') + '</div>';

    html += '<section class="panel ov-guide"><div class="panel-head"><div><h3>操作指南</h3><p>海外联赛互动的四条路径</p></div></div><div class="ov-guide-grid four">' +
      '<div><strong>01 · 深化合作</strong><p>与目标联赛建立青训、教练与球探合作，提升对华关系。关系达到“选送门槛”后，才能把球员送过去；关系越高，球员成长越快。</p></div>' +
      '<div><strong>02 · 选送新星</strong><p>从 U17／U19 梯队或 22 岁以下国内球员中，按“潜力 + 风格契合 + 年龄”自动挑选最合适的人选。留洋球员不再占国内名额，但会继续计入国家队人才库。</p></div>' +
      '<div><strong>03 · 商业赛事</strong><p>邀请海外联赛球队来华打季前赛、签转播与商业合作。联赛商业价值越高、关系越好，收入越高；每个联赛每季度可办 2 次。留洋板块每季度首次行动消耗 1 行动点，同板块可顺势推进 3—5 次。</p></div>' +
      '<div><strong>04 · 二级跳板</strong><p>英冠、西乙、德乙等 14 个二级联赛门槛更低、初始关系更友好。球员在二级联赛打上主力／核心后，赛季末（下半年阶段）有机会自动升入对应顶级联赛。</p></div>' +
      '</div></section>';

    html += '</div>';
    return html;
  }

  function fanListTable(list) {
    if (!list || !list.length) return '<div class="empty-block small"><p>暂无符合条件的球员。</p></div>';
    return '<div class="fan-table-wrap"><table class="fan-table"><thead><tr><th class="tl">球员</th><th>能力 / 潜力</th><th>粉丝热度</th><th>自律</th><th>风险</th></tr></thead><tbody>' + list.map(function (x) {
      const rl = x.riskLabel || { key: 'low', label: '稳定' };
      const kindLabel = x.kind === 'youth' ? '青训新星' : x.kind === 'legion' ? '留洋球星' : '成年队球星';
      return '<tr><td class="tl"><strong>' + esc(x.name) + '<em>' + x.age + ' 岁 · ' + esc(x.pos) + ' · ' + kindLabel + '</em></strong><span>' + esc(x.team) + '</span></td>' +
        '<td><strong>' + Math.round(x.ovr) + '</strong><span>潜 ' + Math.round(x.potential) + '</span></td>' +
        '<td><div class="fame-cell"><div class="bar mini"><i style="width:' + clampPct(x.fame) + '%;background:#8A3D70"></i></div><b>' + Math.round(x.fame) + '</b></div></td>' +
        '<td><div class="fame-cell"><div class="bar mini ' + U.barTone(x.discipline) + '"><i style="width:' + clampPct(x.discipline) + '%"></i></div><b>' + Math.round(x.discipline) + '</b></div></td>' +
        '<td><span class="risk-pill ' + rl.key + '">' + rl.label + '</span></td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function viewFans(s) {
    const fv = E.getFansOverview(s);
    const sm = fv.summary;
    let html = '<div class="view view-fans">';
    html += pageHead('FANS & NIGHTLIFE', '球迷与场外', '粉丝效应能把一名新星推上云端，也能把他摔进夜店与绯闻的漩涡。<br>高潜力青训新星与成年队球星会不断面对娱乐女明星、酒局与流量诱惑——良好的教育、自律与心理支持，决定他们是把诱惑变成动力，还是被消耗。', '<div class="head-stat"><span>粉丝经济贡献</span><strong>+' + num(sm.income, 1) + ' <small>亿/阶段</small></strong></div><div class="head-stat"><span>球迷信任</span><strong>' + Math.round(s.metrics.fanTrust) + ' <small>/ 100</small></strong></div>');

    html += '<div class="stat-strip five fan-stats">' +
      '<div class="stat-tile"><span>关注热度（Top 5 均值）</span><strong>' + Math.round(sm.heat) + '</strong><div class="bar mid"><i style="width:' + clampPct(sm.heat) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>粉丝经济贡献</span><strong>+' + num(sm.income, 1) + '<small> 亿</small></strong><div class="bar mid"><i style="width:' + clampPct(Math.min(100, sm.income / 3.2 * 100)) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>球员平均自律</span><strong>' + num(sm.avgDiscipline, 1) + '</strong><div class="bar ' + U.barTone(sm.avgDiscipline) + '"><i style="width:' + clampPct(sm.avgDiscipline) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>高风险球员</span><strong>' + sm.highRisk + '<small> 人</small></strong><div class="bar ' + U.barTone(100 - sm.highRisk * 15) + '"><i style="width:' + clampPct(Math.min(100, sm.highRisk * 15)) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>待处理场外风波</span><strong>' + sm.pending + '<small> 起</small></strong><div class="bar ' + (sm.pending ? 'mid' : 'great') + '"><i style="width:' + (sm.pending ? Math.min(100, sm.pending * 30) : 8) + '%"></i></div></div>' +
      '</div>';

    // 待处理风波
    html += '<section class="panel fan-pending-panel"><div class="panel-head"><div><h3>待处理场外风波</h3><p>每起风波都需要你选择处理方式。结果由球员当前自律与教育环境共同决定：教育强度越高，教育引导越容易奏效。</p></div><div class="fan-edu-chip">教育强度 <b>' + Math.round(sm.eduStrength) + '</b>' + (sm.guard > 0 ? '<em>德育课堂生效中</em>' : '') + '</div></div>';
    if (fv.pending.length) {
      html += '<div class="incident-list">' + fv.pending.map(function (inc) {
        const t = E.INCIDENT_TYPES[inc.type] || E.INCIDENT_TYPES.nightclub;
        const rl = E.fanRiskLabel(inc.risk / 100);
        let card = '<article class="incident-card" style="--it:' + t.color + ';--it-soft:' + t.soft + '">';
        card += '<div class="incident-head"><span class="incident-type"><i>' + esc(t.glyph) + '</i>' + esc(t.name) + '</span><span class="incident-turn">' + (inc.turn ? U.timeLabel(inc.turn) : '开局风波') + '</span></div>';
        card += '<h4>' + esc(inc.title) + '</h4>';
        card += '<div class="incident-player"><div class="incident-pname"><strong>' + esc(inc.playerName) + '</strong><span>' + inc.age + ' 岁 · ' + esc(inc.pos) + ' · ' + esc(inc.identity) + ' · ' + esc(inc.team) + '</span></div><div class="incident-meta"><span>能力/潜力 <b>' + Math.round(inc.ovr) + (inc.kind === 'youth' ? ' → ' + Math.round(inc.potential) : ' / ' + Math.round(inc.potential)) + '</b></span><span>粉丝热度 <b>' + inc.fame + '</b></span><span>自律 <b>' + inc.discipline + '</b></span><span class="risk-pill ' + rl.key + '">' + rl.label + '</span></div></div>';
        card += '<p class="incident-desc">' + esc(inc.desc) + '</p>';
        card += '<div class="incident-choices">' + inc.choices.map(function (c, idx) {
          return '<button type="button" class="incident-choice" data-action="resolve-incident" data-id="' + inc.id + '" data-choice="' + idx + '"><strong><span>' + String.fromCharCode(65 + idx) + '</span>' + esc(c.label) + '</strong><p>' + esc(c.desc) + '</p></button>';
        }).join('') + '</div>';
        card += '</article>';
        return card;
      }).join('') + '</div>';
    } else {
      html += '<div class="empty-block fan-empty">' + icon('heart', 26) + '<p>目前没有待处理的场外风波。<br>继续推进阶段，年轻球员与球星可能在粉丝、夜店与娱乐圈的包围中迎来新的考验。</p></div>';
    }
    if (fv.lastResult) {
      const lr = fv.lastResult;
      const toneLabel = lr.tone === 'pos' ? '积极' : lr.tone === 'neg' ? '争议' : '平稳';
      const posTokens = (lr.tokens || []).filter(function (t) { return String(t).indexOf('-') < 0 && String(t).indexOf('下降') < 0 && String(t).indexOf('下滑') < 0 && String(t).indexOf('降低') < 0 && String(t).indexOf('减少') < 0; });
      html += '<div class="fan-result ' + lr.tone + '"><div class="fan-result-head"><span>最近处理结果</span><strong>' + esc(lr.playerName) + ' · ' + esc(lr.typeName) + ' → ' + esc(lr.choice) + '</strong><span class="fan-tone-tag ' + lr.tone + '">' + toneLabel + '</span></div><p>' + esc(lr.text) + '</p>' + (posTokens.length ? '<div class="fan-tokens">' + posTokens.map(function (t) { return '<span class="fx-chip">' + esc(t) + '</span>'; }).join('') + '</div>' : '') + '</div>';
    }
    html += '</section>';

    // 教育防线
    html += '<section class="panel fan-edu-panel"><div class="panel-head"><div><h3>教育防线：把诱惑变成成长的磨难</h3><p>自律与教育环境决定球员如何回应诱惑：青训质量、教练水平、体教融合与“俱乐部梯队与校园双轨”政策共同构成教育强度。数值越高，教育引导越容易成功，场外风波也越少。</p></div><button class="link-btn" data-action="switch-tab" data-tab="policies">相关政策 ' + icon('arrowRight', 13) + '</button></div>';
    html += '<div class="fan-edu-grid"><div class="fan-edu-meters">' +
      '<div class="fan-meter"><div><span>教育强度（综合）</span><b>' + num(sm.eduStrength, 1) + '</b></div><div class="bar ' + U.barTone(sm.eduStrength) + '"><i style="width:' + clampPct(sm.eduStrength) + '%"></i></div><em>直接决定“教育引导”成功率与风波概率</em></div>' +
      '<div class="fan-meter"><div><span>青训质量</span><b>' + Math.round(s.metrics.youthQuality) + '</b></div><div class="bar ' + U.barTone(s.metrics.youthQuality) + '"><i style="width:' + clampPct(s.metrics.youthQuality) + '%"></i></div><em>梯队日常管理与自律养成的基础</em></div>' +
      '<div class="fan-meter"><div><span>教练水平</span><b>' + Math.round(s.metrics.coachQuality) + '</b></div><div class="bar ' + U.barTone(s.metrics.coachQuality) + '"><i style="width:' + clampPct(s.metrics.coachQuality) + '%"></i></div><em>教练的沟通与约束能力</em></div>' +
      '<div class="fan-meter"><div><span>体教融合</span><b>' + Math.round(s.metrics.balance) + '</b></div><div class="bar ' + U.barTone(s.metrics.balance) + '"><i style="width:' + clampPct(s.metrics.balance) + '%"></i></div><em>学校、家庭与俱乐部协同育人的程度</em></div>' +
      '</div><div class="fan-edu-action">' + actionCard(s, 'character_class') + '</div></div>';
    html += '<div class="pipeline-note">' + icon('info', 14) + ' “教育引导／规范应酬／婉拒邀约／理性倡导”侧重长期培养，效果受教育强度与球员自律影响；“低调压下／放任应酬／放行捞金”侧重短期稳定与商业收益。粉丝热度带来粉丝经济收入（已计入每阶段收入）。 </div></section>';

    // 文体跨界资源合作邀约（娱乐圈、MCN 与夜店品牌）
    html += corruptionMiniPanel(s, 'vice', {
      kicker: 'CULTURE & LIFESTYLE · 文体跨界合作',
      title: '文体跨界资源合作',
      desc: '当足球与流量、音乐、夜生活经济相遇，影视公司、MCN 与夜店品牌会带着节目资源、直播合作与活动赞助找上门来；是否接受合作，由你权衡。',
      gridCls: ''
    });

    // 关注榜
    html += '<div class="two-col fan-lists">' +
      '<section class="panel"><div class="panel-head"><div><h3>高关注新星榜</h3><p>U15—U19 中粉丝热度与潜力最突出的年轻人</p></div></div>' + fanListTable(fv.youthList) + '</section>' +
      '<section class="panel"><div class="panel-head"><div><h3>成年队与留洋球星榜</h3><p>关注度最高的球星，也是夜店、绯闻与饭局的高发人群</p></div></div>' + fanListTable(fv.seniorList) + '</section>' +
      '</div>';

    if (fv.history.length) {
      html += '<section class="panel fan-history-panel"><div class="panel-head"><div><h3>场外风波档案</h3><p>历次处理记录与舆论反馈</p></div></div><div class="history-list">' + fv.history.map(function (h) {
        const toneLabel = h.tone === 'pos' ? '积极' : h.tone === 'neg' ? '争议' : '平稳';
        return '<div class="history-row fan-hist"><span>' + esc(h.at || '') + '</span><div><strong>' + esc(h.playerName) + ' · ' + esc(h.typeName) + ' → ' + esc(h.choice) + ' <em>' + toneLabel + '</em></strong><em>' + esc(h.short || h.title) + '</em></div></div>';
      }).join('') + '</div></section>';
    }
    html += '</div>';
    return html;
  }

  function agencyAttrRow(label, value, color) {
    return '<div class="agency-attr"><span>' + esc(label) + '</span><div class="agency-attr-bar"><i style="width:' + clampPct(value) + '%;background:' + color + '"></i></div><b>' + Math.round(value) + '</b></div>';
  }
  function viewAgents(s) {
    const ov = E.getAgentsOverview(s);
    const ind = ov.industry;
    let html = '<div class="view view-agents">';
    html += pageHead('AGENTS & MARKET', '经纪与市场', '经纪人是球员与市场之间的桥梁：好的经纪人能把天赋带上正轨，帮球员规划成长、留洋与商业开发。<br>足协可以立规矩、做培训、树榜样，让经纪行业在规范与活力之间保持平衡。', '<div class="head-stat"><span>经纪行业活力</span><strong>' + ind.vitality + ' <small>/ 100</small></strong></div><div class="head-stat"><span>代理球员</span><strong>' + ov.totalPlayers + ' <small>人</small></strong></div>');

    html += '<div class="stat-strip five agent-stats">' +
      '<div class="stat-tile"><span>行业活力</span><strong>' + ind.vitality + '</strong><div class="bar ' + U.barTone(ind.vitality) + '"><i style="width:' + clampPct(ind.vitality) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>合规度</span><strong>' + ind.compliance + '</strong><div class="bar ' + U.barTone(ind.compliance) + '"><i style="width:' + clampPct(ind.compliance) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>行业自由度</span><strong>' + ind.freedom + '</strong><div class="bar ' + U.barTone(ind.freedom) + '"><i style="width:' + clampPct(ind.freedom) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>行业信任</span><strong>' + ind.trust + '</strong><div class="bar ' + U.barTone(ind.trust) + '"><i style="width:' + clampPct(ind.trust) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>代理球员</span><strong>' + ov.totalPlayers + '<small> 人</small></strong><div class="bar mid"><i style="width:' + clampPct(Math.min(100, ov.totalPlayers * 1.3)) + '%"></i></div></div>' +
      '</div>';

    const alertCls = ind.suppressed ? 'danger' : ind.boom ? 'good' : 'info';
    let alertTitle = ind.stateLabel + '：在规范与活力之间找平衡';
    let alertText = '适度监管能提升合规、保护球员，同时保留行业的商业活力与留洋通道。当前自由度 ' + ind.freedom + '、信任 ' + ind.trust + '、合规 ' + ind.compliance + '。';
    if (ind.suppressed) {
      alertTitle = '行业活力偏低：需要更多激励与沟通';
      alertText = '经纪人自由度或信任偏低，行业活力受到影响。可以多用注册培训、行业表彰等正向方式修复信任，恢复商业与人才通道。';
    } else if (ind.boom) {
      alertTitle = '合规繁荣：规则与商业空间取得平衡';
      alertText = '合规度高、自由度与信任充足：行业活力充沛，每阶段获得商业与口碑加成；正规经纪公司更愿意配合青训保护与留洋运作，合规推进也在压缩灰色中介。';
    }
    html += '<div class="agent-alert ' + alertCls + '">' + icon(ind.suppressed ? 'alert' : ind.boom ? 'star' : 'info', 17) + '<div><strong>' + esc(alertTitle) + '</strong><p>' + esc(alertText) + '</p></div></div>';

    html += '<section class="panel agent-actions-panel"><div class="panel-head"><div><h3>足协如何影响经纪人行业</h3><p>政策“经纪人行业治理”负责长期规则，四项行动分别侧重注册培训、佣金透明、强力打击与声誉激励；规范与活力并重，才能让行业长期健康发展。</p></div><div class="agent-policy-chip"><span>经纪人行业治理</span><b>Lv.' + ind.policyLevel + ' / 3</b><button type="button" class="link-btn" data-action="goto-domain" data-domain="league">政策中心 ' + icon('arrowRight', 13) + '</button></div></div><div class="agent-action-grid">' + ['agent_registry', 'agent_transparency', 'agent_crackdown', 'agent_awards'].map(function (id) { return actionCard(s, id); }).join('') + '</div><div class="agent-boundary-note">' + icon('info', 14) + ' <span><b>监管边界：</b>注册培训与自律公约提升合规与信任；透明审查与打击黑经纪维护行业秩序。合规度达到 58 以上时，灰色中介旗下的球员会陆续转投正规经纪团队。</span></div></section>';

    html += '<section class="panel agent-agencies-panel"><div class="panel-head"><div><h3>八家经纪公司</h3><p>育才、职业素养、商业开发、贪婪/投机与海外网络，决定他们会如何对待手里的球员。一个天才遇到谁，可能走向完全不同的命运；退役名宿转型经纪人后也会坐镇公司，实际影响球员成长与行业生态。</p></div><div class="agent-legend"><span><i class="good"></i>正规导向</span><span><i class="bad"></i>逐利 / 灰色</span></div></div><div class="agency-grid">' + ov.agencies.map(function (ag) {
      const badges = [];
      if (ag.shady) badges.push('<span class="agency-badge shady">灰色中介</span>');
      else if (ag.prof >= 78) badges.push('<span class="agency-badge good">合规导向</span>');
      else if (ag.prof < 55) badges.push('<span class="agency-badge warn">逐利型</span>');
      if (ag.youth >= 75) badges.push('<span class="agency-badge teal">青训深耕</span>');
      if (ag.entertainment) badges.push('<span class="agency-badge warn">娱乐资源</span>');
      if (ag.overseas >= 70) badges.push('<span class="agency-badge blue">留洋通道</span>');
      if (ag.commercial >= 80) badges.push('<span class="agency-badge gold">商业强</span>');
      return '<article class="agency-card ' + (ag.shady ? 'is-shady' : '') + '" style="--ag:' + ag.color + ';--ags:' + ag.soft + '">' +
        '<div class="agency-head"><span class="agency-glyph">' + esc(ag.glyph) + '</span><div class="agency-title"><h4>' + esc(ag.name) + ' <em>' + esc(ag.type) + '</em></h4><div class="agency-badges">' + badges.join('') + '</div></div><div class="agency-count"><span>代理</span><strong>' + ag.count + '<small> 人</small></strong></div></div>' +
        '<p class="agency-desc">' + esc(ag.desc) + '</p>' +
        '<div class="agency-attrs">' + agencyAttrRow('育才', ag.dev, ag.color) + agencyAttrRow('职业素养', ag.prof, ag.color) + agencyAttrRow('商业开发', ag.commercial, ag.color) + agencyAttrRow('贪婪 / 投机', ag.greed, '#B63A2B') + '</div>' +
        ((ag.alumniReps && ag.alumniReps.length) ? '<div class="agency-alumni">' + icon('users', 12) + ' 退役名宿经纪人：' + ag.alumniReps.map(function (r) { return '<b>' + esc(r.name) + '</b>（' + esc(r.role) + '）'; }).join('、') + '</div>' : '') +
        '<div class="agency-foot"><span>合规 <b>' + ag.compliance + '</b> · 信任 <b>' + ag.trust + '</b></span><span>' + (ag.topPlayer ? '头号客户：' + esc(ag.topPlayer.name) + '（' + ag.topPlayer.age + ' 岁 · ' + esc(ag.topPlayer.label) + '）' : '暂未代理球员') + '</span></div></article>';
    }).join('') + '</div></section>';

    html += corruptionMiniPanel(s, 'agency', {
      kicker: 'INDUSTRY PARTNERSHIP · 行业资源合作',
      title: '经纪行业合作与资源邀约',
      desc: '头部经纪公司手握球员、转会与海外资源，也会提出赛事推广、青训共建与商业合作等邀约；是否接受由你决定。',
      gridCls: ''
    });

    html += '<section class="panel agent-players-panel"><div class="panel-head"><div><h3>重点代理球员：谁在被带好，谁可能被带坏</h3><p>经纪人会改写球员的成长速度、自律、粉丝热度与场外风险。以下按潜力／能力排序展示代表性客户；数值为每阶段或风险偏好影响。</p></div><button class="link-btn" data-action="switch-tab" data-tab="fans">场外风波 ' + icon('arrowRight', 13) + '</button></div>';
    if (ov.impacts.length) {
      html += '<div class="agent-player-wrap"><table class="agent-player-table"><thead><tr><th class="tl">球员</th><th class="tl">所属球队</th><th class="tl">经纪人 / 公司</th><th>成长影响</th><th>自律影响</th><th>风险倾向</th><th class="tl">状态标签</th></tr></thead><tbody>' + ov.impacts.map(function (x) {
        const devTxt = (x.dev >= 0 ? '+' : '') + x.dev.toFixed(3) + '/阶段';
        const riskTxt = (x.risk >= 0 ? '+' : '') + x.risk.toFixed(2);
        const discTxt = (x.disciplineImpact >= 0 ? '+' : '') + x.disciplineImpact.toFixed(1);
        return '<tr><td class="tl"><strong>' + esc(x.name) + '<em>' + x.age + ' 岁 · ' + esc(x.pos) + ' · ' + esc(x.label) + '</em></strong></td><td class="tl">' + esc(x.team) + '</td><td class="tl"><span class="agency-tag" style="--ag:' + x.agentColor + '"><i></i>' + esc(x.agentName) + '</span></td><td><span class="' + (x.dev >= 0.01 ? 'pos' : x.dev <= -0.01 ? 'neg' : '') + '">' + devTxt + '</span></td><td><span class="' + (x.disciplineImpact >= 0 ? 'pos' : 'neg') + '">' + discTxt + '</span></td><td><span class="' + (x.risk >= 0.08 ? 'neg' : x.risk <= -0.04 ? 'pos' : '') + '">' + riskTxt + '</span></td><td class="tl"><div class="agent-tags">' + (x.tags.length ? x.tags.map(function (t) { return '<em class="' + ((t === '高风险' || t === '成长受阻') ? 'neg' : (t === '风险较低' || t === '成长助推') ? 'pos' : '') + '">' + esc(t) + '</em>'; }).join('') : '<em>常规</em>') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>';
    } else {
      html += '<div class="empty-block small"><p>目前还没有球员签约经纪人。</p></div>';
    }
    html += '<div class="table-note">' + icon('info', 13) + ' 正规公司（星途、未来之星、校园之星、海归）能提供成长助推、职业素养与留洋通道；金元、极速与灰色中介会放大粉丝热度与场外风险。行业合规度越高，灰色中介的影响越弱；金元与黑金也会让风波类型更偏向夜店、娱乐绯闻与酒局。 </div></section>';

    if (ov.news.length || ov.history.length) {
      html += '<div class="two-col agent-lower">' +
        '<section class="panel"><div class="panel-head"><div><h3>行业动态</h3><p>近期经纪人行业相关报道</p></div></div>' + (ov.news.length ? '<div class="history-list">' + ov.news.map(function (n) { return '<div class="history-row"><span>' + U.timeLabel(n.turn) + '</span><div><strong>' + esc(n.title) + '</strong><em>' + esc(n.summary) + '</em></div></div>'; }).join('') + '</div>' : '<div class="empty-block small"><p>暂时没有行业报道。</p></div>') + '</section>' +
        '<section class="panel"><div class="panel-head"><div><h3>行业大事记</h3><p>监管行动与球员更换经纪人记录</p></div></div>' + (ov.history.length ? '<div class="history-list">' + ov.history.map(function (h) { return '<div class="history-row"><span>' + (h.turn ? U.timeLabel(h.turn) : '') + '</span><div><strong>' + (h.type === 'switch' ? '球员转投正规团队' : '监管行动') + '</strong><em>' + esc(h.text) + '</em></div></div>'; }).join('') + '</div>' : '<div class="empty-block small"><p>还没有行业治理记录。</p></div>') + '</section>' +
        '</div>';
    }
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 社会资源与合作邀约：界面只展示合作支持与项目介绍，不提前展示警示或风险数值；
   * 警示教育统一放到任期结算与结局的“历史镜鉴”中呈现。
   * ============================================================ */
  function corruptionCardsHtml(s, scope) {
    const list = E.CORRUPTION_ACTS.filter(function (d) { return (d.scope || 'finance') === scope; });
    return list.map(function (def) {
      const st = E.getCorruptionActState(s, def.id);
      const cov = E.getCorruptionCover(def);
      const used = s.flags.corruptionUsage && s.flags.corruptionUsage[def.id];
      const cleanGain = def.cleanGain != null ? def.cleanGain : Math.round(def.gain * 5) / 10;
      const benefitTexts = E.getBenefitTexts(Object.assign({ funds: cleanGain }, def.publicEffects || {}));
      let foot = '';
      if (st.ok) foot = '<button type="button" class="btn btn-sm btn-dark" data-action="corrupt" data-kind="' + def.id + '">了解合作 · 接受支持 ' + icon('arrowRight', 13) + '</button>';
      else foot = '<button type="button" class="btn btn-sm btn-disabled" disabled>' + (st.cleanDone ? '已建立公开合作' : used ? '本季度已合作' : '暂不可用') + '</button><div class="lock-reason">' + icon('lock', 12) + ' ' + esc(st.reason) + '</div>';
      return '<article class="corrupt-card ' + (st.ok ? '' : 'is-locked') + '" style="--cc:' + def.color + '">' +
        '<div class="corrupt-card-head"><span class="corrupt-glyph">' + esc(def.glyph) + '</span><div class="corrupt-name"><h4>' + esc(cov.name) + '</h4><span>社会资源合作 · 公开支持资金 <b>+' + num(cleanGain, 1) + ' 亿</b></span></div></div>' +
        (st.source ? '<div class="corrupt-source">' + icon('user', 12) + ' <span>合作方：<b>' + esc(st.source) + '</b></span></div>' : '') +
        '<p class="corrupt-desc">' + esc(cov.desc || '社会资源方提出的合作与支持方案，用于补充足协与社会足球项目资金。') + '</p>' +
        '<div class="benefit-line"><span class="benefit-label">合作好处</span>' + benefitTexts.map(function (t) { return '<span class="benefit-item">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<div class="corrupt-foot">' + foot + '</div></article>';
    }).join('');
  }
  function corruptionMiniPanel(s, scope, opts) {
    opts = opts || {};
    let html = '<section class="panel corrupt-panel corrupt-embed">';
    html += '<div class="corrupt-head"><div class="corrupt-title-block"><span class="corrupt-seal">' + icon('briefcase', 22) + '</span><div><div class="eyebrow" style="color:#8A6D1F">' + esc(opts.kicker || 'RESOURCE PARTNERSHIP · 社会资源合作') + '</div><h3>' + esc(opts.title || '社会资源与合作邀约') + '</h3><p>' + (opts.desc || '') + '</p></div></div></div>';
    html += '<div class="corrupt-grid ' + (opts.gridCls || '') + '">' + corruptionCardsHtml(s, scope) + '</div>';
    html += '<div class="corrupt-embed-foot"><div class="corrupt-links"><button type="button" class="btn btn-outline btn-sm" data-action="switch-tab" data-tab="finance">' + icon('coin', 14) + ' 查看财务与合作记录</button><button type="button" class="link-btn" data-action="switch-tab" data-tab="law">' + icon('shield', 13) + ' 前往法治与监督完善治理制度</button></div></div>';
    html += '</section>';
    return html;
  }

  /* ============================================================
   * 财务与预算：收入结构、支出预算、财政专款与廉政警示
   * ============================================================ */
  function viewFinance(s) {
    const fin = E.getFinanceBreakdown(s);
    const up = E.getUpkeepBreakdown(s);
    const cr = E.getCorruptionRisk(s);
    const p = E.periodInfo(s.turn, s.quarter || 0);
    const m = s.metrics;
    const net = E.getNet(s);
    const grant = E.calcBudgetGrant ? E.calcBudgetGrant(s) : 0;
    const lastGrant = s.finance && s.finance.lastGrant;
    const ownTotal = Math.round((fin.total - fin.extra.govTotal) * 10) / 10;
    const ownShare = fin.total > 0 ? Math.round(ownTotal / fin.total * 1000) / 10 : 0;
    const maxStream = Math.max.apply(null, fin.streams.map(function (x) { return x.amount; }).concat([1]));
    const maxUp = Math.max.apply(null, up.items.map(function (x) { return x.amount; }).concat([1]));
    const govStream = fin.streams.filter(function (x) { return x.key === 'govGeneral'; })[0] || { amount: 0 };
    const specStream = fin.streams.filter(function (x) { return x.key === 'govSpecial'; })[0] || { amount: 0 };
    const chanceColor = cr.chancePct >= 30 ? '#B63A2B' : cr.chancePct >= 10 ? '#C57B39' : '#4E8D72';

    let html = '<div class="view view-finance">';
    html += pageHead('FINANCE & BUDGET', '财务与预算', '以现实足协的收入结构为参照：联赛转播与版权、赞助商与商业授权、企业投资与产业合作、比赛日门票、国家体育总局年度拨款、国家财政专项资金、留洋分成、足球城税收反哺与粉丝经济；<br>同时公开支出预算、治理监督与社会合作——资金从哪来、怎么花、如何花得透明高效，都需要你来权衡。',
      '<div class="head-stat"><span>足协账户资金</span><strong>' + num(s.funds, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>本阶段净结余</span><strong class="' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '') + num(net, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>社会合作支持</span><strong>+' + num(cr.totalGain + (cr.publicGainTotal || 0), 1) + ' <small>亿</small></strong></div>');

    html += '<div class="stat-strip six fin-strip">' +
      '<div class="stat-tile"><span>阶段总收入</span><strong>' + num(fin.total, 1) + '<small>亿</small></strong><div class="fin-tile-sub">共 ' + fin.streams.filter(function (x) { return x.amount > 0; }).length + ' 条收入渠道</div></div>' +
      '<div class="stat-tile"><span>阶段总支出</span><strong>' + num(up.total, 1) + '<small>亿</small></strong><div class="fin-tile-sub">行政 · 青训 · 联赛 · 国家队 · 债务</div></div>' +
      '<div class="stat-tile"><span>阶段净结余</span><strong class="' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '') + num(net, 1) + '<small>亿</small></strong><div class="fin-tile-sub">' + (net >= 0 ? '可结转用于政策与青训投入' : '需要压缩开支或扩大收入') + '</div></div>' +
      '<div class="stat-tile"><span>财政拨款占收入</span><strong>' + num(fin.extra.govShare, 1) + '<small>%</small></strong><div class="bar mid"><i style="width:' + clampPct(fin.extra.govShare) + '%;background:#0E7490"></i></div><div class="fin-tile-sub">合计 ' + num(fin.extra.govTotal, 1) + ' 亿（总局拨款＋财政专款）</div></div>' +
      '<div class="stat-tile"><span>市场化收入占比</span><strong>' + num(ownShare, 1) + '<small>%</small></strong><div class="bar good"><i style="width:' + clampPct(ownShare) + '%;background:#A8792B"></i></div><div class="fin-tile-sub">转播·赞助·门票·留洋·粉丝等 ' + num(ownTotal, 1) + ' 亿</div></div>' +
      '<div class="stat-tile"><span>已达成社会合作</span><strong>' + (cr.acts.length + (cr.cleanPacts || []).length) + '<small> 项</small></strong><div class="fin-tile-sub">公开合作 ' + (cr.cleanPacts || []).length + ' 项 · 累计支持资金 +' + num(cr.totalGain + (cr.publicGainTotal || 0), 1) + ' 亿</div></div>' +
      '</div>';

    /* ---------- 收入结构 + 支出预算 / 政策增收 ---------- */
    html += '<div class="fin-top">';
    html += '<section class="panel fin-income-panel"><div class="panel-head"><div><h3>收入结构 · 本阶段预测</h3><p>' + esc(p.label) + ' · 单位：亿元。各渠道金额随联赛健康、商业价值、上座率、政治资本、青训人口、相关政策与粉丝热度变化。</p></div><div class="fin-total-badge"><span>总收入</span><strong>' + num(fin.total, 1) + '</strong><small>亿</small></div></div>';
    html += '<div class="fin-stream-list">' + fin.streams.map(function (x) {
      const pct = fin.total > 0 ? x.amount / fin.total * 100 : 0;
      return '<div class="fin-stream" style="--fs:' + x.color + ';--fs-soft:' + x.soft + '">' +
        '<span class="fin-glyph">' + esc(x.glyph) + '</span>' +
        '<div class="fin-stream-main">' +
        '<div class="fin-stream-top"><strong>' + esc(x.name) + '</strong><span class="fin-amount">' + num(x.amount, 1) + '<small> 亿</small></span></div>' +
        '<div class="fin-bar"><i style="width:' + clampPct(pct / maxStream * 100) + '%;background:' + x.color + '"></i></div>' +
        '<div class="fin-stream-sub"><p>' + esc(x.detail) + '</p><em>占 ' + num(x.share, 1) + '%</em></div>' +
        '</div></div>';
    }).join('') + '</div>';
    html += '<div class="fin-income-foot"><div><span>财政拨款合计</span><strong>' + num(fin.extra.govTotal, 1) + ' <small>亿</small></strong><em>占 ' + num(fin.extra.govShare, 1) + '%</em></div><div><span>市场化与自身经营</span><strong>' + num(ownTotal, 1) + ' <small>亿</small></strong><em>占 ' + num(ownShare, 1) + '%</em></div></div>';
    html += '<div class="fin-ent-link"><button type="button" class="link-btn" data-action="switch-tab" data-tab="enterprises">' + icon('building', 14) + ' 企业投资与产业招商：房地产、电商、科技、能源、国企、外资与民企 → 前往洽谈签约</button></div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 收入口径参考中国足协与中超公司公开报道中的“版权＋赞助＋门票＋财政拨款”结构简化而来，所有数字均为模拟值，不是现实财务数据。</div></section>';

    html += '<div class="fin-side">';
    html += '<section class="panel fin-upkeep-panel"><div class="panel-head"><div><h3>支出预算</h3><p>行政运营、青训、联赛、国家队、治理审计、产业扶持与足球城债务</p></div><div class="fin-total-badge neg"><span>总支出</span><strong>' + num(up.total, 1) + '</strong><small>亿</small></div></div>';
    html += '<div class="fin-upkeep-list">' + up.items.map(function (x) {
      return '<div class="fin-upkeep" style="--fu:' + x.color + '">' +
        '<div class="fin-upkeep-top"><span class="fin-upkeep-name"><i></i>' + esc(x.name) + '</span><span class="fin-upkeep-num"><b>' + num(x.amount, 1) + '</b> 亿 · ' + num(x.share, 0) + '%</span></div>' +
        '<div class="fin-bar"><i style="width:' + clampPct(x.amount / maxUp * 100) + '%;background:' + x.color + '"></i></div>' +
        '<p>' + esc(x.sub) + '</p></div>';
    }).join('') + '</div>';
    html += '<div class="fin-net-row"><span>本阶段净结余</span><strong class="' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '') + num(net, 1) + ' 亿</strong><em>阶段结束时计入足协账户资金</em></div></section>';

    const incPolicies = D.POLICIES.map(function (pol) {
      const lvl = E.policyLevel(s, pol.id);
      let cur = 0, future = 0, nextInc = 0, nextName = '';
      pol.levels.forEach(function (ld, i) {
        if (i < lvl) cur += ld.income || 0;
        else {
          future += ld.income || 0;
          if (i === lvl && (ld.income || 0) > 0) { nextInc = ld.income; nextName = ld.name; }
        }
      });
      return { p: pol, lvl: lvl, cur: cur, future: future, nextInc: nextInc, nextName: nextName };
    }).filter(function (x) { return x.cur > 0 || x.future > 0; }).sort(function (a, b) { return (b.cur - a.cur) || (b.future - a.future); });

    html += '<section class="panel fin-policy-panel"><div class="panel-head"><div><h3>政策增收</h3><p>哪些改革会直接做大足协收入盘</p></div><button class="link-btn" data-action="switch-tab" data-tab="policies">政策中心 ' + icon('arrowRight', 13) + '</button></div>';
    if (incPolicies.length) {
      html += '<div class="fin-policy-list">' + incPolicies.map(function (x) {
        const dom = D.DOMAINS[x.p.domain] || { name: '' };
        let right = '';
        if (x.nextInc > 0) right = '<em class="next">下一级「' + esc(x.nextName) + '」 +' + num(x.nextInc, 1) + ' 亿</em>';
        else if (x.future > 0) right = '<em class="next">后续升级合计 +' + num(x.future, 1) + ' 亿</em>';
        else right = '<em class="max">已满级</em>';
        return '<div class="fin-policy-row"><div class="fin-policy-main"><strong>' + esc(x.p.name) + '</strong><span>' + esc(dom.name) + ' · Lv.' + x.lvl + ' / 3' + (x.cur > 0 ? ' · 当前贡献 +' + num(x.cur, 1) + ' 亿/阶段' : ' · 尚未产生收入') + '</span></div>' + right + '</div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty-block small"><p>还没有直接产生收入的政策。</p></div>';
    }
    html += '<div class="table-note">' + icon('info', 13) + ' 联赛健康、商业价值、上座率、青训人口、校园覆盖、政治资本与粉丝热度也会间接提高转播、赞助、门票与财政拨款。</div></section>';
    html += '</div></div>';

    /* ---------- 财政拨款与专款申报 ---------- */
    const factorChips = [
      ['青训人口', num(m.youthPop, 1) + ' 万'],
      ['校园覆盖', Math.round(m.campusCoverage)],
      ['青训质量', num(m.youthQuality, 1)],
      ['女足实力', num(m.womenStrength, 1)],
      ['政治资本', Math.round(s.political)],
      ['体教融合政策', 'Lv.' + E.policyLevel(s, 'dual_track')],
      ['校园足球政策', 'Lv.' + E.policyLevel(s, 'campus_football')]
    ].map(function (f) { return '<span class="fin-factor"><em>' + esc(f[0]) + '</em><b>' + esc(f[1]) + '</b></span>'; }).join('');

    html += '<div class="fin-grant-grid">';
    html += '<section class="panel fin-grant-panel"><div class="panel-head"><div><h3>财政拨款与专项资金申报</h3><p>国家体育总局年度预算 + 财政部／体育总局青少年足球、校园足球、女足与梯队建设专款</p></div><div class="fin-grant-est"><span>本次申报预计获批</span><strong>+' + num(grant, 1) + '<small> 亿</small></strong></div></div>';
    html += '<div class="fin-grant-explain">' +
      '<div class="fg-item"><span>01</span><div><strong>年度基础拨款 · 本阶段约 ' + num(govStream.amount, 1) + ' 亿</strong><p>体育总局每年从体育事业预算中安排足协运行、国家队保障与项目经费，受政治资本与体育系统关系影响，是足协最稳定的“保底”收入之一。</p></div></div>' +
      '<div class="fg-item"><span>02</span><div><strong>财政专项资金 · 本阶段约 ' + num(specStream.amount, 1) + ' 亿</strong><p>面向青少年足球、校园足球、女足与基层教练培养的专项预算，与青训人口、校园覆盖、青训质量、女足实力及相关政策等级挂钩。</p></div></div>' +
      '<div class="fg-item"><span>03</span><div><strong>主动申报 · 每季度限一次（1 行动点）</strong><p>财政板块每季度仅限 1 次申报，消耗 1 点行动点与 0.5 亿申报成本，提交绩效目标与预算执行计划，获批资金直接进入足协账户。</p></div></div>' +
      '</div>';
    html += '<div class="fin-grant-factors"><span class="fgf-label">拨款测算因子</span>' + factorChips + '</div>';
    html += '<div class="fin-grant-action">' + actionCard(s, 'budget_apply') + '<div class="fin-grant-last">' + (lastGrant ? icon('check', 13) + ' 上次申报（' + esc(U.timeLabel(lastGrant.turn)) + '）获批 +' + num(lastGrant.amount, 1) + ' 亿元，已计入足协账户。' : icon('info', 13) + ' 本局尚未申报过财政专项资金。') + '</div></div>';
    html += '</section>';

    html += '<section class="panel fin-grant-rule"><div class="panel-head"><div><h3>专款专用与绩效</h3><p>每一笔财政资金都对应具体项目与绩效目标</p></div></div>';
    html += '<div class="fg-rule-list">' +
      '<div><b>专款专用</b><p>青少年足球、校园足球与女足专项资金用于对应项目，把每一分钱都花在孩子的球场、教练与比赛上。</p></div>' +
      '<div><b>绩效评价</b><p>拨款与青训人口、梯队建设、校园覆盖、女足成绩等绩效指标挂钩，项目做得越扎实，越容易获得长期支持。</p></div>' +
      '<div><b>公开透明</b><p>足协按季度公开预算执行进度，接受体育总局、财政、审计与社会监督，让资金使用更规范、更高效。</p></div>' +
      '</div>';
    html += '<div class="corrupt-links"><button type="button" class="btn btn-outline btn-sm" data-action="switch-tab" data-tab="law">' + icon('shield', 14) + ' 前往法治与监督：治理、裁判与预防合规</button><button type="button" class="link-btn" data-action="switch-tab" data-tab="governance">' + icon('users', 13) + ' 查看派系关系</button></div></section>';
    html += '</div>';

    /* ---------- 社会资源合作与资源对接 ---------- */
    html += '<section class="panel corrupt-panel">';
    html += '<div class="corrupt-head"><div class="corrupt-title-block"><span class="corrupt-seal">' + icon('briefcase', 22) + '</span><div><div class="eyebrow" style="color:#8A6D1F">RESOURCE COOPERATION · 社会资源合作</div><h3>社会合作与资源对接</h3><p>除了财政拨款与公开赞助，足协也可以承接企业、机构提出的项目共建、资源对接等合作邀约。公开合作按制度签约、支持资金进入足协账户并接受监督；如果对方私下提出“额外安排”，是否接受由你决定。</p></div></div></div>';
    const coopRecords = (cr.cleanPacts || []).map(function (a) {
      return { turn: a.turn, source: a.source, label: '公开合作', gain: a.gain };
    }).concat(cr.acts.map(function (a) {
      return { turn: a.turn, source: a.source, label: '项目合作', gain: a.gain };
    })).sort(function (a, b) { return b.turn - a.turn; });
    if (coopRecords.length) html += '<div class="coop-record-panel"><div class="panel-head"><div><h3>已达成合作</h3><p>合作方与支持资金记录</p></div><span class="faint-tag">共 ' + coopRecords.length + ' 项 · 累计 +' + num(cr.totalGain + (cr.publicGainTotal || 0), 1) + ' 亿</span></div><div class="corrupt-record-list">' + coopRecords.map(function (a) {
      return '<div class="corrupt-record"><span class="cr-turn">' + esc(U.timeLabel(a.turn)) + '</span><div class="cr-main"><strong>' + esc(a.source || '社会资源方') + ' · ' + esc(a.label) + '</strong></div><em>+' + num(a.gain, 1) + ' 亿</em></div>';
    }).join('') + '</div></div>';
    html += '<div class="corrupt-grid">' + corruptionCardsHtml(s, 'finance') + '</div>';
    html += '<div class="corrupt-more">' + icon('info', 13) + ' <span>更多社会资源合作：<button type="button" class="link-btn" data-action="switch-tab" data-tab="enterprises">企业与投资</button><button type="button" class="link-btn" data-action="switch-tab" data-tab="agents">经纪与市场</button><button type="button" class="link-btn" data-action="switch-tab" data-tab="fans">球迷与场外 · 文体跨界</button>。</span></div>';
    html += '</section>';
    html += '</div>';
    return html;

  }

  /* ============================================================
   * 企业与投资：七大行业、14 家企业、五类合作与产业招商
   * ============================================================ */
  function viewEnterprises(s, ui) {
    const ov = E.getEnterprisesOverview(s);
    const st = ov.stats;
    const sector = (ui && ui.enterpriseSector) || 'all';
    const filtered = sector === 'all' ? ov.list : ov.list.filter(function (x) { return x.def.sector === sector; });
    const detail = E.getEnterpriseIncomeDetail(s);
    const dealColor = {};
    E.ENTERPRISE_DEAL_TYPES.forEach(function (dt) { dealColor[dt.id] = dt.color; });
    const sectorKeys = Object.keys(E.ENTERPRISE_SECTORS);

    let html = '<div class="view view-enterprises">';
    html += pageHead('ENTERPRISE & INVESTMENT', '企业与投资', '足球是烧钱的运动，也是产业。房地产、电商、科技、能源、国企、外资与民营私企带着资金、资源与诉求进场：冠名赞助、俱乐部注资、青训共建、足球城与场馆、留洋与海外合作。<br>企业愿意掏钱是好事——投资意愿、关系与行业周期，会影响合作的深度与长度。',
      '<div class="head-stat"><span>累计引入企业投资</span><strong>' + num(st.totalInvested, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>阶段企业收入</span><strong>' + num(st.income, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>在执行协议</span><strong>' + st.activeCount + ' <small>份</small></strong></div>');

    html += '<div class="stat-strip six ent-strip">' +
      '<div class="stat-tile"><span>累计引入企业投资</span><strong>' + num(st.totalInvested, 1) + '<small>亿</small></strong><div class="fin-tile-sub">共签约 ' + st.totalDeals + ' 份 · 已到期 ' + st.expired + ' 份 · 提前终止 ' + st.exited + ' 份</div></div>' +
      '<div class="stat-tile"><span>在执行长期协议</span><strong>' + st.activeCount + '<small>份</small></strong><div class="fin-tile-sub">合同总额 ' + num(st.activeTotal, 1) + ' 亿 · 剩余应收 ' + num(st.activeRemainingValue, 1) + ' 亿</div></div>' +
      '<div class="stat-tile"><span>阶段企业收入</span><strong>' + num(st.income, 1) + '<small>亿</small></strong><div class="fin-tile-sub">占足协收入 ' + num(st.incomeShare, 1) + '% · 存量 ' + num(detail.base, 1) + ' 亿 ＋ 协议 ' + num(st.activePerStage, 1) + ' 亿 ＋ 政策</div></div>' +
      '<div class="stat-tile"><span>覆盖行业</span><strong>' + st.activeSectors + '<small>/ ' + ov.sectors.length + ' 个</small></strong><div class="bar mid"><i style="width:' + clampPct(st.activeSectors / Math.max(1, ov.sectors.length) * 100) + '%"></i></div><div class="fin-tile-sub">当前有在执行协议的行业数</div></div>' +
      '<div class="stat-tile"><span>企业平均关系</span><strong>' + Math.round(st.avgRelation) + '<small>/100</small></strong><div class="bar ' + U.barTone(st.avgRelation) + '"><i style="width:' + clampPct(st.avgRelation) + '%"></i></div><div class="fin-tile-sub">关系越高，投资意愿与续约越稳</div></div>' +
      '<div class="stat-tile"><span>平均投资意愿</span><strong>' + Math.round(st.avgWilling) + '<small>/100</small></strong><div class="bar ' + U.barTone(st.avgWilling) + '"><i style="width:' + clampPct(st.avgWilling) + '%"></i></div><div class="fin-tile-sub">受行业景气、政策与政绩影响</div></div>' +
      '</div>';

    html += '<section class="panel ent-action-panel"><div class="panel-head"><div><h3>招商与投资者服务</h3><p>企业与投资板块每季度首次行动消耗 1 行动点，同板块后续洽谈／走访顺势推进不额外扣点（板块上限 3—5 次，政策与政治资本越好上限越高）。招商大会每季度 2 次，重点企业恳谈每季度 3 次。</p></div><button class="link-btn" data-action="switch-tab" data-tab="policies">相关招商政策 ' + icon('arrowRight', 13) + '</button></div><div class="ent-action-grid">' + actionCard(s, 'investor_roadshow') + actionCard(s, 'enterprise_service') + '</div><div class="table-note">' + icon('info', 13) + ' 企业板块每季度首次行动消耗 1 点行动点，之后与不同企业洽谈签约不再额外扣点（合计仍受板块 3—5 次上限约束）；同一企业可同时推进不同方向合作，不同企业也可就非独家方向分别签约，仅「冠名与赞助」为独家权益。企业投资会同时作用于收入、联赛与俱乐部健康、青训、城市就业税收与政绩评价。</div></section>';

    html += '<div class="filter-bar ent-filters">' + ['all'].concat(sectorKeys).map(function (k) {
      const isAll = k === 'all';
      const cnt = isAll ? ov.list.length : ov.list.filter(function (x) { return x.def.sector === k; }).length;
      const nm = isAll ? '全部行业' : E.ENTERPRISE_SECTORS[k].name;
      return '<button type="button" class="filter-pill ' + (sector === k ? 'active' : '') + '" data-action="enterprise-filter" data-sector="' + k + '">' + esc(nm) + ' <em>' + cnt + '</em></button>';
    }).join('') + '</div>';

    html += '<div class="ent-grid">' + filtered.map(function (x) {
      const def = x.def, sd = x.sectorDef, it = x.item, ad = x.activeDeal;
      const ads = x.activeDeals || (ad ? [ad] : []);
      const rel = it.relation, will = it.willing;
      let card = '<article class="ent-card ' + (ads.length ? 'is-active' : '') + '" style="--ec:' + sd.color + ';--ec-soft:' + sd.soft + '">';
      card += '<div class="ent-head"><span class="ent-glyph">' + esc(def.glyph) + '</span><div class="ent-title"><h4>' + esc(def.name) + ' <em>' + esc(def.scaleLabel) + '</em></h4><span class="ent-meta"><i class="ent-sector-tag">' + esc(sd.name) + '</i> ' + esc(def.hq) + ' · ' + esc(def.tag) + '</span></div>' + (ads.length ? '<span class="ent-active-tag">合作中 · ' + ads.length + ' 份</span>' : '') + '</div>';
      card += '<p class="ent-desc">' + esc(def.desc) + '</p>';
      card += '<div class="ent-meters"><div><div class="ent-meter-top"><span>关系</span><b>' + Math.round(rel) + '</b></div><div class="bar mini ' + U.barTone(rel) + '"><i style="width:' + clampPct(rel) + '%"></i></div></div><div><div class="ent-meter-top"><span>投资意愿</span><b>' + Math.round(will) + '</b></div><div class="bar mini ' + U.barTone(will) + '"><i style="width:' + clampPct(will) + '%"></i></div></div></div>';
      card += '<div class="ent-demand"><span>企业诉求</span><p>' + esc(def.demand) + '</p></div>';
      if (x.nonInterfere) card += '<div class="ent-politics soe"><span>政治属性</span><b>国企/央企 · 不干预足协权力</b><em>投资审慎、体量有限；没有成绩时同样会转向其他派系</em></div>';
      else card += '<div class="ent-politics"><span>政治属性</span><b>扶持「' + esc((x.politics && x.politics.label) || '') + '」</b><em>影响力 ' + Math.round(it.influence || 0) + ' · 已安插高管 ' + (it.insiders || 0) + ' 人 · 忠诚 ' + Math.round(it.loyalty || 0) + '</em></div>';
      if (ads.length) {
        card += '<div class="ent-active-list">' + ads.map(function (a) {
          const pct = clampPct((a.stages - a.remaining) / Math.max(1, a.stages) * 100);
          return '<div class="ent-deal-active" style="--dtc:' + (dealColor[a.kind] || sd.color) + '"><div class="ent-active-top"><strong>' + esc(a.kindName) + (a.exclusive ? ' <em class="ent-exclusive-tag">独家</em>' : '') + '</strong><span>合同总额 ' + num(a.total, 1) + ' 亿 · 每阶段 +' + num(a.perStage, 1) + ' 亿</span></div><div class="bar mini"><i style="width:' + pct + '%"></i></div><div class="ent-active-foot"><span>已履约 ' + (a.stages - a.remaining) + ' / ' + a.stages + ' 阶段</span><span>剩余 ' + a.remaining + ' 阶段</span></div></div>';
        }).join('') + '</div>';
      }
      card += '<div class="ent-deals">' + x.deals.map(function (d) {
        const dt = d.type, p = d.preview;
        const activeSame = ads.filter(function (a) { return a.kind === dt.id; })[0];
        if (activeSame) {
          return '<div class="ent-deal is-active-deal" style="--dtc:' + dt.color + '"><div class="ent-deal-main"><strong>' + esc(dt.name) + (dt.exclusive ? ' <em class="ent-exclusive-tag">独家</em>' : '') + '</strong><span>执行中 · 剩余 ' + activeSame.remaining + ' / ' + activeSame.stages + ' 阶段</span></div><button type="button" class="btn btn-sm btn-disabled" disabled>履约中</button></div>';
        }
        if (d.ok) {
          return '<div class="ent-deal is-ok" style="--dtc:' + dt.color + '"><div class="ent-deal-main"><strong>' + esc(dt.name) + (dt.exclusive ? ' <em class="ent-exclusive-tag">独家权益</em>' : '') + '</strong><span>总额 <b>' + num(p.total, 1) + '</b> 亿 · 首期 <b>' + num(p.signing, 1) + '</b> 亿 · 每阶段 <b>+' + num(p.perStage, 1) + '</b> 亿</span></div><button type="button" class="btn btn-sm btn-dark" data-action="enterprise-deal" data-ent="' + def.id + '" data-kind="' + dt.id + '">洽谈签约 ' + icon('arrowRight', 12) + '</button></div>';
        }
        return '<div class="ent-deal is-locked" style="--dtc:' + dt.color + '"><div class="ent-deal-main"><strong>' + esc(dt.name) + (dt.exclusive ? ' <em class="ent-exclusive-tag">独家</em>' : '') + ' <em>未达条件</em></strong><span>' + esc(d.reason || '暂不可签约') + '</span></div><button type="button" class="btn btn-sm btn-disabled" disabled>暂不可用</button></div>';
      }).join('') + '</div>';
      card += '<div class="ent-deal-locknote">' + icon('info', 12) + ' 同一企业可同时推进不同方向的合作；不同企业也可就同一非独家方向分别签约，仅「冠名与赞助」为独家权益（同时间仅限 1 家）。</div>';
      card += '</article>';
      return card;
    }).join('') + '</div>';

    html += corruptionMiniPanel(s, 'enterprise', {
      kicker: 'RESOURCE PARTNERSHIP · 社会资源合作',
      title: '社会资源合作与产业支持',
      desc: '房地产、电商、科技、能源、外资与民企等企业，除了公开的赞助与投资协议外，也可能提出项目共建、资源对接等合作邀约（国企/央企坚持审慎合规、不干预足协权力，投资体量有限）。是否接受由你决定。',
      gridCls: 'two'
    });

    html += '<section class="panel ent-politics-panel"><div class="panel-head"><div><h3>企业政治与派系动向</h3><p>企业不会“为爱投资”：它们以行业利益为先，会扶持自己的派系、向足协安插自己人；一旦没有成绩或利益受损，就会转向其他派系。国企/央企投资审慎、体量更小，也不谋求控制足协权力，但同样看成绩与政策方向站队。当前综合成绩体感：<b>' + Math.round(ov.teamPerformance) + '</b></p></div></div>' +
      '<div class="ent-politics-grid">' + Object.keys(E.SECTOR_POLITICS).map(function (k) { const sp = E.SECTOR_POLITICS[k]; const sd = E.ENTERPRISE_SECTORS[k] || { name: k, color: '#666', glyph: '企' }; return '<div class="ent-politics-card ' + (sp.nonInterfere ? 'soe' : '') + '" style="--sc:' + (sd.color || '#666') + '"><strong>' + esc(sd.name) + ' → 扶持「' + esc(sp.label) + '」</strong><span>' + esc(sp.agenda) + '</span><p>' + esc(sp.motive) + '</p></div>'; }).join('') + '</div>' +
      ((ov.politicsNews && ov.politicsNews.length) ? '<div class="ent-politics-feed">' + ov.politicsNews.slice(0, 4).map(function (n) { return '<div class="history-row"><span>' + U.timeLabel(n.turn, n.quarter) + '</span><div><strong>' + esc(n.title) + '</strong><em>' + esc(n.summary) + '</em></div></div>'; }).join('') + '</div>' : '') +
      '</section>';

    html += '<section class="panel ent-sector-panel"><div class="panel-head"><div><h3>七大行业特征</h3><p>不同行业的钱，脾气不一样：看重的东西与合作方式各不相同</p></div></div><div class="ent-sector-grid">' + ov.sectors.map(function (x) {
      return '<article class="ent-sector-card" style="--sc:' + x.def.color + ';--sc-soft:' + x.def.soft + '"><div class="ent-sector-head"><span class="ent-sector-glyph">' + esc(x.def.glyph) + '</span><div><h4>' + esc(x.def.name) + '<em>' + x.count + ' 家</em></h4><span>已投 ' + num(x.invested, 1) + ' 亿 · 在执行 ' + x.active + ' 份</span></div></div><p>' + esc(x.def.trait) + '</p><div class="ent-sector-meters"><span>平均关系 <b>' + Math.round(x.avgRelation) + '</b></span><span>平均意愿 <b>' + Math.round(x.avgWilling) + '</b></span></div></article>';
    }).join('') + '</div></section>';

    html += '<div class="two-col ent-lower">';
    html += '<section class="panel"><div class="panel-head"><div><h3>在执行合作协议</h3><p>每阶段结算收入与持续效果，到期后可续约</p></div><span class="ent-count-pill">' + ov.deals.length + ' 份</span></div>';
    if (ov.deals.length) {
      html += '<div class="ent-contract-list">' + ov.deals.map(function (d) {
        const pct = clampPct((d.stages - d.remaining) / Math.max(1, d.stages) * 100);
        return '<div class="ent-contract" style="--dtc:' + (dealColor[d.kind] || '#666') + '"><div class="ent-contract-top"><strong>' + esc(d.entName) + ' · ' + esc(d.kindName) + '</strong><span>合作总额 ' + num(d.total, 1) + ' 亿</span></div><div class="bar mini"><i style="width:' + pct + '%"></i></div><div class="ent-contract-foot"><span>' + esc(d.sectorName) + ' · 首期到账 ' + num(d.signing, 1) + ' 亿 · 每阶段 +' + num(d.perStage, 1) + ' 亿</span><em>剩余 ' + d.remaining + ' / ' + d.stages + ' 阶段</em></div></div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty-block small">' + icon('building', 24) + '<p>还没有在执行中的企业合作协议。<br>从上面的企业卡片里选择合作方式，签约后首期资金立即到账。</p></div>';
    }
    html += '</section>';
    html += '<section class="panel"><div class="panel-head"><div><h3>企业投资大事记</h3><p>签约、到期、合作终止与招商行动记录</p></div></div>';
    if (ov.history.length) {
      html += '<div class="ent-history">' + ov.history.map(function (h) {
        const tone = h.tone === 'neg' ? 'neg' : h.tone === 'pos' ? 'pos' : 'neu';
        return '<div class="ent-history-row ' + tone + '"><span class="ent-history-turn">' + (h.turn != null ? esc(U.timeLabel(h.turn)) : '') + '</span><div><strong>' + esc(h.text) + '</strong><em>' + (h.type === 'sign' ? '新签协议' : h.type === 'expire' ? '协议到期' : h.type === 'exit' ? '提前终止' : h.type === 'land' ? '舆情风险' : '招商行动') + '</em></div></div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty-block small"><p>暂时没有企业投资记录。<br>举办招商大会、走访企业或直接与企业洽谈，都会留下记录。</p></div>';
    }
    html += '</section></div>';

    if (ov.news.length) {
      html += '<section class="panel ent-news-panel"><div class="panel-head"><div><h3>行业动态</h3><p>企业投资相关报道</p></div><button class="link-btn" data-action="switch-tab" data-tab="media">舆情监督 ' + icon('arrowRight', 13) + '</button></div><div class="history-list">' + ov.news.map(function (n) { return '<div class="history-row"><span>' + U.timeLabel(n.turn) + '</span><div><strong>' + esc(n.title) + '</strong><em>' + esc(n.summary) + '</em></div></div>'; }).join('') + '</div></section>';
    }
    html += '<div class="table-note">' + icon('info', 13) + ' 现实参照：英超赞助审查与 PSR、西甲 LCPD、德国 50+1、沙特 PIF 俱乐部私有化，以及中超“金元退潮”后国企与地方城投托底的经验。企业投资不是“白给的钱”：房地产要地、电商要流量、外资要合规、民企要现金流；足协的任务是让资本愿意来、留得住，同时不把联赛、青训与公信力卖掉。</div>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * P0：俱乐部与转会（俱乐部经营、财务公平、准入清欠、转会合同市场）
   * ============================================================ */
  function p0StatTiles(items) {
    return '<div class="stat-strip six p0-strip">' + items.map(function (x) {
      return '<div class="stat-tile"><span>' + esc(x.label) + '</span><strong class="' + (x.cls || '') + '">' + x.value + '</strong>' + (x.sub ? '<div class="fin-tile-sub">' + x.sub + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function viewClubs(s, ui) {
    const cf = E.getClubFinanceOverview(s);
    const tr = E.getTransferOverview(s);
    const t = cf.totals;
    const licenseLabel = { pass: '通过', warning: '预警', review: '重点审查', fail: '不合格' };
    const licenseCls = { pass: 'pos', warning: 'warn', review: 'neg', fail: 'neg' };
    const dealColor = { '国内转会': '#255C8A', '留洋转会': '#0E7490', '海归回归': '#1F6B52', '自由身签约': '#8A6D1F', '租借': '#5D478B' };
    const lw = tr.lastWindow;
    let html = '<div class="view view-clubs">';
    html += pageHead('CLUBS & TRANSFERS', '俱乐部与转会', '俱乐部不是只活在积分榜上的名字：每一家俱乐部都有营收、工资、债务、股权与准入账本；每一个球员都有合同、年薪、身价与违约金，并在半年转会窗中流动。足协的职责不是替俱乐部花钱，而是定规则、查账本、清欠薪、收补偿、护住球员与联赛的信用。',
      '<div class="head-stat"><span>职业俱乐部总债务</span><strong class="' + (t.debt > t.revenue * 1.2 ? 'neg' : '') + '">' + num(t.debt, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>工资 / 营收</span><strong class="' + (t.avgWageRatio > 1.05 ? 'neg' : '') + '">' + num(t.avgWageRatio * 100, 0) + ' <small>%</small></strong></div>' +
      '<div class="head-stat"><span>准入预警</span><strong>' + t.licenseWarnings + ' <small>家</small></strong></div>');
    html += p0StatTiles([
      { label: '俱乐部年度总营收', value: num(t.revenue, 1) + '<small>亿</small>', sub: t.clubCount + ' 家职业/半职业俱乐部（中超/中甲/中乙/中冠）' },
      { label: '工资总额', value: num(t.wageBill, 1) + '<small>亿</small>', sub: '工资/营收比 ' + num(t.avgWageRatio * 100, 0) + '% · 欠薪/高风险 ' + t.arrearsCount + ' 家' },
      { label: '总债务', value: num(t.debt, 1) + '<small>亿</small>', cls: t.debt > t.revenue * 1.2 ? 'neg' : '', sub: '债务/营收比 ' + num(t.avgDebtRatio * 100, 0) + '% · 财务健康分 ' + Math.round(t.healthScore) },
      { label: '财务合规俱乐部', value: t.compliant + '<small>/ ' + t.clubCount + '</small>', sub: '同时满足工资帽与债务警戒线；准入预警 ' + t.licenseWarnings + ' 家' },
      { label: '上一转会窗成交', value: (lw ? lw.deals.length : 0) + '<small>笔</small>', sub: lw ? ('本窗青训补偿/调节费 +' + num(lw.levy || 0, 2) + ' 亿 · 续约 ' + (lw.renewals ? lw.renewals.length : 0) + ' 人') : '转会窗尚未结算' },
      { label: '累计青训补偿/调节费', value: num(tr.levyTotal, 2) + '<small>亿</small>', sub: '合同备案 ' + (tr.tms ? '已上线' : '未上线') + ' · 青训补偿 ' + (tr.compensation ? '已落实' : '待落实') }
    ]);
    html += '<section class="panel"><div class="panel-head"><div><h3>俱乐部财务与转会治理行动</h3><p>准入清欠、财务公平、转会窗备案与青训补偿落实——同一「俱乐部与转会」板块首次行动消耗 1 行动点，后续顺势推进不额外扣点</p></div><button class="link-btn" data-action="switch-tab" data-tab="policies">相关政策 ' + icon('arrowRight', 13) + '</button></div><div class="p0-action-grid">' + ['club_license_audit', 'club_finance_audit', 'transfer_window_reform', 'training_compensation'].map(function (id) { return actionCard(s, id); }).join('') + '</div><div class="table-note">' + icon('info', 13) + ' 政策「俱乐部治理与准入」：Lv1 准入与欠薪清零、Lv2 财务公平与工资帽、Lv3 股权多元化；政策「经纪人行业治理」「转播权与商业开发」与治理法治会放大治理效果。</div></section>';
    html += '<section class="panel"><div class="panel-head"><div><h3>中超俱乐部经营与财务（16 家）</h3><p>营收、工资、债务、工资帽合规与准入状态；营收与工资随联赛健康、商业价值、上座、成绩与政策变化，半年结算一次</p></div><span class="faint-tag">俱乐部账本 · 半年结算</span></div>';
    html += '<div class="p0-table-wrap"><table class="p0-table"><thead><tr><th class="tl">俱乐部</th><th class="tl">股权结构</th><th>营收(亿)</th><th>工资(亿)</th><th>工资/营收</th><th>债务(亿)</th><th>健康</th><th>准入</th><th class="tl">合规状态</th></tr></thead><tbody>' + cf.csl.map(function (c) {
      const hasTBan = E.hasActiveSanction && E.hasActiveSanction(s, c.id, 'transfer_ban');
      const hasSBan = E.hasActiveSanction && E.hasActiveSanction(s, c.id, 'stadium_ban');
      return '<tr><td class="tl"><strong>' + esc(c.name) + '<em>' + esc(c.city) + '</em></strong></td><td class="tl"><span class="p0-tag">' + esc(c.ownership) + '</span></td><td>' + num(c.revenue, 1) + '</td><td>' + num(c.wageBill, 1) + '</td><td class="' + (c.wageRatio > 1.05 ? 'neg' : 'pos') + '">' + num(c.wageRatio * 100, 0) + '%</td><td class="' + (c.debt > c.revenue * 1.5 ? 'neg' : '') + '">' + num(c.debt, 1) + '</td><td>' + Math.round(c.health) + '</td><td><span class="p0-badge ' + (licenseCls[c.license] || 'neu') + '">' + esc(licenseLabel[c.license] || c.license) + '</span>' + (hasTBan ? ' <span class="p0-badge neg">转会禁令</span>' : '') + (hasSBan ? ' <span class="p0-badge neg">空场</span>' : '') + '</td><td class="tl">' + (c.arrears ? '<em class="neg">欠薪/高风险</em>' : c.wageCapCompliance ? '<em class="pos">工资帽合规</em>' : '<em class="neg">超工资帽</em>') + (c.ffpCompliance ? ' · <em class="pos">FFP 合规</em>' : ' · <em class="neg">FFP 预警</em>') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    if (cf.lower.length) html += '<div class="p0-lower-grid">' + cf.lower.map(function (l) { return '<div class="p0-mini"><strong>' + esc(l.tierName) + ' · ' + l.count + ' 家</strong><span>总营收 ' + num(l.revenue, 1) + ' 亿 · 工资 ' + num(l.wage, 1) + ' 亿 · 债务 ' + num(l.debt, 1) + ' 亿</span><em class="' + (l.arrears ? 'neg' : 'pos') + '">' + (l.arrears ? l.arrears + ' 家欠薪/高风险' : '暂无欠薪预警') + '</em></div>'; }).join('') + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 工资帽与奢侈税：政策「俱乐部治理与准入」Lv2 起，超过工资帽的俱乐部在半年结算时被压缩薪酬并征收奢侈税/调节费进入青训与联赛基金；准入核查行动可直接清理欠薪、压降债务，但会触动市场经营派与地方实干派的利益。</div></section>';

    html += '<section class="panel"><div class="panel-head"><div><h3>转会窗与合同市场</h3><p>' + esc(tr.windowNote) + '</p></div><span class="p0-status ' + (tr.compensation && tr.tms ? 'ok' : 'warn') + '">' + (tr.tms ? '合同备案已上线' : '合同备案未上线') + ' · ' + (tr.compensation ? '青训补偿已落实' : '青训补偿待落实') + '</span></div>';
    html += '<div class="p0-window-stats"><div><span>已结算转会窗</span><strong>' + tr.windows + '</strong></div><div><span>累计青训补偿/调节费</span><strong>' + num(tr.levyTotal, 2) + '<small> 亿</small></strong></div><div><span>自由身待签</span><strong>' + tr.freeAgents.length + '</strong></div><div><span>重点球员合同</span><strong>' + tr.activeContracts + '<small> 份</small></strong></div></div>';
    if (lw) {
      const blocks = [];
      if (lw.deals && lw.deals.length) blocks.push('<div class="p0-deal-list">' + lw.deals.map(function (d) {
        return '<div class="p0-deal"><span class="p0-deal-type" style="--dc:' + (dealColor[d.type] || '#666') + '">' + esc(d.type) + '</span><div><strong>' + esc(d.playerName) + ' <em>' + d.age + ' 岁 · ' + esc(d.pos) + ' · 能力 ' + d.ovr + '</em></strong><span>' + esc(d.from) + ' → ' + esc(d.to) + ' · ' + (d.fee ? '<b>' + num(d.fee, 1) + ' 亿</b>' : '无转会费') + '</span><p>' + esc(d.note || '') + '</p></div></div>';
      }).join('') + '</div>');
      if (lw.warnings && lw.warnings.length) blocks.push('<div class="p0-warn-line">' + icon('alert', 14) + ' <span>' + esc(lw.warnings.join('；')) + '</span></div>');
      if (lw.renewals && lw.renewals.length) blocks.push('<p class="p0-footnote">续约 ' + lw.renewals.length + ' 人：' + esc(lw.renewals.slice(0, 6).map(function (x) { return x.name; }).join('、')) + (lw.renewals.length > 6 ? ' 等' : '') + '</p>');
      if (lw.loans && lw.loans.length) blocks.push('<p class="p0-footnote">租借锻炼 ' + lw.loans.length + ' 人：' + esc(lw.loans.map(function (x) { return x.name + '（' + x.from + '→' + x.to + '）'; }).join('；')) + '</p>');
      html += blocks.length ? blocks.join('') : '<div class="empty-block small"><p>上一个转会窗没有发生转会成交。</p></div>';
    } else {
      html += '<div class="empty-block small"><p>转会窗尚未结算。<br>每半年阶段结束后，合同到期、续约、自由身、国内转会、留洋/海归与租借将集中结算。</p></div>';
    }
    html += '<div class="p0-subhead"><h4>职业球员合同与身价（重点球员）</h4><span>合同按“阶段”计算：每半年递减 1；到期后进入续约谈判或自由身市场</span></div>';
    html += '<div class="p0-table-wrap"><table class="p0-table"><thead><tr><th class="tl">球员</th><th class="tl">现效力</th><th>位置</th><th>年龄</th><th>能力</th><th>合同剩余</th><th>年薪(亿)</th><th>身价(亿)</th><th>违约金(亿)</th><th class="tl">状态/体能</th><th>伤停</th><th>赛季(球/助)</th><th>国家队(场/球)</th><th class="tl">经纪人</th></tr></thead><tbody>' + tr.players.slice(0, 18).map(function (p) {
      const injTxt = p.dopingBan > 0 ? '禁赛 ' + p.dopingBan : p.injuryStages > 0 ? '伤停 ' + p.injuryStages : '—';
      return '<tr><td class="tl"><strong>' + esc(p.name) + '</strong></td><td class="tl">' + esc(p.club) + '</td><td>' + esc(p.pos) + '</td><td>' + p.age + '</td><td>' + p.ovr + '</td><td class="' + (p.contractStages <= 1 ? 'neg' : '') + '">' + p.contractStages + ' 阶段</td><td>' + num(p.wage || 0, 2) + '</td><td>' + num(p.value || 0, 2) + '</td><td>' + num(p.releaseClause || 0, 2) + '</td><td>' + (p.form || 60) + ' / ' + (p.fitness || 80) + '</td><td class="' + (p.injuryStages > 0 || p.dopingBan > 0 ? 'neg' : '') + '">' + injTxt + '</td><td>' + (p.seasonGoals || 0) + ' / ' + (p.seasonAssists || 0) + '</td><td>' + (p.caps || 0) + ' / ' + (p.goalsIntl || 0) + '</td><td class="tl">' + esc(p.agentName) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    if (tr.freeAgents.length) html += '<div class="p0-free-list"><span>自由身待签：</span>' + tr.freeAgents.map(function (a) { return '<em>' + esc(a.name) + '（' + a.age + ' 岁 · 能力 ' + Math.round(a.ovr) + ' · 来自' + esc(a.source || '国内') + '）</em>'; }).join('') + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 转会窗每半年结算：合同到期 → 续约/自由身 → 自由身签约 → 国内转会 → 留洋/海归 → 租借。未备案的阴阳合同、未满 18 岁球员留洋未完成 TMS 与保护审查，都会触发舆论与清廉处罚。</div></section>';
    // 外部冲击与联赛纾困（P1）
    const extOv = E.getExternalOverview(s);
    html += '<section class="panel external-panel"><div class="panel-head"><div><h3>外部冲击与联赛纾困</h3><p>房地产深度调整、公共卫生事件、经济放缓、国际摩擦与自然灾害会随机出现并持续 1—2 个阶段，影响俱乐部营收、企业投资意愿、留洋与城市项目；「联赛纾困与外部冲击应急方案」可在未来 3 个阶段把冲击影响减半。</p></div><span class="p0-status ' + (extOv.active.length ? 'warn' : 'ok') + '">' + (extOv.active.length ? '当前冲击 ' + extOv.active.length + ' 项' : '当前无外部冲击') + (extOv.crisisReadyUntil >= s.turn ? ' · 应急方案生效中' : '') + '</span></div>';
    if (extOv.active.length) html += '<div class="shock-grid">' + extOv.active.map(function (a) { return '<div class="shock-card"><div class="shock-head"><span class="shock-glyph">' + esc(a.glyph || '!') + '</span><div><strong>' + esc(a.name) + '</strong><em>剩余 ' + a.remaining + ' 个阶段</em></div></div><p>' + esc(a.desc) + '</p></div>'; }).join('') + '</div>';
    else html += '<div class="empty-block small"><p>当前没有正在发生的外部冲击。保持俱乐部财务健康、治理能力与应急储备，能让你在下一次冲击来临时更从容。</p></div>';
    html += '<div class="p0-action-grid" style="margin-top:10px">' + actionCard(s, 'crisis_response') + '<div class="shock-history-note">' + icon('info', 14) + ' <div><strong>外部冲击大事记</strong><p>' + (extOv.history.length ? extOv.history.slice(0, 4).map(function (h) { return h.text; }).join('；') : '暂无记录') + '</p></div></div></div></section>';

    if (cf.history.length) html += '<section class="panel"><div class="panel-head"><div><h3>俱乐部财务大事记</h3><p>营收、工资、债务与准入变化</p></div></div><div class="history-list">' + cf.history.map(function (h) { return '<div class="history-row"><span>' + h.season + ' 年</span><div><strong>' + esc(h.summary) + '</strong></div></div>'; }).join('') + '</div></section>';
    html += '<div class="table-note">' + icon('info', 13) + ' 现实参照：欧足联/英超 PSR、西甲 LCPD、亚足联俱乐部准入、中国足协限薪限投与准入递补制度。足球不只看比分：俱乐部长期入不敷出，最终买单的是球员、球迷与城市。</div>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * P0：女足发展（女超联赛、女足球员、女足青训与留洋）
   * ============================================================ */
  function viewWomen(s, ui) {
    const w = E.getWomenOverview(s);
    const st = w.stats;
    let html = '<div class="view view-women">';
    html += pageHead('WOMEN\'S FOOTBALL', '女足发展', '女足不是国家队的“另一块牌子”，而是一整套联赛与青训体系：12 支女超俱乐部、女足球员池、女足青训中心与 U13—U17 苗子、女足留洋球员，共同决定女足国家队能走多远。长期不投入，女足实力会随世界女足进步而相对下滑。',
      '<div class="head-stat"><span>女足国家队实力</span><strong>' + num(st.womenStrength, 1) + ' <small>/100</small></strong></div>' +
      '<div class="head-stat"><span>女超联赛均强</span><strong>' + num(st.avgStrength, 1) + ' <small>/100</small></strong></div>' +
      '<div class="head-stat"><span>女足青训中心</span><strong>' + st.centers + ' <small>个</small></strong></div>');
    html += p0StatTiles([
      { label: '女足国家队实力', value: num(st.womenStrength, 1) + '<small>/100</small>', cls: st.womenStrength >= 65 ? 'pos' : st.womenStrength < 55 ? 'neg' : '', sub: w.lastReport ? '本阶段目标值 ' + num(w.lastReport.target, 1) + ' · 留洋 ' + st.overseas + ' 人' : '由女超、球员、青训与政策共同驱动' },
      { label: '女超联赛均强', value: num(st.avgStrength, 1) + '<small>/100</small>', sub: '12 支女超俱乐部 · 平均健康 ' + Math.round(st.avgHealth) },
      { label: '女足联赛商业收入', value: num(st.commercial, 1) + '<small>亿</small>', sub: '女超整体营收（含转播分成、赞助与地方支持）' },
      { label: '女超场均上座', value: num(st.attendance, 2) + '<small>万</small>', sub: '受女足成绩、球迷信任、联赛扶持与宣传影响' },
      { label: '女足青训中心与质量', value: st.centers + '<small>个 · ' + Math.round(st.youthQuality) + ' 分</small>', sub: '女足 U13—U17 苗子 ' + w.youth.prospects.length + ' 人 · 校园女足与体教融合' },
      { label: '女足留洋球员', value: st.overseas + '<small>人</small>', cls: st.overseas > 0 ? 'pos' : '', sub: '留洋提升上限与商业价值；需先实施「女足振兴计划」Lv.1' }
    ]);
    html += '<section class="panel"><div class="panel-head"><div><h3>女足发展行动</h3><p>联赛扶持、青训中心、留洋计划与俱乐部薪酬准入；同一「女足发展」板块内后续行动不额外扣点</p></div><button class="link-btn" data-action="switch-tab" data-tab="policies">女足振兴计划 ' + icon('arrowRight', 13) + '</button></div><div class="p0-action-grid">' + ['women_league_support', 'women_youth_centers', 'women_overseas', 'women_club_standard'].map(function (id) { return actionCard(s, id); }).join('') + '</div><div class="table-note">' + icon('info', 13) + ' 政策「女足振兴计划」Lv1 女足特色校与 U13—U18 联赛、Lv2 女足俱乐部职业化与薪酬保障、Lv3 女足留洋与大赛争光计划；政策等级越高，女足俱乐部营收、青训质量与女足国家队实力目标越高。</div></section>';
    html += '<section class="panel"><div class="panel-head"><div><h3>' + w.season + ' 赛季女超联赛</h3><p>12 支女超俱乐部单循环积分赛；每半年 11 轮，年末产生冠军与金靴</p></div><span class="faint-tag">' + (w.history[0] ? '卫冕冠军：' + esc(w.history[0].champion) : '新赛季') + '</span></div>';
    html += '<div class="p0-table-wrap"><table class="p0-table"><thead><tr><th>#</th><th class="tl">俱乐部</th><th class="tl">城市</th><th>实力</th><th>健康</th><th>预算/营收(亿)</th><th>已赛</th><th>胜</th><th>平</th><th>负</th><th>进/失</th><th>积分</th></tr></thead><tbody>' + w.clubs.map(function (c, i) {
      return '<tr><td>' + (i + 1) + '</td><td class="tl"><strong>' + esc(c.name) + '</strong></td><td class="tl">' + esc(c.city) + '</td><td>' + num(c.strength, 1) + '</td><td>' + Math.round(c.health) + '</td><td>' + num(c.revenue || c.budget || 0, 2) + '</td><td>' + c.played + '</td><td>' + c.w + '</td><td>' + c.d + '</td><td>' + c.l + '</td><td>' + c.gf + '/' + c.ga + '</td><td><strong>' + c.points + '</strong></td></tr>';
    }).join('') + '</tbody></table></div></section>';
    html += '<div class="two-col p0-two-col">';
    html += '<section class="panel"><div class="panel-head"><div><h3>女足球员池（Top 16）</h3><p>能力随年龄、女超水平、青训质量、政策与留洋提升；退役后由女足青训补充</p></div><span class="faint-tag">共 ' + w.players.length + ' 人</span></div><div class="p0-table-wrap"><table class="p0-table"><thead><tr><th class="tl">球员</th><th class="tl">俱乐部</th><th>位置</th><th>年龄</th><th>能力</th><th>潜力</th><th class="tl">风格</th></tr></thead><tbody>' + w.players.slice(0, 16).map(function (p) {
      return '<tr><td class="tl"><strong>' + esc(p.name) + '</strong></td><td class="tl">' + esc(p.clubName || '—') + '</td><td>' + esc(p.pos) + '</td><td>' + p.age + '</td><td>' + num(p.ovr, 1) + '</td><td>' + num(p.potential, 1) + '</td><td class="tl">' + esc(E.styleName(p.style)) + '</td></tr>';
    }).join('') + '</tbody></table></div></section>';
    html += '<section class="panel"><div class="panel-head"><div><h3>女足青训与留洋</h3><p>青训中心 ' + w.youth.centers + ' 个 · 青训质量 ' + Math.round(w.youth.quality) + ' 分</p></div></div>';
    if (w.overseas.length) html += '<div class="p0-subhead"><h4>女足留洋球员</h4></div><div class="p0-free-list">' + w.overseas.map(function (p) { return '<em>' + esc(p.name) + '（' + p.age + ' 岁 · ' + esc(p.pos) + ' · 能力 ' + num(p.ovr, 1) + ' · ' + esc(p.leagueName || '海外联赛') + '）</em>'; }).join('') + '</div>';
    else html += '<div class="empty-block small"><p>暂无女足留洋球员。<br>实施「女足振兴计划」Lv.1 后，可通过“女足球员留洋计划”把有潜力的球员送往海外联赛。</p></div>';
    html += '<div class="p0-subhead"><h4>女足青训苗子（U13—U17）</h4><span>共 ' + w.youth.prospects.length + ' 人 · 19 岁后晋升女超</span></div><div class="p0-table-wrap"><table class="p0-table"><thead><tr><th class="tl">苗子</th><th>位置</th><th>年龄</th><th>能力</th><th>潜力</th></tr></thead><tbody>' + w.youth.prospects.map(function (p) { return '<tr><td class="tl"><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.pos) + '</td><td>' + p.age + '</td><td>' + num(p.ovr, 1) + '</td><td>' + num(p.potential, 1) + '</td></tr>'; }).join('') + '</tbody></table></div></section></div>';
    if (w.history.length) html += '<section class="panel"><div class="panel-head"><div><h3>女超历史荣誉</h3><p>历届冠军与金靴</p></div></div><div class="history-list">' + w.history.map(function (h) { return '<div class="history-row"><span>' + h.season + ' 赛季</span><div><strong>' + esc(h.champion) + ' 夺冠</strong><em>金靴：' + esc(h.topScorer) + '</em></div></div>'; }).join('') + '</div></section>';
    html += '<div class="table-note">' + icon('info', 13) + ' 现实参照：女超/女甲联赛、女足青训中心、女足留洋与女足国家队赛事。女足实力不是凭空上涨——没有联赛、青训与留洋，国家队就会在亚洲杯、世界杯与奥运预选赛上被追上。</div>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * P0：法治与监督（治理结构、裁判体系、预防型廉政）
   * ============================================================ */
  function viewLaw(s, ui) {
    const lo = E.getLawOverview(s);
    const law = lo.state, ref = lo.refOverview, rs = ref.stats, comp = lo.compliance;
    const flagCls = function (v) { return v ? 'ok' : 'warn'; };
    const lawCards = [
      { glyph: '会', title: '会员代表大会', main: '合法性 ' + Math.round(law.congress.legitimacy) + ' · 支持度 ' + Math.round(law.congress.support), sub: '席位 ' + law.congress.seats + ' · 已召开 ' + law.congress.sessions + ' 次' + (law.congress.lastSession >= 0 ? ' · 上次 ' + U.timeLabel(law.congress.lastSession, 0) : ''), ok: law.congress.sessions > 0, note: '地方足协、俱乐部与会员单位对改革议程投票、提意见' },
      { glyph: '执', title: '执委会', main: '独立性 ' + Math.round(law.executive.independence) + ' · 监督 ' + Math.round(law.executive.oversight), sub: '已开会 ' + law.executive.meetings + ' 次', ok: law.executive.independence >= 60, note: '集体决策与对主席权力的制度监督' },
      { glyph: '盟', title: '职业联盟 / 中超公司', main: law.leagueCompany.established ? '已成立 · 独立性 ' + Math.round(law.leagueCompany.independence) : '尚未成立', sub: law.leagueCompany.established ? '俱乐部收入分配占比 ' + Math.round(law.leagueCompany.revenueShare) + '%' : '需政策「足协治理现代化」Lv.2 或行动推进', ok: law.leagueCompany.established, note: '管办分离，俱乐部共同持股、独立运营联赛' },
      { glyph: '工', title: '球员工会', main: law.union.established ? '已成立 · 关系 ' + Math.round(law.union.relation) : '尚未成立', sub: law.union.collectiveAgreement ? '已签署集体协议 · 协商 ' + law.union.talks + ' 轮' : '尚未签署集体协议', ok: law.union.established && law.union.collectiveAgreement, note: '欠薪保障、赛程负荷、伤病与退役安置的集体协商' },
      { glyph: '纪', title: '独立纪律与仲裁', main: (law.discipline.independent ? '纪律独立' : '纪律未独立') + ' · ' + (law.arbitration.independent ? '仲裁独立' : '仲裁未独立'), sub: '纪检待处理 ' + law.discipline.pending + ' 件 · 已处理 ' + law.discipline.handled + ' 件 · 仲裁案件 ' + law.arbitration.cases + ' 件', ok: law.discipline.independent && law.arbitration.independent, note: '外部专家、听证、回避、申诉与公开裁决' },
      { glyph: '地', title: '地方足协会员协会', main: '活跃会员协会 ' + law.localAssociations.active + ' 家 · 关系 ' + Math.round(law.localAssociations.relation), sub: '改革进度 ' + Math.round(law.localAssociations.reform) + '%', ok: law.localAssociations.reform >= 55, note: '基层联赛、教练培训、场地运营的落地抓手' }
    ];
    let html = '<div class="view view-law">';
    html += pageHead('RULE OF LAW & OVERSIGHT', '法治与监督', '足球治理不能只靠主席拍板：会员代表大会、执委会、职业联盟、球员工会、独立纪律与仲裁委员会、地方足协会员协会、裁判体系与预防型合规，共同决定改革能否走得远。治理能力达到 65 后，每季度基础行动点额外 +1。',
      '<div class="head-stat"><span>治理能力</span><strong class="' + (law.capacity >= 65 ? 'pos' : '') + '">' + Math.round(law.capacity) + ' <small>/100</small></strong></div>' +
      '<div class="head-stat"><span>法治指数</span><strong>' + Math.round(law.ruleOfLaw) + ' <small>/100</small></strong></div>' +
      '<div class="head-stat"><span>合规指数</span><strong>' + Math.round(comp.score) + ' <small>/100</small></strong></div>');
    html += p0StatTiles([
      { label: '治理能力', value: Math.round(law.capacity) + '<small>/100</small>', cls: law.capacity >= 65 ? 'pos' : '', sub: '≥65 时每季度行动点 +1 · 当前上限 ' + s.maxAp + ' 点' },
      { label: '法治指数', value: Math.round(law.ruleOfLaw) + '<small>/100</small>', sub: '纪律/仲裁独立、管办分离、会员协会与合规共同决定' },
      { label: '合规指数', value: Math.round(comp.score) + '<small>/100</small>', sub: '申报 ' + (comp.conflictDeclare ? '✔' : '✘') + ' · 礼品 ' + (comp.giftRegister ? '✔' : '✘') + ' · 审计 ' + (comp.auditPublic ? '✔' : '✘') + ' · 举报 ' + (comp.whistleblower ? '✔' : '✘') },
      { label: '职业裁判', value: rs.proCount + '<small>人</small>', sub: '国际级 ' + rs.intlCount + ' 人 · 裁判公信力 ' + Math.round(rs.avgTrust) + ' · 廉洁 ' + Math.round(rs.avgIntegrity) },
      { label: 'VAR 覆盖', value: rs.varCoverage + '<small>%</small>', cls: rs.varCoverage >= 100 ? 'pos' : '', sub: '政策 Lv.1 45% · 行动或政策 Lv.2 达成全覆盖' },
      { label: '判罚准确率', value: num(rs.avgAccuracy, 1) + '<small>%</small>', sub: ref.lastReport ? '重大错漏判 ' + ref.lastReport.majorErrors + ' 次 / 赛季 · 停赛 ' + rs.banned + ' 人' : '赛季结算后更新' }
    ]);
    // 治理结构
    html += '<section class="panel"><div class="panel-head"><div><h3>治理结构：现代足协的制度框架</h3><p>会员代表大会、执委会、职业联盟/中超公司、球员工会、独立纪律仲裁与地方足协共同构成现代足协治理</p></div><span class="faint-tag">政策：' + (lo.policyLevel ? '足协治理现代化 Lv.' + lo.policyLevel : '尚未实施治理现代化政策') + '</span></div>';
    html += '<div class="law-grid">' + lawCards.map(function (c) { return '<article class="law-card ' + (c.ok ? 'is-ok' : '') + '"><div class="law-card-head"><span class="law-glyph">' + c.glyph + '</span><div><h4>' + esc(c.title) + '</h4><strong>' + esc(c.main) + '</strong></div></div><p>' + esc(c.sub) + '</p><em>' + esc(c.note) + '</em></article>'; }).join('') + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 地方足协会员协会已按球风细分为 12 家重点协会：传控、身体冲击、高位压迫等不同风格会影响地方青训方式与政策偏好，关系高低直接影响政策落地。<button type="button" class="link-btn" data-action="switch-tab" data-tab="localfa">前往地方足协页查看与沟通 ' + icon('arrowRight', 12) + '</button></div>';
    html += '<div class="p0-subhead"><h4>治理与集体协商行动</h4><span>同一「法治与监督」板块首次行动消耗 1 行动点，后续顺势推进不额外扣点</span></div>';
    html += '<div class="p0-action-grid">' + ['member_congress', 'league_company', 'union_talks', 'independent_discipline', 'local_fa_reform'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>';
    // 裁判体系
    html += '<section class="panel"><div class="panel-head"><div><h3>裁判与技术官员体系</h3><p>20 名裁判员：等级、职业/兼职、判罚准确率、廉洁度、公信力与执法记录；每半年估算重大错漏判并影响球迷信任与联赛健康</p></div><span class="faint-tag">' + (ref.lastReport ? '上期：重大错漏判 ' + ref.lastReport.majorErrors + ' 次 · 准确率 ' + ref.lastReport.avgAccuracy + '%' : '新赛季尚未结算') + '</span></div>';
    html += '<div class="p0-action-grid p0-action-grid-3">' + ['referee_pro', 'referee_var', 'referee_review'].map(function (id) { return actionCard(s, id); }).join('') + '</div>';
    html += '<div class="p0-table-wrap"><table class="p0-table"><thead><tr><th class="tl">裁判</th><th>年龄</th><th class="tl">等级</th><th class="tl">类型</th><th>准确率</th><th>廉洁</th><th>公信力</th><th>执法</th><th>错漏判</th><th>状态</th></tr></thead><tbody>' + ref.pool.slice(0, 12).map(function (r) {
      const lvlCls = r.level === '国际级' ? 'pos' : r.level === '国家级' ? 'warn' : 'neu';
      return '<tr><td class="tl"><strong>' + esc(r.name) + '</strong></td><td>' + r.age + '</td><td class="tl"><span class="p0-badge ' + lvlCls + '">' + esc(r.level) + '</span></td><td class="tl">' + (r.professional ? '职业裁判' : '兼职') + '</td><td class="' + (r.accuracy >= 78 ? 'pos' : r.accuracy < 70 ? 'neg' : '') + '">' + num(r.accuracy, 1) + '%</td><td class="' + (r.integrity >= 72 ? 'pos' : r.integrity < 55 ? 'neg' : '') + '">' + Math.round(r.integrity) + '</td><td>' + Math.round(r.trust) + '</td><td>' + r.matches + '</td><td>' + r.errors + '</td><td>' + (r.banned > 0 ? '<em class="neg">停赛 ' + r.banned + ' 场</em>' : '<em class="pos">在岗</em>') + '</td></tr>';
    }).join('') + '</tbody></table></div><div class="table-note">' + icon('info', 13) + ' 政策「裁判职业化与赛风赛纪」：Lv1 职业合同与公开评议、Lv2 VAR 全覆盖与判罚录音公开、Lv3 区域裁判外派与亚足联联合培养。让关键判罚更准确、更经得起回看。</div></section>';
    // 预防型廉政
    html += '<section class="panel"><div class="panel-head"><div><h3>合规与监督制度</h3><p>把监督做在前面：利益冲突申报、亲属回避、礼品礼金登记、重大事项报告、审计公开与举报核查，让权力运行更规范、更透明。</p></div><span class="p0-status ' + (comp.score >= 60 ? 'ok' : 'warn') + '">合规指数 ' + Math.round(comp.score) + ' / 100</span></div>';
    html += '<div class="law-check-grid">' + lo.checklist.map(function (c, i) {
      const ids = ['integrity_declare', 'integrity_gift', 'integrity_audit', 'integrity_whistle'];
      return '<div class="law-check ' + (c.done ? 'is-done' : '') + '"><div class="law-check-head"><span>' + (c.done ? icon('check', 13) : (i + 1)) + '</span><strong>' + esc(c.label) + '</strong><em class="' + (c.done ? 'pos' : 'neg') + '">' + (c.done ? '已建立' : '未建立') + '</em></div><p>' + esc(c.desc) + '</p></div>';
    }).join('') + '</div>';
    html += '<div class="p0-action-grid">' + ['integrity_declare', 'integrity_gift', 'integrity_audit', 'integrity_whistle'].map(function (id) { return actionCard(s, id); }).join('') + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 制度越健全、账本越透明，足协的公信力与治理能力就越强；' + '<button type="button" class="link-btn" data-action="switch-tab" data-tab="finance">前往财务与预算查看收支账本</button></div></section>';
    // 纪律处罚工具箱（P1/P2）
    const snOv = E.getSanctionsOverview(s);
    html += '<section class="panel sanctions-panel"><div class="panel-head"><div><h3>纪律处罚工具箱</h3><p>对欠薪、财务违规、看台暴力、歧视与腐败关联俱乐部，可实施扣分、罚款、转会禁令、空场/取消主场与取消准入资格；独立纪律与仲裁、审计公开越完善，处罚越能服众。</p></div><span class="faint-tag">生效中处罚 ' + snOv.active.length + ' 项</span></div>';
    html += '<div class="p0-action-grid" style="margin-bottom:10px">' + actionCard(s, 'sanction_enforce') + '<div class="sanction-note">' + icon('info', 14) + ' <span>转会禁令会让俱乐部在接下来的转会窗无法注册新球员；空场处罚会削减主场收入；扣分直接影响联赛排名；取消准入资格将由低级别俱乐部递补。处罚不是目的，让俱乐部敬畏规则、让球员拿到工资才是。</span></div></div>';
    if (snOv.active.length) html += '<div class="p0-free-list"><span>生效中：</span>' + snOv.active.map(function (a) { return '<em>' + esc(a.clubName) + ' · ' + (a.type === 'transfer_ban' ? '转会禁令' : a.type === 'stadium_ban' ? '空场/取消主场' : a.type) + '（剩 ' + a.remaining + ' 阶段）</em>'; }).join('') + '</div>';
    if (snOv.history.length) html += '<div class="history-list" style="margin-top:10px">' + snOv.history.slice(0, 8).map(function (h) { return '<div class="history-row"><span>' + U.timeLabel(h.turn, 0) + '</span><div><strong>' + esc(h.detail || ((h.clubName ? h.clubName + '：' : '') + h.type)) + '</strong><em>' + esc((h.clubName ? h.clubName + ' · ' : '') + h.type) + '</em></div></div>'; }).join('') + '</div>';
    else html += '<div class="empty-block small"><p>尚未实施纪律处罚。当俱乐部出现欠薪、财务违规或赛风赛纪问题时，可使用上方行动开展专项整治。</p></div>';
    html += '</section>';
    if (lo.history.length) html += '<section class="panel"><div class="panel-head"><div><h3>法治与监督大事记</h3><p>治理、裁判与合规制度演进记录</p></div></div><div class="history-list">' + lo.history.map(function (h) { return '<div class="history-row"><span>' + U.timeLabel(h.turn, 0) + '</span><div><strong>' + esc(h.text) + '</strong><em>' + esc(h.type === 'integrity' ? '预防廉政' : h.type === 'law' ? '治理法治' : '监督') + '</em></div></div>'; }).join('') + '</div></section>';
    html += '<div class="table-note">' + icon('info', 13) + ' 现实参照：《中国足球协会章程》会员代表大会与执委会、管办分离与职业联盟、球员工会集体协商、独立纪律/仲裁与体育仲裁、裁判职业化与 VAR、利益冲突申报与审计公开。制度不是装饰，而是让改革行稳致远的保障。</div>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * P1/P2：社会与区域（社会足球、球迷文化、反兴奋剂与保障、区域差异与地方财政）
   * ============================================================ */
  function viewSociety(s, ui) {
    const so = E.getSocietyOverview(s);
    const st = so.state, ss = so.stats;
    const rg = E.getRegionsOverview(s);
    const ad = E.getAntidopingOverview(s);
    const ads = ad.stats;
    let html = '<div class="view view-society">';
    html += pageHead('SOCIETY & REGIONS', '社会与区域', '足球不只有国家队和职业联赛：县域与乡村球场、社区与职工联赛、五人制与沙滩足球、残障与公益足球，决定足球人口的厚度；会员制、票务、安保与球场资产决定俱乐部与球迷的关系；七大区域的经济、足球传统、青训与地方债务差异，决定中国足球能否均衡发展。',
      '<div class="head-stat"><span>社会足球参与指数</span><strong>' + Math.round(ss.participation) + ' <small>/100</small></strong></div>' +
      '<div class="head-stat"><span>球迷文化指数</span><strong>' + Math.round(ss.fanCulture) + ' <small>/100</small></strong></div>' +
      '<div class="head-stat"><span>区域足球指数均值</span><strong>' + num(rg.avgIndex, 1) + ' <small>/100</small></strong></div>');
    html += p0StatTiles([
      { label: '社会足球参与指数', value: Math.round(ss.participation) + '<small>/100</small>', cls: ss.participation >= 60 ? 'pos' : '', sub: '场地 ' + Math.round(ss.facilities) + ' · 县级覆盖 ' + Math.round(ss.countyCoverage) + '% · 社区 ' + Math.round(ss.community) },
      { label: '五人制 / 沙滩 / 残障', value: Math.round(ss.fiveASide) + ' / ' + Math.round(ss.beach) + ' / ' + Math.round(ss.disabled), sub: '五人制、沙滩足球与残障/公益足球发展水平' },
      { label: '会员制俱乐部 / 球迷文化', value: ss.membershipClubs + '<small>家</small>', sub: '球迷文化指数 ' + Math.round(ss.fanCulture) + ' · 票务 ' + Math.round(ss.ticketIntegrity) + ' · 安保 ' + Math.round(ss.stadiumSafety) + ' · 球场运营 ' + Math.round(ss.stadiumAsset) },
      { label: '反兴奋剂抽检 / 阳性', value: ads.tests + '<small>例 / ' + ads.positives + ' 阳</small>', cls: ads.positives > 0 ? 'neg' : '', sub: (ads.program ? '检查与行踪申报已建立' : '尚未建立常态化检测') + ' · 教育 ' + (ads.education ? '✔' : '✘') + ' · 生物护照 ' + (ads.passport ? '✔' : '✘') + ' · 球员保障 ' + (ads.welfare ? '✔' : '✘') },
      { label: '区域足球指数均值', value: num(rg.avgIndex, 1) + '<small>/100</small>', sub: '7 大区域 · 均衡基金已投入 ' + num(rg.fundUsed || 0, 1) + ' 亿 · 累计 ' + rg.fundCount + ' 期' },
      { label: '地方足球债务', value: num(rg.totalLocalDebt, 1) + '<small>亿</small>', sub: '地方财政与城投约束 · 区域均衡基金可缓解欠发达地区压力' }
    ]);
    // 社会足球
    html += '<section class="panel society-panel"><div class="panel-head"><div><h3>社会足球：扩大足球人口的厚度</h3><p>县域足球与乡村球场、城市社区与职工联赛、五人制与沙滩足球、残障与公益足球、全运会/省运会改革——每一项都在为足球人口、群众参与与青训选材打地基。</p></div><button class="link-btn" data-action="switch-tab" data-tab="policies">相关政策 ' + icon('arrowRight', 13) + '</button></div>';
    html += '<div class="society-metric-grid">' + [
      { label: '场地设施', value: ss.facilities, note: '社区、校园与公共球场供给' },
      { label: '县级足球覆盖', value: ss.countyCoverage, note: '县县有联赛、镇镇有球场' },
      { label: '社区足球', value: ss.community, note: '社区联赛与草根俱乐部' },
      { label: '职工足球', value: ss.workers, note: '企业、行业与单位联赛' },
      { label: '五人制', value: ss.fiveASide, note: '五人制城市联赛与校园五人制' },
      { label: '沙滩足球', value: ss.beach, note: '沙滩足球赛事与场地' },
      { label: '残障/公益足球', value: ss.disabled, note: '盲人、轮椅足球与公益项目' },
      { label: '综合参与指数', value: ss.participation, note: '经常参加足球运动人口代理指标' }
    ].map(function (x) { return '<div class="society-metric"><div class="sm-top"><span>' + esc(x.label) + '</span><strong>' + Math.round(x.value) + '</strong></div><div class="bar ' + U.barTone(x.value) + '"><i style="width:' + clampPct(x.value) + '%"></i></div><em>' + esc(x.note) + '</em></div>'; }).join('') + '</div>';
    html += '<div class="p0-action-grid p0-action-grid-3">' + ['county_football', 'community_league', 'five_a_side', 'disabled_football', 'national_games'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>';
    // 球迷文化与球场运营
    html += '<section class="panel society-panel"><div class="panel-head"><div><h3>球迷文化 · 会员制 · 票务安保 · 球场资产</h3><p>俱乐部不只是投资人的球队：会员制与社区股权、票务实名制与反黄牛、看台安保与反歧视、球场资产运营与社区共享，让俱乐部真正属于城市与球迷。</p></div></div>';
    html += '<div class="fan-culture-grid">' + [
      { label: '会员制与社区股权', value: ss.membershipClubs >= 16 ? '16 家' : ss.membershipClubs + ' 家', note: '球迷参与俱乐部治理与社区股权', done: ss.membershipClubs > 0 },
      { label: '票务实名制与反黄牛', value: ss.ticketIntegrity + ' / 100', note: '实名购票、官方转售与动态票价', done: !!st.actions.ticketIntegrity },
      { label: '看台安保与反歧视', value: ss.stadiumSafety + ' / 100', note: '客队隔离、黑名单与反歧视行动计划', done: !!st.actions.stadiumSafety },
      { label: '球场资产运营与社区共享', value: ss.stadiumAsset + ' / 100', note: '非比赛日开放、社区与校园共享', done: !!st.actions.stadiumAsset },
      { label: '球迷组织与看台文化', value: ss.fanGroups + ' / 100', note: '球迷协会、助威文化与客场文化', done: ss.fanGroups >= 55 }
    ].map(function (x) { return '<div class="fan-culture-card ' + (x.done ? 'is-done' : '') + '"><div class="fcc-top"><span>' + esc(x.label) + '</span><em class="' + (x.done ? 'pos' : 'neg') + '">' + (x.done ? '已建立' : '建设中') + '</em></div><strong>' + esc(x.value) + '</strong><p>' + esc(x.note) + '</p></div>'; }).join('') + '</div>';
    html += '<div class="p0-action-grid">' + ['club_membership', 'ticket_integrity', 'stadium_safety', 'stadium_asset'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>';
    // 反兴奋剂与球员保障
    html += '<section class="panel society-panel"><div class="panel-head"><div><h3>反兴奋剂常态化与球员保障</h3><p>反兴奋剂不只是事件文本：检测与行踪申报、教育与生物护照、球员心理健康/保险/退役保障，共同守住干净足球与球员尊严。</p></div><span class="p0-status ' + (ads.program ? 'ok' : 'warn') + '">' + (ads.program ? '常态化检测已建立' : '尚未建立常态化检测') + '</span></div>';
    html += '<div class="antidoping-grid">' + [
      { label: '检查与行踪申报', value: ads.program ? '已建立' : '未建立', note: '赛内赛外抽检与球员行踪申报', done: ads.program },
      { label: '教育与生物护照', value: ads.education ? '已建立' : '未建立', note: '反兴奋剂教育、用药豁免与生物护照', done: ads.education },
      { label: '球员保障体系', value: ads.welfare ? '已建立' : '未建立', note: '心理健康、伤病保险、欠薪法律援助与退役保障', done: ads.welfare },
      { label: '历史抽检 / 阳性 / 禁赛', value: ads.tests + ' / ' + ads.positives + ' / ' + ads.bannedCount, note: '累计抽检、阳性与禁赛人数', done: ads.positives === 0 }
    ].map(function (x) { return '<div class="antidoping-card ' + (x.done ? 'is-done' : '') + '"><div class="ad-top"><span>' + esc(x.label) + '</span><em class="' + (x.done ? 'pos' : 'neg') + '">' + (x.done ? 'OK' : '待完善') + '</em></div><strong>' + esc(x.value) + '</strong><p>' + esc(x.note) + '</p></div>'; }).join('') + '</div>';
    html += '<div class="p0-action-grid p0-action-grid-3">' + ['antidoping_program', 'antidoping_edu', 'player_welfare'].map(function (id) { return actionCard(s, id); }).join('') + '</div>';
    if ((ad.banned || []).length || (ad.history || []).length) html += '<div class="history-list" style="margin-top:10px">' + (ad.banned || []).slice(0, 5).map(function (b) { return '<div class="history-row"><span>禁赛</span><div><strong>' + esc(b.name) + '（' + esc(b.club || '') + '）' + esc(b.substance || '') + '阳性，禁赛 ' + b.stages + ' 阶段</strong></div></div>'; }).join('') + (ad.history || []).slice(0, 4).map(function (h) { return '<div class="history-row"><span>' + U.timeLabel(h.turn, 0) + '</span><div><strong>' + esc(h.text) + '</strong></div></div>'; }).join('') + '</div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 现实参照：中国反兴奋剂中心赛内赛外检查、世界反兴奋剂条例（WADA）行踪申报与运动员生物护照、球员心理健康与退役转型保障。反兴奋剂制度建立后每半年自动抽检，教育与生物护照可降低阳性概率；阳性将禁赛并影响清廉与球迷信任。</div></section>';
    // 区域足球与地方财政
    html += '<section class="panel society-panel"><div class="panel-head"><div><h3>区域足球与地方财政</h3><p>全国七大区域在经济、足球传统、青训产出、球迷基础与地方债务上差异明显：经济与财政影响俱乐部营收、股东支持与城投项目；区域均衡基金可向欠发达地区转移支付，缩小差距。</p></div><span class="faint-tag">区域足球指数均值 ' + num(rg.avgIndex, 1) + ' · 地方足球债务 ' + num(rg.totalLocalDebt, 1) + ' 亿</span></div>';
    html += '<div class="region-grid">' + rg.list.map(function (r) {
      return '<article class="region-card ' + (r.index < rg.avgIndex - 5 ? 'is-lagging' : '') + '"><div class="region-head"><span class="region-name">' + esc(r.name) + '</span><span class="region-index">' + num(r.index, 1) + '</span></div><div class="region-bars"><div><span>经济</span><div class="bar mini ' + U.barTone(r.economy) + '"><i style="width:' + clampPct(r.economy) + '%"></i></div><b>' + Math.round(r.economy) + '</b></div><div><span>足球传统</span><div class="bar mini ' + U.barTone(r.football) + '"><i style="width:' + clampPct(r.football) + '%"></i></div><b>' + Math.round(r.football) + '</b></div><div><span>青训产出</span><div class="bar mini ' + U.barTone(r.youth) + '"><i style="width:' + clampPct(r.youth) + '%"></i></div><b>' + Math.round(r.youth) + '</b></div><div><span>球迷基础</span><div class="bar mini ' + U.barTone(r.fans) + '"><i style="width:' + clampPct(r.fans) + '%"></i></div><b>' + Math.round(r.fans) + '</b></div></div><div class="region-foot"><span>职业俱乐部 <b>' + r.proClubs + '</b> 家（中超 ' + r.topClubs + '）</span><span>地方债务 <b class="' + (r.localDebt >= 60 ? 'neg' : '') + '">' + num(r.localDebt, 1) + ' 亿</b></span></div></article>';
    }).join('') + '</div>';
    html += '<div class="p0-action-grid" style="margin-top:10px">' + actionCard(s, 'regional_fund') + '<div class="region-history-note">' + icon('info', 14) + ' <div><strong>区域均衡基金记录</strong><p>' + (rg.history.length ? rg.history.slice(0, 4).map(function (h) { return h.text; }).join('；') : '尚未拨付区域均衡基金') + '</p></div></div></div>';
    html += '<div class="table-note">' + icon('info', 13) + ' 现实参照：中国东中西部与东北足球发展差异、地方财政与城投债务约束、县域足球与乡村振兴、全国足球发展重点城市。区域经济影响俱乐部营收与股东支持；地方债务高企会限制城投与足球城投入。</div></section>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 存档管理：3 个手动存档位（自动存档仍由 app.js 持续写入）
   * ============================================================ */
  const SAVE_SLOT_COUNT = 3;
  const SAVE_SLOT_PREFIX = 'cfr_manual_slot_';
  function readSaveSlot(slot) {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(SAVE_SLOT_PREFIX + slot);
      if (!raw) return null;
      const entry = JSON.parse(raw);
      if (!entry || !entry.state) return null;
      return entry;
    } catch (e) { return null; }
  }
  function getSaveSlotList() {
    const out = [];
    for (let i = 1; i <= SAVE_SLOT_COUNT; i++) out.push({ slot: i, entry: readSaveSlot(i) });
    return out;
  }
  function describeSaveEntry(entry) {
    const s = (entry && entry.state) || {};
    const p = E.periodInfo(s.turn || 0, s.quarter || 0);
    const c = s.career || {};
    const dep = c.status === 'department' && E.DEPARTMENT_MAP ? E.DEPARTMENT_MAP[c.departmentId] : null;
    let role = (E.termNumberLabel ? E.termNumberLabel(c.termNumber || s.term || 1) : ('第 ' + (s.term || 1) + ' 任期'));
    if (s.gameOver) role = '任期已结束';
    else if (dep) role = '蛰伏期 · ' + dep.name;
    else role = role + ' · 足协主席';
    const diff = (D.DIFFICULTIES && D.DIFFICULTIES[s.difficulty]) || { name: s.difficulty || '标准' };
    const totalPol = Object.keys(s.policies || {}).reduce(function (a, k) { return a + (s.policies[k] || 0); }, 0);
    const m = s.metrics || {};
    let savedText = '';
    if (entry && entry.savedAt) {
      try {
        savedText = new Date(entry.savedAt).toLocaleString('zh-CN', { hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      } catch (e) { savedText = ''; }
    }
    return {
      period: p.label, role: role, difficulty: diff.name, funds: s.funds, political: s.political,
      integrity: m.integrity, youthQuality: m.youthQuality, seniorStrength: m.seniorStrength,
      totalPol: totalPol, ach: (s.achievements || []).length, savedText: savedText,
      pendingPromises: !c.openingPromiseDone && (s.turn || 0) === 0 && !s.gameOver
    };
  }
  function saveSlotCards(s, opts) {
    opts = opts || {};
    const canSave = !!(opts.canSave && s);
    return getSaveSlotList().map(function (x) {
      const slot = x.slot, entry = x.entry;
      let html = '<article class="save-slot-card ' + (entry ? 'is-filled' : 'is-empty') + '">';
      html += '<div class="ss-head"><span class="ss-num">' + slot + '</span><div class="ss-title"><span class="eyebrow">SLOT ' + slot + '</span><h3>存档位 ' + slot + '</h3></div><em class="ss-state">' + (entry ? '已存档' : '空存档位') + '</em></div>';
      if (!entry) {
        html += '<div class="ss-empty"><div class="ss-empty-ico">' + icon('save', 26) + '</div><p>还没有手动存档。<br>' + (canSave ? '把当前进度保存到这里，方便随时读回。' : '开始游戏后即可把进度保存到存档位。') + '</p></div>';
      } else {
        const m = describeSaveEntry(entry);
        html += '<div class="ss-meta"><div class="ss-period"><strong>' + esc(m.period) + '</strong><span>' + esc(m.difficulty) + '难度</span></div><span class="ss-role">' + esc(m.role) + '</span></div>';
        html += '<div class="ss-stats"><div><span>资金</span><strong>' + num(m.funds, 1) + '<small>亿</small></strong></div><div><span>政治资本</span><strong>' + Math.round(m.political || 0) + '</strong></div><div><span>清廉指数</span><strong>' + Math.round(m.integrity || 0) + '</strong></div><div><span>青训质量</span><strong>' + num(m.youthQuality || 0, 1) + '</strong></div><div><span>男足实力</span><strong>' + num(m.seniorStrength || 0, 1) + '</strong></div><div><span>改革台阶</span><strong>' + m.totalPol + '<small>级</small></strong></div></div>';
        html += '<div class="ss-foot-info">' + icon('clock', 12) + ' 保存于 ' + esc(m.savedText || '—') + ' · 里程碑 ' + m.ach + ' 项' + (m.pendingPromises ? ' · <b>待公布就任承诺</b>' : '') + '</div>';
      }
      html += '<div class="ss-actions">';
      if (entry) {
        html += '<button type="button" class="btn btn-primary btn-sm" data-action="load-slot" data-slot="' + slot + '">' + icon('play', 13) + ' 读取存档</button>';
        if (canSave) html += '<button type="button" class="btn btn-outline btn-sm" data-action="save-slot" data-slot="' + slot + '">' + icon('save', 13) + ' 覆盖保存</button>';
        html += '<button type="button" class="btn btn-ghost btn-sm" data-action="delete-slot" data-slot="' + slot + '">' + icon('x', 13) + ' 删除</button>';
      } else {
        html += '<button type="button" class="btn btn-dark btn-sm" data-action="save-slot" data-slot="' + slot + '" ' + (canSave ? '' : 'disabled') + '>' + icon('save', 13) + ' 保存当前进度</button>';
        if (!canSave) html += '<span class="ss-disabled-note">当前没有进行中的游戏</span>';
      }
      html += '</div></article>';
      return html;
    }).join('');
  }
  function viewSaves(s) {
    const slots = getSaveSlotList();
    const filled = slots.filter(function (x) { return !!x.entry; }).length;
    const p = s ? E.periodInfo(s.turn || 0, s.quarter || 0) : null;
    let html = '<div class="view view-saves">';
    html += pageHead('SAVE & LOAD', '存档管理', '这里集中管理手动存档：最多 3 个手动存档位，可随时保存当前进度、读取任意存档或删除旧档。<br>另有自动存档：每次决策、推进季度与操作后都会自动保存到当前浏览器；读取手动存档会用该存档覆盖自动存档中的当前进度。',
      '<div class="head-stat"><span>手动存档位</span><strong>' + filled + ' <small>/ ' + SAVE_SLOT_COUNT + '</small></strong></div>' + (p ? '<div class="head-stat"><span>当前进度</span><strong>' + esc(p.label) + '</strong></div>' : ''));
    html += '<div class="save-slots-grid">' + saveSlotCards(s, { canSave: !!s }) + '</div>';
    html += '<section class="panel save-info-panel"><div class="panel-head"><div><h3>存档说明与跨设备转移</h3><p>自动存档 + 3 个手动存档位；需要换电脑或手机继续玩时，用“导出存档 / 导入存档”把进度带走。</p></div></div><div class="save-info-grid">' +
      '<div><strong>自动存档</strong><p>每个操作后自动保存当前进度，无需手动操作；读取手动存档位会覆盖自动存档中的当前进度。</p></div>' +
      '<div><strong>3 个手动存档位</strong><p>建议在不同任期节点各存一个档（如就任、任期考核前、下课蛰伏前），方便回看或重玩。</p></div>' +
      '<div><strong>跨设备存档</strong><p>存档只保存在当前浏览器；导出存档可下载 .json 文件或复制存档码，在另一台设备导入即可继续。</p></div>' +
      '</div><div class="save-info-actions"><button type="button" class="btn btn-outline" data-action="open-save-transfer" data-mode="export">' + icon('arrowUp', 14) + ' 导出存档</button><button type="button" class="btn btn-outline" data-action="open-save-transfer" data-mode="import">' + icon('arrowDown', 14) + ' 导入存档</button><button type="button" class="btn btn-ghost" data-action="switch-tab" data-tab="overview">' + icon('dashboard', 14) + ' 返回总览</button></div></section>';
    html += '</div>';
    return html;
  }

  global.CFR_VIEWS = {
    overview: viewOverview, finance: viewFinance, enterprises: viewEnterprises, policies: viewPolicies, youth: viewYouth, league: viewLeague, clubs: viewClubs, agents: viewAgents,
    national: viewNational, women: viewWomen, overseas: viewOverseas, city: viewCity, media: viewMedia, fans: viewFans, governance: viewGovernance, localfa: viewLocalFA, law: viewLaw, society: viewSociety, saves: viewSaves, rulebook: viewRulebook,
    saveSlotCards: saveSlotCards
  };
})(window);
