/* 现实化与可玩性回归：行动成本、主帅合同/薪酬、前任遗产、派系摩擦、结局警示 */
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
function resAll(s) { let g = 0; while (s.events.pending.length && g++ < 40) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }
function buyOk(s, id) {
  for (let i = 0; i < 25; i++) {
    s.ap = Math.max(s.ap || 0, 9); s.funds = Math.max(s.funds || 0, 300);
    const r = E.buyPolicy(s, id);
    if (r.ok) return r;
    if (!r.attempted) return r;
  }
  return { ok: false };
}

// 1) 行动成本现实化：会议/发布会/约谈不额外列支资金，培训/工程等按现实口径
assert(D.ACTIONS.press_conference.cost === 0, 'press conference costs no extra funds');
assert(D.ACTIONS.edu_meeting.cost === 0 && D.ACTIONS.club_dialogue.cost === 0 && D.ACTIONS.discipline_talk.cost === 0, 'meetings/talks cost no extra funds');
assert(D.ACTIONS.coach_seminar.cost > 0 && D.ACTIONS.coach_seminar.cost < 0.2, 'seminar cost is realistic: ' + D.ACTIONS.coach_seminar.cost);
assert(D.ACTIONS.city_youth.cost >= 1 && D.ACTIONS.city_youth.cost <= 3, 'youth camp capital cost remains meaningful: ' + D.ACTIONS.city_youth.cost);
const s0 = E.createInitialState('standard'); resAll(s0);
s0.ap = 5; const f0 = s0.funds;
const rPress = E.performAction(s0, 'press_conference');
assert(rPress.ok, 'press conference action ok: ' + rPress.reason);
assert(s0.funds === f0, 'press conference does not deduct funds');
assert(rPress.message.indexOf('不额外列支资金') >= 0, 'message explains no extra funds: ' + rPress.message);
s0.ap = 5; const f1 = s0.funds;
const rSemi = E.performAction(s0, 'coach_seminar');
assert(rSemi.ok, 'seminar action ok');
assert(Math.abs((f1 - s0.funds) - 0.05) < 0.06 && s0.funds < f1, 'seminar deducts small realistic cost: ' + (f1 - s0.funds));

// 2) 主帅薪酬/签字费现实化 + 合同年限/续约/绩效解约/到期离任
const s = E.createInitialState('standard'); resAll(s);
const ntOv = E.getNationalCoachOverview(s);
ntOv.teams.forEach(function (t) {
  assert(t.coach.wage < 0.15 && t.coach.fee <= 0.25, 'national coach money realistic: ' + t.coach.name + ' fee ' + t.coach.fee + ' wage ' + t.coach.wage);
  assert(t.contract && t.contract.yearsLeft > 0 && t.contract.untilLabel, 'national coach contract info present');
});
const yOv = E.getYouthCoachOverview(s);
yOv.coaches.forEach(function (x) {
  assert(x.coach.wage < 0.03 && x.coach.fee < 0.1, 'youth coach money realistic: ' + x.coach.name);
  assert(x.contract && x.contract.yearsLeft > 0, 'youth coach contract info present');
});
assert(E.getUpkeep(s) < 10, 'upkeep returns to realistic range: ' + E.getUpkeep(s));
// 续约
s.ap = 5; const until0 = s.national.coaches.senior.contractUntilTurn; const fRenew = s.funds;
const rr = E.renewNationalCoach(s, 'senior', 2);
assert(rr.ok, 'renew national coach ok: ' + rr.reason);
assert(s.national.coaches.senior.contractUntilTurn === until0 + 4, 'renewal extends contract by 2 years');
assert(s.funds < fRenew && (fRenew - s.funds) < 0.1, 'renewal fee is a small realistic amount');
// 绩效条款：成绩差 → 解约零违约金
const s2 = E.createInitialState('standard'); resAll(s2);
s2.national.results = [{ turn: s2.turn, team: 'senior', kind: 'wcq_r18', code: 'wcq_r18', tier: 1, name: '世预赛', label: '出局' }];
const infoBad = E.getCoachContractInfo(s2, s2.national.coaches.senior, 'senior');
assert(infoBad.underperformed === true && infoBad.severance === 0, 'poor results trigger zero-severance performance clause');
s2.ap = 5; s2.events.pending = []; const f2 = s2.funds;
const dis = E.dismissNationalCoach(s2, 'senior');
assert(dis.ok, 'dismiss underperforming coach ok: ' + dis.reason);
assert(s2.national.coaches.senior.interim === true, 'interim coach takes over');
assert(s2.funds === f2, 'zero severance when performance clause applies');
assert(s2.national.coachMarket.some(function (c) { return c.coachId === 'c_nt_shen'; }), 'dismissed coach returns to market');
// 合同到期不续约：自由身离任
const s3 = E.createInitialState('standard'); resAll(s3);
s3.events.pending = []; s3.ap = 0;
s3.national.coaches.senior.contractUntilTurn = s3.turn + 1;
s3.quarter = 1;
const report3 = E.advanceTurn(s3);
assert(report3, 'advance turn to contract expiry ok');
assert(s3.national.coaches.senior.interim === true, 'expired coach leaves after contract expiry');
assert(s3.news.some(function (n) { return n.title.indexOf('合同到期离任') >= 0; }), 'expiry news generated');
assert(s3.national.coachMarket.some(function (c) { return c.coachId === 'c_nt_shen'; }), 'expired coach enters free market');

// 3) 前任遗产：初始影响 + 政策化解 + 界面展示
const sl = E.createInitialState('standard');
const legacy = E.getLegacyReformsOverview(sl);
assert(legacy.length === 8, 'legacy reforms initialized: ' + legacy.length);
assert(legacy.some(function (x) { return x.category === '青训'; }) && legacy.some(function (x) { return x.category === '联赛'; }) && legacy.some(function (x) { return x.category === '技战术指导'; }) && legacy.some(function (x) { return x.category === '赞助商'; }) && legacy.some(function (x) { return x.category === '国家队成绩'; }), 'legacy covers youth/league/technical/sponsor/national results');
assert(sl.funds === 82, 'legacy sponsor deficit affects starting funds: ' + sl.funds);
assert(sl.metrics.youthQuality === 35, 'legacy youth impacts apply to starting metrics: ' + sl.metrics.youthQuality);
resAll(sl);
sl.ap = 10; sl.funds = 300; sl.events.pending = [];
// 青训政策升级需要足够的教练数量/质量与基地/体育场（来自教练培养体系、企业与投资、社会与区域，以及无上限建设行动）
sl.youth.coachSystem.total = 30000; sl.metrics.coachQuality = 46;
sl.society = Object.assign({}, sl.society, { facilities: 80, stadiumAsset: 80, countyCoverage: 60 });
sl.youth.resources = { bases: 4, stadiums: 7, coaches: 0, arrears: 0 };
assert(buyOk(sl, 'campus_football').ok && buyOk(sl, 'campus_football').ok, 'buy campus football Lv.2');
assert(E.getLegacyReformsOverview(sl).find(function (x) { return x.id === 'legacy_youth_campus'; }).resolved === true, 'legacy youth campus resolved by Lv.2 policy');
assert(buyOk(sl, 'sponsor_system').ok && buyOk(sl, 'sponsor_system').ok, 'buy sponsor system Lv.2');
const legAfter = E.getLegacyReformsOverview(sl);
assert(legAfter.find(function (x) { return x.id === 'legacy_neutral_name'; }).resolved === true && legAfter.find(function (x) { return x.id === 'legacy_sponsor'; }).resolved === true, 'sponsor legacy resolved at Lv.2');
assert(E.canBuyPolicy(sl, 'youth_compensation').ok, 'new youth compensation policy available');
const polHtml = V.policies(sl, { policyDomain: 'all' });
assert(polHtml.indexOf('接过的足球遗产') >= 0 && polHtml.indexOf('化解方向') >= 0, 'legacy panel rendered on policies page');
assert(polHtml.indexOf('国家队与联赛赞助商体系') >= 0 && polHtml.indexOf('青训补偿与培养激励') >= 0, 'new sponsor/youth policies rendered');
const legHtmlResolved = V.policies(sl, { policyDomain: 'all' });
assert(legHtmlResolved.indexOf('已化解') >= 0, 'resolved legacy shown');

// 4) 派系施压：有具体摩擦与说明
const sf = E.createInitialState('standard'); resAll(sf);
D.FACTION_IDS.forEach(function (f) { sf.factions[f] = 30; });
const resInfo = E.getFactionResistance(sf);
assert(resInfo.frictions && Object.keys(resInfo.frictions).length >= 5, 'faction frictions cover multiple domains');
assert(resInfo.factionEffects.length >= 5, 'faction effect descriptions available');
const govHtml = V.governance(sf, {});
assert(govHtml.indexOf('派系施压的实际影响') >= 0 && govHtml.indexOf('国字号集训与行政审批') >= 0 && govHtml.indexOf('校园足球与学籍协调遇阻') >= 0, 'governance explains actual faction effects');

// 5) 结局警示：平时不吓玩家，任期结束集中警示教育
const se = E.createInitialState('standard'); resAll(se);
se.ap = 5; se.events.pending = [];
const rc = E.commitCorruption(se, 'kickback');
assert(rc.ok, 'accept cooperation ok');
const eduWarn = E.getEndingEducationWarnings(se);
assert(eduWarn.some(function (w) { return w.title.indexOf('权力寻租') >= 0; }), 'ending warns about rent-seeking when record exists');
assert(eduWarn.every(function (w) { return w.title && w.text && w.text.length > 20; }), 'ending education items complete');
// 界面检查：合作卡片/财务页不出现敏感警示词，结局页在 app.js 中读取该警示
const fHtml = V.finance(se, {});
['廉政警示', '被调查概率', '隐秘证据', '了解后果 · 伸手', '最后没有赢家'].forEach(function (w) { assert(fHtml.indexOf(w) < 0, 'finance UI hides: ' + w); });
const appSrc = require('fs').readFileSync(path.join(root, 'js/app.js'), 'utf8');
assert(appSrc.indexOf('getEndingEducationWarnings') >= 0 && appSrc.indexOf('历史镜鉴') >= 0, 'final ending modal includes historical warnings');

console.log('ALL P2 REALISM TESTS PASSED');
