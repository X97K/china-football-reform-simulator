/* 青训体系双轨：职业青训体系（英格兰 EPPP / 西班牙 / 德国） × 校园青训体系（日本高中 / 韩国校园联赛） */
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
function clear(s) { let g = 0; while (s.events.pending.length && g++ < 60) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }
function fresh() { const s = E.createInitialState('standard'); clear(s); s.ap = 9; s.funds = 100; s.events.pending = []; return s; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function findPolicy(id) { return D.POLICIES.filter(function (p) { return p.id === id; })[0]; }

// 1) 两项新政策：职业青训体系 / 校园青训体系，各 3 级，借鉴现实体系并分别归属职业青训与体育教育
{
  const pro = findPolicy('pro_academy_system'), campus = findPolicy('campus_league_system');
  assert(pro && pro.domain === 'pro_youth' && pro.name.indexOf('职业青训体系') >= 0, 'pro academy policy exists in pro_youth');
  assert(campus && campus.domain === 'sports_edu' && campus.name.indexOf('校园青训体系') >= 0, 'campus league policy exists in sports_edu');
  assert(pro.levels.length === 3 && campus.levels.length === 3, 'both systems have 3 levels');
  const proRefs = pro.refs.join(' '), campusRefs = campus.refs.join(' ');
  assert(/EPPP|英格兰/.test(proRefs) && /西班牙/.test(proRefs) && /德国/.test(proRefs), 'pro system references England/Spain/Germany');
  assert(/日本/.test(campusRefs) && /韩国/.test(campusRefs) && /高中/.test(campusRefs), 'campus system references Japan/Korea high-school leagues');
  assert(/不是二选一|并非二选一|互补/.test(pro.desc + campus.desc), 'descriptions frame both paths as complementary, not mutually exclusive');
  assert(D.POLICIES.length === 36 && D.POLICIES.reduce(function (a, p) { return a + p.levels.length; }, 0) === 108, 'policy total extended to 36 / 108');
  // 初始资源下 Lv.1 可推进
  const s = fresh();
  assert(E.canBuyPolicy(s, 'pro_academy_system').ok && E.canBuyPolicy(s, 'campus_league_system').ok, 'both systems Lv.1 unlocked with initial resources');
  // 规则手册包含双轨说明
  const rbHtml = V.rulebook(s, {});
  assert(rbHtml.indexOf('青训体系双轨：职业青训体系与校园青训体系') >= 0 && rbHtml.indexOf('EPPP') >= 0, 'rulebook explains dual youth system');
}

// 2) 初始双轨面板：两条路都是对的、尚未贯通但也都能走
{
  const s = fresh();
  const ov = E.getYouthSystemOverview(s);
  assert(ov.proLv === 0 && ov.campusLv === 0 && ov.synergy === 0 && ov.synergyLabel === '尚未贯通', 'initial both systems not started');
  assert(ov.refsPro.length >= 3 && ov.refsCampus.length >= 3, 'overview exposes reference systems');
  const html = V.youth(s, {});
  ['青训体系双轨：职业青训体系 × 校园青训体系', '职业青训体系', '校园青训体系', '俱乐部学院制', '学训一体校园联赛制', 'EPPP', '日本', '韩国', '双轨衔接：尚未贯通', '两条路都是对的', '不是二选一', '推进职业青训体系', '推进校园青训体系', '校园累计向职业梯队输送'].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'youth view shows dual-system content: ' + t);
  });
}

// 3) 单走校园青训体系也能成立：扩大青训人口与校园覆盖，并向职业梯队输送球员
{
  const s = fresh(); s.turn = 2;
  s.policies.campus_league_system = 1;
  const before = { pop: s.metrics.youthPop, cov: s.metrics.campusCoverage, q: s.metrics.youthQuality, len: s.youth.players.length, fed: s.youthSystem ? s.youthSystem.fedPlayers : 0 };
  const info = E.updateYouthSystemAtEndTurn(s, true);
  const ov = E.getYouthSystemOverview(s);
  assert(info.fed === 1 && ov.fedPlayers === 1, 'campus-only Lv.1 feeds 1 player per half-year');
  assert(s.metrics.youthPop > before.pop && s.metrics.campusCoverage > before.cov && s.metrics.youthQuality > before.q, 'campus system boosts youth population, coverage and quality');
  assert(s.youth.players.length > before.len && s.youth.players.some(function (p) { return p.fromCampus; }), 'campus system actually introduces fromCampus prospects');
  assert(ov.synergy === 0 && ov.synergyLabel === '尚未贯通', 'campus-only remains not yet linked to pro system');
  assert(ov.history.length && ov.history[0].text.indexOf('校园青训体系向职业梯队输送') >= 0 && ov.history[0].text.indexOf('职业青训体系尚未系统衔接') >= 0, 'campus-only history notes output + missing pro linkage');
  assert(s.news.some(function (n) { return /校园青训向职业梯队输送/.test(n.title); }), 'campus-to-pro news generated');
}

// 4) 单走职业青训体系也能成立：提升精英质量、训练水平与教练水平；高等级也会带动基层交流
{
  const s = fresh(); s.turn = 2;
  s.policies.pro_academy_system = 3;
  const before = { q: s.metrics.youthQuality, st: s.metrics.youthStrength, cq: s.metrics.coachQuality, fed: s.youthSystem ? s.youthSystem.fedPlayers : 0, len: s.youth.players.length };
  const info = E.updateYouthSystemAtEndTurn(s, true);
  const ov = E.getYouthSystemOverview(s);
  assert(info.fed === 0 && ov.fedPlayers === 0 && s.youth.players.length === before.len, 'pro-only system does not feed campus players');
  assert(s.metrics.youthQuality > before.q && s.metrics.youthStrength > before.st && s.metrics.coachQuality > before.cq, 'pro system boosts elite quality, strength and coach quality');
  assert(ov.synergy === 0 && ov.exchangeCount >= 1, 'pro Lv.3 alone still exchanges with grassroots institutions');
  assert(ov.history.some(function (h) { return /职业青训体系独立运行/.test(h.text); }), 'pro-only history records independent run + missing campus pipeline');
}

// 5) 双轨互补贯通：校园持续向职业输送，职业教练进校园，双方与民间青训交流学习，收益互相放大
{
  const sBoth = fresh(); sBoth.turn = 2; sBoth.policies.pro_academy_system = 3; sBoth.policies.campus_league_system = 3;
  const sPro = clone(sBoth); sPro.policies.campus_league_system = 0;
  const sCamp = clone(sBoth); sCamp.policies.pro_academy_system = 0;
  [sBoth, sPro, sCamp].forEach(function (x) { x.rngState = 777; x.youth.players = x.youth.players.slice(0, 50); });
  const q0 = sBoth.metrics.youthQuality, st0 = sBoth.metrics.youthStrength, pop0 = sBoth.metrics.youthPop, cov0 = sBoth.metrics.campusCoverage;
  const trust0 = E.getGrassrootsYouthOverview(sBoth).trust, coach0 = E.getGrassrootsYouthOverview(sBoth).coaches;
  const info = E.updateYouthSystemAtEndTurn(sBoth, true);
  E.updateYouthSystemAtEndTurn(sPro, true); E.updateYouthSystemAtEndTurn(sCamp, true);
  const ov = E.getYouthSystemOverview(sBoth);
  assert(ov.synergy === 3 && ov.synergyLabel === '体系融合', 'both Lv.3 reach full system integration');
  assert(info.fed === 4 && ov.fedPlayers === 4, 'both Lv.3 feed 4 players per half-year (3 + synergy bonus)');
  const newCampus = sBoth.youth.players.filter(function (p) { return p.fromCampus; });
  assert(newCampus.length >= 1 && newCampus.length <= 2, 'campus pipeline adds real fromCampus prospects: ' + newCampus.length);
  const gainBothQ = sBoth.metrics.youthQuality - q0, gainProQ = sPro.metrics.youthQuality - q0, gainCampQ = sCamp.metrics.youthQuality - q0;
  const gainBothSt = sBoth.metrics.youthStrength - st0, gainProSt = sPro.metrics.youthStrength - st0;
  assert(gainBothQ > gainProQ && gainBothQ > gainCampQ, 'complementary synergy boosts youth quality more than either path alone: ' + gainBothQ.toFixed(2) + ' vs ' + gainProQ.toFixed(2) + '/' + gainCampQ.toFixed(2));
  assert(gainBothSt > gainProSt, 'complementary synergy boosts youth strength more than pro-only');
  assert(sBoth.metrics.youthPop > pop0 && sBoth.metrics.campusCoverage > cov0, 'dual system lifts youth population and campus coverage');
  assert(E.getGrassrootsYouthOverview(sBoth).trust > trust0 && E.getGrassrootsYouthOverview(sBoth).coaches > coach0, 'pro + campus systems exchange and learn with grassroots youth institutions');
  assert(ov.exchangeCount >= 1 && ov.history[0].text.indexOf('体系融合') >= 0 && ov.history[0].text.indexOf('交流学习') >= 0, 'dual-system history records integration and grassroots exchange');
  assert(sBoth.news.some(function (n) { return /校园青训向职业梯队输送/.test(n.title) && /互补贯通/.test(n.summary); }), 'dual-system news highlights complementarity');
  // 界面显示贯通状态与输送统计
  const html = V.youth(sBoth, {});
  ['双轨衔接：体系融合', '双轨互补与贯通：体系融合', '累计向职业梯队输送', '与民间青训交流学习', '4'].forEach(function (t) { assert(html.indexOf(t) >= 0, 'dual-system view shows: ' + t); });
}

// 6) 阶段推进自动结算双轨体系（advanceTurn 集成），且旧存档可迁移出 youthSystem
{
  const s = fresh(); s.turn = 1; s.quarter = 1; s.events.pending = [];
  s.policies.pro_academy_system = 1; s.policies.campus_league_system = 1;
  const rep = E.advanceTurn(s);
  assert(rep && rep.youthSystem && rep.youthSystem.fed >= 1 && rep.youthSystem.synergy === 1, 'advanceTurn integrates dual-system half-year settlement');
  assert(E.getYouthSystemOverview(s).fedPlayers >= 1 && E.getYouthSystemOverview(s).synergyLabel === '初步衔接', 'dual-system persistence after advanceTurn');
  const old = fresh(); delete old.youthSystem; E.ensureP0States(old);
  assert(old.youthSystem && Array.isArray(old.youthSystem.history) && E.getYouthSystemOverview(old).synergy === 0, 'old save migrates youthSystem state');
}

console.log('ALL YOUTH DUAL-SYSTEM TESTS PASSED');
