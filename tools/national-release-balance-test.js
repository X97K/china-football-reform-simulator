/* 国家队征召与俱乐部（含海外）放人平衡：5 档可随时调整；拒放冲突影响国家队战力；与政策联动；青训简报只报好消息 */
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
function fresh() { const s = E.createInitialState('standard'); clear(s); s.ap = 5; s.funds = 100; s.events.pending = []; return s; }
function addLegion(s) {
  const lid = D.OVERSEAS_LEAGUES[0].id;
  if (!s.overseas) s.overseas = { legion: [], leagues: {} };
  if (!s.overseas.leagues) s.overseas.leagues = {};
  if (!s.overseas.leagues[lid]) s.overseas.leagues[lid] = { relation: 50 };
  const p = { id: 'leg_test', name: '测试留洋', age: 20, ovr: 72, potential: 86, pos: '前锋', style: 'possession', leagueId: lid, clubName: '测试俱乐部', status: '轮换', form: 70, fitness: 85, sinceTurn: -99, apps: 0, goals: 0 };
  s.overseas.legion.push(p);
  return { p: p, lid: lid };
}

// 1) 默认均衡；5 档定义完整；可随时调整，无效值被拒绝
{
  const s = fresh();
  E.ensureP1States(s);
  assert(s.national.releaseTilt === 0, 'default releaseTilt is 0 (balance)');
  const b = E.getNationalReleaseBalanceOverview(s);
  assert(b.levels.length === 5 && b.levels.map(function (x) { return x.value; }).join(',') === '-2,-1,0,1,2', 'five balance levels -2..2');
  assert(/均衡/.test(b.current.label) && b.conflictMult === 1 && b.seniorMod === 0 && b.youthMod === 0, 'balanced default has neutral modifiers');
  assert(b.policy.listed.length >= 7, 'linked policies listed');
  const ids = b.policy.listed.map(function (p) { return p.id; });
  ['national_team', 'technical_style', 'club_governance', 'tv_rights', 'transfer_system', 'study_abroad', 'youth_league'].forEach(function (id) {
    assert(ids.indexOf(id) >= 0, 'linked policy shown: ' + id);
  });
  const r1 = E.setNationalReleaseTilt(s, 2);
  assert(r1.ok && s.national.releaseTilt === 2 && /强保国家队/.test(r1.message), 'set national-priority tilt');
  assert(s.national.releaseHistory.length === 1 && /强保国家队/.test(s.national.releaseHistory[0].label), 'tilt change recorded in history');
  assert(s.news.some(function (n) { return n.title.indexOf('放人平衡') >= 0 && /强保国家队/.test(n.title); }), 'tilt change announces via official news');
  const rSame = E.setNationalReleaseTilt(s, 2);
  assert(rSame.ok && rSame.unchanged === true, 'same tilt reports unchanged');
  assert(!E.setNationalReleaseTilt(s, 9).ok && !E.setNationalReleaseTilt(s, -9).ok, 'out-of-range tilt rejected');
  const rClub = E.setNationalReleaseTilt(s, -2);
  assert(rClub.ok && s.national.releaseTilt === -2 && /强保联赛俱乐部/.test(rClub.message), 'set club-priority tilt anytime');
  const rBack = E.setNationalReleaseTilt(s, 0);
  assert(rBack.ok && s.national.releaseTilt === 0, 'can return to balance anytime');
}

// 2) 拒放概率随倾向与政策变化；国家队 & U 系列战力直接受影响，拒放冲突会削弱下一期战力
{
  const s = fresh();
  const m2 = E.getNationalReleaseConflictMult(s, 2);
  const m1 = E.getNationalReleaseConflictMult(s, 1);
  const m0 = E.getNationalReleaseConflictMult(s, 0);
  const mm1 = E.getNationalReleaseConflictMult(s, -1);
  const mm2 = E.getNationalReleaseConflictMult(s, -2);
  assert(m2 < m1 && m1 < m0 && m0 < mm1 && mm1 < mm2, 'conflict probability gap: ' + [m2, m1, m0, mm1, mm2].join(' / '));
  assert(m0 === 1 && m2 < 0.3 && mm2 > 1.7, 'default unchanged; strong national protects callups; strong club raises refusals');
  // 高等级政策缓冲拒放风险
  const sPol = fresh();
  sPol.policies.national_team = 3; sPol.policies.study_abroad = 3; sPol.policies.club_governance = 3; sPol.policies.tv_rights = 3; sPol.policies.transfer_system = 3;
  assert(E.getNationalReleaseConflictMult(sPol, 2) < m2, 'national/study/league policies reduce conflict risk');
  assert(E.getNationalReleaseConflictMult(sPol, -2) < mm2, 'policies also cushion club-protect refusal spike');
  // 战力修正：直接影响 getTeamStrength（世预赛/亚洲杯/U系列结果）
  const sNat = fresh(), sClub = fresh();
  E.setNationalReleaseTilt(sNat, 2); E.setNationalReleaseTilt(sClub, -2);
  const seniorDiff = E.getTeamStrength(sNat, 'senior') - E.getTeamStrength(sClub, 'senior');
  const youthDiff = E.getTeamStrength(sNat, 'u17') - E.getTeamStrength(sClub, 'u17');
  assert(seniorDiff > 3, 'senior team strength differs by tilt: ' + seniorDiff);
  assert(youthDiff > 1, 'U-series strength differs by tilt: ' + youthDiff);
  const senModBefore = E.getNationalReleaseStrengthModifier(sNat, 'senior');
  const youthModBefore = E.getNationalReleaseStrengthModifier(sNat, 'u17');
  sNat.national.squadMeta = { conflicts: [{ name: '甲' }, { name: '乙' }, { name: '丙' }] };
  assert(E.getNationalReleaseStrengthModifier(sNat, 'senior') < senModBefore - 0.5, 'refusal conflicts cut senior strength next window');
  assert(E.getNationalReleaseStrengthModifier(sNat, 'u17') < youthModBefore, 'refusal conflicts also affect U-series (less)');
  // 国家队保障与留洋政策放大保国家队收益 / 缓冲保联赛损失
  const sAll = fresh(); sAll.national.releaseTilt = 2;
  sAll.policies.national_team = 3; sAll.policies.technical_style = 3; sAll.policies.study_abroad = 3; sAll.policies.youth_league = 3;
  assert(E.getNationalReleaseStrengthModifier(sAll, 'senior') > E.getNationalReleaseStrengthModifier(sNat, 'senior') + 0.5, 'national/technical policies strengthen national-priority bonus');
  assert(E.getNationalReleaseStrengthModifier(sAll, 'u17') > E.getNationalReleaseStrengthModifier(sNat, 'u17') + 0.2, 'policies strengthen U-series bonus');
}

// 3) 拒放冲突的实际数量：强保国家队明显少于强保俱乐部（同样种子对比）
{
  let confNat = 0, confClub = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const a = fresh(), b = fresh();
    E.setNationalReleaseTilt(a, 2); E.setNationalReleaseTilt(b, -2);
    a.rngState = seed * 7919 + 13; b.rngState = seed * 7919 + 13;
    const ra = E.updateNationalSquadAtEndTurn(a, true);
    const rb = E.updateNationalSquadAtEndTurn(b, true);
    assert(ra && ra.releaseTilt === 2 && rb && rb.releaseTilt === -2, 'squad update exposes release tilt');
    confNat += ra.conflicts.length;
    confClub += rb.conflicts.length;
  }
  assert(confNat < confClub, 'national priority produces fewer refusals: ' + confNat + ' vs ' + confClub);
  assert(confNat <= 20 && confClub >= 40, 'meaningful difference in refusal counts: ' + confNat + ' vs ' + confClub);
}

// 4) 半年结算：保国家队 → 国家队战力/集训收益 + 联赛、俱乐部、海外球员与关系承压；保联赛 → 反向
{
  const sNat = fresh();
  const legA = addLegion(sNat);
  E.setNationalReleaseTilt(sNat, 2);
  const before = {
    league: sNat.metrics.leagueHealth, commercial: sNat.metrics.commercial, senior: sNat.metrics.seniorStrength,
    youthStrength: sNat.metrics.youthStrength, clubs: (sNat.clubs || []).reduce(function (a, c) { return a + (c.health || 60); }, 0) / Math.max(1, (sNat.clubs || []).length),
    capital: sNat.factions.capital, local: sNat.factions.local, form: legA.p.form, rel: sNat.overseas.leagues[legA.lid].relation
  };
  const rNat = E.updateNationalSquadAtEndTurn(sNat, true);
  const after = {
    league: sNat.metrics.leagueHealth, commercial: sNat.metrics.commercial, senior: sNat.metrics.seniorStrength,
    youthStrength: sNat.metrics.youthStrength, clubs: (sNat.clubs || []).reduce(function (a, c) { return a + (c.health || 60); }, 0) / Math.max(1, (sNat.clubs || []).length),
    capital: sNat.factions.capital, local: sNat.factions.local, form: legA.p.form, rel: sNat.overseas.leagues[legA.lid].relation
  };
  assert(after.league < before.league && after.commercial < before.commercial, 'national priority costs league health/commercial');
  assert(after.clubs < before.clubs - 0.3, 'national priority costs club health: ' + before.clubs + ' -> ' + after.clubs);
  assert(after.capital < before.capital && after.local < before.local, 'national priority annoys capital/local factions');
  assert(after.form < before.form || legA.p.injuryStages > 0, 'overseas player form/availability suffers under national priority');
  assert(after.rel < before.rel, 'overseas league relations suffer under national priority');
  assert(after.senior > before.senior && after.youthStrength > before.youthStrength, 'national priority adds persistent national/youth strength gains');
  assert(rNat.strengthMod > 0 && rNat.releaseLabel.indexOf('强保国家队') >= 0, 'squad result exposes strength modifier and label');

  const sClub = fresh();
  const legB = addLegion(sClub);
  E.setNationalReleaseTilt(sClub, -2);
  const b2 = {
    league: sClub.metrics.leagueHealth, commercial: sClub.metrics.commercial, youthQuality: sClub.metrics.youthQuality, youthStrength: sClub.metrics.youthStrength,
    clubs: (sClub.clubs || []).reduce(function (a, c) { return a + (c.health || 60); }, 0) / Math.max(1, (sClub.clubs || []).length),
    capital: sClub.factions.capital, local: sClub.factions.local, form: legB.p.form, rel: sClub.overseas.leagues[legB.lid].relation
  };
  const rClub = E.updateNationalSquadAtEndTurn(sClub, true);
  const a2 = {
    league: sClub.metrics.leagueHealth, commercial: sClub.metrics.commercial, youthQuality: sClub.metrics.youthQuality, youthStrength: sClub.metrics.youthStrength,
    clubs: (sClub.clubs || []).reduce(function (a, c) { return a + (c.health || 60); }, 0) / Math.max(1, (sClub.clubs || []).length),
    capital: sClub.factions.capital, local: sClub.factions.local, form: legB.p.form, rel: sClub.overseas.leagues[legB.lid].relation
  };
  assert(a2.league > b2.league && a2.commercial > b2.commercial, 'club priority benefits league health/commercial');
  assert(a2.clubs > b2.clubs + 0.3, 'club priority benefits club health');
  assert(a2.capital > b2.capital && a2.local > b2.local, 'club priority improves capital/local relations');
  assert(a2.form > b2.form || legB.p.injuryStages > 0, 'overseas player form benefits under club priority');
  assert(a2.rel > b2.rel, 'overseas league relations improve under club priority');
  assert(a2.youthQuality > b2.youthQuality && a2.youthStrength > b2.youthStrength, 'club priority also helps youth stability');
  assert(rClub.strengthMod < 0 && rClub.releaseLabel.indexOf('强保联赛俱乐部') >= 0, 'club priority squad shows negative strength modifier');

  // 政策缓冲：高等级联赛/国家队/留洋政策下，强保国家队的联赛、俱乐部损耗更小
  const sBuff = fresh();
  sBuff.policies.club_governance = 3; sBuff.policies.tv_rights = 3; sBuff.policies.transfer_system = 3; sBuff.policies.national_team = 3; sBuff.policies.study_abroad = 3;
  E.setNationalReleaseTilt(sBuff, 2);
  const b3 = { league: sBuff.metrics.leagueHealth, clubs: (sBuff.clubs || []).reduce(function (a, c) { return a + (c.health || 60); }, 0) / Math.max(1, (sBuff.clubs || []).length) };
  E.updateNationalSquadAtEndTurn(sBuff, true);
  const a3 = { league: sBuff.metrics.leagueHealth, clubs: (sBuff.clubs || []).reduce(function (a, c) { return a + (c.health || 60); }, 0) / Math.max(1, (sBuff.clubs || []).length) };
  const lossNoPol = after.league - before.league, lossWithPol = a3.league - b3.league;
  const clubLossNoPol = after.clubs - before.clubs, clubLossWithPol = a3.clubs - b3.clubs;
  assert(lossWithPol > lossNoPol, 'league policies cushion league-health loss: ' + lossNoPol + ' vs ' + lossWithPol);
  assert(clubLossWithPol > clubLossNoPol, 'league policies cushion club-health loss: ' + clubLossNoPol + ' vs ' + clubLossWithPol);
}

// 5) 球员发展：保联赛/海外让留洋与国内年轻球员成长更稳；强保国家队略损成长
{
  const sA = fresh(), sB = fresh();
  const la = addLegion(sA), lb = addLegion(sB);
  E.setNationalReleaseTilt(sA, -2); E.setNationalReleaseTilt(sB, 2);
  sA.rngState = 12345; sB.rngState = 12345;
  const beforeA = la.p.ovr, beforeB = lb.p.ovr;
  E.updateOverseasAtEndTurn(sA); E.updateOverseasAtEndTurn(sB);
  assert(la.p.ovr > lb.p.ovr, 'club/overseas priority improves legion growth vs national priority: ' + la.p.ovr + ' vs ' + lb.p.ovr);
  // 国内年轻球员同样有细微成长差异
  const cA = fresh(), cB = fresh();
  E.setNationalReleaseTilt(cA, -2); E.setNationalReleaseTilt(cB, 2);
  const youngA = cA.players.filter(function (p) { return p.age <= 26; })[0];
  assert(youngA, 'young domestic player exists');
  const cloneY = JSON.parse(JSON.stringify(youngA));
  const youngB = cB.players.filter(function (p) { return p.name === youngA.name; })[0];
  // 用同名球员对比同起点 ovr 增量（新档球员一致）
  const ovrA0 = youngA.ovr, ovrB0 = youngB.ovr;
  cA.rngState = 999; cB.rngState = 999;
  E.updatePlayers(cA); E.updatePlayers(cB);
  const afterA2 = cA.players.filter(function (p) { return p.name === youngA.name; })[0];
  const afterB2 = cB.players.filter(function (p) { return p.name === youngB.name; })[0];
  if (afterA2 && afterB2) assert((afterA2.ovr - ovrA0) >= (afterB2.ovr - ovrB0), 'domestic young growth not worse under club priority');
}

// 6) 界面：国家队页平衡面板、政策页联动横幅、按钮事件绑定
{
  const s = fresh();
  const html = V.national(s, {});
  ['国家队征召与俱乐部放人：平衡调节', '强保联赛俱乐部（含海外）', '强保国家队（含 U 系列）', '关联政策', '国家队保障体系', '转会窗与合同治理', '留洋与海外青训', '全国青少年联赛', 'data-action="set-release-tilt"'].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'national view shows release balance UI: ' + t);
  });
  assert(/当前：均衡/.test(html), 'national view shows current balance label');
  E.setNationalReleaseTilt(s, 2);
  const html2 = V.national(s, {});
  assert(/当前：强保国家队/.test(html2) && /data-tilt="2"/.test(html2) && /is-active/.test(html2), 'balance UI reflects adjusted tilt');
  const polHtml = V.policies(s, { policyDomain: 'all' });
  ['国家队 vs 联赛俱乐部（含海外）放人平衡', '前往国家队页随时调整', '国家队保障体系', '联赛'].forEach(function (t) {
    assert(polHtml.indexOf(t) >= 0, 'policy view links to release balance: ' + t);
  });
  const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert(appSrc.indexOf("case 'set-release-tilt'") >= 0 && appSrc.indexOf('setNationalReleaseTilt') >= 0, 'app handles set-release-tilt clicks');
}

// 7) 青训简报只报好消息：奖杯具体赛事名；advanceTurn 生成 youthAchievements；app 不展示侵蚀/联盟等提醒
{
  const s = fresh();
  s.turn = 0; s.quarter = 0; s.events.pending = [];
  const r1 = E.advanceTurn(s);
  assert(r1 && r1.quarterLight, 'Q1 light advance succeeds');
  clear(s);
  const r2 = E.advanceTurn(s);
  assert(r2 && !r2.quarterLight, 'Q2 half-year advance succeeds');
  assert(Array.isArray(r2.youthAchievements) && r2.youthAchievements.length >= 1, 'half-year report has youth achievements');
  assert(r2.youthAchievements.some(function (a) { return /追风少年足球夺得.*冠军/.test(a.text) && /U\d+|国际|杯|邀请赛/.test(a.text); }), 'achievement reports specific international cup win: ' + JSON.stringify(r2.youthAchievements.map(function (a) { return a.text; })));
  const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert(appSrc.indexOf('report.youthAchievements') >= 0 && appSrc.indexOf('青训好消息') >= 0, 'briefing renders only youth good news');
  assert(appSrc.indexOf('孩子虚荣/自律侵蚀') < 0 && appSrc.indexOf('企业联盟：') < 0, 'briefing no longer reminds about vanity/enterprise alliance');
  const src = fs.readFileSync(path.join(root, 'js/views.js'), 'utf8');
  assert(src.indexOf('国家队征召与俱乐部放人：平衡调节') >= 0 && src.indexOf('policy-release-banner') >= 0, 'views include balance panel and policy banner');
  // 旧存档自动补齐 releaseTilt
  const old = fresh(); delete old.national.releaseTilt;
  const ov = E.getNationalReleaseBalanceOverview(old);
  assert(ov.tilt === 0 && old.national.releaseTilt === 0, 'old save migrates releaseTilt to balance');
}

console.log('ALL NATIONAL RELEASE BALANCE & YOUTH ACHIEVEMENT TESTS PASSED');
