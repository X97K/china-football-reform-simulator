/* 国字号主教练任免 + 教练经纪公司 + 国内/海外联赛教练市场测试：node tools/coach-market-test.js */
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

const s = E.createInitialState('standard'); resAll(s);

// 1) 五支国字号球队都有正式主教练，且全部有经纪公司
const ntOv = E.getNationalCoachOverview(s);
assert(ntOv.teams.length === 5, '5 national teams');
const keys = ntOv.teams.map(t => t.key).sort().join(',');
assert(keys === 'senior,u20,u22,u23,women', 'national team keys: ' + keys);
ntOv.teams.forEach(t => {
  assert(t.coach && !t.interim, 'formal coach for ' + t.key);
  assert(t.agency && E.AGENCY_MAP[t.agency.id], 'agency for national coach ' + t.key);
  assert(E.getCoachAgencyInfo(t.coach), 'agency info for ' + t.key);
});
console.log('national coaches:', ntOv.teams.map(t => t.def.short + '·' + t.coach.name + '(' + t.agency.short + ')').join(' / '));

// 2) 青训梯队主教练和青训教练市场候选人也都有对应经纪公司
const yOv = E.getYouthCoachOverview(s);
E.AGE_GROUPS.forEach(g => {
  const c = s.youth.coaches[g.key];
  assert(c.interim || E.getCoachAgencyInfo(c), 'youth coach agency ' + g.key);
});
assert(yOv.market.length >= 8 && yOv.market.every(m => m.agency && E.AGENCY_MAP[m.agency.id]), 'youth market candidates have agencies');

// 3) 国字号教练市场覆盖 自由名帅 / 国内联赛主帅 / 海外联赛主帅
const src = {}; ntOv.market.forEach(m => { src[m.marketSource] = (src[m.marketSource] || 0) + 1; });
console.log('national market:', ntOv.market.length, JSON.stringify(src));
assert(src.free > 0 && src.domestic >= 16 && src.overseas >= 10, 'market has free, domestic and overseas coaches');
assert(ntOv.market.every(m => m.agency && E.AGENCY_MAP[m.agency.id]), 'national market candidates have agencies');
const domSample = ntOv.market.find(m => m.marketSource === 'domestic');
const ovSample = ntOv.market.find(m => m.marketSource === 'overseas');
console.log('samples:', domSample.fromClub, '|', ovSample.fromClub, '| agencies:', domSample.agency.name, '/', ovSample.agency.name);
assert(domSample.fromClub.indexOf('中超') >= 0, 'domestic coach from CSL club');
assert(ovSample.fromClub.indexOf('俱乐部') >= 0, 'overseas coach from overseas club');

// 4) 主教练主导战术：国家队打法 = 主帅理念；足协不能硬改
const senior = s.national.coaches.senior;
const ti0 = E.getTacticInfo(s, 'senior');
assert(ti0.style === senior.style && ti0.coachName === senior.name && ti0.coachLed, 'senior tactic follows head coach');
const otherStyle = E.TACTIC_ORDER.find(k => k !== senior.style);
const rej = E.setSeniorStyle(s, otherStyle);
assert(!rej.ok && s.tactics.senior === senior.style, 'cannot override head coach tactic: ' + (rej.reason || ''));
console.log('senior tactic locked:', rej.reason);

// 5) 国字号换帅：资金扣除、战术切换、原主帅回市场、有经纪公司记录
s.ap = 3;
const beforeFunds = s.funds;
const cand = ntOv.market.slice().sort((a, b) => b.fits.u20.bonus - a.fits.u20.bonus)[0];
const ap = E.appointNationalCoach(s, 'u20', cand.id);
assert(ap.ok, 'appoint u20 coach: ' + ap.reason);
assert(s.national.coaches.u20.name === cand.coach.name && s.national.coaches.u20.style === cand.coach.style, 'u20 coach updated');
assert(E.getTacticInfo(s, 'u20').style === cand.coach.style, 'u20 tactic switches to new coach style');
assert(s.funds < beforeFunds, 'funds deducted for fee + severance');
assert(s.national.coachMarket.every(m => m.coachId !== cand.id), 'appointed coach leaves market');
console.log('appoint u20:', ap.message);

// 6) 解雇后代理教练组临时带队；期间足协可以临时指定打法；之后可再选帅
s.ap = 3;
const oldSenior = s.national.coaches.senior;
const dis = E.dismissNationalCoach(s, 'senior');
assert(dis.ok && s.national.coaches.senior.interim, 'senior coach dismissed -> interim');
assert(E.getTacticInfo(s, 'senior').interim, 'tactic info marks interim');
const tmp = E.setSeniorStyle(s, otherStyle);
assert(tmp.ok && s.tactics.senior === otherStyle, 'interim allows federation to pick style: ' + (tmp.reason || tmp.message));
const seniorAgain = E.appointNationalCoach(s, 'senior', s.national.coachMarket.find(m => m.coachId !== oldSenior.coachId).coachId);
assert(seniorAgain.ok, 'appoint new senior coach: ' + seniorAgain.reason);
assert(!s.national.coaches.senior.interim && E.getTacticInfo(s, 'senior').style === s.national.coaches.senior.style, 'new senior coach leads tactic again');

// 7) 主教练薪资计入国家队预算（upkeep 增加）
const br = E.getUpkeepBreakdown(s);
const natItem = br.items.find(x => x.key === 'national');
assert(natItem && natItem.amount > 1.3, 'national coach wages included in national upkeep: ' + (natItem && natItem.amount));

// 8) 国家队页面展示国字号主帅面板与经纪公司
const html = V.national(s, {});
['国字号主教练任免', '国字号教练市场', '经纪公司', '主教练主导'].forEach(t => assert(html.indexOf(t) >= 0, 'national view shows ' + t));
assert(html.indexOf('国家队战术风格与选材适配') >= 0, 'style lab still present');
console.log('ALL COACH-MARKET TESTS PASSED');
