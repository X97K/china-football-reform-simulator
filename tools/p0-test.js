/* P0 扩展与退役名宿测试：node tools/p0-test.js */
const path = require('path');
const root = path.join(__dirname, '..');
global.window = global;
require(path.join(root, 'js/data.js'));
require(path.join(root, 'js/data-ext.js'));
const E = require(path.join(root, 'js/engine.js'));
const D = global.CFR_DATA;
global.CFR_ENGINE = E;
require(path.join(root, 'js/ui-kit.js'));
require(path.join(root, 'js/views.js'));
const V = global.CFR_VIEWS;
let fails = 0;
function ok(c, m) { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok:', m); }
function resAll(s) { let g = 0; while (s.events && s.events.pending.length && g++ < 30) { const r = E.resolveEventChoice(s, 0); if (!r || !r.ok) s.events.pending.shift(); } }
function fresh(diff) { const s = E.createInitialState(diff || 'standard'); try { E.setStartPromises(s, ['result_senior', 'clean_fa']); } catch (e) {} resAll(s); return s; }
function advanceQuarters(s, n) { const reps = []; for (let i = 0; i < n; i++) { resAll(s); const r = E.advanceTurn(s); reps.push(r); if (!r) break; resAll(s); } return reps; }
function buyOk(s, id) {
  for (let _i = 0; _i < 30; _i++) {
    s.ap = Math.max(s.ap || 0, 9); s.funds = Math.max(s.funds || 0, 300);
    const _r = E.buyPolicy(s, id);
    if (_r.ok) return _r;
    if (!_r.attempted) return _r;
  }
  return { ok: false };
}
const clean = h => h.indexOf('undefined') < 0 && h.indexOf('NaN') < 0 && h.indexOf('{ent}') < 0 && h.indexOf('{agency}') < 0 && h.indexOf('{vice}') < 0;

// 1) 行动点：基础 5 点、新板块与连动、治理能力≥65 额外 +1
const s1 = fresh();
ok(s1.ap === 5 && s1.maxAp === 5, '初始行动点 5/5');
ok(E.getActionState(s1, 'club_license_audit').cat === 'clubs' && E.getActionState(s1, 'women_league_support').cat === 'women' && E.getActionState(s1, 'referee_pro').cat === 'law' && E.getActionState(s1, 'integrity_declare').cat === 'law' && E.getActionState(s1, 'alumni_support').cat === 'youth', '新行动分类：clubs / women / law / youth');
s1.funds = 100; s1.ap = 5;
const stA = E.getActionState(s1, 'club_license_audit');
const rA = E.performAction(s1, 'club_license_audit');
ok(stA.ok && rA.ok && stA.apCost === 1 && s1.ap === 4, 'clubs 板块首项行动消耗 1 AP');
const stB = E.getActionState(s1, 'transfer_window_reform');
ok(stB.ok && stB.apCost === 0, 'clubs 板块第二项行动连动 0 AP: ' + stB.apCost);
const rB = E.performAction(s1, 'transfer_window_reform');
ok(rB.ok && s1.ap === 4 && s1.transfers.tms, '连动执行成功且不扣 AP，转会备案生效');
const sBonus = fresh();
Object.assign(sBonus.law.congress, { legitimacy: 95, support: 90, sessions: 10 });
Object.assign(sBonus.law.localAssociations, { reform: 90, relation: 85 });
sBonus.law.leagueCompany.established = true; sBonus.law.union.established = true; sBonus.law.union.collectiveAgreement = true; sBonus.law.discipline.independent = true; sBonus.law.arbitration.independent = true;
sBonus.policies.governance_reform = 3; sBonus.policies.anti_corruption = 3;
E.refreshLawState(sBonus);
ok(sBonus.law.capacity >= 65 && sBonus.maxAp === 6, '治理能力≥65 后行动点上限升至 6（capacity=' + sBonus.law.capacity + '）');
advanceQuarters(sBonus, 1);
ok(sBonus.ap === 6, '下一季度按 6 点恢复行动点');
ok(E.getActionState(s1, 'women_youth_centers').cat === 'women' && E.getActionState(s1, 'integrity_audit').cat === 'law', '新行动分类映射完整');

// 2) 俱乐部经营与财务
const s2 = fresh();
const cf0 = E.getClubFinanceOverview(s2);
ok(cf0.csl.length === 16 && cf0.list.length >= 60 && cf0.totals.revenue > 0 && cf0.totals.debt > 0 && cf0.totals.avgWageRatio > 0 && cf0.totals.compliant >= 0, '俱乐部财务初始账本生成：' + cf0.list.length + ' 家，营收 ' + cf0.totals.revenue + ' 亿，债务 ' + cf0.totals.debt + ' 亿');
ok(cf0.csl.every(c => ['pass', 'warning', 'review', 'fail'].indexOf(c.license) >= 0 && c.wageCapCompliance != null), '中超俱乐部准入与合规字段完整');
s2.funds = 100; s2.ap = 5;
const debtBefore = cf0.totals.debt;
const rLic = E.performAction(s2, 'club_license_audit');
const cf2a = E.getClubFinanceOverview(s2);
ok(rLic.ok && cf2a.totals.debt < debtBefore, '俱乐部准入清欠行动压降总债务：' + debtBefore + ' -> ' + cf2a.totals.debt);
const funds2a = s2.funds;
const rFin = E.performAction(s2, 'club_finance_audit');
ok(rFin.ok && s2.clubFinance.lastAuditTurn === s2.turn && s2.funds >= funds2a - 1.1, '财务公平与工资帽审查执行并记录审计（资金 ' + funds2a + ' -> ' + s2.funds + '）');
const rTrain = E.performAction(s2, 'training_compensation');
ok(rTrain.ok && s2.transfers.compensation, '青训补偿与联合机制落实生效');
const reps2 = advanceQuarters(s2, 2);
const repHalf2 = reps2[1];
ok(repHalf2 && repHalf2.clubs && repHalf2.clubs.totalRevenue > 0 && repHalf2.clubs.clubCount >= 60, '半年结算生成俱乐部财务报告');
ok(E.getClubFinanceOverview(s2).history.length >= 1, '俱乐部财务大事记记录');

// 3) 转会与合同市场
const s3 = fresh();
const tr0 = E.getTransferOverview(s3);
ok(tr0.players.length >= 16 && tr0.players.every(p => p.contractStages >= 1 && p.wage > 0 && p.value > 0 && p.releaseClause > 0), '球员合同/年薪/身价/违约金初始化完整（' + tr0.players.length + ' 人）');
ok(s3.players.some(p => p.clubId), '中超球员已关联俱乐部 id');
s3.funds = 150; s3.ap = 5;
E.performAction(s3, 'transfer_window_reform');
E.performAction(s3, 'training_compensation');
ok(s3.transfers.tms && s3.transfers.compensation, 'TMS 式合同备案与青训补偿均启用');
const stages0 = s3.players.map(p => p.contractStages);
const reps3 = advanceQuarters(s3, 8);
ok(s3.transfers.windows >= 4, '8 个季度完成 ' + s3.transfers.windows + ' 个转会窗');
ok(reps3.some(r => r && r.transfers), '半年报告包含转会窗结算');
const tr3 = E.getTransferOverview(s3);
const types3 = {}; tr3.history.forEach(h => { types3[h.type] = (types3[h.type] || 0) + 1; });
ok(tr3.history.length >= 2, '转会市场产生真实流动记录：' + JSON.stringify(types3));
ok(s3.players.some((p, i) => false) === false && s3.players.every(p => typeof p.contractStages === 'number' && p.contractStages >= 1), '结算后球员合同阶段有效');
ok(s3.players.concat(s3.overseas.legion).every(p => p.contractStages >= 1 && p.value > 0), '国内与留洋球员合同字段均有效');
ok(s3.news.some(n => n.tag === '转会'), '转会相关新闻生成');
// 旧存档/新球员合同补齐
const s3b = E.createInitialState('standard');
delete s3b.transfers; s3b.players.forEach(p => { delete p.contractStages; delete p.wage; delete p.value; delete p.releaseClause; });
E.ensureP0States(s3b);
ok(s3b.players.every(p => typeof p.contractStages === 'number' && p.value > 0), 'ensureP0States 为旧球员补齐合同字段');

// 4) 女足联赛与女足青训
const s4 = fresh();
const w0 = E.getWomenOverview(s4);
ok(w0.clubs.length === 12 && w0.players.length === 24 && w0.youth.prospects.length === 8 && w0.youth.centers === 4, '女足初始体系：12 支女超、24 名球员、8 名苗子、4 个青训中心');
ok(w0.stats.womenStrength === 58 && w0.stats.avgStrength > 55, '女足国家队实力与女超均强合理：' + w0.stats.avgStrength);
ok(!E.getActionState(s4, 'women_overseas').ok && /女足振兴/.test(E.getActionState(s4, 'women_overseas').reason), '女足留洋需先实施女足振兴计划 Lv.1');
s4.funds = 200; s4.ap = 5;
const rW1 = E.performAction(s4, 'women_league_support');
ok(rW1.ok && s4.women.actions.league, '女足联赛扶持行动生效');
const rW2 = E.performAction(s4, 'women_youth_centers');
ok(rW2.ok && s4.women.youth.centers === 6 && s4.women.youth.prospects.length >= 9, '女足青训中心扩容至 6 个并新增苗子');
let pW = null;
for (let _i = 0; _i < 20 && !pW; _i++) {
  s4.funds = 200; s4.ap = 5;
  const _r = E.buyPolicy(s4, 'women_football');
  if (_r.ok) pW = _r;
}
ok(pW && pW.ok, '购买女足振兴计划 Lv.1');
s4.ap = 5; s4.funds = 200; s4.flags.categoryUsage = {};
const stWO = E.getActionState(s4, 'women_overseas');
ok(stWO.ok, '女足振兴 Lv.1 解锁女足留洋：' + stWO.reason);
const rW3 = E.performAction(s4, 'women_overseas');
ok(rW3.ok && s4.women.actions.overseas && s4.women.overseas.length > 0, '女足留洋计划执行（留洋 ' + s4.women.overseas.length + ' 人）');
s4.flags.categoryUsage = {}; s4.ap = 5;
const rW4 = E.performAction(s4, 'women_club_standard');
ok(rW4.ok && s4.women.actions.clubStandard, '女足俱乐部薪酬准入执行');
const reps4 = advanceQuarters(s4, 4);
const w4 = E.getWomenOverview(s4);
ok(w4.history.length >= 1 && w4.history[0].champion && w4.clubs.every(c => c.played > 0), '女超完成赛季并产生冠军：' + (w4.history[0] && w4.history[0].champion));
ok(w4.stats.womenStrength > 58, '女足投入后实力上升：58 -> ' + w4.stats.womenStrength);
ok(reps4.some(r => r && r.women && r.women.champion), '半年报告包含女足冠军与金靴');
// 躺平女足会相对下滑
const s4b = fresh();
advanceQuarters(s4b, 8);
const w4b = E.getWomenOverview(s4b);
console.log('womenStrength after 2 years no investment:', w4b.stats.womenStrength);
ok(w4b.stats.womenStrength <= 58, '不投入女足时国家队实力不会凭空上涨');

// 5) 裁判与技术官员
const s5 = fresh();
const ref0 = E.getRefereeOverview(s5);
ok(ref0.pool.length === 20 && ref0.stats.intlCount === 3 && ref0.stats.proCount === 2 && ref0.stats.varCoverage === 10, '裁判池初始化：20 人、3 国际级、2 职业、VAR 10%');
s5.funds = 200; s5.ap = 5;
const rR1 = E.performAction(s5, 'referee_pro');
const ref1 = E.getRefereeOverview(s5);
ok(rR1.ok && ref1.stats.proCount > ref0.stats.proCount, '裁判职业合同行动提升职业裁判人数：' + ref0.stats.proCount + ' -> ' + ref1.stats.proCount);
const rR2 = E.performAction(s5, 'referee_var');
const ref2 = E.getRefereeOverview(s5);
ok(rR2.ok && ref2.stats.varCoverage === 100, 'VAR 全覆盖行动生效');
const rR3 = E.performAction(s5, 'referee_review');
ok(rR3.ok && ref2.stats.reviewTransparency || s5.referees.reviewTransparency, '裁判评议与追责行动生效');
advanceQuarters(s5, 2);
const ref3 = E.getRefereeOverview(s5);
ok(ref3.lastReport && ref3.lastReport.majorErrors >= 0 && ref3.lastReport.avgAccuracy > 0, '裁判半年结算：重大错漏判 ' + (ref3.lastReport && ref3.lastReport.majorErrors) + '，准确率 ' + (ref3.lastReport && ref3.lastReport.avgAccuracy));
const s5c = fresh(); s5c.ap = 5; s5c.funds = 100;
const crRef = E.commitCorruption(s5c, 'referee_deal');
ok(crRef.ok && s5c.referees.scandals >= 1, '操纵裁判腐败会记入裁判丑闻线索');

// 6) 治理法治与预防廉政
const s6 = fresh();
const lo0 = E.getLawOverview(s6);
ok(lo0.state.capacity > 20 && lo0.state.ruleOfLaw > 20 && lo0.compliance.score === 25 && lo0.checklist.every(c => !c.done), '治理法治与合规初始状态（合规指数 25）');
s6.funds = 300; s6.ap = 5;
const dec = E.performAction(s6, 'integrity_declare');
ok(dec.ok && s6.law.compliance.conflictDeclare && s6.law.compliance.score > 25, '利益冲突申报与亲属回避建立，合规指数上升');
ok(!E.getActionState(s6, 'integrity_declare').ok && /已经建立/.test(E.getActionState(s6, 'integrity_declare').reason), '同一合规制度不可重复建立');
s6.flags.categoryUsage = {}; s6.ap = 5; s6.funds = 300;
const gift = E.performAction(s6, 'integrity_gift');
const audit = E.performAction(s6, 'integrity_audit');
const whistle = E.performAction(s6, 'integrity_whistle');
ok(gift.ok && audit.ok && whistle.ok && s6.law.compliance.giftRegister && s6.law.compliance.auditPublic && s6.law.compliance.whistleblower, '礼品登记、审计公开与举报核查全部建立');
ok(E.getLawOverview(s6).compliance.score >= 70, '合规指数显著提升：' + E.getLawOverview(s6).compliance.score);
// 合规提高被调查概率
const s6a = fresh(), s6b = fresh();
s6a.ap = 5; s6a.funds = 100; s6b.ap = 5; s6b.funds = 100;
E.performAction(s6b, 'integrity_audit'); E.performAction(s6b, 'integrity_whistle'); E.performAction(s6b, 'integrity_declare'); E.performAction(s6b, 'integrity_gift');
E.commitCorruption(s6a, 'kickback'); E.commitCorruption(s6b, 'kickback');
const pA = E.getCorruptionRisk(s6a).chancePct, pB = E.getCorruptionRisk(s6b).chancePct;
console.log('corruption chance no compliance vs compliance:', pA, pB);
ok(pB > pA, '审计公开+举报核查提高腐败被调查概率：' + pA + '% -> ' + pB + '%');
// 治理行动
const s6c = fresh(); s6c.funds = 300; s6c.ap = 5;
ok(buyOk(s6c, 'governance_reform').ok, '购买足协治理现代化 Lv.1');
s6c.ap = 5;
ok(E.performAction(s6c, 'member_congress').ok && s6c.law.congress.sessions === 1, '召开会员代表大会');
ok(E.performAction(s6c, 'league_company').ok && s6c.law.leagueCompany.established, '推进职业联盟/中超公司成立');
ok(E.performAction(s6c, 'independent_discipline').ok && s6c.law.discipline.independent && s6c.law.arbitration.independent, '独立纪律与仲裁委员会成立');
s6c.ap = 5; s6c.flags.categoryUsage = {}; s6c.flags.actionUsage = {};
ok(E.performAction(s6c, 'union_talks').ok && s6c.law.union.established, '球员工会成立');
s6c.ap = 5; s6c.flags.categoryUsage = {}; s6c.flags.actionUsage = {};
ok(E.performAction(s6c, 'union_talks').ok && s6c.law.union.collectiveAgreement, '集体协议签署');
s6c.flags.actionUsage = {}; s6c.flags.categoryUsage = {};
ok(!E.getActionState(s6c, 'union_talks').ok && /已经建立/.test(E.getActionState(s6c, 'union_talks').reason), '工会与集体协议均建立后不可重复');
s6c.ap = 5; s6c.flags.categoryUsage = {}; s6c.flags.actionUsage = {};
ok(E.performAction(s6c, 'local_fa_reform').ok && s6c.law.localAssociations.reform > 40, '地方足协改革推进');
// 政策 Lv2/Lv3 自动落地管办分离、独立纪律仲裁
const s6d = fresh(); s6d.funds = 300;
buyOk(s6d, 'governance_reform'); buyOk(s6d, 'governance_reform');
ok(s6d.law.leagueCompany.established, '治理现代化 Lv.2 自动落地管办分离与职业联盟');
buyOk(s6d, 'governance_reform');
ok(s6d.law.discipline.independent && s6d.law.arbitration.independent, '治理现代化 Lv.3 自动落地独立纪律与仲裁');
console.log('governance lv3:', { capacity: s6d.law.capacity, ruleOfLaw: s6d.law.ruleOfLaw, maxAp: s6d.maxAp });

// 7) 退役球员第二职业
const paths = ['fa_official', 'head_coach', 'youth_coach', 'influencer', 'mcn_ambassador', 'gambling_ambassador', 'enterprise_rep', 'agency_rep'];
const s7 = fresh();
const entRelBefore = {}; D.ENTERPRISES.forEach(e => { entRelBefore[e.id] = s7.enterprises.items[e.id].relation; });
let entRepId = null;
paths.forEach(function (path, i) {
  const p = { id: 'tp' + i, name: '测试名宿' + i, age: 35, pos: '中场', ovr: 72, potential: 78, style: 'possession', discipline: path === 'gambling_ambassador' ? 40 : 68, fame: 48, status: '本土', agentId: i % 2 ? 'jinyuan' : null };
  const rec = { id: 'tr' + i, name: p.name, age: p.age, pos: p.pos, ovr: p.ovr, potential: p.potential, style: p.style, club: '上海潮汐', status: '本土', kind: 'senior', reason: 'age', season: 2026, turn: s7.turn, quarter: 0, year: 2026, quarterLabel: '2026Q1', note: '' };
  s7.retiredPlayers.unshift(rec);
  const c = E.assignRetiredCareer(s7, p, rec, { forcePath: path });
  ok(c && c.path === path && rec.career && rec.career.name, '第二职业分配：' + path + ' -> ' + (c && c.name));
  if (path === 'head_coach') ok(s7.youth.coachMarket.some(x => x.coachId === 'c_alum_' + rec.id) && s7.national.coachMarket.some(x => x.coachId === 'c_alum_' + rec.id), '主教练名宿进入青训与国字号教练市场');
  if (path === 'youth_coach') ok(s7.youth.coachMarket.some(x => x.coachId === 'c_alum_' + rec.id) && !s7.national.coachMarket.some(x => x.coachId === 'c_alum_' + rec.id), '青训教练名宿进入青训教练市场');
  if (path === 'influencer') ok(s7.influencers.dynamic.some(x => x.id === 'inf_alum_' + rec.id) && E.getInfluencerOverview(s7).roster.some(x => x.id === 'inf_alum_' + rec.id), '足球网红名宿加入动态网红阵容');
  if (path === 'enterprise_rep') { entRepId = c.entityId; ok(!!c.entityId && s7.enterprises.items[c.entityId].relation > entRelBefore[c.entityId], '企业代表名宿加深企业关系：' + c.org); }
  if (path === 'agency_rep') ok(c.entityId && s7.agents.history.some(h => h.text.indexOf(p.name) >= 0), '经纪人代表名宿记入经纪行业历史');
  if (path === 'fa_official') ok(E.getLawOverview(s7).state.faOfficials >= 1, '足协成员名宿计入治理班底与 capacity');
  if (path === 'gambling_ambassador') ok(c.role.indexOf('博彩') >= 0, '博彩代言人路径标记为误入歧途');
});
const al7 = E.getAlumniOverview(s7);
ok(al7.total === 8 && Object.keys(al7.counts).length === Object.keys(D.RETIRE_CAREERS).length && paths.every(p => al7.counts[p] === 1), '退役名宿职业统计完整（含新增违法失范路径）');
// 帮扶计划
const s7b = fresh(); s7b.funds = 100; s7b.ap = 5;
const sup = E.performAction(s7b, 'alumni_support');
ok(sup.ok && s7b.alumni.program, '退役球员转型帮扶计划启动');
ok(!E.getActionState(s7b, 'alumni_support').ok, '转型帮扶计划不可重复启动');
// 博彩代言年度负面影响 + 帮扶转化
const s7c = fresh();
const pG = { id: 'tg', name: '误入歧途名宿', age: 36, pos: '前锋', ovr: 70, potential: 74, style: 'press', discipline: 38, fame: 50, status: '本土' };
const recG = { id: 'trg', name: pG.name, age: 36, pos: '前锋', ovr: 70, potential: 74, style: 'press', club: '北京御林', status: '本土', kind: 'senior', reason: 'age', season: 2026, turn: 0, quarter: 0, year: 2026, quarterLabel: '2026Q1' };
s7c.retiredPlayers.unshift(recG); E.assignRetiredCareer(s7c, pG, recG, { forcePath: 'gambling_ambassador' });
s7c.half = 1; s7c.turn = 1;
const msBefore = s7c.metrics.mediaSelf, ftBefore = s7c.metrics.fanTrust, inBefore = s7c.metrics.integrity;
const alRep = E.updateAlumniAtEndTurn(s7c, true);
ok(alRep && alRep.gambling >= 1 && s7c.metrics.mediaSelf < msBefore && s7c.metrics.fanTrust < ftBefore && s7c.metrics.integrity < inBefore, '博彩代言名宿持续损害清廉、官媒与球迷信任');
ok(alRep.warnings.length > 0, '博彩代言名宿进入阶段警示');
// 帮扶转化（固定种子循环直到触发）
const s7d = fresh(); s7d.alumni.program = true; s7d.turn = 1; s7d.half = 1; s7d.law.compliance.score = 80;
let converted = false;
for (let seed = 1; seed <= 20 && !converted; seed++) {
  const c = JSON.parse(JSON.stringify(s7d));
  c.rngState = seed * 7919;
  c.retiredPlayers = [{ id: 'trc', name: '待帮扶名宿', age: 36, pos: '中场', ovr: 68, potential: 72, style: 'possession', club: '上海潮汐', career: { path: 'gambling_ambassador', name: '博彩平台代言人', org: '境外博彩平台', tone: 'neg', role: '博彩平台代言人', glyph: '赌', color: '#9A3B2F', soft: '#F6E8E4' } }];
  const rep = E.updateAlumniAtEndTurn(c, true);
  if (rep && rep.conversions > 0 && c.retiredPlayers[0].career.path !== 'gambling_ambassador') { converted = true; console.log('alumni conversion:', c.retiredPlayers[0].career.path); }
}
ok(converted, '转型帮扶可把误入博彩代言的退役球员拉回正轨');

// 8) 视图渲染与警示文案
const s8 = fresh();
['clubs', 'women', 'law', 'national', 'finance', 'overview'].forEach(function (t) {
  try { const h = V[t](s8, {}); ok(clean(h) && h.length > 1000, '视图 ' + t + ' 渲染正常且无 undefined/NaN'); }
  catch (e) { ok(false, '视图 ' + t + ' 抛错: ' + e.message); }
});
const hClubs = V.clubs(s8, {});
ok(hClubs.indexOf('俱乐部与转会') >= 0 && hClubs.indexOf('中超俱乐部经营与财务') >= 0 && hClubs.indexOf('转会窗与合同市场') >= 0 && hClubs.indexOf('职业球员合同与身价') >= 0, '俱乐部与转会页四大板块齐全');
const hWomen = V.women(s8, {});
ok(hWomen.indexOf('女足发展') >= 0 && hWomen.indexOf('女超联赛') >= 0 && hWomen.indexOf('女足球员池') >= 0 && hWomen.indexOf('女足青训') >= 0, '女足发展页板块齐全');
const hLaw = V.law(s8, {});
ok(hLaw.indexOf('法治与监督') >= 0 && hLaw.indexOf('治理结构：现代足协的制度框架') >= 0 && hLaw.indexOf('裁判与技术官员体系') >= 0 && hLaw.indexOf('合规与监督制度') >= 0, '法治与监督页板块齐全');
const hNat = V.national(s8, {});
ok(hNat.indexOf('退役名宿、第二职业与新老交替') >= 0 && hNat.indexOf('退役球员转型帮扶计划') >= 0, '国家队页展示退役第二职业与帮扶行动');
const hFin = V.finance(s8, {});
ok(hFin.indexOf('社会合作与资源对接') >= 0 && hFin.indexOf('了解合作 · 接受支持') >= 0, '财务页以中性社会资源合作展示');
ok(['廉政警示', '被调查概率', '隐秘收益', '可能留下的证据', '了解后果 · 伸手', '最后没有赢家'].every(function (w) { return hFin.indexOf(w) < 0; }), '财务页不提前展示敏感警示');
const hEnt = V.enterprises(s8, { enterpriseSector: 'all' });
ok(hEnt.indexOf('社会资源合作与产业支持') >= 0 && hEnt.indexOf('企业围猎') < 0 && hEnt.indexOf('廉政警示') < 0, '企业页不展示敏感围猎警示');
ok(hEnt.indexOf('可能留下的证据') < 0 && hEnt.indexOf('了解合作 · 接受支持') >= 0 && hEnt.indexOf('合作好处') >= 0, '企业合作卡片只展示合作好处');

// 9) 旧存档迁移
const s9 = E.createInitialState('standard');
const raw = JSON.parse(JSON.stringify(s9));
['clubFinance', 'transfers', 'women', 'referees', 'law', 'alumni'].forEach(function (k) { delete raw[k]; });
raw.maxAp = 3; raw.ap = 3; delete raw.retiredPlayers;
const mig = E.migrateState(raw);
ok(mig.maxAp >= 5 && ['clubFinance', 'transfers', 'women', 'referees', 'law', 'alumni'].every(k => !!mig[k]), '旧存档迁移补全 P0 状态并把行动点上限提升到 5');
ok(clean(V.clubs(mig, {})) && clean(V.women(mig, {})) && clean(V.law(mig, {})), '迁移后 P0 视图渲染正常');

// 10) 混合经营 8 季度稳健性
const s10 = fresh();
s10.funds = 200;
const reps10 = [];
for (let q = 0; q < 8; q++) {
  resAll(s10);
  if (q === 0) { E.buyPolicy(s10, 'club_governance'); s10.ap = 5; E.performAction(s10, 'club_license_audit'); E.performAction(s10, 'transfer_window_reform'); E.performAction(s10, 'integrity_declare'); }
  if (q === 2) { E.buyPolicy(s10, 'women_football'); s10.ap = 5; E.performAction(s10, 'women_league_support'); E.performAction(s10, 'women_youth_centers'); E.performAction(s10, 'alumni_support'); }
  if (q === 4) { s10.ap = 5; E.performAction(s10, 'referee_pro'); E.performAction(s10, 'referee_var'); E.performAction(s10, 'member_congress'); }
  if (q === 6) { s10.ap = 5; E.performAction(s10, 'integrity_audit'); E.performAction(s10, 'integrity_whistle'); E.performAction(s10, 'club_finance_audit'); }
  resAll(s10);
  const r = E.advanceTurn(s10);
  reps10.push(r);
  if (!r) break;
  resAll(s10);
}
ok(reps10.every(r => r) && s10.turn >= 4, '混合经营 8 季度推进正常，当前阶段 ' + s10.turn);
ok(reps10.some(r => r && r.clubs && r.transfers && r.women && r.referees && r.law && r.alumni), '半年报告包含 P0 六类系统摘要');
ok(isFinite(s10.funds) && isFinite(s10.metrics.womenStrength) && s10.maxAp >= 5 && s10.maxAp <= 6, '长期运行关键数值有限，AP 上限处于 5—6');
ok(clean(V.clubs(s10, {})) && clean(V.women(s10, {})) && clean(V.law(s10, {})) && clean(V.national(s10, {})), '长期运行后 P0 视图仍然干净');

console.log(fails === 0 ? '\nALL P0 & ALUMNI TESTS PASSED' : '\n' + fails + ' TEST(S) FAILED');
process.exit(fails === 0 ? 0 : 1);
