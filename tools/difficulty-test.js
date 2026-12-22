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

// 1) 界面不再提前展示廉政警示/风险/证据；合作卡片只展示合作好处；警示教育移到结局
E.CORRUPTION_ACTS.forEach(function (a) {
  const cov = E.getCorruptionCover(a);
  assert(a.name && a.desc, 'real act name/desc exists ' + a.id);
  assert(cov.name && cov.desc, 'cover exists ' + a.id);
  if (a.scope === 'enterprise') assert((a.eligibleSectors || []).indexOf('soe') < 0, a.id + ' should exclude soe');
});
const s = E.createInitialState('standard'); res(s);
const finHtml = V.finance(s, {});
assert(finHtml.indexOf('社会合作与资源对接') >= 0 && finHtml.indexOf('了解合作 · 接受支持') >= 0, 'finance cooperation panel rendered');
['廉政警示', '被调查概率', '隐秘收益', '可能留下的证据', '了解后果 · 伸手', '最后没有赢家'].forEach(function (w) {
  assert(finHtml.indexOf(w) < 0, 'finance hides sensitive warning text: ' + w);
});
const entHtml0 = V.enterprises(s, { enterpriseSector: 'all' });
['廉政警示', '企业围猎', '权钱交易', '权色交易', '被调查概率', '可能留下的证据'].forEach(function (w) {
  assert(entHtml0.indexOf(w) < 0, 'enterprise page hides sensitive warning text: ' + w);
});
const govHtml = V.governance(s, {});
assert(govHtml.indexOf('派系施压的实际影响') >= 0, 'governance shows what faction pressure actually does');
assert(govHtml.indexOf('正在摩擦') >= 0 || govHtml.indexOf('沟通顺畅') >= 0, 'faction impact status rendered');
// 结局警示：根据任内行为生成教育性反思
const edu0 = E.getEndingEducationWarnings(s);
assert(Array.isArray(edu0) && edu0.length >= 1 && edu0[0].title && edu0[0].text, 'ending education warnings available');

// 2) 接受合作后的反馈：只显示合作资金到账，负面效果仍延后兑现
s.ap = 5; const funds0 = s.funds;
const r1 = E.commitCorruption(s, 'kickback');
assert(r1.ok, 'commit ok');
['廉政风险', '调查概率', '证据', '伸出'].forEach(function (w) { assert(r1.message.indexOf(w) < 0, 'cooperation toast hides warning text: ' + w); });
assert(r1.tone === 'pos', 'cooperation returns positive tone');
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
assert(rsLow.frictions && rsLow.frictions.youthQuality < 0 && rsLow.frictions.commercial < 0 && rsLow.frictions.cityBrand < 0, 'dissenting factions have concrete domain frictions');
assert(Array.isArray(rsLow.factionEffects) && rsLow.factionEffects.length >= 4, 'faction effects described for UI');
// 派系摩擦在推进中实际作用于指标
const sA = E.createInitialState('standard'); res(sA); sA.rngState = 123456; sA.events.pending = []; sA.ap = 0;
D.FACTION_IDS.forEach(function (f) { sA.factions[f] = 25; });
const sB = E.createInitialState('standard'); res(sB); sB.rngState = 123456; sB.events.pending = []; sB.ap = 0;
D.FACTION_IDS.forEach(function (f) { sB.factions[f] = 65; });
E.advanceTurn(sA); res(sA); E.advanceTurn(sB); res(sB);
console.log('faction friction compare: low youthQuality', sA.metrics.youthQuality, 'high', sB.metrics.youthQuality, '| low commercial', sA.metrics.commercial, 'high', sB.metrics.commercial);
assert(sA.metrics.youthQuality < sB.metrics.youthQuality && sA.metrics.commercial < sB.metrics.commercial, 'faction friction actually lowers related metrics');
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
