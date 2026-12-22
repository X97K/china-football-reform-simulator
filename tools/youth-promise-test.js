/* 各年龄段国字号赛事 + 成绩承诺测试：node tools/youth-promise-test.js */
const path = require('path');
const root = path.join(__dirname, '..');
require(path.join(root, 'js/data.js'));
require(path.join(root, 'js/data-ext.js'));
const E = require(path.join(root, 'js/engine.js'));
global.window = global; global.CFR_ENGINE = E;
require(path.join(root, 'js/ui-kit.js'));
require(path.join(root, 'js/views.js'));
const V = global.CFR_VIEWS;
function assert(c, m) { if (!c) throw new Error('ASSERT FAIL: ' + m); }
function resAll(s) { let g = 0; while (s.events.pending.length && g++ < 40) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }

// 1) 开局就任承诺：必须 2 项且至少 1 项成绩承诺
const s = E.createInitialState('standard'); resAll(s);
assert(s.career.openingPromiseDone === false, 'new game starts with opening promise pending');
const promos = E.getStartPromises(s);
const resultPromos = promos.filter(p => p.isResult);
console.log('start promises total:', promos.length, 'result promises:', resultPromos.map(p => p.title).join('、'));
assert(resultPromos.length >= 5, 'has at least 5 result promises');
assert(!E.setStartPromises(s, ['youth_ten', 'clean_fa']).ok, 'reject promises without any result promise');
assert(!E.setStartPromises(s, ['result_senior']).ok, 'reject only 1 promise');
assert(!E.setStartPromises(s, ['result_senior', 'result_senior']).ok, 'reject duplicate promises');
const acc = E.setStartPromises(s, ['result_u17_wc', 'youth_ten']);
assert(acc.ok, 'accept 2 promises incl result: ' + acc.reason);
assert(s.career.openingPromiseDone && s.career.promises.length === 2, 'promises stored');
assert(!E.setStartPromises(s, ['result_senior', 'youth_ten']).ok, 'cannot set promises twice');
console.log('accepted:', acc.message);

// 1.1) 总览必须显著展示本届 2 项承诺、目标/当前进度与跳转入口
{
  const ovHtml = V.overview(s, {});
  ['本届承诺', 'U17 国少重返世界杯', '青训十年计划', '成绩承诺 · 连任硬指标', '改革承诺 · 考核加分项', '目标', '当前', '距本届任期考核', 'data-tab="national"', 'data-tab="youth"'].forEach(function (t) {
    assert(ovHtml.indexOf(t) >= 0, 'overview shows promise info: ' + t);
  });
  const pv = E.evaluatePromises(s, 0);
  assert(pv.length === 2 && pv.every(function (p) { return p.target && p.current && p.tab && typeof p.pct === 'number' && p.pct >= 0 && p.pct <= 100; }), 'evaluatePromises exposes target/current/pct/tab');
  // 每种承诺都有可读的进度说明，避免总览出现空目标
  const probe = E.createInitialState('standard'); resAll(probe);
  const ids = E.getStartPromises(probe).map(function (p) { return p.id; });
  ids.forEach(function (id) {
    probe.career.promises = [id];
    const row = E.evaluatePromises(probe, 0)[0];
    assert(row && row.id === id && row.target && row.current && row.tab && row.tab !== 'overview' && typeof row.pct === 'number', 'promise detail complete: ' + id);
  });
  // 蛰伏期未登记承诺时，总览不显示承诺面板
  const dep = E.createInitialState('standard'); resAll(dep);
  dep.career.status = 'department'; dep.career.promises = [];
  assert(V.overview(dep, {}).indexOf('本届承诺') < 0, 'overview hides promise panel when no promises');
}

// 2) 各年龄段赛事按赛历结算；U17/U20 亚洲杯四强晋级对应世界杯
{
  const g = E.createInitialState('standard'); resAll(g);
  E.setStartPromises(g, ['result_u17_wc', 'result_youth_cup']);
  Object.assign(g.metrics, { youthStrength: 92, youthQuality: 90, campusCoverage: 88, coachQuality: 85, seniorStrength: 92, womenStrength: 92, youthPop: 55 });
  let quarters = 0;
  while (g.turn < 6 && quarters < 24 && !g.career.pendingDecision) {
    resAll(g);
    g.ap = 0;
    const rep = E.advanceTurn(g);
    if (!rep) break;
    quarters++;
  }
  const codes = {};
  (g.national.results || []).forEach(r => { codes[r.code] = (codes[r.code] || 0) + 1; });
  console.log('youth comp codes recorded:', Object.keys(codes).filter(c => ['weifang', 'cyfl', 'panda', 'eaff_u15', 'u17_wwc', 'u20_wwc', 'u17_wc', 'u20_wc', 'u17_afc', 'u20_afc'].indexOf(c) >= 0).map(c => c + '×' + codes[c]).join(', '));
  ['weifang', 'cyfl', 'panda', 'eaff_u15', 'u17_wwc', 'u20_wwc', 'u17_wc', 'u20_wc'].forEach(c => assert((codes[c] || 0) > 0, 'recorded comp: ' + c));
  const ov = E.getYouthNtOverview(g, 0);
  console.log('youth overview:', ov.score, ov.summary);
  assert(ov.count > 0 && ov.top4 > 0 && ov.worldCups > 0, 'youth overview aggregates results');
  const ev = E.evaluateTenure(g);
  const pr = ev.promises.find(p => p.id === 'result_u17_wc');
  assert(pr && pr.met, 'result_u17_wc promise met after U17 World Cup run');
  assert(ev.resultPenalty === 0, 'no result penalty when result promise met');
  assert(ev.youthAdj > 0, 'youth nt results raise tenure score: ' + ev.youthAdj);
  // 视图可见
  const html = V.national(g, {});
  ['各年龄段国字号与青训赛事', 'U22 国家队', 'U19 青年队', 'U15 国少'].forEach(t => assert(html.indexOf(t) >= 0, 'national view shows ' + t));
  const ovG = V.overview(g, {});
  assert(ovG.indexOf('本届承诺') >= 0 && ovG.indexOf('已达成') >= 0, 'overview reflects met promise status');
}

// 3) 成绩承诺未达成 → 任期考核不能直接连任
{
  const u = E.createInitialState('standard'); resAll(u);
  E.setStartPromises(u, ['result_senior', 'youth_ten']);
  u.career.termStartTurn = 0;
  const ev = E.evaluateTenure(u);
  assert(ev.promises.some(p => p.isResult && !p.met), 'result promise unmet');
  assert(ev.resultPenalty === -4, 'unmet result promise penalty -4');
  assert(ev.reasons.some(r => r.indexOf('成绩承诺未达成') >= 0), 'reason mentions result promise');
  assert(!ev.eligible, 'cannot be eligible with unmet result promise');
  console.log('unmet result promise -> eligible:', ev.eligible, 'penalty:', ev.resultPenalty);
}

// 4) 参选（蛰伏期结束）：必须包含 1 项成绩承诺，且梯队战绩计入支持度
{
  const e = E.createInitialState('standard'); resAll(e);
  e.career.status = 'department';
  e.career.departmentId = Object.keys(E.DEPARTMENT_MAP)[0];
  e.career.deptStartTurn = 0;
  e.career.deptBaseline = null;
  e.career.rival = { name: '测试代理主席', title: '代理主席', desc: '', stance: { mode: 'keep', label: '维持', desc: '' }, focus: [], policies: [] };
  e.career.pendingDecision = 'department_end';
  const bad = E.runElection(e, ['youth_ten', 'clean_fa']);
  assert(!bad.ok && bad.reason.indexOf('成绩承诺') >= 0, 'election rejects promises without result: ' + bad.reason);
  // 注入一条 U17 世界杯四强战绩 → 提升梯队评分
  e.national.results.unshift({ id: 999, turn: 1, year: 2026, half: 1, code: 'u17_wc', kind: 'u17_wc', team: 'u17', name: 'FIFA U17世界杯', label: '四强', tier: 4, score: 70, detail: '', headline: '', tone: 'pos' });
  const ok = E.runElection(e, ['result_u17_wc', 'youth_ten']);
  assert(ok.ok, 'election accepts result promise: ' + ok.reason);
  assert(ok.youthNtScore != null && ok.youthBoost > 0, 'youth nt score boosts election support: ' + ok.youthNtScore + ' / +' + ok.youthBoost);
  console.log('election:', ok.win ? 'win' : 'lose', 'support', ok.support, 'rival', ok.rivalScore, 'youthBoost', ok.youthBoost);
}
console.log('ALL YOUTH-PROMISE TESTS PASSED');
