/* 新难度机制测试：node tools/difficulty-test.js */
const path = require('path');
const root = path.join(__dirname, '..');
require(path.join(root, 'js/data.js'));
require(path.join(root, 'js/data-ext.js'));
const E = require(path.join(root, 'js/engine.js'));
const D = global.CFR_DATA;
global.window = global; global.CFR_ENGINE = E;
require(path.join(root, 'js/ui-kit.js'));
require(path.join(root, 'js/views.js'));
const V = global.CFR_VIEWS;
function assert(c, m) { if (!c) throw new Error('ASSERT FAIL: ' + m); }
function res(s) { let g = 0; while (s.events.pending.length && g++ < 30) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }

// 1) 廉政警示：权力寻租不再被包装成只展示好处的“合作机会”，而是明确标注性质、风险、证据与后果
E.CORRUPTION_ACTS.forEach(function (a) {
  const cov = E.getCorruptionCover(a);
  assert(a.name && a.desc, 'real act name/desc exists ' + a.id);
  assert(cov.name && cov.desc, 'cover exists ' + a.id);
  if (a.scope === 'enterprise') assert((a.eligibleSectors || []).indexOf('soe') < 0, a.id + ' should exclude soe');
});
const s = E.createInitialState('standard'); res(s);
const finHtml = V.finance(s, {});
assert(finHtml.indexOf('廉政警示') >= 0 && finHtml.indexOf('权力寻租：贪腐、赌球博彩与权色钱权交易') >= 0, 'finance integrity warning panel');
assert(finHtml.indexOf('被调查概率') >= 0 && finHtml.indexOf('隐秘收益') >= 0 && finHtml.indexOf('可能留下的证据') >= 0 && finHtml.indexOf('了解后果 · 伸手') >= 0, 'finance page shows risk/evidence/warning');
assert(finHtml.indexOf('了解合作') < 0, 'old cover CTA removed');
const govHtml = V.governance(s, {});
// 派系界面仍不展示派系阻抗数值或风险档案提示，阻抗仍在引擎内计算
assert(govHtml.indexOf('派系阻抗') < 0 && govHtml.indexOf('风险档案') < 0 && govHtml.indexOf('被调查概率') < 0, 'governance hides resistance/risk hints');

// 2) 伸手后的反馈：明确提示廉政风险、调查概率与证据，负面效果仍延后兑现
s.ap = 5; const funds0 = s.funds;
const r1 = E.commitCorruption(s, 'kickback');
assert(r1.ok, 'commit ok');
assert(r1.message.indexOf('廉政风险') >= 0 && r1.message.indexOf('调查') >= 0 && r1.message.indexOf('证据') >= 0, 'warning toast: ' + r1.message);
assert(r1.tone === 'neg', 'commit corruption returns warning tone');
assert(s.funds > funds0, 'funds increased immediately');
const act0 = s.corruption.acts[0];
assert(act0.deferred && act0.deferred.integrity < 0, 'negative effects deferred');
assert(s.metrics.integrity === 50 + 0 || s.metrics.integrity > 42, 'integrity not yet heavily hit'); // initial 50
const beforeLateIntegrity = s.metrics.integrity;
const late = E.processOldDeals(s, 'late');
assert(late && s.flags.oldDealsLate && s.metrics.integrity < beforeLateIntegrity, 'late exposure applies deferred effects');
const exit = E.processOldDeals(s, 'exit');
assert(exit && s.flags.oldDealsExposed && s.flags.legacyPenalty > 0, 'exit audit sets penalty');
const ev = E.evaluateTenure(s);
assert(ev.legacy.title.indexOf('带病') >= 0, 'legacy tainted: ' + ev.legacy.title);
assert(ev.reasons.some(r => r.indexOf('旧账') >= 0), 'legacy penalty reason present');

// 3) 派系阻抗：普通/困难有明显阻抗，试玩较弱
function resistAt(diff, lowFactions) {
  const st = E.createInitialState(diff); res(st);
  if (lowFactions) lowFactions.forEach(f => { st.factions[f] = 35; });
  return E.getFactionResistance(st);
}
const rt = resistAt('trial'), rs = resistAt('standard'), rh = resistAt('hard');
console.log('resistance baseline:', 'trial', rt.penalty, 'standard', rs.penalty, 'hard', rh.penalty);
assert(rs.penalty > rt.penalty && rh.penalty > rs.penalty, 'difficulty scales resistance');
const rsLow = resistAt('standard', ['local', 'capital', 'edu', 'players']);
assert(rsLow.penalty > rs.penalty, 'dissenting factions increase resistance');
assert(rsLow.politicalDrain > rs.politicalDrain, 'dissent increases political drain');
// 派系阻抗在推进中扣政治资本
const s2 = E.createInitialState('hard'); res(s2);
const rjHard = E.getFactionResistance(s2);
E.advanceTurn(s2); res(s2);
console.log('hard resistance drain per half-year:', rjHard.politicalDrain, 'penalty:', rjHard.penalty);
assert(rjHard.politicalDrain >= 0.8 && rjHard.penalty >= 0.3, 'hard mode has real resistance drain');

// 4) 成绩差 → 各派系与国企/企业转向
const s3 = E.createInitialState('standard'); res(s3);
// 大幅拉低成绩相关指标
s3.metrics.seniorStrength = 38; s3.metrics.fanTrust = 30; s3.metrics.leagueHealth = 35;
s3.national.results = [{ name: 'test', team: 'senior', tier: 1, headline: '惨败' }];
console.log('team performance (poor):', E.getTeamPerformance(s3));
const fBefore = Object.assign({}, s3.factions);
const soeW0 = s3.enterprises.items['zhongjia'] ? s3.enterprises.items['zhongjia'].willing : null;
s3.ap = 0;
// 清掉事件、推进两个季度到半年结算
for (let i = 0; i < 2; i++) { res(s3); const r = E.advanceTurn(s3); assert(r, 'advance ' + i); }
let dropped = 0; D.FACTION_IDS.forEach(f => { if (s3.factions[f] < fBefore[f]) dropped++; });
console.log('factions drifted down:', dropped, 'political', s3.political, 'politics news:', s3.news.filter(n => n.tag === '企业政治').length);
assert(dropped >= 4, 'poor performance causes broad faction drift');
// 多推进几个半年，检查企业政治动作与国企反应
for (let i = 0; i < 6; i++) { res(s3); if (s3.career.pendingDecision) break; E.advanceTurn(s3); }
const pnews = s3.news.filter(n => n.tag === '企业政治');
console.log('enterprise politics news after poor run:', pnews.length, pnews.slice(0, 2).map(n => n.title).join(' | '));
assert(pnews.length > 0, 'enterprise/faction switching news generated');

// 5) 企业政治与国企设定
const s4 = E.createInitialState('standard'); res(s4);
const ov = E.getEnterprisesOverview(s4);
assert(ov.politicsLog && Array.isArray(ov.politicsLog), 'politics overview');
const soe = ov.list.find(x => x.def.sector === 'soe');
assert(soe && soe.nonInterfere === true, 'soe marked non-interfering');
const soeDeal = E.getEnterpriseDealState(s4, soe.def.id, 'sponsor');
assert(soeDeal.preview.soeLimited === true, 'soe deal limited');
const entHtml = V.enterprises(s4, { enterpriseSector: 'all' });
assert(entHtml.indexOf('企业政治与派系动向') >= 0 && entHtml.indexOf('国企/央企 · 不干预足协权力') >= 0, 'enterprise politics UI');
// 非 SOE 企业政治属性
const nonSoe = ov.list.find(x => !x.nonInterfere);
assert(nonSoe.politics && nonSoe.politics.backFaction, 'non-soe has back faction');

console.log('ALL NEW DIFFICULTY TESTS PASSED');
