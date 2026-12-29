/* 教练市场扩充 + 退役名宿在教练、足协派系、经纪行业的实际参与测试 */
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

// 1) 主教练候选池扩充：梯队教练 40 人、市场展示 16 人、8 种流派齐全；国字号市场增加新人选
{
  assert(D.COACH_CANDIDATES.length >= 40, 'youth coach candidate pool expanded to 40+: ' + D.COACH_CANDIDATES.length);
  const styles = {}; D.COACH_CANDIDATES.forEach(function (c) { styles[c.style] = (styles[c.style] || 0) + 1; });
  E.TACTIC_ORDER.forEach(function (k) { assert((styles[k] || 0) >= 2, 'pool covers tactic with enough options: ' + k + ' = ' + (styles[k] || 0)); });
  const origins = {}; D.COACH_CANDIDATES.forEach(function (c) { origins[c.origin] = (origins[c.origin] || 0) + 1; });
  ['学院派', '退役国脚', '女足名帅', '外教', '留洋少帅', '基层名帅'].forEach(function (o) { assert((origins[o] || 0) >= 3, 'origin has enough candidates: ' + o + ' = ' + (origins[o] || 0)); });
  assert(D.NATIONAL_COACH_CANDIDATES.length >= 14, 'national coach candidate pool expanded: ' + D.NATIONAL_COACH_CANDIDATES.length);
  const s = fresh();
  const yOv = E.getYouthCoachOverview(s);
  assert(yOv.market.length >= 16, 'youth coach market displays 16+ candidates: ' + yOv.market.length);
  const ntOv = E.getNationalCoachOverview(s);
  assert(ntOv.market.length >= 40, 'national coach market includes free/domestic/overseas candidates: ' + ntOv.market.length);
}

// 2) 退役名宿转型主教练/青训教练：进入青训与国字号市场，带“退役名宿”标识与更有竞争力的能力
{
  const s = fresh();
  const pHead = { id: 'tph', name: '孙少帅', age: 35, pos: '中场', ovr: 74, potential: 80, style: 'press', discipline: 68, fame: 46, status: '本土' };
  const recHead = { id: 'trh', name: '孙少帅', age: 35, pos: '中场', ovr: 74, potential: 80, style: 'press', club: '上海潮汐', status: '本土', kind: 'senior', reason: 'age' };
  s.retiredPlayers.push(recHead);
  E.assignRetiredCareer(s, pHead, recHead, { forcePath: 'head_coach' });
  const yOv = E.getYouthCoachOverview(s);
  const ym = yOv.market.filter(function (x) { return x.coach.name === '孙少帅'; })[0];
  assert(ym && ym.isAlumni === true && ym.coach.origin.indexOf('退役名宿') >= 0 && ym.quality >= 52, 'retired head coach enters youth market with alumni badge and decent quality: ' + (ym && ym.quality));
  const ntOv = E.getNationalCoachOverview(s);
  const nm = ntOv.market.filter(function (x) { return x.coach.name === '孙少帅'; })[0];
  assert(nm && nm.marketSource === 'alumni' && nm.marketSourceLabel === '退役名宿' && nm.isAlumni === true, 'retired head coach enters national market with alumni source label');
  // 退役名宿转型青训教练：只进入青训市场，不进入国字号市场
  const pYouth = { id: 'tpy', name: '李青苗', age: 36, pos: '后卫', ovr: 68, potential: 74, style: 'possession', discipline: 70, fame: 32, status: '本土' };
  const recYouth = { id: 'try', name: '李青苗', age: 36, pos: '后卫', ovr: 68, potential: 74, style: 'possession', club: '苏州运河', status: '本土', kind: 'senior', reason: 'age' };
  s.retiredPlayers.push(recYouth);
  E.assignRetiredCareer(s, pYouth, recYouth, { forcePath: 'youth_coach' });
  const yOv2 = E.getYouthCoachOverview(s);
  assert(yOv2.market.some(function (x) { return x.coach.name === '李青苗' && x.isAlumni; }), 'retired youth coach enters youth market with alumni badge');
  assert(!E.getNationalCoachOverview(s).market.some(function (x) { return x.coach.name === '李青苗'; }), 'youth coach alumni does not enter national market');
  // 每年持续贡献：教练水平与青训质量提升
  const sY = fresh();
  const repH = { id: 'ry1', name: '名宿教练甲', age: 36, pos: '中场', ovr: 74, potential: 80, style: 'press', club: '上海潮汐', career: { path: 'head_coach', name: '主教练', org: '主教练市场（青训梯队 / 国字号）', banned: false } };
  const repY = { id: 'ry2', name: '名宿教练乙', age: 34, pos: '后卫', ovr: 70, potential: 76, style: 'possession', club: '北京御林', career: { path: 'youth_coach', name: '青训教练', org: '青训教练市场', banned: false } };
  sY.retiredPlayers.push(repH, repY);
  sY.half = 1; sY.turn = 2;
  const cq0 = sY.metrics.coachQuality, yq0 = sY.metrics.youthQuality;
  const rep = E.updateAlumniAtEndTurn(sY, true);
  assert(rep && rep.coachLegends === 2, 'yearly report counts active retired coaches: ' + (rep && rep.coachLegends));
  assert(sY.metrics.coachQuality > cq0 && sY.metrics.youthQuality > yq0, 'retired coaches yearly boost coachQuality/youthQuality: ' + [cq0, sY.metrics.coachQuality, yq0, sY.metrics.youthQuality]);
}

// 3) 退役名宿转型足协成员：按派系列出姓名/职位，并计入治理班底
{
  const s = fresh();
  const pOff = { id: 'tpo', name: '陈官员', age: 36, pos: '中场', ovr: 74, potential: 80, style: 'press', discipline: 68, fame: 46, status: '本土' };
  const recOff = { id: 'tro', name: '陈官员', age: 36, pos: '中场', ovr: 74, potential: 80, style: 'press', club: '上海潮汐', status: '本土', kind: 'senior', reason: 'age' };
  s.retiredPlayers.push(recOff);
  E.assignRetiredCareer(s, pOff, recOff, { forcePath: 'fa_official' });
  const al = E.getAlumniOverview(s);
  assert(al.officials && al.officials.length === 1 && al.officials[0].name === '陈官员' && al.officials[0].role && al.officials[0].factionName, 'alumni overview lists fa official with role and faction: ' + JSON.stringify(al.officials[0]));
  assert(E.getLawOverview(s).state.faOfficials >= 1, 'fa official counts in governance capacity');
  s.half = 1; s.turn = 2;
  const rep = E.updateAlumniAtEndTurn(s, true);
  assert(rep && rep.officials === 1 && rep.playerFaction + rep.otherFaction === 1, 'yearly report counts official in faction: ' + JSON.stringify({ o: rep && rep.officials, p: rep && rep.playerFaction, t: rep && rep.otherFaction }));
  const html = V.national(s, {});
  ['退役名宿的持续参与', '足协派系成员', '陈官员', recOff.career.factionName].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'national alumni panel shows official participation: ' + t);
  });
}

// 4) 退役名宿转型经纪人：加入经纪公司、影响球员成长/自律与行业合规，并显示在经纪页
{
  const s = fresh();
  const pAg = { id: 'tpa', name: '王经纪', age: 35, pos: '中场', ovr: 72, potential: 78, style: 'possession', discipline: 70, fame: 40, status: '本土' };
  const recAg = { id: 'tra', name: '王经纪', age: 35, pos: '中场', ovr: 72, potential: 78, style: 'possession', club: '上海潮汐', status: '本土', kind: 'senior', reason: 'age' };
  s.retiredPlayers.push(recAg);
  E.assignRetiredCareer(s, pAg, recAg, { forcePath: 'agency_rep' });
  const rep = recAg.career;
  assert(rep.entityId, 'agency rep assigned to an agency');
  assert(Array.isArray(s.agents.alumniReps) && s.agents.alumniReps.length === 1 && s.agents.alumniReps[0].name === '王经纪' && s.agents.alumniReps[0].agencyId === rep.entityId, 'alumni rep registered in agents state: ' + JSON.stringify(s.agents.alumniReps));
  const ov = E.getAgentsOverview(s);
  const agOv = ov.agencies.filter(function (a) { return a.id === rep.entityId; })[0];
  assert(agOv && agOv.alumniReps && agOv.alumniReps.length === 1 && agOv.alumniReps[0].name === '王经纪', 'agency overview exposes alumni reps');
  assert(ov.alumniReps.length === 1, 'agents overview exposes alumniReps list');

  // 与没有名宿经纪人的状态对比：正规公司合规/信任更高，旗下球员成长/自律得到加成
  const sBase = JSON.parse(JSON.stringify(s));
  sBase.agents.alumniReps = [];
  const indWith = E.getAgentIndustry(s), indBase = E.getAgentIndustry(sBase);
  assert(indWith.compliance > indBase.compliance && indWith.trust > indBase.trust, 'good alumni rep raises industry compliance/trust: ' + [indBase.compliance, indWith.compliance, indBase.trust, indWith.trust]);
  // 找到一位在本公司代理的球员；如果当前没有，则给一名球员挂上该公司
  let target = (s.players || []).filter(function (p) { return p.agentId === rep.entityId; })[0];
  if (!target) { target = s.players[0]; target.agentId = rep.entityId; sBase.players[0].agentId = rep.entityId; }
  else sBase.players.filter(function (p) { return p.id === target.id; })[0].agentId = rep.entityId;
  const impWith = E.getAgentImpact(s, target, 'senior');
  const impBase = E.getAgentImpact(sBase, target, 'senior');
  assert(impWith.alumniReps === 1 && impWith.dev > impBase.dev && impWith.discipline >= impBase.discipline, 'alumni rep improves client growth/discipline: ' + JSON.stringify([impBase.dev, impWith.dev, impBase.discipline, impWith.discipline]));

  const html = V.agents(s, {});
  assert(html.indexOf('退役名宿经纪人') >= 0 && html.indexOf('王经纪') >= 0, 'agency page shows alumni rep');

  // 灰色公司名宿经纪人：标记为非正规，降低行业信任、提高旗下球员风险
  const sBad = fresh();
  const pBad = { id: 'tpb', name: '赵灰金', age: 35, pos: '前锋', ovr: 70, potential: 74, style: 'direct', discipline: 40, fame: 44, status: '本土', agentId: 'black' };
  const recBad = { id: 'trb', name: '赵灰金', age: 35, pos: '前锋', ovr: 70, potential: 74, style: 'direct', club: '广州猎豹', status: '本土', kind: 'senior', reason: 'age' };
  sBad.retiredPlayers.push(recBad);
  E.assignRetiredCareer(sBad, pBad, recBad, { forcePath: 'agency_rep' });
  const badRep = sBad.agents.alumniReps[0];
  assert(badRep && badRep.local === false, 'shady agency rep flagged as non-local: ' + JSON.stringify(badRep));
  const sBadBase = JSON.parse(JSON.stringify(sBad)); sBadBase.agents.alumniReps = [];
  assert(E.getAgentIndustry(sBad).trust < E.getAgentIndustry(sBadBase).trust, 'shady alumni rep lowers industry trust');
}

// 5) 界面与前端筛选：退役名宿教练可筛、可任命；退役名宿来源国字号可筛
{
  const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert(appSrc.indexOf("id: 'alumni', name: '退役名宿教练'") >= 0 && appSrc.indexOf("filter === 'alumni'") >= 0, 'youth coach market has alumni filter');
  assert(appSrc.indexOf("['alumni', '退役名宿']") >= 0, 'national coach market has alumni source filter');
  assert(appSrc.indexOf('退役名宿') >= 0 && appSrc.indexOf('align-tag is-on">退役名宿') >= 0, 'coach card shows alumni badge');
  const rb = D.RULEBOOK.find(function (sec) { return sec.id === 'mechanics'; });
  assert(rb && rb.items.some(function (it) { return it.title === '教练市场扩充与退役名宿参与机制'; }), 'rulebook explains expanded coach market and alumni participation');
}

// 6) 旧存档兼容：没有 agents.alumniReps 与 alumni 派生列表时也能正常工作
{
  const s = fresh();
  delete s.agents.alumniReps;
  const ov = E.getAgentsOverview(s);
  assert(Array.isArray(ov.alumniReps) && ov.alumniReps.length === 0, 'old save initializes alumniReps');
  const al = E.getAlumniOverview(s);
  assert(Array.isArray(al.officials) && Array.isArray(al.coaches) && Array.isArray(al.agencyReps), 'alumni overview derived lists always present');
}

console.log('ALL COACH & ALUMNI PARTICIPATION TESTS PASSED');
