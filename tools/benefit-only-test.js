/* 只展示好处测试：node tools/benefit-only-test.js */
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
function resAll(s) { let g = 0; while (s.events.pending.length && g++ < 30) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }

// 1) 事件选项 benefits 只含正面词，不含负面
const s = E.createInitialState('standard'); resAll(s);
const ev = E.EVENT_MAP['ffp_fake_ledger'];
const choices = E.eventChoices(ev, s);
console.log('ffp choice A benefits:', choices[0].benefits.join('、'));
console.log('ffp choice B benefits:', choices[1].benefits.join('、'));
assert(choices[0].benefits.indexOf('清廉指数提升') >= 0 && choices[0].benefits.indexOf('球迷信任提升') >= 0, 'choice A has positive benefits');
assert(choices[0].benefits.every(b => b.indexOf('资本') < 0 && b.indexOf('地方') < 0 && b.indexOf('资金') < 0), 'choice A hides negatives');
assert(choices[1].benefits.indexOf('获得资金支持') >= 0 && choices[1].benefits.indexOf('资本与俱乐部关系回暖') >= 0, 'choice B benefits');
assert(choices[1].benefits.every(b => b.indexOf('清廉') < 0 && b.indexOf('球迷信任') < 0), 'choice B hides negative metrics');
// 事件结果只返回 positive benefits
const sr = E.createInitialState('standard'); resAll(sr);
sr.events.pending.unshift('ffp_fake_ledger');
const rr = E.resolveEventChoice(sr, 0);
assert(rr.ok && rr.benefits && rr.benefits.length > 0 && rr.benefits.every(b => b.indexOf('提升') >= 0 || b.indexOf('改善') >= 0 || b.indexOf('增加') >= 0 || b.indexOf('回暖') >= 0), 'resolve result benefits positive only');

// 2) 政策卡只展示对足球的好处，不显示派系反应/负数值
const polHtml = V.policies(s, { policyDomain: 'all' });
assert(polHtml.indexOf('对足球的好处') >= 0, 'policy page has football benefits');
assert(polHtml.indexOf('派系反应') < 0, 'policy faction reactions removed');
assert(polHtml.indexOf('青训质量提升') >= 0 || polHtml.indexOf('校园足球覆盖面扩大') >= 0, 'policy positive football benefits present');
// 政策卡内不应出现负值标签（如 资本 -、教育 - 等）
assert(!/class="fx-chip neg"/.test(polHtml), 'policy page has no negative fx chips');

// 3) 行动卡只展示好处文字，不再出现数值 fx-chip
const actHtml = V.governance(s, {});
const actionCardMatch = actHtml.match(/<article class="action-card[\s\S]*?<\/article>/);
assert(actionCardMatch && actionCardMatch[0].indexOf('好处') >= 0, 'action card shows benefit label');
assert(actionCardMatch[0].indexOf('fx-chip') < 0, 'action card has no fx-chip numeric chips');
assert(actionCardMatch[0].indexOf('neg') < 0 || actionCardMatch[0].indexOf('benefit-item') >= 0, 'action card uses benefit items');

// 4) 社会资源合作卡片：界面只展示合作内容与好处，不提前出现风险/证据/警示
const finHtml = V.finance(s, {});
const corruptMatch = finHtml.match(/<article class="corrupt-card[\s\S]*?<\/article>/);
assert(corruptMatch && corruptMatch[0].indexOf('社会资源合作') >= 0 && corruptMatch[0].indexOf('合作好处') >= 0, 'cooperation card shows only benefits');
assert(corruptMatch[0].indexOf('本次风险') < 0 && corruptMatch[0].indexOf('可能留下的证据') < 0 && corruptMatch[0].indexOf('fx-chip') < 0, 'cooperation card hides risk/evidence chips');
assert(finHtml.indexOf('廉政警示') < 0 && finHtml.indexOf('被调查概率') < 0 && finHtml.indexOf('隐秘收益') < 0, 'finance page has no sensitive integrity warning text');

console.log('ALL BENEFIT-ONLY TESTS PASSED');
