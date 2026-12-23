/* 视图渲染冒烟测试（Node，无浏览器）：node tools/views-render-test.js */
const path = require('path');
const root = path.join(__dirname, '..');
require(path.join(root, 'js/data.js'));
require(path.join(root, 'js/data-ext.js'));
const E = require(path.join(root, 'js/engine.js'));
global.window = global;
global.CFR_DATA = global.CFR_DATA;
global.CFR_ENGINE = E;
require(path.join(root, 'js/ui-kit.js'));
require(path.join(root, 'js/views.js'));
const D = global.CFR_DATA, V = global.CFR_VIEWS;

function resolveAll(s) { let g = 0; while (s.events.pending.length && g++ < 30) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }
function renderAllViews(s, ui, label) {
  const tabs = ['overview', 'finance', 'enterprises', 'policies', 'youth', 'league', 'agents', 'national', 'overseas', 'city', 'media', 'fans', 'society', 'localfa', 'governance', 'law', 'rulebook', 'saves'];
  tabs.forEach(t => {
    try {
      const html = V[t](s, ui || {});
      if (typeof html !== 'string' || html.length < 100) throw new Error('empty html');
    } catch (e) {
      console.error('VIEW RENDER FAIL', label, t, e && e.stack || e);
      process.exitCode = 1;
    }
  });
  console.log('rendered', label, 'all tabs OK');
}

const s = E.createInitialState('standard');
const ui = { policyDomain: 'all', mediaFilter: 'all', overseasRegion: 'all', overseasTier: 'all', leagueTier: 'csl', amateurRegion: 'north', enterpriseSector: 'all', cityDraft: {}, citySelected: null, cityPlanning: false };
renderAllViews(s, ui, 'initial');
resolveAll(s);
// 政策 + 行动触发施压/网红
s.ap = 9;
E.buyPolicy(s, 'campus_football');
E.performAction(s, 'edu_meeting');
// 教练任免 + 理念
const mkt = E.getYouthCoachOverview(s).market;
E.setYouthPhilosophy(s, 'press');
E.appointAgeCoach(s, 'u15', mkt.find(x => x.coach.style === 'press') ? mkt.find(x => x.coach.style === 'press').id : mkt[0].id);
E.dismissAgeCoach(s, 'u11');
// 两座足球城
E.startCityPlanning(s, 'lanhai', 'events');
E.startCityPlanning(s, 'qingyuan', 'campus');
renderAllViews(s, ui, 'after-actions');
// 推进到球场开园/运营（24 个季度 + 每回合处理事件）
for (let i = 0; i < 30; i++) {
  resolveAll(s);
  if (s.career.pendingDecision) break;
  const rep = E.advanceTurn(s);
  if (!rep) break;
}
console.log('progress:', s.turn, s.quarter, 'cities', s.cities.map(c => c.key + ':' + c.phase).join(','), 'retired', s.retiredPlayers.length, 'pressures', s.mediaPressure.length, 'posts', s.influencers.posts.length);
renderAllViews(s, ui, 'after-4years');
// 城市规划 UI 状态
renderAllViews(s, Object.assign({}, ui, { cityPlanning: true, cityDraft: { cityId: 'haitang', modelId: 'industry' } }), 'city-planning');
// 城市细分 UI 状态（选中第二座）
renderAllViews(s, Object.assign({}, ui, { citySelected: 'qingyuan' }), 'city-selected-2');
console.log(process.exitCode ? 'VIEW TESTS HAD FAILURES' : 'ALL VIEW RENDER TESTS PASSED');
