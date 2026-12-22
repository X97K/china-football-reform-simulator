/* 存档管理回归：最多 3 个手动存档位，空/满状态渲染、读取/覆盖/删除入口与落地页入口 */
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..');
global.window = global;
// 模拟浏览器 localStorage
global.localStorage = (function () {
  let store = {};
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; },
    clear: function () { store = {}; }
  };
})();
require(path.join(root, 'js/data.js'));
require(path.join(root, 'js/data-ext.js'));
const E = require(path.join(root, 'js/engine.js'));
const D = global.CFR_DATA;
global.CFR_ENGINE = E;
require(path.join(root, 'js/ui-kit.js'));
require(path.join(root, 'js/views.js'));
const V = global.CFR_VIEWS;
function assert(c, m) { if (!c) throw new Error('ASSERT FAIL: ' + m); }

// 1) 准备两个不同进度的存档（槽 1 与槽 3），槽 2 留空
const s1 = E.createInitialState('standard');
const s3 = E.createInitialState('hard');
s3.turn = 3; s3.quarter = 0; s3.funds = 123.4; s3.political = 66;
s3.policies.campus_football = 2;
localStorage.setItem('cfr_manual_slot_1', JSON.stringify({ savedAt: Date.now(), state: s1 }));
localStorage.setItem('cfr_manual_slot_3', JSON.stringify({ savedAt: Date.now(), state: s3 }));
const cur = E.createInitialState('standard');

// 2) 存档管理页渲染：3 个槽位，元数据、读取/覆盖/删除/保存入口
const html = V.saves(cur, {});
assert(html.indexOf('存档管理') >= 0 && html.indexOf('最多 3 个手动存档位') >= 0, 'save manager page rendered');
[1, 2, 3].forEach(function (i) { assert(html.indexOf('存档位 ' + i) >= 0, 'slot ' + i + ' rendered'); });
assert(html.indexOf('存档位 4') < 0, 'no more than 3 slots');
assert((html.match(/class="save-slot-card /g) || []).length === 3, 'exactly 3 slot cards');
assert(html.indexOf('读取存档') >= 0 && html.indexOf('覆盖保存') >= 0 && html.indexOf('删除') >= 0 && html.indexOf('保存当前进度') >= 0, 'slot actions rendered');
assert(html.indexOf(E.periodInfo(3, 0).label) >= 0 && html.indexOf('123.4') >= 0 && html.indexOf(D.DIFFICULTIES.hard.name) >= 0, 'slot 3 metadata rendered');
assert(html.indexOf('空存档位') >= 0 && html.indexOf('手动存档位') >= 0, 'empty slot state rendered');
assert(html.indexOf('导出存档') >= 0 && html.indexOf('导入存档') >= 0, 'export/import still accessible');

// 3) 无进行中游戏（落地页弹窗）：不能保存，只能读取已有槽位
const landingHtml = V.saveSlotCards(null, { canSave: false });
assert(landingHtml.indexOf('读取存档') >= 0 && landingHtml.indexOf('disabled') >= 0, 'landing slots allow load only');
assert(landingHtml.indexOf('当前没有进行中的游戏') >= 0, 'landing shows no active game note');
assert((landingHtml.match(/data-action="save-slot"/g) || []).length >= 1 && landingHtml.indexOf('保存当前进度') >= 0, 'empty slot save button disabled');

// 4) 损坏存档安全处理：不崩溃、显示为空
localStorage.setItem('cfr_manual_slot_2', '{broken json');
const htmlBad = V.saves(cur, {});
assert((htmlBad.match(/class="save-slot-card /g) || []).length === 3 && htmlBad.indexOf('存档位 2') >= 0, 'corrupt slot safely treated as empty');

// 5) app.js 接线检查：3 个存档位、保存/读取/删除、落地页入口与侧栏入口
const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
assert(appSrc.indexOf("cfr_manual_slot_") >= 0 && appSrc.indexOf('const SLOT_COUNT = 3') >= 0, 'app uses 3 manual slot keys');
['save-slot', 'load-slot', 'delete-slot', 'confirm-delete-slot', 'open-saves'].forEach(function (a) {
  assert(appSrc.indexOf("'" + a + "'") >= 0, 'action wired: ' + a);
});
assert(appSrc.indexOf('存档管理') >= 0 && appSrc.indexOf("tab: 'saves'") >= 0 || appSrc.indexOf("data-tab=\"saves\"") >= 0, 'save manager tab/sidebar entry');
assert(appSrc.indexOf('landing-saves-btn') >= 0 && appSrc.indexOf('open-saves') >= 0, 'landing page entry present');
assert(appSrc.indexOf('renderSavesModal') >= 0 && appSrc.indexOf('renderConfirmDeleteSlotModal') >= 0, 'save modals present');

console.log('ALL SAVE SLOT TESTS PASSED');
