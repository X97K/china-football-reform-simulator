/* 连任 / 新任期重新选择承诺测试：完成上一届承诺后继续参选，可以改选其他承诺（至少 1 项成绩承诺） */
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
function assert(c, m) { if (!c) throw new Error('ASSERT FAIL: ' + m); }
function clear(s) { let g = 0; while (s.events.pending.length && g++ < 40) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }
function fresh() { const s = E.createInitialState('standard'); clear(s); s.ap = 5; s.funds = 200; s.events.pending = []; return s; }
function atTermEnd(s) {
  s.career.pendingDecision = 'term_end';
  s.career.lastTermResult = { eligible: true, total: 72, grade: 'A', goalsMet: 3, promises: [] };
  s.turn = 8; s.flags.forcedOut = null;
  return s;
}

// 1) 上一届承诺（U17 国少重返世界杯 + 青训十年计划）已完成并结算；连任时改选全新的 2 项承诺
{
  const s = fresh();
  E.setStartPromises(s, ['result_u17_wc', 'youth_ten']);
  s.career.termStartTurn = 0;
  Object.assign(s.metrics, { youthQuality: 60, youthPop: 20, campusCoverage: 60 });
  s.national.results.unshift({ team: 'u17', tier: 4, turn: 0, code: 'u17_afc', name: 'U17 亚洲杯', label: '四强', headline: 'U17 亚洲杯四强' });
  assert(E.evaluatePromises(s, 0).every(function (p) { return p.met; }), 'previous promises both met before renewal');
  atTermEnd(s);
  const r = E.continuePresident(s, ['result_senior', 'league_revival']);
  assert(r.ok, 'continuePresident accepts new different promises: ' + r.reason);
  assert(s.career.termNumber === 2 && s.term === 2 && s.career.termStartTurn === 8, 'term advanced after renewal');
  assert(s.career.promises.length === 2 && s.career.promises.indexOf('result_senior') >= 0 && s.career.promises.indexOf('league_revival') >= 0, 'new promises stored: ' + JSON.stringify(s.career.promises));
  assert(s.career.promises.indexOf('result_u17_wc') < 0 && s.career.promises.indexOf('youth_ten') < 0, 'old promises are replaced, not kept');
  const now = E.evaluatePromises(s);
  assert(now.length === 2 && now.some(function (p) { return p.title === '国家队大赛硬成绩'; }) && now.some(function (p) { return p.title === '联赛振兴与俱乐部造血'; }), 'new term evaluates new promises: ' + JSON.stringify(now.map(function (p) { return p.title; })));
  const ovHtml = V.overview(s, {});
  const pStart = ovHtml.indexOf('本届承诺');
  const pEnd = pStart >= 0 ? ovHtml.indexOf('</section>', pStart) : -1;
  const promisePanel = pStart >= 0 ? ovHtml.slice(pStart, pEnd > pStart ? pEnd : pStart + 3000) : '';
  assert(promisePanel.indexOf('国家队大赛硬成绩') >= 0 && promisePanel.indexOf('联赛振兴与俱乐部造血') >= 0, 'overview promise panel shows new term promises');
  assert(promisePanel.indexOf('U17 国少重返世界杯') < 0 && promisePanel.indexOf('青训十年计划') < 0, 'overview promise panel no longer shows previous term promises');
  assert(s.news.some(function (n) { return n.title.indexOf('继续连任') >= 0 && n.summary.indexOf('国家队大赛硬成绩') >= 0; }), 'renewal news announces new promises');
  // 也可以把上一届承诺重新选上（延续）
  const s2 = fresh(); E.setStartPromises(s2, ['result_u17_wc', 'youth_ten']); atTermEnd(s2);
  const r2 = E.continuePresident(s2, ['result_u17_wc', 'youth_ten']);
  assert(r2.ok && s2.career.promises.indexOf('result_u17_wc') >= 0, 'can also keep the same promises');
}

// 2) 非法的新任期承诺会被拒绝，且不会推进任期（仍停留在任期考核节点）
{
  const s = fresh();
  E.setStartPromises(s, ['result_u17_wc', 'youth_ten']);
  atTermEnd(s);
  const badNoResult = E.continuePresident(s, ['youth_ten', 'clean_fa']);
  assert(!badNoResult.ok && badNoResult.reason.indexOf('成绩承诺') >= 0, 'reject new-term promises without result promise: ' + badNoResult.reason);
  const badOnlyOne = E.continuePresident(s, ['result_senior']);
  assert(!badOnlyOne.ok && /2 项/.test(badOnlyOne.reason), 'reject only 1 promise: ' + badOnlyOne.reason);
  const badDup = E.continuePresident(s, ['result_senior', 'result_senior']);
  assert(!badDup.ok, 'reject duplicate promises');
  const badUnknown = E.continuePresident(s, ['result_senior', 'not_a_promise']);
  assert(!badUnknown.ok, 'reject unknown promise id');
  assert(s.career.termNumber === 1 && s.career.pendingDecision === 'term_end', 'state stays at term end after rejected promise picks');
  assert(s.career.promises.indexOf('result_u17_wc') >= 0, 'previous promises unchanged after rejected picks');
}

// 3) 兼容旧接口：不传承诺时沿用上一届承诺；startSecondTerm 也支持传入新承诺
{
  const s = fresh();
  E.setStartPromises(s, ['result_senior', 'clean_fa']);
  atTermEnd(s);
  const r = E.continuePresident(s);
  assert(r.ok && s.career.promises.indexOf('result_senior') >= 0 && s.career.promises.indexOf('clean_fa') >= 0, 'legacy call without promises keeps previous promises');
  const s2 = fresh();
  E.setStartPromises(s2, ['result_senior', 'clean_fa']);
  s2.career.pendingDecision = 'term_end'; s2.turn = 8; s2.career.lastTermResult = { eligible: true, total: 70, grade: 'A', goalsMet: 3 };
  const r2 = E.startSecondTerm(s2, ['result_u20_wc', 'league_revival']);
  assert(r2.ok && s2.career.promises.indexOf('result_u20_wc') >= 0 && s2.career.promises.indexOf('league_revival') >= 0, 'startSecondTerm passes new promises through: ' + (r2.reason || ''));
}

// 4) 前端流程：继续参选先打开“新任期承诺”选择界面，再提交所选承诺
{
  const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert(appSrc.indexOf('renderTermPromisesModal') >= 0, 'term promises modal exists');
  assert(appSrc.indexOf("case 'confirm-term-promises'") >= 0 && appSrc.indexOf("case 'toggle-term-promise'") >= 0, 'term promise handlers exist');
  assert(appSrc.indexOf("ui.modal = { type: 'termPromises', promises: [] };") >= 0, 'continue-president opens termPromises modal');
  assert(appSrc.indexOf('E.continuePresident(state, ps)') >= 0, 'confirm handler submits selected promises to continuePresident');
  assert(appSrc.indexOf('可以延续之前的承诺，也可以改选其他承诺') >= 0, 'modal explains new promise choices');
  assert(appSrc.indexOf('公布新任期承诺') >= 0, 'tenure modal button mentions new term promises');
}

console.log('ALL RENEWAL PROMISES TESTS PASSED');
