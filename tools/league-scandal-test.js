/* 联赛大案事件链测试：node tools/league-scandal-test.js */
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
function resolveAll(s) { let g = 0; while (s.events.pending.length && g++ < 30) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }
const ids = ['ffp_fake_ledger', 'ffp_leak', 'ffp_appeal', 'calciopoli_tapes', 'calciopoli_leak', 'calciopoli_aftermath', 'industry_betting_ring', 'betting_cover_leak'];
ids.forEach(function (id) { assert(D.EVENTS.some(function (e) { return e.id === id; }), 'event exists ' + id); });

function playEvent(s, id, choiceIdx) {
  s.events.pending.unshift(id);
  // 保证事件在最前
  const r = E.resolveEventChoice(s, choiceIdx);
  assert(r.ok, 'resolve ' + id + ' ' + r.reason);
  return r;
}
function advanceUntilPending(s, id, maxSteps) {
  for (let i = 0; i < (maxSteps || 12); i++) {
    if (s.events.pending.indexOf(id) >= 0) return true;
    resolveAll(s);
    if (s.career.pendingDecision) { s.career.pendingDecision = null; s.career.termStartTurn = s.turn; s.career.termNumber++; }
    const r = E.advanceTurn(s);
    if (!r) return false;
  }
  return s.events.pending.indexOf(id) >= 0;
}

// 1) 财务假账：和解 → 泄露 → 追加处罚
const s1 = E.createInitialState('standard'); resolveAll(s1);
const c1Before = s1.clubs[0].health;
const r1 = playEvent(s1, 'ffp_fake_ledger', 1);
assert(s1.flags.ffpMode === 'settle', 'ffp settle flag');
assert(s1.events.scheduled.some(function (x) { return x.id === 'ffp_leak'; }), 'ffp leak scheduled');
assert(s1.news.some(function (n) { return n.title.indexOf('和解') >= 0; }), 'settle news');
console.log('ffp settle:', r1.outcome.slice(0, 30) + '...', 'funds', s1.funds);
assert(advanceUntilPending(s1, 'ffp_leak', 14), 'ffp_leak triggered');
const r1b = E.resolveEventChoice(s1, 0); // 追加处罚
assert(r1b.ok, 'resolve ffp_leak');
assert(s1.news.some(function (n) { return n.title.indexOf('追加') >= 0 || n.title.indexOf('重新立案') >= 0; }), 'ffp leak outcome news');
console.log('ffp leak resolved:', r1b.outcome.slice(0, 40) + '...');

// 2) 财务假账：重罚 → 上诉
const s2 = E.createInitialState('standard'); resolveAll(s2);
const topClub = s2.clubs.slice().sort(function (a, b) { return b.strength - a.strength; })[0];
const beforePoints = topClub.points, beforeHealth = topClub.health;
const r2 = playEvent(s2, 'ffp_fake_ledger', 0);
assert(s2.flags.ffpMode === 'hard' && s2.events.scheduled.some(function (x) { return x.id === 'ffp_appeal'; }), 'ffp hard schedules appeal');
console.log('ffp hard: club', topClub.name, 'points', beforePoints, '->', topClub.points, 'health', beforeHealth, '->', topClub.health, 'strength', topClub.strength);
assert(topClub.points < beforePoints || topClub.health < beforeHealth, 'club sanctioned');
assert(advanceUntilPending(s2, 'ffp_appeal', 14), 'ffp_appeal triggered');
const r2b = E.resolveEventChoice(s2, 0); assert(r2b.ok, 'resolve appeal'); console.log('ffp appeal:', r2b.outcome.slice(0, 36) + '...');

// 3) 电话门：内部处理 → 检方收网
const s3 = E.createInitialState('hard'); resolveAll(s3);
const r3 = playEvent(s3, 'calciopoli_tapes', 1);
assert(s3.flags.calciopoliMode === 'soft' && s3.events.scheduled.some(function (x) { return x.id === 'calciopoli_leak'; }), 'calciopoli soft schedules leak');
assert(advanceUntilPending(s3, 'calciopoli_leak', 14), 'calciopoli_leak triggered');
const r3b = E.resolveEventChoice(s3, 0); assert(r3b.ok, 'resolve calciopoli leak');
console.log('calciopoli leak:', r3b.outcome.slice(0, 42) + '...');
assert(s3.news.some(function (n) { return n.title.indexOf('全面追责') >= 0 || n.title.indexOf('降级') >= 0; }), 'calciopoli hard punishment news');

// 4) 电话门：彻查 → 风暴之后
const s4 = E.createInitialState('standard'); resolveAll(s4);
playEvent(s4, 'calciopoli_tapes', 0);
assert(s4.flags.calciopoliMode === 'hard' && s4.events.scheduled.some(function (x) { return x.id === 'calciopoli_aftermath'; }), 'calciopoli hard schedules aftermath');
assert(advanceUntilPending(s4, 'calciopoli_aftermath', 14), 'aftermath triggered');
assert(E.resolveEventChoice(s4, 0).ok, 'resolve aftermath');
console.log('calciopoli aftermath:', s4.metrics.integrity, 'integrity', s4.metrics.leagueHealth, 'leagueHealth');

// 5) 球员涉赌行业链条：从宽 → 泄露
const s5 = E.createInitialState('standard'); resolveAll(s5);
const r5 = playEvent(s5, 'industry_betting_ring', 1);
assert(s5.flags.bettingMode === 'soft' && s5.events.scheduled.some(function (x) { return x.id === 'betting_cover_leak'; }), 'betting soft schedules leak');
assert(advanceUntilPending(s5, 'betting_cover_leak', 14), 'betting_cover_leak triggered');
assert(E.resolveEventChoice(s5, 0).ok, 'resolve betting leak');
console.log('betting leak resolved');

// 6) 球员场外风波：涉赌类型
const s6 = E.createInitialState('standard'); resolveAll(s6);
s6.fans.pending = [];
const inc = E.spawnFanIncident(s6, { type: 'betting' });
assert(inc && inc.type === 'betting' && inc.choices.length === 3 && inc.choices[0].key === 'educate', 'betting incident created');
console.log('betting incident:', inc.title, '| choices:', inc.choices.map(function (c) { return c.label; }).join(' / '));
const rr = E.resolveFanIncident(s6, inc.id, 0);
assert(rr.ok, 'resolve betting incident: ' + rr.reason);
console.log('betting incident result:', rr.result.short, '| tokens:', rr.result.tokens.join(', '));
// 渲染场外页不报错
const fansHtml = V.fans(s6, {});
assert(fansHtml.indexOf('涉赌') >= 0 || fansHtml.indexOf('场外') >= 0, 'fans view ok');

console.log('ALL LEAGUE SCANDAL TESTS PASSED');
