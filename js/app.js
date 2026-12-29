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
    landingPlayerName: '陈远', landingPrimary: 'grassroots', landingSecondary: 'media',
    cityDraft: { cityId: null, modelId: null }, citySelected: null, cityPlanning: false,
    coachGroup: null, coachFilter: 'all', modal: null
  };

  const NAV = [
    { group: '施政', items: [['overview', '总览', 'dashboard'], ['finance', '财务与预算', 'coin'], ['enterprises', '企业与投资', 'building'], ['policies', '政策改革', 'policy'], ['youth', '青训与体教', 'youth'], ['league', '职业联赛', 'league'], ['clubs', '俱乐部与转会', 'briefcase'], ['agents', '经纪与市场', 'users'], ['national', '国家队', 'national'], ['women', '女足发展', 'star'], ['overseas', '留洋与海外', 'plane']] },
    { group: '社会与监督', items: [['city', '足球城', 'city'], ['media', '舆情监督', 'media'], ['fans', '球迷与场外', 'heart'], ['society', '社会与区域', 'globe'], ['localfa', '地方足协', 'users'], ['governance', '治理与派系', 'shield'], ['law', '法治与监督', 'scale']] },
    { group: '系统与参考', items: [['saves', '存档管理', 'save'], ['rulebook', '规则手册', 'book']] }
  ];
  const TOTAL_POLICY_LEVELS = D.POLICIES.reduce(function (a, p) { return a + p.levels.length; }, 0);
  const TAB_META = {
    overview: { title: '总览', sub: '主席办公室 · 全局态势' }, finance: { title: '财务与预算', sub: '转播 · 赞助 · 企业投资 · 财政拨款 · 专款预算 · 社会合作资源' },
    enterprises: { title: '企业与投资', sub: '房地产 · 电商 · 科技 · 能源 · 国企 · 外资 · 民营私企 · 产业招商' },
    policies: { title: '政策改革', sub: D.POLICIES.length + ' 项改革 · ' + TOTAL_POLICY_LEVELS + ' 个台阶' },
    youth: { title: '青训与体教', sub: '梯队主帅任免 · 主教练主导战术 · 青训理念 · 教练培养' }, league: { title: '职业联赛', sub: '中超 · 中甲 · 中乙 · 中冠 · 业余金字塔' },
    clubs: { title: '俱乐部与转会', sub: '俱乐部经营 · 营收/工资/债务 · 工资帽/奢侈税 · 准入清欠 · 转会与合同' },
    agents: { title: '经纪与市场', sub: '经纪人公司 · 球员代理 · 行业监管与商业边界' },
    national: { title: '国家队与国字号', sub: '国字号 · 世预赛 · 战术与人才池 · 退役第二职业' }, women: { title: '女足发展', sub: '女超联赛 · 女足球员池 · 女足青训 · 留洋计划' },
    overseas: { title: '留洋与海外', sub: '28 个海外联赛（顶级 + 二级） · 留洋军团' }, city: { title: '足球城', sub: '多座足球城项目 · 6 种定位 · 长期运营' },
    media: { title: '舆情监督', sub: '官方媒体 · 专业媒体 · 自媒体 · 派系施压 · 足球网红' }, fans: { title: '球迷与场外', sub: '粉丝效应 · 娱乐绯闻 · 夜店酒吧与球员自律' }, governance: { title: '治理与派系', sub: '派系温度 · 治理沟通 · 事件档案' },
    localfa: { title: '地方足协', sub: '12 家重点会员协会 · 球风派系 · 关系与全运会大考 · 共建试点' },
    law: { title: '法治与监督', sub: '会员大会/执委会/职业联盟/球员工会 · 纪律仲裁 · 裁判与 VAR · 预防型合规 · 处罚工具箱' },
    society: { title: '社会与区域', sub: '社会足球 · 球迷文化/会员制/球场 · 反兴奋剂与球员保障 · 区域差距与地方财政' },
    rulebook: { title: '规则手册', sub: '现实制度参考与模型边界' },
    saves: { title: '存档管理', sub: '最多 3 个手动存档位 · 自动存档 · 导出 / 导入存档' }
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
  /* ---------- 3 个手动存档位 ---------- */
  const SLOT_PREFIX = 'cfr_manual_slot_';
  const SLOT_COUNT = 3;
  function slotKey(slot) { return SLOT_PREFIX + (parseInt(slot, 10) || 1); }
  function readManualSlot(slot) {
    try {
      const raw = localStorage.getItem(slotKey(slot));
      if (!raw) return null;
      const entry = JSON.parse(raw);
      if (!entry || !entry.state || entry.state.version !== 1 || !entry.state.metrics || !entry.state.events) return null;
      return entry;
    } catch (e) { return null; }
  }
  function saveManualSlot(slot) {
    if (!state) return { ok: false, reason: '当前没有进行中的游戏' };
    try {
      localStorage.setItem(slotKey(slot), JSON.stringify({ savedAt: Date.now(), state: state }));
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: '保存失败（浏览器存储空间不足或被禁用）：' + (e && e.message ? e.message : '未知错误') };
    }
  }
  function removeManualSlot(slot) {
    try { localStorage.removeItem(slotKey(slot)); return true; } catch (e) { return false; }
  }
  function restoreManualSlot(slot) {
    const entry = readManualSlot(slot);
    if (!entry) return { ok: false, reason: '存档位 ' + slot + ' 为空或存档已损坏' };
    try {
      const migrated = E.migrateState ? E.migrateState(entry.state) : entry.state;
      return { ok: true, state: migrated };
    } catch (e) {
      return { ok: false, reason: '读取存档失败：' + (e && e.message ? e.message : '格式不兼容') };
    }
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
      '<div class="landing-kicker">2026 起 · 每届四年（16 个季度）· 成绩续任 / 下课交棒或蛰伏 / 竞选回归 / 接班人</div>' +
      '<h1 class="landing-title">中国足球<br><em>改革模拟器</em></h1>' +
      '<p class="landing-lead">你被任命为中国足协主席。桌上摆着下滑的青训人口、欠薪的俱乐部、愤怒的球迷、虎视眈眈的资本与一份纪检信访线索。青训与体教、职业联赛、反腐治理、足球城、媒体监督、国家队——每一个决定，都会被这套系统记住。</p>' +
      '<div class="landing-chips"><span>财务公平假账案（曼城式）</span><span>电话门操控比赛（尤文式）</span><span>球员涉赌链条 · 行业资本牵线</span><span>季度行动点 · 板块连动（细类行动 3—5 次）</span><span>成绩达标可连续执政 · 就任与参选必选成绩承诺</span><span>地方足协按球风分化（传控/身体/高位压迫）· 关系影响政策落地</span><span>U15—U23 各年龄段国字号与中青赛 · 潍坊杯 · 熊猫杯 · U17/U20 世界杯影响连任</span><span>未达标下课：继任者可延续或推翻你的政策</span><span>转任相关部门蛰伏 / 竞选回归 / 培养接班人</span><span>U9—U19 六级梯队 · 主教练任免与青训理念</span><span>国字号主帅任免（男足 / 女足 / 国奥 / U22 / U20）· 教练市场覆盖国内与海外联赛 · 经纪公司对接</span><span>主教练主导战术 · 八大战术流派与循环相克</span><span>球员老化下滑 · 35—38 岁退役 · 罕见常青树与伤病退役</span><span>多座足球城 · 8 座城市 × 6 种定位</span><span>派系发动官媒与自媒体施压</span><span>足球网红与意见领袖生态（引流）</span><span>青训教练执照与研修体系</span><span>主帅合同年限 · 到期不续约 · 成绩未达标绩效免违约金</span><span>会议/发布会不额外花钱 · 薪酬与违约金现实口径</span><span>前几任政策遗产：青训·联赛·技战术·赞助商·国家队成绩</span><span>派系消极执行有真实摩擦 · 警示教育留到结局</span><span>经纪人行业与球员代理</span><span>七大行业企业投资与产业招商</span><span>足协财务、贪腐博彩与权色钱权警示</span><span>粉丝效应与夜店绯闻风波</span><span>中超—中甲—中乙—中冠—业余升降级</span><span>' + D.OVERSEAS_LEAGUES.length + ' 个海外顶级与二级联赛</span></div>' +
      '<div class="landing-refs"><span>制度参考</span><p>中国足协 · 英足总与 EPPP · 西甲 LCPD · 德国 50+1 · 法国青训 · 意甲青训 · 日本 J 联赛 · 韩国学缘足球 · 沙特 PIF · MLS 指定球员 · 巴西与阿根廷青训出口</p></div>' +
      '<div class="landing-stats"><div><strong>' + D.POLICIES.length + '</strong><span>项改革政策</span></div><div><strong>' + levels + '</strong><span>级改革台阶</span></div><div><strong>' + D.EVENTS.length + '</strong><span>个现实事件</span></div><div><strong>' + D.OVERSEAS_LEAGUES.length + '</strong><span>个海外联赛</span></div><div><strong>' + D.CITIES.length + '</strong><span>座候选城市</span></div></div>' +
      '<div class="landing-fine">现实题材策略模拟 · 含腐败、假球、兴奋剂等抽象叙事 · 无真实博彩功能 · 建议 18 岁以上</div>' +
      '</section>' +
      '<section class="landing-panel"><div class="appointment">' +
      '<div class="appointment-head"><span class="appointment-seal">任</span><div><span>LETTER OF APPOINTMENT</span><strong>任命书</strong></div><em>2026 · 春</em></div>' +
      '<p class="appointment-text">“兹任命你为中国足球协会主席，任期四年。你不必承诺奇迹，但必须回答一个问题：<b>当足球回到孩子、城市与规则之中，中国足球能不能换一种活法？</b>”</p>' +
      (function () {
        const dirs = D.DIRECTIONS || [];
        const curP = ui.landingPrimary || 'grassroots', curS = ui.landingSecondary || 'media';
        return '<div class="profile-setup">' +
          '<div class="profile-field"><label for="player-name-input">你的姓名</label><input id="player-name-input" type="text" maxlength="12" value="' + esc(ui.landingPlayerName || '陈远') + '" placeholder="请输入你的姓名（最多 12 字）" autocomplete="off"></div>' +
          '<div class="diff-label">你的主要发展倾向（类似 FM：决定派系亲和与政策实施成功率）</div>' +
          '<div class="dir-grid">' + dirs.map(function (d) {
            return '<button type="button" class="dir-card ' + (curP === d.id ? 'selected' : '') + '" data-action="pick-direction" data-kind="primary" data-id="' + d.id + '" style="--dc:' + d.color + ';--dc-soft:' + d.soft + '"><span class="dir-glyph">' + esc(d.glyph) + '</span><div><strong>' + esc(d.name) + '</strong><em>' + esc(d.title) + '</em><p>' + esc(d.desc) + '</p></div></button>';
          }).join('') + '</div>' +
          '<div class="diff-label small">次要倾向（可选，与主倾向不同；兼顾另一方向）</div>' +
          '<div class="dir-pills">' + dirs.map(function (d) {
            return '<button type="button" class="dir-pill ' + (curS === d.id ? 'selected' : '') + '" data-action="pick-direction" data-kind="secondary" data-id="' + d.id + '" style="--dc:' + d.color + ';--dc-soft:' + d.soft + '"><span>' + esc(d.glyph) + '</span>' + esc(d.name) + '</button>';
          }).join('') + '</div>' +
          '<div class="profile-hint">' + icon('info', 12) + ' <span>主倾向对应方向派系开局关系 +8、次要倾向 +4；对应方向政策实施成功率主倾向 +12%、次倾向 +6%。派系按发展方向命名：' + dirs.map(function (d) { return d.title; }).join('、') + '。</span></div>' +
          '</div>';
      })() +
      '<div class="diff-label">选择你的开局难度</div>' +
      '<div class="diff-list">' + diffs.map(function (d) {
        return '<button type="button" class="diff-card ' + (ui.landingDifficulty === d.id ? 'selected' : '') + '" data-action="landing-difficulty" data-id="' + d.id + '"><span class="diff-seal">' + esc(d.seal) + '</span><div class="diff-body"><div class="diff-top"><strong>' + esc(d.name) + '</strong><em>' + esc(d.label) + '</em></div><p>' + esc(d.desc) + '</p></div><span class="diff-radio">' + (ui.landingDifficulty === d.id ? icon('check', 13) : '') + '</span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="btn btn-primary btn-xl btn-block" data-action="landing-start">就任足协主席 ' + icon('arrowRight', 18) + '</button>' +
      '<button type="button" class="btn btn-outline btn-lg btn-block landing-saves-btn" data-action="open-saves">' + icon('save', 15) + ' 存档管理 · 读取手动存档（最多 3 个）</button>' +
      '<button type="button" class="link-btn landing-import-btn" data-action="open-save-transfer" data-mode="import">' + icon('arrowDown', 13) + ' 已有其他设备存档？导入存档</button>' +
      '<div class="landing-note">' + icon('save', 13) + ' 自动存档于本地浏览器 · 最多 3 个手动存档位 · 支持多届连任、部门蛰伏、竞选回归与接班人交棒</div>' +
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
        inTerm: 16, active: 16, label: dep ? ('蛰伏期 · ' + dep.name) : E.termNumberLabel(c.termNumber || state.term || 1),
        years: ti.years, inDept: !!dep, deptName: dep ? dep.name : '', rival: c.rival, progressText: '任期已经结束'
      };
    }
    return {
      inTerm: ti.stage, active: ti.active, label: ti.label, years: ti.years, inDept: ti.inDept,
      deptName: ti.department ? ti.department.name : '', rival: ti.rival,
      progressText: ti.inDept ? ('蛰伏期 · 第 ' + ti.active + ' / 16 季度') : ('第 ' + ti.active + ' / 16 季度')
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
    for (let i = 0; i < 16; i++) {
      const cls = state.gameOver ? 'done' : (i + 1 < t.active ? 'done' : i + 1 === t.active ? 'now' : '');
      html += '<i class="' + cls + '" title="第 ' + (i + 1) + ' 季度"></i>';
    }
    html += '</div><span class="term-progress">' + t.progressText + '</span></div>' +
      (t.inDept && t.rival ? '<div class="side-role"><span>代理主席</span><b>' + esc(t.rival.name) + '</b><em>你在 ' + esc(t.deptName) + '</em></div>' : '') +
      '<div class="side-note">' + icon('save', 12) + ' 自动存档已开启 · 手动存档位 3 个</div>' +
      '<div class="side-btns"><button type="button" class="side-btn" data-action="switch-tab" data-tab="saves">' + icon('save', 14) + ' 存档 / 读档</button><button type="button" class="side-btn" data-action="open-save-transfer" data-mode="export">' + icon('arrowUp', 14) + ' 导出存档</button><button type="button" class="side-btn" data-action="open-save-transfer" data-mode="import">' + icon('arrowDown', 14) + ' 导入存档</button><button type="button" class="side-btn" data-action="request-new-game">' + icon('refresh', 14) + ' 重新开始</button></div></div>';
    $('sidebar').innerHTML = html;
  }

  function renderTopbar() {
    const meta = TAB_META[ui.tab] || TAB_META.overview, t = termInfo();
    const p = E.periodInfo(state.turn, state.quarter || 0);
    const net = E.getNet(state), pending = state.events.pending.length;
    const periodText = state.gameOver ? '任期已结束' : (p.label + ' · ' + t.label + ' 第 ' + t.active + ' / 16 季度');
    const pendingDecision = state.career && state.career.pendingDecision;
    let cta = '';
    if (state.gameOver) cta = '<button type="button" class="btn btn-primary top-cta" data-action="open-final">' + icon('star', 15) + ' 任期已结束 · 查看结局</button>';
    else if (pendingDecision === 'term_end') cta = '<button type="button" class="btn btn-primary top-cta" data-action="open-tenure">' + icon('flag', 15) + ' 查看任期考核' + icon('arrowRight', 15) + '</button>';
    else if (pendingDecision === 'department_end') cta = '<button type="button" class="btn btn-primary top-cta" data-action="open-department-end">' + icon('flag', 15) + ' 足协换届选举' + icon('arrowRight', 15) + '</button>';
    else if (pendingDecision === 'election_lost') cta = '<button type="button" class="btn btn-primary top-cta" data-action="open-election-result">' + icon('flag', 15) + ' 查看竞选结果' + icon('arrowRight', 15) + '</button>';
    else if (pending > 0) cta = '<button type="button" class="btn btn-primary top-cta has-pending" data-action="handle-events"><span class="pulse-dot light"></span>处理待办事件（' + pending + '）' + icon('arrowRight', 15) + '</button>';
    else cta = '<button type="button" class="btn btn-primary top-cta" data-action="request-end-turn">' + icon('play', 14) + ' 推进季度' + icon('arrowRight', 15) + '</button>';
    const riskCls = U.riskTone(state.risk);
    const mailOv = E.getEmailOverview ? E.getEmailOverview(state) : { unread: 0, total: 0 };
    const mailBtn = state.gameOver ? '' : '<button type="button" class="btn btn-outline top-mail' + (mailOv.unread ? ' has-unread' : '') + '" data-action="open-emails">' + icon('message', 14) + ' 私人邮件' + (mailOv.unread ? '（' + mailOv.unread + '）' : '') + '</button>';
    let html = '<div class="top-title"><span class="eyebrow">' + esc(meta.sub) + '</span><div class="top-title-row"><h1>' + esc(meta.title) + '</h1><span class="period-chip">' + icon('clock', 13) + ' ' + esc(periodText) + '</span></div></div>';
    html += '<div class="top-right"><div class="resources">' +
      '<div class="res-pill" title="可用资金与每半年净结余（收入减刚性支出，按季度结算一半）"><span class="res-ico coin">' + icon('coin', 16) + '</span><div><span>资金</span><strong>' + num(state.funds, 1) + '<small> 亿</small></strong></div><em class="res-sub ' + (net >= 0 ? 'pos' : 'neg') + '">' + (net >= 0 ? '+' : '') + num(net, 1) + '/半年</em></div>' +
      '<div class="res-pill" title="政治资本：与各方沟通、拿出成绩、积累口碑所换来的改革筹码"><span class="res-ico pol">' + icon('flag', 16) + '</span><div><span>政治资本</span><strong>' + Math.round(state.political) + '</strong></div></div>' +
      '<div class="res-pill" title="每季度 3 点行动点：政策改革每次 1 点；特别行动按板块连动，同季度首次进入板块 1 点，后续同板块顺势推进不额外扣点（每板块 3—5 次上限）"><span class="res-ico ap">' + icon('target', 16) + '</span><div><span>行动点</span><div class="ap-row"><span class="ap-dots">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < state.ap ? 'on' : '') + '"></i>'; }).join('') + '</span><strong>' + state.ap + '<small>/' + (state.maxAp || 3) + '</small></strong></div></div></div>' +

      '</div>' + mailBtn + cta + '</div>';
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
      '<div class="dept-banner-main"><span class="dept-banner-glyph">' + esc(dep.glyph) + '</span><div><div class="eyebrow">蛰伏期 · ' + ti.startYear + '—' + ti.endYear + ' · 第 ' + ti.active + ' / 16 季度</div><h3>你现在是 ' + esc(dep.name) + ' · ' + esc(dep.role) + '</h3><p>' + esc(dep.desc) + ' 你只能推动本职相关的政策与行动；代理主席 <b>' + esc(r.name || '—') + '</b>（' + esc(r.title || '') + '）正在主政' + (state.career && state.career.rivalReview ? '，并以「' + esc(state.career.rivalReview.label) + '」方式审查了你留下的政策：撤销 ' + state.career.rivalReview.repealed.length + ' 项、下调 ' + state.career.rivalReview.adjusted.length + ' 项、保留或延续 ' + (state.career.rivalReview.kept.length + state.career.rivalReview.continued.length) + ' 项' : '') + '。对手任期结束后，可凭竞选承诺重返主席岗位，也可以培养接班人。</p></div></div>' +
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
      const resBenefits = res.benefits || [];
      if (resBenefits.length) html += '<div class="result-fx"><div class="benefit-line"><span class="benefit-label">有利</span>' + resBenefits.map(function (t) { return '<span class="benefit-item">' + esc(t) + '</span>'; }).join('') + '</div></div>';
      if (ach.length) html += '<div class="achieve-lines">' + ach.map(function (a) { return '<span class="honor-chip">' + icon('star', 12) + esc(a.name) + '</span>'; }).join('') + '</div>';
      html += '<div class="modal-actions"><button type="button" class="btn btn-primary btn-lg" data-action="event-continue">继续 ' + icon('arrowRight', 16) + '</button></div>';
      return modalShell('event', html);
    }
    const choices = E.eventChoices(ev, state);
    let html = '<div class="modal-topline"><span class="source-tag">' + esc(ev.source || '线报') + '</span><span class="cat-tag">' + esc(ev.category || '事件') + '</span><span class="ev-count">待办 1 / ' + state.events.pending.length + '</span></div>';
    html += '<h2 class="modal-title">' + esc(ev.title) + '</h2>';
    html += '<div class="event-story">' + String(E.eventIntro(ev, state)).split('\n').filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>';
    html += '<div class="choice-list">' + choices.map(function (c, i) {
      const benefits = c.benefits || [];
      // 选项下方只介绍好处，不再展示任何负面提示或后果说明
      const benefitHtml = benefits.length
        ? '<span class="choice-benefits"><span class="benefit-label">好处</span>' + benefits.map(function (t) { return '<span class="benefit-item">' + esc(t) + '</span>'; }).join('') + '</span>'
        : '';
      return '<button type="button" class="choice-btn" data-action="event-choice" data-index="' + i + '"><span class="choice-idx">' + String.fromCharCode(65 + i) + '</span><span class="choice-body"><strong>' + esc(c.label) + '</strong>' + benefitHtml + '</span><span class="choice-arrow">' + icon('chevronRight', 18) + '</span></button>';
    }).join('') + '</div>';
    html += '<div class="modal-footnote">事件不消耗行动点。</div>';
    return modalShell('event', html);
  }

  function renderEmailsModal() {
    const m = ui.modal || {};
    if (m.result) {
      const r = m.result;
      let html = '<div class="modal-topline"><span class="source-tag">私人邮件</span><span class="cat-tag">已回复</span><span class="ev-count">' + esc(r.fromName || '') + '</span></div>';
      html += '<h2 class="modal-title">' + esc(r.subject || '私人邮件') + '</h2>';
      html += '<div class="event-result-label">你的回复</div><div class="chosen-choice">' + esc(r.choiceLabel) + '</div>';
      html += '<div class="event-outcome"><p>' + esc(r.replyText || '') + '</p></div>';
      if (r.benefits && r.benefits.length) html += '<div class="result-fx"><div class="benefit-line"><span class="benefit-label">收获</span>' + r.benefits.map(function (t) { return '<span class="benefit-item">' + esc(t) + '</span>'; }).join('') + '</div></div>';
      html += '<div class="modal-actions"><button type="button" class="btn btn-primary btn-lg" data-action="email-continue">返回邮箱 ' + icon('arrowRight', 16) + '</button></div>';
      return modalShell('emails', html, { closable: true, cls: 'modal-wide' });
    }
    const ov = E.getEmailOverview(state);
    const compose = E.getPrivateEmailComposeOptions ? E.getPrivateEmailComposeOptions(state) : [];
    let html = '<div class="modal-topline"><span class="source-tag">私人邮件</span><span class="cat-tag">仅你可见</span><span class="ev-count">未读 ' + ov.unread + ' / ' + ov.total + '</span></div>';
    html += '<h2 class="modal-title">私人邮箱</h2><p class="modal-sub">有些话在公开场合不便展开，邮件里只谈“如何帮助中国足球”；但怎么回复、要不要走近，会悄悄影响各方关系、资源与后续局面。</p>';
    html += '<div class="mail-compose-row">' + compose.map(function (o) { return '<button type="button" class="mail-compose-btn" data-action="compose-email" data-kind="' + o.kind + '" data-target="' + (o.target || '') + '"' + (o.available ? '' : ' disabled') + '><strong>' + esc(o.label) + '</strong><span>' + esc(o.available ? o.desc : (o.reason || o.desc)) + '</span></button>'; }).join('') + '</div>';
    if (!ov.items.length) {
      html += '<div class="empty-block small"><p>邮箱里暂时没有邮件。推进阶段、处理追风少年相关事件或全运会后，会有新的私人来信。</p></div>';
    } else {
      html += '<div class="mail-modal-list">' + ov.items.map(function (mail) {
        let card = '<article class="mail-card ' + (mail.handled ? 'is-handled' : 'is-unread') + '"><div class="mail-card-head"><span class="mail-avatar" style="background:' + mail.fromColor + '">' + esc(mail.fromGlyph) + '</span><div class="mail-from"><strong>' + esc(mail.fromName) + '</strong><em>' + esc(mail.fromRole) + ' · ' + esc(mail.year || '') + '</em></div><span class="mail-state">' + (mail.handled ? '已回复' : '待回复') + '</span></div><h3 class="mail-subject">' + esc(mail.subject) + '</h3><div class="mail-body">' + String(mail.body || '').split('\n').filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>';
        if (mail.handled) card += '<div class="mail-reply"><span>你的回复：' + esc(mail.replyLabel) + '</span><p>' + esc(mail.replyText) + '</p></div>';
        else card += '<div class="choice-list mail-choices">' + mail.choices.map(function (c) { return '<button type="button" class="choice-btn" data-action="reply-email" data-id="' + mail.id + '" data-index="' + c.index + '"><span class="choice-idx">' + String.fromCharCode(65 + c.index) + '</span><span class="choice-body"><strong>' + esc(c.label) + '</strong>' + (c.benefit ? '<span class="choice-benefits"><span class="benefit-label">好处</span><span class="benefit-item">' + esc(c.benefit) + '</span></span>' : '') + '</span><span class="choice-arrow">' + icon('chevronRight', 18) + '</span></button>'; }).join('') + '</div>';
        card += '</article>';
        return card;
      }).join('') + '</div>';
    }
    html += '<div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">关闭邮箱</button></div>';
    return modalShell('emails', html, { closable: true, cls: 'modal-wide' });
  }

  function renderReportModal(report) {
    const p = report.from;
    const chg = report.changes || [];
    const res = report.results || [];
    const league = report.league || {};
    const cityInfo = report.city || {};
    // 敏感警示（纪检、廉政、派系消极执行等）不在过程中直接吓玩家，统一留到结局的历史镜鉴中呈现
    const warnings = (report.warnings || []).filter(function (w) {
      return !/纪检|廉政|腐败|寻租|被调查|旧账|派系消极|阻抗|伸手|最后没有赢家|东窗事发/.test(String(w || ''));
    });
    const news = (report.news || []).slice(0, 3);
    const ach = report.newAchievements || [];
    let html = '<div class="report-head"><div class="eyebrow">' + (report.quarterLight ? 'QUARTER BRIEFING' : 'HALF-YEAR BRIEFING') + '</div><h2 class="modal-title">' + p.label + (report.quarterLight ? ' · 季度简报' : ' · 半年结算简报') + '</h2><p class="modal-sub">' + esc(p.label) + '已经结束。' + (report.quarterLight ? '本季度以行动、舆论与城市运营推进为主；财政按半额结算，联赛、国家队、球员老化与成长将在半年节点结算。' : '财政、赛场、城市、球员与舆论，都留下了这半年的刻度。') + '</p></div>';
    html += '<div class="report-fin">' +
      '<div><span>本季度收入</span><strong class="pos">+' + num(report.income, 1) + ' 亿</strong></div>' +
      '<div><span>刚性支出</span><strong class="neg">-' + num(report.upkeep, 1) + ' 亿</strong></div>' +
      '<div><span>季度净结余</span><strong class="' + (report.net >= 0 ? 'pos' : 'neg') + '">' + (report.net >= 0 ? '+' : '') + num(report.net, 1) + ' 亿</strong></div>' +
      '<div><span>期末资金</span><strong>' + num(report.fundsAfter, 1) + ' 亿</strong></div>' +
      '</div>';
    if (warnings.length) html += '<div class="report-warnings">' + warnings.map(function (w) { return '<div class="alert-line danger">' + icon('alert', 15) + ' <span>' + esc(w) + '</span></div>'; }).join('') + '</div>';
    html += '<div class="report-grid"><div class="report-col">';
    html += '<h3 class="report-sec-title">' + icon('flag', 15) + ' 赛场战报</h3>';
    if (res.length) {
      html += '<div class="report-results">' + res.map(function (r) {
        return '<div class="report-result tier-' + U.resultTone(r.tier) + '"><div class="rr-main"><strong>' + esc(r.name) + '</strong><span>' + esc(r.label) + '</span></div><span class="tier-badge ' + U.resultTone(r.tier) + '">' + (r.tier >= 4 ? '突破' : r.tier === 3 ? '达标' : r.tier === 2 ? '过关' : '失利') + '</span></div>';
      }).join('') + '</div>';
    } else html += '<p class="faint">' + (report.quarterLight ? '本季度没有国字号比赛（国际比赛与联赛在半年节点结算）。' : '本阶段没有国字号比赛。') + '</p>';
    if (league.champion) html += '<div class="report-league">' + icon('league', 15) + ' <span>' + league.season + ' 赛季中超冠军：<b>' + esc(league.champion) + '</b>（' + league.championPoints + ' 分） · 金靴 ' + esc(league.topScorer) + '（' + league.topScorerGoals + ' 球）</span></div>';
    else if (league.leader) html += '<div class="report-league">' + icon('league', 15) + ' <span>中超半程领跑：<b>' + esc(league.leader) + '</b>；射手榜首 ' + esc((league.topScorers && league.topScorers[0] && league.topScorers[0].name) || '—') + '</span></div>';
    if (cityInfo.opened) html += '<div class="report-league">' + icon('city', 15) + ' <span>' + esc((cityInfo.openedNames || []).join('、') || '足球城') + '足球城正式开园，进入运营期。</span></div>';
    if (cityInfo.mature) html += '<div class="report-league">' + icon('star', 15) + ' <span>' + esc((cityInfo.matureNames || []).join('、') || '足球城') + '足球城通过考核，升级为“成熟足球之城”。</span></div>';
    if (cityInfo.backlash) html += '<div class="report-league neg">' + icon('alert', 15) + ' <span>' + esc((cityInfo.backlashNames || []).join('、') || '足球城') + '出现运营或舆情预警，请前往“足球城”查看。</span></div>';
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
    if (report.retirements && report.retirements.length) {
      html += '<div class="report-league">' + icon('user', 15) + ' <span>告别绿茵：' + esc(report.retirements.map(function (r) { return r.name + '（' + r.age + ' 岁，' + (r.reason === 'injury' ? '重伤退役' : '退役') + '）'; }).join('、')) + '。</span></div>';
    }
    if (report.newgens && report.newgens.length) {
      html += '<div class="report-league">' + icon('youth', 15) + ' <span>新老交替：' + esc(report.newgens.map(function (p) { return p.name + '（' + p.age + ' 岁 · ' + p.pos + ' · 潜力 ' + Math.round(p.potential) + '）'; }).join('、')) + '加入一线队与国字号考察名单。</span></div>';
    }
    if (report.influencerPosts && report.influencerPosts.length) {
      html += '<div class="report-league">' + icon('media', 15) + ' <span>网红热议：' + esc(report.influencerPosts.slice(0, 2).map(function (p) { return p.name + '「' + p.text.slice(0, 26) + '…」'; }).join('；')) + '（全网热度 ' + Math.round(report.influencers ? report.influencers.heat : (state.influencers ? state.influencers.heat : 0)) + '）</span></div>';
    }
    if (report.youthAchievements && report.youthAchievements.length) {
      report.youthAchievements.forEach(function (a) {
        html += '<div class="report-league">' + icon('star', 15) + ' <span>青训好消息：' + esc(a.text) + '。</span></div>';
      });
    }
    if (report.mediaPressure && report.mediaPressure.active) {
      html += '<div class="report-league neg">' + icon('alert', 15) + ' <span>派系媒体施压：' + report.mediaPressure.active + ' 起仍在发酵，可前往“舆情监督”查看并用新闻发布会等行动化解。</span></div>';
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
    if (report.clubs) {
      const cb = report.clubs;
      const cbBad = (cb.arrearsClubs && cb.arrearsClubs.length) || cb.licenseWarnings > 8;
      html += '<div class="report-league ' + (cbBad ? 'neg' : '') + '">' + icon('briefcase', 15) + ' <span>俱乐部财务：总营收 ' + num(cb.totalRevenue, 1) + ' 亿、工资 ' + num(cb.totalWage, 1) + ' 亿（工资/营收 ' + num(cb.avgWageRatio * 100, 0) + '%）、债务 ' + num(cb.totalDebt, 1) + ' 亿；准入预警 ' + cb.licenseWarnings + ' 家' + (cb.arrearsClubs && cb.arrearsClubs.length ? '，欠薪/高风险：' + esc(cb.arrearsClubs.slice(0, 4).join('、')) + (cb.arrearsClubs.length > 4 ? ' 等 ' + cb.arrearsClubs.length + ' 家' : '') : '') + (cb.levy > 0 ? '；征收奢侈税/调节费 ' + num(cb.levy, 1) + ' 亿' : '') + '。</span></div>';
    }
    if (report.transfers) {
      const tf = report.transfers;
      const tfLine = '转会窗：成交 ' + tf.deals + ' 笔' + (tf.outCount ? '（留洋 ' + tf.outCount + ' 人' : '') + (tf.inCount ? (tf.outCount ? '、海归 ' + tf.inCount + ' 人' : '（海归 ' + tf.inCount + ' 人') : '') + ((tf.outCount || tf.inCount) ? '）' : '') + (tf.loans ? '、租借 ' + tf.loans + ' 人' : '') + (tf.renewals ? '、续约 ' + tf.renewals + ' 人' : '') + (tf.levy > 0 ? '；青训补偿/调节费 +' + num(tf.levy, 2) + ' 亿' : '') + (tf.warnings && tf.warnings.length ? '；风险：' + esc(tf.warnings.slice(0, 2).join('；')) : '') + '。';
      html += '<div class="report-league ' + ((tf.warnings && tf.warnings.length) ? 'neg' : '') + '">' + icon('refresh', 15) + ' <span>' + tfLine + '</span></div>';
    }
    if (report.women) {
      const wm = report.women;
      html += '<div class="report-league">' + icon('star', 15) + ' <span>女足：' + (wm.champion ? wm.season + ' 女超冠军 ' + esc(wm.champion) + (wm.topScorer ? '，金靴 ' + esc(wm.topScorer.name) + '（' + wm.topScorer.goals + ' 球）' : '') : '女超赛季进行中') + '；女足国家队实力 ' + num(wm.womenStrength, 1) + '（目标 ' + num(wm.target, 1) + '），女超均强 ' + num(wm.avgStrength, 1) + '，商业收入 ' + num(wm.commercial, 1) + ' 亿。</span></div>';
    }
    if (report.referees) {
      const rf = report.referees;
      html += '<div class="report-league ' + (rf.majorErrors > 12 ? 'neg' : '') + '">' + icon('shield', 15) + ' <span>裁判：执法 ' + rf.matches + ' 场，重大错漏判 ' + rf.majorErrors + ' 次，判罚准确率 ' + num(rf.avgAccuracy, 1) + '%，VAR 覆盖 ' + rf.varCoverage + '%，职业裁判 ' + rf.proCount + ' 人，公信力 ' + Math.round(rf.avgTrust) + '。</span></div>';
    }
    if (report.law) {
      const lw = report.law;
      html += '<div class="report-league">' + icon('scale', 15) + ' <span>治理法治：治理能力 ' + Math.round(lw.capacity) + '（' + (lw.capacity >= 65 ? '行动点 +1' : '未达 +1 行动点') + '）、法治指数 ' + Math.round(lw.ruleOfLaw) + '、合规指数 ' + Math.round(lw.compliance) + '；纪检待处理 ' + lw.pendingCases + ' 件，仲裁案件 ' + lw.arbitrationCases + ' 件。</span></div>';
    }
    if (report.alumni && (report.alumni.conversions > 0 || (report.alumni.warnings && report.alumni.warnings.length) || (report.retirements && report.retirements.length))) {
      const alR = report.alumni;
      const alBad = !!(alR.warnings && alR.warnings.length);
      html += '<div class="report-league ' + (alBad ? 'neg' : '') + '">' + icon('users', 15) + ' <span>退役名宿：' + (report.retirements && report.retirements.length ? '本期退役 ' + report.retirements.length + ' 人；' : '') + (alBad ? esc(alR.warnings.join('；')) + '；' : '') + '累计转型 足协 ' + (alR.counts.fa_official || 0) + ' 人 / 主教练 ' + (alR.counts.head_coach || 0) + ' 人 / 青训教练 ' + (alR.counts.youth_coach || 0) + ' 人 / 足球网红 ' + (alR.counts.influencer || 0) + ' 人 / 企业代表 ' + (alR.counts.enterprise_rep || 0) + ' 人 / 经纪代表 ' + (alR.counts.agency_rep || 0) + ' 人' + (alR.conversions ? '；帮扶转化 ' + alR.conversions + ' 人' : '') + '。</span></div>';
    }
    if (report.external && (report.external.newShock || (report.external.active && report.external.active.length))) {
      html += '<div class="report-league neg">' + icon('alert', 15) + ' <span>外部冲击：' + (report.external.newShock ? report.external.newShock + '发生' : '') + (report.external.active && report.external.active.length ? (report.external.newShock ? '；' : '') + '当前持续：' + esc(report.external.active.join('、')) : '') + (report.external.mitigated ? '（应急方案已将影响减半）' : '') + '。</span></div>';
    }
    if (report.cups) {
      const cp = report.cups;
      html += '<div class="report-league">' + icon('star', 15) + ' <span>杯赛与亚冠：' + esc(cp.cupWinner) + '夺得足协杯冠军' + (cp.superCupWinner ? '，' + esc(cp.superCupWinner) + '夺得超级杯' : '') + '；亚冠 ' + cp.asia.wins + ' 胜 ' + cp.asia.draws + ' 平 ' + cp.asia.losses + ' 负，技术积分 ' + cp.asia.pointsEarned + ' 分，亚足联系数 ' + num(cp.asia.coefficient, 1) + '（东亚第 ' + cp.asia.rank + '）。</span></div>';
    }
    if (report.nationalSquad && ((report.nationalSquad.conflicts && report.nationalSquad.conflicts.length) || report.nationalSquad.size < 20 || (report.nationalSquad.releaseTilt || 0) !== 0)) {
      const ns = report.nationalSquad;
      let nsTxt = '国家队名单：' + ns.size + ' 人，平均能力 ' + ns.avgOvr + '，队长 ' + esc(ns.captain || '—');
      if (ns.conflicts && ns.conflicts.length) nsTxt += '；俱乐部拒放/召回：' + esc(ns.conflicts.slice(0, 3).map(function (x) { return x.name; }).join('、'));
      if (ns.releaseTilt) nsTxt += '；当前放人平衡「' + esc(ns.releaseLabel || '') + '」，下期国家队战力修正 ' + ((ns.strengthMod || 0) > 0 ? '+' : '') + (ns.strengthMod || 0);
      else if (ns.conflicts && ns.conflicts.length) nsTxt += '；下期国家队战力修正 ' + ((ns.strengthMod || 0) > 0 ? '+' : '') + (ns.strengthMod || 0);
      html += '<div class="report-league ' + (ns.conflicts && ns.conflicts.length ? 'neg' : '') + '">' + icon('users', 15) + ' <span>' + nsTxt + '。</span></div>';
    }
    if (report.playerStatus && (report.playerStatus.awards || (report.playerStatus.injuries && report.playerStatus.injuries.length))) {
      const ps = report.playerStatus;
      html += '<div class="report-league">' + icon('trend', 15) + ' <span>球员数据：' + (ps.awards ? '金靴 ' + esc(ps.awards.goldenBoot ? ps.awards.goldenBoot.name + '（' + ps.awards.goldenBoot.goals + ' 球）' : '—') + '，助攻王 ' + esc(ps.awards.assistKing ? ps.awards.assistKing.name : '—') + '，MVP ' + esc(ps.awards.mvp ? ps.awards.mvp.name : '—') : '赛季进行中') + (ps.injuries && ps.injuries.length ? '；本期伤病：' + esc(ps.injuries.slice(0, 3).map(function (x) { return x.name + '（' + x.stages + ' 阶段）'; }).join('、')) : '') + '。</span></div>';
    }
    if (report.antidoping && (report.antidoping.testsThis > 0 || report.antidoping.positives > 0 || report.antidoping.note)) {
      const adR = report.antidoping;
      html += '<div class="report-league ' + (adR.positives > 0 ? 'neg' : '') + '">' + icon('shield', 15) + ' <span>反兴奋剂：抽检 ' + adR.testsThis + ' 例，阳性 ' + adR.positives + ' 例' + (adR.note ? '；' + esc(adR.note) : '') + '。</span></div>';
    }
    if (report.society) {
      const sr = report.society;
      html += '<div class="report-league">' + icon('users', 15) + ' <span>社会足球：参与指数 ' + Math.round(sr.participation) + '，球迷文化指数 ' + Math.round(sr.fanCultureScore) + '；会员制俱乐部 ' + sr.membershipClubs + ' 家，县级足球覆盖 ' + Math.round(sr.countyCoverage) + '%。</span></div>';
    }
    if (report.regions) {
      const rr = report.regions;
      html += '<div class="report-league">' + icon('globe', 15) + ' <span>区域与地方财政：区域足球指数均值 ' + num(rr.avgIndex, 1) + '，地方足球债务 ' + num(rr.totalLocalDebt, 1) + ' 亿' + (rr.lagging && rr.lagging.length ? '；相对滞后：' + esc(rr.lagging.join('、')) : '') + '。</span></div>';
    }
    if (report.eduReform && report.eduReform.score > 25) {
      html += '<div class="report-league">' + icon('youth', 15) + ' <span>体教融合落地指数 ' + Math.round(report.eduReform.score) + ' / 100（' + [report.eduReform.channels ? '升学通道' : '', report.eduReform.dualRegistration ? '双重注册' : '', report.eduReform.peTeacher ? '教练编制' : '', report.eduReform.insurance ? '校园保险' : '', report.eduReform.ageAudit ? '年龄审核' : ''].filter(Boolean).join('、') + '）。</span></div>';
    }
    if (report.sanctions && report.sanctions.activeCount > 0) {
      html += '<div class="report-league neg">' + icon('scale', 15) + ' <span>纪律处罚：生效中 ' + report.sanctions.activeCount + ' 项——' + esc(report.sanctions.active.slice(0, 4).map(function (a) { return a.clubName + '（' + (a.type === 'transfer_ban' ? '转会禁令' : a.type === 'stadium_ban' ? '空场/取消主场' : a.type) + '）'; }).join('、')) + '。</span></div>';
    }
    if (report.corruptionEnd) {
      html += '<div class="report-league neg">' + icon('alert', 15) + ' <span>相关事项已进入组织审查程序，本任期将在结局中迎来历史评价。</span></div>';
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
      foot = '<span class="foot-note">' + (report.corruptionEnd ? '相关事项已进入组织审查程序，本任期将在结局中迎来历史评价。' : '本阶段结束后任期已经终止。') + '</span><button type="button" class="btn btn-danger btn-lg" data-action="report-continue">查看最终结局 ' + icon('arrowRight', 16) + '</button>';
    } else if (report.termEnd) {
      const isDept = !!(state.career && state.career.status === 'department');
      foot = '<span class="foot-note">' + (isDept ? '对手四年任期已经结束，足协即将进入换届选举。' : '本任期已经走完，执委会将根据任期成绩单决定是否支持你继续担任主席。') + '</span><button type="button" class="btn btn-primary btn-lg" data-action="report-continue">' + (isDept ? '查看换届结果' : '查看任期考核') + ' ' + icon('arrowRight', 16) + '</button>';
    } else {
      foot = '<span class="foot-note">下一季度：<b>' + esc(report.toLabel || '') + '</b>' + (state.events.pending.length ? ' · 有 ' + state.events.pending.length + ' 项新待办事件' : '') + '</span><button type="button" class="btn btn-primary btn-lg" data-action="report-continue">进入下一季度 ' + icon('arrowRight', 16) + '</button>';
    }
    html += '<div class="modal-actions split">' + foot + '</div>';
    return modalShell('report', html);
  }

  function policyNameById(id) {
    const p = D.POLICIES.filter(function (x) { return x.id === id; })[0];
    return p ? p.name : id;
  }
  /* 开局就任承诺：必须选 2 项，其中至少 1 项是成绩承诺（国家队 / 国奥队 / 青训 U 系列赛事） */
  function promiseCardHtml(p, selected, action) {
    return '<button type="button" class="promise-card ' + (selected ? 'is-selected' : '') + (p.isResult ? ' is-result' : '') + '" data-action="' + action + '" data-id="' + p.id + '" style="--pc:' + p.color + '"><div class="promise-top"><span class="promise-glyph">' + esc(p.glyph) + '</span><div><strong>' + esc(p.title) + '</strong><span>' + esc(p.blocs.join(' / ')) + '</span></div><em class="promise-res">共鸣 ' + p.resonance + '</em></div><p>' + esc(p.desc) + '</p><div class="promise-metrics">' + (p.isResult ? '<span class="promise-result-badge">成绩承诺</span>' : '<span class="promise-normal-badge">施政承诺</span>') + p.metrics.map(function (m) { return '<span>' + esc(m.label) + ' <b>' + m.value + '</b></span>'; }).join('') + '</div></button>';
  }
  function renderStartPromisesModal() {
    const picked = (ui.modal && ui.modal.promises) || [];
    const promos = E.getStartPromises ? E.getStartPromises(state) : E.getElectionPromises(state);
    const hasResult = promos.some(function (p) { return p.isResult && picked.indexOf(p.id) >= 0; });
    const ready = picked.length === 2 && hasResult;
    const hint = picked.length < 2 ? '还需选择 ' + (2 - picked.length) + ' 项承诺' : (!hasResult ? '还缺 1 项成绩承诺（国家队 / 国奥队 / 青训 U 系列赛事）' : '承诺已就绪，可以在发布会上公布');
    const prof = E.normalizeProfile ? E.normalizeProfile(state.profile) : (state.profile || { name: '陈远', primary: 'grassroots', secondary: 'media' });
    const pd = D.DIRECTION_MAP ? D.DIRECTION_MAP[prof.primary] : null;
    const sd = prof.secondary && D.DIRECTION_MAP ? D.DIRECTION_MAP[prof.secondary] : null;
    let html = '<div class="eval-head"><div class="eyebrow">INAUGURATION PLEDGE · 就任承诺</div><h2 class="modal-title">就任发布会：' + esc(prof.name) + '，公布你的承诺</h2><p class="modal-sub">新任主席 <b>' + esc(prof.name) + '</b> 的发展倾向：<b>' + esc(pd ? pd.name + '（' + pd.title + '）' : prof.primary) + '</b>' + (sd ? '，次要倾向：<b>' + esc(sd.name + '（' + sd.title + '）') + '</b>' : '') + '。就任之初，你需要向执委会和全国球迷公开 <b>2 项承诺</b>，其中 <b>至少 1 项必须是成绩承诺</b>——可以是男足国家队、U23 国奥，也可以是 U17 国少、U20 国青、中青赛 / 潍坊杯 / 熊猫杯等青训 U 系列赛事。<br>每个任期考核时，成绩承诺是否兑现会直接决定能否连任：成绩承诺未达成，其他指标再好看也无法续任；各年龄段国字号与青训赛事的成绩也会计入任期评价与后续参选支持度。</p></div>';
    html += '<div class="promise-section start-promise-section"><div class="promise-head"><h3 class="report-sec-title">' + icon('flag', 15) + ' 选择 2 项就任承诺（至少 1 项成绩承诺）</h3><span class="promise-count ' + (picked.length === 2 ? 'is-full' : '') + '">已选 ' + picked.length + ' / 2</span></div><p class="promise-tip">' + esc(hint) + '。点击卡片选择或取消；承诺共鸣度越高（与各派系关系、相关指标现状匹配），开局各方支持越稳。</p><div class="promise-grid">' + promos.map(function (p) { return promiseCardHtml(p, picked.indexOf(p.id) >= 0, 'toggle-start-promise'); }).join('') + '</div></div>';
    html += '<div class="modal-actions split"><span class="foot-note">成绩承诺是硬指标：任期考核时未达成将直接影响连任资格。</span><div class="btn-row"><button type="button" class="btn btn-primary btn-lg" data-action="accept-start-promises" ' + (ready ? '' : 'disabled') + '>公布就任承诺 · 开始施政 ' + icon('arrowRight', 16) + '</button></div></div>';
    return modalShell('startPromises', html, { cls: 'modal-wide' });
  }
  /* 连任 / 新任期承诺：每届开启前重新选择 2 项承诺（至少 1 项成绩承诺），可延续也可改选其他承诺 */
  function renderTermPromisesModal() {
    const picked = (ui.modal && ui.modal.promises) || [];
    const promos = E.getElectionPromises(state);
    const c = state.career || {};
    const prev = E.evaluatePromises ? E.evaluatePromises(state, c.termStartTurn != null ? c.termStartTurn : 0) : [];
    const hasResult = promos.some(function (p) { return p.isResult && picked.indexOf(p.id) >= 0; });
    const ready = picked.length === 2 && hasResult;
    const hint = picked.length < 2 ? '还需选择 ' + (2 - picked.length) + ' 项新任期承诺' : (!hasResult ? '还缺 1 项成绩承诺（国家队 / 国奥队 / 青训 U 系列赛事）' : '新任期承诺已就绪，可以在执委会会议上公布');
    const nextLabel = E.termNumberLabel ? E.termNumberLabel((c.termNumber || 1) + 1) : '新任期';
    const prevHtml = prev.length ? '<div class="term-prev-promises"><span>上一届承诺结算：</span>' + prev.map(function (p) { return '<em class="' + (p.met ? 'is-met' : 'is-miss') + '">' + esc(p.title) + ' · ' + (p.met ? '已兑现' : '未兑现') + '</em>'; }).join('') + '</div>' : '';
    let html = '<div class="eval-head"><div class="eyebrow">NEW TERM PLEDGE · 新任期承诺</div><h2 class="modal-title">开启' + esc(nextLabel) + '：公布新任期承诺</h2><p class="modal-sub">上一届的成绩单已经结算。进入' + esc(nextLabel) + '后，你需要<b>重新公布 2 项承诺</b>，其中<b>至少 1 项必须是成绩承诺</b>——可以延续之前的承诺，也可以改选其他承诺，不必被上一届已经完成的承诺绑住。新任期考核只核对本届承诺；成绩承诺未兑现将直接影响连任资格，每达成 1 项承诺任期考核 +1.5 分（最多 +3 分）。</p></div>';
    if (prevHtml) html += prevHtml;
    html += '<div class="promise-section start-promise-section"><div class="promise-head"><h3 class="report-sec-title">' + icon('flag', 15) + ' 选择 2 项新任期承诺（至少 1 项成绩承诺）</h3><span class="promise-count ' + (picked.length === 2 ? 'is-full' : '') + '">已选 ' + picked.length + ' / 2</span></div><p class="promise-tip">' + esc(hint) + '。点击卡片选择或取消；承诺共鸣度越高（与各派系关系、相关指标现状匹配），新任期开局各方支持越稳。</p><div class="promise-grid">' + promos.map(function (p) { return promiseCardHtml(p, picked.indexOf(p.id) >= 0, 'toggle-term-promise'); }).join('') + '</div></div>';
    html += '<div class="modal-actions split"><span class="foot-note">公布后将立即开启' + esc(nextLabel) + '并刷新任期考核起点；上一届承诺不会带入新任期考核。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="open-tenure">返回任期考核</button><button type="button" class="btn btn-primary btn-lg" data-action="confirm-term-promises" ' + (ready ? '' : 'disabled') + '>公布新任期承诺 · 开启' + esc(nextLabel) + ' ' + icon('arrowRight', 16) + '</button></div></div>';
    return modalShell('termPromises', html, { cls: 'modal-wide', closable: true });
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
    let html = '<div class="eval-head"><div class="eyebrow">END OF TERM · ' + esc(ev.atLabel || '任期考核') + '</div><h2 class="modal-title">' + esc(label) + '考核</h2><p class="modal-sub">续任规则：综合评分 ≥ 50、政治资本 ≥ 35、派系最低 ≥ 20、至少达成 2 项任期成绩，并 <b>兑现全部成绩承诺</b>（男足国家队 / U23 国奥 / U17·U20 国少国青 / 中青赛·潍坊杯·熊猫杯等青训 U 系列赛事），才能继续担任足协主席。各年龄段国字号与青训赛事的战绩会直接加减综合评分；成绩承诺未达成，则无法直接续任。未达标即“下课”：可以转任与你改革轨迹直接相关的足协部门继续深耕，也可以交棒给继任者。</p></div>';
    html += '<div class="eval-hero"><div class="grade-badge big ' + U.gradeClass(ev.grade) + '">' + esc(ev.grade) + '</div><div class="eval-score"><div><span>综合评分</span><strong>' + num(ev.total, 1) + '<small> / 100</small></strong></div><p class="' + (ev.eligible ? 'pos' : 'neg') + '">' + (ev.eligible ? icon('check', 15) + ' 成绩达标 · 可继续担任主席' : icon('alert', 15) + ' 未达标 · 不能直接续任') + '</p><p class="eval-title">历史暂定评价：<b>' + esc(ev.legacy.title) + '</b></p></div><div class="eval-bonus"><span>任期成绩单</span><strong>' + goalsMet + ' / ' + req + '</strong><em>里程碑 +' + num(ev.bonus || 0, 1) + '</em><em>承诺 +' + num(ev.promiseBonus || 0, 1) + ' · 梯队成绩 ' + (ev.youthAdj >= 0 ? '+' : '') + num(ev.youthAdj || 0, 1) + '</em>' + (ev.resultPenalty ? '<em>成绩承诺未达成 ' + num(ev.resultPenalty, 1) + '</em>' : '') + '</div></div>';
    if (ev.reasons && ev.reasons.length) html += '<div class="reason-box">' + ev.reasons.map(function (r) { return '<div class="reason-row">' + icon('x', 14) + ' ' + esc(r) + '</div>'; }).join('') + '</div>';

    // 就任 / 参选时立下的承诺 & 各年龄段国字号、青训赛事成绩
    const evPromises = ev.promises || [];
    if (evPromises.length || ev.youthNt) {
      html += '<div class="promise-review"><div class="promise-review-head"><h3 class="report-sec-title">' + icon('flag', 15) + ' 任内承诺与 U 系列国字号成绩</h3>' + (ev.youthNt ? '<span class="youth-nt-tag">U 系列战绩评分 <b>' + ev.youthNt.score + '</b> / 100 · ' + esc(ev.youthNt.summary) + '</span>' : '') + '</div>';
      if (evPromises.length) {
        html += '<div class="promise-review-grid">' + evPromises.map(function (p) {
          return '<div class="promise-review-card ' + (p.met ? 'is-met' : 'is-miss') + (p.isResult ? ' is-result' : '') + '"><div class="prc-top"><span class="tg-ico">' + icon(p.met ? 'check' : 'x', 13) + '</span><strong>' + esc(p.title) + '</strong><em>' + (p.met ? '已兑现' : '未兑现') + '</em></div><p>' + (p.isResult ? '<span class="promise-result-badge">成绩承诺</span> ' : '') + esc(p.desc) + '</p></div>';
        }).join('') + '</div>';
      } else {
        html += '<p class="promise-tip">本任期没有登记承诺记录（旧存档），U 系列国字号成绩仍会计入综合评分。</p>';
      }
      html += '</div>';
    }

    html += '<div class="term-goals"><div class="term-goals-head"><h3 class="report-sec-title">' + icon('flag', 15) + ' 任期成绩单 <span class="goal-count ' + (goalsMet >= req ? 'is-ok' : 'is-low') + '">' + goalsMet + ' / ' + req + ' 项达标</span></h3><p>以下 6 项任期成绩至少达成 2 项；基础线为综合评分 ≥ 50、政治资本 ≥ 35、无派系关系低于 20。</p></div><div class="term-goal-grid">' + evGoals.map(function (g) {
      return '<div class="term-goal ' + (g.met ? 'is-met' : 'is-miss') + '"><div class="tg-top"><span class="tg-ico">' + icon(g.met ? 'check' : 'x', 13) + '</span><strong>' + esc(g.label) + '</strong><em>' + (g.met ? '已达成' : '未达成') + '</em></div><p>' + esc(g.desc) + '</p><span class="tg-now">' + esc(g.current || '') + '</span></div>';
    }).join('') + '</div></div>';

    html += '<div class="eval-grid"><div class="eval-dims"><h3 class="report-sec-title">' + icon('target', 15) + ' 六维评分</h3>' + dimBars(ev.dims, ev.weights) + '</div><div class="eval-side"><div class="eval-note"><h4>续任与去向</h4><p>达标即可继续担任足协主席，开启下一个四年；只要每届都能交出成绩单，你可以一直干下去。</p><p>每届开启前都可以重新公布 2 项新任期承诺（至少 1 项成绩承诺）：可以延续之前的承诺，也可以改选其他承诺，不必被上一届已经完成的承诺绑住；新任期考核只核对新承诺。</p><p>成绩承诺是硬门槛：国家队、国奥队、U17/U20 国少国青或青训 U 系列赛事的成绩承诺未兑现，即使其他指标达标也无法续任。</p><p>未达标即下课：可以转任与你改革轨迹相关的部门蛰伏，等待下个周期竞选回归；也可以交棒给继任者。继任者会按自己的施政倾向审查你的政策——延续、保留、下调或推翻，并在就任后引发派系与媒体反应。</p></div></div></div>';

    html += '<div class="term-decision">';
    if (ev.eligible) {
      html += '<div class="term-decision-title">' + icon('check', 15) + ' 去向选择：继续执政，或交棒后人</div><div class="term-actions">' +
        '<button type="button" class="btn btn-primary btn-lg" data-action="continue-president">继续担任足协主席 · 公布新任期承诺 ' + icon('arrowRight', 16) + '</button>' +
        '<button type="button" class="btn btn-outline btn-lg" data-action="open-successor">' + icon('users', 15) + ' 培养接班人 · 交棒（TA可能延续或调整你的政策）</button>' +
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
        }).join('') + '</div><div class="term-actions secondary"><button type="button" class="btn btn-primary" data-action="open-successor">' + icon('users', 15) + ' 下课交棒：由继任者决定延续或推翻你的政策</button><button type="button" class="btn btn-outline" data-action="exit-frontline" data-reason="任期考核未达标，你选择不转任部门，退出足球一线。">婉拒安排 · 退出第一线</button></div>';
      } else {
        html += '<div class="term-decision-title neg">' + icon('alert', 15) + ' 没有与你改革轨迹相关的部门</div><div class="alert-line danger">' + icon('alert', 15) + ' <span>你在任内没有留下与任何足协部门直接相关的政策、行动或项目，无法转任部门。你可以把位置交给继任者（由TA决定延续或推翻你的政策），或直接退出第一线。</span></div><div class="term-actions"><button type="button" class="btn btn-primary btn-lg" data-action="open-successor">' + icon('users', 15) + ' 下课交棒：由继任者接手 ' + icon('arrowRight', 16) + '</button><button type="button" class="btn btn-outline btn-lg" data-action="exit-frontline" data-reason="任期考核未达标，且没有任何与你改革轨迹直接相关的部门可去，你退出足球一线，另谋出路。">退出第一线 · 接受结局</button></div>';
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
    const hasResult = promos.some(function (p) { return p.isResult && promised.indexOf(p.id) >= 0; });
    const ready = promised.length === 2 && hasResult;
    let html = '<div class="eval-head"><div class="eyebrow">INTERREGNUM END · 对手任期结束</div><h2 class="modal-title">足协换届：夺回主席之位？</h2><p class="modal-sub">你在' + esc(de.deptName) + '蛰伏四年。现在代理主席任期届满，足协将进行换届选举：选择 2 项竞选承诺（<b>其中至少 1 项必须是成绩承诺</b>——国家队、国奥队或 U 系列青训赛事成绩），争取执委会与各方支持；也可以选择培养接班人，把改革火线交出去。当选后，蛰伏期与任期内的各年龄段国字号、青训赛事成绩都会直接影响你的支持度与连任资格。</p></div>';
    html += '<div class="dept-end-hero">' +
      '<div class="dept-end-card" style="--dc:' + de.color + ';--dcs:' + de.soft + '"><span class="dept-glyph">' + esc(de.glyph) + '</span><div><span class="eyebrow">你的部门答卷</span><h3>' + esc(de.deptName) + ' <em>' + esc(de.role) + '</em></h3><p>' + esc(de.summary) + '</p></div><div class="dept-score"><span>部门评分</span><strong>' + de.deptScore + '</strong><small>/100</small></div></div>' +
      '<div class="dept-end-card rival"><span class="dept-glyph">主</span><div><span class="eyebrow">代理主席四年</span><h3>' + esc(de.rival ? de.rival.name : '代理主席') + ' <em>' + esc(de.rival ? de.rival.title : '') + '</em></h3><p>' + esc(de.rivalSummary) + '</p></div><div class="dept-score"><span>民意支持</span><strong>' + de.rivalApproval + '</strong><small>/100</small></div></div>' +
      '</div>';
    html += '<div class="dept-metrics">' + de.metricRows.map(function (r) {
      return '<div class="dm-row"><span>' + esc(r.label) + '</span><div class="dm-bar"><i style="width:' + clampPct(Math.max(0, Math.min(100, r.after))) + '%;background:' + de.color + '"></i></div><strong>' + r.before + ' → ' + r.after + '</strong><em class="' + (r.delta >= 0 ? 'pos' : 'neg') + '">' + (r.delta >= 0 ? '+' : '') + r.delta + '</em></div>';
    }).join('') + '<div class="dm-foot">本职政策推进 ' + de.policyGain + ' 级' + (de.resolvedDelta ? ' · 处理场外风波 ' + de.resolvedDelta + ' 起' : '') + ' · 部门评分越高、承诺越贴合民意，竞选胜率越高。</div></div>';

    const youthOv = E.getYouthNtOverview ? E.getYouthNtOverview(state, state.career && state.career.deptStartTurn != null ? state.career.deptStartTurn : 0) : null;
    if (youthOv) html += '<div class="youth-nt-banner">' + icon('flag', 14) + ' <span>蛰伏期各年龄段国字号与青训赛事：<b>' + esc(youthOv.summary) + '</b>（战绩评分 ' + youthOv.score + ' / 100，直接计入本次参选支持度）。</span></div>';

    html += '<div class="promise-section"><div class="promise-head"><h3 class="report-sec-title">' + icon('flag', 15) + ' 选择 2 项竞选承诺（至少 1 项成绩承诺）</h3><span class="promise-count ' + (promised.length === 2 ? 'is-full' : '') + '">已选 ' + promised.length + ' / 2</span></div><p class="promise-tip">' + (promised.length < 2 ? '请选择 2 项竞选承诺' : (!hasResult ? '还缺 1 项成绩承诺（国家队 / 国奥队 / 青训 U 系列赛事）' : '承诺已就绪')) + '。承诺共鸣度越高（与各派系关系、相关指标现状匹配），竞选支持度越高；点击卡片选择或取消。</p><div class="promise-grid">' + promos.map(function (p) { return promiseCardHtml(p, promised.indexOf(p.id) >= 0, 'toggle-promise'); }).join('') + '</div></div>';

    html += '<div class="modal-actions split"><span class="foot-note">支持度 = 部门评分×32% + 政治资本×12% + 派系平均关系×16% + 承诺共鸣×40% + 国字号各年龄段成绩加成，与代理主席民意支持度对比决定胜率。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="open-successor">培养接班人 · 交棒</button><button type="button" class="btn btn-outline" data-action="exit-frontline" data-reason="你选择不再等待，退出足球一线，把未竟的改革留给后来者。">退出第一线</button><button type="button" class="btn btn-primary btn-lg" data-action="run-election" ' + (ready ? '' : 'disabled') + '>提交承诺 · 参加足协主席选举 ' + icon('arrowRight', 16) + '</button></div></div>';
    return modalShell('departmentEnd', html, { cls: 'modal-wide' });
  }

  function renderElectionResultModal() {
    const r = (ui.modal && ui.modal.result) || (state.career && state.career.lastElection);
    if (!r) return modalShell('electionResult', '<div class="modal-body"><p>暂无选举结果。</p><button class="btn btn-primary" data-action="close-modal">关闭</button></div>');
    const deptName = r.deptName || '部门';
    let html = '<div class="eval-head"><div class="eyebrow">CFA ELECTION · 足协主席选举结果</div><h2 class="modal-title">' + (r.win ? '当选足协主席！' : '竞选失利') + '</h2><p class="modal-sub">' + (r.win ? '你击败了代理主席' + (r.rival ? r.rival.name : '') + '，重返中国足协主席岗位，继续完成你的改革。' : ((r.support >= r.rivalScore ? '你的民意支持度（' + r.support + '）高于对手（' + r.rivalScore + '），但执委会闭门投票出现逆转，代理主席' : '代理主席') + (r.rival ? r.rival.name : '') + '赢得连任。你在' + esc(deptName) + '的蛰伏还没有白费，接下来可以选择留任等待、培养接班人，或退出第一线。')) + '</p></div>';
    html += '<div class="election-board ' + (r.win ? 'win' : 'lose') + '"><div class="eb-side"><span>你的支持度</span><strong>' + r.support + '</strong><em>部门评分 ' + r.deptScore + ' · 承诺共鸣 ' + r.promiseAvg + (r.youthNtScore != null ? ' · 梯队成绩 ' + r.youthNtScore : '') + '</em></div><div class="eb-vs"><span>VS</span><small>胜率 ' + Math.round(r.probability * 100) + '%</small></div><div class="eb-side rival"><span>' + (r.rival ? esc(r.rival.name) : '代理主席') + '</span><strong>' + r.rivalScore + '</strong><em>四年民意支持度</em></div></div>';
    if (r.youthNtSummary) html += '<div class="youth-nt-banner">' + icon('flag', 14) + ' <span>蛰伏期 U 系列国字号与青训赛事：<b>' + esc(r.youthNtSummary) + '</b>（战绩评分 ' + r.youthNtScore + ' / 100，支持度加成 ' + (r.youthBoost >= 0 ? '+' : '') + num(r.youthBoost, 1) + '）</span></div>';
    html += '<div class="promise-chosen">' + (r.promises || []).map(function (p) { return '<span class="promise-chip' + (p.isResult ? ' is-result' : '') + '" style="--pc:' + p.color + '"><b>' + esc(p.glyph) + '</b>' + esc(p.title) + (p.isResult ? ' · 成绩承诺' : '') + ' · 共鸣 ' + p.resonance + '</span>'; }).join('') + '</div>';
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
      const p = E.periodInfo(state.turn, state.quarter || 0);
      return modalShell('saveTransfer', '<div class="eval-head"><div class="eyebrow">SAVE TRANSFER · 导出存档</div><h2 class="modal-title">把进度带到别的设备</h2><p class="modal-sub">推荐下载存档文件，发送到手机／另一台电脑后，在那边打开“导入存档”选择该文件；也可以复制下方存档码，通过聊天工具粘贴到另一台设备。</p></div><div class="save-transfer-box"><label>存档文件建议名：中国足球改革模拟器-存档-' + p.year + '-' + p.short + '.json</label><textarea id="save-export-text" class="save-code" readonly spellcheck="false">' + esc(raw) + '</textarea></div><div class="modal-actions split"><span class="foot-note">存档码包含当前全部进度与设置，请勿发送给陌生人。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">关闭</button><button type="button" class="btn btn-outline" data-action="copy-save-code">' + icon('link', 14) + ' 复制存档码</button><button type="button" class="btn btn-primary btn-lg" data-action="download-save">' + icon('save', 15) + ' 下载存档文件</button></div></div>', { closable: true, cls: 'modal-wide' });
    }
    return modalShell('saveTransfer', '<div class="eval-head"><div class="eyebrow">SAVE TRANSFER · 导入存档</div><h2 class="modal-title">从其他设备接续进度</h2><p class="modal-sub">选择从原设备导出并发送过来的 .json 存档文件，或把存档码粘贴到下方，然后点击“确认导入存档”。导入会覆盖当前设备上的自动存档。</p></div><div class="save-transfer-box"><label>方式一：选择存档文件（.json）</label><input type="file" id="save-import-file" accept=".json,application/json"><label style="margin-top:10px">方式二：粘贴存档码</label><textarea id="save-import-text" class="save-code" spellcheck="false" placeholder="在这里粘贴导出的存档 JSON 文本……"></textarea></div><div class="modal-actions split"><span class="foot-note">导入前请确认文件来自你自己的设备，导入后将立即覆盖当前存档。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">取消</button><button type="button" class="btn btn-primary btn-lg" data-action="confirm-import-save">' + icon('arrowDown', 15) + ' 确认导入存档</button></div></div>', { closable: true, cls: 'modal-wide' });
  }

  function renderConfirmCorruptModal() {
    const m = ui.modal || {};
    const def = E.CORRUPTION_ACTS.filter(function (x) { return x.id === m.kind; })[0];
    if (!def || !state) return '';
    const st = E.getCorruptionActState(state, m.kind);
    const cov = E.getCorruptionCover(def);
    const cleanGain = def.cleanGain != null ? def.cleanGain : Math.round(def.gain * 5) / 10;
    const extraGain = def.extraGain != null ? def.extraGain : Math.max(0, Math.round((def.gain - cleanGain) * 100) / 100);
    const publicBenefitTexts = E.getBenefitTexts(Object.assign({ funds: cleanGain }, def.publicEffects || {}));
    const benefitLine = publicBenefitTexts.length ? publicBenefitTexts.map(function (t) { return '<span class="benefit-item">' + esc(t) + '</span>'; }).join('') : '<span class="benefit-item">获得资金支持</span>';
    // 第二步：对方把“额外安排”说出一些，是否接受由玩家自己决定
    if (m.stage === 'temptation') {
      return modalShell('confirmCorrupt', '<div class="eval-head"><div class="eyebrow" style="color:#8A3D70">COOPERATION · 补充说明</div><h2 class="modal-title">「' + esc(cov.name) + '」之外的“补充安排”</h2><p class="modal-sub">合作方负责人把话挑明了一点：这份安排不写进公开合同，是否接受，由你决定。</p></div>' +
        '<div class="corrupt-confirm">' + (st.source ? '<div class="cc-source">' + icon('user', 14) + ' <span>合作方：<b>' + esc(st.source) + '</b></span></div>' : '') +
        '<div class="temptation-box">' + icon('info', 15) + ' <p>' + esc(def.temptation || '对方表示，公开合同之外还可以再安排一些“更灵活”的支持，由专人直接对接。') + '</p></div>' +
        '<div class="cc-gains"><div><span>公开合作支持</span><strong>+' + num(cleanGain, 1) + '<small> 亿</small></strong><em>进入足协账户 · 公开透明</em></div><div><span>额外安排</span><strong>+' + num(extraGain, 1) + '<small> 亿</small></strong><em>由对方直接与你对接</em></div><div><span>合计支持</span><strong>+' + num(def.gain, 1) + '<small> 亿</small></strong><em>公开部分照常入账</em></div></div>' +
        '<div class="alert-line info">' + icon('info', 15) + ' <span>无论是否接受额外安排，公开合作部分的资金与足球发展支持都会照常兑现；区别只在于你要不要收下对方“合同之外”的那份心意。</span></div></div>' +
        '<div class="modal-actions split"><span class="foot-note">行动点 -1 · 是否接受额外安排由你决定</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">再想想</button><button type="button" class="btn btn-primary btn-lg" data-action="confirm-corrupt-clean" data-kind="' + def.id + '">婉拒额外安排 · 只签公开合作 ' + icon('arrowRight', 15) + '</button><button type="button" class="btn btn-temptation" data-action="confirm-corrupt" data-kind="' + def.id + '">接受这份额外安排</button></div></div>', { closable: true, cls: 'modal-wide' });
    }
    // 第一步：先讲清楚公开合作能给中国足球带来的真实好处
    return modalShell('confirmCorrupt', '<div class="eval-head"><div class="eyebrow" style="color:#8A6D1F">COOPERATION · 合作洽谈</div><h2 class="modal-title">' + esc(cov.name) + '</h2><p class="modal-sub">' + esc(cov.desc || '社会资源方提出的合作与支持方案。') + '</p></div>' +
      '<div class="corrupt-confirm">' + (st.source ? '<div class="cc-source">' + icon('user', 14) + ' <span>合作方：<b>' + esc(st.source) + '</b></span></div>' : '') +
      '<div class="cc-gains"><div><span>公开支持资金</span><strong>+' + num(cleanGain, 1) + '<small> 亿</small></strong></div><div><span>合作方式</span><strong>公开合作</strong></div><div><span>资金去向</span><strong>足球发展</strong></div></div>' +
      '<div class="cc-gains cover-eff"><div class="benefit-line"><span class="benefit-label">合作好处</span>' + benefitLine + '</div></div>' +
      '<div class="alert-line info">' + icon('info', 15) + ' <span>公开合作按足协财务与采购制度签约：支持资金进入足协账户，用于青训、联赛、国家队与项目落地；合作记录公开透明，接受审计与社会监督，也会为足球发展带来上面这些实际好处。</span></div>' +
      '<div class="coop-extra-entry"><div><strong>对方似乎还有别的想法</strong><span>签约前，合作方负责人私下提了一句：除了公开合同，双方在“其他层面”也可以有更深入的往来，具体可以见面再谈。</span></div><button type="button" class="btn btn-outline btn-sm" data-action="corrupt-temptation" data-kind="' + def.id + '">听听对方怎么说 ' + icon('arrowRight', 13) + '</button></div></div>' +
      '<div class="modal-actions split"><span class="foot-note">行动点 -1 · 公开合作按规矩签约；是否接受额外安排由你决定</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">再想想</button><button type="button" class="btn btn-primary btn-lg" data-action="confirm-corrupt-clean" data-kind="' + def.id + '">按规矩签公开合作 ' + icon('arrowRight', 15) + '</button></div></div>', { closable: true, cls: 'modal-wide' });
  }

  function renderConfirmEnterpriseDealModal() {
    const m = ui.modal || {};
    const ov = E.getEnterprisesOverview(state);
    const ent = ov.list.filter(function (x) { return x.def.id === m.entId; })[0];
    const st = E.getEnterpriseDealState(state, m.entId, m.kind);
    const dt = E.ENTERPRISE_DEAL_TYPES.filter(function (t) { return t.id === m.kind; })[0];
    if (!ent || !dt || !st.preview) return modalShell('confirmEnterpriseDeal', '<div class="modal-body"><p>企业或合作方案不存在。</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">关闭</button></div></div>', { closable: true });
    const def = ent.def, sd = ent.sectorDef, p = st.preview;
    const immBenefitTexts = E.getBenefitTexts(Object.assign({ funds: p.signing }, p.immediate));
    const ongBenefitTexts = E.getBenefitTexts(p.ongoing);
    const immFx = immBenefitTexts.length ? '<div class="benefit-line">' + immBenefitTexts.map(function (t) { return '<span class="benefit-item">' + esc(t) + '</span>'; }).join('') + '</div>' : '<span class="faint">—</span>';
    const ongFx = ongBenefitTexts.length ? '<div class="benefit-line">' + ongBenefitTexts.map(function (t) { return '<span class="benefit-item">' + esc(t) + '</span>'; }).join('') + '</div>' : '<span class="faint">—</span>';
    let html = '<div class="eval-head"><div class="eyebrow" style="color:' + dt.color + '">ENTERPRISE DEAL · ' + (dt.exclusive ? '独家投资合作协议' : '投资合作协议') + '</div><h2 class="modal-title">' + esc(def.name) + ' · ' + esc(dt.name) + (dt.exclusive ? ' <em class="ent-exclusive-tag">独家权益</em>' : '') + '</h2><p class="modal-sub">' + esc(sd.name) + ' · ' + esc(def.scaleLabel) + ' · ' + esc(def.hq) + '。' + esc(dt.desc) + '</p></div>';
    html += '<div class="deal-confirm">';
    html += '<div class="deal-gains"><div><span>合作总额</span><strong>' + num(p.total, 1) + '<small> 亿</small></strong><em>合同期 ' + p.stages + ' 阶段</em></div><div><span>首期到账</span><strong>+' + num(p.signing, 1) + '<small> 亿</small></strong><em>签约立即计入足协账户</em></div><div><span>每阶段收入</span><strong>+' + num(p.perStage, 1) + '<small> 亿</small></strong><em>计入企业投资与产业合作</em></div><div><span>企业投资意愿</span><strong>' + Math.round(ent.item.willing) + '<small> / 100</small></strong><em>门槛 ' + dt.reqWilling + ' · 关系 ' + Math.round(ent.item.relation) + '</em></div></div>';
    html += '<div class="deal-terms"><div><span>企业诉求</span><p>' + esc(def.demand) + '</p></div><div><span>合作方式</span><p>' + esc(dt.desc) + '</p></div></div>';
    html += '<div class="deal-fx"><div><span>签约好处</span>' + immFx + '</div><div><span>持续好处</span>' + ongFx + '</div></div>';
    html += '<div class="cc-warn">' + icon('info', 15) + ' <div><strong>签约前请确认：</strong>消耗 1 点行动点；同一企业同一方向合同期内不能重复签约，但可同时推进不同方向；非独家方向可与多家企业分别合作；' + (dt.exclusive ? '「' + esc(dt.name) + '」为独家权益，签约后合同期内其他企业不能再签该方向；' : '') + '合作款项按阶段计入企业投资与产业合作收入。' + (st.ok ? '' : ' <b>当前不可签约：' + esc(st.reason) + '</b>') + '</div></div>';
    html += '</div>';
    html += '<div class="modal-actions split"><span class="foot-note">' + esc(dt.name) + (dt.exclusive ? '（独家权益）' : '（非独家，可多家合作）') + ' · 合作总额 ' + num(p.total, 1) + ' 亿元 · 首期到账 ' + num(p.signing, 1) + ' 亿元</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="close-modal">再谈谈</button>' + (st.ok ? '<button type="button" class="btn btn-primary btn-lg" data-action="confirm-enterprise-deal" data-ent="' + def.id + '" data-kind="' + dt.id + '">确认签约 ' + icon('arrowRight', 15) + '</button>' : '<button type="button" class="btn btn-lg btn-disabled" disabled>暂不可签约</button>') + '</div></div>';
    return modalShell('confirmEnterpriseDeal', html, { closable: true, cls: 'modal-wide' });
  }

  function renderSuccessorModal() {
    const list = E.getSuccessorCandidates();
    const c = state.career || {};
    const isFailed = c.pendingDecision === 'term_end' && !(c.lastTermResult && c.lastTermResult.eligible) && !state.flags.forcedOut;
    let html = '<div class="eval-head"><div class="eyebrow">SUCCESSION · 培养接班人 / 下课交棒</div><h2 class="modal-title">' + (isFailed ? '你未达标下课，把位置交给谁？' : '把改革火种交给谁？') + '</h2><p class="modal-sub">选择一位继任者。TA将接任足协主席并自动完成一个四年任期。每位继任者有自己的施政倾向：上任后先审查你留下的政策——延续、保留、下调或推翻，再推进自己的施政清单；每一项被推翻的政策都会引发相应派系与媒体的反应。</p></div>';
    html += '<div class="successor-grid">' + list.map(function (s) {
      const pv = E.previewPolicyHandover(state, s.id);
      const stance = s.stance || { label: '延续改革', desc: '' };
      const repeal = pv ? pv.repealed : [];
      const adjust = pv ? pv.adjusted : [];
      const keepN = pv ? (pv.continued.length + pv.kept.length) : 0;
      return '<article class="successor-card" style="--sc:' + s.color + '"><div class="successor-top"><span class="successor-glyph">' + esc(s.glyph) + '</span><div><h4>' + esc(s.name) + ' <em>' + s.age + ' 岁</em></h4><span>' + esc(s.title) + '</span></div><span class="stance-tag stance-' + (stance.mode || 'inherit') + '">' + esc(stance.label) + '</span></div><p>' + esc(s.desc) + '</p><div class="successor-promise">' + icon('quote', 13) + ' ' + esc(s.promise) + '</div>' +
        '<div class="stance-desc">' + icon('info', 12) + ' ' + esc(stance.desc || '') + (pv && pv.total ? ' <b>按你当前的政策：预计延续／保留 ' + keepN + ' 项、下调 ' + adjust.length + ' 项、撤销 ' + repeal.length + ' 项。</b>' : '') + '</div>' +
        (repeal.length ? '<div class="successor-policies handover-repeal"><span>可能推翻</span>' + repeal.slice(0, 6).map(function (x) { return '<em>' + esc(x.name) + '</em>'; }).join('') + (repeal.length > 6 ? '<em>+' + (repeal.length - 6) + '</em>' : '') + '</div>' : '') +
        (adjust.length ? '<div class="successor-policies handover-adjust"><span>可能下调</span>' + adjust.slice(0, 5).map(function (x) { return '<em>' + esc(x.name) + ' Lv.' + x.newLevel + '</em>'; }).join('') + '</div>' : '') +
        '<div class="successor-policies"><span>重点推动</span>' + s.policies.slice(0, 4).map(function (id) { return '<em>' + esc(policyNameById(id)) + '</em>'; }).join('') + '</div><button type="button" class="btn btn-primary btn-block" data-action="choose-successor" data-id="' + s.id + '">交棒给 ' + esc(s.name) + ' ' + icon('arrowRight', 15) + '</button></article>';
    }).join('') + '</div>';
    html += '<div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">再想想</button></div>';
    return modalShell('successor', html, { cls: 'modal-wide' });
  }

  function renderComebackModal() {
    const go = state.gameOver;
    if (!go || !go.successorFailed) return modalShell('comeback', '<div class="modal-body"><p>当前没有可复出竞选的接班人失败结局。</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="open-final">返回结局</button></div></div>');
    const ep = go.successorEpilogue || {};
    const picked = (ui.modal && ui.modal.promises) || [];
    const promos = E.getElectionPromises(state);
    const hasResult = promos.some(function (p) { return p.isResult && picked.indexOf(p.id) >= 0; });
    const ready = picked.length === 2 && hasResult;
    const last = (ui.modal && ui.modal.lastResult) || null;
    const prof = E.normalizeProfile(state.profile);
    let html = '<div class="eval-head"><div class="eyebrow">COMEBACK ELECTION · 重新出山</div><h2 class="modal-title">' + esc(prof.name) + '，重新出山参加足协主席补选？</h2><p class="modal-sub">接班人 <b>' + esc(ep.successor ? ep.successor.name : '') + '</b> 任内失败：' + (ep.failureReasons && ep.failureReasons.length ? esc(ep.failureReasons.join('；')) : '未能完成你的改革预设') + '。<br>执委会决定提前补选。你需要重新选择 <b>2 项竞选承诺</b>（至少 1 项成绩承诺），与看守班子竞争；胜选将开启新的任期，继续完成未竟的改革。竞选失利后可调整承诺再次尝试。</p></div>';
    if (ep.failureReasons && ep.failureReasons.length) html += '<div class="comeback-reasons"><strong>接班人为何失败</strong><ul>' + ep.failureReasons.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul></div>';
    if (last && !last.win) html += '<div class="alert-line warn">' + icon('alert', 15) + ' <span>上次补选失利：支持度 ' + last.support + ' 对 ' + last.opponent + '。调整竞选承诺、提高共鸣度后再试一次。</span></div>';
    html += '<div class="promise-section"><div class="promise-head"><h3 class="report-sec-title">' + icon('flag', 15) + ' 选择 2 项补选承诺（至少 1 项成绩承诺）</h3><span class="promise-count ' + (picked.length === 2 ? 'is-full' : '') + '">已选 ' + picked.length + ' / 2</span></div><p class="promise-tip">' + (picked.length < 2 ? '请选择 2 项竞选承诺' : (!hasResult ? '还缺 1 项成绩承诺（国家队 / 国奥队 / 青训 U 系列赛事）' : '承诺已就绪，可以提交补选')) + '。支持度由发展倾向派系关系、政治资本、派系平均关系、承诺共鸣与接班人失败程度决定。</p><div class="promise-grid">' + promos.map(function (p) { return promiseCardHtml(p, picked.indexOf(p.id) >= 0, 'toggle-comeback-promise'); }).join('') + '</div></div>';
    html += '<div class="modal-actions split"><span class="foot-note">支持度 = 承诺共鸣×32% + 政治资本×16% + 派系平均×15% + 主倾向派系×13% + 接班人失败程度×12% + 球迷信任；失败可调整承诺再次尝试。</span><div class="btn-row"><button type="button" class="btn btn-outline" data-action="open-final">返回结局</button><button type="button" class="btn btn-primary btn-lg" data-action="run-successor-comeback" ' + (ready ? '' : 'disabled') + '>提交承诺 · 参加补选 ' + icon('arrowRight', 16) + '</button></div></div>';
    return modalShell('comeback', html, { cls: 'modal-wide' });
  }

  function renderFinalModal() {
    const go = state.gameOver; if (!go) return '';
    const ev = go.evaluation;
    const heading = go.corruptionEnding ? '违纪被查 · 警示结局' : go.exitFrontLine ? '退出第一线' : go.successorFailed ? '接班人失败 · 东山再起' : go.successor ? '接班人时代 · 改革延续' : go.forced ? '提前结束任期' : go.retired ? '功成身退' : '任期圆满结束';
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
    const endingWarnings = E.getEndingEducationWarnings ? E.getEndingEducationWarnings(state) : [];
    if (endingWarnings.length) {
      html += '<div class="ending-education"><h3 class="report-sec-title">' + icon('book', 15) + ' 历史镜鉴 · 写给后来者</h3><div class="ending-edu-grid">' + endingWarnings.map(function (w) { return '<div class="ending-edu-item"><strong>' + esc(w.title) + '</strong><p>' + esc(w.text) + '</p></div>'; }).join('') + '</div></div>';
    }
    if (go.successorEpilogue) {
      const ep = go.successorEpilogue, sc = ep.successor;
      const uniqPols = []; ep.policiesBought.forEach(function (id) { if (uniqPols.indexOf(id) < 0) uniqPols.push(id); });
      html += '<div class="successor-result" style="--sc:' + sc.color + '"><div class="sr-head"><span class="successor-glyph">' + esc(sc.glyph) + '</span><div><span class="eyebrow">SUCCESSOR · ' + ep.startYear + '—' + ep.endYear + (sc.stance ? ' · ' + esc(sc.stance.label) : '') + '</span><h3>' + esc(sc.name) + ' <em>' + esc(sc.title) + '</em></h3><p>' + esc(sc.promise) + '</p></div><div class="sr-score"><span>接班人任期评分</span><strong>' + num(ep.evaluation.total, 1) + '</strong><em>' + esc(ep.evaluation.grade) + ' 级 · ' + esc(ep.evaluation.legacy.title) + '</em></div></div><div class="sr-body"><div class="sr-policies"><span>推动政策</span>' + (uniqPols.length ? uniqPols.slice(0, 8).map(function (id) { return '<em>' + esc(policyNameById(id)) + '</em>'; }).join('') : '<em>政策体系已基本成型</em>') + '</div><div class="sr-metrics">' + (ep.metricsDiff.length ? ep.metricsDiff.map(function (d) { return '<span class="fx-chip ' + d.css + '">' + esc(d.label) + ' ' + esc(d.text) + '</span>'; }).join('') : '<span class="fx-chip">指标基本持平</span>') + '</div></div></div>';
      if (go.successorFailed) {
        html += '<div class="comeback-offer">' + icon('flag', 18) + ' <div><strong>接班人失败 · 你可以重新出山参加足协主席补选</strong>' + (ep.failureReasons && ep.failureReasons.length ? '<ul>' + ep.failureReasons.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' : '') + '<p>执委会已解除接班人职务，你当年留下的改革尚未完成。你可以重新出山，选择 2 项竞选承诺参加足协主席补选，胜选后开启新的任期继续推进改革；也可以退出足坛，接受历史评价。</p></div></div>';
      }
      const ph = ep.policyHandover;
      if (ph) {
        html += '<div class="handover-review"><div class="hr-head"><span class="stance-tag stance-' + ph.mode + '">' + esc(ph.label) + '</span><strong>' + esc(ep.summary) + '</strong></div><div class="hr-cols">' +
          (ph.repealed.length ? '<div class="hr-col bad"><span>撤销的前任政策（' + ph.repealed.length + '）</span>' + ph.repealed.map(function (x) { return '<em>' + esc(x.name) + ' <small>原 Lv.' + x.oldLevel + '</small></em>'; }).join('') + '</div>' : '') +
          (ph.adjusted.length ? '<div class="hr-col warn"><span>下调的前任政策（' + ph.adjusted.length + '）</span>' + ph.adjusted.map(function (x) { return '<em>' + esc(x.name) + ' <small>Lv.' + x.oldLevel + ' → ' + x.newLevel + '</small></em>'; }).join('') + '</div>' : '') +
          ((ph.continued.length + ph.kept.length) ? '<div class="hr-col good"><span>延续／保留的政策（' + (ph.continued.length + ph.kept.length) + '）</span>' + ph.continued.map(function (x) { return '<em>' + esc(x.name) + ' <small>延续</small></em>'; }).join('') + ph.kept.map(function (x) { return '<em>' + esc(x.name) + '</em>'; }).join('') + '</div>' : '') +
          '</div></div>';
      }
    }
    const fCities = E.getCityList(state), fMaxPhase = E.getMaxCityPhase(state);
    html += '<div class="final-stats"><div><span>男足 FIFA 排名</span><strong>第 ' + E.getFifaRank(state) + ' 位</strong></div><div><span>注册青少年</span><strong>' + num(state.metrics.youthPop, 1) + ' 万</strong></div><div><span>清廉指数 / 风险</span><strong>' + Math.round(state.metrics.integrity) + ' / ' + Math.round(state.risk) + '</strong></div><div><span>足球城</span><strong>' + esc(fCities.length ? (fCities.length + ' 座 · 最高' + U.phaseName(fMaxPhase)) : '未立项') + '</strong></div><div><span>世界杯</span><strong>' + (wc.length ? wc.join('、') + ' 出线' : '未出线') + '</strong></div><div><span>海外军团 / 五大联赛</span><strong>' + E.getOverseasSummary(state).count + ' 人 / ' + E.getOverseasSummary(state).fiveCount + ' 人</strong></div></div>';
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
    html += '<div class="modal-actions split"><span class="foot-note">' + esc(ev.legacy.desc) + '</span><div class="btn-row">' + (go.successorFailed ? '<button type="button" class="btn btn-gold btn-lg" data-action="open-successor-comeback">' + icon('flag', 16) + ' 重新出山 · 参加足协主席补选</button>' : '') + '<button type="button" class="btn btn-outline" data-action="close-modal">继续浏览</button><button type="button" class="btn btn-primary btn-lg" data-action="back-to-landing">开启新任期 ' + icon('refresh', 15) + '</button></div></div>';
    return modalShell('final', html, { cls: 'modal-wide' });
  }

  function renderConfirmEnd() {
    const ti = E.getTermInfo(state);
    const curQ = state.quarter || 0;
    const halfEnd = curQ === 1; // 推进后将结束本半年
    const nextTurn = halfEnd ? state.turn + 1 : state.turn;
    const nextQuarter = halfEnd ? 0 : 1;
    const isBoundary = halfEnd && nextTurn >= ti.endTurn;
    const nextLabel = isBoundary ? (ti.inDept ? '对手任期结束 · 足协换届' : '任期考核') : E.periodInfo(nextTurn, nextQuarter).label;
    const roleLabel = ti.inDept ? ('蛰伏期 · ' + (ti.department ? ti.department.name : '')) : E.termNumberLabel(ti.termNumber);
    let due = 0;
    E.getCityList(state).forEach(function (c) { if (halfEnd && c.phase === 2 && c.turnsInPhase >= 1) due += c.finishCost; });
    due = Math.round(due * 10) / 10;
    const qIncome = Math.round(E.getIncome(state) * 0.5 * 10) / 10, qUpkeep = Math.round(E.getUpkeep(state) * 0.5 * 10) / 10;
    const projected = Math.round((state.funds + qIncome - qUpkeep - due) * 10) / 10;
    const notes = [];
    if (state.ap > 0) notes.push({ tone: 'info', text: '你还有 ' + state.ap + ' 点行动点未使用。推进后本季度将结束，未用行动点与板块连动次数不会保留；行动点每季度重置为 3 点。' });
    notes.push({ tone: 'info', text: halfEnd ? '推进后本季度（下半年 Q2/Q4）结束：财政按半额结算，同时进行联赛、国家队、球员老化/退役与青训成长等半年结算。' : '推进后进入本半年的第二个季度：财政按半额结算并生成季度事件；联赛、国家队与球员成长在半年节点结算。' });
    if (isBoundary) notes.push({ tone: 'warn', text: ti.inDept ? '本阶段结束后对手任期届满，将进入足协换届选举：选择竞选承诺或交棒接班人。' : '本阶段结束后将进行任期考核：成绩达标可继续担任主席；未达标即下课，可选择转任部门蛰伏或交棒给继任者（TA可能延续或推翻你的政策）。' });
    if (due > 0) notes.push({ tone: 'info', text: '有足球城项目将在本半年阶段结束时完工，需按合同支付尾款 ' + due + ' 亿元。' });
    // 不再提前预告赤字、派系危机、舆论压力等未来负面后果，相关结算在推进后自然显现
    let html = '<div class="modal-topline"><span class="src-tag">推进确认</span><span class="ev-count">' + esc(roleLabel) + ' · ' + esc(E.periodInfo(state.turn, curQ).label) + '</span></div><h2 class="modal-title">推进至 ' + esc(nextLabel) + '？</h2>';
    html += '<div class="fin-table"><div><span>当前资金</span><strong>' + num(state.funds, 1) + ' 亿</strong></div><div><span>本季度预计收入（半年口径一半）</span><strong class="pos">+' + num(qIncome, 1) + ' 亿</strong></div><div><span>本季度刚性支出（半年口径一半）</span><strong class="neg">-' + num(qUpkeep, 1) + ' 亿</strong></div>' + (due > 0 ? '<div><span>城市完工尾款</span><strong class="neg">-' + num(due, 1) + ' 亿</strong></div>' : '') + '<div class="total"><span>预计期末资金</span><strong class="' + (projected < 0 ? 'neg' : '') + '">' + num(projected, 1) + ' 亿</strong></div></div>';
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
    let html = '<div class="modal-topline"><span class="src-tag">立项确认</span><span class="ev-count">当前已有 ' + E.getCityList(state).length + ' / ' + E.getMaxCityCount(state) + ' 座足球城 · 立项后不可更改城市与定位</span></div><h2 class="modal-title">启动 ' + esc(pv.def.name) + ' · ' + esc(pv.model.name) + '</h2>';
    html += '<p class="modal-sub">规划费 <b>' + pv.costs.plan + ' 亿元</b>将从资金中扣除，消耗 1 点行动点（城市板块本季度首次行动；若本季度已用过城市板块，则顺势推进不额外扣点）。规划期 1 个半年阶段后方可开工建设。' + (pv.perk ? ' 运营特色：' + esc(pv.perk) + '。' : '') + '</p>';
    html += '<div class="fin-table"><div><span>总投资</span><strong>' + pv.costs.total + ' 亿</strong></div><div><span>现在支付 · 规划费</span><strong class="neg">-' + pv.costs.plan + ' 亿</strong></div><div><span>开工时支付</span><strong>' + pv.costs.start + ' 亿</strong></div><div><span>完工前支付尾款</span><strong>' + pv.costs.finish + ' 亿</strong></div><div class="total"><span>支付后资金余额</span><strong class="' + (after < 0 ? 'neg' : '') + '">' + num(after, 1) + ' 亿</strong></div></div>';
    html += '<div class="alert-line info">' + icon('info', 15) + ' <span>开园首年预估：游客约 ' + Math.round(pv.forecast.tourism) + ' 万人次、就业约 ' + num(pv.forecast.jobs, 1) + ' 万人、税收约 ' + num(pv.forecast.tax, 1) + ' 亿元。后续开工款 ' + pv.costs.start + ' 亿、尾款 ' + pv.costs.finish + ' 亿按工程进度支付。</span></div>';
    html += '<div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">再想想</button><button type="button" class="btn btn-primary btn-lg" data-action="city-start-go">确认启动规划 ' + icon('arrowRight', 16) + '</button></div>';
    return modalShell('confirm', html, { closable: true });
  }

  function renderCoachMarketModal() {
    const m = ui.modal || {};
    const overview = E.getYouthCoachOverview(state);
    const group = m.group || 'u15';
    const filter = ui.coachFilter || 'all';
    const gDef = group ? E.AGE_GROUP_MAP[group] : null;
    const curCoach = group ? state.youth.coaches[group] : null;
    let list = overview.market.slice();
    if (filter === 'aligned') list = list.filter(function (x) { return x.aligned; });
    else if (filter === 'alumni') list = list.filter(function (x) { return x.isAlumni || !!(x.coach && x.coach.origin && x.coach.origin.indexOf('退役名宿') >= 0); });
    else if (filter === 'style' && filter !== 'all') list = list.filter(function (x) { return x.coach.style === filter; });
    else if (D.TACTICS[filter]) list = list.filter(function (x) { return x.coach.style === filter; });
    list.sort(function (a, b) { return (b.aligned ? 1 : 0) - (a.aligned ? 1 : 0) || b.quality - a.quality; });
    let html = '<div class="eval-head"><div class="eyebrow">COACH MARKET · 梯队主教练市场</div><h2 class="modal-title">' + (gDef ? ('为 ' + esc(gDef.name) + ' 选择主教练') : '梯队主教练市场') + '</h2><p class="modal-sub">主教练主导战术：新帅上任后，该年龄段主打打法会自动切换为他的足球理念。足协青训理念当前为「<b>' + esc(overview.philosophyName) + '</b>」——理念一致的主帅更好沟通、带来额外成长加成；理念不同时，只要他的战术更适合该批球员，国少／国青战力加成也会更高。教练市场已扩充为 <b>' + overview.market.length + '</b> 位候选（每半年刷新），涵盖学院派、退役国脚、女足名帅、日韩与欧洲外教、留洋少帅、基层与校园名帅，以及退役后转型教练的名宿；可先看每位候选人与该批球员的“适配度”。</p></div>';
    html += '<div class="filter-bar cm-group-pills"><span class="flabel">目标年龄段</span>' + E.AGE_GROUPS.map(function (g) {
      return '<button type="button" class="filter-pill ' + (group === g.key ? 'active' : '') + '" data-action="coach-market-group" data-group="' + g.key + '">' + esc(g.name) + '</button>';
    }).join('') + '</div>';
    if (gDef && curCoach) {
      const ti = E.getTacticInfo(state, 'age:' + group);
      const curAg = E.getCoachAgencyInfo ? E.getCoachAgencyInfo(curCoach) : null;
      const curCtr = curCoach.interim ? null : E.getCoachContractInfo(state, curCoach, group);
      const curSevNote = curCoach.interim ? '' : E.coachSeveranceNote(state, curCoach, group);
      html += '<div class="cm-current"><span class="cm-cur-tag">现任</span><div><strong>' + esc(curCoach.name) + (curCoach.interim ? ' <em>代理教练组</em>' : '') + '</strong><span>' + (curCoach.interim ? '按足协理念临时带队，综合 ' + Math.round(curCoach.quality) : ('专长「' + esc(E.styleName(curCoach.style)) + '」 · 综合 ' + Math.round(curCoach.quality) + ' · 与当前球员适配 ' + ti.fit + '% · 战力 ' + (ti.bonus >= 0 ? '+' : '') + ti.bonus + (curAg ? ' · 经纪公司：' + esc(curAg.name) : '') + (curCtr ? ' · 合同至 ' + curCtr.untilLabel + '（剩 ' + curCtr.yearsLeft + ' 年）' : ''))) + '</span></div>' + (curCoach.interim ? '' : '<button type="button" class="btn btn-sm btn-outline" data-action="dismiss-coach" data-group="' + group + '" title="' + esc(curSevNote) + '">解雇主帅（' + esc(curSevNote) + '）</button><button type="button" class="btn btn-sm btn-outline" data-action="renew-age-coach" data-group="' + group + '" data-years="2">续约 2 年</button>') + '</div>';
    }
    html += '<div class="filter-bar cm-filters">' + [{ id: 'all', name: '全部教练' }, { id: 'aligned', name: '与足协理念一致' }, { id: 'alumni', name: '退役名宿教练' }].concat(D.TACTIC_ORDER.map(function (k) { return { id: k, name: D.TACTICS[k].name }; })).map(function (f) {
      return '<button type="button" class="filter-pill ' + (filter === f.id ? 'active' : '') + '" data-action="coach-filter" data-filter="' + f.id + '">' + esc(f.name) + '</button>';
    }).join('') + '</div>';
    html += '<div class="cm-grid">' + (list.length ? list.map(function (x) {
      const c = x.coach;
      const fit = group ? x.fits[group] : null;
      const st = group ? E.getCoachActionState(state, 'appoint', group, x.id) : null;
      const sever = group && curCoach && !curCoach.interim ? E.getCoachContractInfo(state, curCoach, group).severance : 0;
      const totalCost = Math.round(((x.fee || 0) + sever) * 1000) / 1000;
      return '<article class="cm-card ' + (x.aligned ? 'is-aligned' : '') + '"><div class="cm-top"><span class="cm-glyph" style="background:' + (x.aligned ? '#E7F1EB' : '#EFEBE0') + ';color:' + (x.aligned ? '#1F6B52' : '#14231D') + '">' + esc(c.name.slice(0, 1)) + '</span><div class="cm-title"><h4>' + esc(c.name) + ' <em>' + c.age + ' 岁 · ' + esc(c.origin) + '</em></h4><span>' + esc(c.license) + ' · 综合 <b>' + Math.round(x.quality) + '</b> · 薪资 ' + E.formatMoneyShort(x.wage) + '/半年' + (x.aligned ? '<span class="align-tag is-on">理念一致</span>' : '<span class="align-tag is-off">理念不同</span>') + (x.isAlumni || (c.origin && c.origin.indexOf('退役名宿') >= 0) ? '<span class="align-tag is-on">退役名宿</span>' : '') + '</div>' +
        '<p class="cm-note">' + esc(c.note) + '</p>' +
        '<div class="cm-tags"><span class="style-tag" style="--st:' + D.TACTICS[c.style].color + ';--st-soft:' + D.TACTICS[c.style].soft + '">主打 ' + esc(E.styleName(c.style)) + ' ' + Math.round(c.mastery[c.style] || 0) + '</span><span class="style-tag" style="--st:' + D.TACTICS[c.secondaryStyle].color + ';--st-soft:' + D.TACTICS[c.secondaryStyle].soft + '">副修 ' + esc(E.styleName(c.secondaryStyle)) + ' ' + Math.round(c.mastery[c.secondaryStyle] || 0) + '</span></div>' +
        '<div class="cm-attrs"><span>战术 <b>' + Math.round(c.attrs.tactical) + '</b></span><span>育才 <b>' + Math.round(c.attrs.youthDev) + '</b></span><span>沟通 <b>' + Math.round(c.attrs.communication) + '</b></span><span>体能 <b>' + Math.round(c.attrs.fitness) + '</b></span><span>门将 <b>' + Math.round(c.attrs.gk) + '</b></span></div>' +
        (x.agency ? '<div class="cm-agency">' + icon('briefcase', 12) + ' 经纪公司：<b>' + esc(x.agency.name) + '</b> <em>' + esc(x.agency.type) + '</em>（签约与解约均由经纪公司对接）</div>' : '') +
        (fit ? '<div class="cm-fit ' + (fit.bonus >= 4 ? 'great' : fit.bonus >= 2 ? 'good' : fit.bonus >= 0 ? 'mid' : 'low') + '">对 ' + esc(gDef ? gDef.name : '') + ' 当前球员：适配 <b>' + fit.fit + '%</b> · 预计战力 <b>' + (fit.bonus >= 0 ? '+' : '') + fit.bonus + '</b>' + (fit.fit >= 55 ? ' <em>他的战术很适合这批孩子</em>' : '') + '</div>' : '') +
        '<div class="cm-foot"><span>签字补偿金 <b>' + E.formatMoneyShort(x.fee) + (sever > 0 ? ' + 原主帅解约金 ' + E.formatMoneyShort(sever) : '') + ' · 合计 <b>' + E.formatMoneyShort(totalCost) + (st ? (st.ok ? '<button type="button" class="btn btn-sm btn-dark" data-action="appoint-coach" data-group="' + group + '" data-id="' + x.id + '">任命为主帅' + (st.apCost === 0 ? '（顺势）' : ' · 1 AP') + '</button>' : '<button type="button" class="btn btn-sm btn-disabled" disabled>暂不可任命</button><div class="lock-reason">' + icon('lock', 12) + ' ' + esc(st.reason) + '</div>') : '<button type="button" class="btn btn-sm btn-outline" data-action="open-coach-market" data-group="u15">选择年龄队</button>') + '</div></article>';
    }).join('') : '<div class="empty-block"><p>没有符合筛选条件的教练。可到青训页执行“教练研修营／外派赴欧研修”，或等待每个半年节点刷新教练市场。</p></div>') + '</div>';
    html += '<div class="modal-actions"><span class="foot-note">教练市场每半年刷新；被解雇、合同到期或离任的主帅会回到市场。新任梯队主帅签约 2 年，合同到期不续约将自由身离任、无需违约金，成绩未达合同目标可按绩效条款减免解约金。青训板块每季度首次行动消耗 1 行动点，同板块（含任免/续约主帅）可顺势推进 3—5 次。</span><button type="button" class="btn btn-outline" data-action="close-modal">关闭</button></div>';
    return modalShell('coachMarket', html, { cls: 'modal-wide', closable: true });
  }

  /* 国字号主教练市场：自由名帅 / 国内联赛主帅 / 海外联赛主帅，全部由经纪公司代理 */
  function renderNationalCoachMarketModal() {
    const m = ui.modal || {};
    const ov = E.getNationalCoachOverview(state);
    const team = m.team || 'senior';
    const tf = ov.teams.filter(function (x) { return x.key === team; })[0] || ov.teams[0];
    const filter = m.filter || 'all';
    let list = ov.market.slice();
    if (filter === 'domestic') list = list.filter(function (x) { return x.marketSource === 'domestic'; });
    else if (filter === 'overseas') list = list.filter(function (x) { return x.marketSource === 'overseas'; });
    else if (filter === 'free') list = list.filter(function (x) { return x.marketSource === 'free'; });
    else if (filter === 'alumni') list = list.filter(function (x) { return x.marketSource === 'alumni'; });
    list.sort(function (a, b) { return (b.fits[team].bonus - a.fits[team].bonus) || (b.quality - a.quality); });
    const cur = tf.coach;
    const sev = cur && !cur.interim ? E.getCoachContractInfo(state, cur, team).severance : 0;
    const curSevNoteNt = cur && !cur.interim ? E.coachSeveranceNote(state, cur, team) : '';
    let html = '<div class="eval-head"><div class="eyebrow">NATIONAL COACH MARKET · 国字号主教练市场</div><h2 class="modal-title">为 ' + esc(tf.def.name) + ' 选择主教练</h2><p class="modal-sub">主教练主导战术：新帅上任后，' + esc(tf.def.name) + '的打法自动切换为他的足球理念，足协不能硬改。国字号教练市场汇集<b>自由名帅、国内联赛主帅、海外联赛主帅与退役名宿</b>，所有正式主教练都由经纪公司代理对接；挖角需支付签字补偿金（含海外俱乐部违约金 / 国内俱乐部放行补偿）与原主帅解约金；新任主帅签约 3 年，合同到期不续约将自由身离任、无需违约金，成绩未达合同目标可按绩效条款减免解约金。卡片上直接显示每位候选人对' + esc(tf.def.name) + '当前球员的<b>适配度 % 与预计战力</b>。</p></div>';
    html += '<div class="filter-bar cm-group-pills"><span class="flabel">目标球队</span>' + ov.teams.map(function (t) {
      return '<button type="button" class="filter-pill ' + (team === t.key ? 'active' : '') + '" data-action="national-coach-team" data-team="' + t.key + '">' + esc(t.def.name) + '</button>';
    }).join('') + '</div>';
    if (cur) {
      const curAg = tf.agency;
      const curCtrNt = cur.interim ? null : E.getCoachContractInfo(state, cur, team);
      html += '<div class="cm-current"><span class="cm-cur-tag">现任</span><div><strong>' + esc(cur.name) + (cur.interim ? ' <em>代理教练组</em>' : ' <em>' + esc(cur.origin || '') + '</em>') + '</strong><span>' + (cur.interim ? '代理教练组临时带队，沿用原打法，综合 ' + Math.round(cur.quality) : ('主打「' + esc(tf.tactic.styleName) + '」 · 综合 ' + Math.round(cur.quality) + ' · 适配 ' + tf.tactic.fit + '% · 战力 ' + (tf.tactic.bonus >= 0 ? '+' : '') + tf.tactic.bonus + ' · ' + (curAg ? '经纪公司：' + esc(curAg.name) : '') + (curCtrNt ? ' · 合同至 ' + curCtrNt.untilLabel + '（剩 ' + curCtrNt.yearsLeft + ' 年）' : ''))) + '</span></div>' + (cur.interim ? '' : '<button type="button" class="btn btn-sm btn-outline" data-action="dismiss-national-coach" data-team="' + team + '" title="' + esc(curSevNoteNt) + '">解雇主帅（' + esc(curSevNoteNt) + '）</button><button type="button" class="btn btn-sm btn-outline" data-action="renew-national-coach" data-team="' + team + '" data-years="2">续约 2 年</button>') + '</div>';
    }
    html += '<div class="filter-bar cm-filters"><span class="flabel">教练来源</span>' + [['all', '全部教练'], ['free', '自由名帅'], ['domestic', '国内联赛主帅'], ['overseas', '海外联赛主帅'], ['alumni', '退役名宿']].map(function (f) {
      return '<button type="button" class="filter-pill ' + (filter === f[0] ? 'active' : '') + '" data-action="national-coach-filter" data-filter="' + f[0] + '">' + esc(f[1]) + '</button>';
    }).join('') + '</div>';
    html += '<div class="cm-grid">' + (list.length ? list.map(function (x) {
      const c = x.coach; const fit = x.fits[team];
      const st = E.getNationalCoachActionState(state, 'appoint', team, x.id);
      const totalCost = Math.round(((x.fee || 0) + sev) * 1000) / 1000;
      const srcCls = x.marketSource === 'overseas' ? 'overseas' : x.marketSource === 'domestic' ? 'domestic' : 'free';
      return '<article class="cm-card is-nt ' + (fit.bonus >= 4 ? 'is-aligned' : '') + '"><div class="cm-top"><span class="cm-glyph" style="background:' + (fit.bonus >= 4 ? '#E7F1EB' : '#EFEBE0') + ';color:' + (fit.bonus >= 4 ? '#1F6B52' : '#14231D') + '">' + esc(c.name.slice(0, 1)) + '</span><div class="cm-title"><h4>' + esc(c.name) + ' <em>' + c.age + ' 岁 · ' + esc(c.origin) + '</em></h4><span>' + esc(c.license) + ' · 综合 <b>' + Math.round(x.quality) + '</b> · 薪资 ' + E.formatMoneyShort(x.wage) + '/半年' + srcCls + '">' + esc(x.marketSourceLabel || '自由教练') + '</span></div>' +
        '<p class="cm-note">' + esc(c.note) + '</p>' +
        '<div class="cm-from">' + icon('briefcase', 12) + ' ' + esc(x.fromClub || '自由教练') + '</div>' +
        '<div class="cm-tags"><span class="style-tag" style="--st:' + D.TACTICS[c.style].color + ';--st-soft:' + D.TACTICS[c.style].soft + '">主打 ' + esc(E.styleName(c.style)) + ' ' + Math.round(c.mastery[c.style] || 0) + '</span><span class="style-tag" style="--st:' + D.TACTICS[c.secondaryStyle].color + ';--st-soft:' + D.TACTICS[c.secondaryStyle].soft + '">副修 ' + esc(E.styleName(c.secondaryStyle)) + ' ' + Math.round(c.mastery[c.secondaryStyle] || 0) + '</span></div>' +
        '<div class="cm-attrs"><span>战术 <b>' + Math.round(c.attrs.tactical) + '</b></span><span>育才 <b>' + Math.round(c.attrs.youthDev) + '</b></span><span>沟通 <b>' + Math.round(c.attrs.communication) + '</b></span><span>体能 <b>' + Math.round(c.attrs.fitness) + '</b></span><span>门将 <b>' + Math.round(c.attrs.gk) + '</b></span></div>' +
        (x.agency ? '<div class="cm-agency">' + icon('briefcase', 12) + ' 经纪公司：<b>' + esc(x.agency.name) + '</b> <em>' + esc(x.agency.type) + '</em>（签约由经纪公司对接）</div>' : '') +
        '<div class="cm-fit ' + (fit.bonus >= 4 ? 'great' : fit.bonus >= 2 ? 'good' : fit.bonus >= 0 ? 'mid' : 'low') + '">对 ' + esc(tf.def.name) + ' 当前球员：适配 <b>' + fit.fit + '%</b> · 预计战力 <b>' + (fit.bonus >= 0 ? '+' : '') + fit.bonus + '</b>' + (fit.fit >= 55 ? ' <em>他的战术很适合这批球员</em>' : '') + '</div>' +
        '<div class="cm-foot"><span>签字补偿金 <b>' + E.formatMoneyShort(x.fee) + (sev > 0 ? ' + 原主帅解约金 ' + E.formatMoneyShort(sev) : '') + ' · 合计 <b>' + E.formatMoneyShort(totalCost) + (st.ok ? '<button type="button" class="btn btn-sm btn-dark" data-action="appoint-national-coach" data-team="' + team + '" data-id="' + x.id + '">任命为主帅' + (st.apCost === 0 ? '（顺势）' : ' · 1 AP') + '</button>' : '<button type="button" class="btn btn-sm btn-disabled" disabled>暂不可任命</button><div class="lock-reason">' + icon('lock', 12) + ' ' + esc(st.reason) + '</div>') + '</div></article>';
    }).join('') : '<div class="empty-block"><p>没有符合筛选条件的教练。可切换来源或目标球队查看其他候选人。</p></div>') + '</div>';
    html += '<div class="modal-actions"><span class="foot-note">国字号主教练属“国家队与国字号”板块：每季度首次行动消耗 1 行动点，同板块顺势推进不额外扣点（每季度同一球队最多 2 次任免/续约）。主帅薪资按现实口径计入国家队预算；合同到期未续约自由身离任，成绩未达标可按绩效条款免违约金解约。</span><button type="button" class="btn btn-outline" data-action="close-modal">关闭</button></div>';
    return modalShell('nationalCoachMarket', html, { cls: 'modal-wide', closable: true });
  }

  function renderProcessing() {
    return '<div class="processing"><div class="spinner"></div><h3>正在结算本季度…</h3><p>财政半额结算、政策效果、舆论施压、足球城运营与媒体舆情正在汇总；半年节点还会汇总联赛、国家队与球员新老交替。</p><div class="proc-steps"><span>财政与政策</span><span>舆论与网红</span><span>足球城</span><span>半年节点：联赛与国字号</span></div></div>';
  }

  function renderSavesModal() {
    return modalShell('saves', '<div class="eval-head"><div class="eyebrow">SAVE & LOAD · 手动存档</div><h2 class="modal-title">读取手动存档</h2><p class="modal-sub">选择一个存档位继续游戏；读取后会用该存档覆盖当前自动存档。开始游戏后，可在左侧「存档管理」把进度保存到任意一个存档位（最多 3 个）。</p></div>' +
      '<div class="save-slots-grid modal-slots">' + V.saveSlotCards(null, { canSave: false }) + '</div>' +
      '<div class="modal-actions"><span class="foot-note">共 3 个手动存档位；自动存档会持续保存当前进度；删除手动存档不会影响自动存档。</span><button type="button" class="btn btn-outline" data-action="close-modal">关闭</button></div>', { closable: true, cls: 'modal-wide' });
  }
  function renderConfirmDeleteSlotModal() {
    const slot = (ui.modal && ui.modal.slot) || 1;
    return modalShell('confirmDeleteSlot', '<div class="modal-body"><div class="eyebrow">DELETE SAVE · 删除手动存档</div><h2 class="modal-title">删除存档位 ' + slot + '？</h2><p class="modal-sub">该手动存档会被永久删除，无法恢复；自动存档中的当前进度不受影响。</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">保留存档</button><button type="button" class="btn btn-danger btn-lg" data-action="confirm-delete-slot" data-slot="' + slot + '">确认删除</button></div></div>', { closable: true });
  }
  function renderModal() {
    const root = $('modal-root'); if (!root) return;
    const m = ui.modal;
    if (!m) { root.innerHTML = ''; root.classList.remove('open'); document.body.classList.remove('modal-open'); return; }
    let content = '';
    if (m.type === 'event') content = renderEventModal();
    else if (m.type === 'emails') content = renderEmailsModal();
    else if (m.type === 'startPromises') content = renderStartPromisesModal();
    else if (m.type === 'termPromises') content = renderTermPromisesModal();
    else if (m.type === 'turnReport') content = renderReportModal(m.report);
    else if (m.type === 'tenure') content = renderTenureModal();
    else if (m.type === 'departmentEnd') content = renderDepartmentEndModal();
    else if (m.type === 'electionResult') content = renderElectionResultModal();
    else if (m.type === 'successor') content = renderSuccessorModal();
    else if (m.type === 'comeback') content = renderComebackModal();
    else if (m.type === 'saveTransfer') content = renderSaveTransferModal();
    else if (m.type === 'saves') content = renderSavesModal();
    else if (m.type === 'confirmDeleteSlot') content = renderConfirmDeleteSlotModal();
    else if (m.type === 'confirmCorrupt') content = renderConfirmCorruptModal();
    else if (m.type === 'confirmEnterpriseDeal') content = renderConfirmEnterpriseDealModal();
    else if (m.type === 'final') content = renderFinalModal();
    else if (m.type === 'confirmEnd') content = renderConfirmEnd();
    else if (m.type === 'confirmCity') content = renderConfirmCity();
    else if (m.type === 'coachMarket') content = renderCoachMarketModal();
    else if (m.type === 'nationalCoachMarket') content = renderNationalCoachMarketModal();
    else if (m.type === 'confirmNew') content = modalShell('confirm', '<div class="modal-topline"><span class="src-tag">重新开始</span></div><h2 class="modal-title">放弃当前任期？</h2><p class="modal-sub">当前自动存档与全部任期进度将被清除，此操作无法撤销。</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">保留进度</button><button type="button" class="btn btn-danger btn-lg" data-action="confirm-new-game">确认重新开始</button></div>', { closable: true });
    else if (m.type === 'processing') content = renderProcessing();
    root.innerHTML = content;
    root.classList.add('open');
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    if (ui.modal && ui.modal.type === 'startPromises') return;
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
  function startNewGame(difficulty, profile) {
    state = E.createInitialState(difficulty || 'standard', profile || { name: ui.landingPlayerName, primary: ui.landingPrimary, secondary: ui.landingSecondary });
    ui.tab = 'overview'; ui.policyDomain = 'all'; ui.mediaFilter = 'all'; ui.overseasRegion = 'all'; ui.overseasTier = 'all';
    ui.leagueTier = 'csl'; ui.amateurRegion = 'north'; ui.enterpriseSector = 'all';
    ui.cityDraft = { cityId: null, modelId: null }; ui.citySelected = null; ui.cityPlanning = false;
    ui.coachGroup = null; ui.coachFilter = 'all'; ui.modal = null;
    saveGame(); renderAll();
    if (state.career && !state.career.openingPromiseDone) { ui.modal = { type: 'startPromises', promises: [] }; renderModal(); }
    else openEventModal();
  }
  function resetToLanding() {
    state = null; ui.modal = null; ui.tab = 'overview'; ui.cityDraft = { cityId: null, modelId: null }; ui.citySelected = null; ui.cityPlanning = false; ui.coachGroup = null; ui.coachFilter = 'all'; ui.overseasRegion = 'all'; ui.overseasTier = 'all'; ui.leagueTier = 'csl'; ui.amateurRegion = 'north'; ui.enterpriseSector = 'all';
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
    const _captureLandingName = function () { const inp = $('player-name-input'); if (inp) ui.landingPlayerName = inp.value; };
    if (action === 'landing-difficulty') { _captureLandingName(); ui.landingDifficulty = el.dataset.id; renderLanding(); return; }
    if (action === 'pick-direction') {
      _captureLandingName();
      const kind = el.dataset.kind, id = el.dataset.id;
      if (!id || !D.DIRECTION_MAP || !D.DIRECTION_MAP[id]) return;
      if (kind === 'primary') {
        if (ui.landingSecondary === id) ui.landingSecondary = ui.landingPrimary;
        ui.landingPrimary = id;
      } else if (kind === 'secondary') {
        if (id === ui.landingPrimary) { showToast('次要倾向需与主要倾向不同，可先切换主倾向或选择其他方向', 'info'); return; }
        ui.landingSecondary = (ui.landingSecondary === id) ? null : id;
      }
      renderLanding(); return;
    }
    if (action === 'landing-start') {
      _captureLandingName();
      const name = (ui.landingPlayerName || '').trim().slice(0, 12) || '陈远';
      ui.landingPlayerName = name;
      startNewGame(ui.landingDifficulty, { name: name, primary: ui.landingPrimary || 'grassroots', secondary: ui.landingSecondary || null });
      return;
    }
    if (!state && action !== 'landing-difficulty' && action !== 'pick-direction' && action !== 'landing-start') return;

    switch (action) {
      case 'switch-tab': {
        const tab = el.dataset.tab;
        if (tab && V[tab]) { ui.tab = tab; if (!(ui.modal && ui.modal.type === 'startPromises')) ui.modal = null; renderModal(); renderApp({}); }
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
      case 'set-youth-philosophy': {
        const res = E.setYouthPhilosophy(state, el.dataset.style);
        if (!res.ok) { showToast(res.reason || '无法调整青训理念', 'error'); return; }
        showToast(res.message, res.changed ? 'success' : 'info', 4600);
        afterStateChange({ keepScroll: true }); break;
      }
      case 'set-tech-direction': {
        const res = E.setTechDirection(state, el.dataset.style);
        if (!res.ok) { showToast(res.reason || '无法调整技术体系风格', 'error'); return; }
        showToast(res.message, res.changed ? 'success' : 'info', 5200);
        afterStateChange({ keepScroll: true }); break;
      }
      case 'set-release-tilt': {
        const res = E.setNationalReleaseTilt(state, parseInt(el.dataset.tilt, 10) || 0);
        if (!res.ok) { showToast(res.reason || '无法调整国家队与俱乐部放人平衡', 'error'); break; }
        showToast(res.message, res.unchanged ? 'info' : 'success', 5200);
        afterStateChange({ keepScroll: true }); break;
      }
      case 'open-national-coach-market': {
        ui.modal = { type: 'nationalCoachMarket', team: el.dataset.team || 'senior', filter: 'all' }; renderModal(); break;
      }
      case 'national-coach-team': {
        if (ui.modal && ui.modal.type === 'nationalCoachMarket') { ui.modal.team = el.dataset.team || 'senior'; renderModal(); }
        break;
      }
      case 'national-coach-filter': {
        if (ui.modal && ui.modal.type === 'nationalCoachMarket') { ui.modal.filter = el.dataset.filter || 'all'; renderModal(); }
        break;
      }
      case 'appoint-national-coach': {
        const team = el.dataset.team || (ui.modal && ui.modal.team);
        const res = E.appointNationalCoach(state, team, el.dataset.id);
        if (!res.ok) { showToast(res.reason || '无法任命主教练', 'error', 4600); return; }
        showToast(res.message, 'success', 5600); toastAchievements(res.newAchievements);
        ui.modal = { type: 'nationalCoachMarket', team: team, filter: (ui.modal && ui.modal.filter) || 'all' };
        afterStateChange({ keepScroll: true }); renderModal(); break;
      }
      case 'dismiss-national-coach': {
        const team = el.dataset.team || (ui.modal && ui.modal.team);
        const res = E.dismissNationalCoach(state, team);
        if (!res.ok) { showToast(res.reason || '无法解雇主教练', 'error', 4600); return; }
        showToast(res.message, 'info', 5200); toastAchievements(res.newAchievements);
        if (ui.modal && ui.modal.type === 'nationalCoachMarket') { ui.modal.team = team || ui.modal.team; renderModal(); }
        afterStateChange({ keepScroll: true }); break;
      }
      case 'renew-national-coach': {
        const team = el.dataset.team || (ui.modal && ui.modal.team);
        const res = E.renewNationalCoach(state, team, parseInt(el.dataset.years, 10) || 2);
        if (!res.ok) { showToast(res.reason || '无法完成续约', 'error', 4600); return; }
        showToast(res.message, 'success', 5200); toastAchievements(res.newAchievements);
        if (ui.modal && ui.modal.type === 'nationalCoachMarket') { ui.modal.team = team || ui.modal.team; renderModal(); }
        afterStateChange({ keepScroll: true }); break;
      }
      case 'open-coach-market': {
        ui.coachGroup = el.dataset.group || 'u15'; ui.coachFilter = 'all';
        ui.modal = { type: 'coachMarket', group: ui.coachGroup }; renderModal(); break;
      }
      case 'coach-market-group': {
        ui.coachGroup = el.dataset.group || 'u15';
        if (ui.modal && ui.modal.type === 'coachMarket') { ui.modal.group = ui.coachGroup; renderModal(); }
        break;
      }
      case 'coach-filter': {
        ui.coachFilter = el.dataset.filter || 'all'; renderModal(); break;
      }
      case 'appoint-coach': {
        const res = E.appointAgeCoach(state, el.dataset.group || (ui.modal && ui.modal.group), el.dataset.id);
        if (!res.ok) { showToast(res.reason || '无法任命主教练', 'error'); return; }
        showToast(res.message, 'success', 5600); toastAchievements(res.newAchievements);
        ui.modal = { type: 'coachMarket', group: el.dataset.group || (ui.modal && ui.modal.group) };
        afterStateChange({ keepScroll: true }); renderModal(); break;
      }
      case 'dismiss-coach': {
        const grp = el.dataset.group || (ui.modal && ui.modal.group);
        const res = E.dismissAgeCoach(state, grp);
        if (!res.ok) { showToast(res.reason || '无法解雇主教练', 'error'); return; }
        showToast(res.message, 'info', 5200); toastAchievements(res.newAchievements);
        if (ui.modal && ui.modal.type === 'coachMarket') { ui.modal.group = grp || ui.modal.group; renderModal(); }
        afterStateChange({ keepScroll: true }); break;
      }
      case 'renew-age-coach': {
        const grp = el.dataset.group || (ui.modal && ui.modal.group);
        const res = E.renewAgeCoach(state, grp, parseInt(el.dataset.years, 10) || 2);
        if (!res.ok) { showToast(res.reason || '无法完成续约', 'error', 4600); return; }
        showToast(res.message, 'success', 5200); toastAchievements(res.newAchievements);
        if (ui.modal && ui.modal.type === 'coachMarket') { ui.modal.group = grp || ui.modal.group; renderModal(); }
        afterStateChange({ keepScroll: true }); break;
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
      case 'open-emails': { ui.modal = { type: 'emails' }; renderModal(); break; }
      case 'reply-email': {
        const res = E.replyPrivateEmail(state, el.dataset.id, parseInt(el.dataset.index, 10));
        if (!res.ok) { showToast(res.reason || '无法回复这封邮件', 'error'); return; }
        saveGame(); renderApp({ keepScroll: true }); ui.modal = { type: 'emails', result: res }; renderModal(); break;
      }
      case 'email-continue': { ui.modal = { type: 'emails' }; renderModal(); break; }
      case 'compose-email': {
        const res = E.sendPrivateEmail(state, el.dataset.kind, el.dataset.target || '');
        if (!res.ok) { showToast(res.reason || '暂时无法发送', 'error'); return; }
        showToast(res.message, 'success', 4800);
        saveGame(); renderApp({ keepScroll: true }); if (ui.modal && ui.modal.type === 'emails') renderModal(); break;
      }
      case 'request-end-turn': {
        if (state.gameOver) { ui.modal = { type: 'final' }; renderModal(); return; }
        if (state.events.pending.length) { openEventModal(); return; }
        ui.modal = { type: 'confirmEnd' }; renderModal(); break;
      }
      case 'end-turn': { closeModal(); runEndTurn(); break; }
      case 'buy-policy': {
        const res = E.buyPolicy(state, el.dataset.id);
        if (!res.ok) {
          if (res.attempted) {
            showToast(res.message, 'error', 7200);
            window.setTimeout(function () { showToast('可重新点击「重新部署 · 继续推进」：下一套方案为「' + res.nextPlanName + '」，预计成功率约 ' + res.chancePct + '%', 'info', 5600); }, 420);
            afterStateChange({ keepScroll: true });
          } else showToast(res.reason || '无法实施该政策', 'error');
          return;
        }
        showToast(res.message + ' · 采用计划：' + res.planName + ' · 资金 -' + res.cost + ' 亿 · 行动点 -' + res.levelData.ap, 'success', 5200);
        if (res.backlash && res.backlash.length) window.setTimeout(function () { showToast('派系施压：' + res.backlash.map(function (b) { return b.factionName; }).join('、') + '发动官媒与自媒体施压，请到“舆情监督”查看', 'error', 5600); }, 520);
        toastAchievements(res.newAchievements); afterStateChange({ keepScroll: true }); break;
      }
      case 'do-action': {
        const res = E.performAction(state, el.dataset.id);
        if (!res.ok) { showToast(res.reason || '无法执行该行动', 'error'); return; }
        showToast(res.message, 'success', 4800);
        if (res.backlash && res.backlash.length) window.setTimeout(function () { showToast('派系施压：' + res.backlash.map(function (b) { return b.factionName; }).join('、') + '发动官媒与自媒体施压', 'error', 5600); }, 520);
        toastAchievements(res.newAchievements); afterStateChange({ keepScroll: true }); break;
      }
      case 'local-fa-pilot': {
        const res = E.runLocalFAPilot(state, el.dataset.fa);
        if (!res.ok) { showToast(res.reason || '无法开展共建试点', 'error'); return; }
        showToast(res.message, 'success', 5600);
        toastAchievements(res.newAchievements); afterStateChange({ keepScroll: true }); break;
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
        if (res.backlash && res.backlash.length) window.setTimeout(function () { showToast('派系施压：' + res.backlash.map(function (b) { return b.factionName; }).join('、') + '发动官媒与自媒体施压', 'error', 5600); }, 560);
        toastAchievements(res.newAchievements);
        break;
      }
      case 'corrupt': {
        const kind = el.dataset.kind;
        const st = E.getCorruptionActState(state, kind);
        if (!st.ok) { showToast(st.reason || '当前无法这样做', 'error'); return; }
        ui.modal = { type: 'confirmCorrupt', kind: kind }; renderModal(); break;
      }
      case 'corrupt-temptation': {
        const kind = el.dataset.kind || (ui.modal && ui.modal.kind);
        ui.modal = { type: 'confirmCorrupt', kind: kind, stage: 'temptation' }; renderModal(); break;
      }
      case 'confirm-corrupt-clean': {
        const kind = el.dataset.kind || (ui.modal && ui.modal.kind);
        const res = E.commitCleanCooperation(state, kind);
        if (!res.ok) { showToast(res.reason || '无法执行该操作', 'error'); return; }
        ui.modal = null; renderModal();
        afterStateChange({ keepScroll: true });
        showToast(res.message || '已签署公开合作协议', 'success', 6200);
        break;
      }
      case 'confirm-corrupt': {
        const kind = el.dataset.kind || (ui.modal && ui.modal.kind);
        const res = E.commitCorruption(state, kind);
        if (!res.ok) { showToast(res.reason || '无法执行该操作', 'error'); return; }
        ui.modal = null; renderModal();
        afterStateChange({ keepScroll: true });
        showToast(res.message || '已接受社会资源合作支持', 'success', 6000);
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
        // 不直接续任：先打开“新任期承诺”选择界面，让玩家重新选择 2 项承诺（可改选其他承诺）
        ui.modal = { type: 'termPromises', promises: [] };
        renderModal(); break;
      }
      case 'toggle-term-promise': {
        const id = el.dataset.id;
        if (!ui.modal || ui.modal.type !== 'termPromises') return;
        let ps = (ui.modal.promises || []).slice();
        if (ps.indexOf(id) >= 0) ps = ps.filter(function (x) { return x !== id; });
        else if (ps.length >= 2) { showToast('最多选择 2 项新任期承诺，请先取消一项', 'info'); return; }
        else ps.push(id);
        ui.modal.promises = ps; renderModal(); break;
      }
      case 'confirm-term-promises': {
        const ps = (ui.modal && ui.modal.promises) || [];
        const res = E.continuePresident(state, ps);
        if (!res.ok) { showToast(res.reason || '请选择 2 项新任期承诺（至少 1 项成绩承诺）', 'error', 4600); return; }
        ui.modal = null; saveGame(); renderModal(); renderApp({});
        showToast((res.message || '考核通过，继续连任') + ' · 新任期承诺：' + (res.promises || []).map(function (p) { return p.title; }).join('、'), 'gold', 5200);
        openEventModal(); break;
      }
      case 'open-successor': { ui.modal = { type: 'successor' }; renderModal(); break; }
      case 'open-successor-comeback': { ui.modal = { type: 'comeback', promises: [] }; renderModal(); break; }
      case 'toggle-comeback-promise': {
        const id = el.dataset.id;
        if (!ui.modal || ui.modal.type !== 'comeback') return;
        let ps = (ui.modal.promises || []).slice();
        if (ps.indexOf(id) >= 0) ps = ps.filter(function (x) { return x !== id; });
        else if (ps.length >= 2) { showToast('最多选择 2 项补选承诺，请先取消一项', 'info'); return; }
        else ps.push(id);
        ui.modal.promises = ps; renderModal(); break;
      }
      case 'run-successor-comeback': {
        const ps = (ui.modal && ui.modal.promises) || [];
        const res = E.runSuccessorComeback(state, ps);
        if (!res.ok) { showToast(res.reason || '无法提交补选', 'error', 4200); return; }
        if (res.win) {
          ui.modal = null; saveGame(); renderApp({}); renderModal();
          showToast(res.message, 'gold', 5600);
          if (state.events && state.events.pending && state.events.pending.length) openEventModal();
        } else {
          saveGame(); ui.modal = { type: 'comeback', promises: ps, lastResult: res }; renderModal();
          showToast(res.message, 'error', 5600);
        }
        break;
      }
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
      case 'toggle-start-promise': {
        const id = el.dataset.id;
        if (!ui.modal || ui.modal.type !== 'startPromises') return;
        let ps = (ui.modal.promises || []).slice();
        if (ps.indexOf(id) >= 0) ps = ps.filter(function (x) { return x !== id; });
        else if (ps.length >= 2) { showToast('最多选择 2 项就任承诺，请先取消一项', 'info'); return; }
        else ps.push(id);
        ui.modal.promises = ps; renderModal(); break;
      }
      case 'accept-start-promises': {
        const ps = (ui.modal && ui.modal.promises) || [];
        const res = E.setStartPromises(state, ps);
        if (!res.ok) { showToast(res.reason || '请选择 2 项就任承诺（至少 1 项成绩承诺）', 'error', 4200); return; }
        saveGame(); ui.modal = null; renderModal(); renderApp({ keepScroll: true });
        showToast(res.message, 'gold', 4600);
        openEventModal(); break;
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
      case 'city-select': { ui.citySelected = el.dataset.key; renderApp({ keepScroll: true }); break; }
      case 'open-city-planning': { ui.cityPlanning = true; ui.cityDraft = { cityId: null, modelId: null }; renderApp({ keepScroll: true }); break; }
      case 'close-city-planning': { ui.cityPlanning = false; ui.cityDraft = { cityId: null, modelId: null }; renderApp({ keepScroll: true }); break; }
      case 'city-pick': { ui.cityDraft.cityId = el.dataset.id; renderApp({ keepScroll: true }); break; }
      case 'model-pick': { ui.cityDraft.modelId = el.dataset.id; renderApp({ keepScroll: true }); break; }
      case 'request-city-start': {
        if (!ui.cityDraft.cityId || !ui.cityDraft.modelId) { showToast('请先选择城市与项目定位', 'error'); return; }
        const chk = E.getCityStartState(state, ui.cityDraft.cityId, ui.cityDraft.modelId);
        if (!chk.ok) { showToast(chk.reason || '当前无法立项', 'error', 4800); return; }
        ui.modal = { type: 'confirmCity' }; renderModal(); break;
      }
      case 'city-start-go': {
        const res = E.startCityPlanning(state, ui.cityDraft.cityId, ui.cityDraft.modelId);
        if (!res.ok) { showToast(res.reason || '无法启动项目', 'error'); return; }
        ui.modal = null; showToast(res.message, 'success', 4600); toastAchievements(res.newAchievements);
        ui.cityPlanning = false; ui.cityDraft = { cityId: null, modelId: null }; ui.citySelected = res.cityKey || null;
        afterStateChange({ keepScroll: true }); renderModal(); break;
      }
      case 'city-break-ground': {
        const res = E.breakGroundCity(state, el.dataset.id || null);
        if (!res.ok) { showToast(res.reason || '无法开工', 'error'); return; }
        showToast(res.message, 'success'); toastAchievements(res.newAchievements); afterStateChange({ keepScroll: true }); break;
      }
      case 'save-game': { saveGame(); showToast('进度已保存到本地浏览器', 'success'); break; }
      case 'open-saves': { ui.modal = { type: 'saves' }; renderModal(); break; }
      case 'save-slot': {
        if (!state) { showToast('当前没有进行中的游戏', 'error'); return; }
        const slot = parseInt(el.dataset.slot, 10) || 1;
        const sres = saveManualSlot(slot);
        if (!sres.ok) { showToast(sres.reason || '保存失败', 'error', 4800); return; }
        const sp = E.periodInfo(state.turn, state.quarter || 0);
        showToast('已保存到存档位 ' + slot + '（' + sp.label + '）', 'success', 3200);
        if (ui.tab === 'saves') renderApp({ keepScroll: true });
        if (ui.modal) renderModal();
        break;
      }
      case 'load-slot': {
        const slot = parseInt(el.dataset.slot, 10) || 1;
        const lres = restoreManualSlot(slot);
        if (!lres.ok) { showToast(lres.reason || '读取存档失败', 'error', 4600); return; }
        state = lres.state;
        ui.modal = null; ui.tab = 'overview'; ui.citySelected = null; ui.cityPlanning = false; ui.cityDraft = { cityId: null, modelId: null };
        saveGame();
        renderModal(); renderAll(); window.scrollTo(0, 0);
        const lp = E.periodInfo(state.turn, state.quarter || 0);
        showToast('已读取存档位 ' + slot + '：' + lp.label + '，继续游戏', 'success', 4200);
        if (state && !state.gameOver && state.career && state.career.status === 'president' && !state.career.openingPromiseDone) { ui.modal = { type: 'startPromises', promises: [] }; renderModal(); }
        break;
      }
      case 'delete-slot': {
        const slot = parseInt(el.dataset.slot, 10) || 1;
        ui.modal = { type: 'confirmDeleteSlot', slot: slot }; renderModal(); break;
      }
      case 'confirm-delete-slot': {
        const slot = parseInt(el.dataset.slot, 10) || ((ui.modal && ui.modal.slot) || 1);
        removeManualSlot(slot);
        showToast('已删除存档位 ' + slot, 'info', 2800);
        if (!state) { ui.modal = { type: 'saves' }; renderModal(); renderLanding(); }
        else { ui.modal = null; renderModal(); if (ui.tab === 'saves') renderApp({ keepScroll: true }); }
        break;
      }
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
          const p = E.periodInfo(state.turn, state.quarter || 0);
          const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = '中国足球改革模拟器-存档-' + p.year + '-' + p.short + '.json';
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
          if (state && !state.gameOver && state.career && state.career.status === 'president' && !state.career.openingPromiseDone) { ui.modal = { type: 'startPromises', promises: [] }; renderModal(); }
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
      if (ev.key === 'Escape' && ui.modal && ['confirmEnd', 'confirmCity', 'confirmNew', 'confirmCorrupt', 'confirmEnterpriseDeal', 'final', 'saveTransfer', 'saves', 'confirmDeleteSlot', 'emails'].indexOf(ui.modal.type) >= 0) closeModal();
    });
    renderAll();
    if (state && state.gameOver) { /* 保留结束状态，由玩家点击“查看任期评价” */ }
    else if (state && state.career && state.career.status === 'president' && !state.career.openingPromiseDone && !(state.turn > 0)) {
      // 旧存档 / 新开局尚未确认就任承诺：先公布承诺（必须含 1 项成绩承诺）
      ui.modal = { type: 'startPromises', promises: [] }; renderModal();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
