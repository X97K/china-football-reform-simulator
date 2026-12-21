/* 中国足球改革模拟器 · 应用控制器 */
(function () {
  'use strict';
  const D = window.CFR_DATA, E = window.CFR_ENGINE, U = window.CFR_UI, V = window.CFR_VIEWS;
  const icon = U.icon, esc = U.esc, num = U.num, clampPct = U.clampPct, effectChips = U.effectChips, fxFromEffects = U.fxFromEffects;
  const SAVE_KEY = 'cfr_save_v1';
  const $ = function (id) { return document.getElementById(id); };

  let state = null;
  const ui = {
    tab: 'overview', policyDomain: 'all', mediaFilter: 'all', overseasRegion: 'all', overseasTier: 'all',
    leagueTier: 'csl', amateurRegion: 'north', enterpriseSector: 'all', landingDifficulty: 'standard',
    cityDraft: { cityId: null, modelId: null }, modal: null
  };

  const NAV = [
    { group: '施政', items: [['overview', '总览', 'dashboard'], ['finance', '财务与预算', 'coin'], ['enterprises', '企业与投资', 'building'], ['policies', '政策改革', 'policy'], ['youth', '青训与体教', 'youth'], ['league', '职业联赛', 'league'], ['agents', '经纪与市场', 'briefcase'], ['national', '国家队', 'national'], ['overseas', '留洋与海外', 'plane']] },
    { group: '社会与监督', items: [['city', '足球城', 'city'], ['media', '舆情监督', 'media'], ['fans', '球迷与场外', 'heart'], ['governance', '治理与派系', 'shield']] },
    { group: '参考', items: [['rulebook', '规则手册', 'book']] }
  ];
  const TOTAL_POLICY_LEVELS = D.POLICIES.reduce(function (a, p) { return a + p.levels.length; }, 0);
  const TAB_META = {
    overview: { title: '总览', sub: '主席办公室 · 全局态势' }, finance: { title: '财务与预算', sub: '转播 · 赞助 · 企业投资 · 财政拨款 · 专款预算与权力寻租警示' },
    enterprises: { title: '企业与投资', sub: '房地产 · 电商 · 科技 · 能源 · 国企 · 外资 · 民营私企 · 产业招商' },
    policies: { title: '政策改革', sub: D.POLICIES.length + ' 项改革 · ' + TOTAL_POLICY_LEVELS + ' 个台阶' },
    youth: { title: '青训与体教', sub: '六级梯队 · 教练培养 · 八大战术流派' }, league: { title: '职业联赛', sub: '中超 · 中甲 · 中乙 · 中冠 · 业余金字塔' },
    agents: { title: '经纪与市场', sub: '经纪人公司 · 球员代理 · 行业监管与商业边界' },
    national: { title: '国家队', sub: '国字号 · 世预赛 · 战术与人才池' }, overseas: { title: '留洋与海外', sub: '28 个海外联赛（顶级 + 二级） · 留洋军团' }, city: { title: '足球城', sub: '城市政绩工程与长期运营' },
    media: { title: '舆情监督', sub: '官方媒体 · 专业媒体 · 自媒体' }, fans: { title: '球迷与场外', sub: '粉丝效应 · 娱乐绯闻 · 夜店酒吧与球员自律' }, governance: { title: '治理与派系', sub: '廉政风险 · 派系温度 · 风险档案' },
    rulebook: { title: '规则手册', sub: '现实制度参考与模型边界' }
  };
  const DIM_LABELS = { youth: '青训根基', national: '国家队', leagueGov: '联赛与治理', eduBalance: '体教与派系', city: '足球城与城市', media: '媒体与民意' };
  const DIM_WEIGHTS = { youth: 0.22, national: 0.25, leagueGov: 0.19, eduBalance: 0.12, city: 0.10, media: 0.12 };

  /* ============================================================
   * 存档与提示
   * ============================================================ */
  function saveGame() {
    if (!state) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* 忽略存储异常 */ }
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.version !== 1 || !s.metrics || !s.events || !s.history || !s.national) return null;
      return E.migrateState ? E.migrateState(s) : s;
    } catch (e) { return null; }
  }
  function showToast(text, type, ms) {
    const root = $('toast-root'); if (!root) return;
    while (root.children.length >= 4) root.removeChild(root.firstChild);
    const el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    const ic = type === 'success' ? 'check' : type === 'error' ? 'alert' : type === 'gold' ? 'star' : 'info';
    el.innerHTML = '<span class="toast-ico">' + icon(ic, 16) + '</span><span>' + esc(text) + '</span>';
    root.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    window.setTimeout(function () { el.classList.remove('show'); window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320); }, ms || 3400);
  }
  function toastAchievements(list) {
    (list || []).forEach(function (a, i) {
      window.setTimeout(function () { showToast('解锁里程碑：' + a.name, 'gold', 4200); }, 280 + i * 320);
    });
  }

  /* ============================================================
   * 落地页
   * ============================================================ */
  function renderLanding() {
    const el = $('landing'); if (!el) return;
    const levels = D.POLICIES.reduce(function (a, p) { return a + p.levels.length; }, 0);
    const diffs = Object.keys(D.DIFFICULTIES).map(function (id) { return D.DIFFICULTIES[id]; });
    let html = '<div class="landing-bg" aria-hidden="true"><div class="pitch-lines"></div><div class="landing-glow g1"></div><div class="landing-glow g2"></div><div class="landing-word">REFORM</div></div>';
    html += '<div class="landing-inner">' +
      '<section class="landing-hero">' +
      '<div class="landing-brand"><span class="brand-mark big">革</span><div><strong>中国足球改革模拟器</strong><span>CHINA FOOTBALL REFORM SIMULATOR</span></div></div>' +
      '<div class="landing-kicker">2026 起 · 每届四年 · 成绩续任 / 部门蛰伏 / 竞选回归 / 接班人</div>' +
      '<h1 class="landing-title">中国足球<br><em>改革模拟器</em></h1>' +
      '<p class="landing-lead">你被任命为中国足协主席。桌上摆着下滑的青训人口、欠薪的俱乐部、愤怒的球迷、虎视眈眈的资本与一份纪检信访线索。青训与体教、职业联赛、反腐治理、足球城、媒体监督、国家队——每一个决定，都会被这套系统记住。</p>' +
      '<div class="landing-chips"><span>成绩达标可连续执政</span><span>未达标转任相关部门蛰伏</span><span>承诺竞选重返主席岗位</span><span>培养接班人延伸改革</span><span>U9—U19 六级年龄段梯队</span><span>八大战术流派与循环相克</span><span>青训教练执照与研修体系</span><span>经纪人行业与球员代理</span><span>七大行业企业投资与产业招商</span><span>足协财务、贪腐博彩与权色钱权警示</span><span>粉丝效应与夜店绯闻风波</span><span>中超—中甲—中乙—中冠—业余升降级</span><span>' + D.OVERSEAS_LEAGUES.length + ' 个海外顶级与二级联赛</span><span>足球城与城市发展</span><span>官媒与自媒体监督</span></div>' +
      '<div class="landing-refs"><span>制度参考</span><p>中国足协 · 英足总与 EPPP · 西甲 LCPD · 德国 50+1 · 法国青训 · 意甲青训 · 日本 J 联赛 · 韩国学缘足球 · 沙特 PIF · MLS 指定球员 · 巴西与阿根廷青训出口</p></div>' +
      '<div class="landing-stats"><div><strong>' + D.POLICIES.length + '</strong><span>项改革政策</span></div><div><strong>' + levels + '</strong><span>级改革台阶</span></div><div><strong>' + D.EVENTS.length + '</strong><span>个现实事件</span></div><div><strong>' + D.OVERSEAS_LEAGUES.length + '</strong><span>个海外联赛</span></div><div><strong>' + D.CITIES.length + '</strong><span>座候选城市</span></div></div>' +
      '<div class="landing-fine">现实题材策略模拟 · 含腐败、假球、兴奋剂等抽象叙事 · 无真实博彩功能 · 建议 18 岁以上</div>' +
      '</section>' +
      '<section class="landing-panel"><div class="appointment">' +
      '<div class="appointment-head"><span class="appointment-seal">任</span><div><span>LETTER OF APPOINTMENT</span><strong>任命书</strong></div><em>2026 · 春</em></div>' +
      '<p class="appointment-text">“兹任命你为中国足球协会主席，任期四年。你不必承诺奇迹，但必须回答一个问题：<b>当足球回到孩子、城市与规则之中，中国足球能不能换一种活法？</b>”</p>' +
      '<div class="diff-label">选择你的开局难度</div>' +
      '<div class="diff-list">' + diffs.map(function (d) {
        return '<button type="button" class="diff-card ' + (ui.landingDifficulty === d.id ? 'selected' : '') + '" data-action="landing-difficulty" data-id="' + d.id + '"><span class="diff-seal">' + esc(d.seal) + '</span><div class="diff-body"><div class="diff-top"><strong>' + esc(d.name) + '</strong><em>' + esc(d.label) + '</em></div><p>' + esc(d.desc) + '</p></div><span class="diff-radio">' + (ui.landingDifficulty === d.id ? icon('check', 13) : '') + '</span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="btn btn-primary btn-xl btn-block" data-action="landing-start">就任足协主席 ' + icon('arrowRight', 18) + '</button>' +
      '<button type="button" class="link-btn landing-import-btn" data-action="open-save-transfer" data-mode="import">' + icon('arrowDown', 13) + ' 已有其他设备存档？导入存档</button>' +
      '<div class="landing-note">' + icon('save', 13) + ' 自动存档于本地浏览器 · 支持多届连任、部门蛰伏、竞选回归与接班人交棒</div>' +
      '<div class="landing-disclaimer">本作纯属虚构：所有人物、俱乐部、媒体、城市与事件均不对应现实个人或机构。游戏不构成对现实政策的预测或建议。</div>' +
      '</div></section></div>';
    el.innerHTML = html;
  }

  /* ============================================================
   * 外壳：侧栏 / 顶栏 / 快讯 / 主区
   * ============================================================ */
  function termInfo() {
    const ti = E.getTermInfo(state);
    const c = state.career || {};
    if (state.gameOver) {
      const dep = ti.department;
      return {
        inTerm: 8, active: 8, label: dep ? ('蛰伏期 · ' + dep.name) : E.termNumberLabel(c.termNumber || state.term || 1),
        years: ti.years, inDept: !!dep, deptName: dep ? dep.name : '', rival: c.rival, progressText: '任期已经结束'
      };
    }
    return {
      inTerm: ti.stage, active: ti.active, label: ti.label, years: ti.years, inDept: ti.inDept,
      deptName: ti.department ? ti.department.name : '', rival: ti.rival,
      progressText: ti.inDept ? ('蛰伏期 · 第 ' + ti.active + ' / 8 阶段') : ('第 ' + ti.active + ' / 8 阶段')
    };
  }

  function renderSidebar() {
    const t = termInfo(), pending = state.events.pending.length;
    const fanPending = state.fans && state.fans.pending ? state.fans.pending.length : 0;
    let html = '<div class="brand"><span class="brand-mark">革</span><div><strong>中国足球改革模拟器</strong><span>REFORM DESK</span></div></div>';
    html += '<nav class="nav" aria-label="主导航">';
    NAV.forEach(function (g) {
      html += '<div class="nav-group"><div class="nav-group-label">' + esc(g.group) + '</div>';
      g.items.forEach(function (it) {
        const badge = (it[0] === 'overview' && pending && !state.gameOver) ? '<span class="nav-badge">' + pending + '</span>'
          : (it[0] === 'fans' && fanPending && !state.gameOver) ? '<span class="nav-badge fan">' + fanPending + '</span>' : '';
        html += '<button type="button" class="nav-item ' + (ui.tab === it[0] ? 'active' : '') + '" data-action="switch-tab" data-tab="' + it[0] + '"><span class="nav-ico">' + icon(it[2], 18) + '</span><span class="nav-text">' + esc(it[1]) + '</span>' + badge + '</button>';
      });
      html += '</div>';
    });
    html += '</nav>';
    html += '<div class="side-foot"><div class="term-card"><div class="term-top"><span>' + esc(t.label) + '</span><em>' + esc(t.years) + '</em></div><div class="term-dots">';
    for (let i = 0; i < 8; i++) {
      const cls = state.gameOver ? 'done' : (i + 1 < t.active ? 'done' : i + 1 === t.active ? 'now' : '');
      html += '<i class="' + cls + '" title="第 ' + (i + 1) + ' 阶段"></i>';
    }
    html += '</div><span class="term-progress">' + t.progressText + '</span></div>' +
      (t.inDept && t.rival ? '<div class="side-role"><span>代理主席</span><b>' + esc(t.rival.name) + '</b><em>你在 ' + esc(t.deptName) + '</em></div>' : '') +
      '<div class="side-note">' + icon('save', 12) + ' 自动存档已开启</div>' +
      '<div class="side-btns"><button type="button" class="side-btn" data-action="save-game">' + icon('save', 14) + ' 保存进度</button><button type="button" class="side-btn" data-action="open-save-transfer" data-mode="export">' + icon('arrowUp', 14) + ' 导出存档</button><button type="button" class="side-btn" data-action="open-save-transfer" data-mode="import">' + icon('arrowDown', 14) + ' 导入存档</button><button type="button" class="side-btn" data-action="request-new-game">' + icon('refresh', 14) + ' 重新开始</button></div></div>';
    $('sidebar').innerHTML = html;
  }

  function renderTopbar() {
    const meta = TAB_META[ui.tab] || TAB_META.overview, t = termInfo();
    const p = E.periodInfo(state.turn);
    const net = E.getNet(state), pending = state.events.pending.length;
    const periodText = state.gameOver ? '任期已结束' : (p.label + ' · ' + t.label + ' 第 ' + t.active + ' / 8 阶段');
    const pendingDecision = state.career && state.career.pendingDecision;
    let cta = '';
    if (state.gameOver) cta = '<button type="button" class="btn btn-primary top-cta" data-action="open-final">' + icon('star', 15) + ' 任期已结束 · 查看结局</button>';
    else if (pendingDecision === 'term_end') cta = '<button type="button" class="btn btn-primary top-cta" data-action="open-tenure">' + icon('flag', 15) + ' 查看任期考核' + icon('arrowRight', 15) + '</button>';
    else if (pendingDecision === 'department_end') cta = '<button type="button" class="btn btn-primary top-cta" data-action="open-department-end">' + icon('flag', 15) + ' 足协换届选举' + icon('arrowRight', 15) + '</button>';
    else if (pendingDecision === 'election_lost') cta = '<button type="button" class="btn btn-primary top-cta" data-action="open-election-result">' + icon('flag', 15) + ' 查看竞选结果' + icon('arrowRight', 15) + '</button>';
    else if (pending > 0) cta = '<button type="button" class="btn btn-primary top-cta has-pending" data-action="handle-events"><span class="pulse-dot light"></span>处理待办事件（' + pending + '）' + icon('arrowRight', 15) + '</button>';
    else cta = '<button type="button" class="btn btn-primary top-cta" data-action="request-end-turn">' + icon('play', 14) + ' 推进半年' + icon('arrowRight', 15) + '</button>';
    const riskCls = U.riskTone(state.risk);
    let html = '<div class="top-title"><span class="eyebrow">' + esc(meta.sub) + '</span><div class="top-title-row"><h1>' + esc(meta.title) + '</h1><span class="period-chip">' + icon('clock', 13) + ' ' + esc(periodText) + '</span></div></div>';
    html += '<div class="top-right"><div class="resources">' +
      '<div class="res-pill" title="可用资金与每阶段净结余（收入减刚性支出）"><span class="res-ico coin">' + icon('coin', 16) + '</span><div><span>资金</span><strong>' + num(state.funds, 1) + '<small> 亿</small></strong></div><em class="res-sub ' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '') + num(net, 1) + '/阶段</em></div>' +
      '<div class="res-pill" title="政治资本：受派系关系与事件影响；低于 35 将影响任期考核续任，低于 5 将被迫提前结束任期"><span class="res-ico pol">' + icon('flag', 16) + '</span><div><span>政治资本</span><strong>' + Math.round(state.political) + '</strong></div></div>' +
      '<div class="res-pill" title="每阶段可执行 3 次政策、行动或城市建设"><span class="res-ico ap">' + icon('target', 16) + '</span><div><span>行动点</span><div class="ap-row"><span class="ap-dots">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < state.ap ? 'on' : '') + '"></i>'; }).join('') + '</span><strong>' + state.ap + '<small>/3</small></strong></div></div></div>' +
      '<div class="res-pill risk-pill ' + riskCls + '" title="廉政风险：阶段末自然衰减；达到 75 后每阶段可能触发纪检监察立案调查"><span class="res-ico risk">' + icon('shield', 16) + '</span><div><span>廉政风险</span><strong>' + Math.round(state.risk) + '</strong></div><em class="res-sub">' + (state.risk >= 75 ? '高危' : state.risk >= 60 ? '警戒' : state.risk >= 40 ? '关注' : '安全') + '</em></div>' +
      '</div>' + cta + '</div>';
    $('topbar').innerHTML = html;
  }

  function renderTicker() {
    const el = $('ticker'); if (!el) return;
    const items = state.news.slice(0, 5);
    if (!items.length) { el.innerHTML = ''; return; }
    const seq = items.map(function (n) { return '<span class="tick-item"><i class="tick-dot ' + (n.tone === 'neg' ? 'neg' : n.tone === 'pos' ? 'pos' : '') + '"></i>' + esc(n.title) + '</span>'; }).join('');
    el.innerHTML = '<div class="ticker-label">' + icon('media', 13) + ' 快讯</div><div class="ticker-marquee"><div class="ticker-track">' + seq + seq + '</div></div>';
  }

  function departmentBanner() {
    const c = state.career || {};
    const dep = E.DEPARTMENT_MAP[c.departmentId];
    if (!dep) return '';
    const r = c.rival || {};
    const ti = E.getTermInfo(state);
    return '<div class="dept-banner" style="--dc:' + dep.color + ';--dcs:' + dep.soft + '">' +
      '<div class="dept-banner-main"><span class="dept-banner-glyph">' + esc(dep.glyph) + '</span><div><div class="eyebrow">蛰伏期 · ' + ti.startYear + '—' + ti.endYear + ' · 第 ' + ti.active + ' / 8 阶段</div><h3>你现在是 ' + esc(dep.name) + ' · ' + esc(dep.role) + '</h3><p>' + esc(dep.desc) + ' 你只能推动本职相关的政策与行动；代理主席 <b>' + esc(r.name || '—') + '</b>（' + esc(r.title || '') + '）正在主政。对手任期结束后，可凭竞选承诺重返主席岗位，也可以培养接班人。</p></div></div>' +
      '<div class="dept-banner-side"><span>代理主席</span><strong>' + esc(r.name || '—') + '</strong><em>' + esc(r.title || '') + '</em></div></div>';
  }
  function renderApp(opts) {
    opts = opts || {};
    if (!state) { $('app').classList.add('hidden'); $('landing').classList.remove('hidden'); return; }
    $('landing').classList.add('hidden'); $('app').classList.remove('hidden');
    const prev = window.scrollY;
    renderSidebar(); renderTopbar(); renderTicker();
    const fn = V[ui.tab] || V.overview;
    let viewHtml = fn(state, ui);
    if (state.career && state.career.status === 'department' && !state.gameOver) viewHtml = departmentBanner() + viewHtml;
    $('main').innerHTML = viewHtml;
    if (opts.keepScroll) { window.requestAnimationFrame(function () { window.scrollTo(0, prev); }); }
    else { window.scrollTo(0, 0); }
  }
  function renderAll() {
    if (state) { renderApp({}); } else { $('app').classList.add('hidden'); $('landing').classList.remove('hidden'); renderLanding(); }
    renderModal();
  }

  /* ============================================================
   * 弹窗
   * ============================================================ */
  function modalShell(type, body, opts) {
    opts = opts || {};
    return '<div class="modal-backdrop" data-action="modal-backdrop"><div class="modal-card modal-' + type + ' ' + (opts.cls || '') + '" role="dialog" aria-modal="true">' + (opts.closable ? '<button type="button" class="modal-x" data-action="close-modal" aria-label="关闭">' + icon('x', 18) + '</button>' : '') + body + '</div></div>';
  }
  function dimBars(dims, weights) {
    return '<div class="dim-list">' + Object.keys(DIM_LABELS).map(function (k) {
      const v = dims[k] || 0;
      return '<div class="dim-row"><div class="dim-top"><span>' + DIM_LABELS[k] + (weights ? ' <em>权重 ' + Math.round(weights[k] * 100) + '%</em>' : '') + '</span><strong>' + Math.round(v) + '</strong></div><div class="bar ' + U.barTone(v) + '"><i style="width:' + clampPct(v) + '"></i></div></div>';
    }).join('') + '</div>';
  }

  function renderEventModal() {
    const m = ui.modal, id = m.eventId || (state.events.pending[0] || '');
    const ev = E.EVENT_MAP[id];
    if (!ev) return modalShell('event', '<div class="modal-body"><p>事件不存在或已处理。</p><button class="btn btn-primary" data-action="close-modal">关闭</button></div>');
    if (m.result) {
      const res = m.result;
      const ach = res.newAchievements || [];
      let html = '<div class="modal-topline"><span class="source-tag">' + esc(ev.source || '线报') + '</span><span class="cat-tag">' + esc(ev.category || '事件') + '</span><span class="ev-count">决策已生效</span></div>';
      html += '<h2 class="modal-title">' + esc(res.title) + '</h2>';
      html += '<div class="event-result-label">你的选择</div><div class="chosen-choice">' + esc(res.choiceLabel) + '</div>';
      html += '<div class="event-outcome">' + String(res.outcome || '').split('\n').filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>';
      html += '<div class="result-fx"><div class="fx-label">即时影响</div>' + (res.tokens && res.tokens.length ? effectChips(res.tokens) : '<span class="faint">无直接数值变动</span>') + '</div>';
      if (res.schedule) html += '<div class="alert-line warn">' + icon('clock', 15) + ' <span>此事不会就此结束，后续阶段可能出现新的发酵。</span></div>';
      if (res.watch) html += '<div class="alert-line warn">' + icon('alert', 15) + ' <span>已记入风险档案：' + esc(res.watch.text) + '</span></div>';
      if (ach.length) html += '<div class="achieve-lines">' + ach.map(function (a) { return '<span class="honor-chip">' + icon('star', 12) + esc(a.name) + '</span>'; }).join('') + '</div>';
      html += '<div class="modal-actions"><button type="button" class="btn btn-primary btn-lg" data-action="event-continue">继续 ' + icon('arrowRight', 16) + '</button></div>';
      return modalShell('event', html);
    }
    const choices = E.eventChoices(ev, state);
    let html = '<div class="modal-topline"><span class="source-tag">' + esc(ev.source || '线报') + '</span><span class="cat-tag">' + esc(ev.category || '事件') + '</span><span class="ev-count">待办 1 / ' + state.events.pending.length + '</span></div>';
    html += '<h2 class="modal-title">' + esc(ev.title) + '</h2>';
    html += '<div class="event-story">' + String(E.eventIntro(ev, state)).split('\n').filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>';
    html += '<div class="choice-list">' + choices.map(function (c, i) {
      return '<button type="button" class="choice-btn" data-action="event-choice" data-index="' + i + '"><span class="choice-idx">' + String.fromCharCode(65 + i) + '</span><span class="choice-body"><strong>' + esc(c.label) + '</strong>' + (c.detail ? '<em>' + esc(c.detail) + '</em>' : '') + '<span class="choice-fx">' + effectChips(c.tokens) + '</span>' + (c.schedule ? '<span class="choice-warn">' + icon('clock', 12) + ' 可能在后续阶段继续发酵</span>' : '') + (c.watch ? '<span class="choice-warn">' + icon('alert', 12) + ' 会留下可被追查的隐患</span>' : '') + '</span><span class="choice-arrow">' + icon('chevronRight', 18) + '</span></button>';
    }).join('') + '</div>';
    html += '<div class="modal-footnote">事件不消耗行动点。选择的后果会立即生效，并可能改变派系、指标与后续事件链。</div>';
    return modalShell('event', html);
  }

  function renderReportModal(report) {
    const p = report.from;
    const chg = report.changes || [];
    const res = report.results || [];
    const league = report.league || {};
    const cityInfo = report.city || {};
    const warnings = report.warnings || [];
    const news = (report.news || []).slice(0, 3);
    const ach = report.newAchievements || [];
    let html = '<div class="report-head"><div class="eyebrow">STAGE BRIEFING</div><h2 class="modal-title">' + p.label + ' · 阶段简报</h2><p class="modal-sub">' + esc(p.label) + '已经结束。财政、赛场、城市与舆论，都留下了这一阶段的刻度。</p></div>';
    html += '<div class="report-fin">' +
      '<div><span>财政收入</span><strong class="pos">+' + num(report.income, 1) + ' 亿</strong></div>' +
      '<div><span>刚性支出</span><strong class="neg">-' + num(report.upkeep, 1) + ' 亿</strong></div>' +
      '<div><span>净结余</span><strong class="' + (report.net >= 0 ? 'pos' : 'neg') + '">' + (report.net >= 0 ? '+' : '') + num(report.net, 1) + ' 亿</strong></div>' +
      '<div><span>期末资金</span><strong>' + num(report.fundsAfter, 1) + ' 亿</strong></div>' +
      '</div>';
    if (warnings.length) html += '<div class="report-warnings">' + warnings.map(function (w) { return '<div class="alert-line danger">' + icon('alert', 15) + ' <span>' + esc(w) + '</span></div>'; }).join('') + '</div>';
    html += '<div class="report-grid"><div class="report-col">';
    html += '<h3 class="report-sec-title">' + icon('flag', 15) + ' 赛场战报</h3>';
    if (res.length) {
      html += '<div class="report-results">' + res.map(function (r) {
        return '<div class="report-result tier-' + U.resultTone(r.tier) + '"><div class="rr-main"><strong>' + esc(r.name) + '</strong><span>' + esc(r.label) + '</span></div><span class="tier-badge ' + U.resultTone(r.tier) + '">' + (r.tier >= 4 ? '突破' : r.tier === 3 ? '达标' : r.tier === 2 ? '过关' : '失利') + '</span></div>';
      }).join('') + '</div>';
    } else html += '<p class="faint">本阶段没有国字号比赛。</p>';
    if (league.champion) html += '<div class="report-league">' + icon('league', 15) + ' <span>' + league.season + ' 赛季中超冠军：<b>' + esc(league.champion) + '</b>（' + league.championPoints + ' 分） · 金靴 ' + esc(league.topScorer) + '（' + league.topScorerGoals + ' 球）</span></div>';
    else if (league.leader) html += '<div class="report-league">' + icon('league', 15) + ' <span>中超半程领跑：<b>' + esc(league.leader) + '</b>；射手榜首 ' + esc((league.topScorers && league.topScorers[0] && league.topScorers[0].name) || '—') + '</span></div>';
    if (cityInfo.opened) html += '<div class="report-league">' + icon('city', 15) + ' <span>足球城正式开园，进入运营期。</span></div>';
    if (cityInfo.mature) html += '<div class="report-league">' + icon('star', 15) + ' <span>足球城通过考核，升级为“成熟足球之城”。</span></div>';
    if (cityInfo.backlash) html += '<div class="report-league neg">' + icon('alert', 15) + ' <span>足球城出现运营或舆情预警，请前往“足球城”查看。</span></div>';
    if (league.seasonEnd) {
      const se = league.seasonEnd;
      html += '<div class="report-league">' + icon('league', 15) + ' <span>' + se.season + ' 赛季国内联赛收官：中超 <b>' + esc(se.csl.champion) + '</b> 夺冠（' + esc(se.csl.relegated.join('、')) + ' 降级）；中甲升级 ' + esc(se.cl1.promoted.join('、')) + '；中乙升级 ' + esc(se.cl2.promoted.join('、')) + '；中冠升级 ' + esc(se.cmcl.promoted.join('、')) + '。</span></div>';
    }
    if (report.academy && (report.academy.promoted.length || report.academy.intake)) {
      const ac = report.academy;
      html += '<div class="report-league">' + icon('youth', 15) + ' <span>青训梯队：' + (ac.promoted.length ? '晋升 ' + esc(ac.promoted.join('、')) + ' 进入一线队／国家队考察名单' : '青年球员稳步成长') + (ac.intake ? '；新招入 ' + ac.intake + ' 名梯队苗子' : '') + (ac.topProspect ? '；当前头号新星 ' + esc(ac.topProspect.name) + '（潜力 ' + Math.round(ac.topProspect.potential) + '）' : '') + '</span></div>';
    }
    if (report.overseasSummary) {
      const os = report.overseasSummary;
      html += '<div class="report-league">' + icon('plane', 15) + ' <span>海外军团：' + os.count + ' 人（五大联赛 ' + os.fiveCount + ' 人 · 核心／主力 ' + os.starCount + ' 人），国家队战力加成 +' + num(os.power, 1) + '，海外收入 ' + num(os.income, 2) + ' 亿。</span></div>';
    }
    if (report.fans && report.fans.generated && report.fans.generated.length) {
      html += '<div class="report-league neg">' + icon('heart', 15) + ' <span>场外风波：新增 ' + report.fans.generated.length + ' 起（' + esc(report.fans.generated.map(function (g) { return g.typeName + '·' + g.playerName; }).join('、')) + '），请前往“球迷与场外”处理。</span></div>';
    }
    if (report.agents && (report.agents.switches || report.agents.suppressed)) {
      const agR = report.agents;
      html += '<div class="report-league ' + (agR.suppressed ? 'neg' : '') + '">' + icon('briefcase', 15) + ' <span>经纪行业：' + (agR.switches ? agR.switches + ' 名球员转投正规经纪团队；' : '') + (agR.suppressed ? '行业受压（自由度或信任过低），商业价值与海外关系受损。' : '行业合规度提升。') + '</span></div>';
    }
    if (report.enterprises && (report.enterprises.active || (report.enterprises.expired && report.enterprises.expired.length) || (report.enterprises.risks && report.enterprises.risks.length))) {
      const enR = report.enterprises;
      const enRisk = !!(enR.risks && enR.risks.length);
      html += '<div class="report-league ' + (enRisk ? 'neg' : '') + '">' + icon('building', 15) + ' <span>企业投资：' + (enR.active ? '正在执行的长期合作协议 ' + enR.active + ' 份' : '暂无执行中的协议') + (enR.expired && enR.expired.length ? '；到期 ' + enR.expired.length + ' 份（' + esc(enR.expired.map(function (x) { return x.entName + '·' + x.kindName; }).join('、')) + '）' : '') + (enRisk ? '；风险事件：' + esc(enR.risks.map(function (r) { return r.text; }).join('；')) : '') + '。</span></div>';
    }
    if (report.corruptionEnd) {
      html += '<div class="report-league neg">' + icon('alert', 15) + ' <span>东窗事发：纪检监察机关已对你立案审查调查，违纪所得将被追缴，政治生命与改革成果面临终结。</span></div>';
    }
    if (report.departmentEnd && report.department) {
      const dp = report.department;
      html += '<div class="report-league">' + icon('flag', 15) + ' <span>对手任期结束：你分管的' + esc(dp.deptName) + '部门评分 ' + dp.deptScore + '（' + esc(dp.summary) + '）' + ' 代理主席' + esc(dp.rival ? dp.rival.name : '') + '的民意支持度为 ' + dp.rivalApproval + '。下一步将进入足协换届选举。</span></div>';
    }
    html += '</div><div class="report-col">';
    html += '<h3 class="report-sec-title">' + icon('trend', 15) + ' 指标变化</h3>';
    html += chg.length ? '<div class="report-changes">' + chg.map(function (c) { return '<span class="fx-chip ' + c.css + '">' + esc(c.label) + ' ' + esc(c.text) + '</span>'; }).join('') + '</div>' : '<p class="faint">本阶段各项指标基本持平。</p>';
    if (news.length) html += '<h3 class="report-sec-title" style="margin-top:18px">' + icon('media', 15) + ' 媒体头条</h3><div class="report-news">' + news.map(function (n) { return '<div class="report-news-row"><span class="channel-badge" style="--ch:' + U.newsChannel(n.source).color + '">' + esc(U.newsChannel(n.source).name) + '</span><span>' + esc(n.title) + '</span></div>'; }).join('') + '</div>';
    if (ach.length) html += '<div class="achieve-lines" style="margin-top:16px">' + ach.map(function (a) { return '<span class="honor-chip">' + icon('star', 12) + esc(a.name) + '</span>'; }).join('') + '</div>';
    html += '</div></div>';
    let foot = '';
    if (report.corruptionEnd || state.gameOver) {
      foot = '<span class="foot-note">' + (report.corruptionEnd ? '纪检监察机关已对你立案审查调查，违纪所得将被追缴，政治生命与改革成果面临终结。' : '本阶段结束后任期已经终止。') + '</span><button type="button" class="btn btn-danger btn-lg" data-action="report-continue">查看最终结局 ' + icon('arrowRight', 16) + '</button>';
    } else if (report.termEnd) {
      const isDept = !!(state.career && state.career.status === 'department');
      foot = '<span class="foot-note">' + (isDept ? '对手四年任期已经结束，足协即将进入换届选举。' : '本任期已经走完，执委会将根据任期成绩单决定是否支持你继续担任主席。') + '</span><button type="button" class="btn btn-primary btn-lg" data-action="report-continue">' + (isDept ? '查看换届结果' : '查看任期考核') + ' ' + icon('arrowRight', 16) + '</button>';
    } else {
      foot = '<span class="foot-note">下一阶段：<b>' + esc(report.toLabel || '') + '</b>' + (state.events.pending.length ? ' · 有 ' + state.events.pending.length + ' 项新待办事件' : '') + '</span><button type="button" class="btn btn-primary btn-lg" data-action="report-continue">进入下一阶段 ' + icon('arrowRight', 16) + '</button>';
    }
    html += '<div class="modal-actions split">' + foot + '</div>';
    return modalShell('report', html);
  }

  function policyNameById(id) {
    const p = D.POLICIES.filter(function (x) { return x.id === id; })[0];
    return p ? p.name : id;
  }
  function renderTenureModal() {
    const c = state.career || {};
    const ev = c.lastTermResult || state.lastEvaluation;
    if (!ev) return modalShell('tenure', '<div class="modal-body"><p>暂无任期评估。</p></div>');
    const label = E.termNumberLabel(c.termNumber || state.term || 1);
    const evGoals = ev.goals || E.getTermGoals(state);
    const goalsMet = ev.goalsMet != null ? ev.goalsMet : evGoals.filter(function (g) { return g.met; }).length;
    const req = ev.goalsRequired || 2;
    const nextLabel = E.termNumberLabel((c.termNumber || 1) + 1);
    let html = '<div class="eval-head"><div class="eyebrow">END OF TERM · ' + esc(ev.atLabel || '任期考核') + '</div><h2 class="modal-title">' + esc(label) + '考核</h2><p class="modal-sub">续任规则：综合评分 ≥ 50、政治资本 ≥ 35、派系最低 ≥ 20，并至少达成 2 项任期成绩，即可继续担任足协主席。未达标时，可转任与你改革轨迹直接相关的足协部门继续深耕；若没有任何相关部门，则只能退出第一线。</p></div>';
    html += '<div class="eval-hero"><div class="grade-badge big ' + U.gradeClass(ev.grade) + '">' + esc(ev.grade) + '</div><div class="eval-score"><div><span>综合评分</span><strong>' + num(ev.total, 1) + '<small> / 100</small></strong></div><p class="' + (ev.eligible ? 'pos' : 'neg') + '">' + (ev.eligible ? icon('check', 15) + ' 成绩达标 · 可继续担任主席' : icon('alert', 15) + ' 未达标 · 不能直接续任') + '</p><p class="eval-title">历史暂定评价：<b>' + esc(ev.legacy.title) + '</b></p></div><div class="eval-bonus"><span>任期成绩单</span><strong>' + goalsMet + ' / ' + req + '</strong><em>里程碑 +' + num(ev.bonus || 0, 1) + '</em></div></div>';
    if (ev.reasons && ev.reasons.length) html += '<div class="reason-box">' + ev.reasons.map(function (r) { return '<div class="reason-row">' + icon('x', 14) + ' ' + esc(r) + '</div>'; }).join('') + '</div>';

    html += '<div class="term-goals"><div class="term-goals-head"><h3 class="report-sec-title">' + icon('flag', 15) + ' 任期成绩单 <span class="goal-count ' + (goalsMet >= req ? 'is-ok' : 'is-low') + '">' + goalsMet + ' / ' + req + ' 项达标</span></h3><p>以下 6 项任期成绩至少达成 2 项；基础线为综合评分 ≥ 50、政治资本 ≥ 35、无派系关系低于 20。</p></div><div class="term-goal-grid">' + evGoals.map(function (g) {
      return '<div class="term-goal ' + (g.met ? 'is-met' : 'is-miss') + '"><div class="tg-top"><span class="tg-ico">' + icon(g.met ? 'check' : 'x', 13) + '</span><strong>' + esc(g.label) + '</strong><em>' + (g.met ? '已达成' : '未达成') + '</em></div><p>' + esc(g.desc) + '</p><span class="tg-now">' + esc(g.current || '') + '</span></div>';
    }).join('') + '</div></div>';

    html += '<div class="eval-grid"><div class="eval-dims"><h3 class="report-sec-title">' + icon('target', 15) + ' 六维评分</h3>' + dimBars(ev.dims, ev.weights) + '</div><div class="eval-side"><div class="eval-note"><h4>续任与去向</h4><p>达标即可继续担任足协主席，开启下一个四年；只要每届都能交出成绩单，你可以一直干下去。</p><p>未达标但足协内有与你改革轨迹直接相关的部门（你推动过的政策、做过的行动或亲自抓过的项目），可以转任该部门蛰伏四年，等待对手任期结束后再竞选回归；也可以培养接班人。</p></div></div></div>';

    html += '<div class="term-decision">';
    if (ev.eligible) {
      html += '<div class="term-decision-title">' + icon('check', 15) + ' 去向选择：继续执政，或交棒后人</div><div class="term-actions">' +
        '<button type="button" class="btn btn-primary btn-lg" data-action="continue-president">继续担任足协主席 · 开启' + esc(nextLabel) + ' ' + icon('arrowRight', 16) + '</button>' +
        '<button type="button" class="btn btn-outline btn-lg" data-action="open-successor">' + icon('users', 15) + ' 培养接班人 · 交棒延伸改革</button>' +
        '<button type="button" class="btn btn-ghost btn-lg" data-action="retire">功成身退 · 接受历史评价</button>' +
        '</div>';
    } else if (state.flags.forcedOut) {
      html += '<div class="term-decision-title neg">' + icon('alert', 15) + ' 被迫离开主席岗位</div><div class="alert-line danger">' + icon('alert', 15) + ' <span>' + esc(state.flags.forcedOut) + ' 你已无法转任部门，只能接受结局。</span></div><div class="term-actions"><button type="button" class="btn btn-primary btn-lg" data-action="exit-frontline" data-reason="' + esc(state.flags.forcedOut) + '">接受结局 ' + icon('arrowRight', 16) + '</button></div>';
    } else {
      const related = E.getRelatedDepartments(state);
      if (related.length) {
        html += '<div class="term-decision-title warn">' + icon('info', 15) + ' 未达标 · 选择与你息息相关的部门继续改革</div><p class="term-decision-tip">以下部门与你在任内的政策、行动或项目直接相关。选择其一转任部门负责人，在对手四年任期内继续深耕；对手任期结束后可凭竞选承诺重返主席岗位，也可以培养接班人。</p><div class="dept-option-grid">' + related.map(function (item) {
          const dep = item.department, rel = item.relation;
          return '<article class="dept-option-card" style="--dc:' + dep.color + ';--dcs:' + dep.soft + '"><div class="dept-option-top"><span class="dept-option-glyph">' + esc(dep.glyph) + '</span><div><h4>' + esc(dep.name) + '</h4><span>' + esc(dep.role) + '</span></div></div><p>' + esc(dep.desc) + '</p><div class="dept-evidence"><span>与你息息相关</span>' + rel.evidence.slice(0, 3).map(function (e) { return '<em>' + esc(e) + '</em>'; }).join('') + '</div><div class="dept-policies"><span>可推动政策：</span>' + dep.policies.map(function (pid) { return esc(policyNameById(pid)); }).join(' / ') + '</div><button type="button" class="btn btn-primary btn-block" data-action="enter-department" data-id="' + dep.id + '">转任 ' + esc(dep.name) + ' ' + icon('arrowRight', 15) + '</button></article>';
        }).join('') + '</div><div class="term-actions secondary"><button type="button" class="btn btn-outline" data-action="exit-frontline" data-reason="任期考核未达标，你选择不转任部门，退出足球一线。">婉拒安排 · 退出第一线</button></div>';
      } else {
        html += '<div class="term-decision-title neg">' + icon('alert', 15) + ' 没有与你改革轨迹相关的部门</div><div class="alert-line danger">' + icon('alert', 15) + ' <span>你在任内没有留下与任何足协部门直接相关的政策、行动或项目，无法转任部门。你只能退出第一线，这次改革暂告一段落。</span></div><div class="term-actions"><button type="button" class="btn btn-primary btn-lg" data-action="exit-frontline" data-reason="任期考核未达标，且没有任何与你改革轨迹直接相关的部门可去，你退出足球一线，另谋出路。">退出第一线 · 接受结局 ' + icon('arrowRight', 16) + '</button></div>';
      }
    }
    html += '</div>';
    return modalShell('tenure', html, { cls: 'modal-wide' });
  }

  function renderDepartmentEndModal() {
    const de = (state.career && state.career.lastDeptResult) || E.evaluateDepartmentPeriod(state);
    if (!de) return modalShell('departmentEnd', '<div class="modal-body"><p>暂无换届数据。</p></div>');
    const promised = (ui.modal && ui.modal.promises) || [];
    const promos = E.getElectionPromises(state);
    let html = '<div class="eval-head"><div class="eyebrow">INTERREGNUM END · 对手任期结束</div><h2 class="modal-title">足协换届：夺回主席之位？</h2><p class="modal-sub">你在' + esc(de.deptName) + '蛰伏四年。现在代理主席任期届满，足协将进行换届选举：选择 2 项竞选承诺，争取执委会与各方支持；也可以选择培养接班人，把改革火线交出去。</p></div>';
    html += '<div class="dept-end-hero">' +
      '<div class="dept-end-card" style="--dc:' + de.color + ';--dcs:' + de.soft + '"><span class="dept-glyph">' + esc(de.glyph) + '</span><div><span class="eyebrow">你的部门答卷</span><h3>' + esc(de.deptName) + ' <em>' + esc(de.role) + '</em></h3><p>' + esc(de.summary) + '</p></div><div class="dept-score"><span>部门评分</span><strong>' + de.deptScore + '</strong><small>/100</small></div></div>' +
      '<div class="dept-end-card rival"><span class="dept-glyph">主</span><div><span class="eyebrow">代理主席四年</span><h3>' + esc(de.rival ? de.rival.name : '代理主席') + ' <em>' + esc(de.rival ? de.rival.title : '') + '</em></h3><p>' + esc(de.rivalSummary) + '</p></div><div class="dept-score"><span>民意支持</span><strong>' + de.rivalApproval + '</strong><small>/100</small></div></div>' +
      '</div>';
    html += '<div class="dept-metrics">' + de.metricRows.map(function (r) {
      return '<div class="dm-row"><span>' + esc(r.label) + '</span><div class="dm-bar"><i style="width:' + clampPct(Math.max(0, Math.min(100, r.after))) + '%;background:' + de.color + '"></i></div><strong>' + r.before + ' → ' + r.after + '</strong><em class="' + (r.delta >= 0 ? 'pos' : 'neg') + '">' + (r.delta >= 0 ? '+' : '') + r.delta + '</em></div>';
    }).join('') + '<div class="dm-foot">本职政策推进 ' + de.policyGain + ' 级' + (de.resolvedDelta ? ' · 处理场外风波 ' + de.resolvedDelta + ' 起' : '') + ' · 部门评分越高、承诺越贴合民意，竞选胜率越高。</div></div>';

    html += '<div class="promise-section"><div class="promise-head"><h3 class="report-sec-title">' + icon('flag', 15) + ' 选择 2 项竞选承诺</h3><span class="promise-count ' + (promised.length === 2 ? 'is-full' : '') + '">已选 ' + promised.length + ' / 2</span></div><p class="promise-tip">承诺共鸣度越高（与各派系关系、相关指标现状匹配），竞选支持度越高。点击卡片选择或取消。</p><div class="promise-grid">' + promos.map(function (p) {
      const sel = promised.indexOf(p.id) >= 0;
      return '<button type="button" class="promise-card ' + (sel ? 'is-selected' : '') + '" data-action="toggle-promise" data-id="' + p.id + '" style="--pc:' + p.color + '"><div class="promise-top"><span class="promise-glyph">' + esc(p.glyph) + '</span><div><strong>' + esc(p.title) + '</strong><span>' + esc(p.blocs.join(' / ')) + '</span></div><em class="promise-res">共鸣 ' + p.resonance + '</em></div><p>' + esc(p.desc) + '</p><div class="promise-metrics">' + p.metrics.map(function (m) { return '<span>' + esc(m.label) + ' <b>' + m.value + '</b></span>'; }).join('') + '</div></button>';
    }).join('') + '</div></div>';

    html += '<div class="modal-actions split"><span class="foot-note">支持度 = 部门评分×32% + 政治资本×12% + 派系平均关系×16% + 承诺共鸣×40%，与代理主席民意支持度对比决定胜率。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="open-successor">培养接班人 · 交棒</button><button type="button" class="btn btn-outline" data-action="exit-frontline" data-reason="你选择不再等待，退出足球一线，把未竟的改革留给后来者。">退出第一线</button><button type="button" class="btn btn-primary btn-lg" data-action="run-election" ' + (promised.length === 2 ? '' : 'disabled') + '>提交承诺 · 参加足协主席选举 ' + icon('arrowRight', 16) + '</button></div></div>';
    return modalShell('departmentEnd', html, { cls: 'modal-wide' });
  }

  function renderElectionResultModal() {
    const r = (ui.modal && ui.modal.result) || (state.career && state.career.lastElection);
    if (!r) return modalShell('electionResult', '<div class="modal-body"><p>暂无选举结果。</p><button class="btn btn-primary" data-action="close-modal">关闭</button></div>');
    const deptName = r.deptName || '部门';
    let html = '<div class="eval-head"><div class="eyebrow">CFA ELECTION · 足协主席选举结果</div><h2 class="modal-title">' + (r.win ? '当选足协主席！' : '竞选失利') + '</h2><p class="modal-sub">' + (r.win ? '你击败了代理主席' + (r.rival ? r.rival.name : '') + '，重返中国足协主席岗位，继续完成你的改革。' : ((r.support >= r.rivalScore ? '你的民意支持度（' + r.support + '）高于对手（' + r.rivalScore + '），但执委会闭门投票出现逆转，代理主席' : '代理主席') + (r.rival ? r.rival.name : '') + '赢得连任。你在' + esc(deptName) + '的蛰伏还没有白费，接下来可以选择留任等待、培养接班人，或退出第一线。')) + '</p></div>';
    html += '<div class="election-board ' + (r.win ? 'win' : 'lose') + '"><div class="eb-side"><span>你的支持度</span><strong>' + r.support + '</strong><em>部门评分 ' + r.deptScore + ' · 承诺共鸣 ' + r.promiseAvg + '</em></div><div class="eb-vs"><span>VS</span><small>胜率 ' + Math.round(r.probability * 100) + '%</small></div><div class="eb-side rival"><span>' + (r.rival ? esc(r.rival.name) : '代理主席') + '</span><strong>' + r.rivalScore + '</strong><em>四年民意支持度</em></div></div>';
    html += '<div class="promise-chosen">' + (r.promises || []).map(function (p) { return '<span class="promise-chip" style="--pc:' + p.color + '"><b>' + esc(p.glyph) + '</b>' + esc(p.title) + ' · 共鸣 ' + p.resonance + '</span>'; }).join('') + '</div>';
    if (r.win) {
      html += '<div class="modal-actions"><button type="button" class="btn btn-primary btn-lg btn-block" data-action="election-continue">回到主席办公室 · 开启' + esc(r.termLabel || '新任期') + ' ' + icon('arrowRight', 16) + '</button></div>';
    } else {
      html += '<div class="modal-actions split"><span class="foot-note">你仍可留在' + esc(deptName) + '等待下一个换届周期，或把改革交给接班人。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="stay-department">留任' + esc(deptName) + ' · 等待下个周期</button><button type="button" class="btn btn-outline" data-action="open-successor">培养接班人 · 交棒</button><button type="button" class="btn btn-outline" data-action="exit-frontline" data-reason="竞选失利后，你选择退出足球一线，把未竟的改革留给后来者。">退出第一线</button></div></div>';
    }
    return modalShell('electionResult', html, { cls: 'modal-wide' });
  }

  function renderSaveTransferModal() {
    const mode = (ui.modal && ui.modal.mode) || 'export';
    if (mode === 'export') {
      if (!state) return modalShell('saveTransfer', '<div class="modal-body"><p>当前没有可导出的存档。</p><div class="modal-actions"><button class="btn btn-outline" data-action="close-modal">关闭</button></div></div>', { closable: true, cls: 'modal-wide' });
      const raw = JSON.stringify(state);
      const p = E.periodInfo(state.turn);
      return modalShell('saveTransfer', '<div class="eval-head"><div class="eyebrow">SAVE TRANSFER · 导出存档</div><h2 class="modal-title">把进度带到别的设备</h2><p class="modal-sub">推荐下载存档文件，发送到手机／另一台电脑后，在那边打开“导入存档”选择该文件；也可以复制下方存档码，通过聊天工具粘贴到另一台设备。</p></div><div class="save-transfer-box"><label>存档文件建议名：中国足球改革模拟器-存档-' + p.year + (p.half === 0 ? '上' : '下') + '.json</label><textarea id="save-export-text" class="save-code" readonly spellcheck="false">' + esc(raw) + '</textarea></div><div class="modal-actions split"><span class="foot-note">存档码包含当前全部进度与设置，请勿发送给陌生人。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">关闭</button><button type="button" class="btn btn-outline" data-action="copy-save-code">' + icon('link', 14) + ' 复制存档码</button><button type="button" class="btn btn-primary btn-lg" data-action="download-save">' + icon('save', 15) + ' 下载存档文件</button></div></div>', { closable: true, cls: 'modal-wide' });
    }
    return modalShell('saveTransfer', '<div class="eval-head"><div class="eyebrow">SAVE TRANSFER · 导入存档</div><h2 class="modal-title">从其他设备接续进度</h2><p class="modal-sub">选择从原设备导出并发送过来的 .json 存档文件，或把存档码粘贴到下方，然后点击“确认导入存档”。导入会覆盖当前设备上的自动存档。</p></div><div class="save-transfer-box"><label>方式一：选择存档文件（.json）</label><input type="file" id="save-import-file" accept=".json,application/json"><label style="margin-top:10px">方式二：粘贴存档码</label><textarea id="save-import-text" class="save-code" spellcheck="false" placeholder="在这里粘贴导出的存档 JSON 文本……"></textarea></div><div class="modal-actions split"><span class="foot-note">导入前请确认文件来自你自己的设备，导入后将立即覆盖当前存档。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">取消</button><button type="button" class="btn btn-primary btn-lg" data-action="confirm-import-save">' + icon('arrowDown', 15) + ' 确认导入存档</button></div></div>', { closable: true, cls: 'modal-wide' });
  }

  function renderConfirmCorruptModal() {
    const m = ui.modal || {};
    const def = E.CORRUPTION_ACTS.filter(function (x) { return x.id === m.kind; })[0];
    if (!def || !state) return '';
    const risk = E.getCorruptionRisk(state);
    const st = E.getCorruptionActState(state, m.kind);
    const riskGain = st.riskGain != null ? st.riskGain : def.risk;
    const evidence = st.evidence || def.evidence;
    const scopeLabel = def.scope === 'enterprise' ? '企业围猎' : def.scope === 'agency' ? '经纪公司寻租' : def.scope === 'vice' ? '娱乐圈 / 网红 / 夜店围猎' : '足协权力寻租';
    const sourceLine = st.source ? '<div class="cc-source">' + icon('user', 14) + ' <span>围猎来源：<b>' + esc(st.source) + '</b></span><em>' + esc(scopeLabel) + '</em></div>' : '';
    return modalShell('confirmCorrupt', '<div class="eval-head"><div class="eyebrow" style="color:#A53425">WARNING · 不可回头的选择</div><h2 class="modal-title">' + esc(def.name) + '</h2><p class="modal-sub">' + esc(def.desc) + '</p></div>' +
      '<div class="corrupt-confirm">' + sourceLine + '<div class="cc-gains"><div><span>隐秘收益</span><strong>+' + def.gain + '<small> 亿</small></strong></div><div><span>本次廉政风险</span><strong>+' + riskGain + '</strong></div><div><span>当前被调查概率</span><strong>' + risk.chancePct + '%<small> /阶段</small></strong></div></div>' +
      '<div class="cc-warn">' + icon('alert', 15) + ' <div><strong>这会留下证据：</strong>' + esc(evidence) + '。一旦被纪检监察机关查实，将触发“贪腐落马”警示结局：开除党籍公职、移送检察机关、追缴违纪所得并处罚金，政治生命与改革成果一起终结。</div></div>' +
      '<p class="cc-real">本作为虚构警示模拟：贪腐、赌球博彩、权钱交易与权色交易属于违法犯罪，没有赢家；本作不提供任何真实博彩或陪侍功能，请勿在现实中模仿。</p></div>' +
      '<div class="modal-actions split"><span class="foot-note">行动点 -1 · 每阶段同一手段只能使用一次；重复伸手会让风险与调查概率加速上升。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">收手，不伸这只手</button><button type="button" class="btn btn-danger btn-lg" data-action="confirm-corrupt" data-kind="' + def.id + '">仍然伸手 · 确认</button></div></div>', { closable: true, cls: 'modal-wide' });
  }

  function renderConfirmEnterpriseDealModal() {
    const m = ui.modal || {};
    const ov = E.getEnterprisesOverview(state);
    const ent = ov.list.filter(function (x) { return x.def.id === m.entId; })[0];
    const st = E.getEnterpriseDealState(state, m.entId, m.kind);
    const dt = E.ENTERPRISE_DEAL_TYPES.filter(function (t) { return t.id === m.kind; })[0];
    if (!ent || !dt || !st.preview) return modalShell('confirmEnterpriseDeal', '<div class="modal-body"><p>企业或合作方案不存在。</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">关闭</button></div></div>', { closable: true });
    const def = ent.def, sd = ent.sectorDef, p = st.preview;
    const immFx = fxFromEffects(Object.assign({ funds: p.signing }, p.immediate));
    const ongFx = fxFromEffects(p.ongoing);
    let html = '<div class="eval-head"><div class="eyebrow" style="color:' + dt.color + '">ENTERPRISE DEAL · 投资合作协议</div><h2 class="modal-title">' + esc(def.name) + ' · ' + esc(dt.name) + '</h2><p class="modal-sub">' + esc(sd.name) + ' · ' + esc(def.scaleLabel) + ' · ' + esc(def.hq) + '。' + esc(dt.desc) + '</p></div>';
    html += '<div class="deal-confirm">';
    html += '<div class="deal-gains"><div><span>合作总额</span><strong>' + num(p.total, 1) + '<small> 亿</small></strong><em>合同期 ' + p.stages + ' 阶段</em></div><div><span>首期到账</span><strong>+' + num(p.signing, 1) + '<small> 亿</small></strong><em>签约立即计入足协账户</em></div><div><span>每阶段收入</span><strong>+' + num(p.perStage, 1) + '<small> 亿</small></strong><em>计入企业投资与产业合作</em></div><div><span>企业投资意愿</span><strong>' + Math.round(ent.item.willing) + '<small> / 100</small></strong><em>门槛 ' + dt.reqWilling + ' · 关系 ' + Math.round(ent.item.relation) + '</em></div></div>';
    html += '<div class="deal-terms"><div><span>企业诉求</span><p>' + esc(def.demand) + '</p></div><div><span>风险提示</span><p>' + esc(def.riskNote) + '</p></div></div>';
    html += '<div class="deal-fx"><div><span>签约即时效果</span>' + immFx + '</div><div><span>每阶段持续效果</span>' + ongFx + '</div></div>';
    html += '<div class="cc-warn">' + icon('alert', 15) + ' <div><strong>签约前请确认：</strong>消耗 1 点行动点；合同期内该企业不能再次签约；若出现联赛低迷、清廉偏低、廉政风险偏高或“以地换建”质疑，企业可能中断注资、暂停履约或撤资。' + (st.ok ? '' : ' <b>当前不可签约：' + esc(st.reason) + '</b>') + '</div></div>';
    html += '</div>';
    html += '<div class="modal-actions split"><span class="foot-note">' + esc(dt.name) + ' · 合作总额 ' + num(p.total, 1) + ' 亿元 · 首期到账 ' + num(p.signing, 1) + ' 亿元</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">再谈谈</button>' + (st.ok ? '<button type="button" class="btn btn-primary btn-lg" data-action="confirm-enterprise-deal" data-ent="' + def.id + '" data-kind="' + dt.id + '">确认签约 ' + icon('arrowRight', 15) + '</button>' : '<button type="button" class="btn btn-lg btn-disabled" disabled>暂不可签约</button>') + '</div></div>';
    return modalShell('confirmEnterpriseDeal', html, { closable: true, cls: 'modal-wide' });
  }

  function renderSuccessorModal() {
    const list = E.getSuccessorCandidates();
    let html = '<div class="eval-head"><div class="eyebrow">SUCCESSION · 培养接班人</div><h2 class="modal-title">把改革火种交给谁？</h2><p class="modal-sub">选择一位接班人。TA将接任足协主席并自动完成一个四年任期，延续你未竟的改革；你会看到TA推动的政策与四年后的指标变化，并以“改革延续”的评价结束本局。</p></div>';
    html += '<div class="successor-grid">' + list.map(function (s) {
      return '<article class="successor-card" style="--sc:' + s.color + '"><div class="successor-top"><span class="successor-glyph">' + esc(s.glyph) + '</span><div><h4>' + esc(s.name) + ' <em>' + s.age + ' 岁</em></h4><span>' + esc(s.title) + '</span></div></div><p>' + esc(s.desc) + '</p><div class="successor-promise">' + icon('quote', 13) + ' ' + esc(s.promise) + '</div><div class="successor-policies"><span>重点推动</span>' + s.policies.slice(0, 4).map(function (id) { return '<em>' + esc(policyNameById(id)) + '</em>'; }).join('') + '</div><button type="button" class="btn btn-primary btn-block" data-action="choose-successor" data-id="' + s.id + '">交棒给 ' + esc(s.name) + ' ' + icon('arrowRight', 15) + '</button></article>';
    }).join('') + '</div>';
    html += '<div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">再想想</button></div>';
    return modalShell('successor', html, { cls: 'modal-wide' });
  }

  function renderFinalModal() {
    const go = state.gameOver; if (!go) return '';
    const ev = go.evaluation;
    const heading = go.corruptionEnding ? '贪腐落马 · 警示结局' : go.exitFrontLine ? '退出第一线' : go.successor ? '接班人时代 · 改革延续' : go.forced ? '提前结束任期' : go.retired ? '功成身退' : '任期圆满结束';
    const wc = Object.keys(state.flags.wcQualified || {}).filter(function (y) { return state.flags.wcQualified[y]; });
    if (state.flags.wc2030 && wc.indexOf('2030') < 0) wc.push('2030');
    if (state.flags.wc2034 && wc.indexOf('2034') < 0) wc.push('2034');
    wc.sort();
    let html = '<div class="eval-head"><div class="eyebrow">FINAL EVALUATION · 历史评价</div><h2 class="modal-title">' + esc(heading) + '</h2><p class="modal-sub">' + esc(go.reason || '') + '</p></div>';
    html += '<div class="final-hero"><div class="grade-badge big ' + U.gradeClass(ev.grade) + '">' + esc(ev.grade) + '</div><div class="final-title"><span class="eyebrow light">历史给你的称号</span><h2>' + esc(ev.legacy.title) + '</h2><p>' + esc(ev.legacy.desc) + '</p></div><div class="final-score"><span>综合评分</span><strong>' + num(ev.total, 1) + '</strong><em>' + (ev.bonus ? '含里程碑 +' + num(ev.bonus, 1) : '六维加权得分') + '</em></div></div>';
    if (go.corruptionEnding) {
      const ce = go.corruptionEnding;
      html += '<div class="corruption-ending"><div class="ce-head">' + icon('alert', 17) + ' <strong>权力寻租的代价</strong><span>违纪违法 · 警示结局</span></div><p class="ce-lead">经查，你任内存在以下违纪违法问题：</p><ul>' + ce.acts.map(function (a) { return '<li><strong>' + esc(a.name) + '</strong>：' + esc(a.evidence) + ' <em>隐秘收益 +' + a.gain + ' 亿</em></li>'; }).join('') + '</ul><div class="ce-foot">违纪所得与罚金共追缴 ' + ce.confiscated + ' 亿元，政治生命终结，你主导的改革成果被蒙上阴影。</div><div class="ce-warn">' + esc(ce.warning) + '</div></div>';
    } else if (state.corruption && state.corruption.acts && state.corruption.acts.length) {
      html += '<div class="corruption-ending soft"><div class="ce-head">' + icon('alert', 15) + ' <strong>未被查实的权力寻租记录</strong><span>' + state.corruption.acts.length + ' 起</span></div><ul>' + state.corruption.acts.map(function (a) { return '<li><strong>' + esc(a.name) + '</strong>：' + esc(a.evidence) + ' <em>隐秘收益 +' + a.gain + ' 亿</em></li>'; }).join('') + '</ul><div class="ce-warn">这些蛛丝马迹仍在档案里，历史评价已经因此蒙上阴影——伸手必被捉，只是时间问题。</div></div>';
    }
    if (go.successorEpilogue) {
      const ep = go.successorEpilogue, sc = ep.successor;
      const uniqPols = []; ep.policiesBought.forEach(function (id) { if (uniqPols.indexOf(id) < 0) uniqPols.push(id); });
      html += '<div class="successor-result" style="--sc:' + sc.color + '"><div class="sr-head"><span class="successor-glyph">' + esc(sc.glyph) + '</span><div><span class="eyebrow">SUCCESSOR · ' + ep.startYear + '—' + ep.endYear + '</span><h3>' + esc(sc.name) + ' <em>' + esc(sc.title) + '</em></h3><p>' + esc(sc.promise) + '</p></div><div class="sr-score"><span>接班人任期评分</span><strong>' + num(ep.evaluation.total, 1) + '</strong><em>' + esc(ep.evaluation.grade) + ' 级 · ' + esc(ep.evaluation.legacy.title) + '</em></div></div><div class="sr-body"><div class="sr-policies"><span>推动政策</span>' + (uniqPols.length ? uniqPols.slice(0, 8).map(function (id) { return '<em>' + esc(policyNameById(id)) + '</em>'; }).join('') : '<em>政策体系已基本成型</em>') + '</div><div class="sr-metrics">' + (ep.metricsDiff.length ? ep.metricsDiff.map(function (d) { return '<span class="fx-chip ' + d.css + '">' + esc(d.label) + ' ' + esc(d.text) + '</span>'; }).join('') : '<span class="fx-chip">指标基本持平</span>') + '</div></div></div>';
    }
    html += '<div class="final-stats"><div><span>男足 FIFA 排名</span><strong>第 ' + E.getFifaRank(state) + ' 位</strong></div><div><span>注册青少年</span><strong>' + num(state.metrics.youthPop, 1) + ' 万</strong></div><div><span>清廉指数 / 风险</span><strong>' + Math.round(state.metrics.integrity) + ' / ' + Math.round(state.risk) + '</strong></div><div><span>足球城</span><strong>' + esc(state.city.cityId ? (U.phaseName(state.city.phase)) : '未立项') + '</strong></div><div><span>世界杯</span><strong>' + (wc.length ? wc.join('、') + ' 出线' : '未出线') + '</strong></div><div><span>海外军团 / 五大联赛</span><strong>' + E.getOverseasSummary(state).count + ' 人 / ' + E.getOverseasSummary(state).fiveCount + ' 人</strong></div></div>';
    html += '<div class="final-grid"><div><h3 class="report-sec-title">' + icon('target', 15) + ' 六维评分</h3>' + dimBars(ev.dims, ev.weights) + '</div><div><h3 class="report-sec-title">' + icon('star', 15) + ' 任期内里程碑（' + state.achievements.length + '）</h3>';
    if (state.achievements.length) html += '<div class="honor-chips">' + state.achievements.map(function (a) { return '<span class="honor-chip" title="' + esc(a.desc) + '">' + icon('star', 12) + esc(a.name) + '</span>'; }).join('') + '</div>';
    else html += '<p class="faint">没有解锁里程碑。历史会记住这段任期，但不会记住太多细节。</p>';
    html += '<div class="final-results">';
    const major = (state.national.results || []).filter(function (r) { return r.tier >= 4 || ['wcq_r18', 'wcq_r4', 'wcq_playoff', 'wc_finals', 'asian_cup'].indexOf(r.code) >= 0; }).slice(0, 8);
    if (major.length) html += major.map(function (r) { return '<div class="final-result-row"><span>' + esc(r.name) + '</span><strong class="' + U.resultTone(r.tier) + '">' + esc(r.label) + '</strong></div>'; }).join('');
    html += '</div></div></div>';
    const tl = (state.career && state.career.termsLog) || [];
    if (tl.length) html += '<div class="career-timeline"><h3 class="report-sec-title">' + icon('clock', 15) + ' 任期履历</h3><div class="career-log">' + tl.map(function (e) {
      return '<div class="career-log-row"><span>' + e.startYear + '—' + e.endYear + '</span><div><strong>' + esc(e.role) + '</strong><em>' + esc(e.outcome || '') + (e.score ? ' · 评分 ' + num(e.score, 1) : '') + (e.grade ? ' · ' + esc(e.grade) + ' 级' : '') + '</em></div></div>';
    }).join('') + '</div></div>';
    html += '<div class="modal-actions split"><span class="foot-note">' + esc(ev.legacy.desc) + '</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">继续浏览</button><button type="button" class="btn btn-primary btn-lg" data-action="back-to-landing">开启新任期 ' + icon('refresh', 15) + '</button></div></div>';
    return modalShell('final', html, { cls: 'modal-wide' });
  }

  function renderConfirmEnd() {
    const net = E.getNet(state), next = state.turn + 1;
    const ti = E.getTermInfo(state);
    const isBoundary = next >= ti.endTurn;
    const nextLabel = isBoundary ? (ti.inDept ? '对手任期结束 · 足协换届' : '任期考核') : E.periodInfo(next).label;
    const roleLabel = ti.inDept ? ('蛰伏期 · ' + (ti.department ? ti.department.name : '')) : E.termNumberLabel(ti.termNumber);
    const c = state.city;
    const due = (c.phase === 2 && c.turnsInPhase === 1) ? c.finishCost : 0;
    const projected = Math.round((state.funds + net - due) * 10) / 10;
    const notes = [];
    if (state.ap > 0) notes.push({ tone: 'info', text: '你还有 ' + state.ap + ' 点行动点未使用。推进后本阶段将结束，未用行动点不会保留。' });
    if (isBoundary) notes.push({ tone: 'warn', text: ti.inDept ? '本阶段结束后对手任期届满，将进入足协换届选举：选择竞选承诺或交棒接班人。' : '本阶段结束后将进行任期考核：成绩达标可继续担任主席，未达标则需选择相关部门蛰伏或退出第一线。' });
    if (due > 0) notes.push({ tone: projected < 0 ? 'danger' : 'warn', text: '足球城建设将在本阶段结束时完工，需支付尾款 ' + due + ' 亿元。' });
    if (projected < 0) notes.push({ tone: 'danger', text: '预计期末资金为 ' + projected + ' 亿元，将触发赤字惩罚：政治资本 -2、资本 -2、廉政风险 +2，并登上负面头条。' });
    if (state.risk >= 65) notes.push({ tone: state.risk >= 75 ? 'danger' : 'warn', text: '当前廉政风险 ' + Math.round(state.risk) + '，阶段结束时存在被纪检调查的概率（约 ' + Math.max(0, Math.round(state.risk - 65)) + '%）。' });
    D.FACTION_IDS.forEach(function (f) { if (state.factions[f] <= 28) notes.push({ tone: 'warn', text: '「' + D.FACTIONS[f].name + '」关系仅 ' + Math.round(state.factions[f]) + '，下一阶段可能触发危机事件。' }); });
    let html = '<div class="modal-topline"><span class="src-tag">推进确认</span><span class="ev-count">' + esc(roleLabel) + '</span></div><h2 class="modal-title">推进至 ' + esc(nextLabel) + '？</h2>';
    html += '<div class="fin-table"><div><span>当前资金</span><strong>' + num(state.funds, 1) + ' 亿</strong></div><div><span>预计收入</span><strong class="pos">+' + num(E.getIncome(state), 1) + ' 亿</strong></div><div><span>刚性支出</span><strong class="neg">-' + num(E.getUpkeep(state), 1) + ' 亿</strong></div>' + (due > 0 ? '<div><span>城市完工尾款</span><strong class="neg">-' + num(due, 1) + ' 亿</strong></div>' : '') + '<div class="total"><span>预计期末资金</span><strong class="' + (projected < 0 ? 'neg' : '') + '">' + num(projected, 1) + ' 亿</strong></div></div>';
    if (notes.length) html += '<div class="confirm-notes">' + notes.map(function (n) { return '<div class="alert-line ' + n.tone + '">' + icon(n.tone === 'info' ? 'info' : 'alert', 15) + ' <span>' + esc(n.text) + '</span></div>'; }).join('') + '</div>';
    html += '<div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">再想想</button><button type="button" class="btn btn-primary btn-lg" data-action="end-turn">确认推进 ' + icon('arrowRight', 16) + '</button></div>';
    return modalShell('confirm', html, { closable: true });
  }

  function renderConfirmCity() {
    const d = ui.cityDraft || {};
    const pv = d.cityId && d.modelId ? E.previewCity(state, d.cityId, d.modelId) : null;
    if (!pv) return modalShell('confirm', '<div class="modal-body"><p>请先选择城市与项目定位。</p><div class="modal-actions"><button class="btn btn-outline" data-action="close-modal">返回</button></div></div>', { closable: true });
    const after = Math.round((state.funds - pv.costs.plan) * 10) / 10;
    const obligations = Math.round((pv.costs.start + pv.costs.finish) * 10) / 10;
    let html = '<div class="modal-topline"><span class="src-tag">立项确认</span><span class="ev-count">不可更改城市与定位</span></div><h2 class="modal-title">启动 ' + esc(pv.def.name) + ' · ' + esc(pv.model.name) + '</h2>';
    html += '<p class="modal-sub">规划费 <b>' + pv.costs.plan + ' 亿元</b>将从资金中扣除，消耗 1 点行动点。规划期 1 个阶段后方可开工建设。</p>';
    html += '<div class="fin-table"><div><span>总投资</span><strong>' + pv.costs.total + ' 亿</strong></div><div><span>现在支付 · 规划费</span><strong class="neg">-' + pv.costs.plan + ' 亿</strong></div><div><span>开工时支付</span><strong>' + pv.costs.start + ' 亿</strong></div><div><span>完工前支付尾款</span><strong>' + pv.costs.finish + ' 亿</strong></div><div class="total"><span>支付后资金余额</span><strong class="' + (after < 0 ? 'neg' : '') + '">' + num(after, 1) + ' 亿</strong></div></div>';
    if (after < obligations) html += '<div class="alert-line warn">' + icon('alert', 15) + ' <span>支付后余额低于后续工程款（开工款 + 尾款共 ' + obligations + ' 亿元）。请确保在建设期结束前留足资金，否则将被迫举债并影响项目品质。</span></div>';
    html += '<div class="alert-line info">' + icon('info', 15) + ' <span>开园首年预估：游客约 ' + Math.round(pv.forecast.tourism) + ' 万人次、就业约 ' + num(pv.forecast.jobs, 1) + ' 万人、税收约 ' + num(pv.forecast.tax, 1) + ' 亿元。运营品质、品牌与城市真实性决定最终能兑现多少。</span></div>';
    html += '<div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">再想想</button><button type="button" class="btn btn-primary btn-lg" data-action="city-start-go">确认启动规划 ' + icon('arrowRight', 16) + '</button></div>';
    return modalShell('confirm', html, { closable: true });
  }

  function renderProcessing() {
    return '<div class="processing"><div class="spinner"></div><h3>正在结算本阶段…</h3><p>财政收入、政策效果、职业联赛、国字号赛事与媒体舆情正在汇总。</p><div class="proc-steps"><span>财政与政策</span><span>职业联赛</span><span>国字号赛事</span><span>媒体与舆情</span></div></div>';
  }

  function renderModal() {
    const root = $('modal-root'); if (!root) return;
    const m = ui.modal;
    if (!m) { root.innerHTML = ''; root.classList.remove('open'); document.body.classList.remove('modal-open'); return; }
    let content = '';
    if (m.type === 'event') content = renderEventModal();
    else if (m.type === 'turnReport') content = renderReportModal(m.report);
    else if (m.type === 'tenure') content = renderTenureModal();
    else if (m.type === 'departmentEnd') content = renderDepartmentEndModal();
    else if (m.type === 'electionResult') content = renderElectionResultModal();
    else if (m.type === 'successor') content = renderSuccessorModal();
    else if (m.type === 'saveTransfer') content = renderSaveTransferModal();
    else if (m.type === 'confirmCorrupt') content = renderConfirmCorruptModal();
    else if (m.type === 'confirmEnterpriseDeal') content = renderConfirmEnterpriseDealModal();
    else if (m.type === 'final') content = renderFinalModal();
    else if (m.type === 'confirmEnd') content = renderConfirmEnd();
    else if (m.type === 'confirmCity') content = renderConfirmCity();
    else if (m.type === 'confirmNew') content = modalShell('confirm', '<div class="modal-topline"><span class="src-tag">重新开始</span></div><h2 class="modal-title">放弃当前任期？</h2><p class="modal-sub">当前自动存档与全部任期进度将被清除，此操作无法撤销。</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">保留进度</button><button type="button" class="btn btn-danger btn-lg" data-action="confirm-new-game">确认重新开始</button></div>', { closable: true });
    else if (m.type === 'processing') content = renderProcessing();
    root.innerHTML = content;
    root.classList.add('open');
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    ui.modal = null; renderModal();
  }

  /* ============================================================
   * 流程
   * ============================================================ */
  function openEventModal() {
    if (!state.events.pending.length) { showToast('当前没有待办事件', 'info'); return; }
    ui.modal = { type: 'event', eventId: state.events.pending[0], result: null };
    renderModal();
  }
  function continueEventFlow() {
    ui.modal = null; renderModal();
    const pending = state.events.pending;
    const fo = E.shouldForceOut(state);
    if (fo) {
      E.forceGameOver(state, fo); saveGame(); renderApp({ keepScroll: true });
      ui.modal = { type: 'final' }; renderModal(); return;
    }
    if (pending.length) {
      renderApp({ keepScroll: true });
      ui.modal = { type: 'event', eventId: pending[0], result: null }; renderModal(); return;
    }
    renderApp({ keepScroll: true });
  }
  function runEndTurn() {
    if (state.events.pending.length) { openEventModal(); return; }
    ui.modal = { type: 'processing' }; renderModal();
    window.setTimeout(function () {
      const rep = E.advanceTurn(state);
      if (!rep) { ui.modal = null; renderModal(); renderApp({ keepScroll: true }); showToast('仍有待办事件未处理，无法推进', 'error'); return; }
      saveGame(); toastAchievements(rep.newAchievements || []);
      renderApp({ keepScroll: true });
      ui.modal = { type: 'turnReport', report: rep }; renderModal();
    }, 680);
  }
  function afterStateChange(opts) {
    opts = opts || {};
    saveGame();
    renderApp({ keepScroll: opts.keepScroll !== false });
  }
  function startNewGame(difficulty) {
    state = E.createInitialState(difficulty || 'standard');
    ui.tab = 'overview'; ui.policyDomain = 'all'; ui.mediaFilter = 'all'; ui.overseasRegion = 'all'; ui.overseasTier = 'all';
    ui.leagueTier = 'csl'; ui.amateurRegion = 'north'; ui.enterpriseSector = 'all';
    ui.cityDraft = { cityId: null, modelId: null }; ui.modal = null;
    saveGame(); renderAll(); openEventModal();
  }
  function resetToLanding() {
    state = null; ui.modal = null; ui.tab = 'overview'; ui.cityDraft = { cityId: null, modelId: null }; ui.overseasRegion = 'all'; ui.overseasTier = 'all'; ui.leagueTier = 'csl'; ui.amateurRegion = 'north'; ui.enterpriseSector = 'all';
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    renderModal(); renderAll(); window.scrollTo(0, 0);
  }

  /* ============================================================
   * 交互分发
   * ============================================================ */
  function handleAction(action, el, ev) {
    if (!action) return;
    if (action === 'modal-backdrop') {
      if (ev && ev.target === ev.currentTarget && ui.modal && ['confirmEnd', 'confirmCity', 'confirmNew', 'final'].indexOf(ui.modal.type) >= 0) closeModal();
      return;
    }
    if (action === 'landing-difficulty') { ui.landingDifficulty = el.dataset.id; renderLanding(); return; }
    if (action === 'landing-start') { startNewGame(ui.landingDifficulty); return; }
    if (!state && action !== 'landing-difficulty' && action !== 'landing-start') return;

    switch (action) {
      case 'switch-tab': {
        const tab = el.dataset.tab;
        if (tab && V[tab]) { ui.tab = tab; ui.modal = null; renderModal(); renderApp({}); }
        break;
      }
      case 'goto-domain': {
        ui.policyDomain = el.dataset.domain || 'all'; ui.tab = 'policies'; renderApp({}); break;
      }
      case 'policy-filter': { ui.policyDomain = el.dataset.filter || 'all'; renderApp({ keepScroll: true }); break; }
      case 'media-filter': { ui.mediaFilter = el.dataset.filter || 'all'; renderApp({ keepScroll: true }); break; }
      case 'overseas-filter': { ui.overseasRegion = el.dataset.filter || 'all'; renderApp({ keepScroll: true }); break; }
      case 'overseas-tier-filter': { ui.overseasTier = el.dataset.filter || 'all'; renderApp({ keepScroll: true }); break; }
      case 'enterprise-filter': { ui.enterpriseSector = el.dataset.sector || 'all'; renderApp({ keepScroll: true }); break; }
      case 'league-tier': { ui.leagueTier = el.dataset.tier || 'csl'; renderApp({ keepScroll: true }); break; }
      case 'amateur-region': { ui.amateurRegion = el.dataset.region || 'north'; renderApp({ keepScroll: true }); break; }
      case 'resolve-incident': {
        const res = E.resolveFanIncident(state, el.dataset.id, parseInt(el.dataset.choice, 10) || 0);
        if (!res.ok) { showToast(res.reason || '无法处理该风波', 'error'); afterStateChange({ keepScroll: true }); break; }
        const tone = res.result && res.result.tone;
        showToast(res.message, tone === 'neg' ? 'error' : tone === 'pos' ? 'success' : 'info', 5200);
        toastAchievements(res.newAchievements);
        afterStateChange({ keepScroll: true }); break;
      }
      case 'set-age-style': {
        const res = E.setAgeStyle(state, el.dataset.group, el.dataset.style);
        if (!res.ok) { showToast(res.reason || '无法调整战术风格', 'error'); return; }
        if (res.changed) showToast(res.message + ' · 战术适配已重新计算', 'success'); afterStateChange({ keepScroll: true }); break;
      }
      case 'set-senior-style': {
        const res = E.setSeniorStyle(state, el.dataset.style);
        if (!res.ok) { showToast(res.reason || '无法调整战术风格', 'error'); return; }
        if (res.changed) { const ti = E.getTacticInfo(state, 'senior'); showToast(res.message + ' · 当前适配 ' + ti.fit + '%（战力 ' + (ti.bonus >= 0 ? '+' : '') + ti.bonus.toFixed(1) + '）', 'success'); }
        afterStateChange({ keepScroll: true }); break;
      }
      case 'overseas-act': {
        const res = E.performOverseasAction(state, el.dataset.league, el.dataset.kind);
        if (!res.ok) { showToast(res.reason || '无法执行海外互动', 'error'); return; }
        showToast(res.message, 'success'); toastAchievements(res.newAchievements); afterStateChange({ keepScroll: true }); break;
      }
      case 'handle-events': { openEventModal(); break; }
      case 'request-end-turn': {
        if (state.gameOver) { ui.modal = { type: 'final' }; renderModal(); return; }
        if (state.events.pending.length) { openEventModal(); return; }
        ui.modal = { type: 'confirmEnd' }; renderModal(); break;
      }
      case 'end-turn': { closeModal(); runEndTurn(); break; }
      case 'buy-policy': {
        const res = E.buyPolicy(state, el.dataset.id);
        if (!res.ok) { showToast(res.reason || '无法实施该政策', 'error'); return; }
        showToast(res.message + ' · 资金 -' + res.cost + ' 亿 · 行动点 -' + res.levelData.ap, 'success');
        toastAchievements(res.newAchievements); afterStateChange({ keepScroll: true }); break;
      }
      case 'do-action': {
        const res = E.performAction(state, el.dataset.id);
        if (!res.ok) { showToast(res.reason || '无法执行该行动', 'error'); return; }
        showToast(res.message, 'success'); toastAchievements(res.newAchievements); afterStateChange({ keepScroll: true }); break;
      }
      case 'enterprise-deal': {
        const st = E.getEnterpriseDealState(state, el.dataset.ent, el.dataset.kind);
        if (!st.ok) { showToast(st.reason || '当前无法签约', 'error'); return; }
        ui.modal = { type: 'confirmEnterpriseDeal', entId: el.dataset.ent, kind: el.dataset.kind }; renderModal(); break;
      }
      case 'confirm-enterprise-deal': {
        const entId = el.dataset.ent || (ui.modal && ui.modal.entId);
        const kind = el.dataset.kind || (ui.modal && ui.modal.kind);
        const res = E.signEnterpriseDeal(state, entId, kind);
        if (!res.ok) { showToast(res.reason || '无法签约', 'error'); return; }
        ui.modal = null; renderModal();
        afterStateChange({ keepScroll: true });
        showToast(res.message, 'success', 6200);
        toastAchievements(res.newAchievements);
        break;
      }
      case 'corrupt': {
        const kind = el.dataset.kind;
        const st = E.getCorruptionActState(state, kind);
        if (!st.ok) { showToast(st.reason || '当前无法这样做', 'error'); return; }
        ui.modal = { type: 'confirmCorrupt', kind: kind }; renderModal(); break;
      }
      case 'confirm-corrupt': {
        const kind = el.dataset.kind || (ui.modal && ui.modal.kind);
        const res = E.commitCorruption(state, kind);
        if (!res.ok) { showToast(res.reason || '无法执行该操作', 'error'); return; }
        ui.modal = null; renderModal();
        afterStateChange({ keepScroll: true });
        showToast(res.message, 'error', 6000);
        break;
      }
      case 'event-choice': {
        const idx = parseInt(el.dataset.index, 10);
        const res = E.resolveEventChoice(state, idx);
        if (!res.ok) { showToast(res.reason || '无效选择', 'error'); return; }
        saveGame(); ui.modal.result = res; toastAchievements(res.newAchievements);
        renderModal(); renderApp({ keepScroll: true }); break;
      }
      case 'event-continue': { continueEventFlow(); break; }
      case 'report-continue': {
        const rep = ui.modal && ui.modal.report; ui.modal = null; renderModal();
        if (state.gameOver) {
          ui.modal = { type: 'final' }; renderApp({ keepScroll: true }); renderModal();
        } else if (rep && rep.termEnd) {
          const c = state.career || {};
          if (c.status === 'department') ui.modal = { type: 'departmentEnd', promises: [] };
          else ui.modal = { type: 'tenure' };
          renderApp({ keepScroll: true }); renderModal();
        } else { renderApp({ keepScroll: true }); }
        break;
      }
      case 'open-tenure': { ui.modal = { type: 'tenure' }; renderModal(); break; }
      case 'open-department-end': { ui.modal = { type: 'departmentEnd', promises: [] }; renderModal(); break; }
      case 'open-election-result': { ui.modal = { type: 'electionResult', result: state.career && state.career.lastElection }; renderModal(); break; }
      case 'continue-president':
      case 'reelect': {
        const res = E.continuePresident(state);
        if (!res.ok) { showToast(res.reason || '无法继续担任主席', 'error'); return; }
        ui.modal = null; saveGame(); renderModal(); renderApp({}); showToast(res.message || '考核通过，继续连任', 'gold', 4200);
        openEventModal(); break;
      }
      case 'open-successor': { ui.modal = { type: 'successor' }; renderModal(); break; }
      case 'choose-successor': {
        const res = E.startSuccessorEpilogue(state, el.dataset.id);
        if (!res.ok) { showToast(res.reason || '无法交棒', 'error'); return; }
        saveGame(); renderApp({}); ui.modal = { type: 'final' }; renderModal(); break;
      }
      case 'retire': {
        const ev = (state.career && state.career.lastTermResult) || E.evaluateTenure(state);
        E.setGameOver(state, ev, { reason: '任期结束后，你选择功成身退，把未竟的事业留给后来者。', retired: true });
        saveGame(); ui.modal = { type: 'final' }; renderApp({ keepScroll: true }); renderModal(); break;
      }
      case 'enter-department': {
        const res = E.enterDepartment(state, el.dataset.id);
        if (!res.ok) { showToast(res.reason || '无法转任该部门', 'error'); return; }
        ui.modal = null; saveGame(); renderModal(); renderApp({}); showToast(res.message, 'success', 4600);
        if (state.events.pending.length) openEventModal(); break;
      }
      case 'toggle-promise': {
        const id = el.dataset.id;
        if (!ui.modal || ui.modal.type !== 'departmentEnd') return;
        let ps = (ui.modal.promises || []).slice();
        if (ps.indexOf(id) >= 0) ps = ps.filter(function (x) { return x !== id; });
        else if (ps.length >= 2) { showToast('最多选择 2 项竞选承诺，请先取消一项', 'info'); return; }
        else ps.push(id);
        ui.modal.promises = ps; renderModal(); break;
      }
      case 'run-election': {
        const ps = (ui.modal && ui.modal.promises) || [];
        const res = E.runElection(state, ps);
        if (!res.ok) { showToast(res.reason || '无法提交竞选', 'error'); return; }
        saveGame(); renderApp({ keepScroll: true }); ui.modal = { type: 'electionResult', result: res }; renderModal();
        showToast(res.message, res.win ? 'gold' : 'info', 4600); break;
      }
      case 'election-continue': {
        ui.modal = null; saveGame(); renderModal(); renderApp({});
        if (state.events.pending.length) openEventModal(); break;
      }
      case 'stay-department': {
        const res = E.stayInDepartment(state);
        if (!res.ok) { showToast(res.reason || '无法留任部门', 'error'); return; }
        ui.modal = null; saveGame(); renderModal(); renderApp({}); showToast(res.message, 'success', 4200);
        if (state.events.pending.length) openEventModal(); break;
      }
      case 'exit-frontline': {
        E.exitFrontLine(state, el.dataset.reason || '');
        saveGame(); ui.modal = { type: 'final' }; renderApp({ keepScroll: true }); renderModal(); break;
      }
      case 'accept-final': {
        E.exitFrontLine(state, state.term === 2 ? '两届任期届满，历史评价已经写就。' : '任期考核未达标，你退出足球一线。');
        saveGame(); ui.modal = { type: 'final' }; renderApp({ keepScroll: true }); renderModal(); break;
      }
      case 'open-final': { ui.modal = { type: 'final' }; renderModal(); break; }
      case 'close-modal': { closeModal(); break; }
      case 'city-pick': { ui.cityDraft.cityId = el.dataset.id; renderApp({ keepScroll: true }); break; }
      case 'model-pick': { ui.cityDraft.modelId = el.dataset.id; renderApp({ keepScroll: true }); break; }
      case 'request-city-start': {
        if (!ui.cityDraft.cityId || !ui.cityDraft.modelId) { showToast('请先选择城市与项目定位', 'error'); return; }
        ui.modal = { type: 'confirmCity' }; renderModal(); break;
      }
      case 'city-start-go': {
        const res = E.startCityPlanning(state, ui.cityDraft.cityId, ui.cityDraft.modelId);
        if (!res.ok) { showToast(res.reason || '无法启动项目', 'error'); return; }
        ui.modal = null; showToast(res.message, 'success'); toastAchievements(res.newAchievements);
        afterStateChange({ keepScroll: true }); renderModal(); break;
      }
      case 'city-break-ground': {
        const res = E.breakGroundCity(state);
        if (!res.ok) { showToast(res.reason || '无法开工', 'error'); return; }
        showToast(res.message, 'success'); toastAchievements(res.newAchievements); afterStateChange({ keepScroll: true }); break;
      }
      case 'save-game': { saveGame(); showToast('进度已保存到本地浏览器', 'success'); break; }
      case 'open-save-transfer': { ui.modal = { type: 'saveTransfer', mode: el.dataset.mode || 'export' }; renderModal(); break; }
      case 'copy-save-code': {
        const ta = document.getElementById('save-export-text');
        if (!ta) return;
        ta.focus(); ta.select();
        let copied = false;
        try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(ta.value).then(function () { showToast('存档码已复制到剪贴板', 'success'); }).catch(function () {
            showToast(copied ? '存档码已复制到剪贴板' : '复制失败，请手动全选复制', copied ? 'success' : 'error');
          });
        } else {
          showToast(copied ? '存档码已复制到剪贴板' : '复制失败，请手动全选复制', copied ? 'success' : 'error');
        }
        break;
      }
      case 'download-save': {
        if (!state) return;
        try {
          const p = E.periodInfo(state.turn);
          const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = '中国足球改革模拟器-存档-' + p.year + (p.half === 0 ? '上' : '下') + '.json';
          document.body.appendChild(a); a.click();
          window.setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 800);
          showToast('存档文件已开始下载', 'success');
        } catch (e) { showToast('下载失败：' + e.message, 'error'); }
        break;
      }
      case 'confirm-import-save': {
        const ta = document.getElementById('save-import-text');
        const raw = ta ? ta.value.trim() : '';
        if (!raw) { showToast('请先选择存档文件或粘贴存档码', 'error'); return; }
        let parsed;
        try { parsed = JSON.parse(raw); } catch (e) { showToast('存档格式无效：不是有效的 JSON', 'error'); return; }
        if (!parsed || parsed.version !== 1 || !parsed.metrics || !parsed.events || !parsed.history || !parsed.national) { showToast('存档格式不匹配或已损坏', 'error'); return; }
        try {
          state = E.migrateState(parsed);
          ui.modal = null; saveGame(); renderModal(); renderAll(); window.scrollTo(0, 0);
          showToast('存档已导入，可继续游玩', 'success', 4200);
        } catch (e) { showToast('导入失败：' + e.message, 'error'); }
        break;
      }
      case 'request-new-game': { ui.modal = { type: 'confirmNew' }; renderModal(); break; }
      case 'confirm-new-game': { resetToLanding(); break; }
      case 'back-to-landing': { resetToLanding(); break; }
      default: break;
    }
  }

  function init() {
    state = loadSave();
    if (state) saveGame();
    document.addEventListener('click', function (ev) {
      const el = ev.target.closest('[data-action]');
      if (!el) return;
      if (el.disabled) return;
      handleAction(el.dataset.action, el, ev);
    });
    document.addEventListener('change', function (ev) {
      const inp = ev.target;
      if (inp && inp.id === 'save-import-file' && inp.files && inp.files[0]) {
        const f = inp.files[0];
        const reader = new FileReader();
        reader.onload = function () {
          const ta = document.getElementById('save-import-text');
          if (ta) ta.value = String(reader.result || '');
          showToast('已读取存档文件，请点击“确认导入存档”', 'info', 3200);
        };
        reader.onerror = function () { showToast('读取文件失败，请重试或改用粘贴存档码', 'error'); };
        reader.readAsText(f);
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && ui.modal && ['confirmEnd', 'confirmCity', 'confirmNew', 'confirmCorrupt', 'confirmEnterpriseDeal', 'final', 'saveTransfer'].indexOf(ui.modal.type) >= 0) closeModal();
    });
    renderAll();
    if (state && state.gameOver) { /* 保留结束状态，由玩家点击“查看任期评价” */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
