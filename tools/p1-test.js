/* P1/P2 扩展测试：node tools/p1-test.js */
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
const clean = h => h.indexOf('undefined') < 0 && h.indexOf('NaN') < 0 && h.indexOf('{ent}') < 0 && h.indexOf('{agency}') < 0 && h.indexOf('{vice}') < 0;

// 1) 状态初始化与行动分类
const s1 = fresh();
ok(s1.players.length >= 24 && s1.overseas.legion.length >= 6, '球员池扩充：国内 ' + s1.players.length + ' 人 + 留洋 ' + s1.overseas.legion.length + ' 人');
ok(s1.players.every(p => typeof p.fitness === 'number' && typeof p.form === 'number' && typeof p.seasonGoals === 'number' && typeof p.caps === 'number'), '球员状态/数据字段完整');
ok(!!s1.cups && !!s1.society && !!s1.regions && !!s1.antidoping && !!s1.eduReform && !!s1.external && !!s1.sanctions, 'P1/P2 状态齐全');
ok(E.getActionState(s1, 'club_membership').cat === 'society' && E.getActionState(s1, 'sanction_enforce').cat === 'law' && E.getActionState(s1, 'edu_channel').cat === 'youth' && E.getActionState(s1, 'cup_az_support').cat === 'league' && E.getActionState(s1, 'national_calendar').cat === 'national', 'P1 行动分类正确（society/law/youth/league/national）');
const p1Ids = Object.keys(D.ACTIONS).filter(k => D.ACTIONS[k].special === 'p1');
ok(p1Ids.length >= 20, 'P1 行动数量 ' + p1Ids.length + ' 项');
const p1state = E.getP1ActionState(s1, 'club_membership');
ok(p1state && p1state.ok, 'P1 行动状态检查可用');

// 2) 体教融合落地
const s2 = fresh(); s2.funds = 300; s2.ap = 5;
for (const id of ['edu_channel', 'dual_registration', 'pe_coach', 'campus_insurance', 'youth_protection']) {
  s2.flags.categoryUsage = {}; s2.flags.actionUsage = {}; s2.ap = 5;
  const r = E.performAction(s2, id);
  ok(r.ok, '执行体教落地行动：' + id);
}
const edu = E.getEduReformOverview(s2);
ok(edu.stats.score === 100 && edu.state.channels && edu.state.dualRegistration && edu.state.peTeacher && edu.state.insurance && edu.state.ageAudit, '体教融合落地指数达到 100');
s2.flags.categoryUsage = {}; s2.flags.actionUsage = {}; s2.ap = 5;
ok(!E.getActionState(s2, 'edu_channel').ok && /已经落地/.test(E.getActionState(s2, 'edu_channel').reason), '体教行动一次性锁定');
const reps2 = advanceQuarters(s2, 2);
ok(reps2[1] && reps2[1].eduReform && reps2[1].eduReform.score === 100, '半年报告包含体教落地摘要');
const hYouth = V.youth(s2, {});
ok(clean(hYouth) && hYouth.indexOf('体教融合落地：从指标到升学与保障') >= 0 && hYouth.indexOf('升学通道') >= 0, '青年页渲染体教融合落地模块');

// 3) 社会足球、球迷文化与球场运营
const s3 = fresh(); s3.funds = 400; s3.ap = 5;
const socActs = ['club_membership', 'ticket_integrity', 'stadium_safety', 'stadium_asset', 'county_football', 'community_league', 'five_a_side', 'disabled_football', 'national_games'];
socActs.forEach(function (id) {
  s3.flags.categoryUsage = {}; s3.flags.actionUsage = {}; s3.ap = 5;
  const r = E.performAction(s3, id);
  ok(r.ok, '执行社会/球迷行动：' + id);
});
const so = E.getSocietyOverview(s3);
ok(so.state.membershipClubs === 4 && so.state.actions.ticketIntegrity && so.state.actions.stadiumSafety && so.state.actions.stadiumAsset, '会员制/票务/安保/球场运营状态写入');
ok(so.state.countyCoverage > 35 && so.state.community > 40 && so.state.fiveASide > 28 && so.state.disabled > 15 && so.state.actions.nationalGames, '社会足球相关指数提升');
s3.flags.categoryUsage = {}; s3.flags.actionUsage = {}; s3.ap = 5;
ok(!E.getActionState(s3, 'ticket_integrity').ok && /已经建立/.test(E.getActionState(s3, 'ticket_integrity').reason), '票务制度一次性锁定');
// 会员制可继续扩展至上限
for (let i = 0; i < 4; i++) { s3.flags.categoryUsage = {}; s3.flags.actionUsage = {}; s3.ap = 5; E.performAction(s3, 'club_membership'); }
ok(E.getSocietyOverview(s3).state.membershipClubs === 16 && !E.getActionState(s3, 'club_membership').ok, '会员制俱乐部可扩展至 16 家并锁定');
const reps3 = advanceQuarters(s3, 2);
ok(reps3[1] && reps3[1].society && reps3[1].society.membershipClubs === 16, '半年报告包含社会与球迷文化摘要');
const hSoc = V.society(s3, {});
ok(clean(hSoc) && hSoc.indexOf('社会与区域') >= 0 && hSoc.indexOf('球迷文化 · 会员制 · 票务安保 · 球场资产') >= 0 && hSoc.indexOf('区域足球与地方财政') >= 0, '社会与区域页四大板块渲染正常');

// 4) 反兴奋剂与球员保障
const s4 = fresh(); s4.funds = 200; s4.ap = 5;
ok(E.performAction(s4, 'antidoping_program').ok && s4.antidoping.program && s4.antidoping.whereaboutsOk, '反兴奋剂检测与行踪申报建立');
ok(E.performAction(s4, 'antidoping_edu').ok && s4.antidoping.education && s4.antidoping.passport, '反兴奋剂教育与生物护照建立');
ok(E.performAction(s4, 'player_welfare').ok && s4.antidoping.welfare, '球员心理/保险/退役保障建立');
ok(!E.getActionState(s4, 'antidoping_program').ok && /已经建立/.test(E.getActionState(s4, 'antidoping_program').reason), '反兴奋剂制度一次性锁定');
let positiveFound = false;
for (let seed = 1; seed <= 40 && !positiveFound; seed++) {
  const c = JSON.parse(JSON.stringify(s4));
  c.rngState = seed * 7919;
  const res = E.updateAntidopingAtEndTurn(c, true);
  if (res && res.positives > 0) {
    positiveFound = true;
    const banned = c.antidoping.banned[0];
    const pl = c.players.concat(c.overseas.legion).filter(function (p) { return p.name === banned.name; })[0];
    ok(!!pl && pl.dopingBan >= 4 && c.news.some(n => n.tag === '反兴奋剂' && n.tone === 'neg'), '兴奋剂阳性触发禁赛、新闻与记录：' + banned.name + ' ' + banned.substance);
  }
}
ok(positiveFound, '常态化检测在多种子下可检出阳性（警示机制生效）');
const s4b = fresh(); s4b.funds = 100; s4b.ap = 5; E.performAction(s4b, 'antidoping_program');
advanceQuarters(s4b, 2);
ok(s4b.antidoping.tests > 0 && E.getAntidopingOverview(s4b).stats.tests > 0, '反兴奋剂抽检累计：' + s4b.antidoping.tests + ' 例');

// 5) 球员状态、赛季数据与奖项
const s5 = fresh();
const reps5 = advanceQuarters(s5, 4);
const all5 = s5.players.concat(s5.overseas.legion);
ok(all5.some(p => (p.lastSeasonGoals || 0) > 0 || (p.seasonGoals || 0) > 0), '球员赛季进球/助攻数据生成');
ok(!!s5.playerAwards && s5.playerAwards.goldenBoot && s5.playerAwards.goldenBoot.goals >= 0 && !!s5.playerAwards.mvp, '赛季末产生金靴/助攻王/MVP：' + JSON.stringify(s5.playerAwards));
ok(reps5[3] && reps5[3].playerStatus && reps5[3].playerStatus.awards, '半年报告包含球员奖项摘要');
const hClubs5 = V.clubs(s5, {});
ok(clean(hClubs5) && hClubs5.indexOf('状态/体能') >= 0 && hClubs5.indexOf('赛季(球/助)') >= 0 && hClubs5.indexOf('国家队(场/球)') >= 0, '俱乐部页合同表新增状态/伤停/赛季数据/国家队数据列');

// 6) 国家队 23 人名单与征召
const s6 = fresh();
const reps6 = advanceQuarters(s6, 2);
const nat6 = E.getNationalSquadOverview(s6);
ok(nat6.squad.length >= 15 && nat6.squad.length <= 23 && nat6.meta && nat6.meta.size === nat6.squad.length, '国家队大名单生成：' + nat6.squad.length + ' 人');
ok(nat6.squad.some(p => p.caps > 0), '国脚累积出场次数');
ok(reps6[1] && reps6[1].nationalSquad, '半年报告包含国家队名单摘要');
s6.funds = 100; s6.ap = 5;
const nc = E.performAction(s6, 'national_calendar');
ok(nc.ok && s6.flags.nationalCalendar && !E.getActionState(s6, 'national_calendar').ok, '国家队征召与赛历协调建立并锁定');
const hNat6 = V.national(s6, {});
ok(clean(hNat6) && hNat6.indexOf('国家队 23 人大名单、征召与球员数据') >= 0 && hNat6.indexOf('国家队征召与俱乐部赛历协调') >= 0, '国家队页渲染大名单与征召模块');

// 7) 足协杯 / 超级杯 / 亚冠
const s7 = fresh(); s7.funds = 100; s7.ap = 5;
ok(E.performAction(s7, 'cup_az_support').ok && s7.cups.supportCount === 1, '足协杯扩军与亚冠保障执行');
const reps7 = advanceQuarters(s7, 4);
const cups7 = E.getCupsOverview(s7);
ok(!!cups7.cfaCup.winner && !!cups7.cfaCup.runnerUp && cups7.cfaCup.winner !== cups7.cfaCup.runnerUp, '足协杯产生冠军与亚军：' + cups7.cfaCup.winner + ' vs ' + cups7.cfaCup.runnerUp);
ok(!!cups7.superCup.winner && cups7.superCup.history.length >= 1, '超级杯产生冠军：' + cups7.superCup.winner);
ok(!!cups7.asia.lastSeason && cups7.asia.lastSeason.clubs.length >= 2 && cups7.asia.coefficient > 0 && cups7.asia.rank >= 1, '亚冠赛季结算：系数 ' + cups7.asia.coefficient + ' 东亚第 ' + cups7.asia.rank + '，参赛 ' + cups7.asia.lastSeason.clubs.length + ' 队');
ok(reps7[3] && reps7[3].cups && reps7[3].cups.cupWinner, '半年报告包含杯赛/亚冠摘要');
const hLeague7 = V.league(s7, {});
ok(clean(hLeague7) && hLeague7.indexOf('足协杯 · 超级杯 · 亚冠精英/二级联赛') >= 0 && hLeague7.indexOf('足协杯扩军与亚冠保障') >= 0, '联赛页渲染杯赛与亚冠模块');

// 8) 外部冲击与联赛纾困
const s8 = fresh();
const sh = E.triggerExternalShock(s8, 'property_downturn');
ok(!!sh && E.getExternalOverview(s8).active.length === 1, '外部冲击触发：房地产深度调整');
const reBefore = s8.enterprises.items.hengfa.relation, commBefore = s8.metrics.commercial;
const extRep = E.updateExternalAtEndTurn(s8, true);
ok(extRep && extRep.active.indexOf('房地产深度调整') >= 0 && s8.enterprises.items.hengfa.relation < reBefore && s8.metrics.commercial < commBefore, '房地产冲击降低房企关系与商业价值');
s8.funds = 100; s8.ap = 5;
const cr8 = E.performAction(s8, 'crisis_response');
ok(cr8.ok && s8.external.crisisReadyUntil > s8.turn, '联赛纾困与应急方案启动');
ok(!E.getActionState(s8, 'crisis_response').ok && /有效期内/.test(E.getActionState(s8, 'crisis_response').reason), '应急方案有效期内不可重复部署');
ok(E.getExternalFinanceFactor(s8) > 0.95, '应急方案使外部冲击财务影响减半（factor=' + E.getExternalFinanceFactor(s8) + '）');
const hClubs8 = V.clubs(s8, {});
ok(clean(hClubs8) && hClubs8.indexOf('外部冲击与联赛纾困') >= 0 && hClubs8.indexOf('联赛纾困与外部冲击应急方案') >= 0, '俱乐部页渲染外部冲击与纾困模块');

// 9) 纪律处罚工具箱
const s9 = fresh(); s9.funds = 100; s9.ap = 5;
const cf9 = s9.clubFinance;
const targetClub = s9.clubs[0]; const trec = cf9.clubs[targetClub.id];
trec.license = 'fail'; trec.arrears = true; trec.debt = trec.revenue * 2.5;
const rSan = E.performAction(s9, 'sanction_enforce');
const sn9 = E.getSanctionsOverview(s9);
ok(rSan.ok && sn9.history.length >= 1 && sn9.history.some(h => h.clubId === targetClub.id), '纪律处罚工具箱对违规俱乐部开出处罚：' + sn9.history[0].clubName + ' ' + sn9.history[0].type);
ok(s9.ap === 5 || s9.ap === 4, '纪律处罚行动扣点正常（ap=' + s9.ap + '）');
const s9b = fresh();
E.addSanction(s9b, s9b.clubs[0], 'transfer_ban', '测试转会禁令', 2);
ok(E.hasActiveSanction(s9b, s9b.clubs[0].id, 'transfer_ban') && !E.hasActiveSanction(s9b, s9b.clubs[1].id, 'transfer_ban'), '转会禁令仅作用于被处罚俱乐部');
const up9 = advanceQuarters(s9b, 2);
ok(up9[1] && up9[1].sanctions && up9[1].sanctions.activeCount === 1, '处罚剩余阶段随半年结算递减');
const hLaw9 = V.law(s9, {});
ok(clean(hLaw9) && hLaw9.indexOf('纪律处罚工具箱') >= 0 && hLaw9.indexOf('纪律处罚与赛风赛纪整治') >= 0, '法治页渲染纪律处罚工具箱');

// 10) 区域差异与地方财政
const s10 = fresh();
const rg10 = E.getRegionsOverview(s10);
ok(rg10.list.length === 7 && rg10.list.some(r => r.economy < 50) && rg10.list.some(r => r.economy > 70), '七大区域经济/足球基础差异生成');
const totalPro = rg10.list.reduce((a, r) => a + r.proClubs, 0);
ok(totalPro >= 60 && rg10.list.some(r => r.topClubs > 0), '区域职业俱乐部统计：' + totalPro + ' 家');
const lowBefore = rg10.list.slice().sort((a, b) => a.index - b.index)[0];
s10.funds = 100; s10.ap = 5;
const rf = E.performAction(s10, 'regional_fund');
const rgAfter = E.getRegionsOverview(s10);
ok(rf.ok && rgAfter.fundCount === 1 && rgAfter.fundUsed >= 2, '区域足球均衡发展基金拨付');
ok(rgAfter.list.filter(r => r.id === lowBefore.id)[0].football >= lowBefore.football, '欠发达区域获得基金支持');
const reps10 = advanceQuarters(s10, 2);
ok(reps10[1] && reps10[1].regions && reps10[1].regions.avgIndex > 0, '半年报告包含区域与地方财政摘要');

// 11) 旧存档迁移与全视图渲染
const s11 = E.createInitialState('standard');
const raw = JSON.parse(JSON.stringify(s11));
['cups', 'society', 'regions', 'antidoping', 'eduReform', 'external', 'sanctions'].forEach(function (k) { delete raw[k]; });
raw.flags.p1PlayersSeeded = false; raw.players = raw.players.slice(0, 10);
raw.players.forEach(p => { delete p.fitness; delete p.form; delete p.injuryStages; delete p.seasonGoals; delete p.caps; });
const mig = E.migrateState(raw);
ok(!!mig.cups && !!mig.society && !!mig.regions && !!mig.antidoping && !!mig.eduReform && !!mig.external && !!mig.sanctions, '旧存档迁移补全 P1/P2 状态');
ok(mig.players.length >= 24 && mig.players.every(p => typeof p.fitness === 'number'), '旧存档迁移补种球员并补齐状态字段');
['overview', 'finance', 'enterprises', 'policies', 'youth', 'league', 'clubs', 'agents', 'national', 'women', 'overseas', 'city', 'media', 'fans', 'society', 'governance', 'law', 'rulebook'].forEach(function (t) {
  try { const h = V[t](mig, {}); ok(clean(h) && h.length > 500, '迁移后视图 ' + t + ' 渲染干净'); } catch (e) { ok(false, '迁移后视图 ' + t + ' 抛错：' + e.message); }
});

// 12) 混合 8 季度稳健性
const s12 = fresh(); s12.funds = 300;
const reps12 = [];
for (let q = 0; q < 8; q++) {
  resAll(s12);
  s12.ap = 5;
  if (q === 0) { E.performAction(s12, 'antidoping_program'); E.performAction(s12, 'club_membership'); E.performAction(s12, 'county_football'); E.performAction(s12, 'edu_channel'); E.performAction(s12, 'national_calendar'); }
  if (q === 2) { E.performAction(s12, 'ticket_integrity'); E.performAction(s12, 'community_league'); E.performAction(s12, 'pe_coach'); E.performAction(s12, 'antidoping_edu'); E.performAction(s12, 'cup_az_support'); }
  if (q === 4) { E.performAction(s12, 'stadium_safety'); E.performAction(s12, 'dual_registration'); E.performAction(s12, 'five_a_side'); E.performAction(s12, 'player_welfare'); E.performAction(s12, 'crisis_response'); }
  if (q === 6) { E.performAction(s12, 'stadium_asset'); E.performAction(s12, 'campus_insurance'); E.performAction(s12, 'disabled_football'); E.performAction(s12, 'regional_fund'); E.performAction(s12, 'sanction_enforce'); }
  resAll(s12);
  const r = E.advanceTurn(s12);
  reps12.push(r);
  if (!r) break;
  resAll(s12);
}
ok(reps12.every(r => r) && s12.turn >= 4, 'P1/P2 混合经营 8 季度正常推进，当前阶段 ' + s12.turn);
ok(reps12.some(r => r && r.cups && r.society && r.regions && r.eduReform && r.antidoping && r.external && r.sanctions), '半年报告覆盖 P1/P2 各系统摘要');
ok(isFinite(s12.funds) && isFinite(s12.metrics.seniorStrength) && isFinite(s12.society.participationIndex) && isFinite(s12.regions.avgIndex), '长期运行关键数值有限');
ok(clean(V.society(s12, {})) && clean(V.national(s12, {})) && clean(V.clubs(s12, {})) && clean(V.league(s12, {})) && clean(V.law(s12, {})), '长期运行后 P1/P2 视图仍然干净');

console.log(fails === 0 ? '\nALL P1 & P2 TESTS PASSED' : '\n' + fails + ' TEST(S) FAILED');
process.exit(fails === 0 ? 0 : 1);
