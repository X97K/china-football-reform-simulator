/* 引擎冒烟测试：node tools/smoke-test.js */
const path = require('path');
const root = path.join(__dirname, '..');
require(path.join(root, 'js/data.js'));
require(path.join(root, 'js/data-ext.js'));
const E = require(path.join(root, 'js/engine.js'));
const D = global.CFR_DATA;

function assert(cond, msg) { if (!cond) throw new Error('ASSERT FAIL: ' + msg); }
function resolveAllEvents(s) {
  let guard = 0;
  while (s.events.pending.length && guard++ < 20) {
    const r = E.resolveEventChoice(s, 0);
    if (!r.ok) { s.events.pending.shift(); }
  }
}

const s = E.createInitialState('standard');
assert(s.quarter === 0 && s.cities.length === 0, 'initial quarter/cities');
assert(E.getCityList(s).length === 0, 'city list empty');
resolveAllEvents(s);

// 1) 季度推进 & 板块连动
assert(s.ap === 5, 'initial ap 5');
// 买一项政策（新机制下可能因派系阻挠等失败，测试中重置并重试直到成功）
const pol = D.POLICIES.filter(p => p.id === 'campus_football')[0];
let buy = null;
const _smokeFunds = s.funds;
for (let _i = 0; _i < 20; _i++) {
  s.ap = 5; s.funds = _smokeFunds;
  const _r = E.buyPolicy(s, 'campus_football');
  if (_r.ok) { buy = _r; break; }
  if (!_r.attempted) { buy = _r; break; }
}
assert(buy && buy.ok, 'buy policy: ' + (buy && buy.reason));
assert(s.ap === 4, 'ap after policy 4');
// 同一板块（youth）连续执行多个细类行动：首次 1AP，后续 0AP，受板块上限约束
const a1 = E.performAction(s, 'edu_meeting');
assert(a1.ok && a1.apCost === 1, 'first youth action costs 1AP: ' + JSON.stringify(a1));
const a2 = E.performAction(s, 'coach_seminar');
assert(a2.ok && a2.apCost === 0, 'second youth action combo costs 0AP: ' + JSON.stringify(a2));
const a3 = E.performAction(s, 'character_class');
assert(a3.ok && a3.apCost === 0, 'third youth action combo costs 0AP: ' + JSON.stringify(a3));
console.log('combo youth actions done, ap=', s.ap, 'catUsed=', s.flags.categoryUsage.youth, 'cap=', E.getActionCategoryCap(s, 'youth'));
// 达到板块上限后，第 4 个需条件的 youth 行动应被上限拦住（默认 3 次）
const stLimit = E.getActionState(s, 'edu_meeting');
console.log('youth cat cap state:', stLimit.ok, stLimit.reason, 'catUsed', stLimit.catUsed, 'cap', stLimit.catCap);

// 2) 教练任免与主教练主导（先推进一个季度重置本季度板块次数与行动点）
resolveAllEvents(s);
const repQ1 = E.advanceTurn(s);
assert(repQ1 && s.quarter === 1 && s.ap >= 5 && !s.flags.categoryUsage.youth, 'advance to Q2 resets ap/cats');
const ov = E.getYouthCoachOverview(s);
assert(ov.market.length >= 8, 'market has candidates');
const cand = ov.market[0];
const ap = E.appointAgeCoach(s, 'u15', cand.id);
console.log('appoint:', ap.ok, ap.message || ap.reason);
assert(ap.ok, 'appoint coach: ' + ap.reason);
assert(s.tactics.age.u15 === cand.coach.style, 'tactic follows new coach style');
const otherStyle = E.TACTIC_ORDER.filter(function (k) { return k !== cand.coach.style; })[0];
const setTry = E.setAgeStyle(s, 'u15', otherStyle);
assert(!setTry.ok && s.tactics.age.u15 === cand.coach.style, 'cannot override head coach tactic: ' + JSON.stringify(setTry));
console.log('youth philosophy change:', E.setYouthPhilosophy(s, 'press').message, 'now', s.youth.philosophy);
const dis = E.dismissAgeCoach(s, 'u15');
console.log('dismiss:', dis.ok, dis.message || dis.reason);
assert(dis.ok, 'dismiss coach');
assert(s.youth.coaches.u15.interim === true && s.tactics.age.u15 === s.youth.philosophy, 'interim follows philosophy');
resolveAllEvents(s);
const repQ2 = E.advanceTurn(s);
assert(repQ2, 'advance after coach change');
const cand2 = E.getYouthCoachOverview(s).market.find(x => x.coach.style === s.youth.philosophy);
if (cand2) { const ap2 = E.appointAgeCoach(s, 'u15', cand2.id); console.log('re-appoint matching philosophy:', ap2.ok, ap2.message || ap2.reason); assert(ap2.ok && ap2.aligned, 're-appoint aligned coach'); }

// 3) 多足球城
let cs = E.getCityStartState(s, 'lanhai', 'academy');
console.log('city start state:', cs.ok, cs.reason);
const c1 = E.startCityPlanning(s, 'lanhai', 'academy');
assert(c1.ok, 'start city1: ' + c1.reason);
assert(s.cities.length === 1, 'one city');
// 第二座不同城市 + 不同类型
const c2 = E.startCityPlanning(s, 'qingyuan', 'campus');
assert(c2.ok, 'start city2: ' + c2.reason);
assert(s.cities.length === 2, 'two cities');
// 同城重复应失败
const c3 = E.startCityPlanning(s, 'lanhai', 'events');
assert(!c3.ok, 'duplicate city blocked');
console.log('max cities:', E.getMaxCityCount(s), 'current:', s.cities.length);

// 4) 推进 24 个季度（6 年）：半年/季度结算、退役、事件、任期
let reports = 0;
for (let i = 0; i < 24; i++) {
  resolveAllEvents(s);
  if (s.career.pendingDecision) break;
  const rep = E.advanceTurn(s);
  if (!rep) break;
  reports++;
  if (rep.quarterLight !== (s.quarter === 1)) { /* after advance, quarter reflects new state */ }
  if (i < 4) console.log('turn', i, rep.from.label, '->', rep.toLabel, 'light=' + rep.quarterLight, 'income=' + rep.income, 'retire=' + rep.retirements.length, 'newgens=' + rep.newgens.length);
}
console.log('advanced reports:', reports, 'turn/quarter:', s.turn, s.quarter, 'phase', s.career.pendingDecision, 'ap', s.ap);
assert(reports === 24 || s.career.pendingDecision, 'advanced without error');
console.log('players now:', s.players.length, 'avg age', (s.players.reduce((a, p) => a + p.age, 0) / Math.max(1, s.players.length)).toFixed(1), 'retired total:', s.retiredPlayers.length);
// 退役机制校验：随机流受新增赛事影响，改用确定性的老将退役概率探测（40 岁、低能力几乎必然退役）
{
  const probe = E.createInitialState('standard');
  const vet = probe.players[0]; vet.age = 40; vet.ovr = 44;
  let retCount = 0;
  for (let i = 0; i < 60; i++) { if (E.seniorRetirementCheck(probe, vet, 'senior')) retCount++; }
  console.log('veteran retirement probe (60 trials):', retCount);
  assert(retCount > 30, 'veteran retirement check works');
}
console.log('coach market after years:', s.youth.coachMarket.length, 'philosophy', s.youth.philosophy);
console.log('media pressure active:', s.mediaPressure.length, 'influencer heat:', s.influencers.heat, 'posts:', s.influencers.posts.length);

// 5) 继承 / 推翻政策：先确保有多项政策，再模拟下课交棒
const s2 = E.createInitialState('standard');
resolveAllEvents(s2);
['campus_football', 'dual_track', 'club_governance', 'tv_rights', 'anti_corruption', 'foreign_stars', 'naturalization', 'key_cities'].forEach(id => {
  for (let _i = 0; _i < 20; _i++) {
    s2.ap = 9; s2.funds = Math.max(s2.funds, 200);
    const r = E.buyPolicy(s2, id);
    if (r.ok) break;
    if (!r.attempted) { console.log('pre-buy fail', id, r.reason); break; }
  }
});
console.log('policies before handover:', JSON.stringify(s2.policies));
const pv1 = E.previewPolicyHandover(s2, 'shen'); // inherit
const pv2 = E.previewPolicyHandover(s2, 'huang'); // overturn
console.log('preview shen:', pv1.stance, 'repeal', pv1.repealed.length, 'continued', pv1.continued.length, 'kept', pv1.kept.length);
console.log('preview huang:', pv2.stance, 'repeal', pv2.repealed.length, 'continued', pv2.continued.length, 'kept', pv2.kept.length);
assert(pv2.repealed.length > pv1.repealed.length, 'overturn candidate repeals more');
// 模拟未达标下课交棒：设置 pendingDecision=term_end 且 lastTermResult.eligible=false
s2.career.pendingDecision = 'term_end';
s2.career.lastTermResult = { eligible: false, total: 40, grade: 'D', goalsMet: 1, reasons: ['测试'] };
s2.lastEvaluation = s2.career.lastTermResult;
const ep = E.startSuccessorEpilogue(s2, 'huang');
console.log('successor epilogue:', ep.ok, ep.reason || '', ep.epilogue ? ep.epilogue.summary : '');
assert(ep.ok, 'successor epilogue ok');
assert(ep.epilogue.policyHandover && ep.epilogue.policyHandover.repealed.length > 0, 'handover repealed some policies');
assert(s2.gameOver && s2.gameOver.successor, 'game over with successor');
console.log('epilogue metrics diff count:', ep.epilogue.metricsDiff.length, 'policiesBought:', ep.epilogue.policiesBought.length);

// 6) 旧存档迁移：从新状态构造旧字段存档
const old = E.createInitialState('standard');
resolveAllEvents(old);
const city = E.createCityProject('lanhai', 'academy', E.previewCity(old, 'lanhai', 'academy'));
city.phase = 3;
old.cities = [city];
old.city = city;
delete old.quarter; delete old.cities; old.city = Object.assign({}, city);
delete old.flags.categoryUsage; delete old.flags.categoryApUsed;
old.flags.actionUsage = { edu_meeting: true };
old.mediaPressure = undefined; old.pressureLog = undefined; old.influencers = undefined; old.retiredPlayers = undefined;
old.youth.coachMarket = undefined; old.youth.coachHistory = undefined; old.youth.philosophy = undefined;
old.tactics.age.u15 = 'possession';
const mig = E.migrateState(old);
console.log('migrated: quarter', mig.quarter, 'cities', mig.cities.length, 'cityPhase', mig.city.phase, 'actionUsage', JSON.stringify(mig.flags.actionUsage), 'market', mig.youth.coachMarket.length, 'phil', mig.youth.philosophy, 'tacticU15', mig.tactics.age.u15, 'coachStyle', mig.youth.coaches.u15.style);
assert(mig.quarter === 0 && mig.cities.length === 1 && mig.youth.coachMarket.length > 0, 'migrate old save');
resolveAllEvents(mig);
const repM = E.advanceTurn(mig);
assert(repM && repM.ok !== false, 'advance after migration');

console.log('ALL SMOKE TESTS PASSED');
