/* 退役名宿：教练/足协派系/违法失范路径与事件；企业：多方向多企业同时合作与独家权益 */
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
function assert(c, m) { if (!c) throw new Error('ASSERT FAIL: ' + m); }
function clearPending(s) { let g = 0; while (s.events.pending.length && g++ < 40) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }

// ============ 1) 退役名宿新路径与足协派系 ============
['fixing_organizer', 'corrupt_broker', 'laundering_host', 'vice_party_organizer', 'doping_supplier'].forEach(function (id) {
  assert(D.RETIRE_CAREERS[id] && D.RETIRE_CAREERS[id].name && D.RETIRE_CAREERS[id].tone === 'neg', 'new retire career def: ' + id);
});
const s = E.createInitialState('standard');
clearPending(s);
E.getAlumniOverview(s);

const p = { discipline: 34, fame: 42, ovr: 72, age: 34, style: 'possession', pos: '前锋' };
const mkRec = function (name, extra) { return Object.assign({ id: 'r_' + name, name: name, age: 34, ovr: 72, style: 'possession', pos: '前锋', reason: 'age' }, extra || {}); };
const recFix = mkRec('林铁脚');
E.assignRetiredCareer(s, p, recFix, { forcePath: 'fixing_organizer' });
s.retiredPlayers.push(recFix);
assert(recFix.career.path === 'fixing_organizer' && /赌球|假球/.test(recFix.career.org + recFix.career.note), 'fixing organizer career created');
assert(s.flags.alumniBettingRing === true, 'betting ring flag set');

const recLaunder = mkRec('周夜场');
E.assignRetiredCareer(s, p, recLaunder, { forcePath: 'laundering_host' });
s.retiredPlayers.push(recLaunder);
const recParty = mkRec('吴派对');
E.assignRetiredCareer(s, p, recParty, { forcePath: 'vice_party_organizer' });
s.retiredPlayers.push(recParty);
const recDope = mkRec('郑药贩');
E.assignRetiredCareer(s, p, recDope, { forcePath: 'doping_supplier' });
s.retiredPlayers.push(recDope);
assert(s.flags.alumniDopingRing === true, 'doping ring flag set');
const recBroker = mkRec('钱掮客');
E.assignRetiredCareer(s, p, recBroker, { forcePath: 'corrupt_broker' });
s.retiredPlayers.push(recBroker);

// 退役转教练与足协派系
const pCoach = { discipline: 68, fame: 46, ovr: 74, age: 35, style: 'press', pos: '中场' };
const recCoach = mkRec('孙少帅');
E.assignRetiredCareer(s, pCoach, recCoach, { forcePath: 'head_coach' });
s.retiredPlayers.push(recCoach);
assert(E.getYouthCoachOverview(s).market.some(function (c) { return c.coach.name === '孙少帅'; }), 'retired player enters youth coach market');
assert(E.getNationalCoachOverview(s).market.some(function (c) { return c.coach.name === '孙少帅'; }), 'retired player enters national coach market');

const pcBefore = s.political;
const recOfficial = mkRec('陈官员');
E.assignRetiredCareer(s, pCoach, recOfficial, { forcePath: 'fa_official' });
s.retiredPlayers.push(recOfficial);
assert(recOfficial.career.factionId && recOfficial.career.factionName, 'fa official assigned a faction');
assert(/主席派|铁腕|体教|地方|演讲|战术|青年|纪律/.test(recOfficial.career.factionName), 'faction name meaningful: ' + recOfficial.career.factionName);
if (recOfficial.career.factionId === 'chairman') assert(s.political >= pcBefore, 'chairman faction supports player');
else assert(recOfficial.career.factionName === D.FACTIONS[recOfficial.career.factionId].name, 'other faction name matches');

// 违法失范年度影响 & 处置
s.half = 1; s.turn = 2;
const integBefore = s.metrics.integrity;
const rep = E.updateAlumniAtEndTurn(s, true);
assert(rep && rep.fixing === 1 && rep.laundering === 1 && rep.party === 1 && rep.doping === 1 && rep.broker === 1, 'illegal alumni counted: ' + JSON.stringify({ f: rep.fixing, l: rep.laundering, p: rep.party, d: rep.doping, b: rep.broker }));
assert(s.metrics.integrity < integBefore, 'illegal alumni lower integrity');
assert(Array.isArray(rep.warnings) && rep.warnings.some(function (w) { return /假球赌球/.test(w); }) && rep.warnings.some(function (w) { return /违禁药物/.test(w); }), 'illegal alumni warnings generated');
// 结局警示教育包含退役违法
const edu = E.getEndingEducationWarnings(s);
assert(edu.some(function (w) { return w.title === '退役不是违法的挡箭牌'; }), 'ending warning mentions illegal alumni');

// 条件事件可触发（假球案 & 派对药物案）
const evFix = E.EVENT_MAP['alumni_fixing_scandal'];
const evVice = E.EVENT_MAP['alumni_vice_drug_scandal'];
assert(evFix && evVice, 'conditional alumni illegal events registered');
assert(evFix.when(s) === true && evVice.when(s) === true, 'events trigger when illegal alumni exist');
const fxFix = evFix.choices[0].effects(s);
assert(fxFix.integrity > 0 && recFix.career.banned === true, 'crackdown choice bans fixing alumni and boosts integrity');
const fxVice = evVice.choices[0].effects(s);
assert(fxVice.integrity > 0 && recDope.career.banned === true && recParty.career.banned === true && recLaunder.career.banned === true, 'crackdown choice bans party/laundering/doping alumni');

// 反兴奋剂：违禁药物供应者提高阳性概率说明
assert(E.updateAntidopingAtEndTurn && D.RETIRE_CAREERS.doping_supplier, 'antidoping integration exists');
const sAd = E.createInitialState('standard'); clearPending(sAd);
E.getAlumniOverview(sAd);
sAd.antidoping = sAd.antidoping || {}; sAd.antidoping.program = true;
assert(/dopingRing/.test(E.updateAntidopingAtEndTurn.toString()), 'antidoping checks doping ring alumni');
const recDope2 = mkRec('药头二'); E.assignRetiredCareer(sAd, p, recDope2, { forcePath: 'doping_supplier' }); sAd.retiredPlayers.push(recDope2);
let positives = 0, totalTests = 0;
for (let i = 0; i < 12; i++) { const r = E.updateAntidopingAtEndTurn(sAd, true); if (r) { positives += r.positives; totalTests += r.testsThis; } }
assert(totalTests > 0, 'antidoping tests run with doping ring');

// 退役名宿界面展示新路径与派系
const nHtml = V.national(s, {});
assert(nHtml.indexOf('假球赌球组织者') >= 0 && nHtml.indexOf('色情派对组织者') >= 0 && nHtml.indexOf('违禁药物供应者') >= 0 && nHtml.indexOf('娱乐圈洗钱操盘手') >= 0 && nHtml.indexOf('腐败掮客') >= 0, 'alumni UI shows new illegal paths');
assert(nHtml.indexOf('当前仍在活动的违法失范退役名宿') >= 0 || nHtml.indexOf('已被叫停/查处') >= 0, 'alumni UI shows illegal activity summary/status');

// ============ 2) 企业多方向/多企业合作与独家权益 ============
const sponsorDt = E.ENTERPRISE_DEAL_TYPES.filter(function (x) { return x.id === 'sponsor'; })[0];
assert(sponsorDt && sponsorDt.exclusive === true, 'sponsor marked exclusive');
assert(E.ENTERPRISE_DEAL_TYPES.filter(function (x) { return x.id === 'club'; })[0].exclusive !== true, 'club is non-exclusive');
const ents = E.ENTERPRISES.filter(function (x) { return x.sector !== 'soe'; }).slice(0, 2);
assert(ents.length === 2, 'two enterprises available');
const entA = ents[0].id, entB = ents[1].id;
const se = E.createInitialState('standard'); clearPending(se);
se.ap = 10; se.funds = 100; se.events.pending = [];
[entA, entB].forEach(function (id) { const it = se.enterprises.items[id]; it.willing = 95; it.relation = 85; });
const rSponsorA = E.signEnterpriseDeal(se, entA, 'sponsor');
assert(rSponsorA.ok, 'enterprise A sponsor deal ok: ' + rSponsorA.reason);
const stBSponsor = E.getEnterpriseDealState(se, entB, 'sponsor');
assert(!stBSponsor.ok && /独家权益/.test(stBSponsor.reason), 'exclusive sponsor blocks other enterprise: ' + stBSponsor.reason);
const rClubA = E.signEnterpriseDeal(se, entA, 'club');
assert(rClubA.ok, 'same enterprise can sign a different direction (club): ' + rClubA.reason);
const rClubB = E.signEnterpriseDeal(se, entB, 'club');
assert(rClubB.ok, 'other enterprise can sign non-exclusive same direction (club): ' + rClubB.reason);
const stYouthB = E.getEnterpriseDealState(se, entB, 'youth');
assert(!stYouthB.ok && /上限/.test(stYouthB.reason || ''), 'quarterly category cap blocks 4th deal in state check: ' + stYouthB.reason);
const rYouthB = E.signEnterpriseDeal(se, entB, 'youth');
assert(!rYouthB.ok && /上限/.test(rYouthB.reason || ''), 'quarterly category cap still blocks 4th deal: ' + rYouthB.reason);
assert(se.enterprises.deals.length === 3, '3 active deals across 2 enterprises: ' + se.enterprises.deals.length);
assert(se.enterprises.deals.filter(function (d) { return d.entId === entA; }).length === 2 && se.enterprises.deals.filter(function (d) { return d.entId === entB; }).length === 1, 'enterprise A holds 2 directions while enterprise B signs same direction as A');
const stASponsorAgain = E.getEnterpriseDealState(se, entA, 'sponsor');
assert(!stASponsorAgain.ok && /已有在执行中的/.test(stASponsorAgain.reason), 'same enterprise same direction active blocked: ' + stASponsorAgain.reason);
const stAClubAgain = E.getEnterpriseDealState(se, entA, 'club');
assert(!stAClubAgain.ok && /已有在执行中的/.test(stAClubAgain.reason), 'same enterprise second direction active blocked: ' + stAClubAgain.reason);
const ovE = E.getEnterprisesOverview(se);
const ovA = ovE.list.filter(function (x) { return x.def.id === entA; })[0];
assert(ovA.activeDeals && ovA.activeDeals.length === 2, 'overview exposes activeDeals list');
assert(ovE.stats.activeCount === 3, 'overview active deal count updated: ' + ovE.stats.activeCount);
const eHtml = V.enterprises(se, { enterpriseSector: 'all' });
assert(eHtml.indexOf('同一企业可同时推进不同方向的合作') >= 0 && eHtml.indexOf('独家权益') >= 0 && eHtml.indexOf('执行中 · 剩余') >= 0, 'enterprise UI explains multi-deal & exclusive rules');
const appSrc = require('fs').readFileSync(path.join(root, 'js/app.js'), 'utf8');
assert(appSrc.indexOf('同一企业同一方向合同期内不能重复签约') >= 0 && appSrc.indexOf('独家权益') >= 0, 'deal modal explains new rules');

console.log('ALL ALUMNI & ENTERPRISE TESTS PASSED');
