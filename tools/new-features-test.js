/* 新版本功能回归：发展倾向/方向派系、政策细分与失败重试、青训黄金一代上限、接班人失败复出竞选
 * 运行：node tools/new-features-test.js
 */
const path = require('path');
const fs = require('fs');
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
function near(a, b, eps) { return Math.abs(a - b) <= (eps == null ? 0.11 : eps); }
function resAll(s) { let g = 0; while (s.events && s.events.pending && s.events.pending.length && g++ < 40) { const r = E.resolveEventChoice(s, 0); if (!r || !r.ok) s.events.pending.shift(); } }
function randAt(seed) {
  let t = (seed + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function seedWhere(s, pred, msg) {
  for (let i = 1; i <= 60000; i++) { if (pred(randAt(i), i)) { s.rngState = i; return i; } }
  throw new Error('no seed found for ' + msg);
}
function clean(h) { return typeof h === 'string' && h.indexOf('undefined') < 0 && h.indexOf('NaN') < 0 && h.indexOf('{planName}') < 0 && h.indexOf('{policy}') < 0; }

/* ============================================================
 * 1) 数据：方向、派系命名、政策扩容
 * ============================================================ */
console.log('\n-- 1. 方向派系与政策数据 --');
ok(D.DIRECTIONS.length === 7, '7 个 FM 式发展方向');
const expectedFactionNames = {
  bureau: '铁腕纪律派', edu: '体教融合派', local: '地方实干派', capital: '市场经营派',
  grassroots: '青年治军派', media: '演讲动员派', players: '战术革新派'
};
Object.keys(expectedFactionNames).forEach(function (id) {
  ok(D.FACTIONS[id] && D.FACTIONS[id].name === expectedFactionNames[id], '派系按方向命名：' + id + ' → ' + expectedFactionNames[id]);
  ok(D.DIRECTION_MAP[id] && D.DIRECTION_MAP[id].faction === id && D.DIRECTION_MAP[id].title === expectedFactionNames[id], '方向定义一致：' + id);
  ok(D.FACTIONS[id].short && D.FACTIONS[id].glyph && D.FACTIONS[id].desc, '派系短名/图标/说明完整：' + id);
});
const totalPolicyLevels = D.POLICIES.reduce(function (a, p) { return a + p.levels.length; }, 0);
ok(D.POLICIES.length === 36 && totalPolicyLevels === 108, '政策扩容到 36 项 / 108 级：' + D.POLICIES.length + ' / ' + totalPolicyLevels);
const newPolicyIds = ['youth_scouting', 'elite_youth_plan', 'school_sports', 'girls_youth', 'youth_wellbeing', 'transfer_system', 'data_tech', 'stadium_system', 'local_football', 'low_age_tech', 'keep_kids_path'];
newPolicyIds.forEach(function (id) {
  const p = D.POLICIES.find(function (x) { return x.id === id; });
  ok(p && p.levels.length === 3 && p.levels.every(function (lv) { return lv.name && lv.cost > 0 && lv.ap >= 1 && lv.effects && lv.factions; }), '细分政策完整：' + id);
});
ok(D.POLICIES.find(function (p) { return p.id === 'school_sports'; }).domain === 'sports_edu' && D.POLICIES.find(function (p) { return p.id === 'girls_youth'; }).domain === 'sports_edu', '体育教育细分政策归属 sports_edu 领域');
ok(D.POLICIES.find(function (p) { return p.id === 'coach_pipeline'; }).domain === 'pro_youth' && D.POLICIES.find(function (p) { return p.id === 'low_age_tech'; }).domain === 'pro_youth' && D.POLICIES.find(function (p) { return p.id === 'keep_kids_path'; }).domain === 'sports_edu' && D.POLICIES.find(function (p) { return p.id === 'pro_academy_system'; }).domain === 'pro_youth' && D.POLICIES.find(function (p) { return p.id === 'campus_league_system'; }).domain === 'sports_edu', '职业青训/体育教育新政策归属正确');
ok(!D.POLICIES.some(function (p) { return p.domain === 'youth'; }), '原有青训与体教政策已完整拆入职业青训与体育教育');

/* ============================================================
 * 2) 玩家姓名、主/次倾向与派系/成功率加成
 * ============================================================ */
console.log('\n-- 2. 玩家姓名与发展倾向 --');
const profDef = E.normalizeProfile(null);
ok(profDef.name === '陈远' && D.DIRECTION_MAP[profDef.primary] && profDef.secondary !== profDef.primary, '空资料默认回退到陈远与合法主/次倾向');
const profLong = E.normalizeProfile({ name: '一二三四五六七八九十甲乙丙丁', primary: 'bureau', secondary: 'bureau' });
ok(profLong.name.length === 12, '姓名最多 12 字：' + profLong.name);
ok(profLong.primary === 'bureau' && profLong.secondary && profLong.secondary !== 'bureau', '主/次倾向相同时自动调整次要倾向');
const profInvalid = E.normalizeProfile({ name: '  ', primary: 'invalid_x', secondary: 'players' });
ok(D.DIRECTION_MAP[profInvalid.primary] && profInvalid.secondary === 'players', '非法主倾向回退且保留合法次倾向');

const pa = E.createInitialState('standard', { name: '  林晓峰  ', primary: 'players', secondary: 'media' });
const pb = E.createInitialState('standard', { name: '周海', primary: 'bureau', secondary: 'edu' });
ok(pa.profile.name === '林晓峰' && pa.profile.primary === 'players' && pa.profile.secondary === 'media', '开局姓名与主/次倾向写入存档：' + JSON.stringify(pa.profile));
ok(pb.profile.name === '周海' && pb.profile.primary === 'bureau' && pb.profile.secondary === 'edu', '不同玩家资料互相独立');
ok(pa.factions.players - pb.factions.players === 8, '主倾向对应派系开局 +8：' + pa.factions.players + ' vs ' + pb.factions.players);
ok(pa.factions.media - pb.factions.media === 4, '次倾向对应派系开局 +4：' + pa.factions.media + ' vs ' + pb.factions.media);
ok(pb.factions.bureau - pa.factions.bureau === 8 && pb.factions.edu - pa.factions.edu === 4, '另一份资料同样获得对应 +8/+4');
ok(pa.news.some(function (n) { return n.title.indexOf('林晓峰') >= 0 && n.title.indexOf('战术革新') >= 0; }), '开局新闻包含玩家姓名与主倾向');
ok(pa.news.some(function (n) { return n.summary.indexOf('演讲动员派') >= 0 && n.summary.indexOf('青年治军派') >= 0; }), '新闻向玩家说明方向派系命名');

const polTech = D.POLICIES.find(function (p) { return p.id === 'technical_style'; });
const affPrimary = E.getPolicyDirectionAffinity(pa, polTech);
ok(affPrimary.primary && affPrimary.score === 1 && affPrimary.direction === 'players' && affPrimary.label.indexOf('战术革新') >= 0, '主倾向契合政策：' + affPrimary.label);
const paSecondary = JSON.parse(JSON.stringify(pa)); paSecondary.profile.primary = 'media'; paSecondary.profile.secondary = 'players';
const affSecondary = E.getPolicyDirectionAffinity(paSecondary, polTech);
ok(affSecondary.secondary && affSecondary.score === 0.5 && affSecondary.label.indexOf('次倾向') >= 0, '次倾向契合政策：' + affSecondary.label);
const affNone = E.getPolicyDirectionAffinity(pb, polTech);
ok(!affNone.primary && !affNone.secondary && affNone.score === 0, '不相关方向无加成');

const actNational = Object.keys(D.ACTIONS).map(function (k) { return D.ACTIONS[k]; }).find(function (a) { return a.section === 'national'; });
const actMedia = Object.keys(D.ACTIONS).map(function (k) { return D.ACTIONS[k]; }).find(function (a) { return a.section === 'media'; });
ok(E.getActionDirectionAffinity(pa, actNational).primary && E.getActionDirectionAffinity(pa, actMedia).secondary, '行动板块也匹配主/次发展方向');

// 同一存档仅切换倾向：对应方向政策成功概率 +12% / +6%
const sChance = E.createInitialState('standard', { name: '概率测试', primary: 'players', secondary: 'media' });
sChance.profile = { name: '概率测试', primary: 'players', secondary: 'media' };
const infoPrimary = E.getPolicyAttemptInfo(sChance, 'technical_style');
const sChanceNone = JSON.parse(JSON.stringify(sChance)); sChanceNone.profile = { name: '概率测试', primary: 'bureau', secondary: 'edu' };
const infoNone = E.getPolicyAttemptInfo(sChanceNone, 'technical_style');
const sChanceSec = JSON.parse(JSON.stringify(sChance)); sChanceSec.profile = { name: '概率测试', primary: 'media', secondary: 'players' };
const infoSec = E.getPolicyAttemptInfo(sChanceSec, 'technical_style');
const rawPrimary = infoPrimary.rawChance != null ? infoPrimary.rawChance : infoPrimary.chance;
const rawNone = infoNone.rawChance != null ? infoNone.rawChance : infoNone.chance;
const rawSec = infoSec.rawChance != null ? infoSec.rawChance : infoSec.chance;
ok(Math.abs((rawPrimary - rawNone) - 0.12) < 0.012, '主倾向政策成功率 +12%：' + (rawNone * 100).toFixed(1) + '% → ' + (rawPrimary * 100).toFixed(1) + '%');
ok(Math.abs((rawSec - rawNone) - 0.06) < 0.012, '次倾向政策成功率 +6%：' + (rawNone * 100).toFixed(1) + '% → ' + (rawSec * 100).toFixed(1) + '%');

const overviewHtml = V.overview(pa, {});
ok(clean(overviewHtml) && overviewHtml.indexOf('CHAIRMAN PROFILE') >= 0 && overviewHtml.indexOf('林晓峰') >= 0 && overviewHtml.indexOf('战术革新') >= 0 && overviewHtml.indexOf('演讲动员') >= 0, '总览页面展示主席姓名与发展倾向');
const policiesHtml0 = V.policies(pa, { policyDomain: 'all' });
ok(clean(policiesHtml0) && policiesHtml0.indexOf('policy-profile-banner') >= 0 && policiesHtml0.indexOf('林晓峰 的发展倾向') >= 0 && policiesHtml0.indexOf('对应方向政策实施成功率 +12% / +6%') >= 0, '政策页展示发展倾向与加成规则');
ok(policiesHtml0.indexOf('当前部署计划') >= 0 && policiesHtml0.indexOf('预计成功率') >= 0 && policiesHtml0.indexOf('球探网络与选材计划') >= 0 && policiesHtml0.indexOf('校园体育师资与场地计划') >= 0, '政策页展示命名计划、成功率与新细分政策');

/* ============================================================
 * 3) 政策实施失败：扣 AP/经费、动能累积、计划修订与重试
 * ============================================================ */
console.log('\n-- 3. 政策失败与重新部署 --');
const POLICY_ID = 'stadium_system';
const policyDef = D.POLICIES.find(function (p) { return p.id === POLICY_ID; });
const lv0 = policyDef.levels[0];
const sPol = E.createInitialState('standard', { name: '政策测试', primary: 'media', secondary: 'bureau' });
resAll(sPol);
sPol.ap = 5; sPol.funds = 200; sPol.events.pending = [];
const info0 = E.getPolicyAttemptInfo(sPol, POLICY_ID);
ok(!info0.maxed && info0.level === 1 && info0.attempts === 0 && info0.planName === lv0.name + '行动计划', '初始部署计划命名：' + info0.planName);
ok(info0.chancePct >= 12 && info0.chancePct <= 95 && info0.failCost === Math.round(E.getPolicyCost(lv0) * 0.3 * 10) / 10, '初始成功率与失败经费损耗计算：' + info0.chancePct + '% / ' + info0.failCost + ' 亿');
const apBeforeFail = sPol.ap, fundsBeforeFail = sPol.funds;
seedWhere(sPol, function (r) { return r > info0.chance + 0.01; }, 'policy failure');
const failRes = E.buyPolicy(sPol, POLICY_ID);
ok(failRes.ok === false && failRes.attempted === true && failRes.failed === true, '政策实施可能失败并返回失败状态');
ok(sPol.ap === apBeforeFail - lv0.ap, '失败仍消耗行动点：' + apBeforeFail + ' → ' + sPol.ap);
ok(near(sPol.funds, fundsBeforeFail - info0.failCost, 0.051), '失败损耗约 30% 前期经费：-' + info0.failCost + ' 亿');
ok(sPol.policies[POLICY_ID] === undefined, '失败后政策等级不提升');
ok(failRes.planName === info0.planName && failRes.nextPlanName.indexOf('修订第 2 版') >= 0, '失败后切换修订方案：' + failRes.nextPlanName);
ok(['派系阻挠', '市场遇冷', '舆论与家长质疑', '行政协调不畅', '预算与程序受阻'].indexOf(failRes.failTitle) >= 0 && failRes.failText.length > 10, '失败原因具体可读：' + failRes.failTitle + ' · ' + failRes.failText);
ok(sPol.news.some(function (n) { return n.title.indexOf('推进受阻') >= 0 && n.title.indexOf(info0.planName) >= 0; }), '失败生成新闻记录');
const pl1 = sPol.policyPlans[POLICY_ID];
ok(pl1.attempts === 1 && pl1.failures === 1 && pl1.momentum === 0.12 && pl1.planIndex === 1 && pl1.lastReason.indexOf(failRes.failTitle) >= 0, '计划档案记录尝试次数/动能/方案序号/原因');
const info1 = E.getPolicyAttemptInfo(sPol, POLICY_ID);
ok(info1.attempts === 1 && info1.failures === 1 && info1.momentum === 0.12 && info1.planName === failRes.nextPlanName, '失败后 UI 信息切换到修订方案');
ok(info1.chance > info0.chance, '失败积累推进动能，下次成功率提高：' + info0.chancePct + '% → ' + info1.chancePct + '%');
const policiesFailHtml = V.policies(sPol, { policyDomain: 'all' });
ok(clean(policiesFailHtml) && policiesFailHtml.indexOf('has-fail') >= 0 && policiesFailHtml.indexOf('重新部署 · 继续推进') >= 0 && policiesFailHtml.indexOf('修订第 2 版') >= 0 && policiesFailHtml.indexOf('推进动能 +12%') >= 0 && policiesFailHtml.indexOf(failRes.failTitle) >= 0, '政策页展示失败原因、动能与重新部署按钮');

// 重新点击实施：成功后方案名保留修订版，并记录此前受阻次数
seedWhere(sPol, function (r) { return r < info1.chance - 0.02; }, 'policy success');
const apBeforeOk = sPol.ap, fundsBeforeOk = sPol.funds;
const okRes = E.buyPolicy(sPol, POLICY_ID);
ok(okRes.ok === true && okRes.level === 1 && sPol.policies[POLICY_ID] === 1, '重新部署后成功落地 Lv.1');
ok(okRes.planName.indexOf('修订第 2 版') >= 0 && okRes.priorFailures === 1 && okRes.attempts === 2, '落地计划采用修订第 2 版，记录 1 次此前受阻');
ok(sPol.ap === apBeforeOk - lv0.ap, '成功同样消耗行动点');
ok(near(sPol.funds, fundsBeforeOk - E.getPolicyCost(lv0), 0.051), '成功后扣除对应改革资金');
ok(sPol.policyPlans[POLICY_ID].totalAttempts === 2 && sPol.policyPlans[POLICY_ID].totalFailures === 1 && sPol.policyPlans[POLICY_ID].attempts === 0, '成功落地后计划档案归档总尝试次数');
ok(sPol.news.some(function (n) { return n.title.indexOf('落地') >= 0 && n.title.indexOf('修订第 2 版') >= 0 && n.summary.indexOf('1 次受阻') >= 0; }), '成功新闻说明历经受阻后落地');

// 行动点不足时：不能实施，也不会扣经费/造成失败记录
const sNoAp = E.createInitialState('standard');
resAll(sNoAp); sNoAp.ap = 0; sNoAp.funds = 200;
const noApRes = E.buyPolicy(sNoAp, POLICY_ID);
ok(noApRes.ok === false && !noApRes.attempted && sNoAp.funds === 200 && !sNoAp.policyPlans[POLICY_ID], '行动点不足时拒绝实施且不产生失败记录');

// 连续失败：动能封顶 +42%，方案持续修订直到成功
const sRep = E.createInitialState('standard', { name: '反复部署', primary: 'media', secondary: 'bureau' });
resAll(sRep); sRep.funds = 500; sRep.events.pending = [];
for (let i = 0; i < 4; i++) {
  sRep.ap = 5;
  const cur = E.getPolicyAttemptInfo(sRep, POLICY_ID);
  seedWhere(sRep, function (r) { return r > cur.chance + 0.005; }, 'repeat failure ' + i);
  const rr = E.buyPolicy(sRep, POLICY_ID);
  ok(rr.ok === false && rr.attempted && rr.failures === i + 1, '连续第 ' + (i + 1) + ' 次失败记录正确');
}
const repInfo = E.getPolicyAttemptInfo(sRep, POLICY_ID);
ok(repInfo.failures === 4 && repInfo.attempts === 4 && repInfo.momentum === 0.42 && repInfo.planName.indexOf('修订第 5 版') >= 0 && repInfo.lastReason, '多次失败后动能封顶 +42%，方案名修订至第 5 版：' + repInfo.planName);
sRep.ap = 5; const repFundsBefore = sRep.funds;
seedWhere(sRep, function (r) { return r < repInfo.chance - 0.01; }, 'final repeat success');
const repOk = E.buyPolicy(sRep, POLICY_ID);
ok(repOk.ok && repOk.planName.indexOf('修订第 5 版') >= 0, '多次修订方案最终成功：' + repOk.planName);
ok(near(sRep.funds, repFundsBefore - E.getPolicyCost(lv0), 0.051), '多次失败后成功仍按完整资金结算');
ok(repOk.priorFailures === 4 && repOk.attempts === 5, '成功结果汇总 4 次受阻 / 5 次尝试');

// 满级后不再可实施
const sMax = E.createInitialState('standard');
sMax.policies[POLICY_ID] = 3;
const maxInfo = E.getPolicyAttemptInfo(sMax, POLICY_ID);
ok(maxInfo.maxed === true && E.buyPolicy(sMax, POLICY_ID).ok === false && !E.buyPolicy(sMax, POLICY_ID).attempted, '政策满级后不再产生部署/失败');

/* ============================================================
 * 4) 青训极高天赋上限与黄金一代冷却
 * ============================================================ */
console.log('\n-- 4. 青训黄金一代上限 --');
const sYouth = E.createInitialState('standard', { name: '青训测试', primary: 'grassroots', secondary: 'edu' });
const gy0 = E.getYouthGoldenOverview(sYouth);
ok(sYouth.youth.golden && Array.isArray(sYouth.youth.golden.history), '青训状态包含 golden 记录');
ok(gy0.golden <= 1 && gy0.elite <= 4 && gy0.high <= 7, '初始梯队满足 88+/85+/82+ 上限：' + gy0.golden + '/' + gy0.elite + '/' + gy0.high);
ok(gy0.capGen === 1 && gy0.capElite === 4 && gy0.capHigh === 7, '上限说明字段完整');
const youthHtml = V.youth(sYouth, {});
ok(clean(youthHtml) && youthHtml.indexOf('黄金一代上限与选材规律') >= 0 && youthHtml.indexOf('在训上限 1 人') >= 0 && youthHtml.indexOf('在训上限 4 人') >= 0, '青训页展示黄金一代上限与冷却说明');

// 初始压缩：超出上限的苗子会被压到阈值以下
const yInit = { players: [90, 90, 89, 86, 86, 86, 86, 86, 84, 83].map(function (pot, i) { return { id: 't' + i, name: '测试' + i, potential: pot, ovr: 50 }; }) };
E.enforceInitialYouthCaps(yInit);
ok(yInit.players.filter(function (p) { return p.potential >= 88; }).length <= 1, '初始 88+ 最多保留 1 人');
ok(yInit.players.filter(function (p) { return p.potential >= 85; }).length <= 4, '初始 85+ 最多保留 4 人');
ok(yInit.players.filter(function (p) { return p.potential >= 82; }).length <= 7, '初始 82+ 最多保留 7 人');

// 黄金一代 88+：在训上限 1 + 6 年冷却
const sCap = E.createInitialState('standard', { name: '上限测试', primary: 'grassroots', secondary: 'edu' });
sCap.turn = 10;
const yCap = { players: [] };
const mkProspect = function (pot) { return { name: '苗子', potential: pot, ovr: 50 }; };
const g1 = mkProspect(95);
E.applyYouthPotentialCap(sCap, g1, yCap);
ok(g1.potential === 88 && yCap.golden.goldenCount === 1 && yCap.golden.lastGoldenTurn === 10 && yCap.golden.history.length === 1, '空梯队允许出现 1 名 88 黄金一代并开始冷却');
yCap.players.push(g1);
const g2 = mkProspect(95);
E.applyYouthPotentialCap(sCap, g2, yCap);
ok(g2.potential < 86 && g2.youthCapNote && g2.youthCapNote.indexOf('上限') >= 0, '在训已有 1 名 88+ 时，新 88+ 被压到 86 以下：' + g2.potential);
ok(yCap.golden.goldenCount === 1, '被压缩的苗子不增加黄金一代计数');
yCap.players.push(g2);

// 冷却中（12 个阶段以内）即使前一人离开也不允许新的 88+
const yCool = { players: [], golden: { lastGoldenTurn: 10, lastEliteTurn: -99, goldenCount: 1, eliteCount: 0, history: [] } };
sCap.turn = 21;
const g3 = mkProspect(91);
E.applyYouthPotentialCap(sCap, g3, yCool);
ok(g3.potential < 86 && yCool.golden.goldenCount === 1, '冷却未满 12 阶段（第 11 阶段）时 88+ 被压低：' + g3.potential);
sCap.turn = 22;
const g4 = mkProspect(91);
E.applyYouthPotentialCap(sCap, g4, yCool);
ok(g4.potential === 88 && yCool.golden.goldenCount === 2 && yCool.golden.lastGoldenTurn === 22, '冷却满 12 阶段且无在训 88+ 后，才允许下一位黄金一代');

// 长期模拟：25 个阶段内即使满青训、每阶段都投入 88+ 苗子，也最多 3 位（第 0/12/24 阶段）
const yLong = { players: [] };
sCap.turn = 0;
let goldenAllowed = 0;
for (let turn = 0; turn <= 24; turn++) {
  sCap.turn = turn;
  yLong.players = [];
  const p = mkProspect(92);
  E.applyYouthPotentialCap(sCap, p, yLong);
  if (p.potential >= 88) goldenAllowed++;
  yLong.players.push(p);
}
ok(goldenAllowed === 3 && yLong.golden.goldenCount === 3, '25 个阶段最多产出 3 名黄金一代（12 阶段冷却）：' + goldenAllowed);

// 85+ 极高天赋在训上限 4 人
const yElite = { players: [] };
sCap.turn = 100;
for (let i = 0; i < 4; i++) { const p = mkProspect(86); E.applyYouthPotentialCap(sCap, p, yElite); yElite.players.push(p); }
ok(yElite.players.every(function (p) { return p.potential === 86; }) && yElite.players.length === 4, '4 名 85+ 极高天赋可正常在训');
const fifthElite = mkProspect(86);
E.applyYouthPotentialCap(sCap, fifthElite, yElite);
ok(fifthElite.potential < 84.5 && fifthElite.youthCapNote && fifthElite.youthCapNote.indexOf('上限') >= 0, '第 5 名 85+ 被压到 84 左右：' + fifthElite.potential);
yElite.players.push(fifthElite);
ok(yElite.players.filter(function (p) { return p.potential >= 85; }).length <= 4, '85+ 在训始终不超过 4 人');

// 82+ 高潜上限 7 人
const yHigh = { players: [] };
for (let i = 0; i < 7; i++) { const p = mkProspect(83); E.applyYouthPotentialCap(sCap, p, yHigh); yHigh.players.push(p); }
ok(yHigh.players.every(function (p) { return p.potential === 83; }), '7 名 82+ 高潜可正常在训');
const eighthHigh = mkProspect(84);
E.applyYouthPotentialCap(sCap, eighthHigh, yHigh);
ok(eighthHigh.potential <= 81.5 && eighthHigh.youthCapNote && eighthHigh.youthCapNote.indexOf('上限') >= 0, '第 8 名 82+ 被压到 81 左右：' + eighthHigh.potential);

// 通过 addYouthProspect 真实补苗路径也受上限约束
const sIntake = E.createInitialState('standard', { name: '补苗测试', primary: 'grassroots', secondary: 'edu' });
resAll(sIntake);
sIntake.metrics.youthPop = 300; sIntake.metrics.youthQuality = 100; sIntake.metrics.coachQuality = 100; sIntake.metrics.campusCoverage = 100;
(sIntake.clubs || []).forEach(function (c) { c.academyTier = 5; });
sIntake.youth.golden.lastGoldenTurn = sIntake.turn; // 处于冷却
sIntake.youth.golden.goldenCount = 0;
sIntake.youth.players = [];
let noteCount = 0;
for (let i = 0; i < 50; i++) {
  const p = E.addYouthProspect(sIntake, { age: 15 });
  if (p.youthCapNote) noteCount++;
}
ok(sIntake.youth.players.every(function (p) { return p.potential < 88; }), 'addYouthProspect 在冷却期不会补出 88+ 黄金一代');
ok(noteCount > 0, 'addYouthProspect 对被压潜力的苗子写入上限说明（' + noteCount + ' 人）');
ok(sIntake.youth.players.filter(function (p) { return p.potential >= 85; }).length <= 4 && sIntake.youth.players.filter(function (p) { return p.potential >= 82; }).length <= 7, '真实补苗后仍满足 85+/82+ 人数上限');

// 年度一线队新苗（来自俱乐部青训与校园体系）也受黄金一代冷却约束
const sGen = E.createInitialState('standard', { name: '新苗测试', primary: 'grassroots', secondary: 'edu' });
resAll(sGen);
sGen.metrics.youthPop = 300; sGen.metrics.youthQuality = 100; sGen.metrics.coachQuality = 100;
(sGen.clubs || []).forEach(function (c) { c.academyTier = 5; });
sGen.youth.golden.lastGoldenTurn = sGen.turn; sGen.youth.golden.goldenCount = 0;
sGen.half = 1; sGen.quarter = 1; sGen.events.pending = []; sGen.career.pendingDecision = null;
const repGen = E.advanceTurn(sGen);
ok(repGen && repGen.newgens && repGen.newgens.length >= 1 && repGen.newgens.every(function (x) { return x.potential < 88; }), '满青训且冷却期时，年度一线队新苗潜力不会刷出 88+：' + JSON.stringify((repGen && repGen.newgens || []).map(function (x) { return x.potential; })));

/* ============================================================
 * 5) 接班人失败（偏离预设/腐败/成绩差）与重新出山补选
 * ============================================================ */
console.log('\n-- 5. 接班人失败与复出竞选 --');
function makeHandover(seed, opts) {
  opts = opts || {};
  const s = E.createInitialState('standard', { name: '复出者', primary: 'players', secondary: 'media' });
  resAll(s);
  s.turn = 8; s.events.pending = []; s.rngState = seed;
  s.policies = { campus_football: 2, dual_track: 2, coach_pipeline: 2, technical_style: 3, youth_league: 2, study_abroad: 2, national_team: 2, women_football: 1, youth_protection: 1, fan_culture: 1, key_cities: 1, anti_corruption: 1 };
  Object.assign(s.metrics, { integrity: 18, fanTrust: 22, seniorStrength: 42, youthQuality: 30, leagueHealth: 28, commercial: 30, campusCoverage: 20, coachQuality: 30, youthStrength: 28, womenStrength: 40 });
  s.risk = 72; s.funds = 15; s.political = 18;
  s.career.pendingDecision = 'term_end';
  s.career.lastTermResult = { eligible: false, total: 35, grade: 'D', goalsMet: 0, reasons: ['测试'] };
  s.lastEvaluation = s.career.lastTermResult;
  const r = E.startSuccessorEpilogue(s, opts.successor || 'huang');
  return { s: s, r: r };
}
let failRun = null, corruptRun = null;
for (let attempt = 0; attempt < 32 && (!failRun || !corruptRun); attempt++) {
  const o = makeHandover(100 + attempt * 7919);
  if (o.r.ok && o.r.epilogue && o.r.epilogue.successorFailed && !failRun) failRun = o;
  if (o.r.ok && o.r.epilogue && o.r.epilogue.successorCorruption && o.r.epilogue.successorCorruption.happened && !corruptRun) corruptRun = o;
}
ok(!!failRun, '存在接班人失败结局');
const fRes = failRun.r, fs2 = failRun.s, epF = fRes.epilogue;
ok(fRes.successorFailed === true && epF.successorFailed === true && epF.comebackAvailable === true, '接班人失败标记写入结局与 epilogue');
ok(epF.failureReasons.length >= 1 && epF.failureReasons.every(function (x) { return x.length > 10; }), '失败原因具体列出：' + epF.failureReasons.join(' / '));
ok(epF.deviated === true && epF.policyHandover.repealed.length > 0, '接班人偏离预设、撤销前任政策被记录：' + epF.policyHandover.repealed.length + ' 项');
ok(fs2.gameOver && fs2.gameOver.successorFailed === true && fs2.gameOver.comebackAvailable === true && fs2.gameOver.comebackAttempts === 0, 'gameOver 写入可复出补选状态');
ok(fs2.gameOver.reason.indexOf('重新出山') >= 0 && fs2.gameOver.reason.indexOf('补选') >= 0, '结局文案提示玩家可重新出山补选');
ok(fs2.career.status === 'ended' && fs2.career.termsLog[fs2.career.termsLog.length - 1].outcome.indexOf('接班人失败') >= 0, '任期履历记录接班人失败');
ok(epF.summary.indexOf('未能完成你的改革预设') >= 0, 'epilogue 总结说明失败');

if (corruptRun) {
  const epC = corruptRun.r.epilogue, sc = corruptRun.s;
  ok(epC.successorCorruption.happened === true && epC.failureReasons[0].indexOf('立案') >= 0, '接班人腐败落马触发并写入失败原因');
  ok(epC.evaluation.grade === 'E' && epC.evaluation.total <= 38, '腐败落马导致接班人评价降为 E 级');
  ok(sc.news.some(function (n) { return n.title.indexOf('涉嫌严重违纪违法被立案审查调查') >= 0; }), '腐败落马生成官方新闻');
} else {
  ok(false, '未找到腐败落马场景（随机种子覆盖不足）');
}

// 复出竞选资格校验
const scb = fs2;
ok(E.runSuccessorComeback(scb, []).ok === false, '未选够 2 项承诺不能参加补选');
const promos = E.getElectionPromises(scb);
const resultPromises = promos.filter(function (p) { return p.isResult; });
const normalPromises = promos.filter(function (p) { return !p.isResult; });
ok(resultPromises.length >= 1 && normalPromises.length >= 2, '补选承诺池包含成绩承诺与普通承诺');
const badNoResult = E.runSuccessorComeback(scb, [normalPromises[0].id, normalPromises[1].id]);
ok(badNoResult.ok === false && badNoResult.reason.indexOf('成绩承诺') >= 0, '2 项承诺中没有成绩承诺时拒绝提交');
const goodPick = [resultPromises[0].id, normalPromises[0].id];
const freshNoOver = E.createInitialState('standard');
ok(E.runSuccessorComeback(freshNoOver, goodPick).ok === false, '没有接班人失败结局时不能复出参选');
const manualOver = E.createInitialState('standard');
manualOver.gameOver = { successor: true, evaluation: { total: 70, grade: 'B' }, reason: '接班人完成任期' };
ok(E.runSuccessorComeback(manualOver, goodPick).ok === false, '接班人正常完成任期时不能复出参选');

// 补选失利：可调整承诺再次尝试
const termBefore = scb.career.termNumber;
seedWhere(scb, function (r) { return r > 0.995; }, 'comeback lose');
const loseRes = E.runSuccessorComeback(scb, goodPick);
ok(loseRes.ok === true && loseRes.win === false, '补选可能失利（支持度不足）');
ok(scb.gameOver && scb.gameOver.successorFailed === true && scb.gameOver.comebackAttempts === 1, '补选失利后仍保留复出资格并记录尝试次数');
ok(scb.career.status === 'ended' && scb.career.termNumber === termBefore, '补选失利不改变任期与职务状态');
ok(scb.career.lastElection && scb.career.lastElection.win === false && loseRes.support > 0 && loseRes.opponent > 0, '补选失利保存上次选举结果');
ok(scb.news.some(function (n) { return n.title.indexOf('未获足够支持') >= 0 && n.title.indexOf('复出者') >= 0; }), '补选失利生成新闻与再次尝试提示');
ok(loseRes.message.indexOf('再次尝试') >= 0, '失利提示可调整承诺再次尝试');

// 再次补选并胜选：清除 gameOver、恢复主席身份、开启新任期
const careerPromisesBefore = scb.career.promises.length;
const newsCountBefore = scb.news.length;
seedWhere(scb, function (r) { return r < 0.001; }, 'comeback win');
const winRes = E.runSuccessorComeback(scb, goodPick);
ok(winRes.ok === true && winRes.win === true && winRes.returned === true, '调整承诺后赢得补选');
ok(scb.gameOver === null, '胜选后清除 gameOver');
ok(scb.career.status === 'president' && scb.career.departmentId === null && scb.career.successor === null && scb.career.pendingDecision === null, '胜选后恢复足协主席身份并清理接班人/部门状态');
ok(scb.career.termNumber === termBefore + 1 && scb.term === scb.career.termNumber && scb.career.termStartTurn === scb.turn, '胜选后开启新一届任期：' + winRes.termLabel);
ok(scb.career.promises.length === 2 && scb.career.promises.indexOf(goodPick[0]) >= 0 && scb.career.promises.indexOf(goodPick[1]) >= 0, '新任期采用补选承诺');
ok(scb.flags.reelected === true && !scb.flags.epilogue && !scb.flags.forcedOut, '胜选后清理结局标记');
ok(scb.ap > 0 && scb.events && Array.isArray(scb.events.pending), '胜选后重置行动点并生成新任期事件');
ok(scb.news.some(function (n) { return n.title.indexOf('前主席复出者重新出山当选') >= 0 && n.title.indexOf(winRes.termLabel) >= 0; }), '胜选生成复出当选新闻');
ok(winRes.attempts === 2 && winRes.promises.length === 2 && winRes.probability > 0 && winRes.probability <= 0.92, '第二次补选按第 2 次尝试计算并采用新承诺：' + winRes.attempts + ' 次，概率 ' + winRes.probability);
ok(E.runSuccessorComeback(scb, goodPick).ok === false, '已复出成功后不能重复补选');
const afterWinHtml = V.overview(scb, {});
ok(clean(afterWinHtml) && afterWinHtml.indexOf('复出者') >= 0 && afterWinHtml.indexOf('主席办公室') >= 0, '复出后总览恢复主席视图');
const afterPoliciesHtml = V.policies(scb, { policyDomain: 'all' });
ok(clean(afterPoliciesHtml) && afterPoliciesHtml.indexOf('复出者 的发展倾向') >= 0, '复出后政策页正常');

/* ============================================================
 * 6) 旧存档迁移、页签渲染与规则手册
 * ============================================================ */
console.log('\n-- 6. 旧存档迁移与页面渲染 --');
const oldSave = E.createInitialState('standard');
resAll(oldSave);
delete oldSave.profile;
delete oldSave.policyPlans;
delete oldSave.youth.golden;
const migrated = E.migrateState(oldSave);
ok(migrated.profile && migrated.profile.name === '陈远' && D.DIRECTION_MAP[migrated.profile.primary] && migrated.profile.secondary !== migrated.profile.primary, '旧存档补全默认主席资料');
ok(migrated.policyPlans && typeof migrated.policyPlans === 'object', '旧存档补全政策计划档案');
ok(migrated.youth.golden && Array.isArray(migrated.youth.golden.history) && typeof migrated.youth.golden.lastGoldenTurn === 'number', '旧存档补全青训 golden 状态');
ok(E.getPolicyAttemptInfo(migrated, POLICY_ID) && E.getPolicyAttemptInfo(migrated, POLICY_ID).planName, '迁移后旧存档可继续部署政策');
const oldSave2 = E.createInitialState('standard', { name: '保留者', primary: 'edu', secondary: 'capital' });
resAll(oldSave2);
delete oldSave2.policyPlans; delete oldSave2.youth.golden;
E.migrateState(oldSave2);
ok(oldSave2.profile.name === '保留者' && oldSave2.profile.primary === 'edu' && oldSave2.profile.secondary === 'capital', '迁移保留已有玩家资料');
const migratedHtml = V.policies(oldSave2, { policyDomain: 'all' });
ok(clean(migratedHtml) && migratedHtml.indexOf('保留者 的发展倾向') >= 0 && migratedHtml.indexOf('体教融合') >= 0, '迁移后政策页正常展示资料与计划');

const tabs = ['overview', 'finance', 'enterprises', 'policies', 'youth', 'league', 'clubs', 'agents', 'national', 'women', 'overseas', 'city', 'media', 'fans', 'society', 'governance', 'law', 'rulebook', 'saves'];
const uiState = { policyDomain: 'all', mediaFilter: 'all', overseasRegion: 'all', overseasTier: 'all', leagueTier: 'csl', amateurRegion: 'north', enterpriseSector: 'all', cityDraft: {}, citySelected: null, cityPlanning: false };
const renderState = E.createInitialState('standard', { name: '全页测试', primary: 'players', secondary: 'grassroots' });
resAll(renderState);
let badViews = [];
tabs.forEach(function (t) {
  try {
    const h = V[t](renderState, uiState);
    if (!clean(h) || h.length < 100) badViews.push(t);
  } catch (e) { badViews.push(t + ':' + (e && e.message)); }
});
ok(badViews.length === 0, '19 个页签在新开局下全部渲染干净：' + (badViews.join(', ') || 'OK'));
let badViews2 = [];
tabs.forEach(function (t) {
  try {
    const h = V[t](fs2, uiState);
    if (!clean(h) || h.length < 100) badViews2.push(t);
  } catch (e) { badViews2.push(t + ':' + (e && e.message)); }
});
ok(badViews2.length === 0, '接班人失败结局状态下 19 个页签渲染干净：' + (badViews2.join(', ') || 'OK'));

const ruleHtml = V.rulebook(renderState, {});
['主席姓名、发展倾向与方向派系', '政策改革细分与实施失败重试', '青训黄金一代上限与选材规律', '接班人失败与出山复出竞选'].forEach(function (title) {
  ok(ruleHtml.indexOf(title) >= 0, '规则手册收录：' + title);
});

const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
ok(appSrc.indexOf('player-name-input') >= 0 && appSrc.indexOf('data-action="pick-direction"') >= 0 && appSrc.indexOf('data-kind="primary"') >= 0 && appSrc.indexOf('data-kind="secondary"') >= 0, '落地页含姓名输入与倾向选择控件');
ok(appSrc.indexOf('renderComebackModal') >= 0 && appSrc.indexOf('open-successor-comeback') >= 0 && appSrc.indexOf('run-successor-comeback') >= 0 && appSrc.indexOf('toggle-comeback-promise') >= 0, '结局/补选交互入口完整');
const cssSrc = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
['.profile-setup', '.dir-grid', '.dir-card', '.profile-banner', '.policy-profile-banner', '.plan-box', '.golden-note', '.comeback-offer'].forEach(function (sel) {
  ok(cssSrc.indexOf(sel) >= 0, '样式包含：' + sel);
});

console.log(fails ? '\n' + fails + ' TEST(S) FAILED' : '\nALL NEW FEATURES TESTS PASSED');
process.exit(fails ? 1 : 0);
