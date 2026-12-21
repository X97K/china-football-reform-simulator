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
  function getCityDef(s) { return s.city.cityId ? E.CITY_MAP[s.city.cityId] : null; }
  function getModel(s) { return s.city.modelId ? E.MODEL_MAP[s.city.modelId] : null; }

  function factionChips(factions) {
    if (!factions) return '';
    return fxFromEffects(factions);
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
    const players = s.youth.players.filter(function (p) { return E.ageToGroup(p.age) === g.key; }).sort(function (a, b) { return b.potential - a.potential; });
    const ti = E.getTacticInfo(s, 'age:' + g.key);
    const styleKey = s.tactics.age[g.key];
    const avgPot = players.length ? Math.round(players.reduce(function (a, p) { return a + p.potential; }, 0) / players.length) : 0;
    const topPot = players.length ? Math.round(Math.max.apply(null, players.map(function (p) { return p.potential; }))) : 0;
    const mastery = coach.mastery || {};
    const curMastery = Math.round(ti.coachMastery != null ? ti.coachMastery : (mastery[styleKey] || 45));
    const attrs = coach.attrs || { tactical: coach.quality, youthDev: coach.quality, communication: coach.quality, fitness: coach.quality, gk: coach.quality };
    const staff = coach.staff || { assistants: coach.assistants || 2, gk: 1, fitness: 1, analyst: 0 };
    let html = '<article class="age-panel">';
    html += '<div class="age-head"><div class="age-title"><span class="age-badge">' + g.key.toUpperCase() + '</span><div><h4>' + esc(g.name) + ' <em>' + esc(g.range) + '</em></h4><p>' + esc(g.focus) + '</p></div></div><span class="fit-chip ' + (ti.bonus >= 4 ? 'great' : ti.bonus >= 2 ? 'good' : ti.bonus >= 0 ? 'mid' : 'low') + '" title="适配度由该风格球员比重与主教练对风格的熟练度共同决定">适配 ' + ti.fit + '% · 战力 ' + (ti.bonus >= 0 ? '+' : '') + ti.bonus.toFixed(1) + '</span></div>';
    html += '<div class="coach-line"><span class="coach-ico">' + icon('user', 15) + '</span><div class="coach-info"><strong>' + esc(coach.name) + '<em>' + coach.age + ' 岁 · ' + esc(coach.license) + '</em></strong><span>专长 ' + esc(styleNameOf(coach.style)) + '（' + Math.round(mastery[coach.style] || 0) + '）· 副修 ' + esc(styleNameOf(coach.secondaryStyle)) + '（' + Math.round(mastery[coach.secondaryStyle] || 0) + '）</span><span class="coach-staff">助教 ' + staff.assistants + ' · 门将 ' + staff.gk + ' · 体能 ' + staff.fitness + ' · 分析 ' + staff.analyst + '</span></div><div class="coach-q"><span>综合</span><div class="bar mini ' + U.barTone(coach.quality) + '"><i style="width:' + clampPct(coach.quality) + '%"></i></div><b>' + Math.round(coach.quality) + '</b></div></div>';
    html += '<div class="coach-attrs"><span>战术 <b>' + Math.round(attrs.tactical) + '</b></span><span>育才 <b>' + Math.round(attrs.youthDev) + '</b></span><span>沟通 <b>' + Math.round(attrs.communication) + '</b></span><span>体能 <b>' + Math.round(attrs.fitness) + '</b></span><span>门将 <b>' + Math.round(attrs.gk) + '</b></span><em>对「' + esc(ti.styleName) + '」熟练 ' + curMastery + '</em></div>';
    html += '<div class="style-select"><span class="flabel">主打风格</span><div class="style-pill-row">' + D.TACTIC_ORDER.map(function (k) {
      const t = D.TACTICS[k];
      const m = mastery[k] || 0;
      return '<button type="button" class="style-pill ' + (styleKey === k ? 'active' : '') + (m >= 60 ? ' is-mastered' : '') + '" data-action="set-age-style" data-group="' + g.key + '" data-style="' + k + '" style="--st:' + t.color + ';--st-soft:' + t.soft + '" title="' + esc(t.desc) + '（主教练熟练度 ' + Math.round(m) + '）">' + esc(t.name) + '</button>';
    }).join('') + '</div></div>';
    if (curMastery < 55) html += '<div class="age-warn">' + icon('alert', 13) + ' 主教练对「' + esc(ti.styleName) + '」的熟练度只有 ' + curMastery + '（低于 55），临场与训练适配明显受限；可改打主帅专长流派，或用“青训教练研修营／外派教练赴欧研修”提升熟练度。</div>';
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
    let html = '<section class="panel coach-sys-panel"><div class="panel-head"><div><h3>青训教练培养体系</h3><p>参考 UEFA／亚足联与中国足协的 D—C—B—A—职业级执照阶梯，以及德国（C / B / A / Pro 及青训方向）、日本（少儿级与 C／D—S 级）的教练培养路径：在册规模、持证结构、讲师、外籍／留洋教练与战术流派储备，共同决定六个年龄段梯队的训练质量。</p></div><div class="coach-sys-badge"><span>六段主帅平均水准</span><b>' + avgCoach + '</b></div></div>';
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
    html += '<div class="coach-actions"><div class="coach-actions-head"><h5>教练培养行动</h5><span>每阶段各可执行一次：研修营提升五项能力，外派赴欧拓展战术流派熟练度</span></div><div class="coach-action-grid">' + actionCard(s, 'edu_meeting') + actionCard(s, 'coach_seminar') + actionCard(s, 'coach_abroad') + '</div></div>';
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
    let html = '<article class="action-card ' + (st.ok ? '' : 'is-disabled') + '">';
    html += '<div class="action-head"><div class="action-glyph">' + esc(act.glyph) + '</div><div><h4>' + esc(act.name) + '</h4><div class="action-meta"><span>' + icon('target', 13) + ' ' + act.ap + ' 行动点</span><span>' + icon('coin', 13) + ' ' + act.cost + ' 亿</span></div></div></div>';
    html += '<p class="action-desc">' + esc(act.desc) + '</p>';
    html += '<div class="action-fx">' + fxFromEffects(act.effects) + '</div>';
    html += '<div class="action-foot">';
    if (s.flags.actionUsage && s.flags.actionUsage[id]) html += '<span class="done-tag">' + icon('check', 13) + ' 本阶段已执行</span>';
    else if (st.ok) html += '<button type="button" class="btn btn-sm btn-dark" data-action="do-action" data-id="' + id + '">' + esc(opts.btnText || '执行行动') + ' ' + icon('arrowRight', 14) + '</button>';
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
      '<span class="news-time">' + U.timeLabel(n.turn) + '</span></div>' +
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
      { label: '足球城进入成熟运营', value: s.city.phase, target: 4, pct: clampPct(s.city.phase / 4 * 100), text: U.phaseName(s.city.phase), done: s.city.phase >= 4 }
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
    if (s.risk >= 65) return '廉政风险正在累积。纪检部门的视线已经靠近，一次不当决策就可能让整个改革议程失速。';
    if ((c.termNumber || s.term) === 1 && s.turn === 0) return '新任期刚刚开始。青训、联赛、治理、城市与国家队都在等你的第一份日程表。';
    const picks = [];
    if (m.seniorStrength >= 62) picks.push('国家队的表现让舆论罕见地有了耐心');
    if (m.youthPop >= 35) picks.push('操场上的孩子明显多了起来');
    if (m.balance >= 65) picks.push('体教两套系统开始学会同桌议事');
    if (s.city.phase >= 3) picks.push(getCityDef(s).name + '的足球城正在改变城市周末的样子');
    if (m.fanTrust < 42) picks.push('看台上的耐心正在被消耗');
    if (m.leagueHealth < 42) picks.push('联赛仍在为过去的欠账买单');
    if (m.integrity < 42) picks.push('公信力依旧是最大的短板');
    if (s.factions.capital < 32) picks.push('资本阵营的耐心已接近临界点');
    if (s.factions.edu < 32) picks.push('教育系统的配合正在变冷');
    if (!picks.length) picks.push('各项指标仍在低位徘徊，改革还没有形成势头');
    return '目前' + picks.slice(0, 2).join('；') + '。每个阶段只有 3 点行动点，把力气用在最要紧的地方。';
  }

  const CHART_SERIES = [
    { key: 'youthQuality', name: '青训质量', color: '#2F7D5B' },
    { key: 'seniorStrength', name: '男足实力', color: '#BF3A2B' },
    { key: 'leagueHealth', name: '联赛健康', color: '#255C8A' },
    { key: 'integrity', name: '清廉指数', color: '#B08A3E' }
  ];

  function viewOverview(s) {
    const m = s.metrics, dims = E.getDimensionScores(s), p = E.periodInfo(s.turn);
    const ti = E.getTermInfo(s);
    const activeTurn = s.gameOver ? 8 : ti.active;
    const activeIdx = Math.min(8, Math.max(1, activeTurn));
    const pending = s.events.pending || [];
    const goals = getGoals(s);
    const hist = s.history;
    const series = function (key) { return hist.map(function (h) { return h.metrics[key]; }); };
    const fifa = E.getFifaRank(s), asia = E.getAsiaRank(s);
    const cityDef = getCityDef(s), cityModel = getModel(s);
    const cityRates = E.getCityRates(s);

    let html = '<div class="view view-overview">';

    if (s.gameOver) {
      const go = s.gameOver;
      html += '<div class="result-banner"><div class="result-banner-main"><span class="grade-badge ' + U.gradeClass(go.evaluation.grade) + '">' + esc(go.evaluation.grade) + '</span><div><div class="eyebrow">任期结束 · ' + esc(go.reason) + '</div><h2>' + esc(go.evaluation.legacy.title) + '</h2><p>' + esc(go.evaluation.legacy.desc) + '</p></div></div><button class="btn btn-gold" data-action="open-final">查看任期评价 ' + icon('arrowRight', 15) + '</button></div>';
    }

    html += '<section class="hero-card">' +
      '<div class="hero-main">' +
      '<div class="eyebrow light">' + esc(ti.inDept ? ti.label : E.termNumberLabel(ti.termNumber)) + ' · ' + esc(p.label) + (s.gameOver ? '' : ' · 第 ' + activeIdx + ' / 8 阶段') + '</div>' +
      '<h1 class="hero-title">' + (s.gameOver ? '任期终章' : ti.inDept ? ('蛰伏期 · ' + esc(ti.department ? ti.department.role : '部门')) : '主席办公室') + '</h1>' +
      '<p class="hero-text">' + esc(deskBrief(s)) + '</p>' +
      '<div class="hero-mini">' +
      '<div><span>FIFA 排名</span><strong>第 ' + fifa + ' 位</strong></div>' +
      '<div><span>亚洲排名</span><strong>第 ' + asia + ' 位</strong></div>' +
      '<div><span>体教融合</span><strong>' + Math.round(m.balance) + '</strong></div>' +
      '<div><span>廉政风险</span><strong class="' + (s.risk >= 60 ? 't-warn' : '') + '">' + Math.round(s.risk) + '</strong></div>' +
      '</div>' +
      '<div class="hero-actions">' +
      (pending.length && !s.gameOver ? '<button class="btn btn-primary" data-action="handle-events">' + icon('message', 16) + ' 处理待办事件（' + pending.length + '）</button>' : '') +
      (!pending.length && !s.gameOver ? '<button class="btn btn-ghost-light" data-action="request-end-turn">' + icon('play', 15) + ' 推进至下一阶段</button>' : '') +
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
      value: Math.round(m.integrity), unit: '/ 100', sub: '廉政风险 ' + Math.round(s.risk) + ' · 政治资本 ' + Math.round(s.political),
      spark: { values: series('integrity') }, delta: currentDeltaText(s, 'integrity')
    });
    if (cityDef) {
      html += kpiCard({
        tab: 'city', tabName: '足球城', label: '足球城 · ' + cityDef.name, icon: 'city', color: '#A8792B',
        value: s.city.phase >= 3 ? num(cityRates.tax, 1) : U.phaseName(s.city.phase), unit: s.city.phase >= 3 ? '亿税收/年' : '',
        sub: s.city.phase >= 3 ? ('就业 ' + num(cityRates.jobs, 1) + ' 万 · 游客 ' + num(cityRates.tourism, 0) + ' 万/年 · ' + U.phaseName(s.city.phase)) : (cityModel ? (cityDef.name + ' · ' + cityModel.name + ' · ' + U.phaseName(s.city.phase)) : U.phaseName(s.city.phase)),
        spark: null, delta: '<span class="kpi-delta flat">' + esc(U.phaseName(s.city.phase)) + '</span>'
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
      }).join('') + '</div>' : '<div class="empty-block">' + icon('calendar', 22) + '<p>新任期还没有比赛记录。<br>处理待办事件后，点击“推进半年”查看首期战报。</p></div>') +
      '</section>' +
      '<section class="panel honors-panel"><div class="panel-head"><div><h3>荣誉墙</h3><p>已解锁 ' + s.achievements.length + ' / ' + D.ACHIEVEMENTS.length + ' 项里程碑</p></div></div>' +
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
      html += '<div class="policy-fx">' + fxFromEffects(next.effects) + (next.instant ? '<span class="fx-sep">实施即时</span>' + fxFromEffects(next.instant) : '') + '</div>';
      html += '<div class="policy-meta"><span>' + icon('coin', 13) + ' 资金 <b>' + cost + ' 亿</b></span><span>' + icon('target', 13) + ' 行动点 <b>' + next.ap + '</b></span><span>' + icon('trend', 13) + ' 维护 <b>' + up + ' 亿/阶段</b></span>' + (next.income ? '<span class="income">收入 +' + next.income + ' 亿/阶段</span>' : '') + '</div>';
      html += '<div class="policy-factions"><span class="flabel">派系反应</span>' + factionChips(next.factions) + '</div>';
      html += '<div class="policy-cta">';
      if (chk.ok) html += '<button type="button" class="btn btn-dark btn-block" data-action="buy-policy" data-id="' + p.id + '">' + (lvl === 0 ? '实施改革' : '升级至 Lv.' + (lvl + 1)) + ' ' + icon('arrowRight', 15) + '</button>';
      else html += '<button type="button" class="btn btn-disabled btn-block" disabled>' + (lvl === 0 ? '实施改革' : '升级至 Lv.' + (lvl + 1)) + '</button><div class="lock-reason">' + icon('lock', 13) + ' ' + esc(chk.reason || '条件未满足') + '</div>';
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
    html += pageHead('POLICY DESK', '政策改革', D.POLICIES.length + ' 项改革、' + totalPolicyLv + ' 个台阶。每项政策每阶段都在消耗行动点与资金，也会改变派系对你的态度。<br>“每阶段效果”是投入强度，经过体系转化后逐步兑现，并非简单线性叠加。', '<div class="head-stat"><span>已实施改革台阶</span><strong>' + totalLv + ' <small>/ ' + totalPolicyLv + '</small></strong></div><div class="head-stat"><span>每阶段净结余</span><strong class="' + (E.getNet(s) >= 0 ? 'pos' : 'neg') + '">' + (E.getNet(s) >= 0 ? '+' : '') + E.getNet(s) + ' <small>亿</small></strong></div>');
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
    const stylesCovered = D.TACTIC_ORDER.filter(function (k) { return yAll.some(function (p) { return p.style === k && p.potential >= 70; }); }).length;
    let balanceText, balanceTone;
    if (edu >= 55 && cap >= 55 && m.balance >= 65) { balanceText = '教育系统与资本阵营形成合力：校园提供基数，俱乐部提供精英出口。'; balanceTone = 'good'; }
    else if (edu < 35 || cap < 35) { balanceText = (edu < 35 ? '教育系统' : '资本阵营') + '已被推到临界点。再不修补，下阶段可能触发公开抵制或撤资。'; balanceTone = 'bad'; }
    else { balanceText = '天平仍处在脆弱平衡：任何一方被过度挤压，体教融合度都会下滑。'; balanceTone = 'mid'; }
    const youthEvents = s.events.log.filter(function (e) { return ['青训', '体教', '女足'].indexOf(e.category) >= 0; }).slice(0, 4);

    let html = '<div class="view view-youth">';
    html += pageHead('YOUTH & EDUCATION', '青训与体教', '青训人口决定十年后的国家队，体教融合决定青训人口能否持续。<br>校园足球、俱乐部梯队、教练培养、留洋与青少年联赛，是同一套系统的五个齿轮。', '<div class="head-stat"><span>留洋球员</span><strong>' + overseas + ' <small>人</small></strong></div><div class="head-stat"><span>青年队实力</span><strong>' + Math.round(m.youthStrength) + ' <small>/ 100</small></strong></div>');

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
      '<div class="scale-side"><div class="scale-top"><span>资本与俱乐部</span><strong>' + Math.round(cap) + '</strong></div><div class="bar ' + U.barTone(cap) + '"><i style="width:' + clampPct(cap) + '%"></i></div><p>要回报、要确定性；被挤压会撤资，被纵容会吹大泡沫。</p></div>' +
      '<div class="scale-center"><span class="scale-pivot">' + icon('shield', 20) + '</span><span>融合度</span><strong>' + Math.round(m.balance) + '</strong></div>' +
      '<div class="scale-side right"><div class="scale-top"><span>教育系统</span><strong>' + Math.round(edu) + '</strong></div><div class="bar ' + U.barTone(edu) + '"><i style="width:' + clampPct(edu) + '%"></i></div><p>掌握学籍、课时与升学；被绕过会消极执行，被尊重才愿开闸。</p></div>' +
      '</div>' +
      '<div class="balance-note ' + balanceTone + '">' + esc(balanceText) + '</div>' +
      '<div class="balance-actions"><button class="btn btn-sm btn-dark" data-action="do-action" data-id="edu_meeting" ' + (E.getActionState(s, 'edu_meeting').ok ? '' : 'disabled') + '>' + icon('users', 14) + ' 召开体教联席会议</button><span class="mini-note">' + (E.getActionState(s, 'edu_meeting').ok ? '1 行动点 · 1.5 亿：教育 +6 / 基层 +3 / 体教融合 +4' : E.getActionState(s, 'edu_meeting').reason) + '</span></div>' +
      '</section></div>';

    // 指标条
    html += '<div class="stat-strip">' +
      '<div class="stat-tile"><span>校园足球覆盖</span><strong>' + Math.round(m.campusCoverage) + '</strong><div class="bar ' + U.barTone(m.campusCoverage) + '"><i style="width:' + clampPct(m.campusCoverage) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>教练员水平</span><strong>' + Math.round(m.coachQuality) + '</strong><div class="bar ' + U.barTone(m.coachQuality) + '"><i style="width:' + clampPct(m.coachQuality) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>女足实力</span><strong>' + Math.round(m.womenStrength) + '</strong><div class="bar ' + U.barTone(m.womenStrength) + '"><i style="width:' + clampPct(m.womenStrength) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>体教融合度</span><strong>' + Math.round(m.balance) + '</strong><div class="bar ' + U.barTone(m.balance) + '"><i style="width:' + clampPct(m.balance) + '%"></i></div></div>' +
      '</div>';

    // 青训教练培养体系
    html += coachSystemPanel(s);

    // 年龄段梯队、教练与战术风格
    html += '<section class="panel age-section"><div class="panel-head"><div><h3>年龄段梯队 · 教练 · 战术风格</h3><p>U9—U19 六个年龄段各有独立主帅、训练重点、五项能力与流派熟练度。每名小球员都带有俱乐部青训学院烙印与战术流派标签；点击流派即可调整国少／国青打法。</p></div><button class="link-btn" data-action="switch-tab" data-tab="overseas">留洋出口 ' + icon('arrowRight', 13) + '</button></div>' +
      '<div class="age-summary"><div><span>梯队在训</span><strong>' + yAll.length + '<small> 人</small></strong></div><div><span>各年龄段教练平均水准</span><strong>' + avgCoach + '<small> / 100</small></strong></div><div><span>潜力 75+ 新星</span><strong>' + eliteYouth + '<small> 人</small></strong></div><div><span>已有 70+ 新星的流派</span><strong>' + stylesCovered + '<small> / ' + D.TACTIC_ORDER.length + '</small></strong></div><div><span>累计晋升 / 输送</span><strong>' + (s.youth.promoted || 0) + '<small> / </small>' + (s.youth.exports || 0) + '</strong></div></div>' +
      '<div class="age-grid">' + E.AGE_GROUPS.map(function (g) { return ageGroupPanel(s, g); }).join('') + '</div>' +
      '<div class="pipeline-note" style="margin-top:12px">' + icon('info', 14) + ' 教练五项能力（战术／育才／沟通／体能／门将）与流派熟练度会随“教练员培养体系”“校园足球扩面”“技术路线与青训大纲”提升；U9—U13 更受益于校园与启蒙投入，U15—U19 更受益于技术路线与精英教练。每个年龄段优先补足 6 人，青训人口越高补充名额越多；U19 中能力达标者会在阶段结算时升入一线队并进入国家队考察名单。 </div>' +
      '</section>';

    html += '<section class="panel matrix-section"><div class="panel-head"><div><h3>选材数据库：各年龄段战术人才分布</h3><p>国家队与俱乐部选材的“风格库存”。高亮列为该年龄段当前主打风格；风格越分散，变阵空间越大。</p></div><button class="link-btn" data-action="switch-tab" data-tab="league">俱乐部青训体系 ' + icon('arrowRight', 13) + '</button></div>' + tacticMatrix(s) + '</section>';

    html += '<div class="two-col">' +
      '<section class="panel"><div class="panel-head"><div><h3>青训政策</h3><p>当前实施进度</p></div><button class="link-btn" data-action="goto-domain" data-domain="youth">前往政策中心 ' + icon('arrowRight', 13) + '</button></div>' + policyMini(s, 'youth') + '</section>' +
      '<section class="panel"><div class="panel-head"><div><h3>青年才俊</h3><p>24 岁以下、潜力最高的球员</p></div><button class="link-btn" data-action="switch-tab" data-tab="national">完整名单 ' + icon('arrowRight', 13) + '</button></div>' +
      '<div class="prospect-grid">' + youngPlayers.map(function (p) {
        return '<div class="prospect-card"><div class="prospect-top"><span class="pos-badge">' + esc(p.pos) + '</span><span class="status-tag s-' + (p.status === '留洋' ? 'abroad' : p.status === '新星' ? 'star' : p.status === '归化' || p.status === '归化候选' ? 'natural' : 'local') + '">' + esc(p.status) + '</span></div><div class="prospect-name">' + esc(p.name) + ' <span>' + p.age + ' 岁</span></div><div class="prospect-club">' + esc(p.club) + '</div><div class="prospect-nums"><span>能力 <b>' + Math.round(p.ovr) + '</b></span><span>潜力 <b>' + Math.round(p.potential) + '</b></span></div><div class="bar"><i style="width:' + clampPct(p.ovr / 99 * 100) + '%"></i></div><p>' + esc(p.note) + '</p></div>';
      }).join('') + '</div></section></div>';

    if (youthEvents.length) {
      html += '<section class="panel event-log-panel"><div class="panel-head"><div><h3>改革现场</h3><p>近期青训与体教领域的决策记录</p></div></div><div class="event-log-list">' + youthEvents.map(function (e) {
        return '<div class="event-log-row"><span class="event-log-time">' + U.timeLabel(e.turn) + '</span><div><strong>' + esc(e.title) + '</strong><span>你的选择：' + esc(e.choice) + '</span></div></div>';
      }).join('') + '</div></section>';
    }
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
      '<div class="stat-tile"><span>商业信心（资本派系）</span><strong>' + Math.round(s.factions.capital) + '</strong><div class="bar ' + U.barTone(s.factions.capital) + '"><i style="width:' + clampPct(s.factions.capital) + '%"></i></div></div>' +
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
        '<div class="table-note">' + icon('info', 13) + ' 中超 16 队，升 2 降 2。赛季结束后，中甲前两名直接升入中超，中超末两位降入中甲；新赛季开始前会自动完成换位。俱乐部财政健康低于 28 会在阶段结算时触发欠薪危机。</div></section>';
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
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 国家队
   * ============================================================ */
  function viewNational(s) {
    const m = s.metrics, wcq = E.getWcqView(s), fifa = E.getFifaRank(s), asia = E.getAsiaRank(s);
    const teams = ['senior', 'women', 'u23', 'u20', 'u17'];
    const strength = function (t) { return Math.round(E.getTeamStrength(s, t) * 10) / 10; };
    const last = s.national.lastResults || [];
    const history = s.national.results || [];
    const byYear = {};
    history.slice(0, 24).forEach(function (r) { if (!byYear[r.year]) byYear[r.year] = []; byYear[r.year].push(r); });
    const years = Object.keys(byYear).sort(function (a, b) { return b - a; });
    const squad = E.getNationalPool(s).sort(function (a, b) { return b.ovr - a.ovr; });
    const seniorTi = E.getTacticInfo(s, 'senior');
    const seniorCounts = E.getStyleCounts(s, 'senior');

    let html = '<div class="view view-national">';
    html += pageHead('NATIONAL TEAMS', '国家队与国字号', '成年队、女足、U23、U20、U17 共用一条人才与风格链条。<br>短期可以靠归化与保障，长期只能靠青训与联赛——但大赛的窗口，往往只开一次。', '<div class="head-stat"><span>FIFA 排名</span><strong>第 ' + fifa + ' <small>位</small></strong></div><div class="head-stat"><span>亚洲排名</span><strong>第 ' + asia + ' <small>位</small></strong></div>');

    // WCQ 路径卡
    html += '<section class="panel wcq-panel"><div class="panel-head"><div><h3>' + wcq.cycle + ' 世界杯预选赛征程</h3><p>' + esc(wcq.label) + ' · 赛历为游戏内简化版本</p></div><span class="wcq-flag ' + (wcq.qualified ? 'ok' : wcq.stage === 'eliminated' ? 'out' : 'live') + '">' + (wcq.qualified ? (wcq.played ? '已参赛' : '已晋级') : wcq.stage === 'eliminated' ? '已出局' : '进行中') + '</span></div>' +
      '<div class="wcq-steps">' + wcq.steps.map(function (st, i) {
        const label = { done: '已完成', active: '进行中', failed: '止步', pending: '未开始', skip: '直通/跳过' }[st.state];
        return '<div class="wcq-step ' + st.state + '"><div class="wcq-dot">' + (st.state === 'done' ? icon('check', 14) : st.state === 'failed' ? icon('x', 14) : st.state === 'skip' ? '—' : (i + 1)) + '</div><strong>' + esc(st.name) + '</strong><span>' + label + '</span></div>' + (i < wcq.steps.length - 1 ? '<div class="wcq-line ' + (st.state === 'done' ? 'done' : '') + '"></div>' : '');
      }).join('') + '</div>' +
      '<div class="wcq-note">' + (wcq.qualified ? '国足已拿到 ' + wcq.cycle + ' 世界杯入场券。' + (wcq.played ? '正赛已经打完，下一步是决定能否留下。' : '正赛将在后续阶段进行。') : wcq.stage === 'eliminated' ? '本轮周期已经结束。下一周期将从 36 强赛重新出发。' : '晋级路径：36 强赛 → 18 强赛 → 第四阶段 → 洲际附加赛 → 世界杯。') + '</div></section>';

    // 国家队战术风格与选材
    html += '<section class="panel style-lab-panel"><div class="panel-head"><div><h3>国家队战术风格与选材适配</h3><p>从八种流派中选择成年队主打打法。适配度 = 人才库中该流派球员的加权比重，直接加成国字号战力；你的人才库越多元，能打的牌就越多。</p></div><button class="link-btn" data-action="switch-tab" data-tab="overseas">留洋军团 ' + E.getOverseasSummary(s).count + ' 人 ' + icon('arrowRight', 13) + '</button></div>' +
      '<div class="style-lab-grid">' + D.TACTIC_ORDER.map(function (k) {
        const t = D.TACTICS[k]; const c = seniorCounts.counts[k];
        const active = s.tactics.senior === k;
        return '<button type="button" class="style-card ' + (active ? 'active' : '') + '" data-action="set-senior-style" data-style="' + k + '" style="--st:' + t.color + ';--st-soft:' + t.soft + '"><div class="style-card-top"><span class="style-glyph">' + esc(t.glyph) + '</span><div><strong>' + esc(t.name) + '</strong><span>人才 ' + c.count + ' 人 · 均能 ' + (c.count ? c.avg : '—') + '</span></div>' + (active ? '<span class="style-on">' + icon('check', 12) + ' 主打</span>' : '') + '</div><p>' + esc(t.desc) + '</p><div class="style-card-foot"><span>克制 ' + esc((t.beats || []).map(styleNameOf).join(' / ')) + '</span><span>' + esc(t.risk) + '</span></div></button>';
      }).join('') + '</div>' +
      '<div class="style-lab-note">' + icon('info', 14) + ' 当前主打 <b>' + esc(seniorTi.styleName) + '</b>：适配 <b>' + seniorTi.fit + '%</b>（' + seniorTi.poolSize + ' 名候选，含国内与留洋军团），战力加成 <b class="' + (seniorTi.bonus >= 0 ? 'pos' : 'neg') + '">' + (seniorTi.bonus >= 0 ? '+' : '') + seniorTi.bonus.toFixed(1) + '</b>。U17 国少、U20 国青、U23 国奥沿用各年龄段主打风格（U17 / U19），可在“青训与体教”页调整。 </div>' +
      '</section>';

    // 梯队实力
    html += '<div class="team-grid">' + teams.map(function (t) {
      const tm = U.teamInfo(t), v = strength(t);
      const ti = ['u17', 'u20', 'u23'].indexOf(t) >= 0 ? E.getTacticInfo(s, t) : null;
      const note = t === 'senior' ? ('世界第 ' + fifa + ' · 亚洲第 ' + asia + ' · ' + seniorTi.styleName + ' +' + seniorTi.bonus.toFixed(1)) : ti ? (ti.styleName + ' · 适配 ' + ti.fit + '% · 战力 ' + (ti.bonus >= 0 ? '+' : '') + ti.bonus.toFixed(1)) : '来自女足政策、青训质量与联赛环境';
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

    // 名单
    html += '<section class="panel squad-panel"><div class="panel-head"><div><h3>国家队人才池（虚构球员）</h3><p>能力值随年龄、青训质量、留洋与联赛环境变化 · 留洋军团 ' + E.getOverseasSummary(s).count + ' 人 · 青训晋升持续补充新面孔</p></div><span class="faint-tag">归化政策也可能带来新面孔</span></div>' +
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

  function viewCity(s, ui) {
    const c = s.city;
    let html = '<div class="view view-city">';
    if (c.phase === 0) {
      const draft = ui.cityDraft || {};
      const pv = draft.cityId && draft.modelId ? E.previewCity(s, draft.cityId, draft.modelId) : null;
      html += pageHead('FOOTBALL CITY', '足球城', '把足球写进城市账本：用一座城区的球场、青训营地、社区空间与文旅场景，<br>换来游客、就业、税收与一张年轻的城市名片——前提是有人持续运营它，而不是剪完彩就走。', '<div class="head-stat"><span>项目状态</span><strong>尚未立项</strong></div>');
      html += '<div class="city-intro"><div class="city-intro-main">' + icon('city', 22) + '<div><strong>这是一项政绩工程，也是一次城市发展实验</strong><p>选址决定成本与流量结构，定位决定投资与运营难度。项目会消耗行动点与资金，且建设尾款可能在你最缺钱的时候到期。</p></div></div><div class="city-intro-tags"><span>文旅</span><span>就业</span><span>税收</span><span>城市品牌</span><span>形象工程风险</span></div></div>';

      html += '<section class="panel city-select-panel"><div class="panel-head"><div><h3><span class="step-num">1</span> 选择城市</h3><p>四座虚构城市，四种完全不同的资源禀赋</p></div></div><div class="city-grid">' + D.CITIES.map(function (d) {
        const sel = draft.cityId === d.id;
        return '<button type="button" class="city-card ' + (sel ? 'selected' : '') + '" data-action="city-pick" data-id="' + d.id + '" style="--city:' + d.color + '"><div class="city-card-top"><span class="city-glyph" style="background:' + d.color + '">' + esc(d.glyph) + '</span><div><h4>' + esc(d.name) + '</h4><span>' + esc(d.archetype) + '</span></div>' + (sel ? '<span class="sel-mark">' + icon('check', 14) + '</span>' : '') + '</div><p>' + esc(d.desc) + '</p><div class="city-traits">' + d.traits.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div><div class="city-mods"><span>文旅 ×' + d.tourismMod + '</span><span>就业 ×' + d.jobsMod + '</span><span>税收 ×' + d.taxMod + '</span><span>成本 ×' + d.costMod + '</span></div><div class="city-onselect"><em>启动后</em>' + fxFromEffects(d.onSelect || {}) + '</div></button>';
      }).join('') + '</div></section>';

      html += '<section class="panel city-select-panel"><div class="panel-head"><div><h3><span class="step-num">2</span> 选择项目定位</h3><p>决定了投资规模、基础收益结构与“形象工程”风险</p></div></div><div class="model-grid">' + D.CITY_MODELS.map(function (mo) {
        const sel = draft.modelId === mo.id;
        const cost = draft.cityId ? Math.round(mo.baseCost * E.CITY_MAP[draft.cityId].costMod * 2) / 2 : mo.baseCost;
        return '<button type="button" class="model-card ' + (sel ? 'selected' : '') + '" data-action="model-pick" data-id="' + mo.id + '"><div class="model-top"><span class="model-glyph">' + esc(mo.glyph) + '</span><div><h4>' + esc(mo.name) + '</h4><span>' + esc(mo.tag) + '</span></div>' + (sel ? '<span class="sel-mark">' + icon('check', 14) + '</span>' : '') + '</div><p>' + esc(mo.desc) + '</p><div class="model-stats"><div><span>基础年游客</span><strong>' + mo.baseTourism + ' 万</strong></div><div><span>基础年就业</span><strong>' + mo.baseJobs + ' 万</strong></div><div><span>基础年税收</span><strong>' + mo.baseTax + ' 亿</strong></div><div><span>总投资' + (draft.cityId ? '（含城市系数）' : '') + '</span><strong>' + cost + ' 亿</strong></div></div><div class="model-risk">' + icon('alert', 13) + ' ' + esc(mo.riskNote) + '</div></button>';
      }).join('') + '</div></section>';

      html += '<section class="panel city-preview-panel"><div class="panel-head"><div><h3><span class="step-num">3</span> 立项推演</h3><p>选好城市与定位后，这里会给出投资分期与开园预估</p></div></div>';
      if (pv) {
        const chkStart = { ok: true, reason: '' };
        if (s.ap < 1) { chkStart.ok = false; chkStart.reason = '行动点不足（需要 1 点）'; }
        if (s.funds < pv.costs.plan) { chkStart.ok = false; chkStart.reason = '资金不足（规划费需要 ' + pv.costs.plan + ' 亿元）'; }
        html += '<div class="preview-grid"><div class="preview-main"><div class="preview-title"><span class="city-glyph" style="background:' + pv.def.color + '">' + esc(pv.def.glyph) + '</span><div><h4>' + esc(pv.def.name) + ' · ' + esc(pv.model.name) + '</h4><p>' + esc(pv.def.archetype) + ' · 总投资约 ' + pv.costs.total + ' 亿元</p></div></div>' +
          '<div class="cost-steps"><div><span>规划费（现在支付）</span><strong>' + pv.costs.plan + ' 亿</strong><em>1 阶段规划</em></div><div><span>先期工程款（开工支付）</span><strong>' + pv.costs.start + ' 亿</strong><em>开工后 1 阶段</em></div><div><span>完工尾款（开园前支付）</span><strong>' + pv.costs.finish + ' 亿</strong><em>建设中 2 阶段</em></div></div>' +
          '<div class="preview-forecast"><h5>开园首年预估（按当前政策与品牌加成，未计运营行动）</h5><div class="forecast-row">' + statBox('年化游客', Math.round(pv.forecast.tourism), '万人次', '文旅系数 ×' + s.city.tourismMult.toFixed(2)) + statBox('带动就业', pv.forecast.jobs.toFixed(1), '万人', '就业系数 ×' + s.city.jobsMult.toFixed(2)) + statBox('年综合税收', pv.forecast.tax.toFixed(1), '亿元', '税收系数 ×' + s.city.taxMult.toFixed(2)) + statBox('城市品牌', Math.round(pv.initial.brand), '/100', '随运营与传播变化') + '</div></div>' +
          '<div class="preview-initial"><span>初始运营品质 <b>' + Math.round(pv.initial.quality) + '</b></span><span>城市真实性 <b>' + Math.round(pv.initial.authenticity) + '</b></span><span>需 4 个运营阶段 + 品质/品牌/真实性达标才能成熟</span></div>' +
          '</div><div class="preview-side"><div class="risk-box"><h5>' + icon('alert', 15) + ' 风险提示</h5><p>' + esc(pv.model.riskNote) + '</p><p>运营期品质每阶段自然衰减；若城市真实性低于 35，会被媒体与本地人贴上“形象工程”标签，反噬口碑与廉政风险。</p></div><button class="btn btn-primary btn-block btn-lg" data-action="request-city-start" ' + (chkStart.ok ? '' : 'disabled') + '>' + icon('flag', 16) + ' 启动规划 · ' + pv.costs.plan + ' 亿 / 1 AP</button>' + (!chkStart.ok ? '<div class="lock-reason center">' + icon('lock', 13) + ' ' + esc(chkStart.reason) + '</div>' : '<div class="mini-note center">规划期 1 阶段后方可开工建设</div>') + '</div></div>';
      } else {
        html += '<div class="empty-block">' + icon('mapPin', 26) + '<p>先在上方选择一座城市和一种项目定位，<br>这里会显示投资分期、开园首年预估与风险提示。</p></div>';
      }
      html += '</section></div>';
      return html;
    }

    // 已立项
    const def = getCityDef(s), mo = getModel(s), rates = c.lastRates || E.getCityRates(s);
    const effBrand = E.getEffBrand(s);
    const started = '<div class="city-head-card" style="--city:' + def.color + '"><div class="city-head-main"><span class="city-glyph big" style="background:' + def.color + '">' + esc(def.glyph) + '</span><div><div class="eyebrow light">' + esc(def.archetype) + ' · ' + esc(mo.name) + '</div><h2>' + esc(def.name) + ' · 足球之城</h2><p>' + esc(mo.desc) + '</p></div></div><div class="city-head-meta"><div><span>项目状态</span><strong>' + esc(U.phaseName(c.phase)) + '</strong></div><div><span>累计投入</span><strong>' + num(c.invested, 1) + ' 亿</strong></div><div><span>项目债务</span><strong class="' + (c.debt > 0 ? 't-warn' : '') + '">' + num(c.debt, 1) + ' 亿</strong></div><div><span>足协分成</span><strong>' + (c.phase >= 3 ? num(rates.fedShare, 2) + ' 亿/阶段' : '开园后') + '</strong></div></div></div>';
    html += pageHead('FOOTBALL CITY', '足球城', '项目已经启动。建设只是开始，运营才决定它是“城市名片”还是“形象工程”。', '<div class="head-stat"><span>当前阶段</span><strong>' + esc(U.phaseName(c.phase)) + '</strong></div>');
    html += started;
    html += '<section class="panel phase-panel">' + cityPhaseTimeline(c.phase) + '</section>';

    if (c.phase === 1) {
      const st = E.getBreakGroundState(s);
      html += '<div class="two-col"><section class="panel build-panel"><div class="panel-head"><div><h3>规划选址阶段</h3><p>项目已完成立项，正在推进选址、环评与用地审批</p></div><span class="status-pill active">规划中</span></div><div class="build-body"><div class="build-progress"><div class="progress-ring">' + (c.turnsInPhase >= 1 ? icon('check', 28) : '1') + '</div><div><strong>' + (c.turnsInPhase >= 1 ? '规划工作已完成，可以开工建设' : '规划工作推进中') + '</strong><p>' + (c.turnsInPhase >= 1 ? '先期工程款 ' + c.startCost + ' 亿元将在开工时支付；完工尾款 ' + c.finishCost + ' 亿元将在建设期结束前支付。' : '推进当前阶段后，规划工作完成，届时可回到本页点击“开工建设”。') + '</p></div></div>' +
        (st.ok || c.turnsInPhase >= 1 ? '<button class="btn btn-primary btn-lg" data-action="city-break-ground" ' + (st.ok ? '' : 'disabled') + '>' + icon('flag', 16) + ' 开工建设 · ' + c.startCost + ' 亿 / 1 AP</button>' + (!st.ok ? '<div class="lock-reason center">' + icon('lock', 13) + ' ' + esc(st.reason) + '</div>' : '') : '') +
        '</div></section><section class="panel"><div class="panel-head"><div><h3>投资分期</h3><p>已支付 ' + num(c.invested, 1) + ' 亿 / 总计 ' + c.totalCost + ' 亿</p></div></div><div class="cost-steps vertical"><div class="done"><span>规划费</span><strong>' + c.planCost + ' 亿</strong><em>已支付</em></div><div><span>先期工程款</span><strong>' + c.startCost + ' 亿</strong><em>开工时支付</em></div><div><span>完工尾款</span><strong>' + c.finishCost + ' 亿</strong><em>建设完成后支付</em></div></div><div class="table-note">' + icon('info', 13) + ' 当前资金余额 ' + num(s.funds, 1) + ' 亿元。若建设完成时资金不足，项目将被迫举债并导致品质与廉政风险恶化。</div></section></div>';
    } else if (c.phase === 2) {
      const pct = clampPct(c.turnsInPhase / 2 * 100);
      html += '<section class="panel build-panel"><div class="panel-head"><div><h3>建设施工阶段</h3><p>球场、青训营地与社区配套正在施工</p></div><span class="status-pill active">建设中 ' + Math.min(c.turnsInPhase, 2) + ' / 2</span></div><div class="build-body"><div class="build-progress"><div class="progress-ring">' + Math.min(c.turnsInPhase, 2) + '/2</div><div><strong>' + (c.turnsInPhase >= 1 ? '再推进 1 个阶段即可开园' : '建设期共需 2 个阶段') + '</strong><p>完工时需支付尾款 <b>' + c.finishCost + ' 亿元</b>。当前资金余额 ' + num(s.funds, 1) + ' 亿' + (s.funds < c.finishCost ? '，<span class="t-danger">低于尾款金额，届时不加钱将触发欠款与品质惩罚。</span>' : '，足以覆盖尾款。') + '</p></div></div><div class="bar big"><i style="width:' + pct + '%"></i></div></div></section>';
      html += '<div class="two-col"><section class="panel"><div class="panel-head"><div><h3>投资台账</h3><p>已支付 ' + num(c.invested, 1) + ' 亿 / 总计 ' + c.totalCost + ' 亿</p></div></div><div class="cost-steps vertical"><div class="done"><span>规划费</span><strong>' + c.planCost + ' 亿</strong><em>已支付</em></div><div class="done"><span>先期工程款</span><strong>' + c.startCost + ' 亿</strong><em>已支付</em></div><div><span>完工尾款</span><strong>' + c.finishCost + ' 亿</strong><em>' + (c.turnsInPhase >= 1 ? '下阶段完工时支付' : '建设完成时支付') + '</em></div></div></section><section class="panel"><div class="panel-head"><div><h3>建设期行动</h3><p>可以提前做社区共建，为开园积累民意</p></div></div>' + actionCard(s, 'city_community') + '</section></div>';
    } else {
      const p4 = c.phase >= 4;
      const maturity = [
        { label: '开园运营满 4 个阶段', ok: c.opTurns >= 4, text: Math.min(c.opTurns, 4) + ' / 4' },
        { label: '运营品质 ≥ 66', ok: c.quality >= 66, text: Math.round(c.quality) },
        { label: '城市品牌 ≥ 62', ok: effBrand >= 62, text: Math.round(effBrand) },
        { label: '城市真实性 ≥ 45', ok: c.authenticity >= 45, text: Math.round(c.authenticity) }
      ];
      html += '<div class="city-stat-grid">' +
        statBox('年化接待游客', Math.round(rates.tourism), '万人次', p4 ? '成熟期加成 ×1.15' : '当前运营能力折算') +
        statBox('带动就业', num(rates.jobs, 1), '万人', '含直接与间接就业') +
        statBox('年综合税收', num(rates.tax, 1), '亿元', '足协分成 ' + num(rates.fedShare, 2) + ' 亿/阶段') +
        statBox('城市品牌指数', Math.round(effBrand), '/100', '基础 ' + Math.round(c.brand) + ' + 政策加成 ' + Math.round(c.brandBoost)) +
        statBox('运营品质', Math.round(c.quality), '/100', '每阶段自然衰减 0.6') +
        statBox('城市真实性', Math.round(c.authenticity), '/100', c.authenticity < 35 ? '形象工程风险' : c.authenticity < 42 ? '被商业化的迹象' : '本地人仍在使用') +
        '</div>';
      html += '<div class="city-ledger"><span>累计接待游客 <b>' + num(c.tourismTotal, 1) + '</b> 万人次</span><span>累计综合税收 <b>' + num(c.taxTotal, 1) + '</b> 亿元</span><span>已投入 <b>' + num(c.invested, 1) + '</b> 亿元</span><span>累计运营 <b>' + c.opTurns + '</b> 个阶段</span></div>';
      if (c.authenticity < 42) html += '<div class="alert-banner danger">' + icon('alert', 16) + '<div><strong>' + (c.authenticity < 35 ? '“形象工程”风险已经触发' : '真实性偏低') + '</strong>：' + (c.authenticity < 35 ? '本地人不去、游客不买账，媒体正在持续质疑项目价值。多做社区共建与青训营地，少一点纯商业开发。' : '商业开发正在挤压公共空间。若不修补，真实性跌破 35 后将触发媒体反噬。') + '</div></div>';
      if (p4) html += '<div class="alert-banner good">' + icon('star', 16) + '<div><strong>成熟足球之城</strong>：项目通过持续运营考核，城市品牌、游客、就业与税收进入成熟期，并已计入你的任期遗产。</div></div>';
      else html += '<section class="panel maturity-panel"><div class="panel-head"><div><h3>成熟足球之城考核</h3><p>开园 4 个阶段后，满足全部条件即可升级为成熟足球之城</p></div></div><div class="maturity-grid">' + maturity.map(function (x) { return '<div class="maturity-item ' + (x.ok ? 'ok' : '') + '"><span class="m-check">' + (x.ok ? icon('check', 13) : icon('clock', 13)) + '</span><div><strong>' + esc(x.label) + '</strong><span>' + esc(x.text) + '</span></div></div>'; }).join('') + '</div></section>';
      html += '<section class="panel"><div class="panel-head"><div><h3>运营期行动</h3><p>品质、真实性、品牌与财政，取决于你每阶段怎么运营它</p></div><span class="faint-tag">每项行动每阶段限一次</span></div><div class="action-grid">' +
        ['city_community', 'city_youth', 'city_event', 'city_invest', 'city_promo'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>';
    }

    // 建设期行动（如适用）已在上面部分展示；这里展示城市相关新闻
    const cityNews = s.news.filter(function (n) { return n.tag === '足球城' || n.tag === '监督' && (n.title.indexOf('足球城') >= 0 || n.title.indexOf(def.name) >= 0 || n.title.indexOf('形象工程') >= 0); }).slice(0, 3);
    if (cityNews.length) html += '<section class="panel"><div class="panel-head"><div><h3>城市舆情</h3><p>媒体与本地人如何看待这座足球城</p></div></div><div class="news-list">' + cityNews.map(function (n) { return newsItem(n, { compact: true }); }).join('') + '</div></section>';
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
    html += pageHead('MEDIA & OVERSIGHT', '舆情监督', '官方媒体定调，专业媒体拆解，自媒体放大情绪也提供线索。<br>你不能控制所有人说什么，但可以选择透明、回应，或者付出代价去掩盖。', '<div class="head-stat"><span>官方媒体评价</span><strong>' + Math.round(m.mediaOfficial) + ' <small>/100</small></strong></div><div class="head-stat"><span>自媒体口碑</span><strong>' + Math.round(m.mediaSelf) + ' <small>/100</small></strong></div>');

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

    html += '<section class="panel action-panel"><div class="panel-head"><div><h3>主席行动 · 与舆论打交道</h3><p>每个行动每阶段限一次，消耗 1 点行动点</p></div></div><div class="action-grid three">' + ['press_conference', 'fan_open_day', 'audit_release'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>';

    html += '<section class="panel feed-panel"><div class="panel-head"><div><h3>媒体监督台</h3><p>共 ' + s.news.length + ' 条报道 · 按时间倒序</p></div></div>' +
      '<div class="feed-tabs">' + tabs.map(function (t) { return '<button type="button" class="filter-pill ' + (filter === t[0] ? 'active' : '') + '" data-action="media-filter" data-filter="' + t[0] + '">' + t[1] + ' <em>' + counts[t[0]] + '</em></button>'; }).join('') + '</div>' +
      '<div class="feed-list">' + (filtered.length ? filtered.map(function (n) { return newsItem(n); }).join('') : '<div class="empty-block"><p>这个分类下暂时没有报道。</p></div>') + '</div></section>';
    html += '</div>';
    return html;
  }

  /* ============================================================
   * 治理与派系
   * ============================================================ */
  function viewGovernance(s) {
    const m = s.metrics, risk = s.risk;
    const facs = D.FACTION_IDS.map(function (id) { return { def: D.FACTIONS[id], v: s.factions[id] }; }).sort(function (a, b) { return a.v - b.v; });
    const minF = facs[0];
    const warnings = facs.filter(function (f) { return f.v <= 27; });
    const recent = s.events.log.slice(0, 5);
    const invChance = risk >= 75 ? Math.round((risk - 65)) : 0;
    let html = '<div class="view view-governance">';
    html += pageHead('GOVERNANCE & FACTIONS', '治理与派系', '清廉指数衡量制度与风气，廉政风险衡量你与团队被调查的概率。<br>七个派系各有利益与底线：低于 27 会触发危机事件，低于 20 将直接影响你的任期考核与续任资格。', '<div class="head-stat"><span>政治资本</span><strong>' + Math.round(s.political) + ' <small>/100</small></strong></div><div class="head-stat"><span>最低派系关系</span><strong class="' + (minF.v < 28 ? 'neg' : '') + '">' + Math.round(minF.v) + ' <small>' + esc(minF.def.short) + '</small></strong></div>');

    html += '<div class="gov-top">' +
      '<div class="gov-left">' +
      '<section class="panel risk-panel"><div class="panel-head"><div><h3>廉政风险雷达</h3><p>风险在阶段结束时自然衰减；反赌扫黑政策可显著降低风险</p></div><span class="risk-pill ' + U.riskTone(risk) + '">' + (risk >= 75 ? '高危 · 可能被调查' : risk >= 60 ? '警戒' : risk >= 40 ? '关注' : '安全') + '</span></div>' +
      '<div class="risk-gauge"><div class="zone z1" style="width:40%">安全</div><div class="zone z2" style="width:20%">关注</div><div class="zone z3" style="width:15%">警戒</div><div class="zone z4" style="width:25%">高危</div><div class="risk-marker" style="left:' + clampPct(risk) + '%"><span>' + Math.round(risk) + '</span></div></div>' +
      '<div class="risk-numbers"><div><span>清廉指数</span><strong>' + Math.round(m.integrity) + '</strong></div><div><span>廉政风险</span><strong class="' + (risk >= 60 ? 't-warn' : '') + '">' + Math.round(risk) + '</strong></div><div><span>阶段末调查概率</span><strong>' + (risk >= 75 ? invChance + '%' : '0%') + '</strong></div><div><span>自然衰减</span><strong>-' + (0.6 + 0.45 * E.policyLevel(s, 'anti_corruption')).toFixed(2) + ' /阶段</strong></div></div>' +
      '<div class="table-note">' + icon('info', 13) + ' 风险达到 75 后，每阶段结束时按 (风险−65)% 的概率触发“纪检监察立案调查”危机。选择高风险的“赞助”“私人安排”等选项会显著推高风险，并留下会在后续阶段发酵的隐患。</div>' +
      '</section>' +
      '<section class="panel watch-panel"><div class="panel-head"><div><h3>风险档案</h3><p>未爆雷的隐患与可能发酵的事件</p></div></div>' +
      (s.watchlist.length ? '<div class="watch-list">' + s.watchlist.map(function (w) { return '<div class="watch-item ' + (w.severity || 'mid') + '"><span class="watch-ico">' + icon('alert', 15) + '</span><div><strong>' + esc(w.text.split('：')[0]) + '</strong><p>' + esc(w.text.split('：').slice(1).join('：') || w.text) + '</p></div></div>'; }).join('') + '</div>' : '<div class="empty-block small"><p>暂无未爆雷的隐患。<br>拒绝不当利益、保持账目透明，是最好的“防火墙”。</p></div>') +
      '</section></div>' +
      '<section class="panel action-panel"><div class="panel-head"><div><h3>廉政行动</h3><p>主动降低风险，或公开账本换取信任</p></div></div><div class="action-grid one">' + ['audit_release', 'discipline_talk'].map(function (id) { return actionCard(s, id); }).join('') + '</div></section>' +
      '</div>';

    html += '<div class="two-col gov-lower">' +
      '<section class="panel factions-panel"><div class="panel-head"><div><h3>派系温度</h3><p>从低到高排列 · 阈值线标记 27 危机线与 50 中性线</p></div></div><div class="faction-list">' +
      facs.map(function (f) {
        const st = U.factionStatus(f.v);
        return '<div class="faction-row ' + (f.v < 28 ? 'is-crisis' : '') + '"><span class="faction-glyph" style="background:' + (f.v < 28 ? '#F6E8E4' : '#EFEBE0') + ';color:' + (f.v < 28 ? '#9A3B2F' : '#14231D') + '">' + esc(f.def.glyph) + '</span><div class="faction-main"><div class="faction-top"><strong>' + esc(f.def.name) + '</strong><span class="faction-status ' + st.tone + '">' + st.text + ' ' + Math.round(f.v) + '</span></div><div class="faction-bar-wrap"><div class="faction-bar"><i class="' + st.tone + '" style="width:' + clampPct(f.v) + '%"></i></div><span class="faction-mark m27" title="危机阈值 27"></span><span class="faction-mark m50" title="中性线 50"></span></div><p>' + esc(f.def.desc) + (f.v < 28 ? ' <b class="t-danger">关系告急，下阶段可能触发危机事件。</b>' : '') + '</p></div></div>';
      }).join('') + '</div></section>' +
      '<div class="gov-side">' +
      '<section class="panel"><div class="panel-head"><div><h3>近期决策档案</h3><p>事件处理记录</p></div></div>' +
      (recent.length ? '<div class="event-log-list">' + recent.map(function (e) { return '<div class="event-log-row"><span class="event-log-time">' + U.timeLabel(e.turn) + '</span><div><strong>' + esc(e.title) + '</strong><span>' + esc(e.category) + ' · 你的选择：' + esc(e.choice) + '</span></div></div>'; }).join('') + '</div>' : '<div class="empty-block small"><p>还没有事件处理记录。</p></div>') +
      '</section>' +
      '<section class="panel"><div class="panel-head"><div><h3>治理政策</h3><p>反腐、裁判与球员保障</p></div><button class="link-btn" data-action="goto-domain" data-domain="governance">前往政策中心 ' + icon('arrowRight', 13) + '</button></div>' + policyMini(s, 'governance') + '</section>' +
      '</div></div>';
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
      const used = s.flags.actionUsage && s.flags.actionUsage[kind + '_' + l.id];
      return '<div class="ov-act"><button type="button" class="btn btn-sm ' + (st.ok ? 'btn-dark' : 'btn-disabled') + '" data-action="overseas-act" data-kind="' + kind + '" data-league="' + l.id + '" ' + (st.ok ? '' : 'disabled') + '>' + (used ? '本阶段已执行' : label) + '</button><span class="ov-act-meta">' + meta + '</span>' + (!st.ok && !used ? '<span class="ov-reason">' + icon('lock', 11) + ' ' + esc(st.reason) + '</span>' : '') + '</div>';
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
      '<div><strong>03 · 商业赛事</strong><p>邀请海外联赛球队来华打季前赛、签转播与商业合作。联赛商业价值越高、关系越好，收入越高；每个联赛每阶段限一次。</p></div>' +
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
    html += '<section class="panel fan-pending-panel"><div class="panel-head"><div><h3>待处理场外风波</h3><p>每起风波都需要你选择处理方式。结果由球员当前自律与教育环境共同决定：教育强度越高，教育引导越可能奏效；风险越高，越容易演变成二次曝光或状态下滑。</p></div><div class="fan-edu-chip">教育强度 <b>' + Math.round(sm.eduStrength) + '</b>' + (sm.guard > 0 ? '<em>德育课堂生效中</em>' : '') + '</div></div>';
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
      html += '<div class="fan-result ' + lr.tone + '"><div class="fan-result-head"><span>最近处理结果</span><strong>' + esc(lr.playerName) + ' · ' + esc(lr.typeName) + ' → ' + esc(lr.choice) + '</strong><span class="fan-tone-tag ' + lr.tone + '">' + toneLabel + '</span></div><p>' + esc(lr.text) + '</p>' + ((lr.tokens && lr.tokens.length) ? '<div class="fan-tokens">' + lr.tokens.map(function (t) { return '<span class="fx-chip">' + esc(t) + '</span>'; }).join('') + '</div>' : '') + '</div>';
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
    html += '<div class="pipeline-note">' + icon('info', 14) + ' 选择“教育引导／规范应酬／婉拒邀约／理性倡导”偏向长期培养，效果受教育强度与球员自律影响；选择“低调压下／放任应酬／放行捞金”短期可能息事宁人或赚快钱，但容易引发二次曝光、自律下滑与潜力受损。粉丝热度带来粉丝经济收入（已计入每阶段收入），同时也是风险的放大器。 </div></section>';

    // 娱乐圈、网红公司、酒吧夜店老板的权色围猎
    html += corruptionMiniPanel(s, 'vice', {
      kicker: 'NIGHTLIFE & FAME · 权色围猎警示',
      title: '娱乐圈、网红公司与夜店老板的“围猎”',
      desc: '当球星与流量成为资源，围猎者就不只是企业：影视公司安排“饭局与选角”，MCN 与直播公会送上网红“商务陪伴”与刷榜控评，酒吧夜店老板提供私人包厢、陪酒与干股。<b>权力一旦与声色犬马交换，毁掉的不只是个人前程，还有球员与联赛。</b>',
      gridCls: '',
      warnTitle: '警示 · 权色交易没有赢家',
      warn: '接受娱乐圈、网红公司或夜店老板安排的陪酒、公关陪伴与干股，属于权色交易与利益输送；被查实后触发“贪腐落马 · 警示结局”。本作不提供任何真实陪侍或博彩功能，仅为虚构警示。'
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
    html += pageHead('AGENTS & MARKET', '经纪与市场', '经纪人是球员与市场之间的桥梁：好的经纪人能把天赋带上正轨，坏的经纪人能把天才带进夜店、假合同与过早商业化。<br>足协可以立规矩、查黑幕、做培训，但也不能把行业管死——自由度与信任太低，商业与留洋通道都会反噬。', '<div class="head-stat"><span>经纪行业活力</span><strong>' + ind.vitality + ' <small>/ 100</small></strong></div><div class="head-stat"><span>代理球员</span><strong>' + ov.totalPlayers + ' <small>人</small></strong></div>');

    html += '<div class="stat-strip five agent-stats">' +
      '<div class="stat-tile"><span>行业活力</span><strong>' + ind.vitality + '</strong><div class="bar ' + U.barTone(ind.vitality) + '"><i style="width:' + clampPct(ind.vitality) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>合规度</span><strong>' + ind.compliance + '</strong><div class="bar ' + U.barTone(ind.compliance) + '"><i style="width:' + clampPct(ind.compliance) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>行业自由度</span><strong>' + ind.freedom + '</strong><div class="bar ' + U.barTone(ind.freedom) + '"><i style="width:' + clampPct(ind.freedom) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>行业信任</span><strong>' + ind.trust + '</strong><div class="bar ' + U.barTone(ind.trust) + '"><i style="width:' + clampPct(ind.trust) + '%"></i></div></div>' +
      '<div class="stat-tile"><span>代理球员</span><strong>' + ov.totalPlayers + '<small> 人</small></strong><div class="bar mid"><i style="width:' + clampPct(Math.min(100, ov.totalPlayers * 1.3)) + '%"></i></div></div>' +
      '</div>';

    const alertCls = ind.suppressed ? 'danger' : ind.boom ? 'good' : 'info';
    let alertTitle = ind.stateLabel + '：在规范与活力之间找平衡';
    let alertText = '适度监管能提升合规、保护球员；但自由度低于 35 或信任低于 30 会触发“行业受压”，商业与留洋通道将受损。当前自由度 ' + ind.freedom + '、信任 ' + ind.trust + '、合规 ' + ind.compliance + '。';
    if (ind.suppressed) {
      alertTitle = '行业受压：监管过重正在反噬商业与人才通道';
      alertText = '经纪人自由度或信任已跌破警戒线：每阶段商业价值 -0.5、自媒体口碑下降、海外关系 -0.25；优质经纪公司与球员资源开始外流，灰色中介转入地下，强力打击还可能引发行业反弹。建议用注册培训、行业表彰修复信任，而不是继续加压。';
    } else if (ind.boom) {
      alertTitle = '合规繁荣：规则与商业空间取得平衡';
      alertText = '合规度高、自由度与信任充足：行业活力充沛，每阶段获得商业与口碑加成；正规经纪公司更愿意配合青训保护与留洋运作，合规推进也在压缩灰色中介。';
    }
    html += '<div class="agent-alert ' + alertCls + '">' + icon(ind.suppressed ? 'alert' : ind.boom ? 'star' : 'info', 17) + '<div><strong>' + esc(alertTitle) + '</strong><p>' + esc(alertText) + '</p></div></div>';

    html += '<section class="panel agent-actions-panel"><div class="panel-head"><div><h3>足协如何影响经纪人行业</h3><p>政策“经纪人行业治理”负责长期规则，四项行动分别侧重注册培训、佣金透明、强力打击与声誉激励。合规不是越高越好——把行业管死同样会反噬商业。</p></div><div class="agent-policy-chip"><span>经纪人行业治理</span><b>Lv.' + ind.policyLevel + ' / 3</b><button type="button" class="link-btn" data-action="goto-domain" data-domain="league">政策中心 ' + icon('arrowRight', 13) + '</button></div></div><div class="agent-action-grid">' + ['agent_registry', 'agent_transparency', 'agent_crackdown', 'agent_awards'].map(function (id) { return actionCard(s, id); }).join('') + '</div><div class="agent-boundary-note">' + icon('info', 14) + ' <span><b>监管边界：</b>注册培训与自律公约提升合规与信任；透明审查与打击黑经纪消耗自由度。自由度 &lt; 35 或信任 &lt; 30 时触发“行业受压”：每阶段商业 -0.5、口碑下降、海外关系 -0.25，强力打击可能引发行业反弹（商业额外 -1.8、资本 -2、青训质量 -0.3）。合规度达到 58 以上时，灰色中介旗下的球员会陆续转投正规经纪团队。</span></div></section>';

    html += '<section class="panel agent-agencies-panel"><div class="panel-head"><div><h3>八家经纪公司</h3><p>育才、职业素养、商业开发、贪婪/投机与海外网络，决定他们会如何对待手里的球员。一个天才遇到谁，可能走向完全不同的命运。</p></div><div class="agent-legend"><span><i class="good"></i>正规导向</span><span><i class="bad"></i>逐利 / 灰色</span></div></div><div class="agency-grid">' + ov.agencies.map(function (ag) {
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
        '<div class="agency-foot"><span>合规 <b>' + ag.compliance + '</b> · 信任 <b>' + ag.trust + '</b></span><span>' + (ag.topPlayer ? '头号客户：' + esc(ag.topPlayer.name) + '（' + ag.topPlayer.age + ' 岁 · ' + esc(ag.topPlayer.label) + '）' : '暂未代理球员') + '</span></div></article>';
    }).join('') + '</div></section>';

    html += corruptionMiniPanel(s, 'agency', {
      kicker: 'AGENT CAPTURE · 经纪寻租警示',
      title: '经纪行业寻租：黑金保护伞、公关饭局与转会回扣',
      desc: '经纪公司手握球员、转会与娱乐资源，也最懂如何围猎掌权者：用“顾问费”换保护伞，用私人会所与女明星作陪换照顾，用转会与留洋佣金洗出回扣。<b>监管者一旦被经纪公司俘获，规则就成了摆设。</b>',
      gridCls: '',
      warnTitle: '警示 · 保护伞的终点',
      warn: '庇护黑金中介、接受经纪公司公关饭局或收受转会留洋回扣，会同时摧毁联赛公信力与青训根基；被查实后同样触发“贪腐落马 · 警示结局”，违纪所得按 1.6 倍追缴。'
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
   * 廉政警示：跨页面共享的寻租卡片与围猎面板
   * ============================================================ */
  function corruptionCardsHtml(s, scope) {
    const list = E.CORRUPTION_ACTS.filter(function (d) { return (d.scope || 'finance') === scope; });
    return list.map(function (def) {
      const st = E.getCorruptionActState(s, def.id);
      const prev = st.prev != null ? st.prev : 0;
      const riskGain = st.riskGain != null ? st.riskGain : def.risk + prev * 2;
      const eff = Object.assign({ funds: def.gain, risk: riskGain }, def.effects || {});
      const used = s.flags.corruptionUsage && s.flags.corruptionUsage[def.id];
      let foot = '';
      if (st.ok) foot = '<button type="button" class="btn btn-sm btn-danger" data-action="corrupt" data-kind="' + def.id + '">伸手 · 查看后果 ' + icon('arrowRight', 13) + '</button>';
      else foot = '<button type="button" class="btn btn-sm btn-disabled" disabled>' + (used ? '本阶段已伸手' : '暂不可用') + '</button><div class="lock-reason">' + icon('lock', 12) + ' ' + esc(st.reason) + '</div>';
      return '<article class="corrupt-card ' + (st.ok ? '' : 'is-locked') + '" style="--cc:' + def.color + '">' +
        '<div class="corrupt-card-head"><span class="corrupt-glyph">' + esc(def.glyph) + '</span><div class="corrupt-name"><h4>' + esc(def.name) + '</h4><span>隐秘收益 <b>+' + def.gain + ' 亿</b> · 本次风险 <b>+' + riskGain + '</b>' + (prev ? ' · 已伸过 <b>' + prev + '</b> 次' : '') + '</span></div></div>' +
        (st.source ? '<div class="corrupt-source">' + icon('user', 12) + ' <span>围猎来源：<b>' + esc(st.source) + '</b></span></div>' : '') +
        '<p class="corrupt-desc">' + esc(def.desc) + '</p>' +
        '<div class="corrupt-fx">' + fxFromEffects(eff) + '</div>' +
        '<div class="corrupt-evidence">' + icon('alert', 12) + '<span><b>可能留下的证据：</b>' + esc(st.evidence || def.evidence) + '</span></div>' +
        '<div class="corrupt-foot">' + foot + '</div></article>';
    }).join('');
  }
  function corruptionMiniPanel(s, scope, opts) {
    opts = opts || {};
    const cr = E.getCorruptionRisk(s);
    const chanceColor = cr.chancePct >= 30 ? '#B63A2B' : cr.chancePct >= 10 ? '#C57B39' : '#4E8D72';
    let html = '<section class="panel corrupt-panel corrupt-embed">';
    html += '<div class="corrupt-head"><div class="corrupt-title-block"><span class="corrupt-seal">' + icon('shield', 22) + '</span><div><div class="eyebrow" style="color:#A53425">' + esc(opts.kicker || 'INTEGRITY WARNING · 廉政警示') + '</div><h3>' + esc(opts.title || '权力寻租') + '</h3><p>' + (opts.desc || '') + '</p></div></div>';
    html += '<div class="corrupt-stats">' +
      '<div><span>已伸手</span><strong>' + cr.acts.length + '<small> 次</small></strong></div>' +
      '<div><span>累计隐秘收益</span><strong>+' + num(cr.totalGain, 1) + '<small> 亿</small></strong></div>' +
      '<div><span>当前廉政风险</span><strong class="' + (s.risk >= 60 ? 'neg' : '') + '">' + Math.round(s.risk) + '</strong></div>' +
      '<div><span>本阶段被调查概率</span><strong class="' + (cr.chancePct >= 30 ? 'neg' : '') + '">' + cr.chancePct + '<small>%</small></strong></div>' +
      '</div></div>';
    html += '<div class="corrupt-meter"><div class="cm-top"><span>' + icon('alert', 14) + ' 阶段末被纪检监察与审计部门查实的概率</span><strong style="color:' + chanceColor + '">' + cr.chancePct + '%</strong></div><div class="bar ' + (cr.chancePct >= 30 ? 'bad' : cr.chancePct >= 10 ? 'mid' : 'great') + '"><i style="width:' + clampPct(cr.chancePct) + '%;background:' + chanceColor + '"></i></div><p>' + (opts.meter || '每一次伸手都会被记录并推高风险；一旦被查实，触发“贪腐落马 · 警示结局”。') + '</p></div>';
    html += '<div class="corrupt-grid ' + (opts.gridCls || '') + '">' + corruptionCardsHtml(s, scope) + '</div>';
    html += '<div class="corrupt-embed-foot"><div class="corrupt-warning compact">' + icon('alert', 16) + '<div><strong>' + esc(opts.warnTitle || '警示') + '</strong><p>' + (opts.warn || '') + '</p></div></div><div class="corrupt-links"><button type="button" class="btn btn-outline btn-sm" data-action="switch-tab" data-tab="finance">' + icon('coin', 14) + ' 查看完整寻租记录与证据链</button><button type="button" class="link-btn" data-action="switch-tab" data-tab="governance">' + icon('shield', 13) + ' 风险雷达</button></div></div>';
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
    const p = E.periodInfo(s.turn);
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
    html += pageHead('FINANCE & BUDGET', '财务与预算', '以现实足协的收入结构为参照：联赛转播与版权、赞助商与商业授权、企业投资与产业合作、比赛日门票、国家体育总局年度拨款、国家财政专项资金、留洋分成、足球城税收反哺与粉丝经济；<br>同时公开支出预算，并对足协贪腐、赌球博彩、权钱交易、权色交易（来自各行各业的企业、经纪人公司、娱乐圈、网红公司与酒吧夜店老板的围猎）发出明确警示。',
      '<div class="head-stat"><span>足协账户资金</span><strong>' + num(s.funds, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>本阶段净结余</span><strong class="' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '') + num(net, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>廉政风险</span><strong class="' + (s.risk >= 60 ? 'neg' : '') + '">' + Math.round(s.risk) + ' <small>/100</small></strong></div>');

    html += '<div class="stat-strip six fin-strip">' +
      '<div class="stat-tile"><span>阶段总收入</span><strong>' + num(fin.total, 1) + '<small>亿</small></strong><div class="fin-tile-sub">共 ' + fin.streams.filter(function (x) { return x.amount > 0; }).length + ' 条收入渠道</div></div>' +
      '<div class="stat-tile"><span>阶段总支出</span><strong>' + num(up.total, 1) + '<small>亿</small></strong><div class="fin-tile-sub">行政 · 青训 · 联赛 · 国家队 · 债务</div></div>' +
      '<div class="stat-tile"><span>阶段净结余</span><strong class="' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '') + num(net, 1) + '<small>亿</small></strong><div class="fin-tile-sub">' + (net >= 0 ? '可结转用于政策与青训投入' : '需要压缩开支或扩大收入') + '</div></div>' +
      '<div class="stat-tile"><span>财政拨款占收入</span><strong>' + num(fin.extra.govShare, 1) + '<small>%</small></strong><div class="bar mid"><i style="width:' + clampPct(fin.extra.govShare) + '%;background:#0E7490"></i></div><div class="fin-tile-sub">合计 ' + num(fin.extra.govTotal, 1) + ' 亿（总局拨款＋财政专款）</div></div>' +
      '<div class="stat-tile"><span>市场化收入占比</span><strong>' + num(ownShare, 1) + '<small>%</small></strong><div class="bar good"><i style="width:' + clampPct(ownShare) + '%;background:#A8792B"></i></div><div class="fin-tile-sub">转播·赞助·门票·留洋·粉丝等 ' + num(ownTotal, 1) + ' 亿</div></div>' +
      '<div class="stat-tile"><span>本阶段被调查概率</span><strong class="' + (cr.chancePct >= 30 ? 'neg' : '') + '">' + cr.chancePct + '<small>%</small></strong><div class="bar ' + (cr.chancePct >= 30 ? 'bad' : cr.chancePct >= 10 ? 'mid' : 'great') + '"><i style="width:' + clampPct(cr.chancePct) + '%;background:' + chanceColor + '"></i></div><div class="fin-tile-sub">已伸手 ' + cr.acts.length + ' 次 · 累计 +' + num(cr.totalGain, 1) + ' 亿</div></div>' +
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
      '<div class="fg-item"><span>03</span><div><strong>主动申报 · 每阶段限一次</strong><p>消耗 1 点行动点与 0.5 亿申报成本，提交绩效目标与预算执行计划，获批资金直接进入足协账户；挪用专款将留下证据并推高落马风险。</p></div></div>' +
      '</div>';
    html += '<div class="fin-grant-factors"><span class="fgf-label">拨款测算因子</span>' + factorChips + '</div>';
    html += '<div class="fin-grant-action">' + actionCard(s, 'budget_apply') + '<div class="fin-grant-last">' + (lastGrant ? icon('check', 13) + ' 上次申报（' + esc(U.timeLabel(lastGrant.turn)) + '）获批 +' + num(lastGrant.amount, 1) + ' 亿元，已计入足协账户。' : icon('info', 13) + ' 本局尚未申报过财政专项资金。') + '</div></div>';
    html += '</section>';

    html += '<section class="panel fin-grant-rule"><div class="panel-head"><div><h3>专款专用与监督</h3><p>财政资金不是“唐僧肉”：预算、绩效、审计与公开缺一不可</p></div></div>';
    html += '<div class="fg-rule-list">' +
      '<div><b>专款专用</b><p>青少年足球、校园足球与女足专项资金必须用于对应项目，不得挪作行政开支、形象工程或关联企业外包。</p></div>' +
      '<div><b>绩效评价</b><p>拨款与青训人口、梯队建设、校园覆盖、女足成绩等绩效指标挂钩，花不出去或花得不对，下一阶段额度会被压减。</p></div>' +
      '<div><b>公开与审计</b><p>足协需按季度公开预算执行进度，接受体育总局、财政、审计与社会监督；廉政风险越高，审计与纪检抽查越密。</p></div>' +
      '<div><b>挪用后果</b><p>把专款通过外包与关联公司转包套取，属于严重违纪违法：一旦查实将被追缴、处分并移送司法，也是本作贪腐警示结局的高发路径。</p></div>' +
      '</div>';
    html += '<div class="corrupt-links"><button type="button" class="btn btn-outline btn-sm" data-action="switch-tab" data-tab="governance">' + icon('shield', 14) + ' 前往治理与派系查看完整风险雷达</button><button type="button" class="link-btn" data-action="switch-tab" data-tab="rulebook">' + icon('book', 13) + ' 规则手册：财务与贪腐警示</button></div></section>';
    html += '</div>';

    /* ---------- 廉政警示与权力寻租 ---------- */
    html += '<section class="panel corrupt-panel">';
    html += '<div class="corrupt-head"><div class="corrupt-title-block"><span class="corrupt-seal">' + icon('shield', 22) + '</span><div><div class="eyebrow" style="color:#A53425">INTEGRITY WARNING · 廉政警示</div><h3>权力寻租：贪腐、赌球博彩与权色钱权交易</h3><p>下面这些选项以虚构警示模拟的方式，呈现足协权力寻租的典型路径与后果（企业、经纪公司、娱乐圈、网红公司与酒吧夜店的围猎分别见对应页面）：<b>伸出去的手，迟早要被抓住。</b> 本作只做抽象文字警示，不提供操作性细节，也不提供任何真实博彩功能，坚决反对任何现实中的模仿。</p></div></div>';
    html += '<div class="corrupt-stats">' +
      '<div><span>已伸手</span><strong>' + cr.acts.length + '<small> 次</small></strong></div>' +
      '<div><span>累计隐秘收益</span><strong>+' + num(cr.totalGain, 1) + '<small> 亿</small></strong></div>' +
      '<div><span>寻租积分</span><strong>' + num(cr.score, 1) + '</strong></div>' +
      '<div><span>当前廉政风险</span><strong class="' + (s.risk >= 60 ? 'neg' : '') + '">' + Math.round(s.risk) + '</strong></div>' +
      '<div><span>本阶段被调查概率</span><strong class="' + (cr.chancePct >= 30 ? 'neg' : '') + '">' + cr.chancePct + '<small>%</small></strong></div>' +
      '</div>';
    html += '<div class="corrupt-meter"><div class="cm-top"><span>' + icon('alert', 14) + ' 阶段末被纪检监察与审计部门查实的概率</span><strong style="color:' + chanceColor + '">' + cr.chancePct + '%</strong></div><div class="bar ' + (cr.chancePct >= 30 ? 'bad' : cr.chancePct >= 10 ? 'mid' : 'great') + '"><i style="width:' + clampPct(cr.chancePct) + '%;background:' + chanceColor + '"></i></div><p>概率随伸手次数、近期行为、寻租积分、廉政风险、反赌扫黑政策与是否已被立案调查而变化。每阶段结束时结算一次，命中即触发“贪腐落马 · 警示结局”；即使暂时没被查实，记录也会在最终历史评价里留下“带病提拔的争议者”的阴影。</p></div>';
    html += '</div>';

    html += '<div class="corrupt-grid">' + corruptionCardsHtml(s, 'finance') + '</div>';
    html += '<div class="corrupt-more">' + icon('info', 13) + ' <span>更多围猎来源：' + '<button type="button" class="link-btn" data-action="switch-tab" data-tab="enterprises">企业与投资 · 企业干股/土地/采购回扣/会所公关</button>' + '<button type="button" class="link-btn" data-action="switch-tab" data-tab="agents">经纪与市场 · 庇护黑金中介/公关饭局/转会回扣</button>' + '<button type="button" class="link-btn" data-action="switch-tab" data-tab="fans">球迷与场外 · 娱乐圈/网红公司/夜店老板权色围猎</button>' + '。所有寻租记录、证据与风险统一结算。</span></div>';

    html += '<div class="two-col corrupt-lower">';
    html += '<section class="panel corrupt-record-panel"><div class="panel-head"><div><h3>寻租记录与证据链</h3><p>每一次伸手都会被记录；次数越多、时间越近，被调查概率越高</p></div></div>';
    if (cr.acts.length) {
      html += '<div class="corrupt-record-list">' + cr.acts.map(function (a) {
        return '<div class="corrupt-record"><span class="cr-turn">' + esc(U.timeLabel(a.turn)) + '</span><div class="cr-main"><strong>' + esc(a.name) + (a.source ? ' <em class="cr-source">' + esc(a.source) + '</em>' : '') + '</strong><p>' + esc(a.evidence) + '</p></div><em>+' + num(a.gain, 1) + ' 亿</em></div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty-block small">' + icon('shield', 24) + '<p>你还没有伸过手。<br>把权力用在青训、联赛与孩子们身上，才是能写进历史评价的政绩。</p></div>';
    }
    html += '</section>';
    html += '<section class="panel corrupt-watch-panel"><div class="panel-head"><div><h3>纪检与审计线索</h3><p>已进入风险档案的腐败线索</p></div><span class="risk-pill ' + (cr.watchlist.length ? 'high' : 'low') + '">' + (cr.watchlist.length ? cr.watchlist.length + ' 条线索' : '暂无') + '</span></div>';
    if (cr.watchlist.length) {
      html += '<div class="watch-list">' + cr.watchlist.map(function (w) {
        const parts = String(w.text || '').split('：');
        return '<div class="watch-item ' + (w.severity || 'high') + '"><span class="watch-ico">' + icon('alert', 15) + '</span><div><strong>' + esc(parts[0]) + '</strong><p>' + esc(parts.slice(1).join('：') || w.text) + '</p></div></div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="empty-block small"><p>纪检与审计部门暂未掌握关于你的具体线索。<br>但请记住：线索可以暂时沉睡，证据不会自动消失。</p></div>';
    }
    html += '</section></div>';

    html += '<div class="corrupt-warning">' + icon('alert', 18) + '<div><strong>警示结局 · 贪腐落马</strong><p>一旦被查实：开除党籍和公职、移送检察机关依法审查起诉，追缴违纪所得并按 1.6 倍处以罚金，政治资本清零，综合评分压至 12 分以下、评价锁定为 E 级“贪腐落马 · 警示结局”。你主导的改革成果，也会被这双手一起拖进泥里。</p><p class="cw-real">现实中的足球反腐没有“安全着陆”：贪腐、赌球假球、地下博彩、权钱交易与权色交易均属违法犯罪，没有赢家。本作为虚构警示模拟，不提供任何真实博彩或陪侍功能，请勿在现实中模仿。</p></div></div>';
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
    html += pageHead('ENTERPRISE & INVESTMENT', '企业与投资', '足球是烧钱的运动，也是产业。房地产、电商、科技、能源、国企、外资与民营私企带着资金、资源与诉求进场：冠名赞助、俱乐部注资、青训共建、足球城与场馆、留洋与海外合作。<br>企业愿意掏钱是好事，但钱不能买走规则——投资意愿、关系、行业周期与合规风险，都会决定这笔钱能留多久。',
      '<div class="head-stat"><span>累计引入企业投资</span><strong>' + num(st.totalInvested, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>阶段企业收入</span><strong>' + num(st.income, 1) + ' <small>亿</small></strong></div>' +
      '<div class="head-stat"><span>在执行协议</span><strong>' + st.activeCount + ' <small>份</small></strong></div>');

    html += '<div class="stat-strip six ent-strip">' +
      '<div class="stat-tile"><span>累计引入企业投资</span><strong>' + num(st.totalInvested, 1) + '<small>亿</small></strong><div class="fin-tile-sub">共签约 ' + st.totalDeals + ' 份 · 已到期 ' + st.expired + ' 份 · 提前终止 ' + st.exited + ' 份</div></div>' +
      '<div class="stat-tile"><span>在执行长期协议</span><strong>' + st.activeCount + '<small>份</small></strong><div class="fin-tile-sub">合同总额 ' + num(st.activeTotal, 1) + ' 亿 · 剩余应收 ' + num(st.activeRemainingValue, 1) + ' 亿</div></div>' +
      '<div class="stat-tile"><span>阶段企业收入</span><strong>' + num(st.income, 1) + '<small>亿</small></strong><div class="fin-tile-sub">占足协收入 ' + num(st.incomeShare, 1) + '% · 存量 ' + num(detail.base, 1) + ' 亿 ＋ 协议 ' + num(st.activePerStage, 1) + ' 亿 ＋ 政策</div></div>' +
      '<div class="stat-tile"><span>覆盖行业</span><strong>' + st.activeSectors + '<small>/ ' + ov.sectors.length + ' 个</small></strong><div class="bar mid"><i style="width:' + clampPct(st.activeSectors / Math.max(1, ov.sectors.length) * 100) + '%"></i></div><div class="fin-tile-sub">当前有在执行协议的行业数</div></div>' +
      '<div class="stat-tile"><span>企业平均关系</span><strong>' + Math.round(st.avgRelation) + '<small>/100</small></strong><div class="bar ' + U.barTone(st.avgRelation) + '"><i style="width:' + clampPct(st.avgRelation) + '%"></i></div><div class="fin-tile-sub">关系越高，投资意愿与续约越稳</div></div>' +
      '<div class="stat-tile"><span>平均投资意愿</span><strong>' + Math.round(st.avgWilling) + '<small>/100</small></strong><div class="bar ' + U.barTone(st.avgWilling) + '"><i style="width:' + clampPct(st.avgWilling) + '%"></i></div><div class="fin-tile-sub">受行业景气、政策、政绩与风险影响</div></div>' +
      '</div>';

    html += '<section class="panel ent-action-panel"><div class="panel-head"><div><h3>招商与投资者服务</h3><p>每阶段各一次：集中释放招商信号，或一对一修复企业关系与投资意愿</p></div><button class="link-btn" data-action="switch-tab" data-tab="policies">相关招商政策 ' + icon('arrowRight', 13) + '</button></div><div class="ent-action-grid">' + actionCard(s, 'investor_roadshow') + actionCard(s, 'enterprise_service') + '</div><div class="table-note">' + icon('info', 13) + ' 每次签约消耗 1 点行动点；每家企业同时只能有一份在执行协议。企业投资会同时作用于收入、联赛与俱乐部健康、青训、城市就业税收与政绩评价。</div></section>';

    html += '<div class="filter-bar ent-filters">' + ['all'].concat(sectorKeys).map(function (k) {
      const isAll = k === 'all';
      const cnt = isAll ? ov.list.length : ov.list.filter(function (x) { return x.def.sector === k; }).length;
      const nm = isAll ? '全部行业' : E.ENTERPRISE_SECTORS[k].name;
      return '<button type="button" class="filter-pill ' + (sector === k ? 'active' : '') + '" data-action="enterprise-filter" data-sector="' + k + '">' + esc(nm) + ' <em>' + cnt + '</em></button>';
    }).join('') + '</div>';

    html += '<div class="ent-grid">' + filtered.map(function (x) {
      const def = x.def, sd = x.sectorDef, it = x.item, ad = x.activeDeal;
      const rel = it.relation, will = it.willing;
      let card = '<article class="ent-card ' + (ad ? 'is-active' : '') + '" style="--ec:' + sd.color + ';--ec-soft:' + sd.soft + '">';
      card += '<div class="ent-head"><span class="ent-glyph">' + esc(def.glyph) + '</span><div class="ent-title"><h4>' + esc(def.name) + ' <em>' + esc(def.scaleLabel) + '</em></h4><span class="ent-meta"><i class="ent-sector-tag">' + esc(sd.name) + '</i> ' + esc(def.hq) + ' · ' + esc(def.tag) + '</span></div>' + (ad ? '<span class="ent-active-tag">合作中 · 剩 ' + ad.remaining + ' 阶段</span>' : '') + '</div>';
      card += '<p class="ent-desc">' + esc(def.desc) + '</p>';
      card += '<div class="ent-meters"><div><div class="ent-meter-top"><span>关系</span><b>' + Math.round(rel) + '</b></div><div class="bar mini ' + U.barTone(rel) + '"><i style="width:' + clampPct(rel) + '%"></i></div></div><div><div class="ent-meter-top"><span>投资意愿</span><b>' + Math.round(will) + '</b></div><div class="bar mini ' + U.barTone(will) + '"><i style="width:' + clampPct(will) + '%"></i></div></div></div>';
      card += '<div class="ent-demand"><span>企业诉求</span><p>' + esc(def.demand) + '</p></div>';
      card += '<div class="ent-riskline">' + icon('alert', 12) + ' <span>' + esc(def.riskNote) + '</span></div>';
      if (ad) {
        const pct = clampPct((ad.stages - ad.remaining) / Math.max(1, ad.stages) * 100);
        card += '<div class="ent-deal-active" style="--dtc:' + (dealColor[ad.kind] || sd.color) + '"><div class="ent-active-top"><strong>' + esc(ad.kindName) + '</strong><span>合同总额 ' + num(ad.total, 1) + ' 亿 · 每阶段 +' + num(ad.perStage, 1) + ' 亿</span></div><div class="bar mini"><i style="width:' + pct + '%"></i></div><div class="ent-active-foot"><span>已履约 ' + (ad.stages - ad.remaining) + ' / ' + ad.stages + ' 阶段</span><span>剩余 ' + ad.remaining + ' 阶段</span></div></div>';
        card += '<div class="ent-deal-locknote">' + icon('info', 12) + ' 协议到期后可续约或改选其他合作方式；期间该企业不能再签新协议。</div>';
      } else {
        card += '<div class="ent-deals">' + x.deals.map(function (d) {
          const dt = d.type, p = d.preview;
          if (d.ok) {
            return '<div class="ent-deal is-ok" style="--dtc:' + dt.color + '"><div class="ent-deal-main"><strong>' + esc(dt.name) + '</strong><span>总额 <b>' + num(p.total, 1) + '</b> 亿 · 首期 <b>' + num(p.signing, 1) + '</b> 亿 · 每阶段 <b>+' + num(p.perStage, 1) + '</b> 亿</span></div><button type="button" class="btn btn-sm btn-dark" data-action="enterprise-deal" data-ent="' + def.id + '" data-kind="' + dt.id + '">洽谈签约 ' + icon('arrowRight', 12) + '</button></div>';
          }
          return '<div class="ent-deal is-locked" style="--dtc:' + dt.color + '"><div class="ent-deal-main"><strong>' + esc(dt.name) + ' <em>未达条件</em></strong><span>' + esc(d.reason || '暂不可签约') + '</span></div><button type="button" class="btn btn-sm btn-disabled" disabled>暂不可用</button></div>';
        }).join('') + '</div>';
      }
      card += '</article>';
      return card;
    }).join('') + '</div>';

    html += corruptionMiniPanel(s, 'enterprise', {
      kicker: 'ENTERPRISE CAPTURE · 企业围猎警示',
      title: '企业围猎：钱权交易与权色交易',
      desc: '房地产要地、电商要流量、科技要项目、能源与国企要资源、外资要通道、民企要政策——每一项审批与合同背后，都可能藏着干股、回扣、低价土地、围标或“私人招待”。<b>企业主动围猎，官员半推半就，最后没有赢家。</b>',
      gridCls: 'two',
      warnTitle: '警示 · 被围猎的代价',
      warn: '收受企业干股、低价土地、采购回扣或接受企业安排的会所“公关陪伴”，均属违纪违法：一旦被查实，违纪所得按 1.6 倍追缴，政治生命终结，历史评价锁定为 E 级“贪腐落马 · 警示结局”。'
    });

    html += '<section class="panel ent-sector-panel"><div class="panel-head"><div><h3>七大行业特征</h3><p>不同行业的钱，脾气不一样：看重的东西、偏好的合作方式与风险点各不相同</p></div></div><div class="ent-sector-grid">' + ov.sectors.map(function (x) {
      return '<article class="ent-sector-card" style="--sc:' + x.def.color + ';--sc-soft:' + x.def.soft + '"><div class="ent-sector-head"><span class="ent-sector-glyph">' + esc(x.def.glyph) + '</span><div><h4>' + esc(x.def.name) + '<em>' + x.count + ' 家</em></h4><span>已投 ' + num(x.invested, 1) + ' 亿 · 在执行 ' + x.active + ' 份</span></div></div><p>' + esc(x.def.trait) + '</p><div class="ent-sector-risk">' + icon('alert', 11) + '<span>' + esc(x.def.risk) + '</span></div><div class="ent-sector-meters"><span>平均关系 <b>' + Math.round(x.avgRelation) + '</b></span><span>平均意愿 <b>' + Math.round(x.avgWilling) + '</b></span></div></article>';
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
    html += '<section class="panel"><div class="panel-head"><div><h3>企业投资大事记</h3><p>签约、到期、撤资与招商行动记录</p></div></div>';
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

  global.CFR_VIEWS = {
    overview: viewOverview, finance: viewFinance, enterprises: viewEnterprises, policies: viewPolicies, youth: viewYouth, league: viewLeague, agents: viewAgents,
    national: viewNational, overseas: viewOverseas, city: viewCity, media: viewMedia, fans: viewFans, governance: viewGovernance, rulebook: viewRulebook
  };
})(window);
