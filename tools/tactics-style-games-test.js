/* 战术体系风格、地方足协作用增强、球员风格可塑性、全运会风格演变、民间商业青训合作 */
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
function fresh(profile) {
  const s = E.createInitialState('standard', profile || { name: '测试', primary: 'players', secondary: 'media' });
  clear(s); s.ap = 9; s.funds = 100; s.events.pending = []; return s;
}
function setAllLocalRelations(s, val) {
  Object.keys(s.localFAs.items).forEach(function (id) { s.localFAs.items[id].relation = val; });
  E.syncLawLocalAssociations(s);
}
function clone(o) { return JSON.parse(JSON.stringify(o)); }

// 1) 中国足球战术体系风格：可修改、影响青训理念与国家队体系契合，其他派系（代理主席）也会调整
{
  const s = fresh({ name: '技术流主席', primary: 'players', secondary: 'media' });
  const td0 = E.getTechDirectionOverview(s);
  assert(td0.direction === 'total' && td0.youthPhilosophy === 'total', 'initial tech direction follows profile direction, not always possession: ' + td0.direction);
  assert(td0.canSet === true, 'president can set tech direction');
  const r1 = E.setTechDirection(s, 'press');
  assert(r1.ok && r1.changed && s.techDirection.direction === 'press' && s.youth.philosophy === 'press', 'president can change tech direction + youth philosophy: ' + (r1.reason || r1.message));
  assert(s.techDirection.history.length >= 1 && s.news.some(function (n) { return /体系风格/.test(n.title); }), 'tech direction change recorded + news generated');
  const r2 = E.setTechDirection(s, 'wings');
  assert(!r2.ok && /本季度已调整/.test(r2.reason), 'tech direction can only change once per quarter: ' + r2.reason);
  s.quarter = 1;
  const r3 = E.setTechDirection(s, 'wings');
  assert(r3.ok && s.techDirection.direction === 'wings', 'next quarter allows another change');
  // 国家队体系契合：主教练是沈铁生（反击），总体方向一致时获得加成、不一致时损失部分合力
  const sB = fresh();
  sB.techDirection.direction = sB.national.coaches.senior.style;
  const bonusMatch = E.getTechSystemBonus(sB, 'senior');
  const strMatch = E.getTeamStrength(sB, 'senior');
  const sC = clone(sB); sC.techDirection.direction = Object.keys(D.TACTICS).filter(function (k) { return k !== sB.national.coaches.senior.style; })[0];
  const bonusMiss = E.getTechSystemBonus(sC, 'senior');
  assert(bonusMatch > 0.4 && bonusMiss < 0, 'national system fit gives bonus/penalty: ' + bonusMatch + ' / ' + bonusMiss);
  assert(strMatch > E.getTeamStrength(sC, 'senior'), 'matching tech direction improves national team strength');
  assert(E.getTacticInfo(sB, 'senior').systemStyle === sB.techDirection.direction && E.getTacticInfo(sB, 'senior').systemAligned === true, 'tactic info exposes system direction');
  // 转任青训部门：玩家不能直接改总体方向，但可坚持自己分管的青训理念；代理主席按自己的足球风格调整总体方向
  const sD = fresh({ name: '青训主任', primary: 'grassroots', secondary: 'edu' });
  sD.career.status = 'department'; sD.career.departmentId = 'youth';
  sD.career.rival = { name: '周振邦', title: '前地方足协主席', focus: ['league', 'national'], stance: { mode: 'pragmatic' }, boost: 1 };
  sD.techDirection.direction = 'press'; sD.youth.philosophy = 'press'; sD.turn = 2; sD.quarter = 0;
  const og = E.getTechDirectionOverview(sD);
  assert(og.canSet === false && og.youthCanSet === true && og.rivalPreferred === 'wings', 'department player cannot set overall direction, can set youth philosophy; rival prefers wings');
  const beforeFail = E.setTechDirection(sD, 'possession');
  assert(!beforeFail.ok && /职务/.test(beforeFail.reason), 'department yaw player blocked from overall direction');
  const adv = E.updateTechDirectionAtEndTurn(sD, true);
  assert(adv && adv.changed && sD.techDirection.direction === 'wings', 'acting president changes overall direction by own style: ' + JSON.stringify(adv));
  assert(sD.youth.philosophy === 'press', 'player in youth department keeps their own youth philosophy, different from acting president');
  assert(sD.techDirection.source === 'acting' && sD.news.some(function (n) { return /代理主席/.test(n.title) && /技术体系/.test(n.title); }), 'acting president change announced');
  const rY = E.setYouthPhilosophy(sD, 'possession');
  assert(rY.ok && sD.youth.philosophy === 'possession' && sD.techDirection.direction === 'wings', 'youth department can change their own philosophy without hijacking overall direction');
  // 非青训/国家队部门：代理主席连青训理念也会按自己的风格统一调整
  const sE = fresh(); sE.career.status = 'department'; sE.career.departmentId = 'economy';
  sE.career.rival = { name: '韩立群', title: '退役国脚', focus: ['youth', 'national'], stance: { mode: 'inherit' }, boost: 1 };
  sE.techDirection.direction = 'possession'; sE.youth.philosophy = 'possession'; sE.turn = 2;
  E.updateTechDirectionAtEndTurn(sE, true);
  assert(sE.techDirection.direction === 'press' && sE.youth.philosophy === 'press', 'acting president syncs youth philosophy when player is not in youth department');
  // 界面入口：国家队页与青训页都能看到技术体系风格选择器
  const nHtml = V.national(s, {});
  const yHtml = V.youth(s, {});
  assert(nHtml.indexOf('中国足球战术体系风格（技术路线）') >= 0 && nHtml.indexOf('data-action="set-tech-direction"') >= 0, 'national page shows editable tech system selector');
  assert(yHtml.indexOf('中国足球战术体系风格（技术路线）') >= 0 && yHtml.indexOf('data-action="set-tech-direction"') >= 0, 'youth page shows editable tech system selector');
}

// 2) 地方足协作用增大：青训/体教/社会区域政策地方落地权重更高，并新增全运会专项拨款
{
  const s = fresh();
  const lowAge = D.POLICIES.filter(function (p) { return p.id === 'low_age_tech'; })[0];
  const localPol = D.POLICIES.filter(function (p) { return p.id === 'local_football'; })[0];
  const natPol = D.POLICIES.filter(function (p) { return p.id === 'technical_style'; })[0];
  assert(E.getLocalFAPolicyModifier(s, lowAge).impactFactor === 1.4, 'youth policy local impact factor 1.4');
  assert(E.getLocalFAPolicyModifier(s, localPol).impactFactor === 1.5, 'local football policy local impact factor 1.5');
  assert(E.getLocalFAPolicyModifier(s, natPol).impactFactor === 0.65, 'national policy local impact factor 0.65');
  const a = clone(s), b = clone(s);
  setAllLocalRelations(a, 22); setAllLocalRelations(b, 80);
  const ma = E.getLocalFAPolicyModifier(a, lowAge), mb = E.getLocalFAPolicyModifier(b, lowAge);
  assert(ma.chanceDelta <= -0.30 && ma.effectMul <= 0.65, 'very low local relations strongly hurt youth policy: ' + ma.chanceDelta + ' / ' + ma.effectMul);
  assert(mb.chanceDelta >= 0.12 && mb.effectMul >= 1.15, 'high local relations strongly boost youth policy: ' + mb.chanceDelta + ' / ' + mb.effectMul);
  assert(/地方落地权重/.test(ma.summary), 'summary explains local implementation weight: ' + ma.summary);
  const info = E.getPolicyAttemptInfo(a, 'low_age_tech');
  assert(info.localFA.penaltyActive && info.localFA.chancePct <= -25, 'policy card reports severe local penalty: ' + info.localFA.chancePct);
  // 全运会专项拨款行动
  const beforeSupp = s.localFAs.gamesSupport || 0;
  const beforeAvg = E.getLocalFAOverview(s).avgRelation;
  const stG = E.getActionState(s, 'local_fa_grant');
  assert(stG.ok && stG.cat === 'local', 'local_fa_grant action available');
  const rG = E.performAction(s, 'local_fa_grant');
  assert(rG.ok && (s.localFAs.gamesSupport || 0) === beforeSupp + 10, 'grant adds 10 National Games support');
  assert(E.getLocalFAOverview(s).avgRelation > beforeAvg + 1, 'grant raises local FA relations');
  assert(s.news.some(function (n) { return /全运会备战专项经费/.test(n.title); }), 'grant news generated');
  const lfHtml = V.localfa(s, {});
  assert(lfHtml.indexOf('全运会足球赛') >= 0 && lfHtml.indexOf('地方青训与全运会专项拨款') >= 0, 'local FA page shows National Games panel & grant action');
}

// 3) 球员风格可塑性：风格是舒适区不是硬限制；23 岁前可在新体系适应并改换主打风格
{
  const s = fresh();
  const p = s.youth.players.filter(function (x) { return x.age <= 18; })[0];
  assert(p, 'youth candidate exists');
  p.age = 15; p.style = 'direct'; p.potential = 84; p.ovr = 58; p.adaptability = 78; p.styleAffinity = {}; p.styleAdapt = {};
  const baseComfort = E.getStyleComfort(p, 'possession');
  assert(baseComfort > 0.38 && baseComfort < 0.85, 'off-style comfort is meaningful, not zero: ' + baseComfort);
  // 梯队环境改成传控
  const g = E.ageToGroup(p.age);
  s.youth.coaches[g].style = 'possession';
  s.youth.coaches[g].attrs.youthDev = 68; s.youth.coaches[g].quality = 66; s.youth.coaches[g].interim = false;
  s.youth.philosophy = 'possession';
  let changed = false, comfortRose = false;
  for (let i = 0; i < 8 && !changed; i++) {
    s.half = 0;
    E.updateYouthAtEndTurn(s);
    const cur = s.youth.players.filter(function (x) { return x.id === p.id; })[0];
    if (!cur) break;
    if (E.getStyleComfort(cur, 'possession') > baseComfort + 0.05) comfortRose = true;
    if (cur.style === 'possession') changed = true;
  }
  assert(comfortRose, 'comfort in new system rises through training/adaptation');
  assert(changed && p.style === 'possession', 'young player changes primary style after adapting in new system: ' + p.style + ' age ' + p.age);
  assert((p.styleAffinity.direct || 0) >= 0.8, 'old style affinity retained as secondary comfort');
  assert(s.styleChangeLog && s.styleChangeLog.some(function (x) { return x.id === p.id && x.from === 'direct' && x.to === 'possession'; }), 'style change logged');
  // 23 岁以后不再改换主风格（只提升适应度）
  const oldPlayer = { id: 'old_test', name: '老将测试', age: 24, pos: '前锋', style: 'direct', ovr: 70, potential: 75, adaptability: 90, styleAffinity: {}, styleAdapt: {} };
  for (let i = 0; i < 10; i++) E.progressPlayerStyleAdaptation(s, oldPlayer, 'possession', '俱乐部体系');
  assert(oldPlayer.style === 'direct', 'player aged 24+ keeps primary style even after adapting');
  assert(E.getStyleComfort(oldPlayer, 'possession') > 0.7, 'older player still improves comfort in another system');
  // 全队都不是某风格时，适配度仍按舒适度给出，不会归零/崩盘
  const sFit = fresh();
  const grp = 'u17';
  sFit.youth.players.filter(function (x) { return E.ageToGroup(x.age) === grp; }).forEach(function (x) { x.style = 'direct'; x.styleAffinity = {}; x.adaptability = 55; x.styleAdapt = {}; });
  sFit.youth.coaches[grp].style = 'possession'; sFit.youth.coaches[grp].interim = false; sFit.youth.coaches[grp].mastery = E.getCoachMastery ? sFit.youth.coaches[grp].mastery : undefined;
  const ti = E.getTacticInfo(sFit, 'age:' + grp);
  assert(ti.fit >= 40 && ti.bonus > -2, 'all off-style group still has usable fit and non-broken bonus: fit ' + ti.fit + '%, bonus ' + ti.bonus);
  assert(V.youth(sFit, {}).indexOf('23 岁前') >= 0, 'youth page explains style adaptability before 23');
}

// 4) 全运会足球赛：每 4 年一届，表现取决于青训/关系/政策/拨款，决定地方足协延续还是更换球风
{
  const s = fresh();
  const info0 = E.getNationalGamesInfo(s);
  assert(info0.nextYear === 2029 && info0.nextTurn === 7 && info0.turnsLeft === 7, 'first National Games scheduled in 2029 (turn 7)');
  // 相同随机种子下，拨款支持与青训政策落实提高全运会表现
  const a = clone(s);
  const b = clone(s);
  a.rngState = 12345; b.rngState = 12345;
  b.localFAs.gamesSupport = 50;
  ['low_age_tech', 'campus_football', 'coach_pipeline', 'youth_league', 'keep_kids_path', 'local_football'].forEach(function (pid) { b.policies[pid] = 3; });
  const ra = E.runNationalGames(a, 7), rb = E.runNationalGames(b, 7);
  assert(rb.avgScore > ra.avgScore + 8, 'policy support + funding improves National Games performance: ' + ra.avgScore + ' -> ' + rb.avgScore);
  assert(b.localFAs.gamesSupport === 0, 'National Games support resets after the games');
  assert(rb.ranking.length === 12 && rb.ranking[0].rank === 1 && rb.ranking[11].rank === 12, 'all 12 associations ranked');
  assert(rb.ranking.slice(0, 4).every(function (r) { return /延续|强化/.test(r.decision); }), 'top performers continue their style');
  assert(a.news.some(function (n) { return /全运会足球赛/.test(n.title); }), 'National Games news generated');
  // 找到表现不佳后真的改换球风的种子，验证风格/政策偏好/青训侧重随之改变
  let sample = null;
  for (let seed = 1; seed <= 40 && !sample; seed++) {
    const t = clone(s); t.rngState = seed;
    const rep = E.runNationalGames(t, 7);
    const changed = rep.ranking.filter(function (r) { return r.changedStyle; });
    if (changed.length) sample = { s: t, rep: rep, ch: changed[0] };
  }
  assert(sample, 'some poor performers change style at least for some seeds');
  const changedEntry = sample.ch;
  const ovAfter = E.getLocalFAOverview(sample.s);
  const faAfter = ovAfter.list.filter(function (x) { return x.id === changedEntry.id; })[0];
  assert(faAfter.style === changedEntry.changedStyle && faAfter.styleName === changedEntry.styleName, 'local FA overview reflects new style');
  assert(faAfter.styleChanged === true && faAfter.originalStyleName && faAfter.policyFocus.length >= 3 && faAfter.youthMethod, 'style change updates policy focus and youth method');
  assert(sample.s.localFAs.lastGames && sample.s.localFAs.lastGames.ranking.length === 12, 'last games report saved');
  const lfHtml = V.localfa(sample.s, {});
  assert(lfHtml.indexOf('全运会足球赛结果') >= 0 && lfHtml.indexOf('平均表现分') >= 0, 'local FA page displays National Games report');
  // 风格变化会改变该地方足协的球风权重
  const cKeep = clone(s), cChange = clone(s);
  cKeep.localFAs.items.sh.style = 'possession'; cChange.localFAs.items.sh.style = 'direct';
  const wKeep = E.getLocalFAStyleWeights(cKeep), wChange = E.getLocalFAStyleWeights(cChange);
  assert(wChange.direct > wKeep.direct && wKeep.possession > wChange.possession, 'style weights respond to local FA style change');
}

// 5) 民间商业青训合作：追风少年稳定输送职业球员后可合作共建，短暂激化地方足协怀疑关系
{
  const s = fresh();
  const st0 = E.getActionState(s, 'youth_hype_cooperate');
  assert(!st0.ok && /至少 2 名职业球员/.test(st0.reason), 'cooperation locked until hype pipeline produces 2 pro players: ' + st0.reason);
  const yh = E.ensureYouthHype(s);
  yh.proPlayers = 2; yh.nationalPlayers = 1;
  const ov0 = E.getYouthHypeOverview(s);
  assert(ov0.cooperation && ov0.cooperation.eligible === true && ov0.cooperation.active === false, 'cooperation becomes eligible after 2 pro players');
  const st1 = E.getActionState(s, 'youth_hype_cooperate');
  assert(st1.ok, 'cooperation action available once eligible: ' + st1.reason);
  const avgBefore = E.getLocalFAOverview(s).avgRelation;
  const r = E.performAction(s, 'youth_hype_cooperate');
  assert(r.ok && yh.cooperation.active === true, 'cooperation action succeeds: ' + (r.reason || r.message));
  const ov1 = E.getLocalFAOverview(s);
  assert(ov1.avgRelation <= avgBefore - 4, 'local FA relations drop sharply after cooperation: ' + avgBefore + ' -> ' + ov1.avgRelation);
  assert(ov1.coopSuspicious === true && ov1.coopSuspicionLeft >= 3, 'local FAs enter suspicion observation period');
  assert(s.news.some(function (n) { return /共建民间商业青训体系/.test(n.title); }), 'cooperation news generated');
  assert(s.news.some(function (n) { return /地方足协.*疑虑/.test(n.title); }), 'local FA suspicion news generated');
  assert(s.influencers.posts.some(function (p) { return p.infId === 'inf_zhuifeng' && p.tone === 'pos' && /合作/.test(p.text); }), 'hype influencer welcomes cooperation');
  // 合作观察期地方足协对政策更警惕
  const pol = D.POLICIES.filter(function (p) { return p.id === 'low_age_tech'; })[0];
  const modCoop = E.getLocalFAPolicyModifier(s, pol);
  const sNo = clone(s); sNo.youthHype.cooperation.active = false; sNo.localFAs.coopSuspicionUntil = -1;
  const modNo = E.getLocalFAPolicyModifier(sNo, pol);
  assert(modCoop.suspicious === true && modCoop.chanceDelta < modNo.chanceDelta && /商业青训合作存疑/.test(modCoop.summary), 'cooperation suspicion further reduces policy chance');
  assert(V.localfa(s, {}).indexOf('商业青训合作观察期') >= 0, 'local FA page warns about cooperation suspicion');
  // 合作后追风少年的青训质量/心态影响改善
  const cA = clone(s), cB = clone(s); cA.youthHype.cooperation.active = false; cA.localFAs.coopSuspicionUntil = -1;
  cA.turn = 1; cB.turn = 1; cA.half = 0; cB.half = 0;
  const infoNo = E.updateYouthHypeAtEndTurn(cA, true);
  const infoCoop = E.updateYouthHypeAtEndTurn(cB, true);
  assert(infoCoop.notes.some(function (n) { return /合作共建/.test(n); }), 'cooperation turns on official coaching support');
  assert(cB.metrics.youthQuality >= cA.metrics.youthQuality, 'cooperation improves youth quality relative to no cooperation');
  assert((cB.youthHype.vanity || 0) <= (cA.youthHype.vanity || 0) + 0.01, 'cooperation slows vanity/discipline erosion');
  // 观察期结束后地方足协态度缓和
  const cEnd = clone(s); cEnd.turn = (s.turn || 0) + 4; cEnd.flags = cEnd.flags || {};
  E.updateLocalFAsAtEndTurn(cEnd, true);
  assert(E.getLocalFAOverview(cEnd).coopSuspicious === false, 'suspicion period ends after 4 stages');
  // 界面：合作面板与操作按钮
  const yHtml = V.youth(s, {});
  assert(yHtml.indexOf('民间商业青训合作共建') >= 0 && yHtml.indexOf('已合作共建') >= 0 && yHtml.indexOf('观察期剩余') >= 0, 'youth view shows cooperation status');
  const yHtmlNo = V.youth(fresh(), {});
  assert(yHtmlNo.indexOf('民间商业青训合作共建') >= 0 && yHtmlNo.indexOf('尚未达到门槛') >= 0 && yHtmlNo.indexOf('与民间商业青训合作共建') >= 0, 'youth view exposes cooperation action with eligibility hint');
}

console.log('ALL TACTICS / LOCAL-FA / STYLE / NATIONAL-GAMES / COOP TESTS PASSED');
