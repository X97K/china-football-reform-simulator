/* 中国足球改革模拟器 · 模拟引擎
 * 纯数据驱动，不依赖 DOM；可在浏览器与 Node 中运行。
 */
(function (global) {
  'use strict';

  const D = global.CFR_DATA || (typeof require !== 'undefined' ? require('./data.js') : null);
  if (!D) throw new Error('CFR_DATA 未加载');

  const FACTION_IDS = D.FACTION_IDS;
  const POLICY_MAP = {}; D.POLICIES.forEach(function (p) { POLICY_MAP[p.id] = p; });
  const isYouthDomain = function (d) { return d === 'youth' || d === 'pro_youth' || d === 'sports_edu'; };
  const CITY_MAP = {}; D.CITIES.forEach(function (c) { CITY_MAP[c.id] = c; });
  const MODEL_MAP = {}; D.CITY_MODELS.forEach(function (m) { MODEL_MAP[m.id] = m; });
  const EVENT_MAP = {}; D.EVENTS.forEach(function (e) { EVENT_MAP[e.id] = e; });
  const ACH_MAP = {}; D.ACHIEVEMENTS.forEach(function (a) { ACH_MAP[a.id] = a; });
  const TACTICS = D.TACTICS || {};
  const TACTIC_ORDER = D.TACTIC_ORDER || ['possession', 'press', 'counter', 'wings', 'direct'];
  const STYLE_BEATS = D.STYLE_BEATS || {};
  const LEAGUE_MAP = {}; (D.OVERSEAS_LEAGUES || []).forEach(function (l) { LEAGUE_MAP[l.id] = l; });
  const CLUB_MAP = {}; D.CLUBS.forEach(function (c) { CLUB_MAP[c.id] = c; });
  const ENTERPRISE_SECTORS = D.ENTERPRISE_SECTORS || {};
  const ENTERPRISE_DEAL_TYPES = D.ENTERPRISE_DEAL_TYPES || [];
  const ENTERPRISES = D.ENTERPRISES || [];
  const ENTERPRISE_MAP = {}; ENTERPRISES.forEach(function (e) { ENTERPRISE_MAP[e.id] = e; });
  const ENTERPRISE_DEAL_MAP = {}; ENTERPRISE_DEAL_TYPES.forEach(function (t) { ENTERPRISE_DEAL_MAP[t.id] = t; });
  const VICE_SOURCES = D.VICE_SOURCES || {};
  const ENTERPRISE_BASE_INCOME = 1.3;
  const AGE_GROUPS = [
    { key: 'u9', name: 'U9 启蒙', range: '8—9 岁', min: 8, max: 9, focus: '兴趣、球感、协调性与小场地游戏，不急于固定位置' },
    { key: 'u11', name: 'U11 基础', range: '10—11 岁', min: 10, max: 11, focus: '技术启蒙、双脚能力、第一次团队配合与战术概念' },
    { key: 'u13', name: 'U13 成长', range: '12—14 岁', min: 12, max: 14, focus: '位置认知、技术定型与第一次系统战术课' },
    { key: 'u15', name: 'U15 发展', range: '15—16 岁', min: 15, max: 16, focus: '对抗强度、战术执行、体能敏感期与精英联赛' },
    { key: 'u17', name: 'U17 精英', range: '17—18 岁', min: 17, max: 18, focus: '高强度对抗、多流派战术切换与国字号选拔' },
    { key: 'u19', name: 'U19 衔接', range: '19—21 岁', min: 19, max: 21, focus: '一线队衔接、留洋出口与职业素养' }
  ];
  const AGE_GROUP_MAP = {}; AGE_GROUPS.forEach(function (g) { AGE_GROUP_MAP[g.key] = g; });
  const COACH_CANDIDATES = D.COACH_CANDIDATES || [];
  const NT_TEAMS = D.NATIONAL_COACH_TEAMS || [
    { key: 'senior', name: '男足国家队', short: '男足', glyph: '国', desc: '成年男足国家队主帅' },
    { key: 'women', name: '女足国家队', short: '女足', glyph: '女', desc: '女足国家队主帅' },
    { key: 'u23', name: 'U23 国奥', short: '国奥', glyph: '奥', desc: 'U23 国奥主帅' },
    { key: 'u22', name: 'U22 国家队', short: 'U22', glyph: '22', desc: 'U22 国家队主帅' },
    { key: 'u20', name: 'U20 国青', short: 'U20', glyph: '20', desc: 'U20 国青主帅' }
  ];
  const NT_TEAM_MAP = {}; NT_TEAMS.forEach(function (t) { NT_TEAM_MAP[t.key] = t; });
  const NT_COACH_KEYS = NT_TEAMS.map(function (t) { return t.key; });
  const NT_INITIAL_COACHES = D.NT_INITIAL_COACHES || {};
  const NATIONAL_COACH_CANDIDATES = D.NATIONAL_COACH_CANDIDATES || [];
  const COACH_ATTR_KEYS = ['tactical', 'youthDev', 'communication', 'fitness', 'gk'];
  const INFLUENCERS = D.INFLUENCERS || [];
  const INFLUENCER_MAP = {}; INFLUENCERS.forEach(function (x) { INFLUENCER_MAP[x.id] = x; });
  const MEDIA_PRESSURE_TEMPLATES = D.MEDIA_PRESSURE_TEMPLATES || {};
  const MAX_CITY_PROJECTS = 5;
  function styleBeats(a, b) {
    const t = TACTICS[a];
    return !!(t && t.beats && t.beats.indexOf(b) >= 0);
  }
  function coachLicense(q) {
    return q >= 80 ? '职业级' : q >= 64 ? 'A级' : q >= 52 ? 'B级' : q >= 40 ? 'C级' : 'D级';
  }
  function coachOverall(c) {
    return round1(0.35 * c.attrs.tactical + 0.25 * c.attrs.youthDev + 0.2 * c.attrs.communication + 0.1 * c.attrs.fitness + 0.1 * c.attrs.gk);
  }
  function makeCoachMastery(style, secondaryStyle, quality) {
    const m = {};
    const primary = clamp(round1(64 + (quality - 40) * 1.4), 62, 88);
    const secondary = clamp(round1(50 + (quality - 40) * 1.0), 48, 70);
    TACTIC_ORDER.forEach(function (k, i) {
      if (k === style) m[k] = primary;
      else if (k === secondaryStyle) m[k] = secondary;
      else m[k] = 28 + ((i * 7 + Math.round(quality)) % 14);
    });
    return m;
  }
  function createInitialCoachSystem() {
    return {
      total: 15000,
      license: { d: 8600, c: 4100, b: 1700, a: 520, pro: 80 },
      lecturers: 140, foreign: 18, graduates: 0, actionGrads: 0,
      styleMix: { press: 0.17, possession: 0.24, total: 0.06, direct: 0.13, counter: 0.15, wings: 0.14, catenaccio: 0.06, vertical: 0.05 }
    };
  }
  const SURNAMES = ['李', '王', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '胡', '朱', '高', '林', '何', '郭', '马', '罗', '梁', '宋', '郑', '谢', '韩', '唐', '冯', '于', '董', '萧', '程', '曹', '袁', '邓', '许', '傅', '沈', '曾', '彭', '吕'];
  const GIVEN = ['子轩', '浩然', '嘉树', '宇航', '俊杰', '明远', '博文', '一鸣', '天佑', '泽楷', '梓豪', '思远', '逸飞', '承宇', '景行', '修远', '启航', '文昊', '奕辰', '瑞霖', '家豪', '志远', '晨曦', '凯文', '子墨', '云帆', '星野', '立诚', '致远', '锦程'];
  const POSITIONS = ['门将', '中卫', '中卫', '右后卫', '左后卫', '后腰', '中场', '前腰', '边锋', '边锋', '前锋', '前锋'];

  /* ============================================================
   * 工具
   * ============================================================ */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function round2(v) { return Math.round(v * 100) / 100; }
  function round3(v) { return Math.round(v * 1000) / 1000; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

  function nextRand(s) {
    let t = (s.rngState = (s.rngState + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // 金额自适应显示：不足 0.1 亿时按“万元”显示，避免主帅薪资与会议成本出现不现实的大数
  function formatMoney(v) {
    if (v == null || !isFinite(v)) return '0';
    const n = Number(v);
    if (Math.abs(n) >= 0.1) return (Math.round(n * 100) / 100) + ' 亿元';
    return Math.round(n * 10000) + ' 万元';
  }
  function formatMoneyShort(v) {
    if (v == null || !isFinite(v)) return '0';
    const n = Number(v);
    if (Math.abs(n) >= 0.1) return (Math.round(n * 100) / 100) + ' 亿';
    return Math.round(n * 10000) + ' 万';
  }
  function randInt(s, a, b) { return Math.floor(nextRand(s) * (b - a + 1)) + a; }
  function chance(s, p) { return nextRand(s) < p; }
  function pickWeighted(s, arr) {
    let total = 0;
    arr.forEach(function (x) { total += (x.weight == null ? 1 : x.weight); });
    let r = nextRand(s) * total;
    for (let i = 0; i < arr.length; i++) {
      r -= (arr[i].weight == null ? 1 : arr[i].weight);
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  }
  function poisson(s, lambda) {
    const L = Math.exp(-lambda);
    let k = 0, p = 1;
    do { k++; p *= nextRand(s); } while (p > L && k < 30);
    return k - 1;
  }

  const FX_BOUNDS = {
    youthPop: [0, 500], youthQuality: [0, 100], youthStrength: [0, 100], campusCoverage: [0, 100],
    coachQuality: [0, 100], leagueHealth: [0, 100], seniorStrength: [20, 100], womenStrength: [20, 100],
    integrity: [0, 100], mediaOfficial: [0, 100], mediaSelf: [0, 100], fanTrust: [0, 100],
    balance: [0, 100], commercial: [0, 100], attendance: [0.3, 8]
  };

  const FX_META = {
    funds: { label: '资金', unit: '亿', digits: 1, good: 'up' },
    political: { label: '政治资本', digits: 0, good: 'up' },
    risk: { label: '廉政风险', digits: 0, good: 'down' },
    youthPop: { label: '青训人口', unit: '万', digits: 1, good: 'up' },
    youthQuality: { label: '青训质量', digits: 1, good: 'up' },
    youthStrength: { label: '青年队实力', digits: 1, good: 'up' },
    campusCoverage: { label: '校园覆盖', digits: 1, good: 'up' },
    coachQuality: { label: '教练水平', digits: 1, good: 'up' },
    leagueHealth: { label: '联赛健康', digits: 1, good: 'up' },
    seniorStrength: { label: '男足实力', digits: 1, good: 'up' },
    womenStrength: { label: '女足实力', digits: 1, good: 'up' },
    integrity: { label: '清廉指数', digits: 1, good: 'up' },
    mediaOfficial: { label: '官媒评价', digits: 1, good: 'up' },
    mediaSelf: { label: '自媒体口碑', digits: 1, good: 'up' },
    fanTrust: { label: '球迷信任', digits: 1, good: 'up' },
    balance: { label: '体教融合', digits: 1, good: 'up' },
    commercial: { label: '商业价值', digits: 1, good: 'up' },
    attendance: { label: '场均上座', unit: '万', digits: 2, good: 'up' },
    cityBrand: { label: '城市品牌', digits: 1, good: 'up' },
    cityQuality: { label: '运营品质', digits: 1, good: 'up' },
    cityAuthenticity: { label: '城市真实性', digits: 1, good: 'up' },
    cityTourismMult: { label: '文旅系数', digits: 2, good: 'up' },
    cityJobsMult: { label: '就业系数', digits: 2, good: 'up' },
    cityTaxMult: { label: '税收系数', digits: 2, good: 'up' },
    cityDebt: { label: '城市债务', unit: '亿', digits: 1, good: 'down' }
  };

  function formatDelta(key, value) {
    let meta = FX_META[key];
    if (!meta && D.FACTIONS[key]) meta = { label: D.FACTIONS[key].short, digits: 0, good: 'up', full: D.FACTIONS[key].name };
    if (!meta) return { key: key, label: key, full: key, text: (value > 0 ? '+' : '') + value, good: value > 0, css: value > 0 ? 'pos' : 'neg' };
    const digits = meta.digits == null ? 1 : meta.digits;
    let abs = Math.abs(value).toFixed(digits);
    if (digits > 0) abs = abs.replace(/\.?0+$/, '');
    const sign = value > 0 ? '+' : '-';
    const isGood = meta.good === 'down' ? value < 0 : value > 0;
    return {
      key: key, label: meta.label, full: meta.full || meta.label,
      text: sign + abs + (meta.unit || ''), good: isGood, css: isGood ? 'pos' : 'neg'
    };
  }
  function effectTokens(eff) {
    if (!eff) return [];
    const out = [];
    Object.keys(eff).forEach(function (k) {
      const v = eff[k];
      if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) < 1e-9) return;
      out.push(formatDelta(k, v));
    });
    return out;
  }
  function summarizeEffects(eff) {
    return effectTokens(eff).map(function (t) { return t.label + ' ' + t.text; }).join(' · ');
  }
  // 只把“好处”翻译成文字（不显示负数值、不显示风险数值），供事件选项、政策与行动卡展示
  const BENEFIT_TEXT_MAP = {
    youthPop: '青训人口增加', youthQuality: '青训质量提升', youthStrength: '青年队实力提升',
    seniorStrength: '男足实力提升', womenStrength: '女足实力增强', leagueHealth: '联赛健康提升',
    commercial: '商业价值提升', attendance: '上座率提升', integrity: '清廉指数提升',
    mediaOfficial: '官媒评价提升', mediaSelf: '自媒体口碑提升', fanTrust: '球迷信任提升',
    balance: '体教融合改善', coachQuality: '教练水平提升', campusCoverage: '校园足球覆盖面扩大',
    funds: '获得资金支持', political: '政治资本提升', cityBrand: '城市品牌提升',
    cityQuality: '运营品质提升', cityAuthenticity: '城市真实性提升',
    cityTourismMult: '城市文旅吸引力提升', cityJobsMult: '城市就业带动增强', cityTaxMult: '城市税收贡献提升'
  };
  function getBenefitTexts(eff, opts) {
    opts = opts || {};
    const footballOnly = !!opts.footballOnly;
    const includeFactions = !footballOnly && opts.includeFactions !== false;
    const out = [];
    const add = function (t) { if (t && out.indexOf(t) < 0) out.push(t); };
    Object.keys(eff || {}).forEach(function (k) {
      const v = eff[k];
      if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) < 1e-9) return;
      if (k === 'risk') return;
      if (k === 'cityDebt') { if (v < 0) add('减轻城市债务'); return; }
      if (v <= 0) return;
      if (BENEFIT_TEXT_MAP[k]) { add(BENEFIT_TEXT_MAP[k]); return; }
      if (includeFactions && D.FACTIONS[k]) add(D.FACTIONS[k].name + '关系回暖');
    });
    return out;
  }

  const QUARTER_NAMES = ['第一季度', '第二季度', '第三季度', '第四季度'];
  // turn 仍以“半年”为索引（兼容联赛/国家队/任期等赛历），quarter 为半年内的第 1/2 个季度
  function periodInfo(turn, quarter) {
    const t = Math.max(0, turn);
    const q = Number(quarter) === 1 ? 1 : 0;
    const year = 2026 + Math.floor(t / 2);
    const half = t % 2;
    const qoy = half * 2 + q;
    return {
      turn: t, year: year, half: half, quarter: q, quarterOfYear: qoy,
      label: year + '年' + QUARTER_NAMES[qoy],
      halfLabel: year + '年' + (half === 0 ? '上半年' : '下半年'),
      short: String(year).slice(2) + 'Q' + (qoy + 1)
    };
  }
  function currentPeriod(s) { return periodInfo(s.turn, s.quarter || 0); }
  // 多足球城基础访问器：s.cities 为项目数组，s.city 始终同步为“代表性项目”（兼容旧逻辑与事件条件）
  function getCityList(s) {
    if (!Array.isArray(s.cities)) s.cities = [];
    return s.cities;
  }
  function getCityByKey(s, key) {
    return getCityList(s).filter(function (c) { return (c.key || c.cityId) === key; })[0] || null;
  }
  function hasCityPhase(s, phase) {
    return getCityList(s).some(function (c) { return c.phase >= phase; });
  }
  function getMaxCityPhase(s) {
    let m = 0; getCityList(s).forEach(function (c) { if (c.phase > m) m = c.phase; }); return m;
  }
  function getPrimaryCity(s) {
    const list = getCityList(s);
    if (!list.length) return null;
    let best = list[0];
    list.forEach(function (c) {
      const bv = c.phase >= 3 ? (c.quality + c.brand) : (c.phase * 1000 + (c.invested || 0));
      const bestV = best.phase >= 3 ? (best.quality + best.brand) : (best.phase * 1000 + (best.invested || 0));
      if (c.phase > best.phase || (c.phase === best.phase && bv > bestV)) best = c;
    });
    return best;
  }
  function syncPrimaryCity(s) {
    const list = getCityList(s);
    if (!list.length) { s.city = createEmptyCity(); return s.city; }
    s.city = getPrimaryCity(s);
    return s.city;
  }

  /* ============================================================
   * 任期、部门蛰伏、竞选承诺与接班人
   * ============================================================ */
  const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];
  const TERM_LEN = 8;
  function termNumberLabel(n) { n = Number(n) || 1; return '第' + (CN_NUM[n] || n) + '任期'; }
  const SPECIAL_METRICS = {
    youthPop5: { label: '注册青少年' }, seniorStrengthNorm: { label: '男足实力' }, cityVitality: { label: '足球城活跃度' },
    nationalMood: { label: '国字号口碑' }, overseas: { label: '海外军团' }, lowRisk: { label: '低风险' }
  };
  function getCityVitality(s) {
    const list = getCityList(s);
    if (!list.length) return 15;
    let best = 15;
    list.forEach(function (c) {
      let v = 15;
      if (c.phase === 1) v = 28;
      else if (c.phase === 2) v = 45;
      else if (c.phase >= 3) {
        v = 58 + getEffBrand(s) * 0.18 + (c.quality - 50) * 0.15 + (c.phase >= 4 ? 6 : 0) + Math.min(6, (list.length - 1) * 3);
      }
      if (v > best) best = v;
    });
    return clamp(round1(best), 0, 100);
  }
  function getSpecialMetric(s, key) {
    const m = s.metrics;
    if (key === 'youthPop5') return clamp(m.youthPop * 5, 0, 100);
    if (key === 'seniorStrengthNorm') return clamp((m.seniorStrength - 35) * 1.8, 0, 100);
    if (key === 'cityVitality') return getCityVitality(s);
    if (key === 'nationalMood') return clamp(nationalResultScore(s) * 0.6 + m.mediaOfficial * 0.4, 0, 100);
    if (key === 'overseas') return clamp(getOverseasCount(s) * 4, 0, 100);
    if (key === 'lowRisk') return clamp(100 - s.risk, 0, 100);
    if (key === 'u23Strength') return clamp(getTeamStrength(s, 'u23'), 0, 100);
    if (key === 'u17Strength') return clamp(getTeamStrength(s, 'u17'), 0, 100);
    if (key === 'u20Strength') return clamp(getTeamStrength(s, 'u20'), 0, 100);
    if (key === 'u15Strength') return clamp(getTeamStrength(s, 'u15'), 0, 100);
    if (key === 'youthCupReadiness') return clamp((getTeamStrength(s, 'u17') + getTeamStrength(s, 'u20') + getTeamStrength(s, 'u19')) / 3, 0, 100);
    return typeof m[key] === 'number' ? m[key] : 0;
  }
  const DEPARTMENTS = [
    {
      id: 'youth', name: '青训发展部', role: '青训发展部主任', glyph: '青', color: '#1F6B52', soft: '#E7F1EB',
      desc: '主管校园足球、青训梯队、教练培养与青少年联赛。',
      domains: ['youth', 'pro_youth', 'sports_edu'], policies: ['campus_football', 'dual_track', 'coach_pipeline', 'study_abroad', 'youth_league', 'school_sports', 'low_age_tech', 'keep_kids_path'],
      actions: ['edu_meeting', 'coach_seminar', 'coach_abroad', 'character_class', 'budget_apply', 'youth_build_base', 'youth_build_stadium', 'youth_expand_coaches'],
      relationPolicies: ['campus_football', 'dual_track', 'coach_pipeline', 'study_abroad', 'youth_league'],
      relationActions: ['coach_seminar', 'coach_abroad', 'character_class', 'edu_meeting', 'budget_apply', 'youth_build_base', 'youth_build_stadium', 'youth_expand_coaches'],
      metrics: [{ key: 'youthQuality', label: '青训质量' }, { key: 'coachQuality', label: '教练水平' }, { key: 'campusCoverage', label: '校园覆盖' }, { key: 'youthPop5', label: '注册青少年' }],
      relationExtra: function (s) {
        return s.flags && s.flags.tacticsChangedAge ? { score: 1, text: '亲自调整过年龄段战术' } : null;
      }
    },
    {
      id: 'league', name: '联赛与俱乐部部', role: '联赛与俱乐部部主任', glyph: '联', color: '#255C8A', soft: '#E7EFF6',
      desc: '主管俱乐部准入、转播商业、球迷文化与外援政策。',
      domains: ['league'], policies: ['club_governance', 'tv_rights', 'fan_culture', 'foreign_stars', 'agent_governance'],
      actions: ['club_dialogue', 'agent_registry', 'agent_transparency', 'agent_crackdown', 'agent_awards'],
      relationPolicies: ['club_governance', 'tv_rights', 'fan_culture', 'foreign_stars', 'agent_governance'],
      relationActions: ['club_dialogue', 'agent_registry', 'agent_transparency', 'agent_crackdown', 'agent_awards'],
      metrics: [{ key: 'leagueHealth', label: '联赛健康' }, { key: 'commercial', label: '商业价值' }, { key: 'fanTrust', label: '球迷信任' }, { key: 'attendance25', label: '上座', get: function (s) { return clamp(s.metrics.attendance * 25, 0, 100); } }],
      relationExtra: null
    },
    {
      id: 'governance', name: '纪检与赛风部', role: '纪检与赛风部主任', glyph: '廉', color: '#9A3B2F', soft: '#F6E8E4',
      desc: '主管反腐、裁判职业化、赛风赛纪与球员保护。',
      domains: ['governance'], policies: ['anti_corruption', 'referee_reform', 'youth_protection'],
      actions: ['audit_release', 'discipline_talk'],
      relationPolicies: ['anti_corruption', 'referee_reform', 'youth_protection'],
      relationActions: ['audit_release', 'discipline_talk'],
      metrics: [{ key: 'integrity', label: '清廉指数' }, { key: 'lowRisk', label: '低风险' }, { key: 'mediaSelf', label: '自媒体口碑' }, { key: 'leagueHealth', label: '联赛健康' }],
      relationExtra: null
    },
    {
      id: 'economy', name: '产业与足球城办公室', role: '产业与足球城办公室主任', glyph: '城', color: '#5D478B', soft: '#EEEAF5',
      desc: '主管重点城市、产业赞助、企业招商、女足振兴与足球城项目。',
      domains: ['economy'], policies: ['key_cities', 'industry_sponsor', 'enterprise_invest', 'women_football'],
      actions: ['city_community', 'city_youth', 'city_event', 'city_invest', 'city_promo', 'budget_apply', 'investor_roadshow', 'enterprise_service'],
      relationPolicies: ['key_cities', 'industry_sponsor', 'enterprise_invest', 'women_football'],
      relationActions: ['city_community', 'city_youth', 'city_event', 'city_invest', 'city_promo', 'budget_apply', 'investor_roadshow', 'enterprise_service'],
      metrics: [{ key: 'commercial', label: '商业价值' }, { key: 'womenStrength', label: '女足实力' }, { key: 'fanTrust', label: '球迷信任' }, { key: 'cityVitality', label: '足球城活跃度' }],
      relationExtra: function (s) {
        const n = getCityList(s).length;
        if (n > 0) return { score: Math.min(6, 2 + n), text: '任内启动足球城项目' + (n > 1 ? ' ×' + n : '') };
        return null;
      }
    },
    {
      id: 'national', name: '国家队技术部', role: '国家队技术总监', glyph: '国', color: '#B07A2B', soft: '#F5EEDF',
      desc: '主管技术路线、归化战略与国家队保障体系。',
      domains: ['national'], policies: ['technical_style', 'naturalization', 'national_team'],
      actions: ['press_conference'],
      relationPolicies: ['technical_style', 'naturalization', 'national_team'],
      relationActions: ['press_conference'],
      metrics: [{ key: 'seniorStrength', label: '男足实力' }, { key: 'womenStrength', label: '女足实力' }, { key: 'mediaOfficial', label: '官媒评价' }, { key: 'youthStrength', label: '青年队实力' }],
      relationExtra: function (s) {
        const major = (s.national && (s.national.results || []).some(function (r) { return r.tier >= 5; })) || (s.flags && (s.flags.wc2030 || s.flags.wc2034)) || (s.flags && s.flags.wcQualified && Object.keys(s.flags.wcQualified).length > 0);
        if (major) return { score: 3, text: '国字号取得大赛突破' };
        if (s.flags && s.flags.tacticsChangedSenior) return { score: 1, text: '亲自调整过国家队战术' };
        return null;
      }
    },
    {
      id: 'fans', name: '球迷与媒体事务部', role: '球迷与媒体事务部主任', glyph: '粉', color: '#8A3D70', soft: '#F5E7EF',
      desc: '主管球迷文化、舆情沟通与球员场外教育。',
      domains: [], policies: ['fan_culture', 'youth_protection'],
      actions: ['press_conference', 'fan_open_day', 'character_class'],
      relationPolicies: ['fan_culture', 'youth_protection'],
      relationActions: ['press_conference', 'fan_open_day', 'character_class'],
      metrics: [{ key: 'fanTrust', label: '球迷信任' }, { key: 'mediaSelf', label: '自媒体口碑' }, { key: 'mediaOfficial', label: '官媒评价' }, { key: 'youthQuality', label: '场外教育基础' }],
      relationExtra: function (s) {
        const resolved = (s.fans && s.fans.stats && s.fans.stats.resolved) || 0;
        return resolved >= 2 ? { score: 1, text: '处理场外风波 ' + resolved + ' 起' } : null;
      }
    }
  ];
  const DEPARTMENT_MAP = {}; DEPARTMENTS.forEach(function (d) { DEPARTMENT_MAP[d.id] = d; });
  const ELECTION_PROMISES = [
    { id: 'youth_ten', title: '青训十年计划', glyph: '青', color: '#1F6B52', desc: '继续扩大校园足球与梯队，青训投入不因换届中断。', blocs: ['edu', 'grassroots', 'media'], metrics: [{ key: 'youthQuality', label: '青训质量' }, { key: 'campusCoverage', label: '校园覆盖' }, { key: 'youthPop5', label: '注册青少年' }] },
    { id: 'clean_fa', title: '清廉足协与公平联赛', glyph: '廉', color: '#255C8A', desc: '常态化反腐与裁判职业化，把权力关进制度笼子。', blocs: ['media', 'bureau', 'grassroots'], metrics: [{ key: 'integrity', label: '清廉指数' }, { key: 'lowRisk', label: '低风险' }, { key: 'mediaOfficial', label: '官媒评价' }] },
    { id: 'league_revival', title: '联赛振兴与俱乐部造血', glyph: '联', color: '#A8792B', desc: '完善俱乐部治理、转播分红与球迷文化，让联赛先活下来。', blocs: ['capital', 'local', 'media'], metrics: [{ key: 'leagueHealth', label: '联赛健康' }, { key: 'commercial', label: '商业价值' }, { key: 'fanTrust', label: '球迷信任' }] },
    { id: 'world_cup_push', title: '再冲一次世界杯', glyph: '国', color: '#9A3B2F', desc: '集中资源保障国家队，技术路线与保障体系一张蓝图干到底。', blocs: ['bureau', 'media', 'players'], metrics: [{ key: 'seniorStrengthNorm', label: '男足实力' }, { key: 'nationalMood', label: '国字号口碑' }] },
    { id: 'city_engine', title: '足球城与产业引擎', glyph: '城', color: '#5D478B', desc: '以重点城市、女足与足球消费拉动产业，让足球反哺城市。', blocs: ['local', 'capital', 'edu'], metrics: [{ key: 'commercial', label: '商业价值' }, { key: 'womenStrength', label: '女足实力' }, { key: 'cityVitality', label: '足球城活跃度' }] },
    { id: 'overseas_open', title: '留洋与开放', glyph: '洋', color: '#0E7490', desc: '送更多新星去欧洲与二级联赛，请进先进教练与体系。', blocs: ['media', 'players', 'grassroots'], metrics: [{ key: 'overseas', label: '海外军团' }, { key: 'youthQuality', label: '青训质量' }, { key: 'mediaSelf', label: '自媒体口碑' }] },
    /* ---------- 成绩承诺（参选与开局就任时必须至少选择一项） ---------- */
    { id: 'result_senior', isResult: true, title: '国家队大赛硬成绩', glyph: '绩', color: '#9A3B2F', desc: '任内男足必须交出硬成绩：晋级世界杯正赛，或打进亚洲杯四强。', blocs: ['bureau', 'media', 'players', 'capital'], metrics: [{ key: 'seniorStrengthNorm', label: '男足实力' }, { key: 'nationalMood', label: '国字号口碑' }] },
    { id: 'result_u23', isResult: true, title: '国奥队冲出亚洲', glyph: '奥', color: '#255C8A', desc: '任内 U23 国奥打进 U23 亚洲杯四强，拿到奥运或世界大赛入场券。', blocs: ['bureau', 'media', 'grassroots'], metrics: [{ key: 'u23Strength', label: '国奥战力' }, { key: 'youthQuality', label: '青训质量' }] },
    { id: 'result_u17_wc', isResult: true, title: 'U17 国少重返世界杯', glyph: '少', color: '#1F6B52', desc: '任内 U17 国少打进 U17 亚洲杯四强，站上 FIFA U17 世界杯舞台。', blocs: ['media', 'grassroots', 'edu'], metrics: [{ key: 'u17Strength', label: '国少战力' }, { key: 'youthPop5', label: '注册青少年' }] },
    { id: 'result_u20_wc', isResult: true, title: 'U20 国青打进世青赛', glyph: '青', color: '#A8792B', desc: '任内 U20 国青打进 U20 亚洲杯四强，晋级 FIFA U20 世界杯。', blocs: ['media', 'players', 'bureau'], metrics: [{ key: 'u20Strength', label: '国青战力' }, { key: 'youthQuality', label: '青训质量' }] },
    { id: 'result_youth_cup', isResult: true, title: '青训 U 系列赛事突破', glyph: '训', color: '#5D478B', desc: '任内中国青少年足球联赛（中青赛）、潍坊杯或 U 系列青少年赛事至少打进四强/夺冠，让青训成果在赛场上兑现。', blocs: ['edu', 'grassroots', 'local', 'media'], metrics: [{ key: 'youthCupReadiness', label: '青训赛事战力' }, { key: 'campusCoverage', label: '校园覆盖' }] }
  ];
  const ELECTION_PROMISE_MAP = {}; ELECTION_PROMISES.forEach(function (p) { ELECTION_PROMISE_MAP[p.id] = p; });
  const HANDOVER_STANCES = {
    inherit: { mode: 'inherit', label: '延续改革', desc: '基本延续前任路线：保留现有政策框架，并重点推进自己的施政清单。' },
    pragmatic: { mode: 'pragmatic', label: '务实调整', desc: '保留与自身重点相关的政策，其余政策按投入产出决定降级或撤销。' },
    selective: { mode: 'selective', label: '选择性延续', desc: '保留青训、民生与自身重点政策，其余政策推倒重来。' },
    overturn: { mode: 'overturn', label: '推倒重来', desc: '除自身施政清单外，系统性撤销前任留下的政策，另起炉灶。' }
  };
  const SUCCESSOR_CANDIDATES = [
    { id: 'shen', name: '沈知远', age: 44, title: '青训学院派', glyph: '青', color: '#1F6B52', desc: '你一手提拔的青训技术官员，坚信体教融合与多流派青训，愿意把你的青训蓝图继续做下去。', promise: '把青训与体教融合走到底，让校园与梯队持续供血。', focus: ['youth', 'national'], policies: ['campus_football', 'dual_track', 'coach_pipeline', 'technical_style', 'youth_league', 'study_abroad', 'national_team'], stance: HANDOVER_STANCES.inherit },
    { id: 'gu', name: '顾承岳', age: 49, title: '联赛职业经理人', glyph: '联', color: '#255C8A', desc: '职业联盟出身的实干派，擅长俱乐部治理、转播商业与联赛经营，能让改革在市场上站稳脚跟。', promise: '用职业化治理与商业开发，把联赛变成改革的现金流。', focus: ['league', 'economy'], policies: ['club_governance', 'tv_rights', 'fan_culture', 'foreign_stars', 'industry_sponsor', 'referee_reform', 'key_cities'], stance: HANDOVER_STANCES.pragmatic },
    { id: 'lin', name: '林若溪', age: 41, title: '女足与校园足球推手', glyph: '溪', color: '#8A3D70', desc: '女足功勋转型管理者，重视基层、女足与校园足球，善于赢得媒体与家长的信任。', promise: '让更多女孩和普通孩子踢上球，用基层与女足托起足球人口。', focus: ['economy', 'youth'], policies: ['women_football', 'campus_football', 'dual_track', 'key_cities', 'youth_protection', 'fan_culture'], stance: HANDOVER_STANCES.selective },
    { id: 'huang', name: '黄铮', age: 51, title: '市场化改革派', glyph: '铮', color: '#A8792B', desc: '投行与体育产业出身，认为前任留下了太多“花架子”。他主张把足球彻底交给市场，对前任政策态度强硬。', promise: '清理低效改革，把联赛、转播与俱乐部股权推向市场。', focus: ['league', 'economy'], policies: ['club_governance', 'tv_rights', 'foreign_stars', 'industry_sponsor', 'enterprise_invest', 'key_cities', 'naturalization'], stance: HANDOVER_STANCES.overturn }
  ];
  const RIVAL_PROFILES = [
    { name: '周振邦', title: '前地方足协主席', desc: '地方体育系统出身，主张稳字当头，优先保障联赛与全运成绩。', boost: 1, focus: ['league', 'national'], stance: HANDOVER_STANCES.pragmatic },
    { name: '梁启明', title: '职业经理人', desc: '资本与转播圈推举的改革派，强调商业化与俱乐部自治。', boost: 2, focus: ['league', 'economy'], stance: HANDOVER_STANCES.overturn },
    { name: '秦若海', title: '资深媒体人', desc: '以“透明足协”为口号的黑马，擅长舆论与球迷沟通。', boost: 0, focus: ['governance', 'national'], stance: HANDOVER_STANCES.selective },
    { name: '韩立群', title: '退役国脚', desc: '球员与球迷双料偶像，承诺提升国家队保障与青训投入。', boost: 1, focus: ['youth', 'national'], stance: HANDOVER_STANCES.inherit }
  ];
  /* ============================================================
   * 经纪人公司与球员代理行业
   * ============================================================ */
  const AGENCIES = [
    { id: 'star', name: '星途国际体育', short: '星途', glyph: '星', color: '#1F6B52', soft: '#E7F1EB', type: '国际综合经纪', dev: 80, prof: 86, greed: 22, commercial: 84, overseas: 90, youth: 55, entertainment: false, shady: false, trustBase: 58, desc: '头部国际经纪公司，欧洲与主流联赛通道成熟，重视球员长期规划与职业素养；佣金偏高，但很少把球员推向夜店与快餐式商业。' },
    { id: 'future', name: '未来之星青训经纪', short: '未来之星', glyph: '苗', color: '#2F7D5B', soft: '#E7F1EB', type: '青训深耕型', dev: 88, prof: 78, greed: 18, commercial: 46, overseas: 58, youth: 90, entertainment: false, shady: false, trustBase: 60, desc: '从 U13 起陪伴球员成长，擅长与学校、家长和俱乐部沟通，青训补偿与长期合同规范；商业开发能力一般，但能把好苗子带正。' },
    { id: 'campus', name: '校园之星经纪', short: '校园之星', glyph: '校', color: '#0E7490', soft: '#E2F0F4', type: '体教融合型', dev: 82, prof: 80, greed: 15, commercial: 32, overseas: 40, youth: 85, entertainment: false, shady: false, trustBase: 56, desc: '专注校园足球与体教融合球员，尊重学业与成长节奏，自律管理严格；海外资源有限，但几乎不会诱导球员过早商业化。' },
    { id: 'returnee', name: '海归球员经纪', short: '海归', glyph: '归', color: '#255C8A', soft: '#E7EFF6', type: '留洋通道型', dev: 74, prof: 72, greed: 30, commercial: 58, overseas: 78, youth: 45, entertainment: false, shady: false, trustBase: 52, desc: '由退役留洋球员创办，熟悉欧洲二级联赛与试训渠道，能帮球员少走弯路；经营规模不大，偶尔过度乐观地鼓动球员留洋。' },
    { id: 'zhongyuan', name: '中原联合经纪', short: '中原', glyph: '中', color: '#A8792B', soft: '#F5EEDF', type: '本土综合型', dev: 68, prof: 70, greed: 36, commercial: 62, overseas: 35, youth: 60, entertainment: false, shady: false, trustBase: 55, desc: '本土老牌经纪公司，人脉深、办事稳，既做青训也做转会；育才和商业都中规中矩，偶尔更看重转会佣金。' },
    { id: 'speed', name: '极速转会经纪', short: '极速', glyph: '速', color: '#C07A1E', soft: '#F7ECD9', type: '转会套利型', dev: 42, prof: 52, greed: 68, commercial: 72, overseas: 60, youth: 40, entertainment: false, shady: false, trustBase: 46, desc: '擅长制造转会传闻与竞价，能把球员卖出去，也容易怂恿年轻人频繁跳槽；重交易佣金，对长期培养耐心不足。' },
    { id: 'jinyuan', name: '金元体育营销', short: '金元', glyph: '金', color: '#9A3B2F', soft: '#F6E8E4', type: '商业流量型', dev: 36, prof: 44, greed: 80, commercial: 90, overseas: 45, youth: 30, entertainment: true, shady: false, trustBase: 40, desc: '商业资源与娱乐人脉极强，擅长把球员包装成流量明星、安排综艺与代言；也能带球员出入夜店酒局，是“带坏天才”的典型推手。' },
    { id: 'black', name: '黑金中介（灰色）', short: '黑金', glyph: '黑', color: '#4B3B36', soft: '#EEEAE4', type: '灰色中介', dev: 18, prof: 16, greed: 94, commercial: 68, overseas: 20, youth: 25, entertainment: true, shady: true, trustBase: 20, desc: '无证或半地下操作，靠阴阳合同、诱骗未成年球员、酒局与赌球链条牟利。能把一颗新星迅速拖入深渊；合规度提升后可被压缩，但高压过度也会转入地下。' }
  ];
  const AGENCY_MAP = {}; AGENCIES.forEach(function (a) { AGENCY_MAP[a.id] = a; });
  const AGENCY_BASE_WEIGHTS = {
    youthHigh: { star: 22, future: 26, campus: 14, returnee: 6, zhongyuan: 10, speed: 6, jinyuan: 12, black: 4 },
    youthNormal: { star: 8, future: 20, campus: 16, returnee: 6, zhongyuan: 22, speed: 10, jinyuan: 12, black: 6 },
    seniorStar: { star: 30, future: 2, campus: 2, returnee: 10, zhongyuan: 16, speed: 12, jinyuan: 22, black: 6 },
    seniorNormal: { star: 10, future: 12, campus: 8, returnee: 8, zhongyuan: 26, speed: 16, jinyuan: 14, black: 6 },
    legion: { star: 30, future: 3, campus: 2, returnee: 26, zhongyuan: 8, speed: 16, jinyuan: 11, black: 4 }
  };
  function pickAgencyForPlayer(s, p, kind, goodOnly) {
    const pol = (s.policies && s.policies.agent_governance) || 0;
    let key = kind;
    if (kind === 'youth') key = (p.potential || 0) >= 78 ? 'youthHigh' : 'youthNormal';
    else if (kind === 'senior') key = ((p.ovr || 0) >= 72 || (p.potential || 0) >= 82) ? 'seniorStar' : 'seniorNormal';
    const weights = Object.assign({}, AGENCY_BASE_WEIGHTS[key] || AGENCY_BASE_WEIGHTS.seniorNormal);
    if (goodOnly) {
      Object.keys(weights).forEach(function (id) { const ag = AGENCY_MAP[id]; if (!ag || ag.shady || ag.prof < 70) weights[id] = 0; });
    }
    if (kind === 'youth' && (p.potential || 0) >= 78 && s.metrics && s.metrics.balance >= 60) weights.campus = (weights.campus || 0) + 4;
    if (pol > 0) weights.black = Math.max(1, Math.round((weights.black || 0) * Math.max(0.25, 1 - pol * 0.22)));
    // 退役名宿经纪人：在所属经纪公司坐镇，会让更多年轻球员愿意投向这家公司
    ((s.agents && Array.isArray(s.agents.alumniReps)) ? s.agents.alumniReps : []).forEach(function (r) {
      if (r && r.agencyId && weights[r.agencyId] != null) weights[r.agencyId] += (r.local ? 2.5 : 1.2);
    });
    const ids = Object.keys(weights);
    let total = 0; ids.forEach(function (id) { total += weights[id] || 0; });
    if (total <= 0) return 'zhongyuan';
    let seed = 0;
    String((p.id || '') + kind + (p.name || '')).split('').forEach(function (ch) { seed = (seed * 31 + ch.charCodeAt(0)) >>> 0; });
    let r = ((seed % 10000) / 10000) * total;
    for (let i = 0; i < ids.length; i++) { r -= weights[ids[i]] || 0; if (r <= 0) return ids[i]; }
    return ids[0];
  }
  function ensureAgentsState(s) {
    if (!s.agents) s.agents = { history: [], lastReport: null, switches: 0 };
    const a = s.agents;
    if (!Array.isArray(a.history)) a.history = [];
    if (!Array.isArray(a.alumniReps)) a.alumniReps = [];
    if (typeof a.switches !== 'number') a.switches = 0;
    const assign = function (list, kind) {
      (list || []).forEach(function (p) {
        if (p.agentId && AGENCY_MAP[p.agentId]) return;
        if (kind === 'youth' && (p.age || 0) < 13) { p.agentId = null; return; }
        p.agentId = pickAgencyForPlayer(s, p, kind, false);
      });
    };
    assign(s.youth && s.youth.players, 'youth');
    assign(s.players, 'senior');
    assign(s.overseas && s.overseas.legion, 'legion');
    return a;
  }
  function getAgentIndustry(s) {
    const pol = policyLevel(s, 'agent_governance');
    const ad = (s.flags && s.flags.actionsDone) || {};
    const reg = Math.min(4, ad.agent_registry || 0), trans = Math.min(3, ad.agent_transparency || 0), crack = Math.min(4, ad.agent_crackdown || 0), awards = Math.min(3, ad.agent_awards || 0);
    const m = s.metrics || { commercial: 40 };
    const alumniReps = (s.agents && Array.isArray(s.agents.alumniReps)) ? s.agents.alumniReps : [];
    const goodAlumniReps = alumniReps.filter(function (r) { return r && r.local; }).length;
    const badAlumniReps = Math.max(0, alumniReps.length - goodAlumniReps);
    const freedom = clamp(round1(66 - pol * 4 - crack * 7 - trans * 3 + awards * 2), 10, 95);
    const compliance = clamp(round1(32 + pol * 10 + reg * 4 + trans * 5 + crack * 6 + awards * 2 + goodAlumniReps * 1.2 - badAlumniReps * 0.5), 0, 100);
    const trust = clamp(round1(46 + reg * 3 + awards * 6 - trans * 3 - crack * 7 - Math.max(0, pol - 1) * 3 + goodAlumniReps * 0.8 - badAlumniReps * 0.6), 10, 95);
    const marketPol = policyLevel(s, 'tv_rights') + policyLevel(s, 'foreign_stars');
    const vitality = clamp(round1(48 + (m.commercial - 40) * 0.35 + (trust - 45) * 0.35 + (freedom - 55) * 0.35 + (compliance - 45) * 0.15 + marketPol * 2), 10, 100);
    const suppressed = freedom < 35 || trust < 30;
    const boom = compliance >= 58 && freedom >= 55 && trust >= 52;
    let stateLabel = '常态监管';
    if (suppressed) stateLabel = '行业受压';
    else if (boom) stateLabel = '合规繁荣';
    else if (freedom < 48 || trust < 40) stateLabel = '监管偏紧';
    else if (compliance < 45) stateLabel = '监管偏松';
    return {
      policyLevel: pol, freedom: freedom, compliance: compliance, trust: trust, vitality: vitality, suppressed: suppressed, boom: boom,
      stateLabel: stateLabel, counts: { registry: reg, transparency: trans, crackdown: crack, awards: awards }
    };
  }
  function getAgencyState(s, ag) {
    const ind = getAgentIndustry(s);
    const ad = (s.flags && s.flags.actionsDone) || {};
    const reg = Math.min(4, ad.agent_registry || 0), trans = Math.min(3, ad.agent_transparency || 0), crack = Math.min(4, ad.agent_crackdown || 0), awards = Math.min(3, ad.agent_awards || 0);
    const pol = policyLevel(s, 'agent_governance');
    const compliance = clamp(round1(ag.prof * 0.55 + ind.compliance * 0.45 - (ag.shady ? 22 : 0)), 5, 98);
    const trust = clamp(round1(ag.trustBase + reg * (ag.shady ? 0.5 : 2) + awards * 4 - trans * (ag.shady ? 0.5 : 2) - crack * (ag.shady ? 1 : 6) - Math.max(0, pol - 1) * (ag.shady ? 0 : 1) - ((ind.suppressed && !ag.shady) ? 4 : 0)), 5, 95);
    return { agency: ag, compliance: compliance, trust: trust };
  }
  function getPlayerAgency(s, p) {
    if (!p || !p.agentId) return null;
    return AGENCY_MAP[p.agentId] || null;
  }
  function getAgentImpact(s, p, kind) {
    const ag = getPlayerAgency(s, p);
    if (!ag) return { agency: null, dev: 0, commercial: 0, risk: 0, discipline: 0, overseas: 0 };
    const ind = getAgentIndustry(s);
    const suppressBad = ag.shady ? Math.max(0.25, 1 - ind.compliance / 140) : 1;
    const devRaw = (ag.dev - 55) / 100 * 0.075 + (ag.prof - 60) / 100 * 0.03 - (ag.greed - 35) / 100 * 0.035;
    const dev = devRaw * (ag.shady ? suppressBad : 1) + (kind === 'youth' && ag.youth >= 75 ? 0.012 : 0);
    const discipline = ((ag.prof - 50) / 100 * 7 - (ag.greed - 40) / 100 * 6) * (ag.shady ? (0.4 + 0.6 * suppressBad) : 1);
    const risk = ((ag.greed - ag.prof) / 100 * 0.22 + (ag.entertainment ? 0.07 : 0) - (ag.shady ? (1 - suppressBad) * 0.22 : 0));
    const commercial = ((ag.commercial - 50) / 100 * 8 + (ag.greed - 40) / 100 * 4) * (ag.shady ? suppressBad : 1);
    const overseas = (ag.overseas - 50) / 100 * 0.055;
    // 退役名宿经纪人：在所属公司带球员，正规公司带来更好的成长与自律，灰色公司放大风险
    const alumniReps = ((s.agents && Array.isArray(s.agents.alumniReps)) ? s.agents.alumniReps : []).filter(function (r) { return r && r.agencyId === ag.id; });
    let devFix = 0, commFix = 0, riskFix = 0, discFix = 0;
    if (alumniReps.length) {
      const good = alumniReps.filter(function (r) { return r.local; }).length;
      const bad = alumniReps.length - good;
      devFix = good * 0.006 - bad * 0.004;
      discFix = good * 0.8 - bad * 0.6;
      riskFix = bad * 0.022;
      commFix = good * 0.5;
    }
    return { agency: ag, dev: round2(dev + devFix), commercial: round1(commercial + commFix), risk: round2(risk + riskFix), discipline: round1(discipline + discFix), overseas: round2(overseas), alumniReps: alumniReps.length };
  }
  function updateAgentsAtEndTurn(s) {
    const agents = ensureAgentsState(s);
    const ind = getAgentIndustry(s);
    const info = { industry: ind, suppressed: false, boom: false, switches: 0 };
    if (ind.suppressed) {
      applyRawEffects(s, { commercial: -0.5, mediaSelf: -0.2, fanTrust: -0.15 });
      if (s.overseas && s.overseas.leagues) Object.keys(s.overseas.leagues).forEach(function (k) { s.overseas.leagues[k].relation = clamp(s.overseas.leagues[k].relation - 0.25, 0, 100); });
      info.suppressed = true;
    } else if (ind.boom) {
      applyRawEffects(s, { commercial: 0.3, mediaSelf: 0.15 });
      info.boom = true;
    }
    let switches = 0;
    const pools = [[s.youth && s.youth.players, 'youth'], [s.players, 'senior'], [s.overseas && s.overseas.legion, 'legion']];
    pools.forEach(function (pair) {
      (pair[0] || []).forEach(function (p) {
        const ag = AGENCY_MAP[p.agentId];
        if (!ag) return;
        if (ag.shady && ind.compliance >= 58 && chance(s, 0.18)) {
          p.agentId = pickAgencyForPlayer(s, p, pair[1], true);
          switches++;
        }
      });
    });
    if (switches > 0) {
      info.switches = switches; agents.switches = (agents.switches || 0) + switches;
      addNews(s, { source: 'pro', title: '行业合规见效：' + switches + ' 名球员更换正规经纪团队', summary: '随着经纪人注册与合同透明改革推进，部分球员离开灰色中介，转投合规经纪公司。', tone: 'pos', tag: '经纪行业' });
      agents.history.unshift({ turn: s.turn, type: 'switch', text: switches + ' 名球员离开灰色中介，转投正规经纪团队' });
    }
    if (ind.suppressed && chance(s, 0.35)) {
      addNews(s, { source: 'self', title: '经纪人行业抱怨监管过重：优质客户与商业资源开始外流', summary: '多家经纪公司私下表示，频繁检查与高压执法让行业空间收窄，一些年轻球员的商业合作被推迟，海外中介正趁机接触。', tone: 'neg', tag: '经纪行业' });
    }
    if (agents.history.length > 20) agents.history.length = 20;
    agents.lastReport = { turn: s.turn, industry: ind, switches: switches };
    return info;
  }
  function runAgentAction(s, actionId) {
    const agents = ensureAgentsState(s);
    const ind = getAgentIndustry(s);
    let extra = '';
    if (actionId === 'agent_registry') extra = '经纪人注册档案与培训覆盖扩大，合规度与行业信任回暖';
    else if (actionId === 'agent_transparency') extra = ind.freedom < 48 ? '佣金审查趋严，部分经纪公司抱怨交易成本上升' : '佣金与青训补偿更透明，球员权益得到保护';
    else if (actionId === 'agent_crackdown') {
      if (ind.suppressed) {
        applyRawEffects(s, { commercial: -1.8, mediaSelf: -1, capital: -2, youthQuality: -0.3 });
        extra = '监管力度过大，行业自由度与信任跌破警戒线：优质经纪资源开始外流，商业合作与青训通道受损';
        addNews(s, { source: 'self', title: '经纪行业集体反弹：高压整治让优质资源加速外流', summary: '多家正规经纪公司抱怨检查过密、空间收窄，一些年轻球员的商业合作被推迟，海外中介趁机接触其客户。', tone: 'neg', tag: '经纪行业' });
      } else extra = '黑经纪与阴阳合同受到震慑，行业合规度提升，但仍保留基本商业空间';
    } else if (actionId === 'agent_awards') {
      if (ind.trust >= 55) { applyRawEffects(s, { commercial: 0.5, mediaSelf: 0.5 }); extra = '自律公约获得响应，经纪行业活力与商业合作提升'; }
      else extra = '表彰释放善意，但此前的强硬监管仍让部分经纪公司心存疑虑';
    }
    agents.history.unshift({ turn: s.turn, type: 'action', text: extra });
    if (agents.history.length > 20) agents.history.length = 20;
    return extra;
  }
  function getAgentsOverview(s) {
    const agents = ensureAgentsState(s);
    const ind = getAgentIndustry(s);
    const pools = [];
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      if (!p.agentId) return;
      pools.push({ p: p, kind: 'youth', name: p.name, age: p.age, pos: p.pos, team: p.clubName || '青训梯队', label: p.age <= 15 ? 'U15 新星' : p.age <= 17 ? 'U17 新星' : 'U19 新星', ovr: round1(p.ovr), potential: round1(p.potential), agentId: p.agentId });
    });
    (s.players || []).forEach(function (p) {
      if (!p.agentId) return;
      pools.push({ p: p, kind: 'senior', name: p.name, age: p.age, pos: p.pos, team: p.club || '国内俱乐部', label: '成年队球星', ovr: round1(p.ovr), potential: round1(p.potential), agentId: p.agentId });
    });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) {
      if (!p.agentId) return;
      const l = LEAGUE_MAP[p.leagueId];
      pools.push({ p: p, kind: 'legion', name: p.name, age: p.age, pos: p.pos, team: (l ? l.name : '海外') + ' · ' + p.clubName, label: '留洋球员', ovr: round1(p.ovr), potential: round1(p.potential), agentId: p.agentId });
    });
    const counts = {}, tops = {};
    pools.forEach(function (x) {
      counts[x.agentId] = (counts[x.agentId] || 0) + 1;
      const score = (x.potential || 0) + (x.ovr || 0);
      if (!tops[x.agentId] || score > tops[x.agentId].score) tops[x.agentId] = { score: score, name: x.name, age: x.age, label: x.label, ovr: x.ovr, potential: x.potential };
    });
    const agencyReps = (agents.alumniReps || []).map(function (r) { return { id: r.id, name: r.name, agencyId: r.agencyId, agencyName: r.agencyName, role: r.role, local: !!r.local }; });
    const list = AGENCIES.map(function (ag) {
      const st = getAgencyState(s, ag);
      return { id: ag.id, name: ag.name, short: ag.short, glyph: ag.glyph, color: ag.color, soft: ag.soft, type: ag.type, desc: ag.desc, dev: ag.dev, prof: ag.prof, greed: ag.greed, commercial: ag.commercial, overseas: ag.overseas, youth: ag.youth, entertainment: ag.entertainment, shady: ag.shady, compliance: st.compliance, trust: st.trust, count: counts[ag.id] || 0, topPlayer: tops[ag.id] || null, alumniReps: agencyReps.filter(function (r) { return r.agencyId === ag.id; }) };
    });
    const impacts = pools.slice().sort(function (a, b) { return ((b.potential || 0) + (b.ovr || 0)) - ((a.potential || 0) + (a.ovr || 0)); }).slice(0, 12).map(function (x) {
      const imp = getAgentImpact(s, x.p, x.kind); const ag = AGENCY_MAP[x.agentId];
      const tags = [];
      if (imp.dev >= 0.02) tags.push('成长助推'); else if (imp.dev <= -0.015) tags.push('成长受阻');
      if (imp.risk >= 0.08) tags.push('高风险'); else if (imp.risk <= -0.05) tags.push('风险较低');
      return { name: x.name, age: x.age, pos: x.pos, team: x.team, label: x.label, kind: x.kind, agentName: ag.name, agentShort: ag.short, agentColor: ag.color, agentShady: ag.shady, dev: imp.dev, risk: imp.risk, discipline: imp.discipline, disciplineImpact: imp.discipline, tags: tags };
    });
    return {
      industry: ind, agencies: list, impacts: impacts, totalPlayers: pools.length,
      alumniReps: agencyReps,
      news: (s.news || []).filter(function (n) { return n.tag === '经纪行业'; }).slice(0, 6),
      history: (agents.history || []).slice(0, 10)
    };
  }

  function createCareerState(s) {
    const termNum = (s && s.term) || 1;
    return {
      termNumber: termNum, termStartTurn: termNum >= 2 ? Math.max(0, Math.floor(((s && s.turn) || 0) / 8) * 8) : 0,
      status: 'president', departmentId: null, deptStartTurn: null, deptBaseline: null, rival: null,
      pendingDecision: null, lastTermResult: null, lastDeptResult: null, promises: [], openingPromiseDone: false, lastElection: null,
      termsLog: [], successorEpilogue: null, deptAttempts: 0
    };
  }
  function ensureCareer(s) {
    if (!s.career) s.career = createCareerState(s);
    const c = s.career;
    if (typeof c.termNumber !== 'number') c.termNumber = s.term || 1;
    if (typeof c.termStartTurn !== 'number') c.termStartTurn = Math.max(0, Math.floor((s.turn || 0) / 8) * 8);
    if (!c.status) c.status = s.gameOver ? 'ended' : 'president';
    if (!Array.isArray(c.termsLog)) c.termsLog = [];
    if (!Array.isArray(c.promises)) c.promises = [];
    if (typeof c.deptAttempts !== 'number') c.deptAttempts = 0;
    return c;
  }
  function getTermInfo(s) {
    const c = ensureCareer(s);
    const inDept = c.status === 'department';
    const start = inDept ? (c.deptStartTurn != null ? c.deptStartTurn : s.turn) : c.termStartTurn;
    const stage = Math.max(0, s.turn - start);
    const elapsedQ = stage * 2 + (s.quarter || 0);
    const totalQ = TERM_LEN * 2;
    const startYear = 2026 + Math.floor(start / 2);
    const endYear = startYear + 3;
    const dep = inDept ? DEPARTMENT_MAP[c.departmentId] : null;
    return {
      status: c.status, inDept: inDept, termNumber: c.termNumber, startTurn: start, endTurn: start + TERM_LEN,
      stage: Math.min(TERM_LEN, stage), active: Math.min(totalQ, Math.max(1, elapsedQ + 1)),
      totalQuarters: totalQ, elapsedQuarters: Math.min(totalQ, elapsedQ),
      startYear: startYear, endYear: endYear, label: inDept ? ('蛰伏期 · ' + (dep ? dep.name : '')) : termNumberLabel(c.termNumber),
      years: startYear + ' — ' + endYear, department: dep, rival: c.rival, pendingDecision: c.pendingDecision
    };
  }
  function getActiveDepartment(s) {
    const c = s.career;
    if (!c || c.status !== 'department' || !c.departmentId) return null;
    return DEPARTMENT_MAP[c.departmentId] || null;
  }

  /* ============================================================
   * 初始化
   * ============================================================ */
  function createEmptyWcq() {
    return { cycle: 2030, stage: 'pre', r36Passed: false, r18Total: 0, points: 0, qualified: false, played: false, via: null, exitAt: null };
  }
  function createEmptyCity() {
    return {
      key: null, selected: false, cityId: null, modelId: null, phase: 0, turnsInPhase: 0, opTurns: 0,
      quality: 50, authenticity: 50, brand: 35, brandBoost: 0, tourismMult: 1, jobsMult: 1, taxMult: 1,
      debt: 0, invested: 0, tourismTotal: 0, taxTotal: 0, tourismRate: 0, jobs: 0, taxRate: 0,
      lastRates: { tourism: 0, jobs: 0, tax: 0, fedShare: 0, brand: 35 },
      totalCost: 0, planCost: 0, startCost: 0, finishCost: 0, openedTurn: null, matureTurn: null
    };
  }
  function createInitialClubs() {
    return D.CLUBS.map(function (c) {
      const o = clone(c);
      o.points = 0; o.played = 0; o.w = 0; o.d = 0; o.l = 0; o.gf = 0; o.ga = 0; o.titles = 0; o.crisisFlag = false; o.tier = 1;
      return o;
    });
  }
  function initialFame(ovr, potential, age, kind) {
    if (kind === 'youth') return clamp(round1((potential - 60) * 0.75 + (age >= 16 ? 5 : 0)), 2, 48);
    const base = (ovr - 55) * 0.85 + (age <= 26 ? 5 : 0);
    return clamp(round1(base + (kind === 'legion' ? 7 : 0)), 5, 68);
  }
  function initialDiscipline(ovr, potential, age, kind, seed) {
    const s = ((ovr * 7 + potential * 3 + age * 5 + (seed || 0)) % 17) - 8;
    if (kind === 'youth') return clamp(Math.round(56 + (age - 13) * 2 + s * 0.8), 34, 86);
    return clamp(Math.round(58 + (ovr % 9) * 1.6 + s * 0.7 + (kind === 'legion' ? 4 : 0)), 36, 88);
  }
  function createInitialPlayers() {
    return D.PLAYERS.filter(function (p) { return !p.league; }).map(function (p, i) {
      const o = clone(p);
      o.fame = clamp(round1(initialFame(o.ovr, o.potential, o.age, 'senior') + (o.status === '新星' ? 8 : 0)), 5, 72);
      o.discipline = initialDiscipline(o.ovr, o.potential, o.age, 'senior', i);
      return o;
    });
  }

  function addNews(s, item) {
    const p = currentPeriod(s);
    const n = {
      id: ++s.newsSeq,
      turn: s.turn, quarter: s.quarter || 0, year: p.year, half: p.half, quarterOfYear: p.quarterOfYear,
      source: item.source || 'pro', title: item.title || '', summary: item.summary || '',
      tone: item.tone || 'neu', tag: item.tag || ''
    };
    s.news.unshift(n);
    if (s.news.length > 140) s.news.length = 140;
    return n;
  }

  /* ============================================================
   * 青训梯队、教练、战术与海外联赛
   * ============================================================ */
  function styleName(key) { return (TACTICS[key] && TACTICS[key].name) || key || '未知'; }
  function ageToGroup(age) {
    if (age <= 9) return 'u9';
    if (age <= 11) return 'u11';
    if (age <= 14) return 'u13';
    if (age <= 16) return 'u15';
    if (age <= 18) return 'u17';
    return 'u19';
  }
  function ageTrait(pos, style) {
    const map = {
      possession: ['技术细腻', '视野开阔', '一脚出球', '节奏感强'],
      press: ['跑动积极', '反抢凶狠', '体能充沛', '压迫意识强'],
      counter: ['速度见长', '冲刺能力强', '防守纪律好', '转换果断'],
      wings: ['边路爆点', '传中出色', '往返能力强', '脚下灵活'],
      direct: ['对抗强硬', '头球出色', '支点作用', '二点球敏锐']
    };
    const arr = map[style] || map.possession;
    return arr[(pos ? pos.length : 0) % arr.length];
  }
  function genPlayerName(s) {
    const used = {};
    (s.players || []).forEach(function (p) { used[p.name] = 1; });
    if (s.youth && s.youth.players) s.youth.players.forEach(function (p) { used[p.name] = 1; });
    if (s.overseas && s.overseas.legion) s.overseas.legion.forEach(function (p) { used[p.name] = 1; });
    for (let i = 0; i < 60; i++) {
      const nm = SURNAMES[randInt(s, 0, SURNAMES.length - 1)] + GIVEN[randInt(s, 0, GIVEN.length - 1)];
      if (!used[nm]) return nm;
    }
    return '新星' + (1000 + Math.floor(nextRand(s) * 9000));
  }
  const COACH_BASE_PROFILES = D.COACH_BASE_PROFILES || {};
  function mkInitialCoach(key, name, age, style, secondaryStyle, staff, attrs, note) {
    const base = COACH_BASE_PROFILES[key] || {};
    const c = {
      key: key, coachId: base.id || ('c_init_' + key), name: name, age: age, style: style, secondaryStyle: secondaryStyle,
      staff: staff, attrs: attrs, note: note, level: 1, origin: base.origin || '本土教练',
      fee: base.fee != null ? base.fee : 0.8, wage: base.wage != null ? base.wage : 0.3, interim: false
    };
    c.quality = coachOverall(c);
    c.license = coachLicense(c.quality);
    c.mastery = makeCoachMastery(style, secondaryStyle, c.quality);
    return c;
  }
  function createInitialCoaches() {
    return {
      u9: mkInitialCoach('u9', '周启明', 45, 'possession', 'vertical', { assistants: 2, gk: 1, fitness: 1, analyst: 0 }, { tactical: 44, youthDev: 48, communication: 50, fitness: 36, gk: 34 }, '启蒙教练组，擅长小场地、球感与协调性训练，重视让孩子先爱上足球。'),
      u11: mkInitialCoach('u11', '李国栋', 43, 'press', 'possession', { assistants: 3, gk: 1, fitness: 1, analyst: 1 }, { tactical: 48, youthDev: 46, communication: 45, fitness: 43, gk: 36 }, '体教融合背景，重视跑动、反抢意识与比赛阅读。'),
      u13: mkInitialCoach('u13', '吴志强', 41, 'vertical', 'possession', { assistants: 3, gk: 1, fitness: 1, analyst: 1 }, { tactical: 46, youthDev: 44, communication: 42, fitness: 46, gk: 34 }, '学院派少帅，推崇夺回球权后的快速纵向打击。'),
      u15: mkInitialCoach('u15', '郑海峰', 47, 'counter', 'catenaccio', { assistants: 3, gk: 1, fitness: 1, analyst: 1 }, { tactical: 50, youthDev: 43, communication: 45, fitness: 43, gk: 36 }, '前职业后卫，擅长防守组织、低位纪律与快速转换。'),
      u17: mkInitialCoach('u17', '孙立军', 50, 'wings', 'total', { assistants: 4, gk: 1, fitness: 2, analyst: 2 }, { tactical: 56, youthDev: 49, communication: 47, fitness: 46, gk: 38 }, '带过国青队，重视边路宽度、全能属性与战术执行。'),
      u19: mkInitialCoach('u19', '高铭', 52, 'total', 'possession', { assistants: 4, gk: 1, fitness: 2, analyst: 2 }, { tactical: 60, youthDev: 52, communication: 49, fitness: 47, gk: 40 }, '留洋经历丰富，强调位置轮转、职业素养与一线队衔接。')
    };
  }
  function createYouthState(s) {
    const coaches = createInitialCoaches();
    const players = [];
    let seq = 0;
    const bands = [{ minAge: 8, maxAge: 9, floor: 0 }, { minAge: 10, maxAge: 11, floor: 74 }, { minAge: 12, maxAge: 13, floor: 76 }, { minAge: 15, maxAge: 16, floor: 78 }, { minAge: 17, maxAge: 18, floor: 81 }, { minAge: 19, maxAge: 20, floor: 83 }];
    let idx = 0;
    bands.forEach(function (band) {
      const bandPlayers = [];
      for (let i = 0; i < 8; i++) {
        const club = D.CLUBS[(idx * 7 + 3) % D.CLUBS.length];
        const age = band.minAge + (i % 2);
        const pos = POSITIONS[(idx * 5 + 3) % POSITIONS.length];
        const style = club.style || TACTIC_ORDER[idx % TACTIC_ORDER.length];
        const tierBonus = (club.academyTier || 2) - 1;
        const ovr = clamp(round1(35 + tierBonus * 1.5 + (age - 8) * 1.5 + randInt(s, -2, 3)), 33, 65);
        const potential = clamp(round1(ovr + randInt(s, 10, 21) + tierBonus * 2.2 + (age <= 11 ? 1.5 : 0)), 55, 88);
        const p = {
          id: 'y' + (++seq), name: genPlayerName(s), age: age, pos: pos, clubId: club.id, clubName: club.name + '青训学院',
          style: style, ovr: ovr, potential: potential, status: '梯队', trait: ageTrait(pos, style), intakeTurn: 0,
          fame: initialFame(ovr, potential, age, 'youth'), discipline: initialDiscipline(ovr, potential, age, 'youth', idx)
        };
        players.push(p); bandPlayers.push(p); idx++;
      }
      // 每个年龄段保证有一名值得重点培养的尖子，高年龄段上限更高
      if (band.floor > 0 && bandPlayers.length) {
        const top = bandPlayers.slice().sort(function (a, b) { return b.potential - a.potential; })[0];
        top.potential = Math.max(top.potential, band.floor);
      }
    });
    // 确保有不同流派的顶尖苗子，便于展示“多流派人才库”
    const sorted = players.slice().sort(function (a, b) { return b.potential - a.potential; });
    if (sorted[0]) sorted[0].potential = Math.max(sorted[0].potential, 84);
    if (sorted[1]) sorted[1].potential = Math.max(sorted[1].potential, 82);
    // 至少让三种不同流派拥有 80+ 潜力新星
    const needStyles = TACTIC_ORDER.slice(0, 3);
    needStyles.forEach(function (st, i) {
      const cand = players.filter(function (p) { return p.style === st; }).sort(function (a, b) { return b.potential - a.potential; })[0];
      if (cand) cand.potential = Math.max(cand.potential, 81 + (i === 0 ? 1 : 0));
    });
    const yState = { seq: seq, players: players, coaches: coaches, promoted: 0, intake: 0, exports: 0, coachSystem: createInitialCoachSystem(), coachMarket: [], coachHistory: [], coachSeq: 0, philosophy: 'possession', golden: { lastGoldenTurn: -99, lastEliteTurn: -99, goldenCount: 0, eliteCount: 0, history: [] } };
    enforceInitialYouthCaps(yState);
    return yState;
  }
  function legionStatus(ovr, league) {
    if (ovr >= league.level - 8) return '核心';
    if (ovr >= league.level - 14) return '主力';
    if (ovr >= league.level - 21) return '轮换';
    return '梯队';
  }
  function createOverseasState() {
    const st = { legion: [], leagues: {}, seq: 100, exports: 0, history: [] };
    D.OVERSEAS_LEAGUES.forEach(function (l) { st.leagues[l.id] = { relation: l.initialRelation }; });
    D.PLAYERS.filter(function (p) { return p.league; }).forEach(function (p, i) {
      const lg = LEAGUE_MAP[p.league]; if (!lg) return;
      st.legion.push({
        id: p.id, name: p.name, age: p.age, pos: p.pos, style: p.style || 'possession', ovr: p.ovr, potential: p.potential,
        leagueId: p.league, clubName: p.club, status: legionStatus(p.ovr, lg), sinceTurn: -1, apps: 0, goals: 0, source: '初始留洋',
        fame: initialFame(p.ovr, p.potential, p.age, 'legion'), discipline: initialDiscipline(p.ovr, p.potential, p.age, 'legion', i)
      });
    });
    return st;
  }
  function createEmptyTactics() {
    return { senior: 'possession', philosophy: 'possession', age: { u9: 'possession', u11: 'possession', u13: 'press', u15: 'counter', u17: 'wings', u19: 'total' } };
  }
  /* ============================================================
   * 中国足球技术体系风格（技术路线）
   *  - 玩家任足协主席或国家队技术部时可调整；代理主席/其他派系也会按自己的理念调整
   *  - 影响青训大纲理念、选材/地方足协匹配与国家队体系契合
   * ============================================================ */
  const DIRECTION_STYLE_PREF = {
    bureau: 'counter', edu: 'possession', local: 'wings', capital: 'vertical',
    grassroots: 'press', media: 'direct', players: 'total'
  };
  function createTechDirectionState(style) {
    return { direction: TACTICS[style] ? style : 'press', source: 'initial', changedTurn: -99, history: [] };
  }
  function ensureTechDirection(s) {
    if (!s) return null;
    const prof = s.profile || {};
    const fallback = (s.youth && TACTICS[s.youth.philosophy]) ? s.youth.philosophy
      : (DIRECTION_STYLE_PREF[prof.primary] || 'press');
    if (!s.techDirection || !TACTICS[s.techDirection.direction]) s.techDirection = createTechDirectionState(fallback);
    const td = s.techDirection;
    if (!Array.isArray(td.history)) td.history = [];
    if (typeof td.changedTurn !== 'number') td.changedTurn = -99;
    if (!td.source) td.source = 'initial';
    return td;
  }
  function getTechDirectionOverview(s) {
    const td = ensureTechDirection(s);
    const dep = getActiveDepartment(s);
    const canSet = !s.gameOver && (!dep || dep.id === 'national');
    let lockReason = '';
    if (s.gameOver) lockReason = '任期已经结束';
    else if (dep && dep.id !== 'national') lockReason = '你现在的职务是「' + dep.role + '」，国家队技术体系方向由足协主席或国家队技术部确定；你可以在青训部门调整青训理念。';
    const rival = s.career && s.career.rival;
    const inDept = s.career && s.career.status === 'department';
    const yStyle = (s.youth && TACTICS[s.youth.philosophy]) ? s.youth.philosophy : td.direction;
    return {
      direction: td.direction, styleName: styleName(td.direction), desc: TACTICS[td.direction].desc,
      source: td.source,
      sourceLabel: td.source === 'acting' ? '代理主席设定' : td.source === 'initial' ? '就任设定' : td.source === 'player' ? '足协主席设定' : td.source === 'national' ? '国家队技术部设定' : td.source === 'youth' ? '青训发展部设定' : '足协设定',
      changedTurn: td.changedTurn, canSet: canSet, lockReason: lockReason,
      youthPhilosophy: yStyle, youthName: styleName(yStyle),
      youthCanSet: !s.gameOver && (!dep || ['youth', 'national'].indexOf(dep.id) >= 0),
      rivalPreferred: (inDept && rival) ? getRivalPreferredStyle(rival) : null,
      rivalPreferredName: (inDept && rival) ? styleName(getRivalPreferredStyle(rival)) : '',
      rivalName: (inDept && rival) ? rival.name : '',
      history: (td.history || []).slice(0, 6)
    };
  }
  function setTechDirection(s, style, opts) {
    opts = opts || {};
    if (!TACTICS[style]) return { ok: false, reason: '无效的技术体系风格' };
    const td = ensureTechDirection(s);
    const dep = getActiveDepartment(s);
    if (!opts.acting && s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (!opts.acting && dep && dep.id !== 'national') {
      return { ok: false, reason: '你现在的职务是「' + dep.role + '」，国家队技术体系方向由足协主席或国家队技术部确定；你可以在青训部门调整青训理念，或等重返主席岗位后再改。' };
    }
    const old = td.direction;
    const syncYouth = opts.acting ? !!opts.syncYouth : (!dep || dep.id === 'national');
    if (old === style) {
      if (!opts.acting && !dep && s.youth && TACTICS[s.youth.philosophy] !== style) {
        s.youth.philosophy = style;
        if (s.tactics) s.tactics.philosophy = style;
      }
      return { ok: true, changed: false, message: '中国足球技术体系风格保持「' + styleName(style) + '」' };
    }
    if (!opts.acting) {
      const stamp = s.turn + ':' + (s.quarter || 0);
      if (s.flags && s.flags.techDirectionStamp === stamp) return { ok: false, reason: '本季度已调整过技术体系风格，请下季度再议' };
      if (!s.flags) s.flags = {};
      s.flags.techDirectionStamp = stamp;
    }
    td.direction = style;
    td.source = opts.acting ? 'acting' : (dep ? dep.id : 'player');
    td.changedTurn = s.turn || 0;
    const actorName = opts.acting ? (opts.actorName || '代理主席') : (dep ? dep.role : '足协主席');
    td.history.unshift({ turn: s.turn || 0, year: currentPeriod(s).year, from: old, to: style, source: td.source, actor: actorName, text: actorName + '：中国足球技术体系风格由「' + styleName(old) + '」调整为「' + styleName(style) + '」' });
    if (td.history.length > 20) td.history.length = 20;
    if (syncYouth && s.youth) {
      const oldPhil = s.youth.philosophy;
      s.youth.philosophy = style;
      if (s.tactics) s.tactics.philosophy = style;
      Object.keys(s.youth.coaches || {}).forEach(function (k) {
        const c = s.youth.coaches[k];
        if (c && c.interim) {
          const ni = makeInterimCoach(c, style); ni.key = k;
          s.youth.coaches[k] = ni;
          if (s.tactics) s.tactics.age[k] = style;
        }
      });
      if (oldPhil !== style) {
        if (!Array.isArray(s.youth.coachHistory)) s.youth.coachHistory = [];
        s.youth.coachHistory.unshift({ turn: s.turn || 0, quarter: s.quarter || 0, group: null, text: '青训理念随技术体系方向调整为「' + styleName(style) + '」', tone: 'neu' });
        if (s.youth.coachHistory.length > 20) s.youth.coachHistory.length = 20;
        if (!s.flags) s.flags = {};
        s.flags.tacticsChangedAge = true;
      }
    }
    if (s.national && s.national.coaches && s.national.coaches.senior && s.national.coaches.senior.interim) {
      const nc = s.national.coaches.senior;
      const ni = makeNtInterimCoach(nc, 'senior');
      ni.style = style; ni.mastery = makeCoachMastery(style, ni.secondaryStyle, ni.quality);
      s.national.coaches.senior = ni;
      if (s.tactics) s.tactics.senior = style;
    }
    if (opts.acting) {
      addNews(s, { source: 'pro', title: actorName + '调整中国足球技术体系方向：转向「' + styleName(style) + '」', summary: actorName + '认为原有「' + styleName(old) + '」路线需要调整，宣布国家队技术路线与青训大纲方向转向「' + styleName(style) + '」。' + (opts.note || ''), tone: 'neu', tag: '时政' });
    } else {
      addNews(s, { source: 'official', title: '足协确定中国足球战术体系风格：' + styleName(style), summary: '足协将国家队技术路线与青训大纲方向确定为「' + styleName(style) + '」：' + TACTICS[style].desc + ' 国家队场上首发打法仍由主教练主导，但方向契合与否会影响体系合力与选帅方向；青训梯队与地方足协也将围绕这一方向逐步调整。', tone: 'pos', tag: '技战术' });
    }
    clampAll(s);
    return { ok: true, changed: true, direction: style, styleName: styleName(style), message: '中国足球技术体系风格已调整为「' + styleName(style) + '」' + (syncYouth && s.youth ? '，青训理念同步为「' + styleName(style) + '」' : '') };
  }
  function getRivalPreferredStyle(rival) {
    if (!rival) return 'possession';
    const title = String(rival.title || '');
    if (/地方/.test(title)) return 'wings';
    if (/经理|职业|市场|资本/.test(title)) return 'vertical';
    if (/媒体/.test(title)) return 'direct';
    if (/国脚|球员/.test(title)) return 'press';
    const focus = (rival.focus || []).join(',');
    if (/economy|league/.test(focus)) return 'vertical';
    if (/youth/.test(focus)) return 'press';
    if (/governance|national/.test(focus)) return 'counter';
    return 'possession';
  }
  function updateTechDirectionAtEndTurn(s, isHalfEnd) {
    const td = ensureTechDirection(s);
    const c = s.career || {};
    if (!isHalfEnd || c.status !== 'department') return null;
    const rival = c.rival || null;
    if (!rival) return null;
    const dep = DEPARTMENT_MAP[c.departmentId] || null;
    const pref = getRivalPreferredStyle(rival);
    if (td.direction === pref) return { changed: false, direction: td.direction, rivalPreferred: pref };
    const playerDomain = dep && ['youth', 'national'].indexOf(dep.id) >= 0;
    const note = (dep && dep.id === 'youth') ? '你分管的青训发展部仍坚持「' + styleName((s.youth && s.youth.philosophy) || td.direction) + '」青训理念，双方在技术路线上存在分歧。' : '';
    const r = setTechDirection(s, pref, { acting: true, source: 'acting', actorName: '代理主席' + rival.name, syncYouth: !playerDomain, note: note });
    return { changed: !!(r.ok && r.changed), direction: pref, rivalPreferred: pref };
  }
  function getCoachMastery(coach, style) {
    if (!coach) return 0;
    if (coach.mastery && typeof coach.mastery[style] === 'number') return coach.mastery[style];
    if (coach.style === style) return 74;
    if (coach.secondaryStyle === style) return 58;
    return 36;
  }
  function getLeagueRelation(s, leagueId) {
    if (!s.overseas || !s.overseas.leagues[leagueId]) return 0;
    return s.overseas.leagues[leagueId].relation;
  }
  function getOverseasSummary(s) {
    const list = (s.overseas && s.overseas.legion) || [];
    let power = 0, income = 0, commercialValue = 0, fiveCount = 0, starCount = 0;
    list.forEach(function (p) {
      const l = LEAGUE_MAP[p.leagueId]; if (!l) return;
      const w = p.status === '核心' ? 1 : p.status === '主力' ? 0.8 : p.status === '轮换' ? 0.55 : 0.3;
      const lf = 0.6 + l.level / 235;
      power += Math.max(0, p.ovr - 62) * w * lf * 0.09;
      income += l.commercial * 0.0011 * w * (p.ovr / 70);
      commercialValue += l.commercial * w * (p.ovr / 75) * 0.045;
      if (l.region === '欧洲五大' && (l.tier || 1) === 1) fiveCount++;
      if (w >= 0.8 && p.ovr >= 70) starCount++;
    });
    return {
      count: list.length, fiveCount: fiveCount, starCount: starCount, power: round1(clamp(power, 0, 9)),
      income: round2(income), commercialValue: round1(commercialValue),
      avgOvr: list.length ? round1(list.reduce(function (a, p) { return a + p.ovr; }, 0) / list.length) : 0
    };
  }
  function getLegionPower(s) { return getOverseasSummary(s).power; }
  function getNationalPool(s) {
    const dom = (s.players || []).map(function (p) { return Object.assign({}, p, { overseas: false }); });
    const leg = ((s.overseas && s.overseas.legion) || []).map(function (p) {
      const l = LEAGUE_MAP[p.leagueId];
      return {
        id: p.id, name: p.name, pos: p.pos, age: p.age, style: p.style, ovr: p.ovr, potential: p.potential,
        club: (l ? l.name : '海外') + ' · ' + p.clubName, status: '留洋', overseas: true, leagueId: p.leagueId,
        legionStatus: p.status, note: '现效力' + (l ? l.fullName : '海外联赛') + '，当前定位：' + p.status + '；风格：' + styleName(p.style) + '。',
        adaptability: p.adaptability, styleAffinity: p.styleAffinity, styleAdapt: p.styleAdapt, styleOrigin: p.styleOrigin
      };
    });
    return dom.concat(leg);
  }
  /* ---------- 球员风格舒适度与可塑性：风格是舒适区，不是硬限制 ---------- */
  const STYLE_NEIGHBORS = {
    possession: ['total', 'vertical', 'press'],
    total: ['possession', 'vertical', 'wings'],
    vertical: ['possession', 'press', 'counter'],
    press: ['vertical', 'possession', 'total'],
    direct: ['wings', 'counter', 'catenaccio'],
    wings: ['direct', 'counter', 'total'],
    counter: ['catenaccio', 'direct', 'wings', 'vertical'],
    catenaccio: ['counter', 'direct', 'press']
  };
  function isSimilarStyle(a, b) {
    if (!a || !b) return false;
    return (STYLE_NEIGHBORS[a] || []).indexOf(b) >= 0;
  }
  function ensureStyleProfile(p) {
    if (!p) return p;
    if (!TACTICS[p.style]) p.style = 'possession';
    if (!p.styleAffinity || typeof p.styleAffinity !== 'object') p.styleAffinity = {};
    if (typeof p.adaptability !== 'number') {
      let h = 0; const str = String(p.id || p.name || 'player') + '|adapt';
      for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
      p.adaptability = 44 + (h % 27);
    }
    if (p.styleAffinity[p.style] == null) p.styleAffinity[p.style] = 1;
    if (!p.styleAdapt || typeof p.styleAdapt !== 'object') p.styleAdapt = {};
    return p;
  }
  function getStyleBaselineComfort(p, style) {
    const adapt = (p && typeof p.adaptability === 'number') ? p.adaptability : 52;
    let c = 0.42 + (adapt - 40) / 300;
    if (p && isSimilarStyle(p.style, style)) c += 0.07;
    return clamp(c, 0.40, 0.70);
  }
  function getStyleComfort(p, style) {
    if (!p) return 0.5;
    ensureStyleProfile(p);
    if (p.style === style) return 1;
    if (p.styleAffinity && typeof p.styleAffinity[style] === 'number') return clamp(p.styleAffinity[style], 0.26, 0.98);
    return getStyleBaselineComfort(p, style);
  }
  function changePlayerStyle(s, p, newStyle, reason, opts) {
    if (!p || !TACTICS[newStyle] || p.style === newStyle) return false;
    ensureStyleProfile(p);
    opts = opts || {};
    const old = p.style;
    if (!p.styleOrigin) p.styleOrigin = old;
    p.style = newStyle;
    p.styleAffinity[newStyle] = 1;
    p.styleAffinity[old] = clamp(Math.max(p.styleAffinity[old] || 0.82, 0.82), 0.82, 0.98);
    if (p.styleAdapt) p.styleAdapt[newStyle] = 0;
    if (p.trait) { try { p.trait = ageTrait(p.pos, newStyle); } catch (e) {} }
    if (!Array.isArray(s.styleChangeLog)) s.styleChangeLog = [];
    s.styleChangeLog.unshift({ turn: s.turn || 0, id: p.id, name: p.name, age: p.age, from: old, to: newStyle, fromName: styleName(old), toName: styleName(newStyle), reason: reason || '' });
    if (s.styleChangeLog.length > 40) s.styleChangeLog.length = 40;
    if (opts.news !== false && ((p.potential || 0) >= 76 || (p.ovr || 0) >= 69)) {
      addNews(s, { source: 'pro', title: '风格转型：' + p.name + '从「' + styleName(old) + '」适应为「' + styleName(newStyle) + '」', summary: p.name + '（' + p.age + ' 岁，' + p.pos + '）在' + (reason || '新的战术体系') + '中表现稳定，逐步适应「' + styleName(newStyle) + '」体系并改换主打风格；原有的「' + styleName(old) + '」底子仍在，并非只能踢单一体系。', tone: 'neu', tag: '青训' });
    }
    return true;
  }
  function progressPlayerStyleAdaptation(s, p, envStyle, reason) {
    if (!p || !TACTICS[envStyle]) return false;
    ensureStyleProfile(p);
    if (p.style === envStyle) { p.styleAffinity[p.style] = 1; return false; }
    const base = getStyleBaselineComfort(p, envStyle);
    const cur = getStyleComfort(p, envStyle);
    const adaptGain = round1(10 + ((p.adaptability || 50) - 45) * 0.18 + Math.max(0, cur - base) * 10 + (((p.potential || 0) - (p.ovr || 0)) > 8 ? 1.5 : 0));
    p.styleAdapt[envStyle] = (p.styleAdapt[envStyle] || 0) + adaptGain;
    p.styleAffinity[envStyle] = round2(clamp(Math.max(cur, base) + 0.028 + adaptGain * 0.0045, 0.28, 0.97));
    // 23 岁前：在新体系里持续获得机会且适应达标，可改换主打风格
    if (p.age <= 22 && p.styleAdapt[envStyle] >= 60) {
      return changePlayerStyle(s, p, envStyle, reason || '在新战术体系中训练与比赛', { news: true });
    }
    return false;
  }
  function getPlayerClubStyle(s, p) {
    if (!p) return (s.techDirection && s.techDirection.direction) || 'possession';
    if (p.leagueId && LEAGUE_MAP[p.leagueId] && TACTICS[LEAGUE_MAP[p.leagueId].style]) return LEAGUE_MAP[p.leagueId].style;
    if (p.clubId && CLUB_MAP[p.clubId] && TACTICS[CLUB_MAP[p.clubId].style]) return CLUB_MAP[p.clubId].style;
    if (p.club) {
      const c = (s.clubs || []).filter(function (x) { return x.name === p.club; })[0];
      if (c && TACTICS[c.style]) return c.style;
      const byName = (D.CLUBS || []).filter(function (x) { return x.name === p.club; })[0];
      if (byName && TACTICS[byName.style]) return byName.style;
    }
    return (s.techDirection && s.techDirection.direction) || 'possession';
  }
  function getStyleCounts(s, scope) {
    const counts = {}; TACTIC_ORDER.forEach(function (k) { counts[k] = { count: 0, sum: 0, top: 0 }; });
    let pool = [];
    if (scope === 'senior') pool = getNationalPool(s).map(function (p) { return { style: p.style || 'possession', val: p.ovr }; });
    else if (scope === 'legion') pool = ((s.overseas && s.overseas.legion) || []).map(function (p) { return { style: p.style, val: p.potential }; });
    else if (scope === 'youth') pool = ((s.youth && s.youth.players) || []).map(function (p) { return { style: p.style, val: p.potential }; });
    else pool = ((s.youth && s.youth.players) || []).filter(function (p) { return ageToGroup(p.age) === scope; }).map(function (p) { return { style: p.style, val: p.potential }; });
    pool.forEach(function (x) { if (!counts[x.style]) return; counts[x.style].count++; counts[x.style].sum += x.val; if (x.val > counts[x.style].top) counts[x.style].top = x.val; });
    Object.keys(counts).forEach(function (k) { counts[k].avg = counts[k].count ? round1(counts[k].sum / counts[k].count) : 0; });
    return { total: pool.length, counts: counts };
  }
  function getTacticInfo(s, target) {
    const tactics = s.tactics || createEmptyTactics();
    let style = 'possession', coach = null, pool = [], ageGroup = null;
    const philosophy = (s.youth && s.youth.philosophy) || tactics.philosophy || 'possession';
    const systemStyle = (s.techDirection && TACTICS[s.techDirection.direction]) ? s.techDirection.direction : philosophy;
    // 国字号：男足 / 女足 / U23 国奥 / U22 / U20 国青，由各自主教练主导战术
    if (NT_COACH_KEYS.indexOf(target) >= 0) {
      const nat = s.national || {};
      coach = nat.coaches ? nat.coaches[target] : null;
      if (target === 'senior') {
        style = coach ? (coach.interim ? (tactics.senior || coach.style || 'possession') : (TACTICS[coach.style] ? coach.style : 'possession')) : (tactics.senior || 'possession');
      } else {
        style = coach && TACTICS[coach.style] ? coach.style : 'possession';
      }
      const info = computeNtCoachFit(s, target, style, coach);
      return {
        target: target, style: style, styleName: styleName(style), fit: info.fit, bonus: info.bonus,
        coachMatch: !!(coach && (coach.style === style || coach.secondaryStyle === style)), coachName: coach ? coach.name : null,
        coachMastery: coach ? round1(getCoachMastery(coach, style)) : null, coachStyle: coach ? coach.style : null,
        poolSize: info.poolSize, ageGroup: target, philosophy: philosophy, aligned: false,
        systemStyle: systemStyle, systemStyleName: styleName(systemStyle), systemAligned: style === systemStyle,
        coachLed: !!(coach && !coach.interim), interim: !!(coach && coach.interim), isNational: true
      };
    }
    if (String(target).indexOf('age:') === 0) {
      const g = String(target).slice(4); ageGroup = g;
      coach = s.youth && s.youth.coaches ? s.youth.coaches[g] : null;
      // 主教练主导战术：正式主帅上任后，梯队打法就是他的足球理念；代理教练组期间由足协青训理念主导
      if (coach) style = coach.interim ? philosophy : (TACTICS[coach.style] ? coach.style : ((tactics.age && tactics.age[g]) || 'possession'));
      else style = (tactics.age && tactics.age[g]) || 'possession';
      pool = ((s.youth && s.youth.players) || []).filter(function (p) { return ageToGroup(p.age) === g; }).map(function (p) { return { style: p.style, player: p, weight: (p.potential * 0.55 + p.ovr * 0.45) }; });
    } else {
      const map = { u15: { styleKey: 'u15', min: 14, max: 15, coachGroup: 'u15' }, u17: { styleKey: 'u17', min: 12, max: 17, coachGroup: 'u17' }, u19: { styleKey: 'u19', min: 17, max: 19, coachGroup: 'u19' } };
      const m = map[target] || map.u17; ageGroup = m.styleKey;
      coach = s.youth && s.youth.coaches ? s.youth.coaches[m.coachGroup] : null;
      if (coach) style = coach.interim ? philosophy : (TACTICS[coach.style] ? coach.style : ((tactics.age && tactics.age[m.styleKey]) || 'possession'));
      else style = (tactics.age && tactics.age[m.styleKey]) || 'possession';
      ((s.youth && s.youth.players) || []).forEach(function (p) { if (p.age >= m.min && p.age <= m.max) pool.push({ style: p.style, player: p, weight: p.potential * 0.55 + p.ovr * 0.45 }); });
      ((s.overseas && s.overseas.legion) || []).forEach(function (p) { if (p.age >= m.min && p.age <= m.max) pool.push({ style: p.style, player: p, weight: p.potential * 0.55 + p.ovr * 0.45 }); });
    }
    let total = 0, comfortSum = 0;
    pool.forEach(function (p) { total += (p.weight || 1); comfortSum += (p.weight || 1) * (p.player ? getStyleComfort(p.player, style) : (p.style === style ? 1 : 0.55)); });
    const fit = total > 0 ? comfortSum / total : 0;
    let bonus, coachMatch = null, mastery = null;
    const aligned = !!(coach && !coach.interim && coach.style === philosophy);
    if (coach) {
      mastery = getCoachMastery(coach, style);
      coachMatch = mastery >= 58 || coach.style === style || coach.secondaryStyle === style;
      const coachTerm = clamp((mastery - 45) / 22, -1.8, 2.0);
      bonus = clamp((fit - 0.42) * 7.5 + coachTerm + (aligned && target !== 'senior' ? 0.35 : 0), -2.5, 6.5);
    } else {
      bonus = clamp((fit - 0.42) * 9 + 0.4, -1.5, 6);
    }
    return {
      target: target, style: style, styleName: styleName(style), fit: round1(fit * 100), bonus: round1(bonus),
      coachMatch: coachMatch, coachName: coach ? coach.name : null, coachMastery: mastery, coachStyle: coach ? coach.style : null,
      poolSize: pool.length, ageGroup: ageGroup, philosophy: philosophy, aligned: aligned,
      systemStyle: systemStyle, systemStyleName: styleName(systemStyle), systemAligned: style === systemStyle,
      coachLed: !!(coach && !coach.interim), interim: !!(coach && coach.interim)
    };
  }
  /* ---------- 主教练合同：合同年限、到期不续约、成绩未达标绩效解约 ---------- */
  function isCoachUnderperforming(s, coach, scope) {
    if (!coach || coach.interim) return false;
    const key = scope || coach.key || '';
    if (!key) return false;
    const results = ((s.national && s.national.results) || []);
    if (key === 'senior' || key === 'women' || key === 'u23' || key === 'u22' || key === 'u20') {
      const relevant = results.filter(function (r) { return r.team === key && r.kind !== 'friendly' && r.code !== 'friendly'; }).slice(0, 3);
      if (relevant.length) return relevant.every(function (r) { return (r.tier || 3) <= 2; });
      const th = { senior: 46, women: 52, u23: 42, u22: 42, u20: 42 }[key] || 44;
      return getTeamStrength(s, key) < th;
    }
    let relevant = results.filter(function (r) { return isYouthResult(r) && r.kind !== 'friendly'; });
    if (key === 'u17') relevant = relevant.filter(function (r) { return ['u17_afc', 'u17_wc', 'u17_wwc', 'eaff_u15'].indexOf(r.kind) >= 0 || r.team === 'u17'; });
    else if (key === 'u19') relevant = relevant.filter(function (r) { return ['weifang', 'u20_afc', 'u20_wc'].indexOf(r.kind) >= 0 || r.team === 'u19'; });
    else if (key === 'u15') relevant = relevant.filter(function (r) { return r.kind === 'eaff_u15' || r.team === 'u15'; });
    else relevant = relevant.filter(function (r) { return ['cyfl', 'weifang'].indexOf(r.kind) >= 0 || r.team === 'youth'; });
    relevant = relevant.slice(0, 3);
    if (relevant.length) return relevant.every(function (r) { return (r.tier || 3) <= 2; });
    return (s.metrics && s.metrics.youthStrength != null ? s.metrics.youthStrength : 40) < 38;
  }
  function getCoachContractInfo(s, coach, scope) {
    const t = s && typeof s.turn === 'number' ? s.turn : 0;
    const years = coach && typeof coach.contractYears === 'number' ? coach.contractYears : 2;
    const until = coach && typeof coach.contractUntilTurn === 'number' ? coach.contractUntilTurn : t + Math.max(1, years) * 2;
    const remainingTurns = Math.max(0, until - t);
    const expired = remainingTurns <= 0;
    const underperformed = isCoachUnderperforming(s, coach, scope);
    let severance = 0;
    if (coach && !coach.interim && !expired) {
      severance = underperformed ? 0 : round3(remainingTurns * (coach.wage || 0.01));
    }
    return {
      untilTurn: until, remainingTurns: remainingTurns, yearsLeft: round1(remainingTurns / 2), expired: expired,
      underperformed: underperformed, severance: severance,
      untilLabel: periodInfo(until, 0).year + ' 年'
    };
  }
  function getCoachSeverance(s, coach, scope) {
    if (coach === undefined) {
      // 兼容旧调用：仅传 coach 时按半年薪资估算
      const c = s;
      return round3(Math.max(0.005, ((c && c.wage) || 0.01) * 2));
    }
    return getCoachContractInfo(s, coach, scope).severance;
  }
  function coachSeveranceNote(s, coach, scope) {
    const info = getCoachContractInfo(s, coach, scope);
    if (coach && coach.interim) return '代理教练组由足协内部解散，无违约金';
    if (info.expired) return '合同已到期，自由身离任，无需支付违约金';
    if (info.underperformed) return '成绩未达到合同约定目标，按绩效条款解约无需支付违约金';
    return '按剩余合同 ' + info.yearsLeft + ' 年支付解约金 ' + formatMoney(info.severance);
  }

  /* ============================================================
   * 主教练与经纪公司对接（所有正式主教练均有经纪公司代理）
   * ============================================================ */
  const COACH_AGENCY_POOL = ['star', 'future', 'campus', 'returnee', 'zhongyuan', 'speed', 'jinyuan'];
  function hashStr(str) {
    let h = 2166136261;
    String(str == null ? '' : str).split('').forEach(function (ch) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; });
    return h >>> 0;
  }
  function assignCoachAgency(c) {
    if (!c) return null;
    if (c.agencyId && AGENCY_MAP[c.agencyId]) return c.agencyId;
    const seed = hashStr(String(c.coachId || '') + '|' + String(c.name || '') + '|' + String(c.style || ''));
    c.agencyId = COACH_AGENCY_POOL[seed % COACH_AGENCY_POOL.length];
    return c.agencyId;
  }
  function getCoachAgencyInfo(c) {
    if (!c) return null;
    if (c.interim) return null;
    const id = assignCoachAgency(c);
    const ag = AGENCY_MAP[id];
    if (!ag) return null;
    return { id: ag.id, name: ag.name, short: ag.short, color: ag.color, soft: ag.soft, type: ag.type };
  }

  /* ============================================================
   * 国字号主教练：男足 / 女足 / U23 国奥 / U22 / U20 国青
   *   主教练主导战术；足协负责选帅、解雇与保障；
   *   教练市场覆盖自由教练、国内联赛主帅与海外联赛主帅，均由经纪公司对接
   * ============================================================ */
  const OVERSEAS_COACH_NAMES = ['罗伯托·席尔瓦', '马蒂亚斯·施密特', '朱塞佩·孔蒂尼', '帕特里克·杜邦', '扬·范德贝克', '丹尼尔·沃克', '久保田裕介', '金泰勋', '刘易斯·马丁内斯', '哈桑·穆罕默德', '伊万·彼得罗维奇', '埃里克·拉尔森'];
  const DOMESTIC_COACH_NAMES = ['张宏远', '李向东', '王振邦', '刘建军', '陈志刚', '杨海涛', '赵鹏飞', '黄伟明', '周明轩', '吴国华', '徐文斌', '孙志强', '马晓东', '朱世杰', '胡金海', '林国栋'];
  function mkNtCoach(key, def) {
    const c = {
      key: key, coachId: def.coachId || def.id || ('c_nt_' + key), name: def.name, age: def.age || 48,
      style: TACTICS[def.style] ? def.style : 'possession',
      secondaryStyle: TACTICS[def.secondaryStyle] ? def.secondaryStyle : TACTIC_ORDER.filter(function (k) { return k !== def.style; })[0],
      attrs: clone(def.attrs || { tactical: 58, youthDev: 50, communication: 54, fitness: 50, gk: 40 }),
      note: def.note || '', origin: def.origin || '本土教练', fee: def.fee != null ? def.fee : 0.08, wage: def.wage != null ? def.wage : 0.02,
      contractYears: def.contractYears || 2, contractUntilTurn: def.contractUntilTurn != null ? def.contractUntilTurn : null,
      interim: false, level: 1, isNational: true, agencyId: def.agencyId || null, fromClub: def.fromClub || '足协选聘',
      staff: def.staff || { assistants: 4, gk: 1, fitness: 2, analyst: 2 }
    };
    c.quality = coachOverall(c);
    c.license = coachLicense(c.quality);
    c.mastery = makeCoachMastery(c.style, c.secondaryStyle, c.quality);
    assignCoachAgency(c);
    return c;
  }
  function createInitialNationalCoaches() {
    const out = {};
    NT_TEAMS.forEach(function (t) {
      const def = NT_INITIAL_COACHES[t.key] || { coachId: 'c_nt_init_' + t.key, name: ['沈铁生', '宋慧敏', '邵国栋', '顾振华', '冯志远'][NT_TEAMS.indexOf(t)] || '国字号主帅', age: 48, origin: '本土名帅', style: 'possession', secondaryStyle: 'press', attrs: { tactical: 58, youthDev: 50, communication: 54, fitness: 50, gk: 40 }, fee: 0.08, wage: 0.016 };
      out[t.key] = mkNtCoach(t.key, def);
    });
    return out;
  }
  function makeNtInterimCoach(prev, team) {
    const style = prev && TACTICS[prev.style] ? prev.style : 'possession';
    const c = {
      key: team, coachId: 'c_nt_interim_' + team, name: '代理教练组', age: 40, style: style,
      secondaryStyle: TACTIC_ORDER.filter(function (k) { return k !== style; })[0],
      attrs: { tactical: 36, youthDev: 38, communication: 40, fitness: 38, gk: 34 },
      staff: { assistants: 2, gk: 1, fitness: 1, analyst: 0 },
      note: '国字号主帅空缺期间由足协技术部代理教练组临时带队，暂时沿用原主帅打法，等待正式主帅到任。',
      origin: '代理教练组', fee: 0, wage: 0.01, interim: true, level: 1, isNational: true, agencyId: null, fromClub: '足协代理教练组'
    };
    c.quality = coachOverall(c); c.license = coachLicense(c.quality); c.mastery = makeCoachMastery(style, c.secondaryStyle, c.quality);
    return c;
  }
  // 国内联赛俱乐部主帅 + 海外联赛俱乐部主帅（按名称哈希确定性生成，不消耗随机流）
  function buildClubCoachMarketDefs(s) {
    const out = [];
    (D.CLUBS || []).forEach(function (club) {
      const h = hashStr('club|' + club.id + '|' + club.name);
      const st = TACTICS[club.style] ? club.style : TACTIC_ORDER[h % TACTIC_ORDER.length];
      let sec = TACTIC_ORDER[(h >> 3) % TACTIC_ORDER.length]; if (sec === st) sec = TACTIC_ORDER[(TACTIC_ORDER.indexOf(st) + 2) % TACTIC_ORDER.length];
      const base = 53 + (h % 9);
      out.push({
        coachId: 'c_club_' + club.id, name: DOMESTIC_COACH_NAMES[h % DOMESTIC_COACH_NAMES.length], age: 40 + (h % 15),
        origin: '中超主帅', style: st, secondaryStyle: sec,
        attrs: { tactical: base + 2, youthDev: base - 4 + (h % 5), communication: base - 1 + (h % 4), fitness: base - 2 + (h % 5), gk: base - 12 },
        fee: round2(0.03 + (h % 22) * 0.003), wage: round3(0.012 + (h % 28) * 0.0006),
        note: '现任' + club.name + '主教练，熟悉中超节奏与国内球员特点，主打「' + styleName(st) + '」；挖人需向俱乐部支付放行补偿。',
        agencyId: COACH_AGENCY_POOL[h % COACH_AGENCY_POOL.length], marketSource: 'domestic', fromClub: '中超 · ' + club.name, isClubCoach: true
      });
    });
    const lgList = (D.OVERSEAS_LEAGUES || []).filter(function (l) { return l.tier !== 2; }).slice().sort(function (a, b) { return (b.level || 0) - (a.level || 0); }).slice(0, 12);
    lgList.forEach(function (lg) {
      const h = hashStr('ov|' + lg.id + '|' + lg.name);
      const st = TACTICS[lg.style] ? lg.style : TACTIC_ORDER[h % TACTIC_ORDER.length];
      let sec = TACTIC_ORDER[(h >> 4) % TACTIC_ORDER.length]; if (sec === st) sec = TACTIC_ORDER[(TACTIC_ORDER.indexOf(st) + 3) % TACTIC_ORDER.length];
      const lvl = lg.level || 78;
      const t = Math.round(53 + (lvl - 70) * 0.3 + (h % 5));
      const agPool = ['star', 'returnee', 'speed', 'jinyuan'];
      out.push({
        coachId: 'c_ov_' + lg.id, name: OVERSEAS_COACH_NAMES[h % OVERSEAS_COACH_NAMES.length], age: 42 + (h % 14),
        origin: '海外联赛主帅', style: st, secondaryStyle: sec,
        attrs: { tactical: t, youthDev: t - 6 + (h % 5), communication: t - 2 + (h % 4), fitness: t - 2 + (h % 4), gk: t - 12 },
        fee: round2(0.08 + Math.max(0, lvl - 70) * 0.004 + (h % 12) * 0.003), wage: round3(0.02 + Math.max(0, lvl - 70) * 0.0012 + (h % 15) * 0.0008),
        note: '现任' + lg.fullName + '俱乐部主教练，长期在高水平联赛执教，主打「' + styleName(st) + '」；由经纪公司运作来华，挖人需支付违约金与签字补偿。',
        agencyId: agPool[h % agPool.length], marketSource: 'overseas', fromClub: lg.name + ' · ' + (lg.country || '海外') + '俱乐部', isOverseasCoach: true
      });
    });
    return out;
  }
  function ensureNationalCoaches(s) {
    if (!s.national) s.national = {};
    const nat = s.national;
    if (!nat.coaches) nat.coaches = createInitialNationalCoaches();
    NT_TEAMS.forEach(function (t) {
      if (!nat.coaches[t.key]) {
        const def = NT_INITIAL_COACHES[t.key] || { coachId: 'c_nt_init_' + t.key, name: '国字号主帅', age: 48, origin: '本土名帅', style: 'possession', secondaryStyle: 'press', attrs: { tactical: 56, youthDev: 50, communication: 54, fitness: 50, gk: 40 }, fee: 0.08, wage: 0.016 };
        nat.coaches[t.key] = mkNtCoach(t.key, def);
      }
      const c = nat.coaches[t.key];
      c.isNational = true; c.key = t.key;
      if (!c.interim) assignCoachAgency(c); else c.agencyId = null;
      c.quality = coachOverall(c); c.license = coachLicense(c.quality);
      if (!c.mastery) c.mastery = makeCoachMastery(c.style, c.secondaryStyle, c.quality);
      if (typeof c.fee !== 'number') c.fee = 0.08;
      if (typeof c.wage !== 'number') c.wage = 0.016;
      if (!c.interim) {
        if (typeof c.contractYears !== 'number') c.contractYears = 2;
        if (typeof c.contractUntilTurn !== 'number') c.contractUntilTurn = (s.turn || 0) + Math.max(1, c.contractYears) * 2;
      }
    });
    if (!Array.isArray(nat.coachMarket)) nat.coachMarket = [];
    if (!Array.isArray(nat.coachHistory)) nat.coachHistory = [];
    if (typeof nat.coachSeq !== 'number') nat.coachSeq = 0;
    // 重建市场池：自由名帅 + 国内联赛主帅 + 海外联赛主帅 + 原市场中的旧帅
    const employed = {}; NT_TEAMS.forEach(function (t) { const c = nat.coaches[t.key]; if (c && c.coachId) employed[c.coachId] = 1; });
    const seen = {}; const list = [];
    const add = function (c) { if (!c || !c.coachId || employed[c.coachId] || seen[c.coachId]) return; seen[c.coachId] = 1; list.push(c); };
    NATIONAL_COACH_CANDIDATES.forEach(function (cd) {
      add(coachFromCandidate(Object.assign({}, cd, { coachId: cd.coachId || cd.id, id: cd.id, marketSource: cd.marketSource || 'free', fromClub: cd.fromClub || '自由教练' }), false));
    });
    buildClubCoachMarketDefs(s).forEach(function (cd) { add(coachFromCandidate(cd, false)); });
    (nat.coachMarket || []).forEach(function (c) { if (c && !c.interim) add(c); });
    nat.coachMarket = list;
    return nat;
  }
  function ntPoolInfo(s, team) {
    const wrap = function (p) { return { style: p.style || 'possession', player: p, weight: (p.potential || 50) * 0.55 + (p.ovr || 50) * 0.45 }; };
    if (team === 'senior') return getNationalPool(s).map(wrap);
    const yPlayers = ((s.youth && s.youth.players) || []);
    const leg = ((s.overseas && s.overseas.legion) || []);
    const ran = { u23: [17, 23], u22: [19, 22], u20: [15, 20] }[team] || [15, 23];
    const pool = [];
    yPlayers.forEach(function (p) { if (p.age >= ran[0] && p.age <= ran[1]) pool.push(wrap(p)); });
    leg.forEach(function (p) { if (p.age >= ran[0] && p.age <= ran[1]) pool.push(wrap(p)); });
    if (team === 'u23' || team === 'u22') (s.players || []).forEach(function (p) { if (p.age >= ran[0] && p.age <= ran[1]) pool.push(wrap(p)); });
    return pool;
  }
  function computeNtCoachFit(s, team, style, coach) {
    if (team === 'women') {
      const mastery = coach ? getCoachMastery(coach, style) : 50;
      const q = coach ? coach.quality : 45;
      const bonus = coach ? (coach.interim ? clamp(-1.2 + (q - 36) * 0.03, -1.5, -0.4) : clamp((q - 54) * 0.07, -1.2, 2.6)) : 0;
      return { fit: 55, mastery: round1(mastery), bonus: round1(clamp(bonus + (coach && !coach.interim ? clamp((mastery - 55) / 40, 0, 0.6) : 0), -1.5, 2.6)), poolSize: 0 };
    }
    const pool = ntPoolInfo(s, team);
    let total = 0, comfortSum = 0;
    pool.forEach(function (p) { total += p.weight; comfortSum += p.weight * (p.player ? getStyleComfort(p.player, style) : (p.style === style ? 1 : 0.55)); });
    const fit = total > 0 ? comfortSum / total : 0;
    let mastery = 50; if (coach) mastery = getCoachMastery(coach, style);
    const coachTerm = clamp((mastery - 45) / 22, -1.8, 2.0) - (coach && coach.interim ? 0.9 : 0);
    const bonus = clamp((fit - 0.42) * 7.5 + coachTerm, -2.5, 6.5);
    return { fit: round1(fit * 100), mastery: round1(mastery), bonus: round1(bonus), poolSize: pool.length };
  }
  function getNationalCoachOverview(s) {
    ensureNationalCoaches(s);
    const nat = s.national;
    const teams = NT_TEAMS.map(function (t) {
      const c = nat.coaches[t.key];
      const ti = getTacticInfo(s, t.key);
      return { key: t.key, def: t, coach: c, tactic: ti, interim: !!c.interim, agency: getCoachAgencyInfo(c), contract: c && !c.interim ? getCoachContractInfo(s, c, t.key) : null, severanceNote: c && !c.interim ? coachSeveranceNote(s, c, t.key) : '' };
    });
    const market = (nat.coachMarket || []).map(function (c) {
      const tmp = coachFromCandidate(Object.assign({}, c, { coachId: c.coachId }), false);
      tmp.coachId = c.coachId;
      tmp.marketSource = c.marketSource || 'free';
      tmp.fromClub = c.fromClub || '自由教练';
      tmp.agency = getCoachAgencyInfo(tmp);
      const fits = {};
      NT_TEAMS.forEach(function (t) { fits[t.key] = computeNtCoachFit(s, t.key, tmp.style, tmp); });
      return {
        id: c.coachId, coach: tmp, quality: tmp.quality, license: tmp.license, styleName: styleName(tmp.style), secondaryName: styleName(tmp.secondaryStyle),
        agency: tmp.agency, marketSource: tmp.marketSource, fromClub: tmp.fromClub, marketSourceLabel: tmp.marketSource === 'domestic' ? '国内联赛' : tmp.marketSource === 'overseas' ? '海外联赛' : tmp.marketSource === 'alumni' ? '退役名宿' : '自由教练',
        isAlumni: !!(c.isAlumniCoach || (tmp.origin && tmp.origin.indexOf('退役名宿') >= 0)),
        fits: fits, fee: tmp.fee, wage: tmp.wage
      };
    });
    return { teams: teams, market: market, history: (nat.coachHistory || []).slice(0, 12) };
  }
  function ntCoachSeverance(s, coach, team) {
    return getCoachSeverance(s, coach, team || (coach && coach.key));
  }
  function getNationalCoachActionState(s, kind, team, candidateId) {
    if (!NT_TEAM_MAP[team]) return { ok: false, reason: '无效的国字号球队' };
    ensureNationalCoaches(s);
    const nat = s.national, cur = nat.coaches[team];
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'national') return { ok: false, reason: '你现在的职务是「' + dep.role + '」，国字号主教练任免不在你的职责范围内' };
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    let fee = 0, sev = 0, cand = null;
    if (kind === 'appoint') {
      cand = (nat.coachMarket || []).filter(function (c) { return c.coachId === candidateId; })[0];
      if (!cand) reasons.push('该教练已不在市场中');
      else fee = cand.fee || 0;
      sev = ntCoachSeverance(s, cur, team);
    } else if (kind === 'dismiss') {
      if (!cur) reasons.push('该队没有主教练');
      else if (cur.interim) reasons.push('当前已是代理教练组，无需再解雇');
      sev = ntCoachSeverance(s, cur, team);
    } else return { ok: false, reason: '未知操作' };
    const detail = getDetailState(s, 'national', 'ntcoach_' + team, { ap: 1, maxPerTurn: 2 });
    if (!detail.ok) reasons.push(detail.reason);
    const totalCost = round3(fee + sev);
    if (kind === 'appoint' && s.funds < totalCost) reasons.push('资金不足（需要 ' + formatMoney(totalCost) + '）');
    if (kind === 'dismiss' && s.funds < sev) reasons.push('资金不足（需要 ' + formatMoney(sev) + ' 解约金）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), kind: kind, team: team, candidate: cand, fee: fee, severance: sev, cost: totalCost, apCost: detail.apCost, detail: detail, severanceNote: cur && !cur.interim ? coachSeveranceNote(s, cur, team) : '' };
  }
  function appointNationalCoach(s, team, candidateId) {
    const st = getNationalCoachActionState(s, 'appoint', team, candidateId);
    if (!st.ok) return { ok: false, reason: st.reason };
    const nat = s.national, cand = st.candidate, old = nat.coaches[team], def = NT_TEAM_MAP[team];
    const done = consumeDetail(s, 'national', 'ntcoach_' + team, { ap: 1, maxPerTurn: 2 });
    if (!done.ok) return { ok: false, reason: done.reason };
    s.funds = round2(s.funds - st.cost);
    if (old && !old.interim) {
      const oldDef = NT_INITIAL_COACHES[team] || {};
      old.key = null; old.isNational = false;
      delete old.contractUntilTurn; delete old.contractYears;
      old.fee = Math.max(old.fee || 0, oldDef.fee || 0.05); old.wage = Math.max(old.wage || 0, oldDef.wage || 0.01);
      old.marketSince = s.turn; old.marketSource = old.marketSource || 'free'; old.fromClub = old.fromClub || '前国字号主帅';
      if (!nat.coachMarket.some(function (c) { return c.coachId === old.coachId; })) nat.coachMarket.push(old);
    }
    nat.coachMarket = nat.coachMarket.filter(function (c) { return c.coachId !== candidateId; });
    const nc = coachFromCandidate(cand, false);
    nc.key = team; nc.isNational = true; nc.contractYears = 3; nc.contractUntilTurn = s.turn + 6; assignCoachAgency(nc);
    nat.coaches[team] = nc;
    if (team === 'senior' && s.tactics) s.tactics.senior = nc.style;
    if (!s.flags) s.flags = {};
    s.flags.tacticsChangedSenior = true;
    const fit = computeNtCoachFit(s, team, nc.style, nc);
    const ag = getCoachAgencyInfo(nc);
    const untilYear = periodInfo(s.turn + 6, 0).year;
    const histText = def.name + '换帅：' + nc.name + '（' + nc.origin + '，由' + (ag ? ag.name : '经纪公司') + '代理）接任主教练，主打「' + styleName(nc.style) + '」，签约 3 年至 ' + untilYear + ' 年' + (old && !old.interim ? '，原主帅' + old.name + '离任' : '');
    nat.coachHistory.unshift({ turn: s.turn, quarter: s.quarter || 0, team: team, text: histText, tone: 'pos' });
    if (nat.coachHistory.length > 20) nat.coachHistory.length = 20;
    addNews(s, { source: 'official', title: def.name + '官宣新帅：' + nc.name + '出任主教练，主打' + styleName(nc.style), summary: nc.name + '（' + nc.age + ' 岁，' + nc.origin + '，' + (nc.fromClub || '自由教练') + '）与足协签下 3 年合约（至 ' + untilYear + ' 年），由' + (ag ? ag.name : '经纪公司') + '全程对接，签字补偿金 ' + formatMoney(st.fee) + ', 年薪约 ' + formatMoney(round2(nc.wage * 2)) + '（含绩效条款）' + (st.severance > 0 ? '，前主帅解约金 ' + formatMoney(st.severance) : '') + '。主教练将按自己的足球理念主导' + def.name + '战术，适配度 ' + fit.fit + '%，战力加成 ' + (fit.bonus >= 0 ? '+' : '') + fit.bonus + '。', tone: 'pos', tag: '国家队' });
    const posts = generateInfluencerPosts(s, { kind: 'ntcoach', action: 'appoint', teamName: def.name, coachName: nc.name, style: nc.style, fit: fit.fit, bonus: fit.bonus, origin: nc.origin, agencyName: ag ? ag.name : '' });
    clampAll(s);
    const newAch = checkAchievements(s);
    return {
      ok: true, coach: nc, fit: fit.fit, bonus: fit.bonus, fee: st.fee, severance: st.severance, apCost: st.apCost, agency: ag, posts: posts,
      message: def.name + '新任主教练：' + nc.name + '（主打' + styleName(nc.style) + '，适配 ' + fit.fit + '% · 战力 ' + (fit.bonus >= 0 ? '+' : '') + fit.bonus + '，经纪公司：' + (ag ? ag.name : '—') + '）',
      newAchievements: newAch
    };
  }
  function dismissNationalCoach(s, team) {
    const st = getNationalCoachActionState(s, 'dismiss', team);
    if (!st.ok) return { ok: false, reason: st.reason };
    const nat = s.national, old = nat.coaches[team], def = NT_TEAM_MAP[team];
    const done = consumeDetail(s, 'national', 'ntcoach_' + team, { ap: 1, maxPerTurn: 2 });
    if (!done.ok) return { ok: false, reason: done.reason };
    s.funds = round2(s.funds - st.severance);
    const oldName = old.name;
    const sevNote = st.severanceNote || ('支付解约金 ' + formatMoney(st.severance));
    old.key = null; old.isNational = false; delete old.contractUntilTurn; delete old.contractYears;
    old.marketSince = s.turn; old.marketSource = old.marketSource || 'free'; old.fromClub = old.fromClub || '前国字号主帅';
    if (!nat.coachMarket.some(function (c) { return c.coachId === old.coachId; })) nat.coachMarket.push(old);
    const interim = makeNtInterimCoach(old, team);
    nat.coaches[team] = interim;
    if (team === 'senior' && s.tactics) s.tactics.senior = interim.style;
    const histText = def.name + '解雇主帅' + oldName + '（' + sevNote + '），由足协代理教练组临时带队（沿用原打法「' + styleName(interim.style) + '」）';
    nat.coachHistory.unshift({ turn: s.turn, quarter: s.quarter || 0, team: team, text: histText, tone: 'neu' });
    if (nat.coachHistory.length > 20) nat.coachHistory.length = 20;
    addNews(s, { source: 'pro', title: def.name + '解雇主帅' + oldName + '：代理教练组临时接管', summary: '足协与' + oldName + '解约：' + sevNote + '。在新帅到任前，' + def.name + '由代理教练组临时带队，训练与临场质量将有所下降；请尽快在国字号教练市场选聘正式主教练。', tone: 'neu', tag: '国家队' });
    const posts = generateInfluencerPosts(s, { kind: 'ntcoach', action: 'dismiss', teamName: def.name, coachName: old.name, style: interim.style });
    clampAll(s);
    const newAch = checkAchievements(s);
    return {
      ok: true, interim: interim, severance: st.severance, apCost: st.apCost, posts: posts,
      message: '已解雇' + def.name + '主帅' + old.name + '，由代理教练组临时带队；请尽快任命新主教练',
      newAchievements: newAch
    };
  }
  function coachFromCandidate(cand, interim) {
    const c = {
      key: cand.key || null, coachId: cand.coachId || cand.id || ('c_dyn_' + (cand.name || 'x')), name: cand.name, age: cand.age || 45,
      style: TACTICS[cand.style] ? cand.style : 'possession',
      secondaryStyle: TACTICS[cand.secondaryStyle] ? cand.secondaryStyle : TACTIC_ORDER.filter(function (k) { return k !== cand.style; })[0],
      attrs: clone(cand.attrs), note: cand.note || '', origin: cand.origin || '本土教练',
      fee: cand.fee != null ? cand.fee : 0.03, wage: cand.wage != null ? cand.wage : 0.01,
      interim: !!interim, level: 1
    };
    ['agencyId', 'marketSource', 'fromClub', 'isClubCoach', 'isOverseasCoach', 'isNational', 'isAlumniCoach', 'staff', 'marketSince', 'contractYears', 'contractUntilTurn'].forEach(function (k) { if (cand[k] != null) c[k] = cand[k]; });
    if (!c.staff) c.staff = { assistants: 3, gk: 1, fitness: 1, analyst: 1 };
    c.quality = coachOverall(c);
    c.license = coachLicense(c.quality);
    c.mastery = makeCoachMastery(c.style, c.secondaryStyle, c.quality);
    if (!c.interim) assignCoachAgency(c); else c.agencyId = null;
    return c;
  }
  function makeInterimCoach(prev, philosophy) {
    const style = TACTICS[philosophy] ? philosophy : (prev && prev.style) || 'possession';
    const secondary = TACTIC_ORDER.filter(function (k) { return k !== style; })[0];
    const c = {
      coachId: 'c_interim', name: '代理教练组', age: 40, style: style, secondaryStyle: secondary,
      attrs: { tactical: 34, youthDev: 36, communication: 38, fitness: 36, gk: 32 },
      staff: { assistants: 2, gk: 1, fitness: 1, analyst: 0 },
      note: '主帅空缺期间由足协青训部代理教练组带队，暂时按足协青训理念训练与比赛，等待正式主帅到任。',
      origin: '代理教练组', fee: 0, wage: 0.004, interim: true, level: 1
    };
    c.quality = coachOverall(c); c.license = coachLicense(c.quality); c.mastery = makeCoachMastery(style, secondary, c.quality);
    return c;
  }
  function genCoachName(s) {
    const used = {};
    Object.keys((s.youth && s.youth.coaches) || {}).forEach(function (k) { const c = s.youth.coaches[k]; if (c) used[c.name] = 1; });
    ((s.youth && s.youth.coachMarket) || []).forEach(function (c) { if (c) used[c.name] = 1; });
    for (let i = 0; i < 60; i++) {
      const nm = SURNAMES[randInt(s, 0, SURNAMES.length - 1)] + GIVEN[randInt(s, 0, GIVEN.length - 1)];
      if (!used[nm]) return nm;
    }
    return '教练' + (100 + randInt(s, 0, 899));
  }
  function ensureCoachMarket(s) {
    const y = s.youth; if (!y) return [];
    if (!Array.isArray(y.coachMarket)) y.coachMarket = [];
    if (!Array.isArray(y.coachHistory)) y.coachHistory = [];
    if (!y.philosophy || !TACTICS[y.philosophy]) y.philosophy = 'possession';
    if (!s.tactics) s.tactics = createEmptyTactics();
    s.tactics.philosophy = y.philosophy;
    Object.keys(y.coaches || {}).forEach(function (k) {
      const c = ensureCoachShape(y.coaches[k], k);
      if (c && !c.interim) {
        if (typeof c.contractYears !== 'number') c.contractYears = 2;
        if (typeof c.contractUntilTurn !== 'number') c.contractUntilTurn = (s.turn || 0) + Math.max(1, c.contractYears) * 2;
      }
    });
    const employed = {}; Object.keys(y.coaches || {}).forEach(function (k) { const c = y.coaches[k]; if (c && c.coachId) employed[c.coachId] = 1; });
    y.coachMarket = y.coachMarket.filter(function (c) { return c && c.coachId && !employed[c.coachId]; });
    return y.coachMarket;
  }
  function refreshCoachMarket(s, force) {
    const y = s.youth; if (!y) return;
    ensureCoachMarket(s);
    const employed = {}; Object.keys(y.coaches || {}).forEach(function (k) { const c = y.coaches[k]; if (c && c.coachId) employed[c.coachId] = 1; });
    const inMarket = {}; y.coachMarket.forEach(function (c) { inMarket[c.coachId] = 1; });
    const pool = COACH_CANDIDATES.filter(function (cd) { return !employed[cd.id] && !inMarket[cd.id]; });
    // 梯队教练市场候选池扩大到 16 人，方便在不同流派、预算与来源之间挑选；退役名宿教练也会占用/补充市场名额
    const marketSize = 16;
    while (y.coachMarket.length < marketSize && pool.length) {
      const idx = randInt(s, 0, pool.length - 1);
      const cd = pool.splice(idx, 1)[0];
      const nc = coachFromCandidate(cd, false);
      nc.marketSince = s.turn;
      y.coachMarket.push(nc);
      inMarket[nc.coachId] = 1;
    }
    let guard = 0;
    while (y.coachMarket.length < marketSize && guard++ < 20) {
      const st = TACTIC_ORDER[randInt(s, 0, TACTIC_ORDER.length - 1)];
      let sec = TACTIC_ORDER[randInt(s, 0, TACTIC_ORDER.length - 1)];
      if (sec === st) sec = TACTIC_ORDER[(TACTIC_ORDER.indexOf(st) + 2) % TACTIC_ORDER.length];
      const lv = randInt(s, 0, 10);
      const cand = {
        id: 'c_dyn_' + (y.coachSeq = (y.coachSeq || 0) + 1), name: genCoachName(s), age: randInt(s, 36, 56),
        origin: ['学院派', '基层名帅', '退役国脚', '留洋少帅'][randInt(s, 0, 3)], style: st, secondaryStyle: sec,
        attrs: {
          tactical: 46 + lv + randInt(s, -3, 3), youthDev: 46 + lv + randInt(s, -3, 3), communication: 46 + lv + randInt(s, -3, 3),
          fitness: 44 + lv + randInt(s, -3, 3), gk: 40 + lv + randInt(s, -3, 3)
        },
        fee: round3(0.006 + lv * 0.002), wage: round3(0.0015 + lv * 0.0003),
        note: '新近进入市场的' + styleName(st) + '流派教练，履历尚浅，但理念鲜明、薪酬务实。'
      };
      y.coachMarket.push(coachFromCandidate(cand, false));
    }
  }
  function computeGroupFitBonus(s, group, style, coach) {
    const pool = ((s.youth && s.youth.players) || []).filter(function (p) { return ageToGroup(p.age) === group; }).map(function (p) { return { style: p.style, player: p, weight: p.potential * 0.55 + p.ovr * 0.45 }; });
    let total = 0, comfortSum = 0;
    pool.forEach(function (p) { total += p.weight; comfortSum += p.weight * (p.player ? getStyleComfort(p.player, style) : (p.style === style ? 1 : 0.55)); });
    const fit = total > 0 ? comfortSum / total : 0;
    let mastery = 50;
    if (coach) mastery = coach.mastery ? (coach.mastery[style] || 0) : (style === coach.style ? 74 : style === coach.secondaryStyle ? 58 : 36);
    const coachTerm = clamp((mastery - 45) / 22, -1.8, 2.0);
    const bonus = clamp((fit - 0.42) * 7.5 + coachTerm, -2.5, 6.5);
    return { fit: round1(fit * 100), mastery: round1(mastery), bonus: round1(bonus), poolSize: pool.length };
  }
  function getYouthCoachOverview(s) {
    const y = s.youth; ensureCoachMarket(s);
    const philosophy = y.philosophy || 'possession';
    const coaches = AGE_GROUPS.map(function (g) {
      const c = y.coaches[g.key] || {};
      const ti = getTacticInfo(s, 'age:' + g.key);
      return { group: g, coach: c, tactic: ti, aligned: !!(c && !c.interim && c.style === philosophy), interim: !!c.interim, contract: c && !c.interim ? getCoachContractInfo(s, c, g.key) : null, severanceNote: c && !c.interim ? coachSeveranceNote(s, c, g.key) : '' };
    });
    const market = (y.coachMarket || []).map(function (c) {
      const tmp = coachFromCandidate(Object.assign({}, c, { id: c.coachId }), false);
      tmp.coachId = c.coachId;
      const align = tmp.style === philosophy;
      const fits = {};
      AGE_GROUPS.forEach(function (g) { fits[g.key] = computeGroupFitBonus(s, g.key, tmp.style, tmp); });
      return {
        id: c.coachId, coach: tmp, quality: tmp.quality, license: tmp.license, styleName: styleName(tmp.style), secondaryName: styleName(tmp.secondaryStyle),
        aligned: align, fits: fits, fee: tmp.fee, wage: tmp.wage, agency: getCoachAgencyInfo(tmp),
        isAlumni: !!(c.isAlumniCoach || (tmp.origin && tmp.origin.indexOf('退役名宿') >= 0))
      };
    });
    return {
      philosophy: philosophy, philosophyName: styleName(philosophy), philosophyDesc: TACTICS[philosophy].desc,
      coaches: coaches, market: market, history: (y.coachHistory || []).slice(0, 12)
    };
  }
  function getCoachActionState(s, kind, group, candidateId) {
    if (!AGE_GROUP_MAP[group]) return { ok: false, reason: '无效的年龄段' };
    const y = s.youth; if (!y) return { ok: false, reason: '青训体系尚未建立' };
    ensureCoachMarket(s);
    const cur = y.coaches[group];
    const dep = getActiveDepartment(s);
    if (dep && ['youth', 'national'].indexOf(dep.id) < 0) return { ok: false, reason: '你现在的职务是「' + dep.role + '」，梯队主教练任免不在你的职责范围内' };
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    let fee = 0, sev = 0, cand = null;
    if (kind === 'appoint') {
      cand = (y.coachMarket || []).filter(function (c) { return c.coachId === candidateId; })[0];
      if (!cand) reasons.push('该教练已不在市场中');
      else fee = cand.fee || 0;
      sev = cur && !cur.interim ? getCoachSeverance(s, cur, group) : 0;
    } else if (kind === 'dismiss') {
      if (!cur) reasons.push('该年龄段没有主教练');
      else if (cur.interim) reasons.push('当前已是代理教练组，无需再解雇');
      sev = getCoachSeverance(s, cur, group);
    } else return { ok: false, reason: '未知操作' };
    const detail = getDetailState(s, 'youth', 'coach_' + group, { ap: 1, maxPerTurn: 2 });
    if (!detail.ok) reasons.push(detail.reason);
    const totalCost = round3(fee + sev);
    if (kind === 'appoint' && s.funds < totalCost) reasons.push('资金不足（需要 ' + formatMoney(totalCost) + '）');
    if (kind === 'dismiss' && s.funds < sev) reasons.push('资金不足（需要 ' + formatMoney(sev) + ' 解约金）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), kind: kind, group: group, candidate: cand, fee: fee, severance: sev, cost: totalCost, apCost: detail.apCost, detail: detail, severanceNote: cur && !cur.interim ? coachSeveranceNote(s, cur, group) : '' };
  }
  function appointAgeCoach(s, group, candidateId) {
    const st = getCoachActionState(s, 'appoint', group, candidateId);
    if (!st.ok) return { ok: false, reason: st.reason };
    const y = s.youth, cand = st.candidate, old = y.coaches[group];
    const done = consumeDetail(s, 'youth', 'coach_' + group, { ap: 1, maxPerTurn: 2 });
    if (!done.ok) return { ok: false, reason: done.reason };
    s.funds = round2(s.funds - st.cost);
    // 旧帅返回市场（代理教练组直接解散）
    if (old && !old.interim) {
      const back = coachFromCandidate(old, false);
      back.key = null; back.marketSince = s.turn; delete back.contractUntilTurn; delete back.contractYears;
      if (!y.coachMarket.some(function (c) { return c.coachId === back.coachId; })) y.coachMarket.push(back);
    }
    y.coachMarket = y.coachMarket.filter(function (c) { return c.coachId !== candidateId; });
    const nc = coachFromCandidate(cand, false);
    nc.key = group; nc.contractYears = 2; nc.contractUntilTurn = s.turn + 4;
    y.coaches[group] = nc;
    s.tactics.age[group] = nc.style;
    if (s.tactics) s.tactics.philosophy = y.philosophy;
    if (!s.flags) s.flags = {};
    s.flags.tacticsChangedAge = true;
    const fit = computeGroupFitBonus(s, group, nc.style, nc);
    const aligned = nc.style === y.philosophy;
    const gName = AGE_GROUP_MAP[group].name;
    const untilYear = periodInfo(s.turn + 4, 0).year;
    const histText = gName + '换帅：' + nc.name + '（' + nc.origin + '）接任主教练，主打「' + styleName(nc.style) + '」，签约 2 年至 ' + untilYear + ' 年' + (old && !old.interim ? '，原主帅' + old.name + '离任' : '');
    y.coachHistory.unshift({ turn: s.turn, quarter: s.quarter || 0, group: group, text: histText, tone: aligned ? 'pos' : 'neu' });
    if (y.coachHistory.length > 20) y.coachHistory.length = 20;
    addNews(s, { source: aligned ? 'official' : 'pro', title: gName + '梯队换帅：' + nc.name + '出任主教练，主打' + styleName(nc.style), summary: nc.name + '（' + nc.age + ' 岁，' + nc.origin + '，' + nc.license + '）与足协签下 2 年合约（至 ' + untilYear + ' 年），签字补偿金 ' + formatMoney(st.fee) + ', 半年薪资 ' + formatMoney(nc.wage) + (st.severance > 0 ? '，前主帅解约金 ' + formatMoney(st.severance) : '') + '。' + (aligned ? '他的足球理念与足协青训理念一致，教练组与足协沟通顺畅。' : '他的理念与足协现行青训理念（' + styleName(y.philosophy) + '）不同，但主教练将按自己的理念带队；适配度 ' + fit.fit + '%，战力加成 ' + (fit.bonus >= 0 ? '+' : '') + fit.bonus + '。') , tone: aligned ? 'pos' : 'neu', tag: '青训' });
    const posts = generateInfluencerPosts(s, { kind: 'coach', action: 'appoint', group: group, coachName: nc.name, style: nc.style, aligned: aligned, fit: fit.fit, bonus: fit.bonus, origin: nc.origin });
    clampAll(s);
    const newAch = checkAchievements(s);
    return {
      ok: true, coach: nc, fit: fit.fit, bonus: fit.bonus, aligned: aligned, fee: st.fee, severance: st.severance, apCost: st.apCost, posts: posts,
      message: gName + '新任主教练：' + nc.name + '（主打' + styleName(nc.style) + '，与该批球员适配 ' + fit.fit + '% · 战力 ' + (fit.bonus >= 0 ? '+' : '') + fit.bonus + '）' + (aligned ? '，与足协理念一致' : '，与足协理念不同'),
      newAchievements: newAch
    };
  }
  function dismissAgeCoach(s, group) {
    const st = getCoachActionState(s, 'dismiss', group);
    if (!st.ok) return { ok: false, reason: st.reason };
    const y = s.youth, old = y.coaches[group];
    const done = consumeDetail(s, 'youth', 'coach_' + group, { ap: 1, maxPerTurn: 2 });
    if (!done.ok) return { ok: false, reason: done.reason };
    s.funds = round2(s.funds - st.severance);
    const oldName = old.name;
    const sevNote = st.severanceNote || ('支付解约金 ' + formatMoney(st.severance));
    const back = coachFromCandidate(old, false);
    back.key = null; back.marketSince = s.turn; delete back.contractUntilTurn; delete back.contractYears;
    if (!y.coachMarket.some(function (c) { return c.coachId === back.coachId; })) y.coachMarket.push(back);
    const interim = makeInterimCoach(old, y.philosophy);
    interim.key = group;
    y.coaches[group] = interim;
    s.tactics.age[group] = interim.style;
    if (!s.flags) s.flags = {};
    s.flags.tacticsChangedAge = true;
    const gName = AGE_GROUP_MAP[group].name;
    const histText = gName + '解雇主帅' + oldName + '（' + sevNote + '），由代理教练组暂按足协理念「' + styleName(y.philosophy) + '」带队';
    y.coachHistory.unshift({ turn: s.turn, quarter: s.quarter || 0, group: group, text: histText, tone: 'neu' });
    if (y.coachHistory.length > 20) y.coachHistory.length = 20;
    addNews(s, { source: 'pro', title: gName + '梯队解雇主帅' + oldName + '：代理教练组暂按足协理念带队', summary: '足协与' + oldName + '解约：' + sevNote + '。在新帅到任前，' + gName + '由代理教练组带队，训练与比赛暂时回到足协青训理念「' + styleName(y.philosophy) + '」，整体训练质量将有所下降。', tone: 'neu', tag: '青训' });
    const posts = generateInfluencerPosts(s, { kind: 'coach', action: 'dismiss', group: group, coachName: old.name, style: old.style, philosophy: y.philosophy });
    clampAll(s);
    const newAch = checkAchievements(s);
    return {
      ok: true, interim: interim, severance: st.severance, apCost: st.apCost, posts: posts,
      message: '已解雇' + gName + '主帅' + old.name + '，代理教练组暂按足协理念「' + styleName(y.philosophy) + '」带队；请尽快任命新主教练',
      newAchievements: newAch
    };
  }
  /* ---------- 主教练续约与合同到期 ---------- */
  function getNationalCoachRenewState(s, team, years) {
    years = years || 2;
    if (!NT_TEAM_MAP[team]) return { ok: false, reason: '无效的国字号球队' };
    ensureNationalCoaches(s);
    const cur = s.national.coaches[team];
    const reasons = [];
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'national') return { ok: false, reason: '你现在的职务是「' + dep.role + '」，国字号主教练续约不在你的职责范围内' };
    if (s.gameOver) reasons.push('任期已经结束');
    if (!cur || cur.interim) reasons.push('当前由代理教练组带队，请先选聘正式主教练');
    const detail = getDetailState(s, 'national', 'ntcoach_' + team, { ap: 1, maxPerTurn: 2 });
    if (!detail.ok) reasons.push(detail.reason);
    const info = cur && !cur.interim ? getCoachContractInfo(s, cur, team) : null;
    const cost = info ? round3(Math.max(0.002, (cur.wage || 0.01) * 0.5)) : 0;
    if (s.funds < cost) reasons.push('资金不足（需要 ' + formatMoney(cost) + ' 续约手续费）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), team: team, years: years, cost: cost, apCost: detail.apCost, detail: detail, contract: info };
  }
  function renewNationalCoach(s, team, years) {
    years = years || 2;
    const st = getNationalCoachRenewState(s, team, years);
    if (!st.ok) return { ok: false, reason: st.reason };
    const done = consumeDetail(s, 'national', 'ntcoach_' + team, { ap: 1, maxPerTurn: 2 });
    if (!done.ok) return { ok: false, reason: done.reason };
    const cur = s.national.coaches[team], def = NT_TEAM_MAP[team];
    s.funds = round2(s.funds - st.cost);
    const baseUntil = Math.max(typeof cur.contractUntilTurn === 'number' ? cur.contractUntilTurn : s.turn, s.turn);
    cur.contractUntilTurn = baseUntil + years * 2;
    cur.contractYears = round1((cur.contractUntilTurn - s.turn) / 2);
    const untilYear = periodInfo(cur.contractUntilTurn, 0).year;
    const ag = getCoachAgencyInfo(cur);
    addNews(s, { source: 'official', title: def.name + '与' + cur.name + '完成续约：新合同至 ' + untilYear + ' 年', summary: '足协与' + cur.name + '续约 ' + years + ' 年，由' + (ag ? ag.name : '经纪公司') + '全程对接，续约手续费 ' + formatMoney(st.cost) + '；合同中继续保留成绩考核与绩效解约条款。', tone: 'pos', tag: '国家队' });
    clampAll(s);
    const newAch = checkAchievements(s);
    return { ok: true, message: def.name + '主帅' + cur.name + '续约 ' + years + ' 年（至 ' + untilYear + ' 年），续约手续费 ' + formatMoney(st.cost), apCost: st.apCost, newAchievements: newAch };
  }
  function getAgeCoachRenewState(s, group, years) {
    years = years || 2;
    if (!AGE_GROUP_MAP[group]) return { ok: false, reason: '无效的年龄段' };
    const y = s.youth; if (!y) return { ok: false, reason: '青训体系尚未建立' };
    ensureCoachMarket(s);
    const cur = y.coaches[group];
    const reasons = [];
    const dep = getActiveDepartment(s);
    if (dep && ['youth', 'national'].indexOf(dep.id) < 0) return { ok: false, reason: '你现在的职务是「' + dep.role + '」，梯队主教练续约不在你的职责范围内' };
    if (s.gameOver) reasons.push('任期已经结束');
    if (!cur || cur.interim) reasons.push('当前由代理教练组带队，请先选聘正式主教练');
    const detail = getDetailState(s, 'youth', 'coach_' + group, { ap: 1, maxPerTurn: 2 });
    if (!detail.ok) reasons.push(detail.reason);
    const info = cur && !cur.interim ? getCoachContractInfo(s, cur, group) : null;
    const cost = info ? round3(Math.max(0.001, (cur.wage || 0.006) * 0.5)) : 0;
    if (s.funds < cost) reasons.push('资金不足（需要 ' + formatMoney(cost) + ' 续约手续费）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), group: group, years: years, cost: cost, apCost: detail.apCost, detail: detail, contract: info };
  }
  function renewAgeCoach(s, group, years) {
    years = years || 2;
    const st = getAgeCoachRenewState(s, group, years);
    if (!st.ok) return { ok: false, reason: st.reason };
    const done = consumeDetail(s, 'youth', 'coach_' + group, { ap: 1, maxPerTurn: 2 });
    if (!done.ok) return { ok: false, reason: done.reason };
    const y = s.youth, cur = y.coaches[group], gName = AGE_GROUP_MAP[group].name;
    s.funds = round2(s.funds - st.cost);
    const baseUntil = Math.max(typeof cur.contractUntilTurn === 'number' ? cur.contractUntilTurn : s.turn, s.turn);
    cur.contractUntilTurn = baseUntil + years * 2;
    cur.contractYears = round1((cur.contractUntilTurn - s.turn) / 2);
    const untilYear = periodInfo(cur.contractUntilTurn, 0).year;
    const ag = getCoachAgencyInfo(cur);
    addNews(s, { source: 'official', title: gName + '与' + cur.name + '完成续约：新合同至 ' + untilYear + ' 年', summary: '足协与' + cur.name + '续约 ' + years + ' 年，由' + (ag ? ag.name : '经纪公司') + '对接，续约手续费 ' + formatMoney(st.cost) + '；合同中继续保留成绩考核与绩效解约条款。', tone: 'pos', tag: '青训' });
    clampAll(s);
    const newAch = checkAchievements(s);
    return { ok: true, message: gName + '主帅' + cur.name + '续约 ' + years + ' 年（至 ' + untilYear + ' 年），续约手续费 ' + formatMoney(st.cost), apCost: st.apCost, newAchievements: newAch };
  }
  function processCoachContractsAtHalf(s, nextTurn) {
    const notes = [];
    if (!s.flags) s.flags = {};
    if (!s.flags.coachContractWarn) s.flags.coachContractWarn = {};
    const warnOnce = function (key, title, summary) {
      if (s.flags.coachContractWarn[key]) return;
      s.flags.coachContractWarn[key] = true;
      addNews(s, { source: 'official', title: title, summary: summary, tone: 'neu', tag: '国家队' });
    };
    const nat = ensureNationalCoaches(s);
    NT_TEAMS.forEach(function (t) {
      const c = nat.coaches[t.key];
      if (!c || c.interim || typeof c.contractUntilTurn !== 'number') return;
      if (nextTurn === c.contractUntilTurn - 1) {
        warnOnce('nt_' + t.key + '_' + c.coachId, t.name + '主帅' + c.name + '合同还剩半年', t.name + '与' + c.name + '的合同将在本阶段结束后到期，请前往国家队页或教练市场决定是否续约；到期未续约将以自由身离任、无需支付违约金。');
      }
      if (nextTurn < c.contractUntilTurn) return;
      const oldName = c.name;
      const nowTurn = s.turn;
      c.key = null; c.isNational = false; delete c.contractUntilTurn; delete c.contractYears;
      c.marketSince = nowTurn; c.marketSource = 'free'; c.fromClub = c.fromClub || '前国字号主帅';
      if (!nat.coachMarket.some(function (x) { return x.coachId === c.coachId; })) nat.coachMarket.push(c);
      const interim = makeNtInterimCoach(c, t.key);
      nat.coaches[t.key] = interim;
      if (t.key === 'senior' && s.tactics) s.tactics.senior = interim.style;
      const txt = t.name + '主帅' + oldName + '合同到期未续约，自由身离任（无需支付违约金），已进入教练市场；暂由代理教练组带队。';
      if (!Array.isArray(nat.coachHistory)) nat.coachHistory = [];
      nat.coachHistory.unshift({ turn: nowTurn, quarter: 1, team: t.key, text: txt, tone: 'neu' });
      if (nat.coachHistory.length > 20) nat.coachHistory.length = 20;
      addNews(s, { source: 'official', title: t.name + '主帅' + oldName + '合同到期离任', summary: '双方未在合同到期前完成续约，' + oldName + '以自由身离任并进入教练市场，足协无需支付违约金。' + t.name + '暂由足协代理教练组带队，可尽快在教练市场选聘或重新签回。', tone: 'neu', tag: '国家队' });
      notes.push(txt);
    });
    const y = s.youth;
    if (y && y.coaches) {
      AGE_GROUPS.forEach(function (g) {
        const c = y.coaches[g.key];
        if (!c || c.interim || typeof c.contractUntilTurn !== 'number') return;
        if (nextTurn === c.contractUntilTurn - 1) {
          warnOnce('age_' + g.key + '_' + c.coachId, g.name + '主帅' + c.name + '合同还剩半年', g.name + '主帅' + c.name + '的合同将在本阶段结束后到期，请前往青训与体教页或教练市场决定是否续约；到期未续约将以自由身离任、无需支付违约金。');
        }
        if (nextTurn < c.contractUntilTurn) return;
        const oldName = c.name;
        const nowTurn = s.turn;
        const back = coachFromCandidate(c, false);
        back.key = null; back.marketSince = nowTurn; delete back.contractUntilTurn; delete back.contractYears;
        if (!y.coachMarket.some(function (x) { return x.coachId === back.coachId; })) y.coachMarket.push(back);
        const interim = makeInterimCoach(c, y.philosophy);
        interim.key = g.key;
        y.coaches[g.key] = interim;
        if (s.tactics && s.tactics.age) s.tactics.age[g.key] = interim.style;
        const txt = g.name + '主帅' + oldName + '合同到期未续约，自由身离任（无需支付违约金）；代理教练组暂按足协理念「' + styleName(y.philosophy) + '」带队。';
        if (!Array.isArray(y.coachHistory)) y.coachHistory = [];
        y.coachHistory.unshift({ turn: nowTurn, quarter: 1, group: g.key, text: txt, tone: 'neu' });
        if (y.coachHistory.length > 20) y.coachHistory.length = 20;
        addNews(s, { source: 'pro', title: g.name + '主帅' + oldName + '合同到期离任', summary: '双方未完成续约，' + oldName + '以自由身回到教练市场。' + g.name + '暂由足协代理教练组带队，等待新帅到任或重新签回。', tone: 'neu', tag: '青训' });
        notes.push(txt);
      });
    }
    return notes;
  }
  function setYouthPhilosophy(s, style) {
    if (!TACTICS[style]) return { ok: false, reason: '无效的足球理念' };
    const dep = getActiveDepartment(s);
    if (dep && ['youth', 'national'].indexOf(dep.id) < 0) return { ok: false, reason: '你现在的职务是「' + dep.role + '」，青训理念不在你的职责范围内' };
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    const y = s.youth; ensureCoachMarket(s);
    // 足协主席调整青训理念时，同步调整中国足球技术体系风格（国家队方向）
    if (!dep) {
      const r = setTechDirection(s, style);
      if (!r.ok) return r;
      const alignedCount = Object.keys(y.coaches || {}).filter(function (k) { const c = y.coaches[k]; return c && !c.interim && c.style === style; }).length;
      if (!r.changed) return { ok: true, changed: false, message: '足协青训理念保持「' + styleName(style) + '」', alignedCount: alignedCount };
      const posts = generateInfluencerPosts(s, { kind: 'philosophy', style: style, alignedCount: alignedCount });
      clampAll(s);
      return { ok: true, changed: true, message: '足协青训理念已调整为「' + styleName(style) + '」：' + alignedCount + ' / 6 位年龄段主帅与理念一致', alignedCount: alignedCount, posts: posts };
    }
    const old = y.philosophy;
    if (old === style) return { ok: true, changed: false, message: '足协青训理念保持「' + styleName(style) + '」' };
    const stamp = s.turn + ':' + (s.quarter || 0);
    if (s.flags.philosophyStamp === stamp) return { ok: false, reason: '本季度已调整过青训理念，请下季度再议' };
    s.flags.philosophyStamp = stamp;
    y.philosophy = style;
    if (s.tactics) s.tactics.philosophy = style;
    // 代理教练组追随你分管的青训理念；正式主帅仍按其个人理念带队
    Object.keys(y.coaches || {}).forEach(function (k) {
      const c = y.coaches[k];
      if (c && c.interim) {
        const ni = makeInterimCoach(c, style); ni.key = k;
        y.coaches[k] = ni;
        s.tactics.age[k] = style;
      }
    });
    if (!s.flags) s.flags = {};
    s.flags.tacticsChangedAge = true;
    y.coachHistory.unshift({ turn: s.turn, quarter: s.quarter || 0, group: null, text: '你分管的青训理念调整为「' + styleName(style) + '」', tone: 'neu' });
    if (y.coachHistory.length > 20) y.coachHistory.length = 20;
    const alignedCount = Object.keys(y.coaches || {}).filter(function (k) { const c = y.coaches[k]; return c && !c.interim && c.style === style; }).length;
    addNews(s, { source: 'official', title: dep.name + '调整青训理念：' + styleName(style), summary: dep.role + '在职责范围内将青训大纲理念调整为「' + styleName(style) + '」。目前六个年龄段主帅中有 ' + alignedCount + ' 位与此理念一致；国家队技术体系方向由足协主席或技术部另行确定，代理主席与其他派系未必与你是同一种足球风格。', tone: 'pos', tag: '青训' });
    const posts = generateInfluencerPosts(s, { kind: 'philosophy', style: style, alignedCount: alignedCount });
    clampAll(s);
    return { ok: true, changed: true, message: '青训理念已调整为「' + styleName(style) + '」：' + alignedCount + ' / 6 位年龄段主帅与理念一致（仅作用于你分管的青训领域）', alignedCount: alignedCount, posts: posts };
  }
  function setAgeStyle(s, group, style) {
    if (!AGE_GROUP_MAP[group] || !TACTICS[style]) return { ok: false, reason: '无效的年龄段或战术风格' };
    const dep = getActiveDepartment(s);
    if (dep && ['youth', 'national'].indexOf(dep.id) < 0) return { ok: false, reason: '你现在的职务是「' + dep.role + '」，青少年梯队事务不在你的职责范围内' };
    if (!s.tactics) s.tactics = createEmptyTactics();
    const coach = s.youth && s.youth.coaches ? s.youth.coaches[group] : null;
    if (coach && !coach.interim) {
      if (coach.style === style) return { ok: true, changed: false, message: AGE_GROUP_MAP[group].name + '由主教练' + coach.name + '主导，主打「' + styleName(style) + '」' };
      return { ok: false, reason: '梯队战术由主教练主导：' + AGE_GROUP_MAP[group].name + '主帅' + coach.name + '坚持「' + styleName(coach.style) + '」。足协不能直接改战术；请到教练市场任命理念相符的主帅，或先解雇主帅。' };
    }
    // 代理教练组期间，足协可以临时决定打法，同时更新青训理念
    const res = setYouthPhilosophy(s, style);
    if (!res.ok) return res;
    s.tactics.age[group] = style;
    return { ok: true, changed: true, message: '代理教练组带队期间，' + AGE_GROUP_MAP[group].name + '暂按足协理念「' + styleName(style) + '」训练与比赛' };
  }
  function pickDefaultStyle(s, groupKey, coach) {
    const sc = getStyleCounts(s, groupKey);
    let bestStyle = 'possession', bestVal = -1e9;
    TACTIC_ORDER.forEach(function (k) {
      const c = sc.counts[k];
      const share = sc.total > 0 ? c.count / sc.total : 0;
      const mastery = coach ? getCoachMastery(coach, k) : 50;
      const val = share * 20 + (c.avg || 0) * 0.06 + clamp((mastery - 45) / 22, -1.8, 2.0) * 2.2;
      if (val > bestVal) { bestVal = val; bestStyle = k; }
    });
    return bestStyle;
  }
  function applyDefaultAgeTactics(s) {
    if (!s.tactics) s.tactics = createEmptyTactics();
    const counts = {};
    AGE_GROUPS.forEach(function (g) {
      const coach = s.youth && s.youth.coaches ? s.youth.coaches[g.key] : null;
      // 主教练主导：梯队默认打法就是主帅的理念
      s.tactics.age[g.key] = coach && TACTICS[coach.style] ? coach.style : pickDefaultStyle(s, g.key, coach);
      if (coach) counts[coach.style] = (counts[coach.style] || 0) + 1;
    });
    if (s.youth) {
      let best = 'possession', bestN = -1;
      Object.keys(counts).forEach(function (k) { if (counts[k] > bestN) { bestN = counts[k]; best = k; } });
      if (!s.youth.philosophy || !TACTICS[s.youth.philosophy]) s.youth.philosophy = best;
      s.tactics.philosophy = s.youth.philosophy;
    }
  }
  function applyDefaultSeniorTactic(s) {
    if (!s.tactics) s.tactics = createEmptyTactics();
    const sc = getStyleCounts(s, 'senior');
    let bestStyle = 'possession', bestVal = -1;
    TACTIC_ORDER.forEach(function (k) {
      const c = sc.counts[k];
      const val = c.count * (c.avg || 0);
      if (val > bestVal) { bestVal = val; bestStyle = k; }
    });
    s.tactics.senior = bestStyle;
  }
  function setSeniorStyle(s, style) {
    if (!TACTICS[style]) return { ok: false, reason: '无效的战术风格' };
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'national') return { ok: false, reason: '你现在的职务是「' + dep.role + '」，国家队事务由现任主席与技术部负责' };
    if (!s.tactics) s.tactics = createEmptyTactics();
    ensureNationalCoaches(s);
    const nc = s.national.coaches.senior;
    if (nc && !nc.interim) {
      if (nc.style === style) return { ok: true, changed: false, message: '男足国家队由主教练' + nc.name + '主导，主打「' + styleName(style) + '」' };
      return { ok: false, reason: '国家队战术由主教练主导：主帅' + nc.name + '坚持「' + styleName(nc.style) + '」。足协不能直接改战术；请到国字号教练市场任命理念相符的主帅，或先解雇主帅。' };
    }
    const old = s.tactics.senior;
    s.tactics.senior = style;
    if (nc && nc.interim) {
      const ni = makeNtInterimCoach(nc, 'senior'); ni.style = style; ni.mastery = makeCoachMastery(style, ni.secondaryStyle, ni.quality);
      s.national.coaches.senior = ni;
    }
    if (!s.flags) s.flags = {};
    s.flags.tacticsChangedSenior = true;
    const tdSync = ensureTechDirection(s);
    if (tdSync.direction !== style) {
      const oldD = tdSync.direction;
      tdSync.direction = style; tdSync.source = dep ? 'national' : 'player'; tdSync.changedTurn = s.turn || 0;
      tdSync.history.unshift({ turn: s.turn || 0, year: currentPeriod(s).year, from: oldD, to: style, source: tdSync.source, actor: dep ? dep.role : '足协主席', text: (dep ? dep.role : '足协主席') + '：国家队代理期打法调整为「' + styleName(style) + '」，技术体系方向同步调整' });
      if (tdSync.history.length > 20) tdSync.history.length = 20;
    }
    return { ok: true, changed: old !== style, message: '代理教练组带队期间，国家队暂按「' + styleName(style) + '」组织比赛，中国足球技术体系方向同步为「' + styleName(style) + '」' };
  }

  /* ---------- 前任遗产：前几任政策、战绩与体制惯性的延续影响 ---------- */
  function ensureLegacyReformsState(s) {
    if (!s.legacyReforms || !Array.isArray(s.legacyReforms)) {
      s.legacyReforms = (D.LEGACY_REFORMS || []).map(function (def) { return { id: def.id, resolved: false, resolvedTurn: null }; });
    }
    return s.legacyReforms;
  }
  function applyLegacyReforms(s) {
    const defs = D.LEGACY_REFORMS || [];
    s.legacyReforms = defs.map(function (def) { return { id: def.id, resolved: false, resolvedTurn: null }; });
    defs.forEach(function (def) {
      Object.keys(def.initial || {}).forEach(function (k) {
        const v = def.initial[k];
        if (typeof v !== 'number') return;
        if (k === 'funds') s.funds = round1((s.funds || 0) + v);
        else if (k === 'political') s.political = clamp((s.political || 0) + v, 0, 100);
        else if (s.metrics && typeof s.metrics[k] === 'number') {
          const b = FX_BOUNDS[k] || [0, 100];
          s.metrics[k] = clamp(s.metrics[k] + v, b[0], b[1]);
        } else if (s.factions && typeof s.factions[k] === 'number') s.factions[k] = clamp(s.factions[k] + v, 0, 100);
      });
    });
  }
  function checkLegacyReforms(s) {
    const defs = D.LEGACY_REFORMS || [];
    const st = ensureLegacyReformsState(s);
    const resolvedNow = [];
    defs.forEach(function (def) {
      const row = st.filter(function (x) { return x.id === def.id; })[0];
      if (!row || row.resolved || !def.resolvePolicy) return;
      if (policyLevel(s, def.resolvePolicy) >= (def.resolveLevel || 1)) {
        row.resolved = true; row.resolvedTurn = s.turn;
        resolvedNow.push(def);
      }
    });
    resolvedNow.forEach(function (def) {
      s.political = clamp(round1((s.political || 0) + 0.5), 0, 100);
      addNews(s, { source: 'official', title: '历史遗留化解：' + def.title, summary: def.resolveText, tone: 'pos', tag: '改革' });
    });
    return resolvedNow;
  }
  function getLegacyReformsOverview(s) {
    ensureLegacyReformsState(s);
    return (D.LEGACY_REFORMS || []).map(function (def) {
      const row = s.legacyReforms.filter(function (x) { return x.id === def.id; })[0] || { resolved: false };
      const pol = def.resolvePolicy ? POLICY_MAP[def.resolvePolicy] : null;
      return {
        id: def.id, category: def.category, era: def.era, glyph: def.glyph, title: def.title, desc: def.desc,
        initial: def.initial || {}, resolved: !!row.resolved, resolvedTurn: row.resolvedTurn,
        resolvePolicy: def.resolvePolicy, resolvePolicyName: pol ? pol.name : '', resolveLevel: def.resolveLevel || 1,
        currentLevel: def.resolvePolicy ? policyLevel(s, def.resolvePolicy) : 0,
        resolveText: def.resolveText || ''
      };
    });
  }

  function createInitialState(difficulty, profileInput) {
    const diff = D.DIFFICULTIES[difficulty] || D.DIFFICULTIES.standard;
    const prof = normalizeProfile(profileInput);
    const seed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 20260611;
    const s = {
      version: 1, rngState: seed, difficulty: diff.id, profile: prof, policyPlans: {},
      turn: 0, quarter: 0, term: 1, year: 2026, half: 0, ap: 5, maxAp: 5,
      funds: diff.funds, political: diff.political, risk: diff.risk,
      metrics: clone(D.INITIAL_METRICS), factions: clone(diff.factions),
      policies: {}, clubs: createInitialClubs(), players: createInitialPlayers(),
      cities: [], city: createEmptyCity(), retiredPlayers: [],
      league: { season: 2026, history: [], scorers: {} },
      events: { pending: [], scheduled: [], seen: {}, log: [] },
      news: [], newsSeq: 0, watchlist: [],
      national: { results: [], lastResults: [], wcq: createEmptyWcq(), overseasCount: 8, youthPending: { u17_wc: false, u20_wc: false }, coaches: createInitialNationalCoaches(), coachMarket: [], coachHistory: [], coachSeq: 0, releaseTilt: 0, releaseHistory: [] },
      achievements: [], flags: {
        actionUsage: {}, actionsDone: {}, corruptionUsage: {}, categoryUsage: {}, categoryApUsed: {},
        wcQualified: {}, asianCupBest: 0, youthWorldCount: 0, womenWorldCupBest: 0, womenAsiaBest: 0,
        wc2030: false, wc2034: false, investigationDue: false, forcedOut: null, reelected: false, coachMoneyNormalized: true
      },
      history: [], reports: [], termEvaluations: [], lastEvaluation: null, lastReport: null, gameOver: null,
      mediaPressure: [], pressureLog: [], influencers: { posts: [], heat: 42, lastTurn: -1, totalPosts: 0, positive: 0, negative: 0 },
      createdAt: Date.now()
    };
    s.career = createCareerState(s);
    s.tactics = createEmptyTactics();
    s.overseas = createOverseasState();
    s.domestic = createDomesticState();
    ensureLocalFAs(s);
    ensureTechDirection(s);
    s.youth = createYouthState(s);
    // 各年龄段默认风格由主教练主导；再补充教练市场与默认青训理念
    applyDefaultAgeTactics(s);
    const tdInit = ensureTechDirection(s);
    s.youth.philosophy = tdInit.direction;
    if (s.tactics) s.tactics.philosophy = tdInit.direction;
    ensureCoachMarket(s);
    refreshCoachMarket(s);
    // 国字号主帅走马上任：国家队主打打法由男足主教练主导
    ensureNationalCoaches(s);
    if (s.national.coaches.senior) s.tactics.senior = s.national.coaches.senior.style;
    s.national.overseasCount = getOverseasCount(s);
    s.agents = { history: [], lastReport: null, switches: 0 };
    ensureAgentsState(s);
    s.fans = createFansState(s);
    s.finance = { lastGrant: null };
    ensureCorruptionState(s);
    ensureInfluencers(s);
    s.enterprises = createEnterprisesState(s);
    ensureP0States(s);
    // 玩家姓名与发展倾向：对应方向派系开局 +8 / +4
    s.profile = prof;
    if (prof.primary && s.factions[prof.primary] != null) s.factions[prof.primary] = clamp((s.factions[prof.primary] || 50) + 8, 0, 100);
    if (prof.secondary && prof.secondary !== prof.primary && s.factions[prof.secondary] != null) s.factions[prof.secondary] = clamp((s.factions[prof.secondary] || 50) + 4, 0, 100);
    ensurePolicyPlans(s);
    applyLegacyReforms(s);
    addNews(s, { source: 'pro', title: '新主席接过的“前任遗产”：青训、联赛、技战术、赞助商与国家队的旧账', summary: '校园足球特色校重挂牌轻训练、U23 政策留下的年龄断层、青训补偿多年拖欠、金元债务与欠薪、中性名与限薪之后的招商寒冬、技战术路线反复摇摆、赞助商合同纠纷、国家队大赛成绩低迷——这些不是新主席造成的，却都要在新任期里面对。', tone: 'neu', tag: '深度' });
    addNews(s, { source: 'official', title: '中国足协完成换届，新任主席' + prof.name + '提出“青训为本、联赛为基、清廉为底”', summary: '新任主席' + prof.name + '在就职讲话中承诺：尊重足球规律，重建联赛信用，让更多孩子回到操场。', tone: 'pos', tag: '时政' });
    addNews(s, { source: 'official', title: '新任主席' + prof.name + '亮出发展倾向：' + directionName(prof.primary) + '（主）· ' + (prof.secondary ? directionName(prof.secondary) : '—') + '（次）', summary: '新任主席' + prof.name + '明确提出以「' + directionName(prof.primary) + '」为主方向、兼顾「' + (prof.secondary ? directionName(prof.secondary) : '—') + '」。足协内部派系按发展方向重新整合为：' + (D.DIRECTIONS || []).map(function (d) { return d.title; }).join('、') + '。', tone: 'pos', tag: '时政' });
    addNews(s, { source: 'pro', title: '深度｜中国足球的十年之问：为什么我们的孩子不踢球了？', summary: '从体校萎缩到校园足球“有场无赛”，从金元泡沫到俱乐部欠薪——新主席接手的是一套需要重装的系统。', tone: 'neu', tag: '深度' });
    addNews(s, { source: 'self', title: '新主席上任，球迷最关心的还是那三件事：别折腾、别欠薪、别再输给越南', summary: '评论区高赞留言：“我们不指望一夜进世界杯，只希望别再推倒重来。”', tone: 'neu', tag: '热议' });
    s.history.push(makeSnapshot(s, '就任', -1));
    generateEventsForTurn(s);
    return s;
  }

  function makeSnapshot(s, label, turn, quarter) {
    const p = periodInfo(Math.max(0, turn), quarter || 0);
    const primary = getPrimaryCity(s);
    return {
      label: label, turn: turn, quarter: quarter || 0, year: p.year, half: p.half,
      metrics: clone(s.metrics), funds: round1(s.funds), political: round1(s.political), risk: round1(s.risk),
      factions: clone(s.factions), cityPhase: getMaxCityPhase(s), cityCount: getCityList(s).length,
      cityQuality: primary ? round1(primary.quality) : 0, cityBrand: round1(getEffBrand(s)),
      cityRates: getCityRates(s), fifaRank: getFifaRank(s), asiaRank: getAsiaRank(s)
    };
  }

  /* ============================================================
   * 政策与财政
   * ============================================================ */
  function policyLevel(s, id) { return s.policies[id] || 0; }

  // 政策面板上的“每阶段效果”是投入强度；进入模型时会按指标转化为目标值或折算，
  // 以避免 16 个阶段线性叠加导致数值迅速封顶。
  const AGG_SCALE = {
    youthQuality: 0.35, youthStrength: 0.32, seniorStrength: 0.38, womenStrength: 0.40,
    campusCoverage: 0.85, coachQuality: 0.90
  };

  function aggregatePolicyEffects(s) {
    const total = {};
    const lowAgeMul = getLowAgeResistanceInfo(s).factor;
    D.POLICIES.forEach(function (p) {
      const lvl = policyLevel(s, p.id);
      if (!lvl) return;
      const mul = isLowAgeReformPolicy(p) ? lowAgeMul : 1;
      // 地方足协配合度与球风匹配：关系低时执行打折，关系好/球风匹配/共建试点时效果提升
      const localMul = getLocalFAPolicyModifier(s, p).effectMul;
      for (let i = 0; i < lvl; i++) {
        const eff = p.levels[i].effects || {};
        Object.keys(eff).forEach(function (k) {
          if (typeof eff[k] === 'number') total[k] = (total[k] || 0) + eff[k] * (AGG_SCALE[k] == null ? 1 : AGG_SCALE[k]) * mul * localMul;
        });
      }
    });
    return total;
  }

  function getCityRatesFor(s, c) {
    if (!c || c.phase < 3) return { tourism: 0, jobs: 0, tax: 0, fedShare: 0, brand: getEffBrand(s) };
    const def = CITY_MAP[c.cityId], model = MODEL_MAP[c.modelId];
    if (!def || !model) return { tourism: 0, jobs: 0, tax: 0, fedShare: 0, brand: getEffBrand(s) };
    const brand = getEffBrand(s);
    const p4 = c.phase >= 4 ? 1 : 0;
    const qualityFactor = 0.55 + c.quality / 140;
    const brandFactor = 0.7 + brand / 240;
    const tourism = round1(model.baseTourism * def.tourismMod * c.tourismMult * qualityFactor * brandFactor * (p4 ? 1.15 : 1));
    const jobs = round1(model.baseJobs * def.jobsMod * c.jobsMult * (0.65 + c.quality / 170) * (p4 ? 1.1 : 1));
    const tax = round1(model.baseTax * def.taxMod * c.taxMult * (0.65 + c.quality / 180) * (0.75 + brand / 220) * (p4 ? 1.15 : 1));
    return { tourism: tourism, jobs: jobs, tax: tax, fedShare: round1(tax * 0.075), brand: round1(brand) };
  }
  function getCityRates(s) {
    const brand = getEffBrand(s);
    const out = { tourism: 0, jobs: 0, tax: 0, fedShare: 0, brand: brand, perCity: {} };
    getCityList(s).forEach(function (c) {
      const r = getCityRatesFor(s, c);
      out.tourism += r.tourism; out.jobs += r.jobs; out.tax += r.tax;
      out.perCity[c.key || c.cityId] = { tourism: r.tourism, jobs: r.jobs, tax: r.tax, fedShare: r.fedShare };
    });
    out.tourism = round1(out.tourism); out.jobs = round1(out.jobs); out.tax = round1(out.tax); out.fedShare = round1(out.tax * 0.075);
    return out;
  }

  function getEffBrand(s) {
    const list = getCityList(s);
    if (!list.length) return 35;
    let m = 0;
    list.forEach(function (c) { const v = (c.brand || 0) + (c.brandBoost || 0); if (v > m) m = v; });
    return clamp(round1(m), 0, 100);
  }

  function getPolicyUpkeep(ld) {
    if (!ld || !ld.upkeep) return 0;
    return Math.round(ld.upkeep * 0.4 * 2) / 2;
  }
  function getPolicyCost(ld) {
    if (!ld || !ld.cost) return 0;
    return Math.max(2, Math.round(ld.cost * 0.7 * 2) / 2);
  }

  const FINANCE_STREAM_DEFS = [
    { key: 'broadcast', name: '联赛转播与版权收入', glyph: '播', color: '#255C8A', soft: '#E7EFF6' },
    { key: 'sponsor', name: '赞助商与商业授权', glyph: '赞', color: '#A8792B', soft: '#F5EEDF' },
    { key: 'enterprise', name: '企业投资与产业合作', glyph: '企', color: '#9C5A1E', soft: '#F6EDE2' },
    { key: 'matchday', name: '比赛日与门票收入', glyph: '票', color: '#1F6B52', soft: '#E7F1EB' },
    { key: 'govGeneral', name: '国家体育总局年度拨款', glyph: '拨', color: '#4B5D57', soft: '#E8EEEB' },
    { key: 'govSpecial', name: '国家财政专项资金', glyph: '专', color: '#0E7490', soft: '#E2F0F4' },
    { key: 'overseas', name: '留洋分成与海外收入', glyph: '洋', color: '#5D478B', soft: '#EEEAF5' },
    { key: 'city', name: '足球城税收反哺', glyph: '城', color: '#714B2A', soft: '#F3EBDD' },
    { key: 'fan', name: '粉丝经济收入', glyph: '粉', color: '#8A3D70', soft: '#F5E7EF' }
  ];
  const POLICY_INCOME_STREAM = {
    tv_rights: 'broadcast', foreign_stars: 'sponsor', key_cities: 'sponsor', industry_sponsor: 'sponsor', sponsor_system: 'sponsor', enterprise_invest: 'enterprise',
    women_football: 'govSpecial', dual_track: 'govSpecial', youth_league: 'govSpecial'
  };
  const UPKEEP_DEFS = [
    { key: 'admin', name: '行政与运营', glyph: '行', color: '#7B6B52', sub: '足协本部、赛事组织、差旅与日常运营' },
    { key: 'youth', name: '青训与校园足球', glyph: '青', color: '#1F6B52', sub: '校园足球、梯队补贴、青训中心与教练培养' },
    { key: 'league', name: '联赛与俱乐部支持', glyph: '联', color: '#255C8A', sub: '联赛运营、裁判与技术保障、俱乐部扶持' },
    { key: 'national', name: '国家队与技术保障', glyph: '国', color: '#B07A2B', sub: '国家队集训、比赛、医疗、技术与后勤团队' },
    { key: 'governance', name: '治理与审计', glyph: '廉', color: '#9A3B2F', sub: '纪检、财务审计、裁判监督与赛风赛纪' },
    { key: 'economy', name: '足球城与产业扶持', glyph: '城', color: '#5D478B', sub: '足球城建设、重点城市与产业扶持' },
    { key: 'debt', name: '债务与融资成本', glyph: '债', color: '#6B5B4A', sub: '足球城项目债务利息' }
  ];
  function getFinanceBreakdown(s) {
    const m = s.metrics;
    const polInc = { broadcast: 0, sponsor: 0, enterprise: 0, govSpecial: 0 };
    D.POLICIES.forEach(function (p) {
      const lvl = policyLevel(s, p.id);
      for (let i = 0; i < lvl; i++) {
        const inc = p.levels[i].income || 0;
        if (inc && POLICY_INCOME_STREAM[p.id]) polInc[POLICY_INCOME_STREAM[p.id]] += inc;
      }
    });
    const ind = getAgentIndustry(s);
    const ovs = s.overseas ? getOverseasSummary(s) : { income: 0, count: 0 };
    const entDetail = getEnterpriseIncomeDetail(s);
    const cityRatesAgg = getCityRates(s);
    const cityTax = cityRatesAgg.tax * 0.075;
    const operatingCities = getCityList(s).filter(function (c) { return c.phase >= 3; });
    const vals = {
      broadcast: 4.6 + m.leagueHealth * 0.04 + m.commercial * 0.02 + m.fanTrust * 0.008 + polInc.broadcast,
      sponsor: 1.4 + m.commercial * 0.035 + m.attendance * 0.3 + ind.vitality * 0.006 + polInc.sponsor,
      enterprise: entDetail.total + polInc.enterprise,
      matchday: m.attendance * 0.85 + m.fanTrust * 0.012,
      govGeneral: 2.2 + (s.factions.bureau || 50) * 0.014 + s.political * 0.008,
      govSpecial: 0.6 + m.youthPop * 0.06 + m.campusCoverage * 0.015 + m.youthQuality * 0.012 + m.womenStrength * 0.006 + polInc.govSpecial,
      overseas: ovs.income || 0,
      city: cityTax,
      fan: s.fans ? getFanEconomy(s) : 0
    };
    const details = {
      broadcast: '中超媒体版权＋中甲/中乙转播分成；联赛健康 ' + Math.round(m.leagueHealth) + '、商业价值 ' + Math.round(m.commercial) + '、转播权政策 ' + policyLevel(s, 'tv_rights') + ' 级',
      sponsor: '国家队主赞助商、联赛冠名与授权商品；商业价值 ' + Math.round(m.commercial) + '、场均上座 ' + m.attendance.toFixed(1) + ' 万、经纪人行业活力 ' + ind.vitality,
      enterprise: '存量企业合作 ' + entDetail.base + ' 亿 ＋ ' + entDetail.activeCount + ' 份长期协议每阶段 ' + entDetail.deals + ' 亿 ＋ 招商政策 ' + round1(polInc.enterprise) + ' 亿；平均投资意愿 ' + Math.round(entDetail.avgWilling) + '、平均关系 ' + Math.round(entDetail.avgRelation),
      matchday: '各级职业联赛主场门票与比赛日消费；场均上座 ' + m.attendance.toFixed(2) + ' 万、球迷信任 ' + Math.round(m.fanTrust),
      govGeneral: '国家体育总局体育事业年度基础拨款；政治资本 ' + Math.round(s.political) + '、体育系统关系 ' + Math.round(s.factions.bureau || 50),
      govSpecial: '青少年足球、校园足球、女足与梯队建设专项资金；青训人口 ' + m.youthPop.toFixed(1) + ' 万、校园覆盖 ' + Math.round(m.campusCoverage) + '、青训质量 ' + Math.round(m.youthQuality) + '、女足实力 ' + Math.round(m.womenStrength),
      overseas: '留洋军团 ' + ovs.count + ' 人带来的转会分成与国际比赛收入',
      city: operatingCities.length ? '足球城税收反哺：' + operatingCities.length + ' 座运营中项目，平均运营品质 ' + Math.round(operatingCities.reduce(function (a, c) { return a + c.quality; }, 0) / operatingCities.length) + '；单座城市年税收 ' + round1(cityRatesAgg.tax / operatingCities.length) + ' 亿' : '足球城尚未进入运营期，暂无税收反哺',
      fan: '球星与球队粉丝热度带来的商业收入；Top5 关注热度越高收入越多'
    };
    const streams = FINANCE_STREAM_DEFS.map(function (def) {
      const amount = round1(vals[def.key] || 0);
      return Object.assign({}, def, { amount: amount, detail: details[def.key] || '' });
    });
    const total = round1(streams.reduce(function (a, x) { return a + x.amount; }, 0));
    streams.forEach(function (x) { x.share = total > 0 ? round1(x.amount / total * 100) : 0; });
    const govTotal = round1(streams.filter(function (x) { return x.key === 'govGeneral' || x.key === 'govSpecial'; }).reduce(function (a, x) { return a + x.amount; }, 0));
    return {
      streams: streams, total: total, polInc: polInc,
      extra: {
        govTotal: govTotal, govShare: total > 0 ? round1(govTotal / total * 100) : 0,
        marketShare: total > 0 ? round1((total - govTotal - (s.overseas ? (ovs.income || 0) : 0)) / total * 100) : 0
      }
    };
  }
  function getUpkeepBreakdown(s) {
    const map = { admin: 3.0, youth: 1.2, league: 1.0, national: 1.3, governance: 0, economy: 0, debt: 0 };
    D.POLICIES.forEach(function (p) {
      const lvl = policyLevel(s, p.id);
      let up = 0;
      for (let i = 0; i < lvl; i++) up += getPolicyUpkeep(p.levels[i]);
      if (up > 0) {
        const k = p.domain === 'youth' ? 'youth' : p.domain === 'league' ? 'league' : p.domain === 'governance' ? 'governance' : p.domain === 'economy' ? 'economy' : p.domain === 'national' ? 'national' : 'admin';
        map[k] += up;
      }
    });
    // 梯队主教练薪资计入青训预算
    let coachWages = 0;
    const yc = s.youth && s.youth.coaches ? s.youth.coaches : null;
    if (yc) Object.keys(yc).forEach(function (k) { const c = yc[k]; if (c && typeof c.wage === 'number') coachWages += c.wage; });
    map.youth += coachWages;
    // 青训资源维护成本：教练、基地与体育场/场地数量越多，每阶段维护费越高
    const youthResUpkeep = getYouthResourceUpkeep(s);
    map.youth += youthResUpkeep.total;
    // 国字号主教练薪资计入国家队预算
    let ntCoachWages = 0;
    const ntc = s.national && s.national.coaches ? s.national.coaches : null;
    if (ntc) Object.keys(ntc).forEach(function (k) { const c = ntc[k]; if (c && typeof c.wage === 'number') ntCoachWages += c.wage; });
    map.national += ntCoachWages;
    let cityDebt = 0; getCityList(s).forEach(function (c) { cityDebt += (c.debt || 0); });
    map.debt += cityDebt * 0.03;
    const items = UPKEEP_DEFS.filter(function (def) { return map[def.key] > 0; }).map(function (def) {
      let sub = def.sub;
      if (def.key === 'youth' && youthResUpkeep.total > 0) {
        sub = def.sub + '；其中青训资源维护 ' + round2(youthResUpkeep.total) + ' 亿/阶段（教练 ' + youthResUpkeep.coachCost + '、基地 ' + youthResUpkeep.baseCost + '、体育场/场地 ' + youthResUpkeep.stadiumCost + '）';
      }
      return { key: def.key, name: def.name, glyph: def.glyph, color: def.color, amount: round2(map[def.key]), sub: sub };
    });
    const total = round2(items.reduce(function (a, x) { return a + x.amount; }, 0));
    items.forEach(function (x) { x.share = total > 0 ? round1(x.amount / total * 100) : 0; });
    return { items: items, total: total };
  }
  function getIncome(s) { return getFinanceBreakdown(s).total; }
  function getUpkeep(s) { return getUpkeepBreakdown(s).total; }
  function getNet(s) { return round1(getIncome(s) - getUpkeep(s)); }

  /* ---------- 财政专款申报与腐败警示 ---------- */
  function calcBudgetGrant(s) {
    return clamp(round1(1.0 + s.metrics.youthQuality * 0.025 + s.metrics.campusCoverage * 0.015 + s.metrics.youthPop * 0.06 + s.metrics.womenStrength * 0.006 + s.political * 0.008 + policyLevel(s, 'dual_track') * 0.45 + policyLevel(s, 'campus_football') * 0.45), 1.2, 6.5);
  }
  function runFinanceAction(s, actionId) {
    if (actionId !== 'budget_apply') return '';
    const grant = calcBudgetGrant(s);
    s.funds = round1(s.funds + grant);
    if (!s.finance) s.finance = { lastGrant: null };
    s.finance.lastGrant = { turn: s.turn, amount: grant };
    addNews(s, { source: 'official', title: '财政部与国家体育总局下达青少年足球专项资金 ' + grant + ' 亿元', summary: '专项资金将用于校园足球、精英梯队、女足与基层教练培养，要求足协按季度公开预算执行进度，接受审计与绩效评价。', tone: 'pos', tag: '财政' });
    return '获批财政专项资金 ' + grant + ' 亿元（已计入足协账户）';
  }
  const CORRUPTION_ACTS = [
    {
      id: 'kickback', name: '权钱交易 · 收受赞助回扣', glyph: '贿', color: '#9A3B2F', gain: 2.2, risk: 11,
      effects: { capital: 2, integrity: -2, mediaSelf: -0.5 },
      desc: '在赞助合同里安排一笔“咨询费”，让赞助商把回扣打进你亲属控制的公司。钱来得最快，也最容易在审计里留下痕迹。',
      evidence: '赞助合同中的“咨询费”回流至你亲属控制的公司',
      watchKey: 'corrupt_kickback', watchText: '赞助回扣线索：某赞助商通过第三方咨询公司向你亲属账户支付“顾问费”，金额与合同佣金高度相关。'
    },
    {
      id: 'special_fund', name: '挪用青训专项资金', glyph: '挪', color: '#255C8A', gain: 3.0, risk: 13,
      effects: { youthQuality: -1.5, local: 1, integrity: -2.5, fanTrust: -1 },
      desc: '把国家下达的青训专款通过外包与关联公司层层转包，一部分真正落地，一部分进了私人腰包。你动的是孩子们和基层足球的钱。',
      evidence: '青训专项资金经多层外包转入关联空壳公司，实际用于青训的比例明显不足',
      watchKey: 'corrupt_special', watchText: '青训专款挪用线索：专项拨款经多层外包流向关联企业，部分“训练基地改造”项目查无实据。'
    },
    {
      id: 'referee_deal', name: '权钱交易 · 操纵裁判与赛果', glyph: '哨', color: '#B07A2B', gain: 1.6, risk: 15,
      effects: { leagueHealth: -2.5, integrity: -3, fanTrust: -2, capital: 1.5, mediaSelf: -1 },
      desc: '收受俱乐部好处，在关键场次裁判选派、赛程安排上“打个招呼”。钱不算多，却直接摧毁联赛公信力，也最容易和盘口、赌球链条缠在一起。',
      evidence: '关键场次裁判选派与俱乐部资金往来异常，赛果与盘口异动吻合',
      watchKey: 'corrupt_referee', watchText: '裁判选派异常：关键场次前有俱乐部资金流入关联账户，赛果与盘口异动被自媒体逐帧比对。'
    },
    {
      id: 'sex_trade', name: '权色交易 · 会所宴请与“公关陪伴”', glyph: '色', color: '#8A3D70', gain: 1.2, risk: 12,
      effects: { capital: 2, local: 1.5, integrity: -2.5, mediaSelf: -1.5 },
      desc: '接受商人安排的私人会所宴请、娱乐女明星作陪与“公关陪伴”，在觥筹交错间把项目审批和赞助合同签了。看似只是“人情往来”，实则是权色交易。',
      evidence: '商人买单的私人会所宴请与“公关陪伴”记录，涉及项目审批与赞助合同',
      watchKey: 'corrupt_sex', watchText: '会所与权色交易线索：赞助商买单的私人会所聚会照片流出，席间有娱乐女明星与“公关陪伴”，审批文件与合同随后火速落地。'
    },
    {
      id: 'project_cut', name: '权钱交易 · 工程与采购抽成', glyph: '工', color: '#5D478B', gain: 2.6, risk: 12,
      effects: { capital: 2, local: 1, leagueHealth: -1, integrity: -2 },
      desc: '把足球城、训练基地或赛事采购工程指定给关系企业，按合同金额抽取回扣。工程照建，但每一块砖都埋着证据。',
      evidence: '足球城与训练基地工程被指定给关系企业，合同价明显高于市场价，回扣经材料供应商洗出',
      watchKey: 'corrupt_project', watchText: '工程回扣线索：足球城配套工程与训练基地采购被指“量身定做”，中标企业与你的关系人存在资金往来。',
      reqKind: 'city'
    },
    /* ---------- 赌球与博彩相关（仍归入足协权力寻租，显示在财务与预算页） ---------- */
    {
      id: 'match_fixing', scope: 'finance', name: '赌球假球 · 操纵比赛与盘口', glyph: '球', color: '#9A3B2F', gain: 2.2, risk: 16,
      effects: { leagueHealth: -3, integrity: -3.5, fanTrust: -2.5, capital: 1.5, mediaSelf: -1 },
      desc: '通过中间人联系俱乐部、球员或裁判，在关键场次“做工作”制造比分，指使亲属在境外地下盘口下注获利。钱来得快，但假球与盘口资金链最容易顺藤摸瓜。',
      evidence: '关键场次出现异常比分与盘口异动，赛前有大额资金经境外地下博彩账户下注，与你亲属或关联人存在资金往来',
      watchKey: 'corrupt_match_fixing',
      watchText: '假球赌球线索：关键场次盘口异常波动，赛前境外博彩账户大额下注；资金经多层“跑分”后与你亲属账户产生关联。'
    },
    {
      id: 'betting_take', scope: 'finance', name: '权钱交易 · 博彩集团“信息费”', glyph: '盘', color: '#9A3B2F', gain: 2.0, risk: 15,
      effects: { leagueHealth: -2, integrity: -3, fanTrust: -2, mediaSelf: -1, capital: 1.5 },
      desc: '向境外博彩集团泄露国家队首发、伤停、裁判选派与赛程信息，或为地下盘口“站台”背书，收受所谓的“信息费”“顾问费”，通常通过虚拟货币或境外账户结算。',
      evidence: '国家队首发/伤停与裁判选派信息在赛前提前泄露给境外博彩集团，你亲属的境外钱包收到多笔“信息费”',
      watchKey: 'corrupt_betting_take',
      watchText: '博彩信息费线索：赛前敏感信息提前流出，境外博彩盘口随之异动；虚拟货币钱包与聊天记录显示你亲属按月收取“信息费”。'
    },
    /* ---------- 企业围猎：钱权交易与权色交易 ---------- */
    {
      id: 'enterprise_equity', scope: 'enterprise', name: '权钱交易 · 收受企业干股与期权', glyph: '股', color: '#255C8A', gain: 2.0, risk: 13,
      eligibleSectors: ['tech', 'ecommerce', 'private', 'foreign'], reqRelation: 46,
      effects: { capital: 2, integrity: -2.5, commercial: 0.4, mediaSelf: -0.4 },
      desc: '以“战略顾问”“品牌合作”名义收受科技、电商、民营或外资企业赠送的干股、期权或原始股，由亲属代持，等企业上市、融资或并购后套现。',
      evidence: '{ent}以“战略顾问”名义向你亲属代持的公司赠送干股/期权，约定上市或融资后变现',
      watchKey: 'corrupt_enterprise_equity',
      watchText: '企业干股线索：{ent}通过“战略顾问”协议向你的亲属代持公司授予干股/期权，授予时间与足协审批事项高度重合。',
      entRelationGain: 3, entWillingGain: 2
    },
    {
      id: 'enterprise_land', scope: 'enterprise', name: '权钱交易 · 低价土地与规划调整', glyph: '地', color: '#9C5A1E', gain: 3.0, risk: 15,
      eligibleSectors: ['realestate'], reqRelation: 40, reqCity: true,
      effects: { local: 1, capital: 1.5, integrity: -3, mediaSelf: -0.8, cityAuthenticity: -1.5 },
      desc: '以“足球城配套”“训练基地”名义，把住宅或商业用地低价定向出让给房企，或为其调整规划指标，再通过关联公司、亲属收受“顾问费”“茶水费”。',
      evidence: '{ent}以“足球城配套”名义低价获取住宅/商业用地，随后通过关联公司向你亲属支付“顾问费”',
      watchKey: 'corrupt_enterprise_land',
      watchText: '土地置换线索：{ent}以足球城配套名义低价拿地，规划调整与土地出让时间同足协审批节点高度重合，资金经多层转手进入你亲属账户。',
      entRelationGain: 4, entWillingGain: 3
    },
    {
      id: 'enterprise_procurement', scope: 'enterprise', name: '权钱交易 · 采购围标与设备回扣', glyph: '标', color: '#5D478B', gain: 2.4, risk: 14,
      eligibleSectors: ['tech', 'energy', 'soe', 'private', 'foreign'], reqRelation: 45, reqActivity: 'procurement',
      effects: { capital: 1.8, integrity: -2.5, leagueHealth: -1.2, youthQuality: -0.4, mediaSelf: -0.5 },
      desc: '在智慧场馆、青训设备、草坪灯光或数据系统采购中设置倾向性参数，让关系企业围标中标，再按合同额抽取回扣。',
      evidence: '{ent}在智慧场馆/青训设备采购中围标中标，合同价明显高于市场价，回扣经材料与软件供应商洗出',
      watchKey: 'corrupt_enterprise_procurement',
      watchText: '采购围标线索：{ent}在足协采购项目中“量身定做”参数中标，评审专家与投标企业存在关联，合同金额与回扣资金流向异常。',
      entRelationGain: 3, entWillingGain: 2
    },
    {
      id: 'enterprise_sex', scope: 'enterprise', name: '权色交易 · 企业会所与“公关陪伴”', glyph: '色', color: '#8A3D70', gain: 1.4, risk: 12,
      eligibleSectors: ['ecommerce', 'realestate', 'private', 'energy', 'soe'], reqRelation: 45,
      effects: { capital: 2, local: 0.8, integrity: -2.5, mediaSelf: -1.5, fanTrust: -0.6 },
      desc: '接受企业负责人安排的私人会所宴请、娱乐女明星作陪与“公关陪伴”，在觥筹交错间把赞助合同、赛事资源或审批事项签了；费用以“品牌推广费”“活动执行费”名义冲账。',
      evidence: '{ent}买单的私人会所宴请与“公关陪伴”（含娱乐女明星）记录流出，费用以“品牌推广费”冲账，相关合同与审批随后火速落地',
      watchKey: 'corrupt_enterprise_sex',
      watchText: '会所与权色交易线索：{ent}安排的私人会所聚会照片流出，席间有娱乐女明星与“公关陪伴”，赞助合同与审批文件随后异常加速。',
      entRelationGain: 3, entWillingGain: 3
    },
    /* ---------- 经纪行业寻租（来自经纪人公司） ---------- */
    {
      id: 'agency_bribe', scope: 'agency', name: '权钱交易 · 庇护黑金中介', glyph: '黑', color: '#4B3B36', gain: 1.8, risk: 14,
      eligibleAgencies: ['black', 'jinyuan', 'speed'],
      effects: { capital: 1.5, integrity: -2.2, leagueHealth: -1.5, fanTrust: -1.0, commercial: 0.3 },
      desc: '收受黑金中介或金元、极速经纪公司的“咨询费”，对其无证代理、阴阳合同、诱骗未成年球员留洋与赌球链条睁一只眼闭一只眼，甚至在专项整治前通风报信。',
      evidence: '{agency}通过第三方咨询公司向你亲属支付“顾问费”，你则在经纪人整治前提前通气、压下举报线索',
      watchKey: 'corrupt_agency_bribe',
      watchText: '黑金中介保护伞线索：{agency}在专项整治前收到风声，关键合同与聊天记录被提前删除；其“顾问费”流向与足协内部人员存在关联。'
    },
    {
      id: 'agency_sex', scope: 'agency', name: '权色交易 · 经纪公司的“公关饭局”', glyph: '局', color: '#8A3D70', gain: 1.2, risk: 12,
      eligibleAgencies: ['jinyuan', 'black', 'star'],
      effects: { capital: 1.5, integrity: -2.5, mediaSelf: -1.4, players: -0.4 },
      desc: '接受经纪公司以“商务洽谈”“球员签约庆功”名义安排的私人会所饭局、出境旅游与娱乐女明星作陪，随后在经纪人注册、球员转会或处罚事项上给予照顾。',
      evidence: '{agency}以“商务洽谈”名义安排私人会所、出境旅游与娱乐女明星作陪，费用由经纪公司承担，你随后在经纪人处罚与球员转会事项上给予照顾',
      watchKey: 'corrupt_agency_sex',
      watchText: '经纪公司公关饭局线索：{agency}组织的私人会所与出境游照片流出，席间有娱乐女明星作陪，相关球员转会与处罚结果随后出现异常。'
    },
    {
      id: 'agency_transfer', scope: 'agency', name: '权钱交易 · 转会留洋回扣', glyph: '佣', color: '#A8792B', gain: 2.0, risk: 14,
      eligibleAgencies: ['star', 'returnee', 'speed', 'jinyuan', 'zhongyuan'],
      effects: { capital: 1.8, integrity: -2.2, youthQuality: -0.6, fanTrust: -0.8, commercial: 0.4 },
      desc: '在球员留洋、转会与青训补偿中指定经纪公司，按转会费或佣金比例收取回扣，甚至虚增青训补偿与转会费套取资金。',
      evidence: '{agency}在球员留洋/转会中收取高额佣金，并按约定比例向你指定的关联账户支付回扣，部分青训补偿被虚增套取',
      watchKey: 'corrupt_agency_transfer',
      watchText: '转会回扣线索：{agency}经手的留洋/转会佣金明显高于行业水平，部分资金经境外账户回流；青训补偿金额与实际培养年限不符。'
    },
    /* ---------- 娱乐圈、网红公司、酒吧夜店：权色围猎 ---------- */
    {
      id: 'ent_sex_trade', scope: 'vice', viceSector: 'entertainment', name: '权色交易 · 娱乐圈“饭局与选角”', glyph: '娱', color: '#8A3D70', gain: 1.5, risk: 13,
      effects: { capital: 2, integrity: -2.6, mediaSelf: -1.5, fanTrust: -0.6 },
      desc: '接受影视公司与明星经纪人的“饭局”安排：娱乐女明星、新人演员作陪，换取足协相关赛事、综艺、代言与曝光资源。看似“资源互换”，实则是权色交易与利益输送。',
      evidence: '{vice}以“赛事合作/公益晚会”名义安排娱乐女明星与新人演员参加私人饭局并提供“公关陪伴”，随后拿到足协赛事授权与品牌合作',
      watchKey: 'corrupt_ent_sex',
      watchText: '娱乐圈饭局线索：{vice}组织的私人饭局照片与聊天记录流出，席间有娱乐女明星作陪；你出席后，相关赛事授权与代言合作异常顺利落地。'
    },
    {
      id: 'mcn_sex_trade', scope: 'vice', viceSector: 'mcn', name: '权色交易 · 网红公司“流量与陪伴”', glyph: '播', color: '#B4412B', gain: 1.4, risk: 12,
      effects: { capital: 1.8, integrity: -2.3, mediaSelf: -1.2, fanTrust: -0.8 },
      desc: '接受网红公司（MCN/直播公会）安排的头部网红“商务陪伴”、刷榜控评与直播带货分成；作为交换，在赛事转播、球员商业活动与足协官方账号合作上给予倾斜。',
      evidence: '{vice}安排旗下网红提供“商务陪伴”并组织刷榜控评，足协官方账号与赛事资源向其倾斜，部分带货收益流入你亲属控制的公司',
      watchKey: 'corrupt_mcn_sex',
      watchText: '网红公司围猎线索：{vice}旗下账号异常刷榜控评、抬高出镜率，网红“商务陪伴”与直播带货收益经壳公司流入你亲属账户。'
    },
    {
      id: 'nightclub_sex_trade', scope: 'vice', viceSector: 'nightlife', name: '权色交易 · 夜店老板的“私人招待”', glyph: '夜', color: '#5D478B', gain: 1.3, risk: 12,
      effects: { capital: 1.5, local: 0.8, integrity: -2.2, mediaSelf: -1.4, fanTrust: -0.7 },
      desc: '接受酒吧夜店老板提供的私人包厢、陪酒公关与免单招待，甚至收受夜店干股；作为回报，对其演出审批与球员夜生活风波“打个招呼”。',
      evidence: '{vice}老板长期提供私人包厢、陪酒公关与免单招待，并赠送夜店干股；你则在演出审批与球员夜店风波中为其打招呼、压舆情',
      watchKey: 'corrupt_nightclub_sex',
      watchText: '夜店老板围猎线索：{vice}私人包厢的陪酒与权色交易照片流出，你多次在球员夜店风波后压稿撤热搜，夜店干股分红流入亲属账户。'
    }
  ];
  /* 对玩家展示的“正面包装”：不谈风险、不谈后果、不出现定性词；真实账本只在后面被翻出时才见光 */
  const CORRUPTION_COVERS = {
    kickback: { coverName: '赞助合作 · 体育产业顾问', coverDesc: '赞助商希望与足协签订一份长期赞助合作协议，并邀请你出任其体育产业顾问，为项目提供行业咨询；顾问费按市场惯例支付，手续由对方协助办理。', coverTag: '行业合作' },
    special_fund: { coverName: '青训基地 · 共建运营合作', coverDesc: '有合作方愿承接部分青训基地的改造与外包运营，帮助足协提高资金使用效率和落地速度，并将支付一笔项目统筹服务费支持足协工作。', coverTag: '项目合作' },
    referee_deal: { coverName: '联赛赛程 · 保障协调支持', coverDesc: '有俱乐部愿为联赛赛程、转播与裁判保障提供额外支持，希望在关键场次的沟通安排上得到更多理解；相关协调费用由俱乐部承担。', coverTag: '联赛合作' },
    sex_trade: { coverName: '商务交流 · 高端晚宴接待', coverDesc: '合作企业邀请你出席一场高端商务交流会与晚宴，全程由企业负责接待，希望借此机会推进项目审批与赞助合作的沟通。', coverTag: '商务接待' },
    project_cut: { coverName: '足球城工程 · 建设合作洽谈', coverDesc: '本地企业希望参与足球城、训练基地等工程建设，愿按行业惯例提供项目协调与技术服务费用，并承诺按足协节点保质推进。', coverTag: '工程合作', reqKind: 'city' },
    match_fixing: { coverName: '赛事观赏性 · 数据顾问合作', coverDesc: '有关方面邀请你担任赛事数据与竞猜市场顾问，共同提升比赛关注度与市场活跃度，顾问回报丰厚、按季度结算，由对方专人对接。', coverTag: '赛事合作' },
    betting_take: { coverName: '国家队资讯 · 数据服务合作', coverDesc: '某体育数据机构希望获得国家队赛前资讯的优先合作权，用于赛事分析与数据产品开发，愿意支付一笔长期信息顾问费。', coverTag: '数据合作' },
    enterprise_equity: { coverName: '战略顾问 · 股权激励合作', coverDesc: '合作企业邀请你以战略顾问身份参与其融资、品牌合作与资源对接，并提供内部股权激励作为长期合作回报，相关手续可由亲属代为持有。', coverTag: '战略合作' },
    enterprise_land: { coverName: '足球城配套 · 综合开发合作', coverDesc: '房地产企业希望参与足球城配套综合开发，请你在土地出让与规划衔接上给予协调支持，并愿意提供一笔顾问费作为合作诚意。', coverTag: '城市合作', reqKind: 'city' },
    enterprise_procurement: { coverName: '智慧场馆 · 设备方案合作', coverDesc: '科技企业希望参与智慧场馆、青训设备与数据系统的方案合作，愿提供定制化全套方案和项目咨询服务费，帮助足协升级基础设施。', coverTag: '采购合作' },
    enterprise_sex: { coverName: '企业会务 · 高端交流活动', coverDesc: '企业负责人邀请你出席高端会务与交流活动，安排全程接待与社交活动，希望在赞助合同、赛事资源与审批事项上加强沟通。', coverTag: '会务接待' },
    agency_bribe: { coverName: '经纪行业 · 合作备忘录', coverDesc: '头部经纪公司希望与足协签署行业合作备忘录，并邀请你担任行业顾问、按年支付顾问费；希望在行业整治与沟通上保持信息顺畅。', coverTag: '行业合作' },
    agency_sex: { coverName: '球员签约 · 庆功考察活动', coverDesc: '经纪公司邀请你出席球员签约庆功与出境考察活动，费用由公司承担，希望在注册、转会与处罚事项上获得足协的指导与支持。', coverTag: '行业交流' },
    agency_transfer: { coverName: '留洋服务 · 青训补偿咨询', coverDesc: '经纪公司愿协助球员留洋与转会事务，并按行业比例支付青训补偿咨询费；希望足协在流程与名额上给予便利，共同做大留洋市场。', coverTag: '留洋合作' },
    ent_sex_trade: { coverName: '文娱合作 · 赛事授权联动', coverDesc: '影视公司愿与足协开展赛事授权、综艺与品牌合作，邀请你出席合作晚宴并安排文娱交流活动，相关费用由对方承担。', coverTag: '文娱合作' },
    mcn_sex_trade: { coverName: '官方新媒体 · 流量运营合作', coverDesc: 'MCN 机构希望成为足协官方新媒体合作伙伴，提供流量运营、赛事直播与带货分成方案，并邀请你出席商务活动与内容共创。', coverTag: '新媒体合作' },
    nightclub_sex_trade: { coverName: '城市夜经济 · 文体活动合作', coverDesc: '夜店与演出品牌希望参与城市夜经济与文体活动运营，愿提供贵宾接待与少量合作股份作为诚意，希望在演出审批与球员活动上得到关照。', coverTag: '商业合作' }
  };
  /* 公开合作本身能给中国足球带来的正向收益：不把合作一棍子打成“只有坏处” */
  const COOPERATION_PUBLIC_EFFECTS = {
    kickback: { commercial: 0.8, mediaSelf: 0.3, fanTrust: 0.2 },
    special_fund: { youthQuality: 0.7, coachQuality: 0.5, youthPop: 0.08 },
    referee_deal: { leagueHealth: 0.9, mediaSelf: 0.2 },
    sex_trade: { commercial: 0.6, fanTrust: 0.2 },
    project_cut: { cityQuality: 0.6, cityBrand: 0.4 },
    match_fixing: { commercial: 0.8, fanTrust: 0.3 },
    betting_take: { commercial: 0.5, mediaOfficial: 0.3 },
    enterprise_equity: { commercial: 0.8, mediaSelf: 0.3 },
    enterprise_land: { cityBrand: 0.5, cityQuality: 0.5 },
    enterprise_procurement: { cityQuality: 0.5, youthQuality: 0.4, coachQuality: 0.3 },
    enterprise_sex: { commercial: 0.6, fanTrust: 0.2 },
    agency_bribe: { youthQuality: 0.4, commercial: 0.4 },
    agency_sex: { commercial: 0.5, mediaSelf: 0.3 },
    agency_transfer: { youthQuality: 0.5, commercial: 0.4 },
    ent_sex_trade: { commercial: 1.0, mediaSelf: 0.4, fanTrust: 0.3 },
    mcn_sex_trade: { commercial: 0.9, mediaSelf: 0.4, fanTrust: 0.2 },
    nightclub_sex_trade: { commercial: 0.8, cityBrand: 0.4, mediaSelf: 0.2 }
  };
  /* “额外安排”的隐晦描述：不点名具体违法行为，把是否越线的判断留给玩家 */
  const COOPERATION_TEMPTATIONS = {
    kickback: '赞助方负责人还半开玩笑地说，合同之外另有一份“顾问心意”，由他信得过的人直接和你对接，不必写进公开文件。',
    special_fund: '对方补充说，青训基地的外包报价可以按“行业惯例”稍微做得宽裕一些，多出来的部分由他们代为“统筹”，账面会做成正常的工程与服务支出。',
    referee_deal: '俱乐部代表还提到，除了公开的联赛支持，关键场次前后的“沟通”可以更灵活一些，相关安排由他们私下对接。',
    sex_trade: '对方还特意说明，晚宴之后有一场“不对外的交流”，同行的人与行程都由他们安排，不会出现在公开记录里。',
    project_cut: '施工方私下表示，工程合同可以按“行规”再留出一部分，作为项目统筹的“辛苦费”，不走公开招标的明账。',
    match_fixing: '对方还说，如果愿意在关键场次的“数据节奏”上多给些指导，回报可以另算，由专人按阶段结算，不会体现在公开合同里。',
    betting_take: '对方还提出，除了公开的数据服务，若能在赛前“及时同步”一些队内动态，可以按月另付一笔不公开的“信息顾问费”。',
    enterprise_equity: '企业负责人私下提到，除了公开顾问合作，还可以给你留一份“不公开的长期权益”，等公司融资或上市后兑现。',
    enterprise_land: '对方还暗示，土地与规划的事如果肯“协调”，除了台面上的顾问费，后续项目开发也会给你留一份“心意”。',
    enterprise_procurement: '企业方面还提到，设备报价可以把参数“做宽一些”，多出来的部分他们负责安排，不会留下明显痕迹。',
    enterprise_sex: '企业负责人还邀请你参加一场“小范围”的会后活动，说会有圈内朋友一起交流，全程由他们负责，不会出现在公开行程里。',
    agency_bribe: '经纪公司负责人还表示，行业整治前若能提前“通个气”，后续顾问费可以按更高标准长期支付，不必签公开协议。',
    agency_sex: '对方还提出，签约庆功之后可以安排一次“放松”的境外考察，同行的人与行程都由他们安排，不在公开邀请名单上。',
    agency_transfer: '对方还暗示，转会与青训补偿的数字可以“灵活处理”，多出的部分按行业惯例留给你，不走公开账目。',
    ent_sex_trade: '影视公司负责人还提到，合作晚宴之后另有“圈内”小聚与特别安排，参与的演员与行程都不会写进公开活动。',
    mcn_sex_trade: 'MCN 负责人还说，除了公开合作，还可以安排旗下头部达人的“私下商务合作”与额外分成，不会体现在公开合同里。',
    nightclub_sex_trade: '夜店老板私下表示，除了公开合作，还可以给你留一份不公开的长期分红与专属包厢礼遇，不会写进公开合同。'
  };
  CORRUPTION_ACTS.forEach(function (a) {
    Object.assign(a, CORRUPTION_COVERS[a.id] || { coverName: a.name, coverDesc: a.desc });
    // 国企/央企不参与这些“围猎式”合作：它们投资审慎，也不靠安插人脉获利
    if (a.eligibleSectors) a.eligibleSectors = a.eligibleSectors.filter(function (x) { return x !== 'soe'; });
    // 公开合作收益：资金只取一半，另一半属于“额外安排”的诱惑；公开合作本身也会给足球带来正向改变
    a.publicEffects = COOPERATION_PUBLIC_EFFECTS[a.id] || { commercial: 0.4 };
    a.cleanGain = round1(a.gain * 0.5);
    a.extraGain = round1(a.gain - a.cleanGain);
    a.temptation = COOPERATION_TEMPTATIONS[a.id] || '合作方负责人私下表示，除了公开合同，还可以再安排一些“更灵活”的支持，由专人直接对接。';
  });
  const CORRUPTION_MAP = {}; CORRUPTION_ACTS.forEach(function (a) { CORRUPTION_MAP[a.id] = a; });
  function getCorruptionCover(def) {
    if (!def) return { name: '', desc: '', tag: '' };
    return { name: def.coverName || def.name, desc: def.coverDesc || def.desc, tag: def.coverTag || '合作项目', glyph: def.glyph, color: def.color, id: def.id };
  }
  function ensureCorruptionState(s) {
    if (!s.corruption) s.corruption = { acts: [], cleanPacts: [], score: 0, evidence: [], totalGain: 0, publicGainTotal: 0, caught: false };
    const c = s.corruption;
    if (!Array.isArray(c.acts)) c.acts = [];
    if (!Array.isArray(c.cleanPacts)) c.cleanPacts = [];
    if (!Array.isArray(c.evidence)) c.evidence = [];
    if (typeof c.score !== 'number') c.score = 0;
    if (typeof c.totalGain !== 'number') c.totalGain = 0;
    if (typeof c.publicGainTotal !== 'number') c.publicGainTotal = 0;
    if (typeof c.caught !== 'boolean') c.caught = false;
    if (!s.finance) s.finance = { lastGrant: null };
    return c;
  }
  function getCorruptionRisk(s) {
    const c = ensureCorruptionState(s);
    const acts = c.acts.length;
    const recent = c.acts.filter(function (a) { return (s.turn - a.turn) <= 4; }).length;
    let p = 0;
    if (acts > 0) {
      const diffMult = s.difficulty === 'hard' ? 1.35 : s.difficulty === 'trial' ? 0.8 : 1.15;
      p = Math.max(0, (s.risk - 45) / 130) + c.score * 0.035 + recent * 0.03 + acts * 0.015 + policyLevel(s, 'anti_corruption') * 0.02 + (s.flags.investigationDue ? 0.15 : 0) + (s.flags.oldDealsLate ? 0.06 : 0);
      const lc = s.law && s.law.compliance ? s.law.compliance : null;
      if (lc) {
        if (lc.auditPublic) p += 0.04;
        if (lc.whistleblower) p += 0.05;
        if (lc.conflictDeclare) p -= 0.015;
        if (lc.giftRegister) p -= 0.01;
      }
      p *= diffMult;
    }
    p = clamp(p, 0, 0.9);
    return {
      chance: p, chancePct: Math.round(p * 100), risk: round1(s.risk), score: round1(c.score),
      complianceScore: s.law && s.law.compliance ? s.law.compliance.score : 0,
      compliance: s.law && s.law.compliance ? clone(s.law.compliance) : null,
      acts: c.acts, cleanPacts: c.cleanPacts, evidence: c.evidence, totalGain: round1(c.totalGain),
      publicGainTotal: round1(c.publicGainTotal || 0), caught: !!c.caught,
      watchlist: (s.watchlist || []).filter(function (w) { return w.key && w.key.indexOf('corrupt_') === 0; })
    };
  }
  function renderCorruptionText(tpl, ctx) {
    let out = String(tpl || '');
    out = out.replace(/\{ent\}/g, (ctx && ctx.ent && ctx.ent.name) || '某企业');
    out = out.replace(/\{agency\}/g, (ctx && ctx.agency && ctx.agency.name) || '某经纪公司');
    out = out.replace(/\{vice\}/g, (ctx && ctx.vice && ctx.vice.name) || '某公司');
    return out;
  }
  function resolveCorruptionContext(s, def, prev) {
    const scope = def.scope || 'finance';
    if (scope === 'enterprise') {
      const es = ensureEnterprisesState(s);
      const eligible = ENTERPRISES.filter(function (e) { return (def.eligibleSectors || []).indexOf(e.sector) >= 0; });
      const reqRel = def.reqRelation || 0;
      if (def.reqCity && !(hasCityPhase(s, 1) || policyLevel(s, 'key_cities') > 0)) return { ok: false, reason: '需先启动足球城项目或实施「全国足球重点城市」政策，才有土地与规划可操作' };
      if (def.reqActivity === 'procurement' && !(hasCityPhase(s, 1) || policyLevel(s, 'enterprise_invest') >= 1 || (es.deals && es.deals.length > 0))) return { ok: false, reason: '需先实施「体育产业招商与企业投资」政策，或启动足球城/签署企业合作协议，才有采购项目可操作' };
      const pool = eligible.filter(function (e) { const it = es.items[e.id]; return it && it.relation >= reqRel; });
      if (!pool.length) {
        const names = eligible.map(function (e) { return (ENTERPRISE_SECTORS[e.sector] || {}).name || e.sector; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('、');
        return { ok: false, reason: '需先与' + names + '等行业企业建立不低于 ' + reqRel + ' 的关系，才有企业愿意围猎' };
      }
      pool.sort(function (a, b) {
        const ia = es.items[a.id], ib = es.items[b.id];
        const aa = es.deals.some(function (d) { return d.entId === a.id; }) ? 1 : 0;
        const ab = es.deals.some(function (d) { return d.entId === b.id; }) ? 1 : 0;
        if (ab !== aa) return ab - aa;
        if (ib.relation !== ia.relation) return ib.relation - ia.relation;
        return ib.willing - ia.willing;
      });
      const ent = pool[0];
      const sd = ENTERPRISE_SECTORS[ent.sector] || { name: ent.sector };
      return { ok: true, ent: ent, entityId: ent.id, entityName: ent.name, label: ent.name + '（' + (sd.name || ent.sector) + '）', sectorName: sd.name || ent.sector };
    }
    if (scope === 'agency') {
      const ids = def.eligibleAgencies || [];
      let pool = AGENCIES.filter(function (a) { return !ids.length || ids.indexOf(a.id) >= 0; });
      if (!pool.length) pool = AGENCIES.slice();
      const counts = {};
      [[(s.youth && s.youth.players) || []], [s.players || []], [(s.overseas && s.overseas.legion) || []]].forEach(function (arr) {
        arr[0].forEach(function (p) { if (p && p.agentId) counts[p.agentId] = (counts[p.agentId] || 0) + 1; });
      });
      pool.sort(function (a, b) {
        const sa = (counts[a.id] || 0) + a.greed * 0.25 + (a.shady ? 6 : 0) + (def.id === 'agency_sex' && a.entertainment ? 8 : 0) + (def.id === 'agency_transfer' ? a.overseas * 0.05 : 0);
        const sb = (counts[b.id] || 0) + b.greed * 0.25 + (b.shady ? 6 : 0) + (def.id === 'agency_sex' && b.entertainment ? 8 : 0) + (def.id === 'agency_transfer' ? b.overseas * 0.05 : 0);
        return sb - sa;
      });
      const ag = pool[0];
      const agLabel = ag.name.indexOf('（') >= 0 ? ag.name : ag.name + '（' + ag.type + '）';
      return { ok: true, agency: ag, entityId: ag.id, entityName: ag.name, label: agLabel };
    }
    if (scope === 'vice') {
      const sd = VICE_SOURCES[def.viceSector];
      if (!sd || !sd.entities || !sd.entities.length) return { ok: false, reason: '围猎来源缺失' };
      const idx = (((prev || 0) % sd.entities.length) + sd.entities.length) % sd.entities.length;
      const v = sd.entities[idx];
      return { ok: true, vice: v, entityId: v.id, entityName: v.name, label: v.name + '（' + sd.name + '）', sectorName: sd.name };
    }
    return { ok: true };
  }
  function getCorruptionActState(s, actId) {
    const def = CORRUPTION_MAP[actId];
    if (!def) return { ok: false, reason: '未知操作' };
    const c = ensureCorruptionState(s);
    const prev = c.acts.filter(function (a) { return a.kind === actId; }).length;
    const cleanPact = c.cleanPacts.filter(function (p) { return p.kind === actId; })[0] || null;
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    if (s.events.pending && s.events.pending.length) reasons.push('请先处理待办事件');
    if ((s.ap || 0) < 1) reasons.push('行动点不足（需要 1 点行动点）');
    if (cleanPact) reasons.push('已按公开透明原则建立合作');
    else if (s.flags.corruptionUsage && s.flags.corruptionUsage[actId]) reasons.push('本季度已安排过这项合作，下季度再议');
    const scope = def.scope || 'finance';
    if (scope === 'finance' && def.reqKind === 'city' && !(hasCityPhase(s, 1) || policyLevel(s, 'key_cities') > 0)) reasons.push('需先启动足球城项目或重点城市政策，才有相关工程与采购合作空间');
    const ctx = resolveCorruptionContext(s, def, prev);
    if (!ctx.ok) reasons.push(ctx.reason);
    const cleanGain = def.cleanGain != null ? def.cleanGain : round1(def.gain * 0.5);
    return {
      ok: reasons.length === 0, reason: reasons.join('；'), def: def, scope: scope,
      source: ctx.label || '', entityId: ctx.entityId || null, entityName: ctx.entityName || '',
      evidence: renderCorruptionText(def.evidence, ctx), watchText: renderCorruptionText(def.watchText, ctx),
      prev: prev, riskGain: round1(def.risk + prev * 2),
      cover: getCorruptionCover(def),
      cleanDone: !!cleanPact, publicGain: cleanGain, extraGain: round1(def.gain - cleanGain),
      publicEffects: clone(def.publicEffects || {}), temptation: def.temptation || ''
    };
  }
  function commitCorruption(s, actId) {
    ensureCorruptionState(s);
    const def = CORRUPTION_MAP[actId];
    const st = getCorruptionActState(s, actId);
    if (!st.ok) return { ok: false, reason: st.reason };
    const c = s.corruption;
    const riskGain = st.riskGain;
    s.ap = Math.max(0, (s.ap || 0) - 1);
    if (!s.flags.corruptionUsage) s.flags.corruptionUsage = {};
    s.flags.corruptionUsage[actId] = true;
    // 公开合作本身的好处照常兑现（资金 + 对足球的正向影响）；不好看的那一面记在暗账里，等后面再翻出来
    const visible = { funds: def.gain };
    Object.keys(def.publicEffects || {}).forEach(function (k) {
      const v = def.publicEffects[k];
      if (typeof v === 'number' && v > 0) visible[k] = (visible[k] || 0) + v;
    });
    const deferred = {};
    Object.keys(def.effects || {}).forEach(function (k) {
      const v = def.effects[k];
      if (typeof v !== 'number' || !v) return;
      if (v > 0) visible[k] = (visible[k] || 0) + v; else deferred[k] = v;
    });
    const tokens = applyRawEffects(s, visible);
    // 隐藏的监督风险仍然照常累积（玩家看不到数字）
    s.risk = clamp(round1(s.risk + riskGain), 0, 100);
    const evidence = st.evidence || def.evidence;
    const watchText = st.watchText || def.watchText;
    const watchKey = def.watchKey + (st.entityId ? '_' + st.entityId : '');
    c.acts.push({ turn: s.turn, kind: def.id, name: def.name, coverName: def.coverName || def.name, coverDesc: def.coverDesc || def.desc, gain: def.gain, risk: riskGain, evidence: evidence, source: st.source || '', scope: st.scope, deferred: deferred, settled: false });
    c.evidence.push({ turn: s.turn, text: evidence });
    if (s.referees && (def.id === 'referee_deal' || def.id === 'match_fixing')) s.referees.scandals = (s.referees.scandals || 0) + 1;
    c.score = round1(c.score + 1 + def.risk * 0.05);
    c.totalGain = round1(c.totalGain + def.gain);
    if (def.scope === 'enterprise' && st.entityId && ENTERPRISE_MAP[st.entityId]) {
      const it = s.enterprises && s.enterprises.items ? s.enterprises.items[st.entityId] : null;
      if (it) {
        it.relation = clamp(round1(it.relation + (def.entRelationGain || 3)), 0, 100);
        it.willing = clamp(round1(it.willing + (def.entWillingGain || 2)), 8, 96);
        it.lastCorruptTurn = s.turn;
      }
    }
    upsertWatch(s, { key: watchKey, text: watchText, severity: 'high' });
    clampAll(s);
    const posBits = [];
    Object.keys(visible).forEach(function (k) {
      if (k === 'funds') return;
      if (!D.FACTIONS[k] && !FX_META[k]) return;
      const f = formatDelta(k, visible[k]);
      posBits.push(f.label + ' ' + f.text);
    });
    addNews(s, { source: 'pro', title: (st.entityName || '合作方') + '与足协达成「' + (def.coverName || def.name) + '」合作', summary: (def.coverDesc || def.desc) + ' 首期支持资金 ' + def.gain + ' 亿元已到位，双方表示将围绕足球改革发展深化合作。', tone: 'pos', tag: '合作' });
    if (st.entityId && s.enterprises && s.enterprises.items && s.enterprises.items[st.entityId]) {
      const it = s.enterprises.items[st.entityId];
      it.loyalty = clamp(round1((it.loyalty || 50) + 4), 0, 100);
    }
    const goodTexts = getBenefitTexts(def.publicEffects || {});
    return {
      ok: true, tone: 'pos', def: def, tokens: tokens, source: st.source || '', evidence: evidence,
      message: '已接受「' + (def.coverName || def.name) + '」合作支持：资金 +' + def.gain + ' 亿元已到账' + (st.source ? '（合作方：' + st.source + '）' : '') + (goodTexts.length ? '；合作也将带来' + goodTexts.join('、') : '') + '；合作记录已归档，将在任期结束时计入历史评价。'
    };
  }
  // 只签公开合作：拿到公开支持资金 + 对足球的正向收益，不进暗账、不承担额外安排
  function commitCleanCooperation(s, actId) {
    const def = CORRUPTION_MAP[actId];
    if (!def) return { ok: false, reason: '未知合作' };
    const st = getCorruptionActState(s, actId);
    if (!st.ok) return { ok: false, reason: st.reason };
    const c = ensureCorruptionState(s);
    const gain = st.publicGain;
    s.ap = Math.max(0, (s.ap || 0) - 1);
    const visible = Object.assign({ funds: gain }, def.publicEffects || {});
    const tokens = applyRawEffects(s, visible);
    c.cleanPacts.push({
      turn: s.turn, kind: def.id, name: def.name, coverName: def.coverName || def.name,
      coverDesc: def.coverDesc || def.desc, source: st.source || '', scope: st.scope,
      gain: gain, effects: clone(def.publicEffects || {})
    });
    c.publicGainTotal = round1((c.publicGainTotal || 0) + gain);
    if (def.scope === 'enterprise' && st.entityId && ENTERPRISE_MAP[st.entityId]) {
      const it = s.enterprises && s.enterprises.items ? s.enterprises.items[st.entityId] : null;
      if (it) {
        it.relation = clamp(round1(it.relation + (def.entRelationGain || 3)), 0, 100);
        it.willing = clamp(round1(it.willing + (def.entWillingGain || 2)), 8, 96);
      }
    }
    clampAll(s);
    const goodTexts = getBenefitTexts(def.publicEffects || {});
    addNews(s, {
      source: (st.scope === 'vice' || st.scope === 'enterprise') ? 'pro' : 'official',
      title: (st.entityName || '合作方') + '与足协签署「' + (def.coverName || def.name) + '」公开合作协议',
      summary: (def.coverDesc || def.desc) + ' 双方按公开、透明、合规的原则签约：支持资金 ' + gain + ' 亿元进入足协账户，用于足球发展与项目落地，合作过程接受审计与社会监督。',
      tone: 'pos', tag: '合作'
    });
    return {
      ok: true, tone: 'pos', clean: true, def: def, tokens: tokens, source: st.source || '',
      message: '已与' + (st.entityName || '合作方') + '签署「' + (def.coverName || def.name) + '」公开合作：支持资金 +' + gain + ' 亿元已到账' + (goodTexts.length ? '；' + goodTexts.join('、') : '') + '。合作公开透明，资金接受审计监督。'
    };
  }
  // 任期后段 / 离任 / 离任审计：把当初只展示了“好的一面”的合作逐笔翻出来
  function processOldDeals(s, stage) {
    const c = ensureCorruptionState(s);
    if (!c.acts.length) return null;
    const pending = c.acts.filter(function (a) { return a.deferred && !a.settled && Object.keys(a.deferred).length; });
    if (!pending.length) return null;
    const sumAll = function (list, ratio) {
      const acc = {};
      list.forEach(function (a) {
        Object.keys(a.deferred).forEach(function (k) {
          if (k === 'risk') return;
          acc[k] = (acc[k] || 0) + (a.deferred[k] || 0) * ratio;
        });
      });
      return acc;
    };
    if (stage === 'late') {
      if (s.flags.oldDealsLate) return null;
      s.flags.oldDealsLate = true;
      const half = sumAll(pending, 0.5);
      Object.keys(half).forEach(function (k) { half[k] = round2(half[k]); });
      applyRawEffects(s, half);
      s.political = clamp(round1(s.political - 1.5), 0, 100);
      addNews(s, { source: 'pro', title: '任期后半程：足协多项社会合作被媒体逐条复盘', summary: '随着任期进入后半程，媒体与业内人士开始重新审视此前签署的赞助、顾问与工程合作：一些当时被视作“雪中送炭”的资源，如今被追问决策过程与利益关联。', tone: 'neg', tag: '监督' });
      generateInfluencerPosts(s, { kind: 'pressure', factions: ['media'], label: '足协旧合作被翻出' });
      return { stage: 'late', count: pending.length };
    }
    if (stage === 'exit' || stage === 'final') {
      if (s.flags.oldDealsExposed) return null;
      s.flags.oldDealsExposed = true;
      const full = sumAll(pending, 1);
      Object.keys(full).forEach(function (k) { full[k] = round2(full[k]); });
      applyRawEffects(s, full);
      c.acts.forEach(function (a) { a.settled = true; });
      const penalty = clamp(round1(c.score * 2.4), 2, 18);
      s.flags.legacyPenalty = Math.max(s.flags.legacyPenalty || 0, penalty);
      s.political = clamp(round1(s.political - 2.5), 0, 100);
      addNews(s, { source: 'official', title: '离任审计公布：任内部分合作项目被要求整改', summary: '审计报告指出，任内部分社会合作与资源对接存在程序不规范、利益关联未回避等问题：当时被宣传为“社会力量支持足球”的项目，如今被要求重新审查，相关资金被追缴或暂缓拨付。', tone: 'neg', tag: '监督' });
      generateInfluencerPosts(s, { kind: 'handover', actorName: '离任审计', mode: 'overturn', repealed: 1, adjusted: 0, continued: 0, kept: 0 });
      return { stage: 'exit', count: c.acts.length, penalty: penalty };
    }
    return null;
  }
  function triggerCorruptionEnding(s) {
    const c = ensureCorruptionState(s); c.caught = true;
    const confiscated = round1(c.totalGain * 1.6);
    s.funds = round1(Math.max(0, s.funds - confiscated));
    s.political = 0; s.risk = 100;
    s.metrics.integrity = clamp(s.metrics.integrity - 15, 0, 100);
    s.factions.bureau = clamp((s.factions.bureau || 50) - 25, 0, 100);
    s.factions.media = clamp((s.factions.media || 50) - 20, 0, 100);
    s.factions.local = clamp((s.factions.local || 50) - 15, 0, 100);
    const kinds = c.acts.map(function (a) { return a.kind; });
    const hasFund = kinds.indexOf('special_fund') >= 0;
    const hasEnterprise = kinds.some(function (k) { return k.indexOf('enterprise_') === 0; });
    const hasAgency = kinds.some(function (k) { return k.indexOf('agency_') === 0; });
    const hasGamble = ['referee_deal', 'match_fixing', 'betting_take'].some(function (k) { return kinds.indexOf(k) >= 0; });
    const hasSex = ['sex_trade', 'enterprise_sex', 'agency_sex', 'ent_sex_trade', 'mcn_sex_trade', 'nightclub_sex_trade'].some(function (k) { return kinds.indexOf(k) >= 0; });
    let detail = '收受贿赂、权钱交易';
    if (hasFund) detail += '、挪用青训专项资金';
    if (hasEnterprise) detail += '、收受企业干股与土地/采购寻租';
    if (hasAgency) detail += '、收受经纪公司利益';
    if (hasSex) detail += '、权色交易';
    if (hasGamble) detail += '、操纵比赛与赌球博彩';
    const reason = '纪检监察机关通报：你涉嫌严重违纪违法，经查存在' + detail + '等问题，已被开除党籍和公职，并移送检察机关依法审查起诉。违纪违法所得被全部追缴，你主导的改革成果也被蒙上阴影。';
    addNews(s, { source: 'official', title: '足协主席涉嫌严重违纪违法被立案审查调查', summary: reason + ' 纪检监察机关强调：足球领域腐败、赌球与权色交易破坏公平竞赛与青训根基，必须一查到底、绝不姑息。', tone: 'neg', tag: '监督' });
    const go = forceGameOver(s, reason);
    const ev = go.evaluation;
    ev.total = Math.min(ev.total, 12); ev.grade = 'E'; ev.eligible = false;
    ev.legacy = { title: '贪腐落马 · 警示结局', desc: '权力是人民赋予的，却被你当成了寻租工具。无论此前有多少改革成绩，贪腐、权钱与权色交易都让一切蒙尘——这是给后来者最沉重的警示。' };
    ev.reasons = [reason].concat(ev.reasons || []);
    s.gameOver.evaluation = ev; s.lastEvaluation = ev;
    if (s.termEvaluations && s.termEvaluations.length) s.termEvaluations[s.termEvaluations.length - 1] = ev;
    go.corruptionEnding = {
      acts: c.acts.map(function (a) { return { name: a.name, gain: a.gain, risk: a.risk, turn: a.turn, evidence: a.evidence }; }),
      score: c.score, totalGain: c.totalGain, confiscated: confiscated, evidence: c.evidence.slice(),
      warning: '贪腐、权钱交易、权色交易没有赢家：伸出去的手，迟早要被抓住。'
    };
    go.reason = reason;
    return go;
  }
  function checkCorruptionAtEndTurn(s) {
    const c = ensureCorruptionState(s);
    if (!c.acts.length || c.caught) return null;
    const info = getCorruptionRisk(s);
    if (chance(s, info.chance)) return triggerCorruptionEnding(s);
    if (info.chance >= 0.2) s.metrics.mediaSelf = clamp(s.metrics.mediaSelf - 0.5, 0, 100);
    return null;
  }

  /* ============================================================
   * 企业投资与产业招商
   * ============================================================ */
  function createEnterpriseItem(s, def) {
    const fit = enterpriseSectorFit(s, def);
    const pol = policyLevel(s, 'enterprise_invest');
    return {
      id: def.id, relation: def.relation,
      willing: clamp(round1(def.willingBase + fit * 0.55 + pol * 3), 12, 94),
      lastTurn: -99, lastKind: null, totalInvested: 0, signedCount: 0, completed: 0,
      influence: 0, insiders: 0, loyalty: 58, lastMoveTurn: -99
    };
  }
  function createEnterprisesState(s) {
    const st = { items: {}, deals: [], history: [], politics: [], stats: { totalInvested: 0, totalDeals: 0, expired: 0, exited: 0, lastTurn: 0 }, lastReport: null };
    ENTERPRISES.forEach(function (def) { st.items[def.id] = createEnterpriseItem(s, def); });
    return st;
  }
  function ensureEnterprisesState(s) {
    if (!s.enterprises) s.enterprises = createEnterprisesState(s);
    const st = s.enterprises;
    if (!st.items) st.items = {};
    if (!Array.isArray(st.deals)) st.deals = [];
    if (!Array.isArray(st.history)) st.history = [];
    if (!Array.isArray(st.politics)) st.politics = [];
    if (!st.stats) st.stats = { totalInvested: 0, totalDeals: 0, expired: 0, exited: 0, lastTurn: 0 };
    ['totalInvested', 'totalDeals', 'expired', 'exited', 'lastTurn'].forEach(function (k) { if (typeof st.stats[k] !== 'number') st.stats[k] = 0; });
    ENTERPRISES.forEach(function (def) {
      if (!st.items[def.id]) st.items[def.id] = createEnterpriseItem(s, def);
      const it = st.items[def.id];
      if (typeof it.relation !== 'number') it.relation = def.relation;
      if (typeof it.willing !== 'number') it.willing = clamp(round1(def.willingBase + enterpriseSectorFit(s, def) * 0.55 + policyLevel(s, 'enterprise_invest') * 3), 12, 94);
      if (typeof it.totalInvested !== 'number') it.totalInvested = 0;
      if (typeof it.signedCount !== 'number') it.signedCount = 0;
      if (typeof it.completed !== 'number') it.completed = 0;
      if (it.lastTurn == null) it.lastTurn = -99;
      if (typeof it.influence !== 'number') it.influence = 0;
      if (typeof it.insiders !== 'number') it.insiders = 0;
      if (typeof it.loyalty !== 'number') it.loyalty = 58;
      if (it.lastMoveTurn == null) it.lastMoveTurn = -99;
    });
    st.deals = st.deals.filter(function (d) { return ENTERPRISE_MAP[d.entId] && ENTERPRISE_DEAL_MAP[d.kind]; });
    return st;
  }

  const SECTOR_POLITICS = D.SECTOR_POLITICS || {};
  function getSectorPolitics(def) {
    return SECTOR_POLITICS[def.sector] || { backFaction: 'capital', label: '资本与俱乐部', capture: 0.6, agenda: '行业利益', motive: '' };
  }
  // 综合成绩体感：国字号战力与近期战报、球迷信任、联赛环境共同决定；企业、派系与国企都看它站队
  function getTeamPerformance(s) {
    const m = s.metrics;
    const nat = nationalResultScore(s);
    let v = 50 + (m.seniorStrength - 52) * 1.5 + (nat - 50) * 0.28 + (m.fanTrust - 45) * 0.22 + (m.leagueHealth - 45) * 0.16;
    const last = (s.national && s.national.results && s.national.results[0]) || null;
    if (last && last.team === 'senior' && last.tier <= 2) v -= 5;
    if (last && last.team === 'senior' && last.tier >= 4) v += 4;
    return clamp(round1(v), 0, 100);
  }
  // 其他派系的阻抗：普通/困难难度下，既得利益派系会消极执行、掣肘改革；困难难度更强
  const DIFFICULTY_RESIST = { trial: 0.2, standard: 1.0, hard: 1.6 };
  function getFactionResistance(s) {
    const diff = s.difficulty || 'standard';
    const threshold = diff === 'hard' ? 50 : diff === 'standard' ? 46 : 34;
    const dissenting = FACTION_IDS.filter(function (f) { return (s.factions[f] || 0) < threshold; });
    let penalty = 0, politicalDrain = 0, mediaDrain = 0;
    if (diff === 'hard') { penalty = 0.14 + dissenting.length * 0.045; politicalDrain = 0.4 + dissenting.length * 0.12; mediaDrain = 0.2 + dissenting.length * 0.06; }
    else if (diff === 'standard') { penalty = 0.06 + dissenting.length * 0.035; politicalDrain = 0.25 + dissenting.length * 0.1; mediaDrain = 0.1 + dissenting.length * 0.04; }
    else { penalty = 0.015 + dissenting.length * 0.012; politicalDrain = 0.05 + dissenting.length * 0.03; mediaDrain = 0; }
    penalty = clamp(penalty, 0, diff === 'hard' ? 0.38 : diff === 'standard' ? 0.24 : 0.08);
    // 每个派系的“消极执行”落到具体环节，不再是只有提示、没有影响：
    // 各派系关系低于阈值时，会在各自掌管的领域拖慢改革、消耗相应指标（每季度按一半速率结算）。
    const diffScale = diff === 'hard' ? 1.6 : diff === 'standard' ? 1.0 : 0.3;
    const frictions = {};
    const factionEffects = [];
    const addF = function (obj, key, val) { if (!val) return; obj[key] = round3((obj[key] || 0) + val * diffScale * 0.5); };
    if (dissenting.indexOf('bureau') >= 0) {
      addF(frictions, 'seniorStrength', -0.16); addF(frictions, 'political', -0.12);
      factionEffects.push({ faction: 'bureau', name: D.FACTIONS.bureau.name, effect: '国字号集训与行政审批“慢半拍”：男足备战效率下降，政治资本被消耗' });
    }
    if (dissenting.indexOf('edu') >= 0) {
      addF(frictions, 'campusCoverage', -0.35); addF(frictions, 'youthQuality', -0.22); addF(frictions, 'balance', -0.25);
      factionEffects.push({ faction: 'edu', name: D.FACTIONS.edu.name, effect: '校园足球与学籍协调遇阻：校园覆盖与青训质量增长放缓，体教融合受拖累' });
    }
    if (dissenting.indexOf('local') >= 0) {
      addF(frictions, 'cityBrand', -0.35); addF(frictions, 'fanTrust', -0.1);
      factionEffects.push({ faction: 'local', name: D.FACTIONS.local.name, effect: '地方承办与配套配合降温：足球城品牌与城市落地推进受阻' });
    }
    if (dissenting.indexOf('capital') >= 0) {
      addF(frictions, 'commercial', -0.35); addF(frictions, 'leagueHealth', -0.16);
      factionEffects.push({ faction: 'capital', name: D.FACTIONS.capital.name, effect: '俱乐部与投资人不愿配合新政：商业价值与联赛健康增长放缓' });
    }
    if (dissenting.indexOf('grassroots') >= 0) {
      addF(frictions, 'youthPop', -0.08); addF(frictions, 'youthQuality', -0.16); addF(frictions, 'coachQuality', -0.12);
      factionEffects.push({ faction: 'grassroots', name: D.FACTIONS.grassroots.name, effect: '基层青训与足校消极应付：青训人口、青训质量与教练水平提升变慢' });
    }
    if (dissenting.indexOf('media') >= 0) {
      factionEffects.push({ faction: 'media', name: D.FACTIONS.media.name, effect: '官媒与自媒体持续质疑：官媒评价与自媒体口碑每阶段被拉低' });
    }
    if (dissenting.indexOf('players') >= 0) {
      addF(frictions, 'players', -0.35); addF(frictions, 'seniorStrength', -0.08);
      factionEffects.push({ faction: 'players', name: D.FACTIONS.players.name, effect: '球员与教练对前景不安：球员关系与国家队状态受到牵动' });
    }
    Object.keys(frictions).forEach(function (k) { frictions[k] = round3(frictions[k]); });
    return {
      difficulty: diff, threshold: threshold, dissenting: dissenting,
      names: dissenting.map(function (f) { return D.FACTIONS[f].name; }),
      penalty: round2(penalty), politicalDrain: round2(politicalDrain), mediaDrain: round2(mediaDrain),
      frictions: frictions, factionEffects: factionEffects,
      text: dissenting.length ? dissenting.map(function (f) { return D.FACTIONS[f].short; }).join('、') : '暂无'
    };
  }
  function enterpriseSectorFit(s, def) {
    const m = s.metrics, f = s.factions || {};
    const pol = policyLevel(s, 'enterprise_invest');
    let v = 0;
    if (def.sector === 'realestate') {
      v = (m.commercial - 45) * 0.18 + (hasCityPhase(s, 1) ? 7 : -5) + (m.leagueHealth - 45) * 0.12 + policyLevel(s, 'key_cities') * 2.2 + ((f.local || 50) - 50) * 0.12 + pol * 1.2 + Math.min(4, Math.max(0, getCityList(s).length - 1) * 2);
    } else if (def.sector === 'ecommerce') {
      v = (m.commercial - 42) * 0.28 + (m.fanTrust - 45) * 0.2 + (m.mediaSelf - 45) * 0.12 + policyLevel(s, 'tv_rights') * 1.6 + policyLevel(s, 'industry_sponsor') * 1.4 + pol * 1.0;
    } else if (def.sector === 'tech') {
      v = (m.youthQuality - 40) * 0.18 + (m.coachQuality - 38) * 0.14 + (m.commercial - 42) * 0.15 + (m.leagueHealth - 45) * 0.08 + policyLevel(s, 'youth_league') * 1.2 + policyLevel(s, 'coach_pipeline') * 1.2 + policyLevel(s, 'technical_style') * 1.0 + pol * 1.0;
    } else if (def.sector === 'energy') {
      v = (s.political - 50) * 0.22 + ((f.bureau || 50) - 50) * 0.18 + ((f.local || 50) - 50) * 0.18 + (getEffBrand(s) - 50) * 0.08 + policyLevel(s, 'key_cities') * 1.8 + pol * 1.5 - Math.max(0, s.risk - 55) * 0.15;
    } else if (def.sector === 'soe') {
      v = (s.political - 50) * 0.2 + ((f.bureau || 50) - 50) * 0.16 + (m.balance - 45) * 0.12 + (m.integrity - 47) * 0.1 + policyLevel(s, 'key_cities') * 1.6 + policyLevel(s, 'industry_sponsor') * 1.0 + pol * 1.8;
    } else if (def.sector === 'foreign') {
      v = (m.integrity - 47) * 0.32 + (m.commercial - 42) * 0.2 + (m.mediaSelf - 45) * 0.1 + (48 - Math.min(100, Math.max(0, s.risk))) * 0.14 + ((f.media || 50) - 50) * 0.06 + pol * 1.2 - (s.flags && s.flags.investigationDue ? 10 : 0) - (s.corruption && s.corruption.acts && s.corruption.acts.length ? 4 : 0);
    } else if (def.sector === 'private') {
      v = (m.leagueHealth - 45) * 0.26 + (m.fanTrust - 45) * 0.16 + ((f.capital || 50) - 50) * 0.14 + (m.commercial - 42) * 0.16 + policyLevel(s, 'industry_sponsor') * 1.2 + pol * 0.8;
    }
    return round1(v);
  }
  function enterpriseTargetWilling(s, def, relation) {
    const fit = enterpriseSectorFit(s, def);
    const pol = policyLevel(s, 'enterprise_invest');
    const ad = (s.flags && s.flags.actionsDone) || {};
    const roadshow = Math.min(3, ad.investor_roadshow || 0);
    const service = Math.min(3, ad.enterprise_service || 0);
    const activeCount = (s.enterprises && Array.isArray(s.enterprises.deals)) ? s.enterprises.deals.filter(function (d) { return d.entId === def.id; }).length : 0;
    let v = def.willingBase + fit * 0.55 + (relation - def.relation) * 0.22 + pol * 3 + roadshow * 1.5 + service * 1.2 - Math.min(4, activeCount * 1.2);
    if (def.sector === 'foreign' && (s.metrics.integrity < 40 || s.risk > 65)) v -= 12;
    // 企业不为“爱”投资：没有成绩，投资意愿同步降温；成绩好则加码
    const perf = getTeamPerformance(s);
    if (perf < 44) v -= (44 - perf) * 0.45;
    else if (perf >= 56) v += (perf - 56) * 0.28;
    const it = s.enterprises && s.enterprises.items ? s.enterprises.items[def.id] : null;
    if (it && typeof it.loyalty === 'number' && it.loyalty < 42) v -= 6;
    if (def.sector === 'soe') v = Math.min(v, 80); // 国企/央企投资审慎、体量有限
    return clamp(round1(v), 8, 96);
  }

  function scaleEffectMap(obj, k) {
    const out = {};
    Object.keys(obj || {}).forEach(function (key) { out[key] = Math.round(obj[key] * k * 100) / 100; });
    return out;
  }
  function mergeEffectMap(a, b) {
    const out = {};
    [a, b].forEach(function (o) { Object.keys(o || {}).forEach(function (k) { out[k] = (out[k] || 0) + o[k]; }); });
    return out;
  }
  function buildEnterpriseDealEffects(def, kind, total, size) {
    const sector = def.sector;
    let imm = {}, ong = {};
    if (kind === 'sponsor') {
      imm = { commercial: 1.0, mediaSelf: 1.0, mediaOfficial: 0.5, fanTrust: 0.6, capital: 1.2 };
      ong = { commercial: 0.22, mediaSelf: 0.12, fanTrust: 0.08 };
      if (sector === 'ecommerce') { imm = mergeEffectMap(imm, { commercial: 0.4, fanTrust: 0.4 }); ong = mergeEffectMap(ong, { commercial: 0.05 }); }
      else if (sector === 'energy') { imm = mergeEffectMap(imm, { mediaOfficial: 0.4 }); ong = mergeEffectMap(ong, { mediaOfficial: 0.04 }); }
      else if (sector === 'foreign') { imm = mergeEffectMap(imm, { mediaSelf: 0.3 }); ong = mergeEffectMap(ong, { mediaSelf: 0.04 }); }
      else if (sector === 'tech') { imm = mergeEffectMap(imm, { commercial: 0.2, mediaOfficial: 0.2 }); }
      else if (sector === 'soe') { imm = mergeEffectMap(imm, { capital: 0.2, political: 0.2 }); }
      else if (sector === 'private') { imm = mergeEffectMap(imm, { fanTrust: 0.3 }); }
      else if (sector === 'realestate') { imm = mergeEffectMap(imm, { local: 0.4, commercial: 0.2 }); }
    } else if (kind === 'club') {
      imm = { leagueHealth: 1.4, commercial: 0.8, fanTrust: 0.6, capital: 1.8, players: 0.8 };
      ong = { leagueHealth: 0.3, commercial: 0.12 };
      if (sector === 'foreign') { imm = mergeEffectMap(imm, { mediaSelf: 0.4, commercial: 0.3 }); ong = mergeEffectMap(ong, { commercial: 0.04 }); }
      else if (sector === 'realestate') { imm = mergeEffectMap(imm, { local: 0.6, risk: 0.8 }); ong = mergeEffectMap(ong, { leagueHealth: 0.04 }); }
      else if (sector === 'private') { imm = mergeEffectMap(imm, { fanTrust: 0.4, players: 0.4, risk: 0.3 }); }
      else if (sector === 'soe') { imm = mergeEffectMap(imm, { political: 0.3, local: 0.4 }); }
      else if (sector === 'ecommerce' || sector === 'tech') { imm = mergeEffectMap(imm, { commercial: 0.2 }); }
    } else if (kind === 'youth') {
      imm = { youthQuality: 0.7, youthPop: 0.25, campusCoverage: 0.9, coachQuality: 0.5, edu: 1.2, grassroots: 1.2, balance: 0.4 };
      ong = { youthQuality: 0.2, youthPop: 0.05, campusCoverage: 0.2, coachQuality: 0.12 };
      if (sector === 'tech') { imm = mergeEffectMap(imm, { coachQuality: 0.4, youthQuality: 0.2 }); ong = mergeEffectMap(ong, { coachQuality: 0.05 }); }
      else if (sector === 'soe') { imm = mergeEffectMap(imm, { campusCoverage: 0.4, balance: 0.3 }); ong = mergeEffectMap(ong, { campusCoverage: 0.06 }); }
      else if (sector === 'ecommerce') { imm = mergeEffectMap(imm, { fanTrust: 0.3, mediaSelf: 0.3 }); }
      else if (sector === 'energy') { imm = mergeEffectMap(imm, { youthPop: 0.1 }); }
      else if (sector === 'foreign') { imm = mergeEffectMap(imm, { coachQuality: 0.3, mediaSelf: 0.2 }); }
      else if (sector === 'private') { imm = mergeEffectMap(imm, { youthPop: 0.15 }); }
    } else if (kind === 'city') {
      const debtCut = round1(Math.min(12, total * 0.18));
      imm = { cityBrand: 2.5, cityQuality: 1.8, cityTourismMult: 0.03, cityJobsMult: 0.03, cityTaxMult: 0.03, local: 2.2, capital: 1.2, mediaSelf: 0.5, commercial: 0.4, cityDebt: -debtCut };
      ong = { cityBrand: 0.3, cityQuality: 0.15, local: 0.15 };
      if (sector === 'realestate') { imm = mergeEffectMap(imm, { cityAuthenticity: -1.5, risk: 1.0 }); }
      else if (sector === 'energy') { imm = mergeEffectMap(imm, { mediaOfficial: 0.4 }); ong = mergeEffectMap(ong, { cityBrand: 0.05 }); }
      else if (sector === 'soe') { imm = mergeEffectMap(imm, { local: 0.5, mediaOfficial: 0.3 }); }
      else if (sector === 'foreign') { imm = mergeEffectMap(imm, { cityTourismMult: 0.01, mediaSelf: 0.3 }); }
      else if (sector === 'tech') { imm = mergeEffectMap(imm, { cityQuality: 0.3, mediaSelf: 0.2 }); }
    } else if (kind === 'overseas') {
      imm = { commercial: 0.9, mediaSelf: 1.0, youthQuality: 0.25, coachQuality: 0.3, fanTrust: 0.4, capital: 1.0, mediaOfficial: 0.3 };
      ong = { commercial: 0.1, mediaSelf: 0.08, youthQuality: 0.05 };
      if (sector === 'foreign') { imm = mergeEffectMap(imm, { commercial: 0.4, mediaSelf: 0.2 }); }
      else if (sector === 'tech') { imm = mergeEffectMap(imm, { coachQuality: 0.3 }); }
      else if (sector === 'ecommerce') { imm = mergeEffectMap(imm, { fanTrust: 0.3, commercial: 0.3 }); }
      else if (sector === 'energy') { imm = mergeEffectMap(imm, { mediaOfficial: 0.3 }); }
    }
    return { immediate: scaleEffectMap(imm, size), ongoing: scaleEffectMap(ong, size) };
  }
  function buildEnterpriseDealPreview(s, def, dt, item) {
    const prefer = (def.prefer && def.prefer[dt.id]) || 1;
    const pol = policyLevel(s, 'enterprise_invest');
    let raw = dt.base * def.scale * prefer * (0.72 + item.willing / 100 * 0.62) * (0.86 + item.relation / 100 * 0.3) * (1 + pol * 0.06);
    // 国企/央企的投资力度不可能像其他行业企业那么大：体量更小、更稳健
    const soeLimited = def.sector === 'soe';
    if (soeLimited) raw *= 0.55;
    const total = round1(clamp(raw, dt.base * (soeLimited ? 0.22 : 0.45), dt.base * 2.6));
    const signing = round1(total * 0.3);
    const perStage = round1(total * 0.7 / dt.stages);
    const size = clamp(total / dt.base, 0.5, 2.8);
    const eff = buildEnterpriseDealEffects(def, dt.id, total, size);
    return {
      entId: def.id, kind: dt.id, kindName: dt.name, stages: dt.stages, total: total, signing: signing, perStage: perStage,
      scale: round1(size), immediate: eff.immediate, ongoing: eff.ongoing, demand: def.demand, riskNote: def.riskNote, prefer: prefer,
      reqWilling: dt.reqWilling, willing: item.willing, relation: item.relation, soeLimited: soeLimited
    };
  }
  function getEnterpriseDealState(s, entId, kind) {
    const def = ENTERPRISE_MAP[entId], dt = ENTERPRISE_DEAL_MAP[kind];
    if (!def || !dt) return { ok: false, reason: '未知企业或合作方式' };
    const es = ensureEnterprisesState(s), item = es.items[entId];
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'economy') reasons.push('你现在的职务是「' + dep.role + '」，产业招商与企业投资由产业与足球城办公室分管');
    if (s.events.pending && s.events.pending.length) reasons.push('请先处理待办事件');
    const activeDeals = es.deals.filter(function (d) { return d.entId === entId; });
    const activeSameKind = activeDeals.filter(function (d) { return d.kind === kind; })[0];
    if (activeSameKind) reasons.push('该企业已有在执行中的「' + (ENTERPRISE_DEAL_MAP[activeSameKind.kind] ? ENTERPRISE_DEAL_MAP[activeSameKind.kind].name : activeSameKind.kind) + '」协议（剩余 ' + activeSameKind.remaining + ' 阶段），同方向到期后可再签');
    const exclusiveDeal = dt.exclusive ? es.deals.filter(function (d) { return d.kind === kind && d.entId !== entId; })[0] : null;
    if (exclusiveDeal) reasons.push('「' + dt.name + '」为独家权益，已由' + exclusiveDeal.entName + '签约（剩余 ' + exclusiveDeal.remaining + ' 阶段）');
    const detail = getDetailState(s, 'enterprise', 'enterprise_deal', { ap: 1, maxPerTurn: 99 });
    if (!detail.ok) reasons.push(detail.reason);
    if (item.willing < dt.reqWilling) reasons.push('企业投资意愿不足（需 ' + dt.reqWilling + '，当前 ' + Math.round(item.willing) + '）');
    if (kind === 'city' && !(hasCityPhase(s, 1) || policyLevel(s, 'key_cities') > 0)) reasons.push('需先启动足球城项目，或实施「全国足球重点城市」政策');
    if (kind === 'overseas' && !(policyLevel(s, 'study_abroad') >= 1 || policyLevel(s, 'foreign_stars') >= 1 || policyLevel(s, 'enterprise_invest') >= 2)) reasons.push('需先实施「留洋与海外青训」或「外援与球星战略」，或「体育产业招商与企业投资」达到 Lv.2');
    const preview = buildEnterpriseDealPreview(s, def, dt, item);
    return {
      ok: reasons.length === 0, reason: reasons.join('；'), preview: preview, willing: round1(item.willing), relation: round1(item.relation),
      activeDeal: activeSameKind || activeDeals[0] || null, activeDeals: activeDeals, exclusive: !!dt.exclusive, exclusiveDeal: exclusiveDeal || null,
      apCost: detail.apCost, first: detail.first, catUsed: detail.catUsed, catCap: detail.catCap, categoryName: detail.categoryName
    };
  }
  function signEnterpriseDeal(s, entId, kind) {
    const def = ENTERPRISE_MAP[entId], dt = ENTERPRISE_DEAL_MAP[kind];
    const st = getEnterpriseDealState(s, entId, kind);
    if (!st.ok) return { ok: false, reason: st.reason };
    const es = ensureEnterprisesState(s), item = es.items[entId], pv = st.preview;
    const done = consumeDetail(s, 'enterprise', 'enterprise_deal', { ap: 1, maxPerTurn: 99 });
    if (!done.ok) return { ok: false, reason: done.reason };
    const tokens = applyRawEffects(s, Object.assign({}, pv.immediate, { funds: pv.signing }));
    if (kind === 'club') {
      const boost = round1(1.6 * pv.scale);
      getAllProClubs(s).forEach(function (c) { c.health = clamp(round1((c.health || 60) + boost), 0, 100); });
    }
    if (kind === 'overseas' && s.overseas && s.overseas.leagues) {
      const boost = round1((def.sector === 'foreign' ? 0.9 : 0.45) * pv.scale);
      Object.keys(s.overseas.leagues).forEach(function (k) { s.overseas.leagues[k].relation = clamp(round1(s.overseas.leagues[k].relation + boost), 0, 100); });
    }
    const sectorDef = ENTERPRISE_SECTORS[def.sector] || { name: def.sector };
    const deal = {
      id: 'ed' + s.turn + '_' + entId + '_' + kind + '_' + (es.stats.totalDeals + 1),
      entId: entId, entName: def.name, sector: def.sector, sectorName: sectorDef.name,
      kind: kind, kindName: dt.name, exclusive: !!dt.exclusive, startTurn: s.turn, stages: dt.stages, remaining: dt.stages,
      total: pv.total, signing: pv.signing, perStage: pv.perStage, ongoing: pv.ongoing, signedTurn: s.turn
    };
    es.deals.push(deal);
    es.stats.totalInvested = round1((es.stats.totalInvested || 0) + pv.total);
    es.stats.totalDeals = (es.stats.totalDeals || 0) + 1;
    item.totalInvested = round1((item.totalInvested || 0) + pv.total);
    item.signedCount = (item.signedCount || 0) + 1;
    item.lastTurn = s.turn; item.lastKind = kind;
    item.relation = clamp(round1(item.relation + (def.sector === 'soe' ? 4 : 5)), 0, 100);
    item.willing = clamp(round1(item.willing - 4), 8, 96);
    es.history.unshift({ turn: s.turn, entId: entId, entName: def.name, sector: def.sector, sectorName: sectorDef.name, kind: kind, kindName: dt.name, total: pv.total, signing: pv.signing, perStage: pv.perStage, text: def.name + '与足协签署「' + dt.name + '」' + (dt.exclusive ? '（独家权益）' : '') + '协议，合作总额 ' + pv.total + ' 亿元', tone: 'pos', type: 'sign' });
    if (es.history.length > 30) es.history.length = 30;
    addNews(s, { source: (kind === 'youth' || kind === 'overseas') ? 'official' : 'pro', title: def.name + '签约「' + dt.name + '」' + (dt.exclusive ? '（独家权益）' : '') + '：合作总额 ' + pv.total + ' 亿元', summary: def.name + '（' + sectorDef.name + ' · ' + def.scaleLabel + '）与足协达成合作，首期到账 ' + pv.signing + ' 亿元，合同期 ' + dt.stages + ' 个阶段，每阶段计入足协收入 ' + pv.perStage + ' 亿元。企业关注：' + def.demand + '。' + (dt.exclusive ? ' 该合作属于独家权益，合同期内其他企业不能再签约同类冠名赞助。' : ' 该方向为非独家合作，其他企业仍可分别洽谈。'), tone: 'pos', tag: '企业投资' });
    const backlash = triggerFactionBacklash(s, '「' + def.name + ' · ' + dt.name + '」签约', pv.immediate || {}, { enterprise: def.id });
    const posts = generateInfluencerPosts(s, { kind: 'enterprise', entName: def.name, dealName: dt.name, sectorName: sectorDef.name });
    if (pv.soeLimited) {
      es.history.unshift({ turn: s.turn, entId: entId, entName: def.name, sector: def.sector, sectorName: sectorDef.name, kind: kind, kindName: dt.name, total: pv.total, signing: pv.signing, perStage: pv.perStage, text: def.name + '（国企/央企）审慎推进「' + dt.name + '」，投资体量小于行业企业，但不谋求控制足协权力', tone: 'neu', type: 'soe_sign' });
    }
    clampAll(s);
    const newAch = checkAchievements(s);
    return {
      ok: true, deal: deal, tokens: tokens, newAchievements: newAch, backlash: backlash, posts: posts, apCost: done.apCost, combo: done.apCost === 0,
      message: def.name + '签约「' + dt.name + '」' + (dt.exclusive ? '（独家权益）' : '') + '：合作总额 ' + pv.total + ' 亿元，首期到账 ' + pv.signing + ' 亿元，每阶段收入 +' + pv.perStage + ' 亿元（共 ' + dt.stages + ' 阶段）' + (dt.exclusive ? ' · 该方向同时间仅限 1 家企业签约' : ' · 该方向可与多家企业同时合作') + (pv.soeLimited ? ' · 国企/央企投资审慎、体量有限，不涉及控制权安排' : '') + (done.apCost === 0 ? ' · 本板块顺势洽谈，不额外扣行动点' : ' · 行动点 -1')
    };
  }
  function getEnterpriseIncomeDetail(s) {
    const es = ensureEnterprisesState(s);
    const deals = round1(es.deals.reduce(function (a, d) { return a + (d.perStage || 0); }, 0));
    let relSum = 0, willSum = 0, n = 0;
    ENTERPRISES.forEach(function (def) {
      const it = es.items[def.id]; if (!it) return;
      relSum += it.relation; willSum += it.willing; n++;
    });
    return {
      base: ENTERPRISE_BASE_INCOME, deals: deals, total: round1(ENTERPRISE_BASE_INCOME + deals),
      activeCount: es.deals.length, avgRelation: n ? round1(relSum / n) : 0, avgWilling: n ? round1(willSum / n) : 0
    };
  }
  function getEnterpriseIncome(s) { return getEnterpriseIncomeDetail(s).total; }

  function runEnterpriseAction(s, actionId) {
    const es = ensureEnterprisesState(s);
    let msg = '';
    if (actionId === 'investor_roadshow') {
      ENTERPRISES.forEach(function (def) {
        const it = es.items[def.id]; if (!it) return;
        it.relation = clamp(round1(it.relation + 3), 0, 100);
        it.willing = clamp(round1(it.willing + 5), 8, 96);
      });
      addNews(s, { source: 'official', title: '足协举办体育产业招商大会：房地产、电商、科技、能源、国企、外资与民企同台', summary: '大会发布足球招商项目库与投资清单，涵盖联赛赞助、俱乐部股权、青训共建、足球城与海外合作。多家企业表达初步意向，但强调“规则要稳、账目要清”。', tone: 'pos', tag: '企业投资' });
      es.history.unshift({ turn: s.turn, type: 'action', text: '举办体育产业招商大会：各行业企业关系 +3、投资意愿 +5', tone: 'pos' });
      msg = '招商大会释放积极信号：各行业企业关系 +3、投资意愿 +5';
    } else if (actionId === 'enterprise_service') {
      ENTERPRISES.forEach(function (def) {
        const it = es.items[def.id]; if (!it) return;
        const gain = it.relation < 50 ? 7 : 4;
        it.relation = clamp(round1(it.relation + gain), 0, 100);
        it.willing = clamp(round1(it.willing + (gain >= 7 ? 4 : 2)), 8, 96);
      });
      addNews(s, { source: 'pro', title: '足协走访重点企业：现场协调注册、场地与青训补偿问题', summary: '恳谈会回应了企业在税务、赛事审批与舆情应对上的具体诉求，多家原本观望的企业表示愿意继续评估合作。', tone: 'neu', tag: '企业投资' });
      es.history.unshift({ turn: s.turn, type: 'action', text: '走访服务重点企业：关系偏冷企业 +7，其余 +4，投资意愿同步回升', tone: 'neu' });
      msg = '重点企业恳谈完成：关系偏冷企业 +7，其余 +4，投资意愿同步回升';
    }
    if (es.history.length > 30) es.history.length = 30;
    return msg;
  }

  function updateEnterprisesAtEndTurn(s, isHalfEnd) {
    if (typeof isHalfEnd !== 'boolean') isHalfEnd = true;
    const es = ensureEnterprisesState(s);
    const info = { active: es.deals.length, expired: [], risks: [] };
    if (!isHalfEnd) {
      // 轻季度：协议持续效果按半额结算，合同期与关系收敛只在半年节点推进
      es.deals.forEach(function (d) { if (d.ongoing) applyRawEffects(s, scaleEffectMap(d.ongoing, 0.5)); });
      info.active = es.deals.length;
      return info;
    }
    function pushHistory(rec) { es.history.unshift(rec); if (es.history.length > 30) es.history.length = 30; }
    // 1) 履行中的协议：持续效果 + 剩余阶段递减 + 到期
    const remain = [];
    es.deals.slice().forEach(function (d) {
      if (d.ongoing) applyRawEffects(s, d.ongoing);
      d.remaining -= 1;
      if (d.remaining <= 0) {
        const item = es.items[d.entId];
        if (item) item.completed = (item.completed || 0) + 1;
        es.stats.expired = (es.stats.expired || 0) + 1;
        const text = d.entName + '的「' + d.kindName + '」协议到期（合同总额 ' + d.total + ' 亿元），是否续约取决于关系与投资意愿';
        pushHistory({ turn: s.turn, entId: d.entId, entName: d.entName, sector: d.sector, sectorName: d.sectorName, kind: d.kind, kindName: d.kindName, total: d.total, text: text, tone: 'neu', type: 'expire' });
        addNews(s, { source: 'pro', title: d.entName + '「' + d.kindName + '」协议到期，续约待谈', summary: text + '。', tone: 'neu', tag: '企业投资' });
        info.expired.push({ entId: d.entId, entName: d.entName, kindName: d.kindName, total: d.total });
      } else remain.push(d);
    });
    es.deals = remain;
    function dropDeal(id) { es.deals = es.deals.filter(function (x) { return x.id !== id; }); }
    // 2) 行业风险：民企/房企在联赛低迷时中断俱乐部注资
    es.deals.slice().forEach(function (d) {
      if (d.kind === 'club' && (d.sector === 'private' || d.sector === 'realestate') && s.metrics.leagueHealth < 42 && chance(s, 0.22)) {
        dropDeal(d.id);
        es.stats.exited = (es.stats.exited || 0) + 1;
        const item = es.items[d.entId]; if (item) item.relation = clamp(round1(item.relation - 6), 0, 100);
        applyRawEffects(s, { leagueHealth: -1.2, fanTrust: -0.8, commercial: -0.4, mediaSelf: -0.8, players: -0.6 });
        const text = '俱乐部注资中断：' + d.entName + '因联赛环境低迷与自身资金压力，暂停「' + d.kindName + '」协议';
        pushHistory({ turn: s.turn, entId: d.entId, entName: d.entName, sector: d.sector, sectorName: d.sectorName, kind: d.kind, kindName: d.kindName, total: d.total, text: text, tone: 'neg', type: 'exit' });
        addNews(s, { source: 'pro', title: d.entName + '暂停俱乐部注资：联赛环境与资金链承压', summary: '企业方面表示将重新评估投入节奏。俱乐部欠薪与退出风险再次升温，球迷在基地门口拉起横幅。', tone: 'neg', tag: '企业投资' });
        info.risks.push({ type: 'club_exit', text: text, tone: 'neg' });
      }
    });
    // 3) 行业风险：房企参与足球城引发“以地换建”质疑
    es.deals.slice().forEach(function (d) {
      if (d.kind === 'city' && d.sector === 'realestate' && (s.metrics.integrity < 48 || s.risk > 50) && chance(s, 0.2)) {
        applyRawEffects(s, { mediaSelf: -1.4, fanTrust: -0.9, integrity: -0.6, cityAuthenticity: -1.2 });
        const text = '地产商借足球城圈地？' + d.entName + '的「' + d.kindName + '」被自媒体质疑“球场只占一个小角”，城市真实性与足协公信力受损';
        pushHistory({ turn: s.turn, entId: d.entId, entName: d.entName, sector: d.sector, sectorName: d.sectorName, kind: d.kind, kindName: d.kindName, total: d.total, text: text, tone: 'neg', type: 'land' });
        addNews(s, { source: 'self', title: '地产商借足球城圈地？' + d.entName + '项目规划图被扒', summary: '网友对比规划图发现，足球场只占配套用地一小角，大片区域是住宅与商业。足协被追问：招商引资本没错，但规则和边界在哪里？', tone: 'neg', tag: '企业投资' });
        info.risks.push({ type: 'land', text: text, tone: 'neg' });
      }
    });
    // 4) 行业风险：外资在清廉偏低或风险偏高时暂停履约并撤资
    es.deals.slice().forEach(function (d) {
      if (d.sector === 'foreign' && (s.metrics.integrity < 40 || s.risk > 65) && chance(s, 0.35)) {
        dropDeal(d.id);
        es.stats.exited = (es.stats.exited || 0) + 1;
        const item = es.items[d.entId]; if (item) item.relation = clamp(round1(item.relation - 8), 0, 100);
        applyRawEffects(s, { commercial: -0.8, mediaSelf: -1.0, fanTrust: -0.5, capital: -1.2 });
        const text = '外资撤资：' + d.entName + '在最新尽调后暂停「' + d.kindName + '」协议，撤回后续投入';
        pushHistory({ turn: s.turn, entId: d.entId, entName: d.entName, sector: d.sector, sectorName: d.sectorName, kind: d.kind, kindName: d.kindName, total: d.total, text: text, tone: 'neg', type: 'exit' });
        addNews(s, { source: 'pro', title: d.entName + '暂停合作：合规与舆情风险超出预期', summary: '外资合作方表示，国内足球领域的清廉与舆情风险难以评估，决定暂停履约并撤回后续投入。国际转播与海外渠道合作随之冻结。', tone: 'neg', tag: '企业投资' });
        info.risks.push({ type: 'foreign_exit', text: text, tone: 'neg' });
      }
    });
    // 5) 企业关系与投资意愿向目标值收敛
    ENTERPRISES.forEach(function (def) {
      const item = es.items[def.id]; if (!item) return;
      const fit = enterpriseSectorFit(s, def);
      const relTarget = clamp(round1(def.relation + fit * 0.55 + policyLevel(s, 'enterprise_invest') * 2), 15, 92);
      item.relation = clamp(round1(item.relation + (relTarget - item.relation) * 0.08), 0, 100);
      const wTarget = enterpriseTargetWilling(s, def, item.relation);
      const speed = item.willing < wTarget ? 0.32 : 0.22;
      item.willing = clamp(round1(item.willing + (wTarget - item.willing) * speed), 8, 96);
    });
    // 6) 企业政治：行业利益优先、扶持派系、安插自己人；国企不干预权力；没有成绩时所有企业都会转向
    const perf = getTeamPerformance(s);
    const politicsLog = [];
    ENTERPRISES.forEach(function (def) {
      const item = es.items[def.id]; if (!item) return;
      const sp = getSectorPolitics(def);
      const activeDeal = es.deals.some(function (d) { return d.entId === def.id; });
      const capture = def.sector === 'soe' ? 0.06 : (sp.capture != null ? sp.capture : 0.6);
      const wantInfluence = (def.scale || 1) * 10 * capture * (0.35 + item.relation / 150) + (activeDeal ? 8 * capture : 0) + (item.insiders || 0) * 4;
      item.influence = clamp(round1((item.influence || 0) + (clamp(wantInfluence, 0, 100) - (item.influence || 0)) * 0.22), 0, 100);
      // 成绩决定站队：没有成绩，忠诚度会持续下降
      let lTarget;
      if (def.sector === 'soe') lTarget = 50 + (perf - 50) * 0.95 + (item.relation - 50) * 0.25 + ((s.factions.bureau || 50) - 50) * 0.3 + policyLevel(s, 'key_cities') * 2;
      else lTarget = 50 + (perf - 50) * 0.85 + (item.relation - 50) * 0.35 + (activeDeal ? 6 : 0) + (policyLevel(s, 'industry_sponsor') + policyLevel(s, 'enterprise_invest')) * 1.5;
      const curL = item.loyalty == null ? 55 : item.loyalty;
      item.loyalty = clamp(round1(curL + (clamp(lTarget, 4, 96) - curL) * 0.28), 0, 100);
      if (def.sector === 'soe') {
        // 国企/央企：不搞政治渗透、不争控制权；但一旦没有成绩，也会转向其他派系
        if (perf < 44 || item.loyalty < 40) {
          const drop = perf < 38 ? 1.2 : 0.6;
          s.factions.bureau = clamp(round1((s.factions.bureau || 50) - drop), 0, 100);
          item.willing = clamp(round1(item.willing - 1.5), 8, 96);
          if (item.lastMoveTurn !== s.turn && chance(s, 0.4)) {
            item.lastMoveTurn = s.turn;
            addNews(s, { source: 'pro', title: '国企合作方态度转冷：成绩不及预期，开始与其他派系接触', summary: def.name + '方面表示将“重新评估合作节奏”，并与其他派系及潜在管理层保持沟通。国企/央企的投资本来就审慎、体量有限，只重政策方向与成绩；没有成绩时，他们也不会一直站在同一阵营。', tone: 'neg', tag: '企业政治' });
            politicsLog.push({ turn: s.turn, quarter: s.quarter || 0, entId: def.id, entName: def.name, sector: def.sector, faction: 'bureau', factionLabel: sp.label, kind: 'soe_switch', text: def.name + '因成绩不佳转向其他派系，国企投资进一步收紧' });
          }
        }
        return;
      }
      if (item.influence >= 22) {
        // 扶持与自己利益一致的派系
        const gainF = clamp(round1(item.influence * 0.006 + 0.1), 0, 0.6);
        s.factions[sp.backFaction] = clamp(round1((s.factions[sp.backFaction] || 50) + gainF), 0, 100);
        if (item.lastMoveTurn !== s.turn && (item.insiders || 0) < 3) {
          const installChance = clamp(0.10 + item.influence / 400 + (perf < 46 ? 0.12 : 0) + (item.relation < 45 ? 0.08 : 0), 0, 0.55);
          if (chance(s, installChance)) {
            item.insiders = (item.insiders || 0) + 1; item.lastMoveTurn = s.turn;
            s.political = clamp(round1(s.political - 0.8), 0, 100);
            s.metrics.integrity = clamp(s.metrics.integrity - 0.35, 0, 100);
            item.relation = clamp(round1(item.relation + 2), 0, 100);
            item.willing = clamp(round1(item.willing + 2), 8, 96);
            addNews(s, { source: 'pro', title: def.name + '推荐高管进入足协与联赛公司关键岗位', summary: def.name + '（' + (ENTERPRISE_SECTORS[def.sector] ? ENTERPRISE_SECTORS[def.sector].name : def.sector) + '）以“专业人才支持足球改革”名义推荐其高管出任要职，外界普遍认为其将在' + sp.agenda + '上拥有更大话语权。', tone: 'neu', tag: '企业政治' });
            politicsLog.push({ turn: s.turn, quarter: s.quarter || 0, entId: def.id, entName: def.name, sector: def.sector, faction: sp.backFaction, factionLabel: sp.label, kind: 'insider', text: def.name + '向足协安插高管（已安插 ' + item.insiders + ' 人），扶持「' + sp.label + '」' });
            return;
          }
        }
        // 没有成绩或关系转冷：企业转向扶持其他派系，向足协施压
        if ((perf < 44 || item.loyalty < 42) && item.lastMoveTurn !== s.turn && chance(s, 0.35)) {
          item.lastMoveTurn = s.turn;
          const rivals = FACTION_IDS.filter(function (f) { return f !== sp.backFaction && (s.factions[f] || 50) < 55; }).sort(function (a, b) { return (s.factions[a] || 50) - (s.factions[b] || 50); });
          const target = rivals[0] || (sp.backFaction === 'bureau' ? 'capital' : 'bureau');
          s.political = clamp(round1(s.political - 1.2), 0, 100);
          s.factions[sp.backFaction] = clamp(round1((s.factions[sp.backFaction] || 50) - 1.4), 0, 100);
          s.factions[target] = clamp(round1((s.factions[target] || 50) - 1.8), 0, 100);
          item.willing = clamp(round1(item.willing - 2.5), 8, 96);
          addNews(s, { source: 'self', title: def.name + '被曝接触其他派系：不会“为爱投资”，没有成绩就换边', summary: '知情人士称，' + def.name + '已开始向' + (D.FACTIONS[target] ? D.FACTIONS[target].name : target) + '等派系释放善意，并暂缓部分新增合作评估。业内人士直言：企业投资足球首先看重行业利益与回报，没有成绩和回报，转身比谁都快。', tone: 'neg', tag: '企业政治' });
          politicsLog.push({ turn: s.turn, quarter: s.quarter || 0, entId: def.id, entName: def.name, sector: def.sector, faction: target, factionLabel: (D.FACTIONS[target] ? D.FACTIONS[target].name : target), kind: 'switch', text: def.name + '转向扶持「' + (D.FACTIONS[target] ? D.FACTIONS[target].name : target) + '」，并暂缓新增合作' });
        }
      } else if (perf < 40 && chance(s, 0.2)) {
        item.willing = clamp(round1(item.willing - 1.5), 8, 96);
      }
    });
    if (politicsLog.length) {
      es.politics = (es.politics || []).concat(politicsLog).slice(-20);
      info.politics = politicsLog;
    }
    es.stats.lastTurn = s.turn;
    es.lastReport = { turn: s.turn, active: es.deals.length, expired: info.expired.length, risks: info.risks.length };
    info.active = es.deals.length;
    return info;
  }

  function getEnterprisesOverview(s) {
    const es = ensureEnterprisesState(s);
    const fin = getFinanceBreakdown(s);
    const entStream = fin.streams.filter(function (x) { return x.key === 'enterprise'; })[0] || { amount: 0, share: 0, detail: '' };
    const list = ENTERPRISES.map(function (def) {
      const item = es.items[def.id];
      const sectorDef = ENTERPRISE_SECTORS[def.sector] || { name: def.sector, color: '#666', soft: '#EEE', glyph: '企', desc: '', trait: '', risk: '' };
      const activeDeals = es.deals.filter(function (d) { return d.entId === def.id; });
      const activeDeal = activeDeals[0] || null;
      const deals = ENTERPRISE_DEAL_TYPES.map(function (dt) {
        const st = getEnterpriseDealState(s, def.id, dt.id);
        return { type: dt, ok: st.ok, reason: st.reason, preview: st.preview, exclusive: !!dt.exclusive, activeDeal: st.activeDeal, exclusiveDeal: st.exclusiveDeal };
      });
      return {
        def: def, sectorDef: sectorDef, item: item, activeDeal: activeDeal, activeDeals: activeDeals, deals: deals,
        politics: getSectorPolitics(def), nonInterfere: def.sector === 'soe'
      };
    });
    const sectorMap = {};
    Object.keys(ENTERPRISE_SECTORS).forEach(function (k) { sectorMap[k] = { id: k, def: ENTERPRISE_SECTORS[k], count: 0, active: 0, invested: 0, relationSum: 0, willingSum: 0 }; });
    ENTERPRISES.forEach(function (def) {
      const sd = sectorMap[def.sector]; if (!sd) return;
      const it = es.items[def.id];
      sd.count += 1; sd.relationSum += it.relation; sd.willingSum += it.willing; sd.invested += it.totalInvested || 0;
    });
    es.deals.forEach(function (d) { const sd = sectorMap[d.sector]; if (sd) sd.active += 1; });
    const sectors = Object.keys(sectorMap).map(function (k) {
      const x = sectorMap[k];
      return { id: x.id, def: x.def, count: x.count, active: x.active, invested: round1(x.invested), avgRelation: x.count ? round1(x.relationSum / x.count) : 0, avgWilling: x.count ? round1(x.willingSum / x.count) : 0 };
    });
    const activePerStage = round1(es.deals.reduce(function (a, d) { return a + (d.perStage || 0); }, 0));
    const activeTotal = round1(es.deals.reduce(function (a, d) { return a + (d.total || 0); }, 0));
    const activeRemainingValue = round1(es.deals.reduce(function (a, d) { return a + (d.perStage || 0) * (d.remaining || 0); }, 0));
    const activeSectorSet = {};
    es.deals.forEach(function (d) { activeSectorSet[d.sector] = true; });
    return {
      list: list, sectors: sectors, deals: es.deals.slice(), history: es.history.slice(0, 12),
      news: (s.news || []).filter(function (n) { return n.tag === '企业投资'; }).slice(0, 6),
      politicsLog: (es.politics || []).slice(-10).reverse(),
      politicsNews: (s.news || []).filter(function (n) { return n.tag === '企业政治'; }).slice(0, 6),
      teamPerformance: getTeamPerformance(s),
      stats: {
        totalInvested: es.stats.totalInvested || 0, totalDeals: es.stats.totalDeals || 0, activeCount: es.deals.length,
        activeTotal: activeTotal, activePerStage: activePerStage, activeRemainingValue: activeRemainingValue,
        avgRelation: round1(list.reduce(function (a, x) { return a + x.item.relation; }, 0) / Math.max(1, list.length)),
        avgWilling: round1(list.reduce(function (a, x) { return a + x.item.willing; }, 0) / Math.max(1, list.length)),
        activeSectors: Object.keys(activeSectorSet).length, expired: es.stats.expired || 0, exited: es.stats.exited || 0,
        income: entStream.amount, incomeShare: entStream.share, incomeDetail: entStream.detail
      }
    };
  }

  function checkPolicyReq(s, policy, slot) {
    const reasons = [];
    const ld = policy.levels[slot];
    if (slot > 0 && policyLevel(s, policy.id) < slot) reasons.push('需先完成上一级改革');
    if (ld.req) {
      Object.keys(ld.req).forEach(function (k) {
        if (policyLevel(s, k) < ld.req[k]) reasons.push('需先实施「' + POLICY_MAP[k].name + '」');
      });
    }
    if (ld.reqAny) {
      let ok = false;
      Object.keys(ld.reqAny).forEach(function (k) { if (policyLevel(s, k) >= ld.reqAny[k]) ok = true; });
      if (!ok) reasons.push('需先实施：' + Object.keys(ld.reqAny).map(function (k) { return '「' + POLICY_MAP[k].name + '」'; }).join(' 或 '));
    }
    return reasons;
  }

  function canBuyPolicy(s, id) {
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    const policy = POLICY_MAP[id];
    if (!policy) return { ok: false, reason: '政策不存在' };
    const dep = getActiveDepartment(s);
    if (dep && dep.policies.indexOf(id) < 0) return { ok: false, reason: '你现在的职务是「' + dep.role + '」，只能推动与本职相关的政策：' + dep.policies.map(function (pid) { return POLICY_MAP[pid] ? POLICY_MAP[pid].name : pid; }).join('、') };
    const cur = policyLevel(s, id);
    if (cur >= policy.levels.length) return { ok: false, reason: '已满级' };
    const ld = policy.levels[cur];
    const cost = getPolicyCost(ld);
    const reasons = checkPolicyReq(s, policy, cur);
    checkYouthResourceRequirements(s, policy).forEach(function (r) { reasons.push(r); });
    if (s.ap < ld.ap) reasons.push('行动点不足（需要 ' + ld.ap + ' 点）');
    if (s.funds < cost) reasons.push('资金不足（需要 ' + cost + ' 亿元）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), level: cur + 1, cost: cost, ap: ld.ap, data: ld, policy: policy };
  }

  function runOnBuy(s, id, lvl) {
    if (id === 'club_governance' && lvl === 3) {
      getAllProClubs(s).forEach(function (c) { c.health = clamp(c.health + 6, 0, 100); });
      applyRawEffects(s, { local: 1 });
    }
    if (id === 'tv_rights' && lvl === 2) {
      getAllProClubs(s).forEach(function (c) { c.health = clamp(c.health + 3, 0, 100); });
    }
    if (id === 'foreign_stars' && lvl === 2) {
      const sorted = s.clubs.slice().sort(function (a, b) { return b.strength - a.strength; });
      sorted.forEach(function (c, i) { c.strength = clamp(c.strength + (i < 6 ? 2.0 : 0.4), 50, 86); });
      applyRawEffects(s, { leagueHealth: 1.5, commercial: 1.5, local: 1 });
    }
    if (id === 'naturalization' && lvl === 2) {
      const extra = [
        { id: 'p17', name: '陈瑞安', pos: '中场', age: 29, club: '上海潮汐（入籍）', ovr: 69, potential: 70, status: '归化', note: '非血缘归化，覆盖与对抗出色，已开始学习中文。' },
        { id: 'p18', name: '卢卡斯·陈', pos: '前锋', age: 27, club: '北京御林（入籍）', ovr: 71, potential: 73, status: '归化', note: '非血缘归化中锋，门前嗅觉敏锐，正在适应国家队体系。' }
      ];
      extra.forEach(function (p) {
        if (!s.players.some(function (x) { return x.id === p.id; })) s.players.push(clone(p));
      });
    }
  }

  function buyPolicy(s, id) {
    const chk = canBuyPolicy(s, id);
    if (!chk.ok) return { ok: false, reason: chk.reason };
    const policy = chk.policy, lvl = chk.level, ld = chk.data;
    const plans = ensurePolicyPlans(s);
    const pl = plans[id] || (plans[id] = { attempts: 0, failures: 0, momentum: 0, lastReason: '', planIndex: 0 });
    const info = getPolicyAttemptInfo(s, id);
    const planName = info.planName;
    // 每次部署实施都先消耗行动点；可能因派系阻挡、市场遇冷、舆论质疑、行政协调或预算程序失败
    s.ap -= ld.ap;
    const success = chance(s, info.chance);
    if (!success) {
      const failCost = info.failCost;
      s.funds = round1(s.funds - failCost);
      pl.attempts = (pl.attempts || 0) + 1;
      pl.failures = (pl.failures || 0) + 1;
      pl.momentum = Math.min(0.42, (pl.momentum || 0) + 0.12);
      pl.planIndex = (pl.planIndex || 0) + 1;
      pl.lastPlan = planName;
      pl.lastTurn = s.turn;
      const fail = pickPolicyFailureReason(s, policy, ld, info.dirAff);
      pl.lastReason = fail.title + '：' + fail.text;
      applyRawEffects(s, { political: -1, mediaSelf: -0.15 });
      if (fail.faction) s.factions[fail.faction] = clamp((s.factions[fail.faction] || 50) - 1, 0, 100);
      addNews(s, { source: fail.type === 'faction' || fail.type === 'public' ? 'self' : 'pro', title: '「' + planName + '」推进受阻：' + fail.title, summary: '足协原计划推进「' + policy.name + ' · ' + ld.name + '」，但' + fail.text + '。本次尝试消耗 1 点行动点与前期经费 ' + failCost + ' 亿元，改革未获通过。足协表示将调整方案、重新部署，继续推进。', tone: 'neg', tag: '政策' });
      noteLocalFAPolicyResult(s, policy, false);
      refreshLawState(s);
      const nextInfo = getPolicyAttemptInfo(s, id);
      clampAll(s);
      return {
        ok: false, attempted: true, failed: true, reason: fail.title + '：' + fail.text,
        failTitle: fail.title, failText: fail.text, failCost: failCost, planName: planName,
        nextPlanName: nextInfo.planName, attempts: pl.attempts, failures: pl.failures, chancePct: nextInfo.chancePct,
        levelData: ld, policy: policy,
        message: '「' + planName + '」推进失败：' + fail.title + ' · 资金 -' + failCost + ' 亿 · 行动点 -' + ld.ap + '；可重新部署「' + nextInfo.planName + '」继续推进（下次成功率约 ' + nextInfo.chancePct + '%）'
      };
    }
    // 成功落地
    const attemptsUsed = (pl.attempts || 0) + 1;
    const priorFailures = pl.failures || 0;
    s.funds = round1(s.funds - chk.cost);
    s.policies[id] = lvl;
    plans[id] = { attempts: 0, failures: 0, momentum: 0, lastReason: '', planIndex: 0, lastPlan: planName, lastTurn: s.turn, totalAttempts: (pl.totalAttempts || 0) + attemptsUsed, totalFailures: (pl.totalFailures || 0) + priorFailures };
    if (ld.factions) applyRawEffects(s, ld.factions);
    if (ld.instant) applyRawEffects(s, ld.instant);
    if (ld.onBuy) runOnBuy(s, id, lvl);
    noteLocalFAPolicyResult(s, policy, true);
    // 低龄青训改革涉及「追风少年」的低龄赛事与训练安排：其与关联企业会表达关切并游说，生效效果暂按约 55% 计算（政策仍按正常成功率推进）
    const lowRes = isLowAgeReformPolicy(policy) ? getLowAgeResistanceInfo(s) : null;
    if (lowRes && lowRes.active) {
      const yhR = ensureYouthHype(s);
      const esR = ensureEnterprisesState(s);
      (yhR.partners || []).forEach(function (pid) {
        const it = esR.items && esR.items[pid];
        if (it) { it.relation = clamp(round1((it.relation || 50) - 3), 0, 100); it.willing = clamp(round1((it.willing || 50) - 2), 8, 96); }
      });
      applyRawEffects(s, { commercial: -0.2, capital: -0.5, mediaSelf: -0.2 });
      pushYouthHypeHistory(s, '足协推进「' + policy.name + '」：涉及低龄赛事与训练安排调整，追风少年及关联企业表达关切，部分赞助商持观望态度', 'neu');
      addNews(s, { source: 'pro', title: '青训改革推进：「追风少年」与部分赞助商就低龄赛事调整表达关切', summary: '「追风少年足球」与部分赞助商就低龄赛事与商业活动安排表达关切。政策按正常成功率推进，生效效果暂按约 ' + Math.round(lowRes.factor * 100) + '% 计算；舆情监督三项均 ≥75 时实施成功率 +12%，直到国家队、U系列或国奥成绩达到预期、追风少年公开支持后恢复 100% 效果。', tone: 'neu', tag: '青训' });
    }
    refreshLawState(s);
    const backlash = triggerFactionBacklash(s, '「' + policy.name + ' · ' + ld.name + '」改革', ld.factions || {}, { policy: id });
    const posts = generateInfluencerPosts(s, { kind: 'policy', name: policy.name + ' · ' + ld.name, tone: 'pos', domain: policy.domain, policyId: policy.id });
    clampAll(s);
    addNews(s, { source: lvl >= 2 ? 'pro' : 'official', title: '「' + planName + '」落地：' + policy.name + '再进一步', summary: policy.name + '推进至 Lv.' + lvl + '「' + ld.name + '」：' + policy.desc + (priorFailures ? ' 该计划此前经历 ' + priorFailures + ' 次受阻，重新部署后最终落地。' : ''), tone: 'pos', tag: '政策' });
    const legacyResolved = checkLegacyReforms(s);
    const newAch = checkAchievements(s);
    return {
      ok: true, level: lvl, cost: chk.cost, policy: policy, levelData: ld, tokens: effectTokens(ld.factions || {}),
      newAchievements: newAch, backlash: backlash, posts: posts, legacyResolved: legacyResolved,
      planName: planName, attempts: attemptsUsed, priorFailures: priorFailures,
      message: '已通过「' + planName + '」实施「' + policy.name + ' · ' + ld.name + '」' + (priorFailures ? '（历经 ' + priorFailures + ' 次受阻后落地）' : '') + (backlash && backlash.length ? '（' + backlash.map(function (b) { return b.factionName; }).join('、') + '发动媒体施压）' : '') + (legacyResolved && legacyResolved.length ? '；化解历史遗留：' + legacyResolved.map(function (x) { return x.title; }).join('、') : '')
    };
  }

  /* ============================================================
   * 效果应用与边界
   * ============================================================ */
  function applyRawEffects(s, eff) {
    const tokens = [];
    if (!eff) return tokens;
    Object.keys(eff).forEach(function (k) {
      const v = eff[k];
      if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) < 1e-9) return;
      if (k === 'funds') s.funds = round1(s.funds + v);
      else if (k === 'political') s.political = clamp(s.political + v, 0, 100);
      else if (k === 'risk') s.risk = clamp(s.risk + v, 0, 100);
      else if (has(FX_BOUNDS, k)) s.metrics[k] = clamp(s.metrics[k] + v, FX_BOUNDS[k][0], FX_BOUNDS[k][1]);
      else if (FACTION_IDS.indexOf(k) >= 0) s.factions[k] = clamp(s.factions[k] + v, 0, 100);
      else if (k === 'cityQuality') { getCityList(s).forEach(function (c) { if (c.phase > 0) c.quality = clamp(c.quality + v, 0, 100); }); }
      else if (k === 'cityAuthenticity') { getCityList(s).forEach(function (c) { if (c.phase > 0) c.authenticity = clamp(c.authenticity + v, 0, 100); }); }
      else if (k === 'cityBrand') { getCityList(s).forEach(function (c) { c.brandBoost = round1((c.brandBoost || 0) + v); }); }
      else if (k === 'cityTourismMult') { getCityList(s).forEach(function (c) { c.tourismMult = clamp(c.tourismMult + v, 0.5, 3.2); }); }
      else if (k === 'cityJobsMult') { getCityList(s).forEach(function (c) { c.jobsMult = clamp(c.jobsMult + v, 0.5, 3.2); }); }
      else if (k === 'cityTaxMult') { getCityList(s).forEach(function (c) { c.taxMult = clamp(c.taxMult + v, 0.5, 3.2); }); }
      else if (k === 'cityDebt') {
        const cl = getCityList(s);
        if (cl.length) {
          if (v < 0) {
            let left = -v;
            cl.slice().sort(function (a, b) { return (b.debt || 0) - (a.debt || 0); }).forEach(function (c) {
              if (left <= 0.01) return;
              const cut = Math.min(c.debt || 0, left);
              c.debt = Math.max(0, round1((c.debt || 0) - cut)); left -= cut;
            });
            if (left > 0.05) cl.forEach(function (c) { c.debt = Math.max(0, round1((c.debt || 0) - left / cl.length)); });
          } else cl.forEach(function (c) { c.debt = round1((c.debt || 0) + v); });
        }
      }
      else return;
      tokens.push(formatDelta(k, v));
    });
    if (s.funds < -999) s.funds = -999;
    return tokens;
  }

  function clampAll(s) {
    s.risk = clamp(s.risk, 0, 100);
    s.political = clamp(s.political, 0, 100);
    s.funds = round3(clamp(s.funds, -999, 99999));
    s.ap = clamp(s.ap, 0, 9);
    FACTION_IDS.forEach(function (f) { s.factions[f] = clamp(s.factions[f], 0, 100); });
    Object.keys(FX_BOUNDS).forEach(function (k) {
      const b = FX_BOUNDS[k];
      s.metrics[k] = clamp(round2(s.metrics[k]), b[0], b[1]);
    });
    s.metrics.youthPop = round1(s.metrics.youthPop);
    s.metrics.attendance = round2(s.metrics.attendance);
    const clampCity = function (c) {
      if (!c) return;
      c.quality = clamp(round1(c.quality), 0, 100);
      c.authenticity = clamp(round1(c.authenticity), 0, 100);
      c.brand = clamp(round1(c.brand), 0, 100);
      c.brandBoost = round1(clamp(c.brandBoost || 0, -100, 100));
      c.tourismMult = clamp(round2(c.tourismMult), 0.5, 3.2);
      c.jobsMult = clamp(round2(c.jobsMult), 0.5, 3.2);
      c.taxMult = clamp(round2(c.taxMult), 0.5, 3.2);
      c.debt = Math.max(0, round1(c.debt || 0));
    };
    const cl = getCityList(s);
    if (cl.length) { cl.forEach(clampCity); syncPrimaryCity(s); }
    else s.city = createEmptyCity();
  }

  /* ============================================================
   * 排名与维度评分
   * ============================================================ */
  function getFifaRank(s) { return clamp(Math.round(88 - (s.metrics.seniorStrength - 52) * 1.7), 24, 110); }
  function getAsiaRank(s) {
    const x = s.metrics.seniorStrength;
    const table = [[82, 1], [78, 2], [74, 3], [70, 4], [66, 5], [63, 6], [60, 7], [57, 8], [55, 9], [53, 10]];
    for (let i = 0; i < table.length; i++) { if (x >= table[i][0]) return table[i][1]; }
    return clamp(11 + Math.floor((53 - x) / 2), 11, 20);
  }

  /* ============================================================
   * 国家队征召与俱乐部放人：平衡调节（保国家队 ↔ 保联赛俱乐部/海外）
   * 与国家队保障、技术路线、联赛治理、转会、留洋与青少年联赛政策联动
   * ============================================================ */
  function ensureNationalReleaseBalance(s) {
    if (!s.national) s.national = {};
    if (typeof s.national.releaseTilt !== 'number' || !isFinite(s.national.releaseTilt)) s.national.releaseTilt = 0;
    s.national.releaseTilt = clamp(Math.round(s.national.releaseTilt), -2, 2);
    if (!Array.isArray(s.national.releaseHistory)) s.national.releaseHistory = [];
    return s.national.releaseTilt;
  }
  function getNationalReleaseTiltDef(tilt) {
    const list = D.NATIONAL_RELEASE_TILTS || [];
    const v = Math.round(Number(tilt) || 0);
    return list.filter(function (x) { return x.value === v; })[0] || { value: v, label: v === 0 ? '均衡协商' : (v > 0 ? '偏向国家队' : '偏向联赛俱乐部'), short: '', side: v > 0 ? 'national' : v < 0 ? 'club' : 'balance', brief: '', desc: '' };
  }
  function getNationalReleasePolicyLevels(s) {
    return {
      national: policyLevel(s, 'national_team'),
      technical: policyLevel(s, 'technical_style'),
      league: policyLevel(s, 'club_governance') + policyLevel(s, 'tv_rights') + policyLevel(s, 'transfer_system'),
      study: policyLevel(s, 'study_abroad'),
      youthLeague: policyLevel(s, 'youth_league')
    };
  }
  function getNationalReleaseConflictMult(s, tiltOverride) {
    const tilt = tiltOverride != null ? tiltOverride : ensureNationalReleaseBalance(s);
    const baseMap = { '-2': 1.85, '-1': 1.35, '0': 1, '1': 0.58, '2': 0.26 };
    const tiltBase = baseMap[String(tilt)] != null ? baseMap[String(tilt)] : 1;
    const pol = getNationalReleasePolicyLevels(s);
    const pad = clamp(pol.league * 0.012, 0, 0.12);
    const mult = tiltBase * (1 - pol.national * 0.055) * (1 - pol.study * 0.04) * (1 - pad);
    return clamp(round2(mult), 0.08, 2);
  }
  function getNationalReleaseStrengthModifier(s, team, tiltOverride) {
    const tilt = tiltOverride != null ? tiltOverride : (s && s.national && typeof s.national.releaseTilt === 'number' ? s.national.releaseTilt : 0);
    if (!team) return 0;
    const isSenior = team === 'senior';
    const isYouth = ['u23', 'u22', 'u20', 'u19', 'u17', 'u15', 'youth'].indexOf(team) >= 0;
    if (!isSenior && !isYouth) return 0;
    const pol = getNationalReleasePolicyLevels(s);
    let mod = 0;
    if (tilt > 0) {
      mod = tilt * (isYouth
        ? (0.55 + pol.national * 0.07 + pol.technical * 0.055 + pol.youthLeague * 0.025)
        : (1.0 + pol.national * 0.14 + pol.technical * 0.04));
    } else if (tilt < 0) {
      const abs = Math.abs(tilt);
      mod = -abs * (isYouth ? 0.55 : 1.0);
      mod += abs * (pol.national * 0.035 + pol.study * 0.02 + (isYouth ? pol.youthLeague * 0.03 : 0));
    }
    if (tiltOverride == null) {
      const conf = s && s.national && s.national.squadMeta && Array.isArray(s.national.squadMeta.conflicts) ? s.national.squadMeta.conflicts.length : 0;
      if (conf > 0) mod -= Math.min(1.8, conf * 0.30) * (isSenior ? 1 : 0.35);
    }
    return round2(mod);
  }
  function nationalReleaseCostModel(s, tiltOverride) {
    const tilt = tiltOverride != null ? tiltOverride : ensureNationalReleaseBalance(s);
    const pol = getNationalReleasePolicyLevels(s);
    const cushion = clamp(pol.league / 9, 0, 1);
    const natCushion = clamp(pol.national / 3, 0, 1);
    const studyCushion = clamp(pol.study / 3, 0, 1);
    const youthCushion = clamp(pol.youthLeague / 3, 0, 1);
    if (tilt > 0) {
      const t = tilt;
      return {
        side: 'national',
        leagueCost: round2(Math.max(0, t * 0.10 * (1 - cushion * 0.45 - natCushion * 0.12))),
        commercialCost: round2(Math.max(0, t * 0.05 * (1 - cushion * 0.5 - natCushion * 0.1))),
        clubHit: round1(Math.max(0, t * 0.45 * (1 - cushion * 0.35))),
        overseasFatigue: round1(Math.max(0, t * 0.45 * (1 - studyCushion * 0.25))),
        relationHit: round1(Math.max(0, t * 0.5 * (1 - studyCushion * 0.3))),
        callFatigue: round1(Math.max(0, t * 0.35 * (1 - natCushion * 0.2))),
        capitalCost: round2(Math.max(0, t * 0.16 * (1 - cushion * 0.4 - natCushion * 0.15))),
        localCost: round2(Math.max(0, t * 0.10 * (1 - cushion * 0.35))),
        seniorGain: round2(t * 0.03 * (1 + natCushion * 0.2)),
        youthGain: round2(t * 0.015 * (1 + cushion * 0.2))
      };
    }
    if (tilt < 0) {
      const t = Math.abs(tilt);
      return {
        side: 'club',
        leagueGain: round2(t * 0.06 * (1 + cushion * 0.35)),
        commercialGain: round2(t * 0.03 * (1 + cushion * 0.25 + studyCushion * 0.15)),
        clubGain: round1(t * 0.35 * (1 + cushion * 0.3)),
        overseasForm: round1(t * 0.35 * (1 + studyCushion * 0.2)),
        relationGain: round1(t * 0.5 * (1 + studyCushion * 0.3)),
        youthQualityGain: round2(t * 0.025 * (1 + youthCushion * 0.25)),
        youthStrengthGain: round2(t * 0.015 * (1 + youthCushion * 0.2)),
        capitalGain: round2(t * 0.10 * (1 + cushion * 0.3)),
        localGain: round2(t * 0.06 * (1 + cushion * 0.2))
      };
    }
    return { side: 'balance' };
  }
  function applyNationalReleaseBalanceAtEndTurn(s, chosen) {
    const tilt = ensureNationalReleaseBalance(s);
    if (!tilt) return nationalReleaseCostModel(s, 0);
    const m = nationalReleaseCostModel(s, tilt);
    if (m.side === 'national') {
      applyRawEffects(s, { leagueHealth: -m.leagueCost, commercial: -m.commercialCost, capital: -m.capitalCost, local: -m.localCost, seniorStrength: m.seniorGain, youthStrength: m.youthGain });
      if (m.clubHit > 0) getAllProClubs(s).forEach(function (c) { c.health = clamp(round1((c.health || 60) - m.clubHit), 0, 100); });
      if (m.overseasFatigue > 0) {
        (s.overseas && s.overseas.legion ? s.overseas.legion : []).forEach(function (p) {
          p.form = clamp(round1((p.form || 60) - m.overseasFatigue), 30, 98);
          if (typeof p.fitness === 'number') p.fitness = clamp(round1(p.fitness - m.overseasFatigue * 0.5), 45, 99);
        });
      }
      if (m.relationHit > 0 && s.overseas && s.overseas.leagues) {
        Object.keys(s.overseas.leagues).forEach(function (lid) { const lg = s.overseas.leagues[lid]; if (lg) lg.relation = clamp(round1((lg.relation || 40) - m.relationHit), 0, 100); });
      }
      if (m.callFatigue > 0) (chosen || []).forEach(function (x) { if (x && x.at === 'domestic' && x.p) x.p.form = clamp(round1((x.p.form || 60) - m.callFatigue), 30, 98); });
    } else {
      applyRawEffects(s, { leagueHealth: m.leagueGain, commercial: m.commercialGain, capital: m.capitalGain, local: m.localGain, youthQuality: m.youthQualityGain, youthStrength: m.youthStrengthGain });
      if (m.clubGain > 0) getAllProClubs(s).forEach(function (c) { c.health = clamp(round1((c.health || 60) + m.clubGain), 0, 100); });
      if (m.overseasForm > 0) (s.overseas && s.overseas.legion ? s.overseas.legion : []).forEach(function (p) { p.form = clamp(round1((p.form || 60) + m.overseasForm), 30, 98); });
      if (m.relationGain > 0 && s.overseas && s.overseas.leagues) {
        Object.keys(s.overseas.leagues).forEach(function (lid) { const lg = s.overseas.leagues[lid]; if (lg) lg.relation = clamp(round1((lg.relation || 40) + m.relationGain), 0, 100); });
      }
    }
    return m;
  }
  function getNationalReleaseBalanceOverview(s) {
    const tilt = ensureNationalReleaseBalance(s);
    const pol = getNationalReleasePolicyLevels(s);
    const defs = D.NATIONAL_RELEASE_TILTS || [];
    const levels = defs.map(function (d) {
      return {
        value: d.value, label: d.label, short: d.short || d.label, brief: d.brief || '', desc: d.desc || '', side: d.side,
        active: d.value === tilt,
        conflictMult: getNationalReleaseConflictMult(s, d.value),
        seniorMod: getNationalReleaseStrengthModifier(s, 'senior', d.value),
        youthMod: getNationalReleaseStrengthModifier(s, 'u17', d.value)
      };
    });
    const current = defs.filter(function (d) { return d.value === tilt; })[0] || getNationalReleaseTiltDef(tilt);
    const conflictMult = getNationalReleaseConflictMult(s);
    const seniorMod = getNationalReleaseStrengthModifier(s, 'senior');
    const youthMod = getNationalReleaseStrengthModifier(s, 'u17');
    const costs = nationalReleaseCostModel(s, tilt);
    const sign = function (v) { return (v > 0 ? '+' : '') + v; };
    const conflictText = conflictMult < 1
      ? '俱乐部拒放/召回概率 ×' + conflictMult + '（约降低 ' + Math.round((1 - conflictMult) * 100) + '%）'
      : conflictMult > 1
        ? '俱乐部拒放/召回概率 ×' + conflictMult + '（约升高 ' + Math.round((conflictMult - 1) * 100) + '%）'
        : '俱乐部拒放/召回按正常概率发生（×1）';
    let nationalText = '男足国家队战力修正 ' + sign(seniorMod) + ' · U 系列战力修正 ' + sign(youthMod);
    if (tilt === 0 && (s.national && s.national.squadMeta && s.national.squadMeta.conflicts && s.national.squadMeta.conflicts.length)) nationalText += '（含上期拒放冲突影响）';
    nationalText += '；直接作用于世预赛、亚洲杯与 U 系列赛事结果';
    let leagueText, playerText;
    if (costs.side === 'national') {
      leagueText = '每阶段联赛健康 -' + costs.leagueCost + '、商业价值 -' + costs.commercialCost + '，俱乐部健康 -' + costs.clubHit + '；资本关系 -' + costs.capitalCost + '、地方关系 -' + costs.localCost;
      playerText = '国脚与海外球员状态承压（海外球员状态 -' + costs.overseasFatigue + '、海外联赛关系 -' + costs.relationHit + '）；国内年轻球员成长略受影响';
    } else if (costs.side === 'club') {
      leagueText = '每阶段联赛健康 +' + costs.leagueGain + '、商业价值 +' + costs.commercialGain + '，俱乐部健康 +' + costs.clubGain + '；资本关系 +' + costs.capitalGain + '、地方关系 +' + costs.localGain;
      playerText = '海外球员状态 +' + costs.overseasForm + '、海外联赛关系 +' + costs.relationGain + '，俱乐部年轻球员成长更稳定；青训质量/青年队实力小幅提升';
    } else {
      leagueText = '不额外获得或承担联赛、俱乐部与海外球队损益';
      playerText = '按常规节奏发展；拒放冲突仍会通过下期国家队战力修正产生影响';
    }
    const listed = [
      { id: 'national_team', name: '国家队保障体系', domain: 'national', level: pol.national, max: 3, note: '提升保国家队成效，缓冲俱乐部成本与拒放冲突' },
      { id: 'technical_style', name: '技术路线与青训大纲', domain: 'national', level: pol.technical, max: 3, note: '提升 U 系列征调收益与风格统一' },
      { id: 'club_governance', name: '俱乐部治理与准入', domain: 'league', level: policyLevel(s, 'club_governance'), max: 3, note: '增强俱乐部承受力，缓冲联赛与俱乐部损耗' },
      { id: 'tv_rights', name: '转播权与商业开发', domain: 'league', level: policyLevel(s, 'tv_rights'), max: 3, note: '提升俱乐部收入韧性，放大保联赛收益' },
      { id: 'transfer_system', name: '转会窗与合同治理', domain: 'league', level: policyLevel(s, 'transfer_system'), max: 3, note: '规范放人补偿与赛历协调，缓冲拒放冲突' },
      { id: 'study_abroad', name: '留洋与海外青训', domain: 'youth', level: pol.study, max: 3, note: '缓解海外球员征调疲劳与关系损耗，放大留洋发展收益' },
      { id: 'youth_league', name: '全国青少年联赛', domain: 'youth', level: pol.youthLeague, max: 3, note: '缓冲 U 系列抽调对青训比赛的冲击' }
    ];
    return {
      tilt: tilt, current: current, levels: levels,
      conflictMult: conflictMult, seniorMod: seniorMod, youthMod: youthMod,
      costs: costs, policy: Object.assign({ listed: listed }, pol),
      history: (s.national.releaseHistory || []).slice(0, 4),
      effects: { conflictText: conflictText, nationalText: nationalText, leagueText: leagueText, playerText: playerText }
    };
  }
  function setNationalReleaseTilt(s, tilt) {
    if (!s || s.gameOver) return { ok: false, reason: '任期已经结束' };
    const val = Math.round(Number(tilt));
    if (!isFinite(val) || val < -2 || val > 2) return { ok: false, reason: '未知的平衡档位' };
    const old = ensureNationalReleaseBalance(s);
    const def = getNationalReleaseTiltDef(val);
    if (old === val) return { ok: true, unchanged: true, tilt: val, def: def, message: '当前已是「' + def.label + '」，无需调整', overview: getNationalReleaseBalanceOverview(s) };
    s.national.releaseTilt = val;
    s.national.releaseChangedTurn = s.turn || 0;
    s.national.releaseHistory.unshift({ turn: s.turn || 0, year: 2026 + Math.floor((s.turn || 0) / 2), tilt: val, label: def.label });
    if (s.national.releaseHistory.length > 8) s.national.releaseHistory.length = 8;
    addNews(s, { source: 'official', title: '足协调整国家队与俱乐部放人平衡：' + def.label, summary: '国家队征召与俱乐部赛历政策转向「' + def.label + '」：' + def.desc + ' 联赛、俱乐部、海外球队与 U 系列将随之承受不同影响，相关政策等级会缓冲或放大效果。', tone: 'neu', tag: '国家队' });
    return { ok: true, tilt: val, def: def, message: '已调整为「' + def.label + '」：' + def.desc, overview: getNationalReleaseBalanceOverview(s) };
  }

  function getTechSystemBonus(s, team) {
    if (!s || !s.techDirection || !TACTICS[s.techDirection.direction] || !s.tactics) return 0;
    const ti = getTacticInfo(s, team);
    if (!ti || !ti.style) return 0;
    const dir = s.techDirection.direction;
    let v = ti.style === dir ? 0.65 : -0.25;
    v *= 1 + policyLevel(s, 'technical_style') * 0.08;
    return team === 'senior' ? v : v * 0.55;
  }
  function getTeamStrength(s, team) {
    const m = s.metrics;
    let base = 50;
    if (team === 'senior') base = m.seniorStrength;
    else if (team === 'women') {
      let b = m.womenStrength;
      if (s.national && s.national.coaches && s.tactics) b += getTacticInfo(s, 'women').bonus;
      return clamp(b, 20, 100);
    }
    else if (team === 'u23') base = 0.62 * m.youthStrength + 0.23 * m.seniorStrength + 0.15 * m.youthQuality;
    else if (team === 'u20') base = 0.8 * m.youthStrength + 0.2 * m.youthQuality;
    else if (team === 'u17') base = 0.72 * m.youthStrength + 0.16 * m.youthQuality + 0.12 * m.campusCoverage;
    else if (team === 'u22') base = 0.55 * m.youthStrength + 0.30 * m.seniorStrength + 0.15 * m.youthQuality;
    else if (team === 'u19') base = 0.75 * m.youthStrength + 0.18 * m.youthQuality + 0.07 * m.coachQuality;
    else if (team === 'u15') base = 0.60 * m.youthStrength + 0.25 * m.youthQuality + 0.15 * m.campusCoverage;
    else if (team === 'youth') base = 0.50 * m.youthStrength + 0.25 * m.youthQuality + 0.15 * m.campusCoverage + 0.10 * m.coachQuality;
    if (['senior', 'u23', 'u20', 'u17', 'u22', 'u19', 'u15'].indexOf(team) >= 0 && s.tactics && s.youth) {
      base += getTacticInfo(s, team).bonus * 0.6;
    }
    if (['senior', 'u23', 'u22', 'u20', 'u19', 'u17', 'u15', 'youth'].indexOf(team) >= 0) {
      base += getNationalReleaseStrengthModifier(s, team);
    }
    if (['senior', 'women', 'u23', 'u22', 'u20', 'u19', 'u17', 'u15', 'youth'].indexOf(team) >= 0) {
      base += getTechSystemBonus(s, team);
    }
    return clamp(base, 20, 100);
  }

  function getOverseasCount(s) {
    const lvl = policyLevel(s, 'study_abroad'); const q = s.metrics.youthQuality;
    const legionCount = (s.overseas && s.overseas.legion) ? s.overseas.legion.length : 0;
    let base = 2 + legionCount + Math.max(0, (q - 45) * 0.25);
    if (lvl >= 1) base += 22 + Math.max(0, (q - 36) * 0.35);
    if (lvl >= 2) base += 18;
    if (lvl >= 3) base += 35;
    return Math.max(0, Math.round(base));
  }

  function getScoreScale(v, a, b) { return clamp((v - a) / (b - a) * 100, 0, 100); }

  function nationalResultScore(s) {
    const arr = s.national.results || [];
    if (!arr.length) return 0;
    const map = { 6: 100, 5: 85, 4: 70, 3: 52, 2: 35, 1: 12 };
    let sw = 0, sum = 0;
    arr.forEach(function (r) {
      const w = r.team === 'senior' ? 2.2 : r.team === 'women' ? 1.3 : 1.0;
      sum += (map[r.tier] || 20) * w; sw += w;
    });
    return clamp(Math.round(sum / sw), 0, 100);
  }

  function getDimensionScores(s) {
    const m = s.metrics, f = s.factions, c = s.city;
    const youth = 0.35 * getScoreScale(m.youthPop, 5, 65) + 0.30 * getScoreScale(m.youthQuality, 25, 88) + 0.20 * getScoreScale(m.youthStrength, 33, 85) + 0.15 * getScoreScale(m.campusCoverage, 30, 80);
    const fifa = getFifaRank(s);
    const rs = nationalResultScore(s);
    const national = 0.42 * getScoreScale(m.seniorStrength, 42, 76) + 0.18 * getScoreScale(m.womenStrength, 48, 78) + 0.15 * getScoreScale(100 - fifa, 8, 48) + 0.25 * rs;
    const leagueGov = 0.36 * getScoreScale(m.leagueHealth, 32, 75) + 0.16 * getScoreScale(m.commercial, 30, 72) + 0.28 * getScoreScale(m.integrity, 34, 78) + 0.20 * getScoreScale(90 - s.risk, 40, 90);
    const eduBalance = 0.45 * getScoreScale(m.balance, 35, 75) + 0.25 * getScoreScale(f.edu, 32, 68) + 0.30 * getScoreScale(f.capital, 32, 68);
    let city = 0;
    const cityList = getCityList(s);
    const maxPhase = getMaxCityPhase(s);
    if (maxPhase === 1) city = 12;
    else if (maxPhase === 2) city = 22;
    else if (maxPhase >= 3) {
      const r = getCityRates(s); const b = getEffBrand(s);
      const op = cityList.filter(function (x) { return x.phase >= 3; });
      const authAvg = op.length ? op.reduce(function (a, x) { return a + x.authenticity; }, 0) / op.length : 0;
      city = 0.25 * getScoreScale(r.tourism, 60, 520) + 0.20 * getScoreScale(r.jobs, 0.6, 5.5) + 0.20 * getScoreScale(r.tax, 1.5, 14) + 0.20 * getScoreScale(b, 40, 85) + 0.15 * getScoreScale(authAvg, 35, 75);
      if (maxPhase >= 4) city += 10;
      city += Math.min(12, Math.max(0, cityList.length - 1) * 5);
      city = Math.min(100, city);
    }
    const media = 0.30 * getScoreScale(m.mediaOfficial, 30, 85) + 0.30 * getScoreScale(m.mediaSelf, 25, 88) + 0.40 * getScoreScale(m.fanTrust, 28, 86);
    return { youth: round1(youth), national: round1(national), leagueGov: round1(leagueGov), eduBalance: round1(eduBalance), city: round1(city), media: round1(media) };
  }

  function getLegacyTitle(s, dims, total) {
    if (s.corruption && s.corruption.caught) return { title: '贪腐落马 · 警示结局', desc: '权力是人民赋予的，却被当成了寻租工具；再亮眼的成绩也掩盖不了权钱与权色交易的污点。' };
    if (s.corruption && s.flags && s.flags.oldDealsExposed && s.corruption.acts && s.corruption.acts.length) return { title: '带病离任的争议者', desc: '任期内那些曾被包装成“社会支持足球”的合作，在离任审计中原形毕露：当时看起来双赢的选择，最终让账面成绩与历史评价都蒙上难以抹去的阴影。' };
    if (s.corruption && s.corruption.score >= 3 && !s.flags.forcedOut) return { title: '带病提拔的争议者', desc: '账面成绩或许不俗，但权力寻租的蛛丝马迹始终如影随形，历史评价充满争议。' };
    if ((s.flags.forcedOut || total < 38)) return { title: '足坛过客', desc: '任期在争议与遗憾中结束，留下的问题比答案更多。' };
    if (dims.youth >= 75 && dims.national >= 70) return { title: '黄金一代缔造者', desc: '从操场到世界杯，你用一代人的时间完成了最难的闭环。' };
    if (dims.youth >= 72) return { title: '青训教父', desc: '胜负尚未完全兑现，但你为中国足球种下了真正可持续的根。' };
    if (dims.city >= 75 && dims.national < 62) return { title: '足球城操盘手', desc: '你把足球写进了城市产业与市民生活，只是国家队的比分还没跟上。' };
    if (dims.leagueGov >= 72 && s.metrics.integrity >= 68) return { title: '铁腕改革家', desc: '你用制度和纪律重塑了联赛的公信力，让足球重新值得被相信。' };
    if (dims.eduBalance >= 70 && dims.media >= 68) return { title: '体教融合设计师', desc: '你让踢球与读书不再互斥，也赢得媒体与家长的罕见共识。' };
    if (dims.national >= 72) return { title: '大赛破局者', desc: '你把国家队带到了久违的高度，但根基仍需时间检验。' };
    if (total >= 50) return { title: '争议改革者', desc: '有突破，也有妥协；历史会记住你推开的门，也会记住你没走完的路。' };
    return { title: '改革未竟', desc: '方向或许没有错，但节奏、同盟与运气都没有站在你这边。' };
  }

  function getTermGoals(s) {
    const m = s.metrics;
    const wc = Object.keys(s.flags.wcQualified || {}).filter(function (k) { return s.flags.wcQualified[k]; });
    const major = (s.national.results || []).some(function (r) { return r.tier >= 5; }) || wc.length > 0 || m.seniorStrength >= 63;
    const youthGood = (m.youthQuality >= 52 && (m.youthPop >= 18 || m.campusCoverage >= 52)) || ((s.youth.promoted || 0) >= 2) || (s.youth.exports || 0) >= 1;
    const leagueGood = m.leagueHealth >= 58 && m.integrity >= 55;
    const eduGood = m.balance >= 62 && m.coachQuality >= 48;
    const fameGood = m.commercial >= 55 || getOverseasCount(s) >= 16 || getMaxCityPhase(s) >= 3;
    const achGood = s.achievements.length >= 3;
    return [
      { key: 'national', label: '国字号突破', desc: '世界杯出线 / 亚洲杯四强级战绩 / 男足实力≥63', met: major, current: '男足实力 ' + Math.round(m.seniorStrength) + (wc.length ? ' · 世界杯已出线' : '') },
      { key: 'youth', label: '青训成果', desc: '青训质量≥52 且（注册青少年≥18万或校园覆盖≥52），或晋升／留洋输送≥2人', met: youthGood, current: '青训质量 ' + Math.round(m.youthQuality) + ' · 注册 ' + Math.round(m.youthPop * 10) / 10 + ' 万 · 晋升 ' + ((s.youth.promoted || 0) + (s.youth.exports || 0)) + ' 人' },
      { key: 'league', label: '联赛与清廉', desc: '联赛健康≥58 且 清廉指数≥55', met: leagueGood, current: '联赛健康 ' + Math.round(m.leagueHealth) + ' · 清廉 ' + Math.round(m.integrity) },
      { key: 'edu', label: '体教与教练', desc: '体教融合≥62 且 教练水平≥48', met: eduGood, current: '体教融合 ' + Math.round(m.balance) + ' · 教练水平 ' + Math.round(m.coachQuality) },
      { key: 'fame', label: '商业与城市', desc: '商业价值≥55，或海外军团≥16人，或足球城开园（三期）', met: fameGood, current: '商业 ' + Math.round(m.commercial) + ' · 海外 ' + getOverseasCount(s) + ' 人 · 足球城 ' + getCityList(s).length + ' 座（最高 ' + getMaxCityPhase(s) + ' 期）' },
      { key: 'legacy', label: '改革里程碑', desc: '任内解锁至少 3 项里程碑成就', met: achGood, current: '里程碑 ' + s.achievements.length + ' 项' }
    ];
  }

  /* ============================================================
   * 国字号各年龄段成绩 & 承诺（就任/参选/连任直接挂钩）
   * ============================================================ */
  const YOUTH_RESULT_CODES = { u17_afc: 1, u20_afc: 1, u23_afc: 1, u23_asian: 1, u15: 1, eaff_u15: 1, u17_wc: 1, u20_wc: 1, u17_wwc: 1, u20_wwc: 1, cyfl: 1, weifang: 1, panda: 1 };
  function isYouthResult(r) {
    return !!r && (!!YOUTH_RESULT_CODES[r.code] || ['u15', 'u17', 'u19', 'u20', 'u22', 'u23', 'youth'].indexOf(r.team) >= 0);
  }
  function getTermStartTurn(s) {
    const c = s.career || {};
    if (c.status === 'department') return c.deptStartTurn != null ? c.deptStartTurn : 0;
    return c.termStartTurn != null ? c.termStartTurn : 0;
  }
  function getYouthNtOverview(s, sinceTurn) {
    const since = sinceTurn != null ? sinceTurn : getTermStartTurn(s);
    const arr = (s.national.results || []).filter(function (r) { return isYouthResult(r) && r.turn >= since; });
    const map = { 6: 100, 5: 85, 4: 68, 3: 48, 2: 28, 1: 8 };
    let weighted = 0, sw = 0, top4 = 0, champions = 0, worldCups = 0, best = null;
    arr.forEach(function (r) {
      const w = /_wc$/.test(r.code) ? 1.9 : (r.code === 'cyfl' || r.code === 'weifang' || r.code === 'panda') ? 1.15 : 1.0;
      weighted += (map[r.tier] || 10) * w; sw += w;
      if (r.tier >= 4) top4++;
      if (r.tier >= 5) champions++;
      if (/^(u17_wc|u20_wc|u17_wwc|u20_wwc)$/.test(r.code)) worldCups++;
      if (!best || r.tier > best.tier) best = r;
    });
    let score;
    if (sw > 0) score = clamp(Math.round(weighted / sw), 0, 100);
    else {
      const est = (getTeamStrength(s, 'u15') + getTeamStrength(s, 'u17') + getTeamStrength(s, 'u20') + getTeamStrength(s, 'u23') + getTeamStrength(s, 'u19')) / 5;
      score = clamp(Math.round(est), 0, 100);
    }
    const summary = arr.length
      ? ('U 系列国字号 ' + arr.length + ' 项赛事：四强及以上 ' + top4 + ' 次' + (worldCups ? '，世界大赛 ' + worldCups + ' 次' : '') + (champions ? '，冠亚军 ' + champions + ' 次' : ''))
      : 'U 系列国字号尚无战报，以当前梯队战力估算';
    return { score: score, count: arr.length, top4: top4, champions: champions, worldCups: worldCups, best: best, results: arr, summary: summary };
  }
  function checkResultPromise(s, id, sinceTurn) {
    const since = sinceTurn != null ? sinceTurn : getTermStartTurn(s);
    const arr = (s.national.results || []).filter(function (r) { return r.turn >= since; });
    const has = function (codes, minTier) { return arr.some(function (r) { return codes.indexOf(r.code) >= 0 && r.tier >= (minTier || 1); }); };
    if (id === 'result_senior') return has(['wcq_r18'], 6) || has(['wcq_r4'], 6) || has(['wcq_playoff'], 6) || has(['wc_finals'], 1) || has(['asian_cup'], 4);
    if (id === 'result_u23') return has(['u23_afc'], 4) || has(['u23_asian'], 4);
    if (id === 'result_u17_wc') return has(['u17_afc'], 4) || has(['u17_wc'], 1);
    if (id === 'result_u20_wc') return has(['u20_afc'], 4) || has(['u20_wc'], 1);
    if (id === 'result_youth_cup') return has(['cyfl'], 5) || has(['weifang'], 4) || has(['panda'], 5) || has(['eaff_u15'], 4) || has(['u17_wc'], 1) || has(['u20_wc'], 1);
    return false;
  }
  function getPromiseProgress(s, id, sinceTurn) {
    if (ELECTION_PROMISE_MAP[id] && ELECTION_PROMISE_MAP[id].isResult) return checkResultPromise(s, id, sinceTurn) ? '已达成' : '进行中';
    const m = s.metrics;
    if (id === 'youth_ten') return (m.youthQuality >= 52 || (m.youthPop >= 18 && m.campusCoverage >= 52)) ? '已达成' : '推进中';
    if (id === 'clean_fa') return (m.integrity >= 55 && s.risk <= 55) ? '已达成' : '推进中';
    if (id === 'league_revival') return (m.leagueHealth >= 55 && m.commercial >= 50) ? '已达成' : '推进中';
    if (id === 'world_cup_push') return (getTeamStrength(s, 'senior') >= 60 || checkResultPromise(s, 'result_senior', sinceTurn)) ? '已达成' : '推进中';
    if (id === 'city_engine') return (getMaxCityPhase(s) >= 3 || m.commercial >= 55) ? '已达成' : '推进中';
    if (id === 'overseas_open') return (getOverseasCount(s) >= 16 || m.youthQuality >= 55) ? '已达成' : '推进中';
    return '推进中';
  }
  // 承诺在总览里的进度说明：目标、当前值、进度百分比与可跳转页面
  function getPromiseDetail(s, id, sinceTurn, met) {
    const m = s.metrics;
    const pctTo = function (cur, target) { return clamp(round1(cur / Math.max(0.0001, target) * 100), 0, 100); };
    const out = { target: '', current: '', pct: met ? 100 : 0, tab: 'overview', tabName: '总览', actionLabel: '查看总览' };
    if (id === 'youth_ten') {
      const a = pctTo(m.youthQuality, 52);
      const b = Math.min(pctTo(m.youthPop, 18), pctTo(m.campusCoverage, 52));
      return Object.assign(out, { target: '青训质量 ≥ 52，或注册青少年 ≥ 18 万且校园覆盖 ≥ 52', current: '青训质量 ' + Math.round(m.youthQuality) + ' · 注册青少年 ' + round1(m.youthPop) + ' 万 · 校园覆盖 ' + Math.round(m.campusCoverage), pct: met ? 100 : Math.max(a, b), tab: 'youth', tabName: '青训与体教', actionLabel: '去抓青训' });
    }
    if (id === 'clean_fa') {
      const a = pctTo(m.integrity, 55);
      const b = s.risk <= 55 ? 100 : clamp(round1((100 - s.risk) / 45 * 100), 0, 100);
      return Object.assign(out, { target: '清廉指数 ≥ 55 且廉政风险 ≤ 55', current: '清廉指数 ' + Math.round(m.integrity) + ' · 廉政风险 ' + Math.round(s.risk), pct: met ? 100 : Math.min(a, b), tab: 'governance', tabName: '治理与派系', actionLabel: '去抓治理' });
    }
    if (id === 'league_revival') {
      const a = pctTo(m.leagueHealth, 55), b = pctTo(m.commercial, 50);
      return Object.assign(out, { target: '联赛健康 ≥ 55 且商业价值 ≥ 50', current: '联赛健康 ' + Math.round(m.leagueHealth) + ' · 商业价值 ' + Math.round(m.commercial), pct: met ? 100 : Math.min(a, b), tab: 'league', tabName: '职业联赛', actionLabel: '去抓联赛' });
    }
    if (id === 'world_cup_push') {
      const str = Math.round(getTeamStrength(s, 'senior'));
      const gotResult = checkResultPromise(s, 'result_senior', sinceTurn);
      return Object.assign(out, { target: '男足实力 ≥ 60，或任内取得世界杯晋级／亚洲杯四强', current: '男足实力 ' + str + ' · FIFA 第 ' + getFifaRank(s) + ' 位 · 大赛硬成绩：' + (gotResult ? '已取得' : '未取得'), pct: met ? 100 : pctTo(str, 60), tab: 'national', tabName: '国家队', actionLabel: '去抓国家队' });
    }
    if (id === 'city_engine') {
      const phase = getMaxCityPhase(s);
      const phaseNames = ['未立项', '规划选址', '建设施工', '开园运营', '成熟足球之城'];
      const a = pctTo(phase, 3), b = pctTo(m.commercial, 55);
      return Object.assign(out, { target: '任一座足球城进入开园运营（三期），或商业价值 ≥ 55', current: '足球城最高阶段 ' + (phaseNames[phase] || phaseNames[0]) + '（' + getCityList(s).length + ' 座）· 商业价值 ' + Math.round(m.commercial), pct: met ? 100 : Math.max(a, b), tab: 'city', tabName: '足球城', actionLabel: '去抓足球城' });
    }
    if (id === 'overseas_open') {
      const cnt = getOverseasCount(s);
      const a = pctTo(cnt, 16), b = pctTo(m.youthQuality, 55);
      return Object.assign(out, { target: '留洋军团 ≥ 16 人，或青训质量 ≥ 55', current: '留洋军团 ' + cnt + ' 人 · 青训质量 ' + Math.round(m.youthQuality), pct: met ? 100 : Math.max(a, b), tab: 'overseas', tabName: '留洋与海外', actionLabel: '去抓留洋' });
    }
    // 成绩承诺：以任内国字号大赛战绩为准，战力进度只作准备度参考
    const resultMeta = {
      result_senior: { team: 'senior', name: '男足国家队', target: '任内晋级世界杯正赛，或打进亚洲杯四强', base: 60 },
      result_u23: { team: 'u23', name: 'U23 国奥', target: '任内 U23 亚洲杯打进四强，拿到世界大赛入场券', base: 64 },
      result_u17_wc: { team: 'u17', name: 'U17 国少', target: '任内 U17 亚洲杯打进四强，晋级 FIFA U17 世界杯', base: 64 },
      result_u20_wc: { team: 'u20', name: 'U20 国青', target: '任内 U20 亚洲杯打进四强，晋级 FIFA U20 世界杯', base: 64 },
      result_youth_cup: { team: 'youth', name: 'U 系列梯队', target: '任内中青赛、潍坊杯或 U 系列青少年赛事打进四强／夺冠', base: 58 }
    };
    const rm = resultMeta[id];
    if (rm) {
      const power = Math.round(getTeamStrength(s, rm.team));
      return Object.assign(out, { target: rm.target, current: rm.name + '战力 ' + power + ' · 任内战绩：' + (met ? '已达成' : '尚未突破'), pct: met ? 100 : Math.min(90, pctTo(power, rm.base)), tab: 'national', tabName: '国家队', actionLabel: '去抓国字号' });
    }
    return out;
  }
  function evaluatePromises(s, sinceTurn) {
    const c = s.career || {};
    const ids = Array.isArray(c.promises) ? c.promises : [];
    const since = sinceTurn != null ? sinceTurn : getTermStartTurn(s);
    return ids.map(function (id) {
      const p = ELECTION_PROMISE_MAP[id]; if (!p) return null;
      const progress = getPromiseProgress(s, id, since);
      const met = progress === '已达成';
      const detail = getPromiseDetail(s, id, since, met);
      return {
        id: p.id, title: p.title, desc: p.desc, isResult: !!p.isResult, met: met, progress: progress,
        glyph: p.glyph, color: p.color, target: detail.target, current: detail.current, pct: detail.pct,
        tab: detail.tab, tabName: detail.tabName, actionLabel: detail.actionLabel
      };
    }).filter(Boolean);
  }
  function validatePromisePick(promiseIds, label) {
    const ids = [];
    (Array.isArray(promiseIds) ? promiseIds : []).forEach(function (id) { if (ELECTION_PROMISE_MAP[id] && ids.indexOf(id) < 0) ids.push(id); });
    if (ids.length !== 2) return { ok: false, reason: '请选择 2 项' + label + '（其中至少 1 项必须是成绩承诺）' };
    if (!ids.some(function (id) { return ELECTION_PROMISE_MAP[id].isResult; })) return { ok: false, reason: label + '中必须包含至少 1 项成绩承诺（国家队 / 国奥队 / 青训 U 系列赛事）' };
    return { ok: true, ids: ids };
  }
  function setStartPromises(s, promiseIds) {
    const c = ensureCareer(s);
    if (c.openingPromiseDone) return { ok: false, reason: '就任承诺已经确认过了' };
    if (!Array.isArray(promiseIds)) return { ok: false, reason: '请选择 2 项就任承诺' };
    const pick = validatePromisePick(promiseIds, '就任承诺');
    if (!pick.ok) return { ok: false, reason: pick.reason };
    const ids = pick.ids;
    c.promises = ids;
    c.openingPromiseDone = true;
    addNews(s, { source: 'official', title: '新主席就任：公布「' + ids.map(function (id) { return ELECTION_PROMISE_MAP[id].title; }).join('」「') + '」承诺', summary: '在就任发布会上，新一任足协主席公开承诺：' + ids.map(function (id) { return ELECTION_PROMISE_MAP[id].desc; }).join(' '), tone: 'pos', tag: '时政' });
    clampAll(s);
    return { ok: true, promises: evaluatePromises(s, 0), message: '就任承诺已确认：' + ids.map(function (id) { return ELECTION_PROMISE_MAP[id].title; }).join('、') };
  }
  function getStartPromises(s) { return getElectionPromises(s); }

  function evaluateTenure(s) {
    const c = ensureCareer(s);
    const dims = getDimensionScores(s);
    const weights = { youth: 0.22, national: 0.25, leagueGov: 0.19, eduBalance: 0.12, city: 0.10, media: 0.12 };
    let base = 0;
    Object.keys(weights).forEach(function (k) { base += dims[k] * weights[k]; });
    const bonus = Math.min(6, s.achievements.length * 0.8);
    const startTurn = c.termStartTurn || 0;
    const youthNt = getYouthNtOverview(s, startTurn);
    const promises = evaluatePromises(s, startTurn);
    const resultUnmet = promises.filter(function (p) { return p.isResult && !p.met; });
    const promiseMetCount = promises.filter(function (p) { return p.met; }).length;
    const promiseBonus = clamp(round1(promiseMetCount * 1.5), 0, 3);
    const youthAdj = clamp(round1((youthNt.score - 50) * 0.10), -5, 5);
    const resultPenalty = resultUnmet.length ? -4 : 0;
    const legacyPenalty = (s.flags && s.flags.legacyPenalty) ? s.flags.legacyPenalty : 0;
    const total = clamp(round1(base + bonus + promiseBonus + youthAdj + resultPenalty - legacyPenalty), 0, 100);
    const grade = total >= 86 ? 'S' : total >= 74 ? 'A' : total >= 62 ? 'B' : total >= 50 ? 'C' : total >= 38 ? 'D' : 'E';
    let minFaction = 100, minKey = FACTION_IDS[0];
    FACTION_IDS.forEach(function (f) { if (s.factions[f] < minFaction) { minFaction = s.factions[f]; minKey = f; } });
    const goals = getTermGoals(s);
    const goalsMet = goals.filter(function (g) { return g.met; }).length;
    const goalsRequired = 2;
    const reasons = [];
    if (total < 50) reasons.push('综合评分 ' + total + ' 未达到续任线 50');
    if (s.political < 35) reasons.push('政治资本 ' + Math.round(s.political) + ' 低于 35');
    if (minFaction < 20) reasons.push('「' + D.FACTIONS[minKey].name + '」关系仅 ' + Math.round(minFaction) + '，执委会失去信任');
    if (s.flags.forcedOut) reasons.push(s.flags.forcedOut);
    if (legacyPenalty > 0) reasons.push('离任审计与历史旧账影响：历史评价扣减 ' + legacyPenalty + ' 分');
    if (!s.flags.forcedOut && goalsMet < goalsRequired) reasons.push('任期成绩单仅达成 ' + goalsMet + ' / ' + goalsRequired + ' 项，未达到续任所需的 2 项成绩');
    if (resultUnmet.length) reasons.push('成绩承诺未达成：' + resultUnmet.map(function (p) { return p.title; }).join('、') + '（直接影响连任资格）');
    const eligible = !s.flags.forcedOut && total >= 50 && s.political >= 35 && minFaction >= 20 && goalsMet >= goalsRequired && resultUnmet.length === 0;
    const endYear = 2026 + Math.floor(Math.max(0, s.turn) / 2) - 1;
    const termNum = c.termNumber || s.term || 1;
    return {
      term: termNum, termLabel: termNumberLabel(termNum), termStartTurn: startTurn, atTurn: s.turn,
      atLabel: endYear + ' 年终考核（' + termNumberLabel(termNum) + '）',
      total: total, base: round1(base), bonus: round1(bonus), legacyPenalty: legacyPenalty,
      promiseBonus: promiseBonus, youthAdj: youthAdj, resultPenalty: resultPenalty,
      youthNt: youthNt, promises: promises, grade: grade, dims: dims, weights: weights,
      goals: goals, goalsMet: goalsMet, goalsRequired: goalsRequired,
      eligible: eligible, canContinue: eligible, reasons: reasons, minFaction: Math.round(minFaction), minFactionKey: minKey,
      legacy: getLegacyTitle(s, dims, total), achievementsCount: s.achievements.length
    };
  }

  function recordEvaluation(s, ev) { s.termEvaluations.push(clone(ev)); s.lastEvaluation = ev; }
  function resetQuarterResources(s) {
    s.quarter = 0; s.ap = s.maxAp || 3;
    if (!s.flags) s.flags = {};
    s.flags.actionUsage = {}; s.flags.categoryUsage = {}; s.flags.categoryApUsed = {}; s.flags.corruptionUsage = {};
  }
  // 继任者 / 代理主席的政策审查：延续、保留、降级或推翻前任政策
  function decidePolicyHandover(s, profile, protectedIds) {
    const stance = profile.stance || HANDOVER_STANCES.inherit;
    const mode = stance.mode || 'inherit';
    const focus = profile.focus || [];
    const own = profile.policies || [];
    const protectedMap = {}; (protectedIds || []).forEach(function (id) { protectedMap[id] = 1; });
    const review = { mode: mode, label: stance.label, desc: stance.desc, kept: [], continued: [], adjusted: [], repealed: [] };
    D.POLICIES.forEach(function (p) {
      const lvl = policyLevel(s, p.id);
      if (lvl <= 0) return;
      const inOwn = own.indexOf(p.id) >= 0;
      const inFocus = focus.indexOf(p.domain) >= 0;
      const isProtected = !!protectedMap[p.id];
      let action = 'keep';
      if (mode === 'inherit') action = 'keep';
      else if (mode === 'selective') action = (inOwn || inFocus || isProtected || isYouthDomain(p.domain)) ? 'keep' : 'repeal';
      else if (mode === 'pragmatic') {
        if (inOwn || inFocus || isProtected) action = 'keep';
        else if (lvl >= 2 && ((p.id.charCodeAt(0) + lvl) % 2 === 0)) action = 'adjust';
        else action = 'repeal';
      } else if (mode === 'overturn') {
        action = (inOwn || isProtected) ? 'keep' : 'repeal';
      }
      const entry = { id: p.id, name: p.name, domain: p.domain, oldLevel: lvl, newLevel: lvl, action: action };
      if (action === 'keep') {
        if (inOwn) review.continued.push(entry); else review.kept.push(entry);
      } else if (action === 'adjust') {
        entry.newLevel = Math.max(0, lvl - 1); entry.reason = '保留基本框架，但下调投入与推进强度';
        review.adjusted.push(entry);
      } else {
        entry.newLevel = 0; entry.reason = mode === 'overturn' ? '与自身施政路线不符，宣布撤销' : '不属于施政重点，宣布退出';
        review.repealed.push(entry);
      }
    });
    return review;
  }
  function applyPolicyHandover(s, profile, actorName, opts) {
    opts = opts || {};
    const review = decidePolicyHandover(s, profile, opts.protectedIds);
    const pressureEvents = [];
    review.adjusted.concat(review.repealed).forEach(function (en) {
      const p = POLICY_MAP[en.id]; if (!p) return;
      const reverse = {};
      for (let i = en.newLevel; i < en.oldLevel; i++) {
        const ld = p.levels[i]; if (!ld) continue;
        [ld.factions, ld.instant].forEach(function (eff) {
          Object.keys(eff || {}).forEach(function (k) {
            if (FACTION_IDS.indexOf(k) >= 0 && typeof eff[k] === 'number') reverse[k] = round1((reverse[k] || 0) - eff[k] * 0.7);
          });
        });
      }
      s.policies[en.id] = en.newLevel;
      if (Object.keys(reverse).length) {
        applyRawEffects(s, reverse);
        const label = actorName + (en.action === 'repeal' ? '撤销' : '下调') + '「' + en.name + '」';
        const rev = triggerFactionBacklash(s, label, reverse, { actor: actorName });
        if (rev && rev.length) pressureEvents.push.apply(pressureEvents, rev);
      }
    });
    if (opts.news !== false) {
      if (review.repealed.length) {
        addNews(s, { source: 'official', title: actorName + '撤销 ' + review.repealed.length + ' 项前任政策：' + review.repealed.slice(0, 4).map(function (x) { return '「' + x.name + '」'; }).join('、') + (review.repealed.length > 4 ? '等' : ''), summary: '新任领导层公布政策审查结果：' + review.repealed.map(function (x) { return x.name + '（原 Lv.' + x.oldLevel + '，' + x.reason + '）'; }).join('；') + '。相关派系、媒体与网红迅速作出反应。', tone: 'neu', tag: '时政' });
      }
      if (review.adjusted.length) {
        addNews(s, { source: 'pro', title: actorName + '下调 ' + review.adjusted.length + ' 项前任政策：' + review.adjusted.map(function (x) { return '「' + x.name + '」'; }).join('、'), summary: '审查认为这些政策方向尚可，但投入过猛或与当前重点不符：' + review.adjusted.map(function (x) { return x.name + ' Lv.' + x.oldLevel + ' → Lv.' + x.newLevel; }).join('；') + '。', tone: 'neu', tag: '时政' });
      }
      if (review.continued.length) {
        addNews(s, { source: 'official', title: actorName + '确认延续 ' + review.continued.length + ' 项改革：' + review.continued.slice(0, 5).map(function (x) { return '「' + x.name + '」'; }).join('、'), summary: '新任领导层表示，这些改革符合自身施政方向，将继续推进并加大投入。', tone: 'pos', tag: '时政' });
      }
    }
    if (review.repealed.length + review.adjusted.length > 0 || review.continued.length > 0) {
      generateInfluencerPosts(s, { kind: 'handover', actorName: actorName, mode: review.mode, repealed: review.repealed.length, adjusted: review.adjusted.length, continued: review.continued.length, kept: review.kept.length });
    }
    clampAll(s);
    return { review: review, pressureEvents: pressureEvents };
  }
  function previewPolicyHandover(s, successorId) {
    const succ = SUCCESSOR_CANDIDATES.filter(function (x) { return x.id === successorId; })[0];
    if (!succ) return null;
    const review = decidePolicyHandover(s, succ, null);
    return {
      stance: review.label, desc: review.desc, mode: review.mode,
      repealed: review.repealed, adjusted: review.adjusted, continued: review.continued, kept: review.kept,
      total: review.repealed.length + review.adjusted.length + review.continued.length + review.kept.length
    };
  }
  function rivalPolicyReview(s, rival, dep) {
    if (!rival || !dep) return null;
    const profile = { stance: rival.stance, focus: rival.focus, policies: [] };
    const res = applyPolicyHandover(s, profile, '代理主席' + rival.name, { protectedIds: dep.policies || [] });
    res.review.protectedDept = dep.name;
    return res.review;
  }

  /* ============================================================
   * 部门蛰伏、竞选承诺、接班人
   * ============================================================ */
  function getDepartmentRelation(s, depOrId) {
    const dep = typeof depOrId === 'string' ? DEPARTMENT_MAP[depOrId] : depOrId;
    if (!dep) return { ok: false, score: 0, evidence: [] };
    let score = 0; const evidence = [];
    dep.relationPolicies.forEach(function (id) {
      const lvl = policyLevel(s, id);
      if (lvl > 0) { score += lvl * 2; evidence.push((POLICY_MAP[id] ? POLICY_MAP[id].name : id) + ' Lv.' + lvl); }
    });
    dep.relationActions.forEach(function (id) {
      const n = (s.flags.actionsDone && s.flags.actionsDone[id]) || 0;
      if (n > 0) { score += Math.min(4, n); evidence.push((D.ACTIONS[id] ? D.ACTIONS[id].name : id) + (n > 1 ? ' ×' + n : '')); }
    });
    if (dep.relationExtra) {
      const ex = dep.relationExtra(s);
      if (ex) { score += ex.score || 1; if (ex.text) evidence.push(ex.text); }
    }
    return { ok: score > 0, score: score, evidence: evidence };
  }
  function getRelatedDepartments(s) {
    const out = [];
    DEPARTMENTS.forEach(function (dep) {
      const rel = getDepartmentRelation(s, dep);
      if (rel.ok) out.push({ department: dep, relation: rel });
    });
    return out;
  }
  function generateRival(s) {
    const prof = clone(RIVAL_PROFILES[Math.floor(nextRand(s) * RIVAL_PROFILES.length) % RIVAL_PROFILES.length]);
    prof.startTurn = s.turn; prof.endTurn = s.turn + TERM_LEN;
    prof.startYear = 2026 + Math.floor(s.turn / 2); prof.endYear = prof.startYear + 3;
    return prof;
  }
  function getDeptMetricValue(s, item) {
    if (item.get) return clamp(round1(item.get(s)), 0, 100);
    return clamp(round1(getSpecialMetric(s, item.key)), 0, 100);
  }
  function captureDeptBaseline(s, dep) {
    const levels = {};
    dep.policies.forEach(function (id) { levels[id] = policyLevel(s, id); });
    return {
      turn: s.turn, metrics: clone(s.metrics), risk: s.risk, political: s.political, cityPhase: getMaxCityPhase(s), cityCount: getCityList(s).length,
      deptMetrics: dep.metrics.map(function (it) { return { key: it.key, label: it.label, value: getDeptMetricValue(s, it) }; }),
      policyLevels: levels, resolved: (s.fans && s.fans.stats ? s.fans.stats.resolved : 0)
    };
  }
  function evaluateDepartmentPeriod(s) {
    const c = ensureCareer(s);
    const dep = DEPARTMENT_MAP[c.departmentId] || DEPARTMENTS[0];
    const base = c.deptBaseline || captureDeptBaseline(s, dep);
    const rows = dep.metrics.map(function (it) {
      const after = getDeptMetricValue(s, it);
      const beforeItem = (base.deptMetrics || []).filter(function (x) { return x.key === it.key; })[0];
      const before = beforeItem ? beforeItem.value : round1(base.metrics ? (base.metrics[it.key] || 0) : 0);
      return { key: it.key, label: it.label, before: round1(before), after: after, delta: round1(after - before) };
    });
    const avgBefore = rows.length ? rows.reduce(function (a, x) { return a + x.before; }, 0) / rows.length : 0;
    const avgNow = rows.length ? rows.reduce(function (a, x) { return a + x.after; }, 0) / rows.length : 0;
    let policyGain = 0;
    dep.policies.forEach(function (id) { policyGain += Math.max(0, policyLevel(s, id) - ((base.policyLevels && base.policyLevels[id]) || 0)); });
    const deptScore = clamp(round1(avgNow * 0.6 + (avgNow - avgBefore) * 1.5 + policyGain * 4 + 6), 0, 100);
    const overallKeys = ['youthQuality', 'leagueHealth', 'integrity', 'commercial', 'fanTrust', 'seniorStrength', 'balance', 'coachQuality'];
    let dsum = 0;
    overallKeys.forEach(function (k) { dsum += (s.metrics[k] || 0) - ((base.metrics && base.metrics[k]) || 0); });
    const dAvg = dsum / overallKeys.length;
    const rivalApproval = clamp(round1(46 + dAvg * 0.9 + ((c.rival && c.rival.boost) || 0)), 22, 82);
    const rivalSummary = c.rival
      ? c.rival.name + '主政四年，' + (dAvg >= 3 ? '整体指标稳中有升，代理主席拥有一定政绩资本；' : dAvg >= -2 ? '整体表现中规中矩，舆论评价两极；' : '改革基本停滞，球迷与媒体不满情绪上升；') + '你分管的' + dep.name + '则交出了另一份答卷。' + (c.rivalReview ? ' 上任后，TA以「' + c.rivalReview.label + '」的方式审查你留下的政策：撤销 ' + c.rivalReview.repealed.length + ' 项、下调 ' + c.rivalReview.adjusted.length + ' 项、保留或延续 ' + (c.rivalReview.kept.length + c.rivalReview.continued.length) + ' 项。' + ((c.rivalReview.repealed.length + c.rivalReview.adjusted.length) > 0 ? '你的部分改革成果已被改写。' : '你的政策框架基本得以保留。') : '')
      : '';
    const startTurn = c.deptStartTurn != null ? c.deptStartTurn : s.turn;
    const startYear = 2026 + Math.floor(startTurn / 2);
    const endYear = 2026 + Math.floor(s.turn / 2) - 1;
    const summary = '你在' + dep.name + '蛰伏四年：部门相关指标平均 ' + round1(avgNow) + '（' + ((avgNow - avgBefore) >= 0 ? '+' : '') + round1(avgNow - avgBefore) + '），推动本职政策 ' + policyGain + ' 级，部门评分 ' + round1(deptScore) + '。';
    return {
      deptId: dep.id, deptName: dep.name, role: dep.role, glyph: dep.glyph, color: dep.color, soft: dep.soft,
      deptScore: round1(deptScore), rivalApproval: rivalApproval, rival: c.rival ? clone(c.rival) : null,
      metricRows: rows, policyGain: policyGain, avgNow: round1(avgNow), avgBefore: round1(avgBefore), delta: round1(avgNow - avgBefore),
      summary: summary, rivalSummary: rivalSummary, rivalReview: c.rivalReview || null, startTurn: startTurn, endTurn: s.turn, startYear: startYear, endYear: endYear,
      resolvedDelta: (s.fans && s.fans.stats ? s.fans.stats.resolved : 0) - (base.resolved || 0)
    };
  }
  function getElectionPromises(s) {
    return ELECTION_PROMISES.map(function (p) {
      const blocAvg = p.blocs.reduce(function (a, f) { return a + (s.factions[f] || 50); }, 0) / p.blocs.length;
      const metricAvg = p.metrics.reduce(function (a, it) { return a + getSpecialMetric(s, it.key); }, 0) / p.metrics.length;
      const resonance = clamp(round1(blocAvg * 0.5 + metricAvg * 0.5), 0, 100);
      return {
        id: p.id, title: p.title, glyph: p.glyph, color: p.color, desc: p.desc, isResult: !!p.isResult,
        blocs: p.blocs.map(function (id) { return D.FACTIONS[id] ? D.FACTIONS[id].name : id; }),
        metrics: p.metrics.map(function (it) { return { label: it.label, value: Math.round(getSpecialMetric(s, it.key)) }; }),
        blocScore: round1(blocAvg), metricScore: round1(metricAvg), resonance: resonance
      };
    });
  }
  function continuePresident(s, promiseIds) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (c.status !== 'president' || c.pendingDecision !== 'term_end') return { ok: false, reason: '当前不在任期续任节点' };
    const ev = c.lastTermResult || s.lastEvaluation;
    if (!ev || !ev.eligible) return { ok: false, reason: '任期考核未达标，无法继续担任主席' };
    if (s.flags.forcedOut) return { ok: false, reason: s.flags.forcedOut };
    // 新任期承诺：可以重新选择 2 项（至少 1 项成绩承诺），不再被上一届已完成的承诺绑住；
    // 为兼容旧接口，未传承诺时沿用上一届承诺（旧存档仍能正常续任）。
    let newPromises = null;
    if (promiseIds != null) {
      const pick = validatePromisePick(promiseIds, '新任期承诺');
      if (!pick.ok) return { ok: false, reason: pick.reason };
      newPromises = pick.ids;
    } else {
      const prev = (Array.isArray(c.promises) ? c.promises : []).filter(function (id) { return !!ELECTION_PROMISE_MAP[id]; });
      if (prev.length === 2) newPromises = prev.slice();
      else return { ok: false, reason: '请为新任期选择 2 项承诺（其中至少 1 项必须是成绩承诺）' };
    }
    const startYear = 2026 + Math.floor((c.termStartTurn || 0) / 2);
    c.termsLog.push({ term: c.termNumber, role: '足协主席', startTurn: c.termStartTurn || 0, endTurn: s.turn, startYear: startYear, endYear: startYear + 3, outcome: '考核通过 · 继续担任主席', score: ev.total, grade: ev.grade, goalsMet: ev.goalsMet });
    c.termNumber += 1; s.term = c.termNumber; c.termStartTurn = s.turn; c.pendingDecision = null; c.lastTermResult = null; c.status = 'president';
    c.promises = newPromises.slice();
    resetQuarterResources(s); s.flags.reelected = true;
    applyRawEffects(s, { political: 4 });
    s.factions.bureau = clamp((s.factions.bureau || 50) + 2, 0, 100);
    s.factions.local = clamp((s.factions.local || 50) + 1, 0, 100);
    s.national.lastResults = [];
    s.events.pending = [];
    const nextStartYear = 2026 + Math.floor(s.turn / 2);
    const promiseTitles = newPromises.map(function (id) { return '「' + ELECTION_PROMISE_MAP[id].title + '」'; }).join('');
    addNews(s, { source: 'official', title: '足协主席考核通过，继续连任：' + termNumberLabel(c.termNumber) + '开启', summary: '执委会认可你在' + termNumberLabel(c.termNumber - 1) + '的成绩单，表决支持继续担任中国足协主席。新任期' + nextStartYear + '—' + (nextStartYear + 3) + '正式开启，新任期承诺公布：' + promiseTitles + '。', tone: 'pos', tag: '时政' });
    generateEventsForTurn(s);
    clampAll(s);
    return { ok: true, term: c.termNumber, termLabel: termNumberLabel(c.termNumber), promises: evaluatePromises(s, s.turn), message: '考核通过，开启' + termNumberLabel(c.termNumber) + '（' + nextStartYear + '—' + (nextStartYear + 3) + '）' };
  }
  function enterDepartment(s, deptId) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (c.status !== 'president' || c.pendingDecision !== 'term_end') return { ok: false, reason: '当前不在换届节点' };
    const ev = c.lastTermResult || s.lastEvaluation;
    if (ev && ev.eligible) return { ok: false, reason: '你已通过任期考核，可以直接续任主席' };
    if (s.flags.forcedOut) return { ok: false, reason: '你已被迫离开主席岗位，无法留任部门' };
    processOldDeals(s, 'exit'); // 离任审计：旧合作被重新审视（若尚未翻出）
    const dep = DEPARTMENT_MAP[deptId];
    if (!dep) return { ok: false, reason: '未知部门' };
    const rel = getDepartmentRelation(s, dep);
    if (!rel.ok) return { ok: false, reason: '该部门与你的改革轨迹没有直接关联，无法安排' };
    const startYear = 2026 + Math.floor((c.termStartTurn || 0) / 2);
    c.termsLog.push({ term: c.termNumber, role: '足协主席', startTurn: c.termStartTurn || 0, endTurn: s.turn, startYear: startYear, endYear: startYear + 3, outcome: '考核未达标 · 转任' + dep.name, score: ev ? ev.total : 0, grade: ev ? ev.grade : '', goalsMet: ev ? ev.goalsMet : 0 });
    c.status = 'department'; c.departmentId = dep.id; c.deptStartTurn = s.turn; c.deptBaseline = captureDeptBaseline(s, dep);
    c.rival = generateRival(s); c.deptAttempts = (c.deptAttempts || 0) + 1; c.pendingDecision = null; c.lastTermResult = null; c.lastDeptResult = null; c.lastElection = null; c.promises = [];
    // 新主席上任：审查前任（玩家）留下的政策，可选择延续、保留、下调或推翻（玩家分管部门的政策受保护）
    c.rivalReview = rivalPolicyReview(s, c.rival, dep);
    resetQuarterResources(s); s.events.pending = [];
    const rr = c.rivalReview;
    const rrNote = rr ? ' 新主席上任后以「' + rr.label + '」的方式处理你留下的政策：撤销 ' + rr.repealed.length + ' 项、下调 ' + rr.adjusted.length + ' 项、保留或延续 ' + (rr.kept.length + rr.continued.length) + ' 项；你分管' + dep.name + '的政策暂被保留。' : '';
    addNews(s, { source: 'official', title: '足协完成换届：' + c.rival.name + '出任主席，你转任' + dep.name, summary: '执委会公布新一届领导班子：' + c.rival.name + '（' + c.rival.title + '）出任足协主席。' + c.rival.desc + ' 你将继续担任' + dep.role + '，' + dep.desc + rrNote, tone: 'neu', tag: '时政' });
    updateTechDirectionAtEndTurn(s, true);
    generateEventsForTurn(s);
    clampAll(s);
    return { ok: true, message: '你转任' + dep.name + '（' + dep.role + '），进入蛰伏期；代理主席为' + c.rival.name, department: dep, rival: c.rival, rivalReview: rr };
  }
  function runElection(s, promiseIds) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (c.status !== 'department' || c.pendingDecision !== 'department_end') return { ok: false, reason: '当前不在足协换届选举阶段' };
    const ids = [];
    (promiseIds || []).forEach(function (id) { if (ELECTION_PROMISE_MAP[id] && ids.indexOf(id) < 0) ids.push(id); });
    if (ids.length < 2) return { ok: false, reason: '请选择 2 项竞选承诺后再提交' };
    const chosen = ids.slice(0, 2);
    if (!chosen.some(function (id) { return ELECTION_PROMISE_MAP[id] && ELECTION_PROMISE_MAP[id].isResult; })) {
      return { ok: false, reason: '竞选承诺中必须至少包含 1 项成绩承诺（国家队 / 国奥队 / 青训 U 系列赛事）' };
    }
    const deptEval = c.lastDeptResult || evaluateDepartmentPeriod(s);
    const promos = getElectionPromises(s).filter(function (p) { return chosen.indexOf(p.id) >= 0; });
    const promiseAvg = promos.reduce(function (a, p) { return a + p.resonance; }, 0) / promos.length;
    let avgFaction = 0; FACTION_IDS.forEach(function (f) { avgFaction += s.factions[f] || 0; }); avgFaction /= FACTION_IDS.length;
    // 蛰伏期国字号各年龄段成绩，直接计入参选支持度
    const youthNt = getYouthNtOverview(s, c.deptStartTurn != null ? c.deptStartTurn : getTermStartTurn(s));
    const youthBoost = clamp(round1((youthNt.score - 50) * 0.12), -4, 4);
    const support = round1(clamp(deptEval.deptScore * 0.32 + s.political * 0.12 + avgFaction * 0.16 + promiseAvg * 0.40 + youthBoost, 0, 100));
    const rivalScore = round1(deptEval.rivalApproval);
    const probability = round2(clamp(0.5 + (support - rivalScore) / 55, 0.05, 0.93));
    const win = chance(s, probability);
    const result = {
      ok: true, win: win, support: support, rivalScore: rivalScore, probability: probability, promiseAvg: round1(promiseAvg),
      youthNtScore: youthNt.score, youthNtSummary: youthNt.summary, youthBoost: youthBoost,
      promises: promos, deptScore: deptEval.deptScore, rivalApproval: deptEval.rivalApproval,
      deptName: deptEval.deptName, role: deptEval.role, rival: c.rival ? clone(c.rival) : null, turn: s.turn, year: periodInfo(s.turn).year
    };
    if (win) {
      c.termsLog.push({ term: c.termNumber, role: '蛰伏期 · ' + deptEval.deptName, startTurn: deptEval.startTurn, endTurn: s.turn, startYear: deptEval.startYear, endYear: deptEval.endYear, outcome: '换届选举获胜 · 重返主席岗位', score: round1(support), grade: '—', goalsMet: 0 });
      c.termNumber += 1; s.term = c.termNumber; c.termStartTurn = s.turn; c.status = 'president'; c.departmentId = null; c.deptStartTurn = null; c.deptBaseline = null; c.rival = null; c.pendingDecision = null; c.lastDeptResult = null; c.lastTermResult = null; c.promises = chosen.slice(); c.lastElection = result;
      resetQuarterResources(s); s.events.pending = []; s.national.lastResults = [];
      applyRawEffects(s, { political: 6, mediaSelf: 2, fanTrust: 2 });
      s.factions.bureau = clamp((s.factions.bureau || 50) + 2, 0, 100);
      s.factions.media = clamp((s.factions.media || 50) + 1, 0, 100);
      const nextStartYear = 2026 + Math.floor(s.turn / 2);
      addNews(s, { source: 'official', title: '足协换届：你携「' + promos.map(function (p) { return p.title; }).join('」「') + '」当选新一任主席', summary: '执委会投票结果公布，你以 ' + support + ' 对 ' + rivalScore + ' 的支持度击败代理主席' + (result.rival ? result.rival.name : '') + '，重返主席岗位。' + termNumberLabel(c.termNumber) + '（' + nextStartYear + '—' + (nextStartYear + 3) + '）正式开启。', tone: 'pos', tag: '时政' });
      generateEventsForTurn(s);
      clampAll(s);
      result.term = c.termNumber; result.termLabel = termNumberLabel(c.termNumber); result.returned = true;
      result.message = '你赢得换届选举，重返足协主席岗位，开启' + termNumberLabel(c.termNumber);
    } else {
      c.pendingDecision = 'election_lost'; c.lastElection = result; c.promises = [];
      addNews(s, { source: 'pro', title: '足协换届：代理主席' + (result.rival ? result.rival.name : '') + '赢得连任，你的竞选未能翻盘', summary: '投票结果显示你的支持度 ' + support + ' 低于对手 ' + rivalScore + '。你仍留在' + deptEval.deptName + '，未来是继续蛰伏、培养接班人还是退出第一线，需要作出选择。', tone: 'neu', tag: '时政' });
      clampAll(s);
      result.message = '竞选失利：支持度 ' + support + ' 对 ' + rivalScore + '，你未能重返主席岗位';
    }
    return result;
  }
  function stayInDepartment(s) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (c.status !== 'department' || c.pendingDecision !== 'election_lost') return { ok: false, reason: '当前无法继续留任部门' };
    const dep = DEPARTMENT_MAP[c.departmentId];
    if (!dep) return { ok: false, reason: '部门信息缺失' };
    const last = c.lastDeptResult || {};
    c.termsLog.push({ term: null, role: '蛰伏期 · ' + dep.name, startTurn: last.startTurn, endTurn: s.turn, startYear: last.startYear || (2026 + Math.floor(s.turn / 2) - 4), endYear: last.endYear || (2026 + Math.floor(s.turn / 2) - 1), outcome: '竞选失利 · 留任部门', score: c.lastElection ? c.lastElection.support : 0, grade: '—', goalsMet: 0 });
    c.deptAttempts = (c.deptAttempts || 0) + 1; c.deptStartTurn = s.turn; c.deptBaseline = captureDeptBaseline(s, dep); c.rival = generateRival(s);
    c.pendingDecision = null; c.lastDeptResult = null; c.lastElection = null; c.promises = [];
    c.rivalReview = rivalPolicyReview(s, c.rival, dep);
    resetQuarterResources(s); s.events.pending = [];
    addNews(s, { source: 'official', title: '执委会宣布过渡安排：' + c.rival.name + '代理主席，你继续留任' + dep.name, summary: '新的四年周期开始。你选择继续留在' + dep.name + '深耕，等待下一个换届周期再次竞选足协主席。', tone: 'neu', tag: '时政' });
    generateEventsForTurn(s);
    clampAll(s);
    return { ok: true, message: '你继续留任' + dep.name + '，等待下一个换届周期' };
  }
  function scoreEffectsForSuccessor(eff, succ) {
    let sc = 0;
    Object.keys(eff || {}).forEach(function (k) {
      const v = eff[k]; if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) < 1e-9) return;
      const focus = succ.focus || [];
      const isFocus = (focus.indexOf('youth') >= 0 && ['youthQuality', 'youthPop', 'campusCoverage', 'coachQuality'].indexOf(k) >= 0)
        || (focus.indexOf('national') >= 0 && ['seniorStrength', 'womenStrength', 'mediaOfficial'].indexOf(k) >= 0)
        || (focus.indexOf('league') >= 0 && ['leagueHealth', 'commercial', 'integrity', 'fanTrust', 'mediaSelf'].indexOf(k) >= 0)
        || (focus.indexOf('economy') >= 0 && ['commercial', 'fanTrust', 'womenStrength', 'balance'].indexOf(k) >= 0);
      if (k === 'risk') sc -= v * 0.55;
      else if (k === 'funds') sc += v * 0.4;
      else if (k === 'political') sc += v * 0.6;
      else if (FACTION_IDS.indexOf(k) >= 0) sc += v * 0.55;
      else if (has(FX_BOUNDS, k)) sc += v * (isFocus ? 1.25 : 0.75);
      else sc += v * 0.15;
    });
    return sc;
  }
  function startSuccessorEpilogue(s, successorId) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '游戏已经结束' };
    const succ = SUCCESSOR_CANDIDATES.filter(function (x) { return x.id === successorId; })[0];
    if (!succ) return { ok: false, reason: '无效的接班人' };
    const before = clone(s.metrics); const startTurn = s.turn; const startYear = 2026 + Math.floor(s.turn / 2);
    const ev0 = c.lastTermResult || s.lastEvaluation || null;
    const wasEligible = !!(ev0 && ev0.eligible);
    const forced = !!s.flags.forcedOut;
    processOldDeals(s, 'exit'); // 下课/交棒：离任审计翻出旧账
    if (c.status === 'president' && c.pendingDecision === 'term_end') {
      c.termsLog.push({ term: c.termNumber, role: '足协主席', startTurn: c.termStartTurn || 0, endTurn: s.turn, startYear: 2026 + Math.floor((c.termStartTurn || 0) / 2), endYear: startYear - 1, outcome: (wasEligible ? '考核通过 · 交棒给' : '考核未达标下课 · 交棒给') + succ.name, score: ev0 ? ev0.total : 0, grade: ev0 ? ev0.grade : '', goalsMet: ev0 ? ev0.goalsMet : 0 });
    } else if (c.status === 'department') {
      const de = c.lastDeptResult || evaluateDepartmentPeriod(s);
      c.termsLog.push({ term: null, role: '蛰伏期 · ' + (de ? de.deptName : '部门'), startTurn: c.deptStartTurn, endTurn: s.turn, startYear: de ? de.startYear : startYear - 4, endYear: startYear - 1, outcome: '交棒给接班人 ' + succ.name, score: de ? de.deptScore : 0, grade: '—', goalsMet: 0 });
    }
    c.status = 'president'; c.departmentId = null; c.deptStartTurn = null; c.deptBaseline = null; c.rival = null; c.pendingDecision = null; c.lastTermResult = null; c.lastDeptResult = null; c.lastElection = null; c.promises = [];
    c.termNumber += 1; s.term = c.termNumber; c.termStartTurn = s.turn;
    c.successor = {
      id: succ.id, name: succ.name, age: succ.age, title: succ.title, glyph: succ.glyph, color: succ.color, desc: succ.desc, promise: succ.promise,
      stance: succ.stance ? { mode: succ.stance.mode, label: succ.stance.label, desc: succ.stance.desc } : null,
      startTurn: startTurn, startYear: startYear, endYear: startYear + 3
    };
    s.flags.epilogue = true; resetQuarterResources(s); s.events.pending = [];
    // 继任者上任后的第一件事：审查前任（玩家）留下的政策——延续、保留、下调或推翻
    const handoverRes = applyPolicyHandover(s, succ, '新任主席' + succ.name, {});
    const handover = handoverRes.review;
    const policiesBought = [];
    const totalSteps = TERM_LEN * 2;
    for (let step = 0; step < totalSteps; step++) {
      let guard = 0;
      while (s.events.pending && s.events.pending.length && guard++ < 12) {
        const evId = s.events.pending[0]; const ev = EVENT_MAP[evId];
        if (!ev) { s.events.pending.shift(); continue; }
        let best = 0, bestScore = -1e9;
        ev.choices.forEach(function (ch, idx) {
          let eff = {};
          try { eff = typeof ch.effects === 'function' ? (ch.effects(s) || {}) : (ch.effects || {}); } catch (err) { eff = {}; }
          const sc = scoreEffectsForSuccessor(eff, succ);
          if (sc > bestScore) { bestScore = sc; best = idx; }
        });
        const rr = resolveEventChoice(s, best);
        if (!rr || !rr.ok) { s.events.pending.shift(); }
      }
      if (s.events.pending && s.events.pending.length) s.events.pending = [];
      for (let pass = 0; pass < 2; pass++) {
        succ.policies.forEach(function (id) {
          if (s.ap > 0) {
            const st = canBuyPolicy(s, id);
            if (st.ok) { const r = buyPolicy(s, id); if (r && r.ok) policiesBought.push(id); }
          }
        });
      }
      const rep = advanceTurn(s);
      if (!rep) break;
    }
    s.flags.epilogue = false;
    if (s.events.pending) s.events.pending = [];
    const after = clone(s.metrics);
    const diffs = CHANGE_KEYS.map(function (k) {
      const b = before[k] || 0, a = after[k] || 0, d = a - b;
      if (Math.abs(d) < 0.05) return null;
      const f = formatDelta(k, d);
      return { key: k, label: f.label, delta: round2(d), text: f.text, css: f.good ? 'pos' : 'neg' };
    }).filter(Boolean);
    const evaluation = evaluateTenure(s); evaluation.eligible = false;
    const stanceLabel = handover.label || '延续改革';
    const changedN = handover.repealed.length + handover.adjusted.length;
    const deviated = changedN >= 3 || (handover.mode === 'repeal' && handover.repealed.length >= 1);
    const compScore = s.law && s.law.compliance ? s.law.compliance.score : 25;
    const antiPol = policyLevel(s, 'anti_corruption');
    const corrProb = clamp(0.05 + Math.max(0, 52 - (s.metrics.integrity || 45)) * 0.006 + ((s.risk || 0) >= 48 ? 0.07 : 0) + (compScore < 45 ? 0.05 : 0) - antiPol * 0.02 + (succ.stance && succ.stance.mode === 'repeal' ? 0.04 : 0), 0.02, 0.35);
    let successorCorruption = { happened: false };
    if (chance(s, corrProb)) {
      successorCorruption = { happened: true, title: '接班人腐败落马', detail: succ.name + '在任内被查出收受企业干股、权钱交易与违规旧账，被纪检监察机关立案审查调查并免职，留下一个烂摊子。' };
      applyRawEffects(s, { integrity: -4, fanTrust: -4, mediaSelf: -4, mediaOfficial: -3 });
      addNews(s, { source: 'official', title: '足协主席' + succ.name + '涉嫌严重违纪违法被立案审查调查', summary: successorCorruption.detail + ' 刚刚接过的改革班底陷入震荡，足协与联赛公信力遭受重创。', tone: 'neg', tag: '监督' });
      evaluation.total = Math.min(evaluation.total, 38); evaluation.grade = 'E';
      evaluation.legacy = { title: '接班人腐败落马 · 警示', desc: succ.name + '未能守住底线，因腐败问题落马，留下未竟的改革与受伤的足球环境。' };
    }
    const poorResults = !successorCorruption.happened && (evaluation.total < 48 || ['D', 'E'].indexOf(evaluation.grade) >= 0);
    const failureReasons = [];
    if (successorCorruption.happened) failureReasons.push(successorCorruption.detail);
    if (deviated) failureReasons.push('未按你的预设管理方向延续改革：撤销 ' + handover.repealed.length + ' 项、下调 ' + handover.adjusted.length + ' 项你留下的政策');
    if (poorResults) failureReasons.push('任内综合评分仅 ' + evaluation.total + '（' + evaluation.grade + ' 级），成绩与治理不佳，被执委会解职');
    const successorFailed = successorCorruption.happened || poorResults || (deviated && evaluation.total < 58);
    if (successorFailed && deviated && !poorResults && evaluation.total < 58) failureReasons.push('偏离预设管理方向且综合评分 ' + evaluation.total + ' 未达预期，被执委会解职');
    if (successorFailed && !failureReasons.length) failureReasons.push('任内成绩未达预期，被执委会解职');
    const epilogue = {
      successor: clone(c.successor), startTurn: startTurn, endTurn: s.turn, startYear: startYear, endYear: startYear + 3,
      metricsBefore: before, metricsAfter: after, metricsDiff: diffs, policiesBought: policiesBought,
      evaluation: evaluation, achievements: s.achievements.length,
      policyHandover: clone(handover), successorFailed: successorFailed, failureReasons: failureReasons,
      successorCorruption: successorCorruption, deviated: deviated, poorResults: poorResults, comebackAvailable: successorFailed,
      summary: successorFailed
        ? succ.name + '接任后未能完成你的改革预设：' + failureReasons.join('；') + '。'
        : succ.name + '接任后以「' + stanceLabel + '」的方式处理你的政治遗产：延续 ' + handover.continued.length + ' 项、保留 ' + handover.kept.length + ' 项、下调 ' + handover.adjusted.length + ' 项、撤销 ' + handover.repealed.length + ' 项，并完成了' + startYear + '—' + (startYear + 3) + '四年任期。'
    };
    c.termsLog.push({ term: c.termNumber, role: '接班人 ' + succ.name, startTurn: startTurn, endTurn: s.turn, startYear: startYear, endYear: startYear + 3, outcome: successorFailed ? ('接班人失败 · ' + (successorCorruption.happened ? '腐败落马' : deviated ? '偏离预设/成绩不佳被解职' : '成绩不佳被解职')) : ((changedN > 0 ? '调整前任政策（' + stanceLabel + '）' : '延续改革') + ' · 完成四年任期'), score: evaluation.total, grade: evaluation.grade, goalsMet: evaluation.goalsMet });
    c.successorEpilogue = epilogue; c.status = 'ended'; c.pendingDecision = null;
    const lead = forced ? (s.flags.forcedOut || '你被迫离开主席岗位，') : wasEligible ? '你选择把改革火种交给' : '任期考核未达标，你下课离任，把位置交给';
    const reasonText = successorFailed
      ? succ.name + '接任后未能延续你的改革预设：' + failureReasons.join('；') + '。执委会已解除其职务，足协与球迷期待你重新出山，参加足协主席补选，完成未竟的改革。'
      : lead + succ.name + '（' + succ.title + '）。TA以「' + stanceLabel + '」的方式完成了四年任期：延续 ' + handover.continued.length + ' 项、保留 ' + handover.kept.length + ' 项、下调 ' + handover.adjusted.length + ' 项、撤销 ' + handover.repealed.length + ' 项前任政策。';
    const go = setGameOver(s, evaluation, { reason: reasonText, retired: true });
    go.successor = true; go.successorEpilogue = epilogue;
    if (successorFailed) { go.successorFailed = true; go.comebackAvailable = true; go.comebackAttempts = 0; }
    return { ok: true, epilogue: epilogue, gameOver: go, successorFailed: successorFailed };
  }
  function exitFrontLine(s, reason) {
    const c = ensureCareer(s);
    if (s.gameOver) return s.gameOver;
    processOldDeals(s, 'exit');
    const startYear = 2026 + Math.floor(s.turn / 2);
    if (c.status === 'president' && c.pendingDecision === 'term_end') {
      const ev0 = c.lastTermResult || s.lastEvaluation;
      c.termsLog.push({ term: c.termNumber, role: '足协主席', startTurn: c.termStartTurn || 0, endTurn: s.turn, startYear: 2026 + Math.floor((c.termStartTurn || 0) / 2), endYear: startYear - 1, outcome: (s.flags.forcedOut ? '被迫离开主席岗位' : '考核未达标 · 退出第一线'), score: ev0 ? ev0.total : 0, grade: ev0 ? ev0.grade : '', goalsMet: ev0 ? ev0.goalsMet : 0 });
    } else if (c.status === 'department' && (c.pendingDecision === 'department_end' || c.pendingDecision === 'election_lost')) {
      const de = c.lastDeptResult || {};
      c.termsLog.push({ term: null, role: '蛰伏期 · ' + (de.deptName || ''), startTurn: c.deptStartTurn, endTurn: s.turn, startYear: de.startYear || (startYear - 4), endYear: de.endYear || (startYear - 1), outcome: c.pendingDecision === 'election_lost' ? '竞选失利后退出一线' : '对手任期结束后退出一线', score: de.deptScore || 0, grade: '—', goalsMet: 0 });
    }
    c.status = 'ended'; c.pendingDecision = null;
    const ev = evaluateTenure(s); ev.eligible = false;
    const msg = reason || '你选择退出足球一线，把未竟的事业留给后来者。';
    ev.reasons = [msg].concat(ev.reasons || []);
    const go = setGameOver(s, ev, { reason: msg, retired: true });
    go.exitFrontLine = true;
    return go;
  }
  function startSecondTerm(s, promiseIds) {
    const c = ensureCareer(s);
    if ((c.termNumber || 1) !== 1 || s.turn !== 8 || s.gameOver) return { ok: false, reason: '当前无法连任' };
    if (!c.pendingDecision) { const ev = evaluateTenure(s); c.lastTermResult = ev; s.lastEvaluation = ev; c.pendingDecision = 'term_end'; }
    return continuePresident(s, promiseIds);
  }
  function getSuccessorCandidates() { return clone(SUCCESSOR_CANDIDATES); }
  function getPendingTermDecision(s) { const c = ensureCareer(s); return c.pendingDecision; }

  /* ============================================================
   * 特别行动
   * ============================================================ */
  /* ---------- 季度行动点与“板块连动”规则 ----------
   * 重大政策改革（buyPolicy）每级固定消耗 1 行动点；
   * 特别行动 / 企业洽谈 / 海外互动 / 城市运营等“细类行动”按板块结算：
   * 同一季度首次使用某板块消耗 1 行动点，后续同板块行动顺势推进不再扣点，
   * 每板块每季度上限 3—5 次（随政策与条件提升）。
   */
  const ACTION_CATEGORIES = {
    youth: { name: '青训与教练', base: 3, bonus: function (s) { return (policyLevel(s, 'coach_pipeline') >= 2 ? 1 : 0) + (policyLevel(s, 'youth_league') >= 2 ? 1 : 0); } },
    league: { name: '联赛与俱乐部', base: 3, bonus: function (s) { return (policyLevel(s, 'tv_rights') >= 2 ? 1 : 0) + (policyLevel(s, 'club_governance') >= 2 ? 1 : 0); } },
    governance: { name: '治理与廉政', base: 3, bonus: function (s) { return (policyLevel(s, 'anti_corruption') >= 2 ? 1 : 0) + (s.metrics.integrity >= 65 ? 1 : 0); } },
    enterprise: { name: '企业与投资', base: 3, bonus: function (s) { return (policyLevel(s, 'enterprise_invest') >= 2 ? 1 : 0) + (s.political >= 65 ? 1 : 0); } },
    overseas: { name: '留洋与海外', base: 3, bonus: function (s) { return (policyLevel(s, 'study_abroad') >= 2 ? 1 : 0) + ((s.overseas && s.overseas.legion && s.overseas.legion.length >= 8) ? 1 : 0); } },
    city: { name: '足球城与城市', base: 3, bonus: function (s) { return (policyLevel(s, 'key_cities') >= 2 ? 1 : 0) + (hasCityPhase(s, 4) ? 1 : 0); } },
    media: { name: '舆论与球迷', base: 3, bonus: function (s) { return (policyLevel(s, 'fan_culture') >= 2 ? 1 : 0) + (s.political >= 65 ? 1 : 0); } },
    agents: { name: '经纪与市场', base: 3, bonus: function (s) { return (policyLevel(s, 'agent_governance') >= 2 ? 1 : 0) + (s.metrics.commercial >= 60 ? 1 : 0); } },
    national: { name: '国家队与国字号', base: 3, bonus: function (s) { return (s.metrics.seniorStrength >= 58 ? 1 : 0) + (s.metrics.fanTrust >= 55 ? 1 : 0); } },
    finance: { name: '财政与预算', base: 1, bonus: function () { return 0; } },
    clubs: { name: '俱乐部与转会', base: 3, bonus: function (s) { return (policyLevel(s, 'club_governance') >= 2 ? 1 : 0) + ((s.law && s.law.leagueCompany && s.law.leagueCompany.established) ? 1 : 0); } },
    women: { name: '女足发展', base: 3, bonus: function (s) { return (policyLevel(s, 'women_football') >= 2 ? 1 : 0) + (s.metrics.womenStrength >= 65 ? 1 : 0); } },
    law: { name: '法治与监督', base: 3, bonus: function (s) { return (policyLevel(s, 'governance_reform') >= 2 ? 1 : 0) + ((s.law && s.law.ruleOfLaw >= 65) ? 1 : 0); } },
    society: { name: '社会与区域', base: 4, bonus: function (s) { return ((s.society && s.society.participationIndex >= 60) ? 1 : 0) + ((s.metrics && s.metrics.fanTrust >= 62) ? 1 : 0); } },
    local: { name: '地方足协', base: 3, bonus: function (s) { const lf = getLocalFAOverview(s); return (lf.pilotList.length >= 2 ? 1 : 0) + (lf.avgRelation >= 55 ? 1 : 0); } }
  };
  function getActionCategory(act) {
    if (!act) return 'media';
    return ACTION_CATEGORIES[act.section] ? act.section : 'media';
  }
  function getActionCategoryCap(s, cat) {
    const def = ACTION_CATEGORIES[cat] || { base: 3, bonus: function () { return 0; } };
    return clamp(def.base + (def.bonus ? def.bonus(s) : 0), 1, 5);
  }
  function getCategoryUsage(s, cat) {
    if (!s.flags) s.flags = {};
    if (!s.flags.categoryUsage) s.flags.categoryUsage = {};
    return Number(s.flags.categoryUsage[cat] || 0) || 0;
  }
  function getActionLimit(s, id, act) {
    act = act || D.ACTIONS[id] || {};
    if (typeof act.maxPerQuarter === 'number') return act.maxPerQuarter;
    if (id === 'investor_roadshow') return 2;
    if (id === 'enterprise_service') return 3;
    if (id === 'discipline_talk') return 2;
    if (id === 'fan_open_day') return 2;
    return 1;
  }
  function getDetailState(s, cat, key, opts) {
    opts = opts || {};
    if (!s.flags) s.flags = {};
    if (!s.flags.actionUsage) s.flags.actionUsage = {};
    if (!s.flags.categoryUsage) s.flags.categoryUsage = {};
    if (!s.flags.categoryApUsed) s.flags.categoryApUsed = {};
    const usage = Number(s.flags.actionUsage[key] || 0) || 0;
    const limit = opts.maxPerTurn == null ? 1 : opts.maxPerTurn;
    const catCap = getActionCategoryCap(s, cat);
    const catUsed = getCategoryUsage(s, cat);
    const first = !s.flags.categoryApUsed[cat];
    const apCost = first ? (opts.ap == null ? 1 : opts.ap) : 0;
    const reasons = [];
    let ok = true;
    if (usage >= limit) { ok = false; reasons.push(limit <= 1 ? '本季度已执行过该行动' : '本季度已达上限（' + limit + ' 次）'); }
    if (catUsed >= catCap) { ok = false; reasons.push('本季度「' + ((ACTION_CATEGORIES[cat] && ACTION_CATEGORIES[cat].name) || cat) + '」板块已达 ' + catCap + ' 次上限'); }
    if ((s.ap || 0) < apCost) { ok = false; reasons.push('行动点不足（需要 ' + apCost + ' 点）'); }
    return {
      ok: ok, reason: reasons.join('；'), apCost: apCost, first: first, used: usage, limit: limit,
      catUsed: catUsed, catCap: catCap, category: cat, categoryName: (ACTION_CATEGORIES[cat] && ACTION_CATEGORIES[cat].name) || cat
    };
  }
  function consumeDetail(s, cat, key, opts) {
    const st = getDetailState(s, cat, key, opts);
    if (!st.ok) return { ok: false, reason: st.reason, apCost: st.apCost };
    if (!s.flags.categoryUsage) s.flags.categoryUsage = {};
    if (!s.flags.categoryApUsed) s.flags.categoryApUsed = {};
    s.ap -= st.apCost;
    s.flags.actionUsage[key] = st.used + 1;
    if (st.first) s.flags.categoryApUsed[cat] = true;
    s.flags.categoryUsage[cat] = getCategoryUsage(s, cat) + 1;
    return { ok: true, apCost: st.apCost, used: st.used + 1, limit: st.limit, catUsed: s.flags.categoryUsage[cat], catCap: st.catCap, first: st.first };
  }
  function getActionState(s, id) {
    const act = D.ACTIONS[id];
    if (!act) return { ok: false, reason: '未知行动' };
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    const dep = getActiveDepartment(s);
    if (dep && dep.actions.indexOf(id) < 0) reasons.push('你现在的职务是「' + dep.role + '」，只能执行本职相关行动：' + dep.actions.map(function (aid) { return D.ACTIONS[aid] ? D.ACTIONS[aid].name : aid; }).join('、'));
    const cat = getActionCategory(act);
    const detail = getDetailState(s, cat, id, { ap: act.ap || 1, maxPerTurn: getActionLimit(s, id, act) });
    if (!detail.ok) reasons.push(detail.reason);
    if (act.requiresCityPhase && !hasCityPhase(s, act.requiresCityPhase)) {
      const map = { 1: '足球城尚未启动规划', 2: '足球城尚未开工建设', 3: '足球城尚未开园运营' };
      reasons.push(map[act.requiresCityPhase] || '条件未满足');
    }
    if (act.reqPolicy) {
      Object.keys(act.reqPolicy).forEach(function (k) {
        if (policyLevel(s, k) < act.reqPolicy[k]) reasons.push('需先实施「' + POLICY_MAP[k].name + '」');
      });
    }
    if (s.funds < act.cost) reasons.push('资金不足');
    if (act.special === 'p0' || act.special === 'p1') {
      const p0st = act.special === 'p1' ? getP1ActionState(s, id) : getP0ActionState(s, id);
      if (p0st && !p0st.ok) reasons.push(p0st.reason);
    }
    if (act.special === 'youth_hype') {
      const yh = ensureYouthHype(s);
      if (id === 'youth_hype_cooperate') {
        if (yh.cooperation && yh.cooperation.active) reasons.push('已与追风少年开展民间商业青训合作共建');
        else if ((yh.proPlayers || 0) < 2) reasons.push('需追风少年先稳定向职业联赛输送至少 2 名职业球员（当前 ' + (yh.proPlayers || 0) + ' 名，国家队考察 ' + (yh.nationalPlayers || 0) + ' 人）');
      } else if (id === 'youth_hype_regulate' && (s.turn || 0) < (yh.regulatedUntil || -1)) {
        reasons.push('规范整改仍在进行中（剩余 ' + (yh.regulatedUntil - (s.turn || 0)) + ' 个阶段）');
      }
    }
    if (act.special === 'youth_resource') {
      const buildKind = YOUTH_RESOURCE_BUILD_KIND_BY_ACTION[id];
      const bi = buildKind ? getYouthResourceBuildInfo(s, buildKind) : null;
      if (bi && s.funds < bi.nextCost) reasons.push('资金不足（本次建设需要 ' + bi.nextCost + ' 亿）');
    }
    return {
      ok: reasons.length === 0, reason: reasons.join('；'), cat: cat, apCost: detail.apCost, first: detail.first,
      used: detail.used, limit: detail.limit, catUsed: detail.catUsed, catCap: detail.catCap, categoryName: detail.categoryName,
      cost: act.cost, ap: act.ap || 1
    };
  }

  function ensureCoachShape(c, key) {
    const g = AGE_GROUP_MAP[key] || {};
    if (!c.key) c.key = key;
    if (!c.coachId) c.coachId = (COACH_BASE_PROFILES[key] && COACH_BASE_PROFILES[key].id) || ('c_init_' + key);
    if (!c.origin) c.origin = (COACH_BASE_PROFILES[key] && COACH_BASE_PROFILES[key].origin) || '本土教练';
    if (typeof c.fee !== 'number') c.fee = (COACH_BASE_PROFILES[key] && COACH_BASE_PROFILES[key].fee) || 0.02;
    if (typeof c.wage !== 'number') c.wage = (COACH_BASE_PROFILES[key] && COACH_BASE_PROFILES[key].wage) || 0.006;
    if (typeof c.interim !== 'boolean') c.interim = false;
    if (!c.style || !TACTICS[c.style]) c.style = 'possession';
    if (!c.secondaryStyle || !TACTICS[c.secondaryStyle]) c.secondaryStyle = TACTIC_ORDER.filter(function (k) { return k !== c.style; })[0];
    if (!c.attrs) {
      const q = c.quality || 45;
      c.attrs = { tactical: clamp(q + 3, 20, 99), youthDev: clamp(q, 20, 99), communication: clamp(q, 20, 99), fitness: clamp(q - 2, 20, 99), gk: clamp(q - 8, 20, 99) };
    }
    if (!c.mastery) c.mastery = makeCoachMastery(c.style, c.secondaryStyle, c.quality || coachOverall(c));
    if (!c.staff) c.staff = { assistants: 2 + Math.floor((c.quality || 45) / 25), gk: 1, fitness: 1, analyst: (c.quality || 45) >= 48 ? 1 : 0 };
    if (!c.note) c.note = g.focus || '青训教练';
    if (!c.interim) assignCoachAgency(c); else c.agencyId = null;
    c.quality = coachOverall(c);
    c.license = coachLicense(c.quality);
    return c;
  }
  function moveLicenseCounts(cs, rate) {
    if (!cs || !cs.license) return;
    const total = cs.total || 0;
    const q = cs._q || 45, cp = cs._cp || 0;
    const proShare = clamp(0.006 + cp * 0.006 + Math.max(0, q - 40) * 0.0006, 0.004, 0.055);
    const aShare = clamp(0.035 + cp * 0.026 + Math.max(0, q - 40) * 0.0022, 0.03, 0.17);
    const bShare = clamp(0.12 + cp * 0.045 + Math.max(0, q - 40) * 0.003, 0.1, 0.33);
    const cShare = clamp(0.32 + cp * 0.02 + Math.max(0, q - 40) * 0.002, 0.25, 0.44);
    const dShare = Math.max(0.12, 1 - proShare - aShare - bShare - cShare);
    const targets = { pro: total * proShare, a: total * aShare, b: total * bShare, c: total * cShare, d: total * dShare };
    ['pro', 'a', 'b', 'c', 'd'].forEach(function (k) { cs.license[k] = cs.license[k] + (targets[k] - cs.license[k]) * rate; });
    // 保证总和等于在册总数
    let sum = 0; ['pro', 'a', 'b', 'c'].forEach(function (k) { cs.license[k] = Math.max(0, Math.round(cs.license[k])); sum += cs.license[k]; });
    cs.license.d = Math.max(0, Math.round(total - sum));
  }
  function runCoachSeminar(s) {
    const y = s.youth; if (!y) return '';
    Object.keys(y.coaches).forEach(function (key) {
      const c = ensureCoachShape(y.coaches[key], key);
      if (c.interim) return;
      c.attrs.tactical = clamp(c.attrs.tactical + 1.8, 20, 99);
      c.attrs.youthDev = clamp(c.attrs.youthDev + 1.6, 20, 99);
      c.attrs.communication = clamp(c.attrs.communication + 1.4, 20, 99);
      c.attrs.fitness = clamp(c.attrs.fitness + 0.9, 20, 99);
      c.attrs.gk = clamp(c.attrs.gk + 0.9, 20, 99);
      c.mastery[c.style] = clamp(c.mastery[c.style] + 1.5, 0, 100);
      if (c.secondaryStyle) c.mastery[c.secondaryStyle] = clamp(c.mastery[c.secondaryStyle] + 1, 0, 100);
      c.quality = coachOverall(c); c.license = coachLicense(c.quality);
    });
    const cs = y.coachSystem;
    if (cs) {
      cs._q = s.metrics.coachQuality; cs._cp = policyLevel(s, 'coach_pipeline');
      cs.lecturers = Math.round((cs.lecturers || 0) + 4);
      cs.actionGrads = (cs.actionGrads || 0) + 8;
      cs.graduates = (cs.graduates || 0) + 8;
      moveLicenseCounts(cs, 0.02);
    }
    return '六个年龄段主帅的五项能力与流派熟练度提升，教练体系持证结构上移';
  }
  function runCoachAbroad(s) {
    const y = s.youth; if (!y) return '';
    Object.keys(y.coaches).forEach(function (key) {
      const c = ensureCoachShape(y.coaches[key], key);
      if (c.interim) return;
      c.mastery[c.style] = clamp(c.mastery[c.style] + 2, 0, 100);
      if (c.secondaryStyle) c.mastery[c.secondaryStyle] = clamp(c.mastery[c.secondaryStyle] + 4, 0, 100);
      const others = TACTIC_ORDER.filter(function (k) { return k !== c.style && k !== c.secondaryStyle; }).sort(function (a, b) { return c.mastery[a] - c.mastery[b]; });
      others.slice(0, 2).forEach(function (k) { c.mastery[k] = clamp(c.mastery[k] + 7, 0, 100); });
      c.attrs.tactical = clamp(c.attrs.tactical + 1.4, 20, 99);
      c.quality = coachOverall(c); c.license = coachLicense(c.quality);
    });
    const cs = y.coachSystem;
    if (cs) { cs._q = s.metrics.coachQuality; cs._cp = policyLevel(s, 'coach_pipeline'); cs.foreign = Math.round((cs.foreign || 0) + 2); cs.actionGrads = (cs.actionGrads || 0) + 5; cs.graduates = (cs.graduates || 0) + 5; moveLicenseCounts(cs, 0.015); }
    return '教练组拓展了第二、第三战术流派熟练度，外籍／留洋教练网络 +2';
  }

  /* ============================================================
   * 粉丝效应、娱乐女明星、夜店酒吧与球员磨难
   * ============================================================ */
  const INCIDENT_TYPES = {
    nightclub: { id: 'nightclub', name: '夜店酒吧', glyph: '夜', color: '#9A3B2F', soft: '#F6E8E4' },
    celebrity: { id: 'celebrity', name: '娱乐绯闻', glyph: '娱', color: '#8A3D70', soft: '#F5E7EF' },
    fans: { id: 'fans', name: '饭圈围堵', glyph: '粉', color: '#A8792B', soft: '#F5EEDF' },
    showbiz: { id: 'showbiz', name: '综艺邀约', glyph: '综', color: '#255C8A', soft: '#E7EFF6' },
    banquet: { id: 'banquet', name: '酒局应酬', glyph: '酒', color: '#5D478B', soft: '#EEEAF5' },
    betting: { id: 'betting', name: '涉赌操控', glyph: '注', color: '#9A3B2F', soft: '#F6E8E4' }
  };
  const INCIDENT_CHOICES = {
    nightclub: [
      { key: 'educate', label: '教育引导', desc: '联合家长、学校与心理老师约谈，调整作息并安排加练，给他一次改正机会。' },
      { key: 'punish', label: '停训罚款', desc: '按队规停训一轮并罚款、下放预备队反省，向外界明确纪律底线。' },
      { key: 'cover', label: '低调压下', desc: '俱乐部公关撤热搜，要求写检查后不再追责，避免影响接下来的比赛。' }
    ],
    celebrity: [
      { key: 'educate', label: '边界教育＋心理疏导', desc: '不粗暴干涉私生活，但明确训练比赛优先，安排心理老师帮他处理感情与舆论压力。' },
      { key: 'support', label: '公开力挺', desc: '俱乐部公开表示支持球员，呼吁外界不要过度解读，同时内部提醒专注球场。' },
      { key: 'ban', label: '禁止来往', desc: '以队规禁止与娱乐圈往来、没收手机并警告经纪人，再犯即停赛。' }
    ],
    fans: [
      { key: 'educate', label: '理性倡导', desc: '球员录制倡议视频，俱乐部联合学校与球迷会倡导文明追星，并安排一次公开训练。' },
      { key: 'guard', label: '加强安保', desc: '封闭训练基地、增加安保与证件管理，禁止任何私下围堵与签名。' },
      { key: 'fanops', label: '顺势运营粉丝经济', desc: '把流量变成生意：安排签名会与联名周边，俱乐部获取曝光与收入。' }
    ],
    showbiz: [
      { key: 'protect', label: '婉拒邀约', desc: '以赛程与训练为由谢绝综艺，让球员远离镜头、专注球场。' },
      { key: 'balance', label: '限定报备', desc: '只批准非训练日、短时长的公益或节目录制，由领队与经纪人全程把关。' },
      { key: 'approve', label: '放行捞金', desc: '批准高薪邀约、俱乐部抽取分成，球员利用录制间隙自行训练。' }
    ],
    banquet: [
      { key: 'refuse', label: '替他挡掉', desc: '管理层出面婉拒酒局，提醒赞助商球员赛前不得饮酒，并设置外出报备。' },
      { key: 'educate', label: '规范应酬', desc: '允许礼节性露面，但限制时长、不饮酒、提前离席，由领队陪同。' },
      { key: 'allow', label: '放任应酬', desc: '让球员自行应付酒局，换取赞助商好感与潜在资源。' }
    ],
    betting: [
      { key: 'educate', label: '反赌教育 + 心理辅导', desc: '联合公安、俱乐部与家人开展法治教育，停训学习并安排心理辅导，给球员一次回头机会，同时顺藤摸瓜排查中间人。' },
      { key: 'punish', label: '移交公安 + 顶格禁足', desc: '立即停赛停训、移交公安机关，按规则顶格处罚并向社会公开反赌态度，哪怕损失主力也在所不惜。' },
      { key: 'cover', label: '内部处理 + 切断联系', desc: '没收手机、切断与中间人的往来，内部罚款了事，避免影响球队战绩与赞助商信心。' }
    ]
  };

  function ensurePlayerFame(s) {
    if (!s) return;
    const y = s.youth;
    if (y && Array.isArray(y.players)) y.players.forEach(function (p, i) {
      if (typeof p.fame !== 'number' || !isFinite(p.fame)) p.fame = initialFame(p.ovr || 50, p.potential || 60, p.age || 14, 'youth');
      if (typeof p.discipline !== 'number' || !isFinite(p.discipline)) p.discipline = initialDiscipline(p.ovr || 50, p.potential || 60, p.age || 14, 'youth', i);
      p.fame = clamp(round1(p.fame), 0, 100); p.discipline = clamp(round1(p.discipline), 0, 100);
    });
    (s.players || []).forEach(function (p, i) {
      if (typeof p.fame !== 'number' || !isFinite(p.fame)) p.fame = clamp(round1(initialFame(p.ovr || 55, p.potential || 60, p.age || 24, 'senior') + (p.status === '新星' ? 8 : 0)), 5, 72);
      if (typeof p.discipline !== 'number' || !isFinite(p.discipline)) p.discipline = initialDiscipline(p.ovr || 55, p.potential || 60, p.age || 24, 'senior', i);
      p.fame = clamp(round1(p.fame), 0, 100); p.discipline = clamp(round1(p.discipline), 0, 100);
    });
    if (s.overseas && Array.isArray(s.overseas.legion)) s.overseas.legion.forEach(function (p, i) {
      if (typeof p.fame !== 'number' || !isFinite(p.fame)) p.fame = initialFame(p.ovr || 58, p.potential || 65, p.age || 22, 'legion');
      if (typeof p.discipline !== 'number' || !isFinite(p.discipline)) p.discipline = initialDiscipline(p.ovr || 58, p.potential || 65, p.age || 22, 'legion', i);
      p.fame = clamp(round1(p.fame), 0, 100); p.discipline = clamp(round1(p.discipline), 0, 100);
    });
  }
  function getEduStrength(s) {
    const m = s.metrics;
    let v = 0.45 * m.youthQuality + 0.25 * m.balance + 0.30 * m.coachQuality;
    if (policyLevel(s, 'dual_track') >= 1) v += 4;
    if (policyLevel(s, 'dual_track') >= 2) v += 3;
    if (policyLevel(s, 'campus_football') >= 2) v += 2;
    if (s.fans && s.fans.guard > 0) v += 6;
    return clamp(round1(v), 0, 100);
  }
  function getFanEconomy(s) {
    let sum = 0;
    if (s.youth && Array.isArray(s.youth.players)) s.youth.players.forEach(function (p) { sum += Math.max(0, p.fame || 0); });
    (s.players || []).forEach(function (p) { sum += Math.max(0, p.fame || 0) * 1.2; });
    if (s.overseas && Array.isArray(s.overseas.legion)) s.overseas.legion.forEach(function (p) { sum += Math.max(0, p.fame || 0) * 1.25; });
    return round1(Math.min(3.2, sum * 0.00055));
  }
  function calcFanRisk(p, kind, s) {
    const ageFactor = kind === 'youth' ? (p.age <= 18 ? 0.08 : 0.02) : 0;
    const agentRisk = (s && p.agentId) ? getAgentImpact(s, p, kind).risk : 0;
    return clamp((p.fame || 0) / 100 * 1.15 + 0.32 - (p.discipline || 55) / 100 * 0.85 + ageFactor + agentRisk, 0.03, 0.98);
  }
  function fanRiskLabel(risk) {
    return risk >= 0.55 ? { key: 'high', label: '高风险' } : risk >= 0.32 ? { key: 'mid', label: '需关注' } : { key: 'low', label: '稳定' };
  }
  function buildIncidentCopy(p, kind, type, team, identity) {
    const name = p.name, age = p.age, pos = p.pos;
    if (type === 'nightclub') return {
      title: '夜店风波：' + name + ' 深夜现身酒吧被拍',
      desc: name + '（' + age + ' 岁' + pos + '，' + team + '）在休赛日深夜被拍到出入市中心夜店，同行者中有娱乐女明星与多名网红。照片和短视频在社交平台疯传，球迷在评论区质问：“这就是我们的未来？”',
      news: '狗仔曝光' + name + '深夜现身夜店，同行有娱乐女明星；俱乐部暂未正面回应。'
    };
    if (type === 'celebrity') return {
      title: '绯闻刷屏：' + name + ' 与娱乐女明星恋情曝光',
      desc: '狗仔连续两晚拍到' + name + '与一位当红娱乐女明星约会，粉丝站连夜“控评”，也有人宣布脱粉。绯闻登上热搜，训练场外的长枪短炮越来越多，' + identity + '的专注力正被场外话题吞噬。',
      news: name + '与娱乐女明星绯闻冲上热搜，粉丝站分裂为“控评”与“脱粉”两派。'
    };
    if (type === 'fans') return {
      title: '饭圈围堵：' + name + ' 训练基地外被粉丝堵门',
      desc: '几十名粉丝举着灯牌守在' + team + '训练基地门口，只为看' + name + '一眼；有人翻越围栏偷拍，还有人因偶像没进首发而在网上围攻教练组。极端粉丝的“爱”正在干扰正常训练。',
      news: name + '训练基地外遭粉丝围堵，极端应援引发教练组不满。'
    };
    if (type === 'showbiz') return {
      title: '综艺邀约：' + name + ' 收到热门真人秀高薪邀请',
      desc: '一档热门综艺向' + name + '抛出高薪橄榄枝，经纪人希望趁“粉丝效应”加速变现；但录制档期与联赛、国字号集训撞车，俱乐部内部意见不一。',
      news: name + '收到热门综艺高薪邀约，录制档期与训练冲突引发讨论。'
    };
    if (type === 'betting') return {
      title: '涉赌风波：' + name + ' 被曝下注并操控比赛',
      desc: name + '（' + age + ' 岁' + pos + '，' + team + '）被曝通过境外网络博彩平台下注自己参与的比赛，并被中间人要求“控制比分”“送点”或“吃牌”。调查显示，这条赌球资金链并不只是球员个人行为：MCN 以“直播推广费”、赞助商以“赛事合作款”、经纪人以“咨询费”的名义层层转账，先给小额返利再把球员拖下水，再通过他们把队友与青训小将拉进局里。',
      news: name + '被曝下注并涉嫌操控比赛，博彩资金链牵出MCN、经纪公司与行业赞助商。'
    };
    return {
      title: '酒局应酬：' + name + ' 被拉入赞助商晚宴',
      desc: '赞助商在当地最贵的酒吧包场宴请，' + name + '被经纪人拉去“见世面”，席间有娱乐女明星与多位投资人，有人起哄让他“给面子”多喝几杯。',
      news: name + '被拍到出席赞助商酒吧晚宴，席间有娱乐女明星作陪。'
    };
  }
  function createIncidentRecord(s, fans, p, kind, type, opts) {
    const t = INCIDENT_TYPES[type] || INCIDENT_TYPES.nightclub;
    const identity = kind === 'youth' ? (p.age <= 15 ? 'U15 新星' : p.age <= 17 ? 'U17 新星' : 'U19 新星') : kind === 'legion' ? '留洋球员' : '成年队球星';
    let team = '国内俱乐部';
    if (kind === 'youth') team = p.clubName || '青训梯队';
    else if (kind === 'legion') { const l = LEAGUE_MAP[p.leagueId]; team = (l ? l.name : '海外联赛') + ' · ' + p.clubName; }
    else team = p.club || '国内俱乐部';
    const copy = buildIncidentCopy(p, kind, type, team, identity);
    if (type === 'betting' && s && s.enterprises) {
      // 其他行业的影响：被企业安插进足协的人、活跃的MCN/赞助合作，让赌球链条更容易伸向球员
      let insiders = 0;
      Object.keys(s.enterprises.items || {}).forEach(function (k) { const it = s.enterprises.items[k]; if (it && (it.insiders || 0) > 0) insiders += it.insiders; });
      if (insiders > 0) copy.desc += ' 知情人士称，部分行业赞助商与MCN通过“商业合作”“直播打赏”接触球员，足协内部被安插的高管对此睁一只眼闭一只眼，赌球链条因此越扎越深。';
    }
    const ag = getPlayerAgency(s, p);
    let desc = copy.desc;
    if (ag) {
      if (ag.shady || ag.greed >= 75) desc += ' 知情人士透露，其经纪人团队' + (ag.shady ? '（' + ag.name + '）' : '') + '在背后推波助澜，甚至提前联系了商业活动与娱乐资源。';
      else if (ag.prof >= 78) desc += ' 其经纪团队（' + ag.name + '）已第一时间介入，表示会配合俱乐部保护球员。';
    }
    const inc = {
      id: 'inc' + (fans.seq++), turn: s.turn, type: type, typeName: t.name, kind: kind,
      playerId: p.id, playerName: p.name, age: p.age, pos: p.pos, identity: identity, team: team,
      ovr: round1(p.ovr), potential: round1(p.potential), fame: Math.round(p.fame || 0), discipline: Math.round(p.discipline || 0),
      risk: Math.round(calcFanRisk(p, kind, s) * 100), title: copy.title, desc: desc,
      choices: (INCIDENT_CHOICES[type] || INCIDENT_CHOICES.nightclub).map(function (c) { return { key: c.key, label: c.label, desc: c.desc }; })
    };
    fans.pending.push(inc); fans.stats.generated = (fans.stats.generated || 0) + 1;
    if (!opts || !opts.silent) addNews(s, { source: 'self', title: inc.title, summary: copy.news, tone: 'neg', tag: '场外' });
    return inc;
  }
  function createFansState(s) {
    const st = { seq: 1, pending: [], lastResult: null, history: [], guard: 0, stats: { generated: 0, resolved: 0, scandals: 0, educated: 0 } };
    if (s) {
      if (!Array.isArray(s.news)) s.news = [];
      if (typeof s.newsSeq !== 'number') s.newsSeq = 0;
      ensurePlayerFame(s);
      const yCands = ((s.youth && s.youth.players) || []).filter(function (p) { return p.age >= 15 && p.potential >= 72; }).sort(function (a, b) { return b.potential - a.potential; });
      if (yCands.length) createIncidentRecord(s, st, yCands[0], 'youth', 'celebrity', { silent: false });
      else {
        const sCands = (s.players || []).slice().sort(function (a, b) { return b.ovr - a.ovr; });
        if (sCands.length) createIncidentRecord(s, st, sCands[0], 'senior', 'nightclub', { silent: false });
      }
    }
    return st;
  }
  function ensureFansState(s) {
    if (!s.fans) { s.fans = createFansState(s); return s.fans; }
    const f = s.fans;
    if (!Array.isArray(f.pending)) f.pending = [];
    if (!Array.isArray(f.history)) f.history = [];
    if (!f.stats) f.stats = { generated: 0, resolved: 0, scandals: 0, educated: 0 };
    ['generated', 'resolved', 'scandals', 'educated'].forEach(function (k) { if (typeof f.stats[k] !== 'number') f.stats[k] = 0; });
    if (typeof f.seq !== 'number') f.seq = 1 + f.pending.length + f.history.length;
    if (typeof f.guard !== 'number') f.guard = 0;
    f.pending = f.pending.filter(function (x) { return x && x.id && x.type && Array.isArray(x.choices) && x.choices.length; });
    ensurePlayerFame(s);
    return f;
  }
  function getIncidentCandidates(s) {
    ensurePlayerFame(s);
    const list = [];
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      if (p.age >= 15 && p.potential >= 72) list.push({ kind: 'youth', p: p, risk: calcFanRisk(p, 'youth', s) });
    });
    (s.players || []).forEach(function (p) {
      if (p.ovr >= 68 || (p.fame || 0) >= 32) list.push({ kind: 'senior', p: p, risk: calcFanRisk(p, 'senior', s) });
    });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) {
      if (p.ovr >= 68 || p.potential >= 78 || (p.fame || 0) >= 32) list.push({ kind: 'legion', p: p, risk: calcFanRisk(p, 'legion', s) });
    });
    return list;
  }
  function pickIncidentType(s, kind, p) {
    const base = kind === 'youth'
      ? { nightclub: 0.30, celebrity: 0.24, fans: 0.16, showbiz: 0.12, banquet: 0.08, betting: 0.05 }
      : kind === 'legion'
        ? { nightclub: 0.24, celebrity: 0.20, fans: 0.16, showbiz: 0.14, banquet: 0.16, betting: 0.07 }
        : { nightclub: 0.26, celebrity: 0.21, fans: 0.13, showbiz: 0.13, banquet: 0.16, betting: 0.10 };
    if (p && p.agentId && AGENCY_MAP[p.agentId]) {
      const ag = AGENCY_MAP[p.agentId];
      const ind = getAgentIndustry(s);
      const suppressBad = ag.shady ? Math.max(0.25, 1 - ind.compliance / 140) : 1;
      const greedy = Math.max(0, (ag.greed - 50) / 100) * suppressBad;
      const prof = Math.max(0, (ag.prof - 65) / 100);
      base.nightclub = Math.max(0.04, base.nightclub + greedy * 0.12 - prof * 0.05);
      base.celebrity = Math.max(0.04, base.celebrity + (ag.entertainment ? 0.10 : 0) * suppressBad + greedy * 0.06);
      base.showbiz = Math.max(0.03, base.showbiz + ((ag.commercial - 60) / 100) * 0.12 * suppressBad);
      base.banquet = Math.max(0.03, base.banquet + (ag.entertainment ? 0.08 : 0) * suppressBad + greedy * 0.05);
      base.fans = Math.max(0.03, base.fans + ((ag.commercial - 60) / 100) * 0.05);
      // 灰色/贪婪的经纪人更容易把球员带进赌球链条
      base.betting = Math.max(0.01, (base.betting || 0.05) + (ag.shady ? 0.08 * suppressBad : 0) + greedy * 0.12);
    }
    // 其他行业的影响：行业赞助商、MCN与安插进足协的高管越多，赌球链条越容易伸向更衣室
    if (s && s.enterprises) {
      let hot = 0;
      Object.keys(s.enterprises.items || {}).forEach(function (k) { const it = s.enterprises.items[k]; if (it && (it.insiders || 0) > 0) hot += it.insiders; });
      const activeDeals = Array.isArray(s.enterprises.deals) ? s.enterprises.deals.length : 0;
      base.betting = Math.max(0.01, (base.betting || 0.05) + Math.min(0.10, hot * 0.03) + Math.min(0.05, activeDeals * 0.01));
    }
    const keys = Object.keys(base);
    let sum = 0; keys.forEach(function (k) { sum += base[k]; });
    let r = nextRand(s) * sum, acc = 0;
    for (let i = 0; i < keys.length; i++) { acc += base[keys[i]]; if (r <= acc) return keys[i]; }
    return 'nightclub';
  }
  function spawnFanIncident(s, opts) {
    opts = opts || {};
    const fans = ensureFansState(s);
    if (fans.pending.length >= 3) return null;
    let cands = getIncidentCandidates(s);
    if (!cands.length) return null;
    const busy = {}; fans.pending.forEach(function (x) { busy[x.playerId] = 1; });
    const free = cands.filter(function (c) { return !busy[c.p.id]; });
    if (free.length) cands = free;
    let total = 0;
    cands.forEach(function (c) { c.w = Math.pow(Math.max(0.04, c.risk), 2) * (c.kind === 'youth' ? 1.15 : 1); total += c.w; });
    let r = nextRand(s) * total, chosen = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) { r -= cands[i].w; if (r <= 0) { chosen = cands[i]; break; } }
    const type = opts.type || pickIncidentType(s, chosen.kind, chosen.p);
    return createIncidentRecord(s, fans, chosen.p, chosen.kind, type);
  }
  function findFanPlayer(s, inc) {
    const all = []
      .concat((s.youth && s.youth.players) || [])
      .concat(s.players || [])
      .concat((s.overseas && s.overseas.legion) || []);
    for (let i = 0; i < all.length; i++) if (all[i].id === inc.playerId) return all[i];
    return null;
  }
  function updateFameDiscipline(s) {
    ensurePlayerFame(s);
    const m = s.metrics, fans = s.fans;
    const mediaPull = (m.mediaSelf + m.mediaOfficial) / 200, commPull = m.commercial / 100;
    const dual = policyLevel(s, 'dual_track');
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      const ageFactor = p.age >= 15 ? 1 : 0.4;
      const imp = p.agentId ? getAgentImpact(s, p, 'youth') : null;
      const targetFame = clamp((p.potential - 58) * 0.8 + (p.age >= 16 ? 5 : 0) + mediaPull * 8 + commPull * 6 + (p.ovr >= 68 ? 6 : 0) + s.turn * 0.35 + (imp ? imp.commercial : 0), 2, 92);
      const yhF = (s.youthHype && p.age <= 14) ? ensureYouthHype(s) : null;
      const hypeVanity = yhF ? (yhF.vanity || 0) / 100 * (isYouthHypeRegulated(s) ? 0.35 : 1) : 0;
      const topHypeTalent = (p.potential || 0) >= 78;
      p.fame = clamp(round1(p.fame + (targetFame - p.fame) * 0.12 * ageFactor + hypeVanity * (topHypeTalent ? 0.65 : 0.5)), 0, 100);
      const targetDisc = clamp(44 + m.youthQuality * 0.25 + m.balance * 0.10 + m.coachQuality * 0.18 + dual * 4 + (fans && fans.guard > 0 ? 6 : 0) + (imp ? imp.discipline : 0), 20, 96);
      p.discipline = clamp(round1(p.discipline + (targetDisc - p.discipline) * 0.12 + randInt(s, -1, 1) - hypeVanity * (topHypeTalent ? 0.55 : 1.2)), 15, 100);
    });
    const seniorTargetDisc = clamp(46 + m.leagueHealth * 0.14 + m.mediaSelf * 0.10 + m.coachQuality * 0.08 + dual * 3 + (fans && fans.guard > 0 ? 5 : 0), 28, 94);
    (s.players || []).forEach(function (p) {
      const star = p.ovr >= 72 || (p.fame || 0) >= 45;
      const imp = p.agentId ? getAgentImpact(s, p, 'senior') : null;
      const targetFame = clamp((p.ovr - 55) * 0.95 + (p.age <= 26 ? 5 : 0) + mediaPull * 10 + commPull * 8 + (p.status === '留洋' ? 6 : 0) + (star ? 5 : 0) + s.turn * 0.25 + (imp ? imp.commercial : 0), 4, 98);
      p.fame = clamp(round1(p.fame + (targetFame - p.fame) * 0.11), 0, 100);
      const discTarget = clamp(seniorTargetDisc + (imp ? imp.discipline : 0), 20, 96);
      p.discipline = clamp(round1(p.discipline + (discTarget - p.discipline) * 0.10 + randInt(s, -1, 1)), 15, 100);
    });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) {
      const imp = p.agentId ? getAgentImpact(s, p, 'legion') : null;
      const targetFame = clamp((p.ovr - 55) * 0.95 + (p.age <= 26 ? 6 : 0) + mediaPull * 10 + commPull * 8 + 10 + s.turn * 0.25 + (imp ? imp.commercial : 0), 5, 98);
      p.fame = clamp(round1(p.fame + (targetFame - p.fame) * 0.11), 0, 100);
      const discTarget = clamp(seniorTargetDisc + 3 + (imp ? imp.discipline : 0), 20, 96);
      p.discipline = clamp(round1(p.discipline + (discTarget - p.discipline) * 0.10 + randInt(s, -1, 1)), 15, 100);
    });
  }
  function updateFansAndNightlifeAtEndTurn(s) {
    const fans = ensureFansState(s);
    if (fans.guard > 0) fans.guard = Math.max(0, fans.guard - 1);
    updateFameDiscipline(s);
    const info = { generated: [], guard: fans.guard, maxRisk: 0 };
    const cands = getIncidentCandidates(s);
    if (!cands.length) return info;
    let maxRisk = 0; cands.forEach(function (c) { if (c.risk > maxRisk) maxRisk = c.risk; });
    info.maxRisk = round2(maxRisk);
    const edu = getEduStrength(s);
    const baseChance = clamp(0.42 + maxRisk * 0.5 - edu * 0.0035 - (fans.guard > 0 ? 0.12 : 0), 0.12, 0.9);
    if (fans.pending.length < 3 && chance(s, baseChance)) { const inc = spawnFanIncident(s); if (inc) info.generated.push(inc); }
    const secondChance = clamp(0.10 + maxRisk * 0.25, 0.04, 0.45);
    if (fans.pending.length < 3 && chance(s, secondChance)) { const inc = spawnFanIncident(s); if (inc) info.generated.push(inc); }
    return info;
  }
  function getFansOverview(s) {
    const fans = ensureFansState(s);
    const all = [];
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      if (p.age < 15) return;
      all.push({ kind: 'youth', name: p.name, age: p.age, pos: p.pos, team: p.clubName || '青训梯队', ovr: round1(p.ovr), potential: round1(p.potential), fame: Math.round(p.fame || 0), discipline: Math.round(p.discipline || 0), risk: calcFanRisk(p, 'youth', s), style: p.style });
    });
    (s.players || []).forEach(function (p) {
      all.push({ kind: 'senior', name: p.name, age: p.age, pos: p.pos, team: p.club || '国内俱乐部', ovr: round1(p.ovr), potential: round1(p.potential), fame: Math.round(p.fame || 0), discipline: Math.round(p.discipline || 0), risk: calcFanRisk(p, 'senior', s), style: p.style });
    });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) {
      const l = LEAGUE_MAP[p.leagueId];
      all.push({ kind: 'legion', name: p.name, age: p.age, pos: p.pos, team: (l ? l.name : '海外') + ' · ' + p.clubName, ovr: round1(p.ovr), potential: round1(p.potential), fame: Math.round(p.fame || 0), discipline: Math.round(p.discipline || 0), risk: calcFanRisk(p, 'legion', s), style: p.style });
    });
    all.forEach(function (x) { x.riskLabel = fanRiskLabel(x.risk); });
    const byFame = all.slice().sort(function (a, b) { return b.fame - a.fame; });
    const topHeat = byFame.slice(0, 5);
    const heat = topHeat.length ? Math.round(topHeat.reduce(function (a, x) { return a + x.fame; }, 0) / topHeat.length) : 0;
    const avgFame = all.length ? round1(all.reduce(function (a, x) { return a + x.fame; }, 0) / all.length) : 0;
    const avgDiscipline = all.length ? round1(all.reduce(function (a, x) { return a + x.discipline; }, 0) / all.length) : 0;
    const highRisk = all.filter(function (x) { return x.risk >= 0.5 || (x.fame >= 45 && x.discipline < 55); }).length;
    return {
      summary: {
        income: getFanEconomy(s), heat: heat, avgFame: avgFame, avgDiscipline: avgDiscipline, highRisk: highRisk,
        pending: fans.pending.length, eduStrength: getEduStrength(s), guard: fans.guard || 0, stats: fans.stats || {}
      },
      youthList: all.filter(function (x) { return x.kind === 'youth'; }).sort(function (a, b) { return (b.fame * 0.55 + b.potential * 0.45) - (a.fame * 0.55 + a.potential * 0.45); }).slice(0, 8),
      seniorList: all.filter(function (x) { return x.kind !== 'youth'; }).sort(function (a, b) { return b.fame - a.fame; }).slice(0, 8),
      pending: fans.pending, lastResult: fans.lastResult, history: (fans.history || []).slice(0, 8)
    };
  }
  function applyPlayerIncidentDelta(p, delta) {
    const out = [];
    if (delta.fame) { p.fame = clamp(round1((p.fame || 0) + delta.fame), 0, 100); out.push('粉丝热度 ' + (delta.fame > 0 ? '+' : '') + round1(delta.fame)); }
    if (delta.discipline) { p.discipline = clamp(round1((p.discipline || 55) + delta.discipline), 10, 100); out.push('自律 ' + (delta.discipline > 0 ? '+' : '') + round1(delta.discipline)); }
    if (delta.ovr) { p.ovr = clamp(round1((p.ovr || 50) + delta.ovr), 20, 99); out.push('能力 ' + (delta.ovr > 0 ? '+' : '') + round1(delta.ovr)); }
    if (delta.potential) { p.potential = clamp(round1((p.potential || 60) + delta.potential), 30, 99); out.push('潜力 ' + (delta.potential > 0 ? '+' : '') + round1(delta.potential)); }
    if (p.potential < p.ovr) p.potential = p.ovr;
    return out;
  }
  function resolveIncidentOutcome(s, inc, p, choiceDef) {
    const key = choiceDef.key, type = inc.type, kind = inc.kind;
    const d = p.discipline || 55, edu = getEduStrength(s), guard = (s.fans && s.fans.guard) || 0;
    const r = nextRand(s);
    const pdelta = { fame: 0, discipline: 0, ovr: 0, potential: 0 };
    let eff = {}, tone = 'mid', text = '', newsTitle = '', short = '', scandal = false;
    const agForEdu = getPlayerAgency(s, p);
    let agentEduMod = 0;
    if (agForEdu) {
      const indE = getAgentIndustry(s);
      const shadyActiveE = agForEdu.shady && indE.compliance < 60;
      agentEduMod = (agForEdu.prof - 50) / 100 * 0.16 - (agForEdu.greed - 40) / 100 * 0.10 + (shadyActiveE ? -0.06 : 0);
    }
    const eduChance = clamp(0.28 + edu / 200 + d / 240 + guard * 0.06 + ((policyLevel(s, 'dual_track') >= 1 && kind === 'youth') ? 0.05 : 0) + agentEduMod, 0.15, 0.95);
    if (type === 'betting') {
      if (key === 'educate') {
        const good = r < clamp(0.22 + edu / 260 + d / 280 + agentEduMod + (policyLevel(s, 'anti_corruption') >= 1 ? 0.08 : 0), 0.1, 0.78);
        if (good) {
          pdelta.discipline = 6; pdelta.fame = -2;
          eff = { integrity: 1.2, mediaOfficial: 1.2, fanTrust: 0.8, leagueHealth: 0.3, risk: -1 };
          tone = 'pos'; short = '反赌教育见效，球员主动交代';
          text = p.name + '在法治教育与心理辅导后主动交出下注账号与聊天记录，配合指认了中间人。' + (kind === 'youth' ? '青训梯队也借此排查了一遍，家长群里悬着的心稍微放下。' : '俱乐部与足协顺线排查，暂时切断了这条伸向更衣室的赌球链条。');
        } else {
          pdelta.discipline = -2; pdelta.fame = 1;
          eff = { mediaSelf: -1.5, fanTrust: -1, leagueHealth: -0.4, risk: 2 };
          tone = 'mid'; short = '教育被当成走过场';
          text = '约谈后' + p.name + '嘴上保证“只下过两场”，但几天后又被发现登录博彩App。中间人只是换了个联系方式，赌球链条并未真正切断。';
        }
      } else if (key === 'punish') {
        const hi = r < clamp(0.5 + d / 180 + edu / 320, 0.35, 0.95);
        pdelta.fame = -6; pdelta.discipline = 4; pdelta.ovr = -0.3; if (kind === 'youth') pdelta.potential = -1;
        eff = { integrity: 2.5, leagueHealth: 1, mediaOfficial: 1.8, fanTrust: 1.2, mediaSelf: 0.5, players: -0.6, risk: -1 };
        tone = hi ? 'pos' : 'mid'; short = hi ? '顶格处罚，震慑赌风' : '罚得够重，但有人喊冤';
        text = (hi ? '足协与公安联合通报：' + p.name + '被停赛并移交调查，涉案资金链与中间人被顺藤摸瓜查清。' : '处罚公布后' + p.name + '喊冤称“只是帮朋友代买”，球迷并不买账：下注自己参与的比赛，没有任何借口。') + ' 联赛借机开展反赌宣讲，震慑了更衣室里观望的人。';
      } else {
        const exposed = r < clamp(0.5 - edu / 350 + (100 - d) / 260, 0.2, 0.88);
        pdelta.discipline = -8; pdelta.fame = 2; pdelta.ovr = exposed ? -0.4 : -0.1; if (kind === 'youth') pdelta.potential = exposed ? -2 : -1;
        if (exposed) {
          eff = { integrity: -3, mediaSelf: -5, fanTrust: -3.5, leagueHealth: -1.5, risk: 5, commercial: -1 };
          tone = 'neg'; short = '涉赌曝光，纵容反噬'; scandal = true;
          text = '俱乐部把风波压成“内部罚款”，但聊天记录和投注截图很快出现在网上：' + p.name + '不仅自己下注，还把队友拉进了局里。舆论痛批足协“护短”，联赛公信力再受重创，背后牵线的MCN与赞助商也忙着撇清关系。';
        } else {
          eff = { mediaSelf: -1, fanTrust: -0.6, integrity: -1, risk: 4, leagueHealth: -0.5 };
          tone = 'mid'; short = '暂时压下，隐患更大';
          text = '手机被收走、中间人被拉黑，' + p.name + '暂时回到了训练场。但俱乐部内部都知道：这件事没有结束，下一次赌球风声只会来得更凶。';
        }
      }
    } else if (key === 'educate') {
      const good = r < eduChance;
      if (good) {
        pdelta.discipline = 8; pdelta.fame = type === 'celebrity' ? 2 : 0; if (kind === 'youth') pdelta.ovr = 0.2;
        eff = { fanTrust: 1.2, mediaOfficial: 1.5, mediaSelf: 0.5, youthQuality: kind === 'youth' ? 0.15 : 0 };
        tone = 'pos'; short = '教育奏效，自律提升';
        text = type === 'banquet'
          ? p.name + '接受了“只露面、不饮酒、早退席”的规范，领队全程陪同。俱乐部把一次酒局应酬变成了职业素养课，他的自律明显提升。'
          : type === 'celebrity'
            ? '心理老师与教练组没有粗暴干涉' + p.name + '的私生活，而是帮他划清训练、比赛与感情的边界。他主动减少约会频率，把注意力放回球场，自律明显提升。'
            : type === 'fans'
              ? p.name + '录制的理性追星倡议得到球迷会响应，俱乐部顺势开放了一次公开训练。极端围堵明显减少，他也学会了在关注中保持专注。'
              : p.name + '在约谈后主动承认问题，按时归队、加练态度积极。教育与信任起了作用，他的自律明显提升。';
      } else {
        pdelta.discipline = 2; eff = { mediaSelf: -1, fanTrust: -0.5 }; tone = 'mid'; short = '态度缓和，仍需跟踪';
        text = '约谈后' + p.name + '表面认错，但几天后又被发现迟到。教育并非一蹴而就，教练组决定继续跟踪，并请家长与学校配合。';
      }
    } else if (key === 'punish') {
      const compliant = r < clamp(0.45 + d / 170 + edu / 300, 0.35, 0.95);
      pdelta.discipline = 7; pdelta.fame = -3; if (kind === 'youth') pdelta.ovr = -0.15;
      eff = { mediaOfficial: 1.5, fanTrust: 1, mediaSelf: kind === 'youth' ? 0 : -0.5 }; tone = compliant ? 'pos' : 'mid';
      if (compliant) { short = '纪律立威，球员认罚'; text = p.name + '接受停训与罚款，公开道歉并在预备队完成反省。更衣室收到明确信号：天赋不是免死金牌。'; }
      else { pdelta.discipline -= 3; pdelta.ovr -= 0.2; eff.mediaSelf = -1.5; short = '纪律立住，但更衣室有怨气'; text = p.name + '嘴上接受处罚，私下却向经纪人抱怨“被针对”，更衣室气氛一度紧张。纪律底线立住了，但需要后续沟通。'; }
    } else if (key === 'cover') {
      const exposed = r < clamp(0.42 - edu / 300 + (100 - d) / 240, 0.15, 0.8);
      pdelta.discipline = -8; pdelta.fame = 3; eff = { fanTrust: -2.5, mediaSelf: -3.5, commercial: -1.2 }; tone = 'neg'; short = exposed ? '二次曝光，纵容反噬' : '暂时压下，隐患更大';
      if (exposed) {
        pdelta.discipline -= 3; if (kind === 'youth') pdelta.potential = -1;
        eff.fanTrust -= 2; eff.mediaSelf -= 3; eff.commercial -= 1; scandal = true;
        text = '俱乐部压下照片，但狗仔放出更完整的视频：' + p.name + '再次深夜现身夜店。护短被舆论视为纵容，球迷信任与商业形象双双受损，' + (kind === 'youth' ? '一颗新星的潜力正在被浪费。' : '职业态度遭到口诛笔伐。');
      } else {
        text = '俱乐部公关暂时压下了照片，' + p.name + '没有受到实质处罚。隐患被捂住了，但他的自律再下一个台阶，下一次风波只会更贵。';
      }
    } else if (key === 'support') {
      const good = r < clamp(0.35 + edu / 200 + (d >= 58 ? 0.15 : 0), 0.3, 0.9);
      pdelta.fame = 5; pdelta.discipline = good ? 4 : -3;
      if (good) { eff = { fanTrust: 1, mediaSelf: 1.5, commercial: 0.8 }; tone = 'pos'; short = '信任换来专注'; text = p.name + '感受到俱乐部的信任，主动减少场外应酬并把注意力放回球场。公开力挺换来了球迷与更衣室的好感。'; }
      else { eff = { mediaSelf: -2.5, fanTrust: -1.5 }; tone = 'neg'; short = '护短被舆论嘲讽'; text = '公开力挺被解读为“护短”，对手球迷和自媒体嘲讽俱乐部没有底线，' + p.name + '也在舆论漩涡中更加分心。'; }
    } else if (key === 'ban') {
      const rebound = r < clamp(0.35 - edu / 250 + (100 - d) / 260, 0.12, 0.65);
      pdelta.discipline = 5; pdelta.fame = -4; pdelta.ovr = -0.2; eff = { mediaOfficial: 0.8, fanTrust: -1, mediaSelf: -1.2 }; tone = 'mid'; short = rebound ? '强硬禁令引发反弹' : '暂时收心，方式生硬';
      if (rebound) {
        pdelta.discipline -= 6; pdelta.ovr = kind === 'youth' ? -0.4 : -0.2; if (kind === 'youth') pdelta.potential = -1;
        eff.mediaSelf -= 2; eff.fanTrust -= 1; text = '“禁止来往”的强硬队规引发反弹：' + p.name + '与俱乐部关系紧张，训练走神、状态下滑，娱乐八卦反而越炒越热。';
      } else {
        text = '队规下达后' + p.name + '暂时收心，删掉社交动态回到训练场；但“一刀切”的做法也引来部分球迷与媒体质疑。';
      }
    } else if (key === 'guard') {
      pdelta.discipline = 3; pdelta.fame = -1; eff = { fanTrust: -0.8, mediaOfficial: 1.2, commercial: -0.3 }; tone = 'mid'; short = '训练恢复安静，粉丝有些失落';
      text = '基地加强安保、封闭训练，围堵现象明显减少；' + p.name + '恢复了安静的训练环境，但部分粉丝因无法近距离互动而抱怨俱乐部“不近人情”。';
    } else if (key === 'fanops') {
      const backlash = r < clamp(0.35 + (100 - d) / 260, 0.2, 0.75);
      pdelta.fame = 9; pdelta.discipline = -4; if (kind === 'youth') pdelta.ovr = -0.2;
      eff = { funds: 0.6, commercial: 2.2, fanTrust: 1.2 }; tone = backlash ? 'mid' : 'pos'; short = backlash ? '流量变现，饭圈反噬' : '粉丝经济变现';
      if (backlash) { eff.fanTrust -= 2; eff.mediaSelf = -1.5; eff.commercial -= 0.5; text = '签名会与联名周边带来一波流量和收入，但极端粉丝的应援逐渐饭圈化，甚至干扰到' + p.name + '的训练与比赛，俱乐部口碑开始反噬。'; }
      else text = '俱乐部把粉丝热情引导成公开训练与公益活动，' + p.name + '的知名度与俱乐部商业收入一起上涨，' + (kind === 'youth' ? '但也要警惕过早商业化。' : '球迷黏性明显增强。');
    } else if (key === 'protect') {
      pdelta.discipline = 5; pdelta.fame = -2; eff = { commercial: -0.8, mediaOfficial: 1.5, fanTrust: 0.8 }; tone = 'pos'; short = '保护球员，赢得口碑';
      text = '俱乐部以赛程为由婉拒综艺，' + p.name + '把精力留在训练场；虽然少了一笔快钱，教练组和官媒都肯定了这种“保护球员”的态度。';
    } else if (key === 'balance') {
      const conflict = r < clamp(0.28 - edu / 400 + (100 - d) / 380, 0.08, 0.5);
      pdelta.fame = 4; pdelta.discipline = 1; eff = { commercial: 1.2, funds: 0.4, mediaOfficial: 0.5 }; tone = conflict ? 'mid' : 'pos'; short = conflict ? '录制与训练冲突' : '曝光训练两不误';
      if (conflict) { pdelta.discipline -= 2; pdelta.ovr = -0.3; eff.mediaSelf = -1.5; text = '限定录制仍与训练课冲突，' + p.name + '次日比赛状态低迷，俱乐部被质疑“嘴上说保护、身体很诚实”。'; }
      else text = '在领队与经纪人把关下，' + p.name + '只参加了半天的公益录制，既保持了曝光又没耽误训练，商业与竞技暂时取得平衡。';
    } else if (key === 'approve') {
      const backlash = r < clamp(0.4 - edu / 300 + (100 - d) / 250, 0.2, 0.8);
      pdelta.fame = 10; pdelta.discipline = -6; if (kind === 'youth') { pdelta.ovr = -0.4; pdelta.potential = -1; }
      eff = { funds: 1.2, commercial: 2.5 }; tone = backlash ? 'neg' : 'mid'; short = backlash ? '综艺捞金，训练受损' : '商业进账，隐患已生';
      if (backlash) { eff.fanTrust = -2.5; eff.mediaSelf = -2.5; scandal = true; text = '高薪邀约与俱乐部抽成落袋，但' + p.name + '在录制期间缺席训练、比赛状态下滑；照片曝光后，球迷痛批“把球员当摇钱树”，' + (kind === 'youth' ? '新星的成长被提前消费。' : '职业态度遭到质疑。'); }
      else text = '俱乐部分到一笔可观的出场分成，' + p.name + '也收获大量曝光；但频繁赶通告已让教练组开始担忧他的训练质量。';
    } else if (key === 'refuse') {
      pdelta.discipline = 4; eff = { capital: -1.2, commercial: -0.5, mediaOfficial: 1, fanTrust: 0.5 }; tone = 'pos'; short = '挡掉酒局，赢得球迷';
      text = '管理层替' + p.name + '挡掉了酒局并公开说明“赛前禁酒”，球员得以按时归队；赞助商虽有些不满，但球迷和官媒点赞了这次保护。';
    } else if (key === 'allow') {
      const leak = r < clamp(0.42 - edu / 350 + (100 - d) / 260, 0.18, 0.8);
      pdelta.discipline = -9; pdelta.fame = 3; eff = { funds: 0.5, commercial: 1, fanTrust: -1.5 }; tone = 'neg'; short = leak ? '酒局照片流出' : '酒桌换资源，队内不安';
      if (leak) {
        pdelta.ovr = -0.3; if (kind === 'youth') pdelta.potential = -1; eff.mediaSelf = -3; eff.fanTrust = -2; scandal = true;
        text = '酒局照片流出：' + p.name + '满脸通红、凌晨才离开酒吧。赞助商关系或许保住了，但球员自律与俱乐部形象一起崩塌，' + (kind === 'youth' ? '一颗新星的成长轨迹被蒙上阴影。' : '职业态度遭到口诛笔伐。');
      } else {
        text = p.name + '在酒局上应付得体，赞助商关系更近一步；但“靠酒桌换资源”的做法已在队内悄悄传导，教练组颇为不安。';
      }
    }
    return { tone: tone, text: text, short: short, newsTitle: newsTitle, pdelta: pdelta, eff: eff, scandal: scandal };
  }
  function resolveFanIncident(s, incidentId, choiceIdx) {
    const fans = ensureFansState(s);
    const idx = fans.pending.findIndex(function (x) { return x.id === incidentId; });
    if (idx < 0) return { ok: false, reason: '这条风波已经处理过了' };
    const inc = fans.pending[idx];
    const choiceDef = (INCIDENT_CHOICES[inc.type] || []).filter(function (c) { return c.key === (inc.choices[choiceIdx] && inc.choices[choiceIdx].key); })[0]
      || (INCIDENT_CHOICES[inc.type] || [])[choiceIdx];
    if (!choiceDef) return { ok: false, reason: '无效的处理方式' };
    const p = findFanPlayer(s, inc);
    if (!p) { fans.pending.splice(idx, 1); return { ok: true, message: '当事球员已离队，风波自动平息', result: null }; }
    ensurePlayerFame(s);
    const outcome = resolveIncidentOutcome(s, inc, p, choiceDef);
    const agOut = getPlayerAgency(s, p);
    if (agOut) {
      const indOut = getAgentIndustry(s);
      const shadyActive = agOut.shady && indOut.compliance < 60;
      const key = choiceDef.key;
      if (agOut.prof >= 75 && outcome.tone === 'pos' && ['educate', 'protect', 'refuse', 'guard', 'balance'].indexOf(key) >= 0) {
        outcome.pdelta.discipline = (outcome.pdelta.discipline || 0) + 2;
        outcome.text += ' ' + agOut.name + '的经纪人也主动配合俱乐部，为球员制定了长期成长计划。';
      } else if (shadyActive && (key === 'punish' || key === 'ban') && outcome.tone !== 'pos') {
        outcome.pdelta.discipline = (outcome.pdelta.discipline || 0) - 2;
        outcome.text += ' ' + agOut.name + '在背后怂恿球员对抗俱乐部，让纪律处罚更加棘手。';
      } else if (shadyActive) {
        outcome.text += ' 有消息称，' + agOut.name + '仍在幕后为球员联系商业活动与娱乐资源。';
      }
    }
    const pTokens = applyPlayerIncidentDelta(p, outcome.pdelta);
    const effTokens = applyRawEffects(s, outcome.eff).filter(function (t) { return String(t.label || '').indexOf('廉政风险') < 0; }).map(function (t) { return t.label + ' ' + t.text; });
    fans.pending.splice(idx, 1);
    const rec = {
      id: inc.id, turn: s.turn, playerId: inc.playerId, playerName: inc.playerName, kind: inc.kind, identity: inc.identity,
      type: inc.type, typeName: inc.typeName, title: inc.title, choice: choiceDef.label, tone: outcome.tone,
      text: outcome.text, short: outcome.short, tokens: pTokens.concat(effTokens), at: periodInfo(s.turn).short
    };
    fans.lastResult = rec;
    fans.history.unshift(rec); if (fans.history.length > 12) fans.history.length = 12;
    fans.stats.resolved = (fans.stats.resolved || 0) + 1;
    if (outcome.scandal) fans.stats.scandals = (fans.stats.scandals || 0) + 1;
    if (choiceDef.key === 'educate' && outcome.tone === 'pos') fans.stats.educated = (fans.stats.educated || 0) + 1;
    addNews(s, { source: outcome.tone === 'neg' ? 'self' : 'pro', title: (outcome.newsTitle || (inc.playerName + '场外风波后续：' + choiceDef.label + (outcome.tone === 'pos' ? '获好评' : outcome.tone === 'neg' ? '引发争议' : '效果待观察'))), summary: outcome.text, tone: outcome.tone === 'pos' ? 'pos' : outcome.tone === 'neg' ? 'neg' : 'neu', tag: '场外' });
    clampAll(s);
    return { ok: true, message: '已处理「' + inc.title + '」：' + choiceDef.label + ' —— ' + outcome.short, result: rec, newAchievements: checkAchievements(s) };
  }
  function runCharacterClass(s) {
    ensureFansState(s);
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      p.discipline = clamp(round1((p.discipline || 55) + 6), 10, 100);
      if (p.age >= 15 && p.potential >= 72) p.fame = clamp(round1((p.fame || 0) + 1), 0, 100);
    });
    (s.players || []).forEach(function (p) { p.discipline = clamp(round1((p.discipline || 55) + 5), 10, 100); });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) { p.discipline = clamp(round1((p.discipline || 55) + 4), 10, 100); });
    s.fans.guard = Math.max(s.fans.guard || 0, 3);
    return '全体梯队球员与球星的职业素养提升，未来两个阶段场外风波概率下降';
  }

  function performAction(s, actionId) {
    const act = D.ACTIONS[actionId];
    if (!act) return { ok: false, reason: '未知行动' };
    const st = getActionState(s, actionId);
    if (!st.ok) return { ok: false, reason: st.reason };
    // 青训资源建设：建设费随自建数量动态递增（写在行动执行前，与 getActionState 校验一致）
    let youthResourceCost = 0;
    if (act.special === 'youth_resource') {
      const buildKind = YOUTH_RESOURCE_BUILD_KIND_BY_ACTION[actionId];
      const bi = buildKind ? getYouthResourceBuildInfo(s, buildKind) : null;
      if (bi) youthResourceCost = bi.nextCost;
      if (youthResourceCost > 0 && s.funds < youthResourceCost) return { ok: false, reason: '资金不足（本次建设需要 ' + youthResourceCost + ' 亿）' };
    }
    const cat = getActionCategory(act);
    const done = consumeDetail(s, cat, actionId, { ap: act.ap || 1, maxPerTurn: getActionLimit(s, actionId, act) });
    if (!done.ok) return { ok: false, reason: done.reason };
    s.funds = round3(s.funds - (act.cost || 0) - youthResourceCost);
    const tokens = applyRawEffects(s, act.effects || {});
    let extra = '';
    if (!s.flags.actionsDone) s.flags.actionsDone = {};
    s.flags.actionsDone[actionId] = (s.flags.actionsDone[actionId] || 0) + 1;
    if (actionId === 'budget_apply') extra = runFinanceAction(s, actionId);
    if (actionId === 'agent_registry' || actionId === 'agent_transparency' || actionId === 'agent_crackdown' || actionId === 'agent_awards') extra = runAgentAction(s, actionId);
    if (actionId === 'investor_roadshow' || actionId === 'enterprise_service') extra = runEnterpriseAction(s, actionId);
    if (act.special === 'p0') extra = runP0Action(s, actionId);
    else if (act.special === 'p1') extra = runP1Action(s, actionId);
    if (act.special === 'city_promo') {
      const pCity = getPrimaryCity(s);
      if (!pCity || pCity.quality < 45 || getEffBrand(s) < 42) {
        applyRawEffects(s, { cityAuthenticity: -2, fanTrust: -1.5, mediaSelf: -4, cityBrand: -1 });
        extra = '运营品质不足，营销反噬口碑';
        addNews(s, { source: 'self', title: '城市营销翻车：宣传片里的“足球之城”，被本地人拆台', summary: '网友吐槽宣传片只拍球场与球星，却看不见社区赛事与日常使用者。“先把社区联赛排满，再谈城市名片。”', tone: 'neg', tag: '监督' });
      } else {
        extra = '城市品牌与客流提升';
        addNews(s, { source: 'self', title: '“足球之城”宣传片刷屏：这次评论区以好评为主', summary: '镜头里有球场、社区联赛、青训营和夜市，市民留言：“终于拍到了我们平时踢球的地方。”', tone: 'pos', tag: '足球城' });
      }
    }
    if (actionId === 'coach_seminar') extra = runCoachSeminar(s);
    if (actionId === 'coach_abroad') extra = runCoachAbroad(s);
    if (actionId === 'character_class') extra = runCharacterClass(s);
    if (act.special === 'youth_hype') extra = runYouthHypeAction(s, actionId);
    if (act.special === 'youth_resource') extra = runYouthResourceAction(s, actionId);
    if (act.special === 'local_fa') extra = runLocalFAAction(s, actionId);
    // 触动派系利益：相关派系发动官媒与自媒体施压
    const backlash = triggerFactionBacklash(s, '「' + act.name + '」行动', act.effects || {}, { action: actionId });
    // 公开沟通类行动可以化解相应派系的舆论施压
    const relieved = relieveMediaPressureByAction(s, actionId);
    if (relieved && relieved.length) extra += (extra ? '；' : '') + '化解舆论施压 ' + relieved.length + ' 起';
    const posts = generateInfluencerPosts(s, { kind: 'action', actionId: actionId, name: act.name });
    if (act.news && act.special !== 'city_promo') addNews(s, act.news);
    clampAll(s);
    const newAch = checkAchievements(s);
    const actionSpent = round2((act.cost || 0) + youthResourceCost);
    return {
      ok: true, message: '已执行「' + act.name + '」：' + (actionSpent > 0 ? '资金 -' + formatMoney(actionSpent) : '不额外列支资金（会议/办公经费已包含在日常运营中）') + '，行动点 -' + done.apCost + (done.apCost === 0 ? '（本板块顺势推进，不额外扣点）' : '') + (extra ? '；' + extra : ''),
      tokens: tokens, extra: extra, newAchievements: newAch, backlash: backlash, relieved: relieved, posts: posts,
      apCost: done.apCost, combo: done.apCost === 0, usage: done.used, limit: done.limit, catUsed: done.catUsed, catCap: done.catCap
    };
  }

  /* ============================================================
   * 足球城
   * ============================================================ */
  function computeCityCosts(cityDef, model) {
    const total = Math.round(model.baseCost * cityDef.costMod * 2) / 2;
    const plan = Math.max(1, Math.round(total * 0.1 * 2) / 2);
    const start = Math.round(total * 0.55 * 2) / 2;
    const finish = round1(total - plan - start);
    return { total: total, plan: plan, start: start, finish: finish };
  }

  function getMaxCityCount(s) {
    const kc = policyLevel(s, 'key_cities'), ei = policyLevel(s, 'enterprise_invest');
    return clamp(2 + (kc >= 1 ? 1 : 0) + (kc >= 2 ? 1 : 0) + (ei >= 2 ? 1 : 0), 2, MAX_CITY_PROJECTS);
  }
  function createCityProject(cityId, modelId, pv) {
    return {
      key: cityId, selected: true, cityId: cityId, modelId: modelId, phase: 1, turnsInPhase: 0, opTurns: 0,
      quality: pv.initial.quality, authenticity: pv.initial.authenticity, brand: pv.initial.brand, brandBoost: 0,
      tourismMult: 1, jobsMult: 1, taxMult: 1, debt: 0, invested: pv.costs.plan, tourismTotal: 0, taxTotal: 0,
      tourismRate: 0, jobs: 0, taxRate: 0, lastRates: { tourism: 0, jobs: 0, tax: 0, fedShare: 0, brand: pv.initial.brand },
      totalCost: pv.costs.total, planCost: pv.costs.plan, startCost: pv.costs.start, finishCost: pv.costs.finish,
      openedTurn: null, matureTurn: null
    };
  }
  function previewCity(s, cityId, modelId) {
    const def = CITY_MAP[cityId], model = MODEL_MAP[modelId];
    if (!def || !model) return null;
    const costs = computeCityCosts(def, model);
    const q = clamp(50 + model.qualityMod, 0, 100);
    const a = clamp(50 + model.authenticityMod, 0, 100);
    const brand = clamp(def.brandBase + model.brandBonus, 0, 100);
    const qualityFactor = 0.55 + q / 140, brandFactor = 0.7 + brand / 240;
    const tourism = round1(model.baseTourism * def.tourismMod * qualityFactor * brandFactor);
    const jobs = round1(model.baseJobs * def.jobsMod * (0.65 + q / 170));
    const tax = round1(model.baseTax * def.taxMod * (0.65 + q / 180) * (0.75 + brand / 220));
    return { def: def, model: model, costs: costs, initial: { quality: q, authenticity: a, brand: brand }, forecast: { tourism: tourism, jobs: jobs, tax: tax }, perk: model.perk || '', ongoing: model.ongoing || {} };
  }
  function getCityStartState(s, cityId, modelId) {
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'economy') reasons.push('你现在的职务是「' + dep.role + '」，足球城项目由产业与足球城办公室分管');
    const pv = previewCity(s, cityId, modelId);
    if (!pv) reasons.push('请选择城市与项目定位');
    if (cityId && getCityByKey(s, cityId)) reasons.push(CITY_MAP[cityId].name + '已经启动足球城项目，每座城市限一个项目');
    const maxCount = getMaxCityCount(s), curCount = getCityList(s).length;
    if (curCount >= maxCount) reasons.push('足球城项目已达上限（' + maxCount + ' 座）：实施「全国足球重点城市」或「体育产业招商与企业投资」Lv.2 可扩建更多足球城');
    const detail = getDetailState(s, 'city', 'city_start_' + cityId, { ap: 1, maxPerTurn: 1 });
    if (!detail.ok) reasons.push(detail.reason);
    if (pv && s.funds < pv.costs.plan) reasons.push('资金不足（规划费需要 ' + pv.costs.plan + ' 亿元）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), preview: pv, apCost: detail.apCost, maxCount: maxCount, count: curCount, detail: detail };
  }
  function startCityPlanning(s, cityId, modelId) {
    const st = getCityStartState(s, cityId, modelId);
    if (!st.ok) return { ok: false, reason: st.reason };
    const pv = st.preview;
    const done = consumeDetail(s, 'city', 'city_start_' + cityId, { ap: 1, maxPerTurn: 1 });
    if (!done.ok) return { ok: false, reason: done.reason };
    s.funds = round1(s.funds - pv.costs.plan);
    const c = createCityProject(cityId, modelId, pv);
    getCityList(s).push(c);
    syncPrimaryCity(s);
    applyRawEffects(s, pv.def.onSelect || {});
    if (!s.flags) s.flags = {};
    s.flags.cityStarted = true;
    clampAll(s);
    const count = getCityList(s).length, maxCount = getMaxCityCount(s);
    addNews(s, { source: 'official', title: pv.def.name + '启动“足球之城”规划：定位' + pv.model.name, summary: pv.def.name + '（' + pv.def.archetype + '）计划投资约 ' + pv.costs.total + ' 亿元建设' + pv.model.name + '足球城，其中规划费 ' + pv.costs.plan + ' 亿元。目前足协共推进 ' + count + ' / ' + maxCount + ' 座足球城项目。' + (pv.perk ? '运营特色：' + pv.perk + '。' : ''), tone: 'neu', tag: '足球城' });
    const posts = generateInfluencerPosts(s, { kind: 'city', action: 'start', cityName: pv.def.name, modelName: pv.model.name });
    const newAch = checkAchievements(s);
    return { ok: true, cityKey: cityId, message: pv.def.name + '「' + pv.model.name + '」足球城项目已启动规划，资金 -' + pv.costs.plan + ' 亿元，行动点 -' + done.apCost, tokens: effectTokens(pv.def.onSelect || {}), newAchievements: newAch, posts: posts };
  }

  function getBreakGroundState(s, cityId) {
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'economy') return { ok: false, reason: '你现在的职务是「' + dep.role + '」，足球城项目由产业与足球城办公室分管' };
    let c = cityId ? getCityByKey(s, cityId) : getCityList(s).filter(function (x) { return x.phase === 1; })[0];
    if (!c || c.phase !== 1) return { ok: false, reason: '' };
    const reasons = [];
    if (c.turnsInPhase < 1) reasons.push('需先推进 1 个半年阶段完成规划');
    const detail = getDetailState(s, 'city', 'city_break_' + (c.key || c.cityId), { ap: 1, maxPerTurn: 1 });
    if (!detail.ok) reasons.push(detail.reason);
    if (s.funds < c.startCost) reasons.push('资金不足（先期工程款需要 ' + c.startCost + ' 亿元）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), cityKey: c.key || c.cityId, cost: c.startCost, apCost: detail.apCost, detail: detail };
  }

  function breakGroundCity(s, cityId) {
    const st = getBreakGroundState(s, cityId);
    if (!st.ok) return { ok: false, reason: st.reason || '当前不在规划阶段' };
    const c = getCityByKey(s, st.cityKey);
    if (!c) return { ok: false, reason: '未找到该足球城项目' };
    const done = consumeDetail(s, 'city', 'city_break_' + st.cityKey, { ap: 1, maxPerTurn: 1 });
    if (!done.ok) return { ok: false, reason: done.reason };
    s.funds = round1(s.funds - c.startCost);
    c.invested = round1(c.invested + c.startCost);
    c.phase = 2; c.turnsInPhase = 0;
    applyRawEffects(s, { local: 2, mediaOfficial: 1, cityBrand: 1 });
    clampAll(s);
    const def = CITY_MAP[c.cityId], mo = MODEL_MAP[c.modelId];
    addNews(s, { source: 'official', title: def.name + '足球城正式开工：先期工程款 ' + c.startCost + ' 亿元已拨付', summary: '「' + (mo ? mo.name : '') + '」项目进入两年建设期（4 个季度），专业球场、青训营地与社区体育设施将陆续动工。', tone: 'neu', tag: '足球城' });
    const newAch = checkAchievements(s);
    return { ok: true, message: def.name + '足球城正式开工，资金 -' + c.startCost + ' 亿元，行动点 -' + done.apCost, newAchievements: newAch };
  }

  function updateCityAtEndTurn(s, isHalfEnd) {
    if (typeof isHalfEnd !== 'boolean') isHalfEnd = true;
    const info = {
      phase: getMaxCityPhase(s), opened: false, mature: false, backlash: false, notes: [],
      openedNames: [], matureNames: [], backlashNames: [], ongoingTokens: [], cityCount: getCityList(s).length, rates: null
    };
    const list = getCityList(s);
    if (!list.length) return info;
    const keyLvl = policyLevel(s, 'key_cities');
    const ntLvl = policyLevel(s, 'national_team');
    let agg = { tourism: 0, jobs: 0, tax: 0 };
    list.forEach(function (c) {
      const def = CITY_MAP[c.cityId], model = MODEL_MAP[c.modelId];
      if (!def || !model) return;
      if (c.phase === 1) {
        if (isHalfEnd) { c.turnsInPhase += 1; info.notes.push(def.name + '足球城规划推进中'); }
        return;
      }
      if (c.phase === 2) {
        if (!isHalfEnd) return;
        c.turnsInPhase += 1;
        if (c.turnsInPhase >= 2) {
          const cost = c.finishCost;
          s.funds = round1(s.funds - cost);
          c.invested = round1(c.invested + cost);
          if (s.funds < 0) {
            c.debt = round1(c.debt + 2);
            c.quality = clamp(c.quality - 6, 0, 100);
            s.risk = clamp(s.risk + 3, 0, 100);
            addNews(s, { source: 'self', title: def.name + '足球城被曝拖欠工程款，部分配套停工', summary: '建设方称尾款未结清，开园时间一度推迟。足协回应称“正在协调资金”。', tone: 'neg', tag: '监督' });
            info.backlash = true; info.backlashNames.push(def.name);
          }
          c.phase = 3; c.turnsInPhase = 0; c.opTurns = 0; c.openedTurn = s.turn;
          applyRawEffects(s, { local: 4, mediaSelf: 2, cityBrand: 2 });
          addNews(s, { source: 'official', title: def.name + '足球城正式开园：定位“' + model.name + '”', summary: '专业球场、青训营地与社区球场同步启用，首批赛事与文旅活动已经排期。运营成效如何，各界拭目以待。' + (model.perk ? '（' + model.perk + '）' : ''), tone: 'pos', tag: '足球城' });
          info.opened = true; info.openedNames.push(def.name);
          generateInfluencerPosts(s, { kind: 'city', action: 'open', cityName: def.name, modelName: model.name });
        } else info.notes.push(def.name + '足球城建设中');
        return;
      }
      // 运营期（phase >= 3）
      if (isHalfEnd) {
        c.opTurns += 1;
        c.quality = clamp(c.quality - 0.6 + keyLvl * 0.35 + (ntLvl >= 3 ? 0.3 : 0) + (s.factions.local - 50) * 0.01 + (s.metrics.fanTrust - 50) * 0.01, 0, 100);
        c.authenticity = clamp(c.authenticity + (50 - c.authenticity) * 0.05, 0, 100);
        c.brand = clamp(c.brand + 0.5 + (c.quality / 100) * 1.1 + (s.metrics.mediaSelf - 50) * 0.015 + (c.phase >= 4 ? 0.6 : 0), 0, 100);
        if (c.phase === 3 && c.opTurns >= 4 && c.quality >= 66 && getEffBrand(s) >= 62 && c.authenticity >= 45) {
          c.phase = 4; c.matureTurn = s.turn;
          applyRawEffects(s, { local: 5, mediaSelf: 4, mediaOfficial: 3, political: 3, fanTrust: 2, cityBrand: 3 });
          addNews(s, { source: 'official', title: def.name + '获评“足球之城”：从场馆到城市名片', summary: '开园以来累计接待游客约 ' + Math.round(c.tourismTotal) + ' 万人次，足球城正尝试把赛事流量转化为城市日常。专家提醒：运营才是真正的考验。', tone: 'pos', tag: '足球城' });
          info.mature = true; info.matureNames.push(def.name);
          generateInfluencerPosts(s, { kind: 'city', action: 'mature', cityName: def.name, modelName: model.name });
        }
        if (c.authenticity < 35 && c.opTurns >= 2) {
          applyRawEffects(s, { mediaSelf: -2.5, fanTrust: -1.5, risk: 2.5, cityBrand: -1 });
          addNews(s, { source: 'self', title: def.name + '足球城被指“形象工程”：本地人不去，游客不来了', summary: '评论指出，商业配套挤走社区空间、票价偏高，球场在非赛时大量闲置。', tone: 'neg', tag: '监督' });
          c.authenticity = clamp(c.authenticity + 1, 0, 100);
          info.backlash = true; info.backlashNames.push(def.name);
        }
        if (model.ongoing) {
          const tks = applyRawEffects(s, model.ongoing);
          info.ongoingTokens.push({ city: def.name, modelName: model.name, tokens: tks });
        }
      }
      const r = getCityRatesFor(s, c);
      c.lastRates = r; c.tourismRate = r.tourism; c.jobs = r.jobs; c.taxRate = r.tax;
      c.tourismTotal = round1(c.tourismTotal + r.tourism * 0.25);
      c.taxTotal = round1(c.taxTotal + r.tax * 0.25);
      agg.tourism += r.tourism; agg.jobs += r.jobs; agg.tax += r.tax;
    });
    info.phase = getMaxCityPhase(s);
    info.rates = { tourism: round1(agg.tourism), jobs: round1(agg.jobs), tax: round1(agg.tax), fedShare: round1(agg.tax * 0.075), brand: getEffBrand(s) };
    return info;
  }

  /* ============================================================
   * 事件系统
   * ============================================================ */
  function eventIntro(ev, s) { return typeof ev.intro === 'function' ? ev.intro(s) : ev.intro; }
  function eventChoices(ev, s) {
    return ev.choices.map(function (ch) {
      const eff = typeof ch.effects === 'function' ? (ch.effects(s) || {}) : (ch.effects || {});
      // 事件选项只展示“好处”文字：不预告任何负面数值或风险数字
      const tokens = effectTokens(eff).filter(function (t) { return String(t).indexOf('廉政风险') < 0 && String(t).indexOf('风险') < 0; });
      return { label: ch.label, detail: ch.detail || '', effects: eff, tokens: tokens, benefits: getBenefitTexts(eff), watch: ch.watch || null, schedule: ch.schedule || null };
    });
  }
  function canTriggerEvent(s, ev) {
    if (!ev || ev.special) return false;
    const seen = s.events.seen[ev.id];
    if (ev.once && seen && seen.count > 0) return false;
    const cd = ev.cooldown == null ? 3 : ev.cooldown;
    if (seen && s.turn - seen.lastTurn < cd) return false;
    if (typeof ev.when === 'function') {
      try { if (!ev.when(s)) return false; } catch (e) { return false; }
    }
    return true;
  }
  function canCrisis(s, id) {
    const ev = EVENT_MAP[id];
    if (!ev) return false;
    if (s.events.pending.indexOf(id) >= 0) return false;
    const seen = s.events.seen[id];
    const cd = ev.cooldown == null ? 2 : ev.cooldown;
    if (seen && s.turn - seen.lastTurn < cd) return false;
    return true;
  }
  function pickCrisis(s) {
    if (s.flags.investigationDue && s.events.pending.indexOf('crisis_investigation') < 0) {
      s.flags.investigationDue = false;
      return 'crisis_investigation';
    }
    const order = [
      ['crisis_deficit', s.funds < 0],
      ['crisis_bureau', s.political <= 28 || s.factions.bureau <= 26],
      ['crisis_edu', s.factions.edu <= 26],
      ['crisis_capital', s.factions.capital <= 26],
      ['crisis_local', s.factions.local <= 26],
      ['crisis_media', s.factions.media <= 26 || s.metrics.mediaSelf <= 26],
      ['crisis_players', s.factions.players <= 26],
      ['crisis_grassroots', s.factions.grassroots <= 26]
    ];
    for (let i = 0; i < order.length; i++) {
      if (order[i][1] && canCrisis(s, order[i][0])) return order[i][0];
    }
    return null;
  }
  function generateEventsForTurn(s, targetCount) {
    const pending = [];
    function push(id) { if (id && pending.indexOf(id) < 0 && s.events.pending.indexOf(id) < 0) pending.push(id); }
    const keep = [];
    s.events.scheduled.forEach(function (item) {
      if (item.dueTurn <= s.turn) push(item.id); else keep.push(item);
    });
    s.events.scheduled = keep;
    if (s.turn === 0 && (s.quarter || 0) === 0 && !s.events.seen.opening) pending.unshift('opening');
    else if (s.turn === 8 && (s.quarter || 0) === 0 && !s.events.seen.second_term_opening) pending.unshift('second_term_opening');
    if (s.turn !== 0) {
      const cid = pickCrisis(s);
      if (cid && pending.indexOf(cid) < 0) pending.push(cid);
    }
    const target = targetCount == null ? 2 : targetCount;
    let guard = 0;
    while (pending.length < target && guard < 80) {
      guard++;
      const cands = D.EVENTS.filter(function (ev) { return !ev.special && pending.indexOf(ev.id) < 0 && canTriggerEvent(s, ev); });
      if (!cands.length) break;
      const chosen = pickWeighted(s, cands);
      pending.push(chosen.id);
    }
    s.events.pending = pending;
    return pending;
  }

  function upsertWatch(s, watch) {
    if (!watch) return;
    s.watchlist = s.watchlist.filter(function (w) { return w.key !== watch.key; });
    s.watchlist.push({ key: watch.key, text: watch.text, severity: watch.severity || 'mid', turn: s.turn, quarter: s.quarter || 0, year: 2026 + Math.floor(Math.max(0, s.turn) / 2) });
  }
  function removeWatch(s, key) {
    s.watchlist = s.watchlist.filter(function (w) { return w.key !== key; });
  }

  function resolveEventChoice(s, choiceIndex) {
    if (!s.events.pending.length) return { ok: false, reason: '当前没有待办事件' };
    const evId = s.events.pending[0];
    const ev = EVENT_MAP[evId];
    const ch = ev && ev.choices[choiceIndex];
    if (!ev || !ch) return { ok: false, reason: '无效的选项' };
    const eff = typeof ch.effects === 'function' ? (ch.effects(s) || {}) : (ch.effects || {});
    const tokens = applyRawEffects(s, eff);
    if (ch.flags) {
      Object.keys(ch.flags).forEach(function (k) { s.flags[k] = ch.flags[k]; });
    }
    if (ch.watch) upsertWatch(s, ch.watch);
    if (ch.schedule) s.events.scheduled.push({ id: ch.schedule.id, dueTurn: s.turn + ch.schedule.delay });
    const newsRaw = typeof ch.news === 'function' ? ch.news(s) : ch.news;
    const newsItems = !newsRaw ? [] : (Array.isArray(newsRaw) ? newsRaw : [newsRaw]);
    newsItems.forEach(function (n) { addNews(s, n); });
    if (ev.clearsWatch) removeWatch(s, ev.clearsWatch);
    const prev = s.events.seen[evId];
    s.events.seen[evId] = { lastTurn: s.turn, count: (prev && prev.count ? prev.count : 0) + 1 };
    s.events.pending.shift();
    const outcome = typeof ch.outcome === 'function' ? ch.outcome(s) : (ch.outcome || '');
    s.events.log.unshift({ turn: s.turn, quarter: s.quarter || 0, year: 2026 + Math.floor(s.turn / 2), half: s.turn % 2, id: evId, title: ev.title, category: ev.category || '', choice: ch.label, outcome: outcome });
    if (s.events.log.length > 50) s.events.log.length = 50;
    // 追风少年相关事件之后，往往会收到一封措辞客气的私人邮件
    if (evId === 'youth_hype_endorse' || evId === 'youth_hype_alliance') {
      queuePrivateEmail(s, 'hype_support', { key: 'after_' + evId, afterEvent: true });
    } else if (evId === 'local_fa_demand') {
      const lfMail = ensureLocalFAs(s);
      let low = null, lowVal = 101;
      (D.LOCAL_FAS || []).forEach(function (def) { const it = lfMail.items[def.id]; if (it && it.relation < lowVal) { lowVal = it.relation; low = def; } });
      if (low) queuePrivateEmail(s, 'local_fa_private', { faId: low.id, key: 'after_demand' });
    }
    clampAll(s);
    const newAch = checkAchievements(s);
    return { ok: true, eventId: evId, title: ev.title, category: ev.category || '', choiceLabel: ch.label, outcome: outcome, tokens: tokens, benefits: getBenefitTexts(eff), schedule: ch.schedule || null, watch: ch.watch || null, newAchievements: newAch };
  }

  function shouldForceOut(s) {
    if (s.flags.forcedOut) return s.flags.forcedOut;
    if (s.political <= 4) return '政治资本耗尽，执委会通过不信任案，你被迫提前结束任期。';
    return null;
  }

  /* ============================================================
   * 联赛模拟
   * ============================================================ */
  function compareClubs(a, b) {
    if (b.points !== a.points) return b.points - a.points;
    const gda = a.gf - a.ga, gdb = b.gf - b.ga;
    if (gdb !== gda) return gdb - gda;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.strength - a.strength;
  }
  function sortClubsList(list) { return (list || []).slice().sort(compareClubs); }
  function sortedClubs(s) { return sortClubsList(s.clubs); }
  function roundRobinRounds(n) {
    let arr = [];
    for (let i = 0; i < n; i++) arr.push(i);
    const rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) pairs.push([arr[i], arr[n - 1 - i]]);
      rounds.push(pairs);
      arr = [arr[0], arr[n - 1]].concat(arr.slice(1, n - 1));
    }
    return rounds;
  }

  /* ============================================================
   * 国内联赛金字塔：中超 / 中甲 / 中乙 / 中冠 / 业余大区赛
   * ============================================================ */
  const NORTH_CITY_KEYS = ['北京', '天津', '石家庄', '太原', '呼和浩特', '保定', '唐山', '秦皇岛', '济南', '青岛', '淄博', '烟台', '潍坊', '沈阳', '大连', '长春', '哈尔滨', '吉林', '西安', '咸阳', '宝鸡', '榆林', '兰州', '银川', '西宁', '乌鲁木齐', '洛阳', '郑州', '开封', '邯郸', '大同'];
  function geoOf(city) {
    const c = String(city || '');
    for (let i = 0; i < NORTH_CITY_KEYS.length; i++) if (c.indexOf(NORTH_CITY_KEYS[i]) >= 0) return 'north';
    return 'south';
  }
  function makeDomesticClub(def, tier) {
    const o = clone(def);
    o.tier = tier; o.points = 0; o.played = 0; o.w = 0; o.d = 0; o.l = 0; o.gf = 0; o.ga = 0;
    if (typeof o.titles !== 'number') o.titles = 0;
    o.crisisFlag = false;
    return o;
  }
  function createDomesticState() {
    const cl1 = (D.CL1_CLUBS || []).map(function (d) { return makeDomesticClub(d, 2); });
    const cl2 = (D.CL2_CLUBS || []).map(function (d) { return makeDomesticClub(d, 3); });
    assignCl2Groups(null, cl2);
    const cmcl = (D.CMCL_CLUBS || []).map(function (d) { return makeDomesticClub(d, 4); });
    const amateur = []; const regions = [];
    (D.AMATEUR_REGIONS || []).forEach(function (rg) {
      const ids = [];
      rg.clubs.forEach(function (def) {
        const c = makeDomesticClub(def, 5);
        c.regionId = rg.id; c.regionName = rg.name;
        amateur.push(c); ids.push(c.id);
      });
      regions.push({ id: rg.id, name: rg.name, color: rg.color, clubIds: ids });
    });
    return {
      divisions: { cl1: cl1, cl2: cl2, cmcl: cmcl, amateur: amateur },
      regions: regions, cl2: { finalGroups: null, phase: 'groups' },
      history: { cl1: [], cl2: [], cmcl: [], amateur: [] },
      pendingMovements: null, lastSeasonSummary: null
    };
  }
  function getDivisionClubs(s, key) {
    if (key === 'csl') return s.clubs || [];
    if (!s.domestic || !s.domestic.divisions) return [];
    return s.domestic.divisions[key] || [];
  }
  function getAllProClubs(s) {
    return (s.clubs || []).concat(getDivisionClubs(s, 'cl1'), getDivisionClubs(s, 'cl2'), getDivisionClubs(s, 'cmcl'));
  }
  function getAmateurRegionClubs(s, regionId) {
    if (!s.domestic) return [];
    const rg = s.domestic.regions.filter(function (r) { return r.id === regionId; })[0];
    if (!rg) return [];
    const all = getDivisionClubs(s, 'amateur');
    return all.filter(function (c) { return rg.clubIds.indexOf(c.id) >= 0; });
  }
  function resetClubStats(c) { c.points = 0; c.played = 0; c.w = 0; c.d = 0; c.l = 0; c.gf = 0; c.ga = 0; }
  function playRoundRobin(s, clubs, reverse) {
    if (!clubs || clubs.length < 2 || clubs.length % 2 !== 0) return;
    const rounds = roundRobinRounds(clubs.length);
    rounds.forEach(function (pairs) {
      pairs.forEach(function (pair) {
        let hi = pair[0], ai = pair[1];
        if (reverse) { const tmp = hi; hi = ai; ai = tmp; }
        const home = clubs[hi], away = clubs[ai];
        const hs = home.strength + (home.health - 65) * 0.05, as = away.strength + (away.health - 65) * 0.05;
        let edge = 0;
        if (home.style && away.style) {
          if (styleBeats(home.style, away.style)) edge = 1.2;
          else if (styleBeats(away.style, home.style)) edge = -1.2;
        }
        const diff = hs - as + edge;
        const lh = clamp(1.3 + diff * 0.05 + 0.18, 0.25, 4.0);
        const la = clamp(1.05 - diff * 0.045, 0.2, 3.6);
        const hg = Math.min(9, poisson(s, lh)), ag = Math.min(9, poisson(s, la));
        home.gf += hg; home.ga += ag; away.gf += ag; away.ga += hg; home.played++; away.played++;
        if (hg > ag) { home.w++; home.points += 3; away.l++; }
        else if (hg < ag) { away.w++; away.points += 3; home.l++; }
        else { home.d++; away.d++; home.points++; away.points++; }
      });
    });
  }
  function assignCl2Groups(s, clubs) {
    const north = clubs.filter(function (c) { return geoOf(c.city) === 'north'; }).sort(function (a, b) { return b.strength - a.strength; });
    const south = clubs.filter(function (c) { return geoOf(c.city) !== 'north'; }).sort(function (a, b) { return b.strength - a.strength; });
    const half = Math.floor(clubs.length / 2);
    while (north.length > half) south.push(north.pop());
    while (south.length > half) north.push(south.pop());
    // 若某区仍超员/不足（迁移或特殊规模），按实力均衡补齐
    while (north.length < half && south.length > 0) { south.sort(function (a, b) { return a.strength - b.strength; }); north.push(south.shift()); }
    while (south.length < half && north.length > 0) { north.sort(function (a, b) { return a.strength - b.strength; }); south.push(north.shift()); }
    clubs.forEach(function (c) { c.cl2Group = north.indexOf(c) >= 0 ? 'north' : 'south'; });
    return { north: north, south: south };
  }
  function buildCl2FinalGroups(s, north, south, season) {
    const n = sortClubsList(north), so = sortClubsList(south);
    const fg = {
      season: season,
      championship: n.slice(0, 4).concat(so.slice(0, 4)).map(function (c) { return c.id; }),
      relegA: n.slice(4).map(function (c) { return c.id; }),
      relegB: so.slice(4).map(function (c) { return c.id; })
    };
    s.domestic.cl2.finalGroups = fg;
    return fg;
  }
  function simulateLowerDivisions(s, season, half) {
    const d = s.domestic;
    const summary = {};
    // 中甲：16 队双循环 30 轮
    const cl1 = d.divisions.cl1;
    if (half === 0) cl1.forEach(resetClubStats);
    playRoundRobin(s, cl1, half === 1);
    const cl1Sorted = sortClubsList(cl1);
    summary.cl1Leader = cl1Sorted[0] ? cl1Sorted[0].name : '';
    // 中乙：24 队，南北分区 → 争冠组 / 保级A组 / 保级B组
    const cl2 = d.divisions.cl2;
    if (half === 0) {
      cl2.forEach(resetClubStats);
      const gr = assignCl2Groups(s, cl2);
      playRoundRobin(s, gr.north, false); playRoundRobin(s, gr.south, false);
      const fg = buildCl2FinalGroups(s, gr.north, gr.south, season);
      const nTop = gr.north.slice().sort(compareClubs).slice(0, 4).map(function (c) { return c.name; });
      const sTop = gr.south.slice().sort(compareClubs).slice(0, 4).map(function (c) { return c.name; });
      addNews(s, { source: 'pro', title: '中乙分区赛收官：南北区前四会师争冠组', summary: '北区前四：' + nTop.join('、') + '；南区前四：' + sTop.join('、') + '。其余 16 队进入两个保级组，决赛阶段将带入第一阶段积分。', tone: 'neu', tag: '中乙' });
      summary.cl2 = { phase: 'groups', northLeader: sortClubsList(gr.north)[0].name, southLeader: sortClubsList(gr.south)[0].name };
    } else {
      let fg = d.cl2.finalGroups;
      if (!fg || fg.season !== season) {
        if (cl2.every(function (c) { return c.played === 0; })) {
          const gr0 = assignCl2Groups(s, cl2);
          playRoundRobin(s, gr0.north, false); playRoundRobin(s, gr0.south, false);
          fg = buildCl2FinalGroups(s, gr0.north, gr0.south, season);
        } else {
          fg = { season: season, championship: [], relegA: [], relegB: [] };
        }
      }
      const byId = {}; cl2.forEach(function (c) { byId[c.id] = c; });
      ['championship', 'relegA', 'relegB'].forEach(function (key) {
        const group = (fg[key] || []).map(function (id) { return byId[id]; }).filter(Boolean);
        playRoundRobin(s, group, false);
      });
      summary.cl2 = { phase: 'finals' };
    }
    // 中冠：16 队全国总决赛双循环
    const cmcl = d.divisions.cmcl;
    if (half === 0) cmcl.forEach(resetClubStats);
    playRoundRobin(s, cmcl, half === 1);
    summary.cmclLeader = sortClubsList(cmcl)[0] ? sortClubsList(cmcl)[0].name : '';
    // 业余联赛：六大赛区各 8 队，双循环 14 轮
    const am = d.divisions.amateur;
    if (half === 0) am.forEach(resetClubStats);
    d.regions.forEach(function (rg) {
      const list = getAmateurRegionClubs(s, rg.id);
      playRoundRobin(s, list, half === 1);
    });
    if (half === 0) {
      addNews(s, { source: 'pro', title: '中甲半程：' + summary.cl1Leader + '领跑；中冠半程：' + summary.cmclLeader + '领跑', summary: '中甲与中冠均进入下半程冲刺，业余联赛六大赛区冠军之争也渐入白热化。', tone: 'neu', tag: '联赛' });
    }
    return summary;
  }
  function processDomesticSeasonEnd(s, season) {
    const d = s.domestic;
    const pm = { season: season };
    const cslSorted = sortedClubs(s);
    pm.cslRelegated = cslSorted.slice(-2).map(function (c) { return c.id; });
    const cslRelegatedNames = cslSorted.slice(-2).map(function (c) { return c.name; });
    const cl1Sorted = sortClubsList(d.divisions.cl1);
    const cl1Champion = cl1Sorted[0];
    pm.cl1Promoted = cl1Sorted.slice(0, 2).map(function (c) { return c.id; });
    pm.cl1Relegated = cl1Sorted.slice(-2).map(function (c) { return c.id; });
    const cl2 = d.divisions.cl2; const fg = d.cl2.finalGroups;
    let champGroup = [], relegA = [], relegB = [];
    if (fg && fg.season === season) {
      const byId = {}; cl2.forEach(function (c) { byId[c.id] = c; });
      champGroup = sortClubsList((fg.championship || []).map(function (id) { return byId[id]; }).filter(Boolean));
      relegA = sortClubsList((fg.relegA || []).map(function (id) { return byId[id]; }).filter(Boolean));
      relegB = sortClubsList((fg.relegB || []).map(function (id) { return byId[id]; }).filter(Boolean));
    } else {
      const all = sortClubsList(cl2); champGroup = all.slice(0, 8); relegA = all.slice(8, 16); relegB = all.slice(16, 24);
    }
    pm.cl2Promoted = champGroup.slice(0, 2).map(function (c) { return c.id; });
    const cl2Pool = relegA.slice(-2).concat(relegB.slice(-2));
    const cmclSorted = sortClubsList(d.divisions.cmcl);
    const cmclTop = cmclSorted.slice(0, 3);
    const cmcl4 = cmclSorted[3];
    pm.cmclRelegated = cmclSorted.slice(-4).map(function (c) { return c.id; });
    const regionChamps = [];
    d.regions.forEach(function (rg) {
      const list = sortClubsList(getAmateurRegionClubs(s, rg.id));
      if (list[0]) regionChamps.push({ regionId: rg.id, regionName: rg.name, club: list[0] });
    });
    regionChamps.sort(function (a, b) { return compareClubs(a.club, b.club) || (b.club.strength - a.club.strength); });
    const amPromoted = regionChamps.slice(0, 4).map(function (x) { return x.club; });
    pm.amateurPromoted = amPromoted.map(function (c) { return c.id; });
    // 中冠第4名 vs U20联赛冠军附加赛
    let playoff = { opponent: 'U20联赛冠军', cmcl4: cmcl4 ? cmcl4.name : '—', winner: '—', score: '—', reprieved: null };
    let cmclPromoted = cmclTop.slice();
    let cl2RelegatedFinal = cl2Pool.slice();
    if (cmcl4) {
      const u20Power = 36 + s.metrics.youthStrength * 0.30 + (s.metrics.youthQuality - 40) * 0.08 + randInt(s, -4, 4);
      const cmcl4Power = cmcl4.strength + randInt(s, -3, 3) + (s.metrics.leagueHealth - 50) * 0.03;
      if (cmcl4Power >= u20Power) {
        cmclPromoted = cmclSorted.slice(0, 4); playoff.winner = cmcl4.name; playoff.score = '胜';
      } else {
        const poolSorted = sortClubsList(cl2Pool);
        const reprieved = poolSorted[0];
        cl2RelegatedFinal = poolSorted.slice(1);
        playoff.winner = 'U20联赛冠军'; playoff.score = '负'; playoff.reprieved = reprieved ? reprieved.name : null;
      }
    }
    pm.cmclPromoted = cmclPromoted.map(function (c) { return c.id; });
    pm.cl2Relegated = cl2RelegatedFinal.map(function (c) { return c.id; });
    d.pendingMovements = pm;
    const names = function (arr) { return arr.map(function (c) { return c.name; }); };
    const summary = {
      season: season,
      csl: { champion: cslSorted[0].name, runnerUp: cslSorted[1].name, relegated: cslRelegatedNames },
      cl1: { champion: cl1Champion.name, runnerUp: cl1Sorted[1].name, promoted: names(cl1Sorted.slice(0, 2)), relegated: names(cl1Sorted.slice(-2)) },
      cl2: { champion: champGroup[0] ? champGroup[0].name : '—', runnerUp: champGroup[1] ? champGroup[1].name : '—', promoted: names(champGroup.slice(0, 2)), relegated: names(cl2RelegatedFinal) },
      cmcl: { champion: cmclSorted[0].name, runnerUp: cmclSorted[1].name, promoted: names(cmclPromoted), relegated: names(cmclSorted.slice(-4)), playoff: playoff },
      amateur: { champions: regionChamps.map(function (x) { return { region: x.regionName, club: x.club.name }; }), promoted: names(amPromoted) }
    };
    d.lastSeasonSummary = summary;
    // 历史记录
    function pushHist(key, rec) { d.history[key].unshift(rec); if (d.history[key].length > 12) d.history[key].length = 12; }
    pushHist('cl1', { year: season, champion: summary.cl1.champion, runnerUp: summary.cl1.runnerUp, promoted: summary.cl1.promoted, relegated: summary.cl1.relegated });
    pushHist('cl2', { year: season, champion: summary.cl2.champion, runnerUp: summary.cl2.runnerUp, promoted: summary.cl2.promoted, relegated: summary.cl2.relegated });
    pushHist('cmcl', { year: season, champion: summary.cmcl.champion, runnerUp: summary.cmcl.runnerUp, promoted: summary.cmcl.promoted, relegated: summary.cmcl.relegated, playoff: playoff });
    pushHist('amateur', { year: season, champions: summary.amateur.champions, promoted: summary.amateur.promoted });
    // 新闻
    addNews(s, { source: 'pro', title: '中超大结局：' + summary.csl.champion + '夺冠，' + summary.csl.relegated.join('、') + '降入中甲', summary: '中超赛季收官：' + summary.csl.champion + '登顶，' + summary.csl.runnerUp + '获得亚军；' + summary.csl.relegated.join('、') + '排名末两位，下赛季征战中甲。', tone: 'neu', tag: '中超' });
    addNews(s, { source: 'official', title: '中甲大结局：' + summary.cl1.champion + '夺冠冲超，' + summary.cl1.relegated.join('、') + '降入中乙', summary: summary.cl1.promoted.join('、') + '获得中甲前两名，升入下赛季中超；' + summary.cl1.relegated.join('、') + '降入中乙。', tone: 'pos', tag: '中甲' });
    addNews(s, { source: 'official', title: '中乙大结局：' + summary.cl2.champion + '夺冠，' + summary.cl2.promoted.join('、') + '升入中甲', summary: '中乙争冠组战罢，' + summary.cl2.promoted.join('、') + '获得前两名升入中甲；' + (summary.cl2.relegated.length ? summary.cl2.relegated.join('、') + '降入中冠。' : '') + '本赛季中乙保级组竞争惨烈。', tone: 'pos', tag: '中乙' });
    addNews(s, { source: 'pro', title: '中冠大结局：' + summary.cmcl.champion + '夺冠，' + summary.cmcl.promoted.join('、') + '升入中乙', summary: '中冠全国总决赛收官：前三名直接升级；第4名' + summary.cmcl.playoff.cmcl4 + (summary.cmcl.playoff.score === '胜' ? '在附加赛中击败U20联赛冠军，拿到最后一张中乙门票。' : '在附加赛中不敌U20联赛冠军；按规定，中乙保级组成绩最好的降级队' + (summary.cmcl.playoff.reprieved || '—') + '获递补留级，中冠仅前三名升级。') + summary.cmcl.relegated.join('、') + '降入业余联赛。', tone: 'pos', tag: '中冠' });
    addNews(s, { source: 'self', title: '业余联赛大区赛收官：' + summary.amateur.champions.map(function (x) { return x.region + ' ' + x.club; }).join('、'), summary: '六大赛区冠军全部产生，' + summary.amateur.promoted.join('、') + '凭借赛区冠军积分排名前四，获得下赛季中冠资格。', tone: 'pos', tag: '业余联赛' });
    return summary;
  }
  function applyDomesticMovements(s) {
    const d = s.domestic; const pm = d.pendingMovements;
    if (!pm) return;
    const divisions = d.divisions;
    const pick = function (arr, ids) { return arr.filter(function (c) { return ids.indexOf(c.id) >= 0; }); };
    const relegatedCsl = pick(s.clubs, pm.cslRelegated);
    const promotedCl1 = pick(divisions.cl1, pm.cl1Promoted);
    const relegatedCl1 = pick(divisions.cl1, pm.cl1Relegated);
    const promotedCl2 = pick(divisions.cl2, pm.cl2Promoted);
    const relegatedCl2 = pick(divisions.cl2, pm.cl2Relegated);
    const promotedCmcl = pick(divisions.cmcl, pm.cmclPromoted);
    const relegatedCmcl = pick(divisions.cmcl, pm.cmclRelegated);
    const promotedAm = pick(divisions.amateur, pm.amateurPromoted);
    s.clubs = s.clubs.filter(function (c) { return pm.cslRelegated.indexOf(c.id) < 0; }).concat(promotedCl1);
    divisions.cl1 = divisions.cl1.filter(function (c) { return pm.cl1Promoted.indexOf(c.id) < 0 && pm.cl1Relegated.indexOf(c.id) < 0; }).concat(relegatedCsl, promotedCl2);
    divisions.cl2 = divisions.cl2.filter(function (c) { return pm.cl2Promoted.indexOf(c.id) < 0 && pm.cl2Relegated.indexOf(c.id) < 0; }).concat(relegatedCl1, promotedCmcl);
    divisions.cmcl = divisions.cmcl.filter(function (c) { return pm.cmclPromoted.indexOf(c.id) < 0 && pm.cmclRelegated.indexOf(c.id) < 0; }).concat(relegatedCl2, promotedAm);
    // 业余联赛：升级队离区，中冠降级队补入空位
    divisions.amateur = divisions.amateur.filter(function (c) { return pm.amateurPromoted.indexOf(c.id) < 0; });
    d.regions.forEach(function (rg) { rg.clubIds = rg.clubIds.filter(function (id) { return pm.amateurPromoted.indexOf(id) < 0; }); });
    relegatedCmcl.forEach(function (c) {
      const pref = geoOf(c.city) === 'north' ? ['north', 'northwest', 'central', 'east', 'southwest', 'south'] : ['south', 'east', 'southwest', 'central', 'northwest', 'north'];
      let target = null;
      for (let i = 0; i < pref.length; i++) { const rg = d.regions.filter(function (r) { return r.id === pref[i]; })[0]; if (rg && rg.clubIds.length < 8) { target = rg; break; } }
      if (!target) target = d.regions.filter(function (r) { return r.clubIds.length < 8; })[0];
      if (target) { target.clubIds.push(c.id); c.regionId = target.id; c.regionName = target.name; }
      divisions.amateur.push(c);
    });
    // 等级、实力与健康度调整
    s.clubs.forEach(function (c) { c.tier = 1; });
    divisions.cl1.forEach(function (c) { c.tier = 2; });
    divisions.cl2.forEach(function (c) { c.tier = 3; });
    divisions.cmcl.forEach(function (c) { c.tier = 4; });
    divisions.amateur.forEach(function (c) { c.tier = 5; });
    promotedCl1.forEach(function (c) {
      c.strength = clamp(round1(c.strength + 2.2), 42, 86); c.health = clamp(c.health + 5, 20, 100);
      if (!c.star) { const stars = ['马科斯·席尔瓦', '卢卡斯·佩雷拉', '伊万·彼得罗维奇', '奥马尔·哈桑', '拉斐尔·科斯塔', '丹尼尔·奥科耶', '费利佩·桑托斯', '布鲁诺·阿尔维斯']; c.star = stars[c.id.charCodeAt(c.id.length - 1) % stars.length]; c.alt1 = c.name + '·9号'; c.alt2 = c.name + '·10号'; }
    });
    promotedCl2.forEach(function (c) { c.strength = clamp(round1(c.strength + 2.0), 42, 86); c.health = clamp(c.health + 4, 20, 100); });
    promotedCmcl.forEach(function (c) { c.strength = clamp(round1(c.strength + 2.5), 40, 82); c.health = clamp(c.health + 6, 20, 100); });
    promotedAm.forEach(function (c) { c.strength = clamp(round1(c.strength + 2.0), 38, 78); c.health = clamp(c.health + 4, 20, 100); });
    relegatedCsl.forEach(function (c) { c.strength = clamp(round1(c.strength - 1.5), 42, 86); c.health = clamp(c.health - 4, 15, 100); });
    relegatedCl1.forEach(function (c) { c.strength = clamp(round1(c.strength - 1.2), 40, 84); c.health = clamp(c.health - 4, 15, 100); });
    relegatedCl2.forEach(function (c) { c.strength = clamp(round1(c.strength - 1.5), 38, 82); c.health = clamp(c.health - 5, 15, 100); });
    relegatedCmcl.forEach(function (c) { c.strength = clamp(round1(c.strength - 1.5), 36, 78); c.health = clamp(c.health - 3, 15, 100); });
    // 新赛季重置
    getAllProClubs(s).forEach(resetClubStats);
    divisions.amateur.forEach(resetClubStats);
    assignCl2Groups(null, divisions.cl2);
    d.cl2.finalGroups = null; d.cl2.phase = 'groups';
    d.pendingMovements = null;
  }

  function simulateLeagueHalf(s) {
    const season = 2026 + Math.floor(s.turn / 2), half = s.turn % 2;
    let clubs = s.clubs;
    const pull = (s.metrics.leagueHealth - 48) * 0.1 + (s.metrics.commercial - 40) * 0.03 + (s.factions.capital - 50) * 0.06 + policyLevel(s, 'club_governance') * 0.8 - (s.factions.local < 40 ? 0.5 : 0);
    const lowerPull = (s.metrics.leagueHealth - 48) * 0.08 + (s.metrics.commercial - 45) * 0.02 + (s.factions.capital - 50) * 0.05 + (s.factions.local - 50) * 0.03 + policyLevel(s, 'club_governance') * 0.7 - 0.2;
    getAllProClubs(s).forEach(function (c) {
      const tier = c.tier || 1;
      c.health = clamp(c.health + (tier === 1 ? pull : lowerPull) + (c.health < 50 ? 0.3 : 0), 0, 100);
      if (tier === 1 && c.health < 28 && !c.crisisFlag) {
        c.crisisFlag = true;
        applyRawEffects(s, { leagueHealth: -1.5, mediaSelf: -1.5, players: -2, fanTrust: -1 });
        addNews(s, { source: 'self', title: c.name + '被曝欠薪，准入资格亮红灯', summary: '球员与工作人员称已数月未领到足额工资，俱乐部投资人仍未现身。', tone: 'neg', tag: '联赛' });
      }
      if (c.health > 45) c.crisisFlag = false;
    });
    if (half === 0) {
      if (s.domestic && s.domestic.pendingMovements) { applyDomesticMovements(s); clubs = s.clubs; }
      clubs.forEach(function (c) { c.points = 0; c.played = 0; c.w = 0; c.d = 0; c.l = 0; c.gf = 0; c.ga = 0; });
      s.league.season = season;
      s.league.scorers = {};
    }
    const rounds = roundRobinRounds(clubs.length);
    rounds.forEach(function (pairs) {
      pairs.forEach(function (pair) {
        let hi = pair[0], ai = pair[1];
        if (half === 1) { const tmp = hi; hi = ai; ai = tmp; }
        const home = clubs[hi], away = clubs[ai];
        const hs = home.strength + (home.health - 65) * 0.06, as = away.strength + (away.health - 65) * 0.06;
        let edge = 0;
        if (home.style && away.style) {
          if (styleBeats(home.style, away.style)) edge = 1.5;
          else if (styleBeats(away.style, home.style)) edge = -1.5;
        }
        const diff = hs - as + edge;
        const lh = clamp(1.35 + diff * 0.055 + 0.15, 0.25, 4.0);
        const la = clamp(1.1 - diff * 0.05, 0.2, 3.6);
        const hg = Math.min(9, poisson(s, lh)), ag = Math.min(9, poisson(s, la));
        home.gf += hg; home.ga += ag; away.gf += ag; away.ga += hg; home.played++; away.played++;
        if (hg > ag) { home.w++; home.points += 3; away.l++; }
        else if (hg < ag) { away.w++; away.points += 3; home.l++; }
        else { home.d++; away.d++; home.points++; away.points++; }
        const addGoals = function (club, goals) {
          if (goals <= 0) return;
          const starG = Math.round(goals * 0.68);
          s.league.scorers[club.star] = (s.league.scorers[club.star] || 0) + starG;
          let rest = goals - starG;
          if (rest > 0) {
            const g1 = Math.ceil(rest * 0.6), g2 = rest - g1;
            if (g1 > 0) s.league.scorers[club.alt1] = (s.league.scorers[club.alt1] || 0) + g1;
            if (g2 > 0) s.league.scorers[club.alt2] = (s.league.scorers[club.alt2] || 0) + g2;
          }
        };
        addGoals(home, hg); addGoals(away, ag);
      });
    });
    const sorted = sortedClubs(s);
    const topScorers = Object.keys(s.league.scorers).map(function (name) { return { name: name, goals: s.league.scorers[name] }; }).sort(function (a, b) { return b.goals - a.goals; }).slice(0, 8);
    const info = { season: season, half: half, leader: sorted[0].name, topScorers: topScorers, champion: null, championPoints: null, runnerUp: null, topScorer: null, topScorerGoals: null };
    if (half === 0) {
      addNews(s, { source: 'pro', title: '中超半程：' + sorted[0].name + '领跑，' + sorted[1].name + '紧随其后', summary: '半程战罢，' + sorted[0].name + '以 ' + sorted[0].points + ' 分排名第一；射手榜上，' + topScorers[0].name + '以 ' + topScorers[0].goals + ' 球领跑。', tone: sorted[0].points >= 35 ? 'pos' : 'neu', tag: '中超' });
    } else {
      const champ = sorted[0], runner = sorted[1];
      info.champion = champ.name; info.championPoints = champ.points; info.runnerUp = runner.name;
      info.topScorer = topScorers[0].name; info.topScorerGoals = topScorers[0].goals;
      champ.titles = (champ.titles || 0) + 1;
      s.league.history.unshift({ year: season, champion: champ.name, runnerUp: runner.name, topScorer: info.topScorer, topScorerGoals: info.topScorerGoals, championPoints: champ.points });
      if (s.league.history.length > 12) s.league.history.length = 12;
      addNews(s, { source: 'official', title: champ.name + '夺得' + season + '赛季中超冠军', summary: champ.name + '以 ' + champ.points + ' 分捧杯，' + runner.name + '获得亚军；' + info.topScorer + '以 ' + info.topScorerGoals + ' 球获得金靴。', tone: 'pos', tag: '中超' });
      addNews(s, { source: 'self', title: '冠军之夜：' + champ.city + '全城刷屏，球迷高喊“明年亚冠看我们的”', summary: '夺冠消息登上同城热搜，' + champ.name + '主场周边交通一度瘫痪。', tone: 'pos', tag: '中超' });
      applyRawEffects(s, { fanTrust: 2, mediaSelf: 2, leagueHealth: 0.8 });
      sorted.forEach(function (c, idx) {
        let d = 0;
        if (idx === 0) d = 1.1; else if (idx < 3) d = 0.45; else if (idx >= 15) d = -1.2; else if (idx >= 13) d = -0.8;
        c.strength = clamp(round1(c.strength + d + (nextRand(s) - 0.5) * 0.6), 50, 86);
      });
    }
    if (s.domestic) {
      info.lower = simulateLowerDivisions(s, season, half);
      if (half === 1) info.seasonEnd = processDomesticSeasonEnd(s, season);
    }
    return info;
  }

  /* ============================================================
   * 国家队赛历模拟
   * ============================================================ */
  const TIERS = {
    u17: [
      { min: 76, tier: 6, label: '冠军', detail: 'U17 国少登顶亚洲，创造历史。', headline: '历史性夺冠！U17 国少登顶亚洲之巅' },
      { min: 70, tier: 5, label: '亚军', detail: '决赛惜败，但已锁定 U17 世界杯资格。', headline: 'U17 国少闯入亚洲杯决赛，遗憾收获亚军' },
      { min: 63, tier: 4, label: '四强（晋级 U17 世界杯）', detail: '闯入四强，拿到 U17 世界杯入场券。', headline: '突破！U17 国少闯入亚洲杯四强，晋级世界杯' },
      { min: 56, tier: 3, label: '八强', detail: '止步八强，但踢出了内容。', headline: 'U17 国少止步亚洲杯八强，技术风格获认可' },
      { min: 48, tier: 2, label: '小组出线', detail: '小组第二出线，淘汰赛首轮出局。', headline: 'U17 国少小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛一胜难求，提前告别。', headline: 'U17 国少亚洲杯小组出局，差距仍在' }
    ],
    u20: [
      { min: 78, tier: 6, label: '冠军', detail: 'U20 国青登顶亚洲，点燃中国足球的希望。', headline: '奇迹之夜！U20 国青夺得亚洲杯冠军' },
      { min: 72, tier: 5, label: '亚军', detail: '决赛惜败，但已晋级 U20 世界杯。', headline: 'U20 国青闯入亚洲杯决赛，收获亚军' },
      { min: 65, tier: 4, label: '四强（晋级 U20 世界杯）', detail: '闯入四强，拿到 U20 世界杯入场券。', headline: '时隔多年！U20 国青闯入亚洲杯四强，晋级世青赛' },
      { min: 58, tier: 3, label: '八强', detail: '闯入八强，距世青赛只差一步。', headline: 'U20 国青止步亚洲杯八强，虽败犹荣' },
      { min: 50, tier: 2, label: '小组出线', detail: '小组出线，淘汰赛首轮出局。', headline: 'U20 国青小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛未能出线，继续交学费。', headline: 'U20 国青亚洲杯小组出局，青训欠账仍在' }
    ],
    u23: [
      { min: 76, tier: 6, label: '冠军', detail: 'U23 国奥登顶亚洲，创造队史。', headline: '黄金一代！U23 国奥夺得亚洲冠军' },
      { min: 70, tier: 5, label: '亚军', detail: '决赛惜败，但已拿到奥运/世界大赛资格。', headline: 'U23 国奥闯入决赛，创造队史最佳战绩' },
      { min: 64, tier: 4, label: '四强（晋级奥运/创造历史）', detail: '闯入四强，拿到奥运或世界大赛入场券。', headline: '突破！U23 国奥闯入亚洲杯四强' },
      { min: 57, tier: 3, label: '八强', detail: '闯入八强，距亚洲顶级还差一步。', headline: 'U23 国奥止步八强，比赛内容获肯定' },
      { min: 49, tier: 2, label: '小组出线', detail: '小组出线，淘汰赛首轮出局。', headline: 'U23 国奥小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛出局，与亚洲强队差距明显。', headline: 'U23 国奥小组出局，奥运梦碎' }
    ],
    asian_cup: [
      { min: 84, tier: 6, label: '冠军', detail: '中国男足登顶亚洲杯，创造历史。', headline: '亚洲之巅！中国男足夺得亚洲杯冠军' },
      { min: 78, tier: 5, label: '亚军', detail: '决赛惜败，但已创造队史最佳战绩之一。', headline: '中国男足闯入亚洲杯决赛，收获亚军' },
      { min: 72, tier: 4, label: '四强', detail: '闯入四强，追平队史亚洲杯最佳战绩。', headline: '中国男足闯入亚洲杯四强，举国沸腾' },
      { min: 66, tier: 3, label: '八强', detail: '闯入八强，完成赛前目标。', headline: '中国男足晋级亚洲杯八强，完成既定目标' },
      { min: 61, tier: 2, label: '16 强', detail: '小组出线，淘汰赛首轮出局。', headline: '中国男足亚洲杯小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛未能出线，舆论再度失望。', headline: '中国男足亚洲杯小组出局，舆论哗然' }
    ],
    women_afc: [
      { min: 82, tier: 6, label: '冠军', detail: '女足重夺亚洲杯冠军，铿锵玫瑰再度绽放。', headline: '铿锵玫瑰！中国女足重夺亚洲杯冠军' },
      { min: 76, tier: 5, label: '亚军', detail: '闯入决赛，收获亚军。', headline: '中国女足闯入亚洲杯决赛，收获亚军' },
      { min: 67, tier: 4, label: '四强', detail: '闯入四强，完成新老交替的关键一步。', headline: '中国女足晋级亚洲杯四强' },
      { min: 55, tier: 3, label: '八强', detail: '止步八强，整体表现中规中矩。', headline: '中国女足止步亚洲杯八强，重建仍在路上' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛出局，女足陷入低谷。', headline: '中国女足亚洲杯小组出局，警钟敲响' }
    ],
    women_wc: [
      { min: 86, tier: 6, label: '冠军', detail: '中国女足夺得世界杯冠军，创造历史。', headline: '世界之巅！中国女足夺得世界杯冠军' },
      { min: 80, tier: 5, label: '亚军', detail: '闯入世界杯决赛，收获亚军。', headline: '中国女足闯入世界杯决赛，创造历史' },
      { min: 74, tier: 4, label: '四强', detail: '闯入世界杯四强，追平历史最佳。', headline: '中国女足闯入世界杯四强！' },
      { min: 66, tier: 3, label: '八强', detail: '闯入世界杯八强，表现赢得尊重。', headline: '中国女足晋级世界杯八强' },
      { min: 59, tier: 2, label: '小组出线', detail: '小组出线，淘汰赛首轮出局。', headline: '中国女足世界杯小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '世界杯小组出局，差距明显。', headline: '中国女足世界杯小组出局，重建路长' }
    ],
    women_oly: [
      { min: 80, tier: 6, label: '冠军（晋级奥运）', detail: '女足登顶亚洲区预选赛，强势晋级奥运。', headline: '中国女足强势晋级奥运会' },
      { min: 74, tier: 5, label: '亚军（晋级奥运）', detail: '闯入决赛，拿到奥运资格。', headline: '中国女足闯入奥预赛决赛，晋级奥运' },
      { min: 68, tier: 4, label: '四强（晋级奥运）', detail: '闯入四强，拿到奥运入场券。', headline: '中国女足晋级奥运会！' },
      { min: 60, tier: 3, label: '八强', detail: '止步八强，无缘奥运。', headline: '中国女足止步奥预赛八强，无缘奥运' },
      { min: -99, tier: 1, label: '预选赛出局', detail: '预选赛阶段出局，女足面临重建。', headline: '中国女足奥预赛出局，重建迫在眉睫' }
    ],
    u15: [
      { min: 62, tier: 6, label: '冠军', detail: 'U15 国少夺得东亚足联 U15 锦标赛冠军，少年们踢出了自信。', headline: '冠军！U15 国少登顶东亚足联 U15 锦标赛' },
      { min: 56, tier: 5, label: '亚军', detail: 'U15 国少闯入决赛，收获亚军。', headline: 'U15 国少闯入东亚 U15 锦标赛决赛' },
      { min: 51, tier: 4, label: '四强', detail: 'U15 国少闯入四强，在亚洲同龄强队面前不落下风。', headline: 'U15 国少晋级东亚 U15 锦标赛四强' },
      { min: 46, tier: 3, label: '小组第二', detail: 'U15 国少小组第二出线，积累了宝贵国际比赛经验。', headline: 'U15 国少东亚 U15 锦标赛小组出线' },
      { min: 40, tier: 2, label: '小组第三', detail: 'U15 国少拿到一场胜利，完成了阶段性练兵。', headline: 'U15 国少东亚 U15 锦标赛收获一胜' },
      { min: -99, tier: 1, label: '小组出局', detail: 'U15 国少未能从小组突围，差距仍在积累。', headline: 'U15 国少东亚 U15 锦标赛小组出局' }
    ],
    u17_wc: [
      { min: 76, tier: 6, label: '冠军', detail: 'U17 国少夺得 FIFA U17 世界杯冠军，创造中国足球历史。', headline: '世界冠军！U17 国少捧起世界杯' },
      { min: 70, tier: 5, label: '亚军', detail: 'U17 国少闯入 U17 世界杯决赛，收获亚军。', headline: 'U17 国少闯入 U17 世界杯决赛' },
      { min: 64, tier: 4, label: '四强', detail: 'U17 国少杀入 U17 世界杯四强，震惊世界足坛。', headline: '奇迹！U17 国少闯入 U17 世界杯四强' },
      { min: 57, tier: 3, label: '八强', detail: 'U17 国少闯入 U17 世界杯八强，踢出了自己的风格。', headline: 'U17 国少晋级 U17 世界杯八强' },
      { min: 50, tier: 2, label: '小组出线 / 16 强', detail: 'U17 国少从小组突围，淘汰赛继续积累经验。', headline: 'U17 国少 U17 世界杯小组出线' },
      { min: -99, tier: 1, label: '小组出局', detail: 'U17 国少站上了世界杯舞台，但小组赛三战未能突围。', headline: 'U17 国少 U17 世界杯小组出局' }
    ],
    u20_wc: [
      { min: 78, tier: 6, label: '冠军', detail: 'U20 国青夺得 FIFA U20 世界杯冠军，中国足球迎来黄金一代。', headline: '世界冠军！U20 国青捧起世青赛奖杯' },
      { min: 72, tier: 5, label: '亚军', detail: 'U20 国青闯入 U20 世界杯决赛，收获亚军。', headline: 'U20 国青闯入世青赛决赛' },
      { min: 66, tier: 4, label: '四强', detail: 'U20 国青杀入 U20 世界杯四强，让世界记住中国足球。', headline: '历史性突破！U20 国青闯入世青赛四强' },
      { min: 58, tier: 3, label: '八强', detail: 'U20 国青闯入 U20 世界杯八强，表现赢得尊重。', headline: 'U20 国青晋级世青赛八强' },
      { min: 51, tier: 2, label: '小组出线 / 16 强', detail: 'U20 国青小组出线，完成世青赛淘汰赛亮相。', headline: 'U20 国青世青赛小组出线' },
      { min: -99, tier: 1, label: '小组出局', detail: 'U20 国青登上世青赛舞台，但未能从小组突围。', headline: 'U20 国青世青赛小组出局' }
    ],
    u17_wwc: [
      { min: 82, tier: 6, label: '冠军', detail: 'U17 女足夺得 FIFA U17 女足世界杯冠军，铿锵小玫瑰绽放世界。', headline: '世界冠军！U17 女足捧起世界杯' },
      { min: 76, tier: 5, label: '亚军', detail: 'U17 女足闯入 U17 女足世界杯决赛，收获亚军。', headline: 'U17 女足闯入 U17 女足世界杯决赛' },
      { min: 70, tier: 4, label: '四强', detail: 'U17 女足杀入 U17 女足世界杯四强。', headline: 'U17 女足闯入 U17 女足世界杯四强' },
      { min: 63, tier: 3, label: '八强', detail: 'U17 女足晋级 U17 女足世界杯八强。', headline: 'U17 女足晋级 U17 女足世界杯八强' },
      { min: 54, tier: 2, label: '小组出线', detail: 'U17 女足从世界杯小组突围。', headline: 'U17 女足 U17 世界杯小组出线' },
      { min: -99, tier: 1, label: '小组出局', detail: 'U17 女足站上世界杯舞台，小组赛未能出线。', headline: 'U17 女足 U17 世界杯小组出局' }
    ],
    u20_wwc: [
      { min: 84, tier: 6, label: '冠军', detail: 'U20 女足夺得 FIFA U20 女足世界杯冠军，创造历史。', headline: '世界冠军！U20 女足捧起世青赛奖杯' },
      { min: 78, tier: 5, label: '亚军', detail: 'U20 女足闯入 U20 女足世界杯决赛，收获亚军。', headline: 'U20 女足闯入 U20 女足世界杯决赛' },
      { min: 72, tier: 4, label: '四强', detail: 'U20 女足杀入 U20 女足世界杯四强。', headline: 'U20 女足闯入 U20 女足世界杯四强' },
      { min: 64, tier: 3, label: '八强', detail: 'U20 女足晋级 U20 女足世界杯八强。', headline: 'U20 女足晋级 U20 女足世界杯八强' },
      { min: 55, tier: 2, label: '小组出线', detail: 'U20 女足从世界杯小组突围。', headline: 'U20 女足 U20 世界杯小组出线' },
      { min: -99, tier: 1, label: '小组出局', detail: 'U20 女足小组赛未能出线，继续积累经验。', headline: 'U20 女足 U20 世界杯小组出局' }
    ],
    cyfl: [
      { min: 74, tier: 6, label: 'U17 组冠军', detail: '中国青少年足球联赛（中青赛）收官，青训梯队登顶 U17 组，U15/U13 组同样表现亮眼。', headline: '中青赛落幕：青训梯队登顶 U17 组冠军' },
      { min: 68, tier: 5, label: 'U17 组亚军', detail: '中青赛 U17 组决赛惜败，收获亚军。', headline: '中青赛 U17 组：青训梯队闯入决赛' },
      { min: 61, tier: 4, label: 'U17 组四强', detail: '中青赛 U17 组闯入四强，多支青训梯队集体进步。', headline: '中青赛 U17 组四强出炉：青训梯队入围' },
      { min: 54, tier: 3, label: 'U17 组八强', detail: '中青赛 U17 组闯入八强，年轻球员得到充分锻炼。', headline: '中青赛 U17 组：青训梯队晋级八强' },
      { min: 46, tier: 2, label: 'U15/U17 组小组出线', detail: '中青赛小组赛突围，年轻球员在实战中成长。', headline: '中青赛：青训梯队从小组赛突围' },
      { min: -99, tier: 1, label: '小组赛折戟', detail: '中青赛小组赛未能突围，青训仍要继续打磨。', headline: '中青赛小组赛落幕：青训梯队未能突围' }
    ],
    weifang: [
      { min: 68, tier: 6, label: '冠军', detail: '潍坊杯 U19 国际青年足球邀请赛，中国青年队主场夺冠。', headline: '潍坊杯：中国青年队夺冠' },
      { min: 62, tier: 5, label: '亚军', detail: '潍坊杯 U19，中国青年队闯入决赛收获亚军。', headline: '潍坊杯：中国青年队闯入决赛' },
      { min: 56, tier: 4, label: '四强', detail: '潍坊杯 U19，中国青年队闯入四强。', headline: '潍坊杯：中国青年队晋级四强' },
      { min: 50, tier: 3, label: '八强', detail: '潍坊杯 U19，中国青年队闯入八强，与欧美青年队交手收获颇丰。', headline: '潍坊杯：中国青年队晋级八强' },
      { min: 44, tier: 2, label: '小组出线', detail: '潍坊杯 U19，中国青年队小组出线。', headline: '潍坊杯：中国青年队小组出线' },
      { min: -99, tier: 1, label: '小组出局', detail: '潍坊杯 U19，中国青年队小组赛未能出线。', headline: '潍坊杯：中国青年队小组出局' }
    ],
    panda: [
      { min: 64, tier: 6, label: '冠军', detail: '熊猫杯国际青年足球锦标赛，中国 U22 力压韩国、乌兹别克斯坦与越南夺冠。', headline: '熊猫杯：中国 U22 夺冠' },
      { min: 58, tier: 5, label: '亚军', detail: '熊猫杯 U22，中国 U22 获得亚军。', headline: '熊猫杯：中国 U22 收获亚军' },
      { min: 53, tier: 4, label: '季军', detail: '熊猫杯 U22，中国 U22 获得季军。', headline: '熊猫杯：中国 U22 获得季军' },
      { min: 48, tier: 2, label: '第四名', detail: '熊猫杯 U22，中国 U22 获得第四名，练兵价值不小。', headline: '熊猫杯：中国 U22 获得第四名' },
      { min: -99, tier: 1, label: '第四名', detail: '熊猫杯 U22，中国 U22 在与亚洲同龄队交手中继续积累经验。', headline: '熊猫杯：中国 U22 第四名' }
    ],
    wc_finals: [
      { min: 86, tier: 6, label: '冠军', detail: '中国男足夺得世界杯冠军，童话照进现实。', headline: '世界冠军！中国男足捧起大力神杯' },
      { min: 80, tier: 5, label: '亚军', detail: '闯入世界杯决赛，收获亚军。', headline: '中国男足闯入世界杯决赛，创造历史' },
      { min: 74, tier: 4, label: '四强', detail: '闯入世界杯四强，创造亚洲足球历史。', headline: '奇迹！中国男足闯入世界杯四强' },
      { min: 68, tier: 3, label: '八强', detail: '闯入世界杯八强，举国欢庆。', headline: '中国男足晋级世界杯八强！' },
      { min: 62, tier: 2, label: '小组出线', detail: '世界杯小组出线，淘汰赛首轮出局。', headline: '中国男足世界杯小组出线，创造历史' },
      { min: -99, tier: 1, label: '小组出局', detail: '世界杯小组出局，但站上正赛已是突破。', headline: '中国男足世界杯小组出局，三场过后看清差距' }
    ]
  };

  const FX_BY_KIND = {
    friendly: [null,
      { mediaSelf: -2, fanTrust: -1.5, political: -0.5 },
      { mediaSelf: -1, fanTrust: -0.5 },
      { mediaSelf: 0.5, fanTrust: 0.5 },
      { mediaSelf: 1.5, fanTrust: 1.2, political: 0.5 },
      { mediaSelf: 2.5, fanTrust: 1.8, political: 1 },
      { mediaSelf: 3.5, fanTrust: 2.5, political: 1.5 }
    ],
    asian_cup: [null,
      { mediaSelf: -4.5, fanTrust: -3.5, mediaOfficial: -2, political: -2.5 },
      { mediaSelf: 0.5, fanTrust: 0.5, political: 0.5 },
      { mediaSelf: 2.5, fanTrust: 2.5, mediaOfficial: 1.2, political: 1.5, seniorStrength: 0.2 },
      { mediaSelf: 4.5, fanTrust: 4.5, mediaOfficial: 2.5, political: 3, seniorStrength: 0.35 },
      { mediaSelf: 7.5, fanTrust: 7, mediaOfficial: 4.5, political: 5.5, seniorStrength: 0.55 },
      { mediaSelf: 11, fanTrust: 10, mediaOfficial: 7, political: 8.5, seniorStrength: 0.8 }
    ],
    wcq_r36_pass: [null, null, { mediaSelf: 1.2, fanTrust: 1.2, political: 0.6 }, null, null, null, null],
    wcq_r36_out: [null, { mediaSelf: -6, fanTrust: -5, mediaOfficial: -2.5, political: -4, seniorStrength: -0.2 }, null, null, null, null, null],
    wcq_r18_half: [null, { mediaSelf: -2, fanTrust: -1.5, political: -1 }, { mediaSelf: 1, fanTrust: 1, political: 0.5 }, null, null, null, null],
    wcq_r18_direct: [null, null, null, null, null, null, { fanTrust: 12, mediaSelf: 12, mediaOfficial: 8, political: 10, seniorStrength: 0.8 }],
    wcq_r18_r4: [null, null, null, { fanTrust: 3, mediaSelf: 3, mediaOfficial: 1.5, political: 2.5 }, { fanTrust: 5.5, mediaSelf: 5.5, mediaOfficial: 3, political: 4.5 }, null, null],
    wcq_r18_out: [null, { fanTrust: -5, mediaSelf: -6, mediaOfficial: -2.5, political: -4, seniorStrength: -0.2 }, null, null, null, null, null],
    wcq_r4_qualify: [null, null, null, null, null, null, { fanTrust: 12, mediaSelf: 12, mediaOfficial: 8, political: 10, seniorStrength: 0.5 }],
    wcq_r4_playoff: [null, null, null, { fanTrust: 3.5, mediaSelf: 3, mediaOfficial: 1.5, political: 2.5 }, null, null, null],
    wcq_r4_out: [null, { fanTrust: -4, mediaSelf: -5, mediaOfficial: -2, political: -3.5 }, null, null, null, null, null],
    wcq_playoff_qualify: [null, null, null, null, null, null, { fanTrust: 13, mediaSelf: 13, mediaOfficial: 8, political: 11, seniorStrength: 0.5 }],
    wcq_playoff_out: [null, { fanTrust: -2, mediaSelf: -3.5, mediaOfficial: -1.5, political: -2 }, null, null, null, null, null],
    wc_finals: [null,
      { fanTrust: -2, mediaSelf: -3, mediaOfficial: -1, political: -1 },
      { fanTrust: 5, mediaSelf: 5, mediaOfficial: 4, political: 4, seniorStrength: 0.2 },
      { fanTrust: 7.5, mediaSelf: 7.5, mediaOfficial: 5, political: 5.5, seniorStrength: 0.4 },
      { fanTrust: 12, mediaSelf: 12, mediaOfficial: 8, political: 8.5, seniorStrength: 0.8 },
      { fanTrust: 15, mediaSelf: 15, mediaOfficial: 10, political: 12, seniorStrength: 1.0 },
      { fanTrust: 20, mediaSelf: 20, mediaOfficial: 15, political: 15, seniorStrength: 1.5 }
    ],
    u17: [null,
      { mediaSelf: -1.5, fanTrust: -0.5 },
      { mediaSelf: 1, youthQuality: 0.1 },
      { mediaSelf: 2, fanTrust: 1, youthStrength: 0.2, youthQuality: 0.2 },
      { mediaSelf: 4, fanTrust: 2, political: 1.5, youthStrength: 0.5, youthQuality: 0.3, youthPop: 0.1 },
      { mediaSelf: 5.5, fanTrust: 3, political: 2.5, youthStrength: 0.7, youthQuality: 0.4, youthPop: 0.1 },
      { mediaSelf: 7.5, fanTrust: 5, political: 4, youthStrength: 1.0, youthQuality: 0.5, youthPop: 0.2 }
    ],
    u20: [null,
      { mediaSelf: -1.8, fanTrust: -0.6 },
      { mediaSelf: 1.2, youthQuality: 0.1 },
      { mediaSelf: 2.5, fanTrust: 1.2, youthStrength: 0.25, youthQuality: 0.2 },
      { mediaSelf: 4.5, fanTrust: 2.2, political: 1.8, youthStrength: 0.55, youthQuality: 0.3, youthPop: 0.1 },
      { mediaSelf: 6, fanTrust: 3.2, political: 2.8, youthStrength: 0.8, youthQuality: 0.4, youthPop: 0.1 },
      { mediaSelf: 8.5, fanTrust: 5.5, political: 4.5, youthStrength: 1.1, youthQuality: 0.5, youthPop: 0.2 }
    ],
    u23: [null,
      { mediaSelf: -2, fanTrust: -0.8 },
      { mediaSelf: 1.2, youthQuality: 0.1 },
      { mediaSelf: 2.5, fanTrust: 1.2, youthStrength: 0.25, youthQuality: 0.2 },
      { mediaSelf: 5, fanTrust: 2.5, political: 2, youthStrength: 0.6, youthQuality: 0.3, youthPop: 0.1 },
      { mediaSelf: 6.5, fanTrust: 3.5, political: 3.2, youthStrength: 0.85, youthQuality: 0.4, youthPop: 0.1 },
      { mediaSelf: 9, fanTrust: 6, political: 5, youthStrength: 1.2, youthQuality: 0.5, youthPop: 0.2 }
    ],
    women_asia: [null,
      { mediaSelf: -2.5, fanTrust: -2, mediaOfficial: -1.5, political: -1.5, womenStrength: -0.15 },
      { mediaSelf: 0.8, fanTrust: 0.8 },
      { mediaSelf: 1.5, fanTrust: 1.5, mediaOfficial: 1, political: 1, womenStrength: 0.1 },
      { mediaSelf: 4, fanTrust: 3.5, mediaOfficial: 3, political: 3, womenStrength: 0.35 },
      { mediaSelf: 6, fanTrust: 5.5, mediaOfficial: 4.5, political: 4.5, womenStrength: 0.55 },
      { mediaSelf: 9, fanTrust: 8, mediaOfficial: 6.5, political: 7, womenStrength: 0.8 }
    ],
    women_wc: [null,
      { mediaSelf: -2.5, fanTrust: -2, mediaOfficial: -1, political: -1 },
      { mediaSelf: 2.5, fanTrust: 2.5, mediaOfficial: 2, political: 2, womenStrength: 0.15 },
      { mediaSelf: 4.5, fanTrust: 4, mediaOfficial: 3.5, political: 3.5, womenStrength: 0.35 },
      { mediaSelf: 7, fanTrust: 6, mediaOfficial: 5, political: 5.5, womenStrength: 0.55 },
      { mediaSelf: 10, fanTrust: 8.5, mediaOfficial: 7, political: 8, womenStrength: 0.8 },
      { mediaSelf: 14, fanTrust: 12, mediaOfficial: 10, political: 11, womenStrength: 1.2 }
    ],
    women_oly: [null,
      { mediaSelf: -2, fanTrust: -1.5, mediaOfficial: -0.5 },
      { mediaSelf: 1, fanTrust: 1 },
      { mediaSelf: 2, fanTrust: 1.5, womenStrength: 0.2 },
      { mediaSelf: 4, fanTrust: 3.5, mediaOfficial: 2.5, political: 3, womenStrength: 0.5 },
      { mediaSelf: 5.5, fanTrust: 4.5, mediaOfficial: 3.5, political: 4, womenStrength: 0.7 },
      { mediaSelf: 7.5, fanTrust: 6, mediaOfficial: 5.5, political: 6, womenStrength: 1.0 }
    ],
    u15: [null,
      { mediaSelf: -1, fanTrust: -0.4 },
      { mediaSelf: 0.6, youthQuality: 0.08 },
      { mediaSelf: 1.2, youthQuality: 0.15, youthPop: 0.05 },
      { mediaSelf: 2, fanTrust: 0.8, youthQuality: 0.25, youthStrength: 0.15 },
      { mediaSelf: 3, fanTrust: 1.2, youthQuality: 0.35, youthStrength: 0.25, political: 0.8 },
      { mediaSelf: 4.2, fanTrust: 2, youthQuality: 0.5, youthStrength: 0.35, political: 1.5 }
    ],
    u17_wc: [null,
      { mediaSelf: -2, fanTrust: -1, youthQuality: -0.1 },
      { mediaSelf: 1.5, fanTrust: 1, youthQuality: 0.15 },
      { mediaSelf: 3, fanTrust: 2.2, youthStrength: 0.25, youthQuality: 0.25, political: 1.2 },
      { mediaSelf: 5, fanTrust: 3.5, youthStrength: 0.4, youthQuality: 0.35, political: 2.2, youthPop: 0.1 },
      { mediaSelf: 7, fanTrust: 5, youthStrength: 0.55, youthQuality: 0.45, political: 3.2, youthPop: 0.15 },
      { mediaSelf: 10, fanTrust: 7.5, youthStrength: 0.8, youthQuality: 0.6, political: 5, youthPop: 0.25 }
    ],
    u20_wc: [null,
      { mediaSelf: -2, fanTrust: -1, youthQuality: -0.1 },
      { mediaSelf: 1.6, fanTrust: 1.1, youthQuality: 0.15 },
      { mediaSelf: 3.2, fanTrust: 2.4, youthStrength: 0.28, youthQuality: 0.26, political: 1.3 },
      { mediaSelf: 5.5, fanTrust: 3.8, youthStrength: 0.44, youthQuality: 0.38, political: 2.4, youthPop: 0.1 },
      { mediaSelf: 7.5, fanTrust: 5.5, youthStrength: 0.6, youthQuality: 0.48, political: 3.5, youthPop: 0.15 },
      { mediaSelf: 11, fanTrust: 8, youthStrength: 0.85, youthQuality: 0.65, political: 5.5, youthPop: 0.25 }
    ],
    u17_wwc: [null,
      { mediaSelf: -1.5, fanTrust: -0.8 },
      { mediaSelf: 1.2, fanTrust: 0.8, womenStrength: 0.1 },
      { mediaSelf: 2.2, fanTrust: 1.5, womenStrength: 0.15, youthQuality: 0.1 },
      { mediaSelf: 3.8, fanTrust: 2.8, womenStrength: 0.25, youthQuality: 0.18, political: 1.4 },
      { mediaSelf: 5.5, fanTrust: 4, womenStrength: 0.35, youthQuality: 0.24, political: 2.4 },
      { mediaSelf: 8, fanTrust: 6, womenStrength: 0.5, youthQuality: 0.32, political: 3.8 }
    ],
    u20_wwc: [null,
      { mediaSelf: -1.8, fanTrust: -0.9 },
      { mediaSelf: 1.4, fanTrust: 1, womenStrength: 0.1 },
      { mediaSelf: 2.6, fanTrust: 1.8, womenStrength: 0.16, youthQuality: 0.1 },
      { mediaSelf: 4.2, fanTrust: 3, womenStrength: 0.28, youthQuality: 0.2, political: 1.6 },
      { mediaSelf: 6, fanTrust: 4.5, womenStrength: 0.4, youthQuality: 0.26, political: 2.8 },
      { mediaSelf: 9, fanTrust: 6.8, womenStrength: 0.55, youthQuality: 0.34, political: 4.2 }
    ],
    cyfl: [null,
      { mediaSelf: -0.8, youthQuality: -0.08 },
      { mediaSelf: 0.5, youthQuality: 0.08 },
      { mediaSelf: 1, youthQuality: 0.15, youthStrength: 0.1 },
      { mediaSelf: 2, fanTrust: 0.8, youthQuality: 0.25, youthStrength: 0.18, campusCoverage: 0.5, youthPop: 0.1 },
      { mediaSelf: 3.2, fanTrust: 1.4, youthQuality: 0.36, youthStrength: 0.26, youthPop: 0.15, political: 0.8 },
      { mediaSelf: 4.5, fanTrust: 2.2, youthQuality: 0.5, youthStrength: 0.35, youthPop: 0.2, political: 1.5, campusCoverage: 1 }
    ],
    weifang: [null,
      { mediaSelf: -0.6 },
      { mediaSelf: 0.5, youthQuality: 0.06 },
      { mediaSelf: 1, youthQuality: 0.12, youthStrength: 0.1 },
      { mediaSelf: 1.8, fanTrust: 0.6, youthQuality: 0.22, youthStrength: 0.16, coachQuality: 0.2 },
      { mediaSelf: 2.8, fanTrust: 1.2, youthQuality: 0.32, youthStrength: 0.24, coachQuality: 0.3 },
      { mediaSelf: 4, fanTrust: 1.8, youthQuality: 0.45, youthStrength: 0.32, coachQuality: 0.4, political: 1 }
    ],
    panda: [null,
      { mediaSelf: -1, fanTrust: -0.4 },
      { mediaSelf: 0.6, youthStrength: 0.08 },
      { mediaSelf: 1.2, fanTrust: 0.6, youthStrength: 0.12 },
      { mediaSelf: 2, fanTrust: 1.2, youthStrength: 0.2, political: 0.6 },
      { mediaSelf: 3, fanTrust: 1.8, youthStrength: 0.28, political: 1.2 },
      { mediaSelf: 4.2, fanTrust: 2.6, youthStrength: 0.38, political: 2 }
    ]
  };

  function applyCompFlags(s, cfg) {
    const code = cfg.code || '', tier = cfg.tier;
    if (code === 'asian_cup') {
      const v = tier >= 4 ? 4 : tier === 3 ? 2 : tier === 2 ? 1 : 0;
      s.flags.asianCupBest = Math.max(s.flags.asianCupBest || 0, v);
    }
    if ((code === 'u17_afc' || code === 'u20_afc' || code === 'u23_afc' || code === 'u23_asian') && tier >= 4) {
      s.flags.youthWorldCount = (s.flags.youthWorldCount || 0) + 1;
    }
    if (code === 'u17_wc' || code === 'u20_wc' || code === 'u17_wwc' || code === 'u20_wwc') {
      s.flags.youthNtWorldCount = (s.flags.youthNtWorldCount || 0) + 1;
    }
    if (code === 'women_wc') s.flags.womenWorldCupBest = Math.max(s.flags.womenWorldCupBest || 0, tier);
    if (code === 'women_afc') s.flags.womenAsiaBest = Math.max(s.flags.womenAsiaBest || 0, tier);
  }

  function recordComp(s, cfg) {
    const base = (FX_BY_KIND[cfg.kind] && FX_BY_KIND[cfg.kind][cfg.tier]) || {};
    const fx = clone(base);
    if (cfg.extraFx) Object.keys(cfg.extraFx).forEach(function (k) { fx[k] = round2((fx[k] || 0) + cfg.extraFx[k]); });
    applyRawEffects(s, fx);
    applyCompFlags(s, cfg);
    let tactic = null;
    if (['senior', 'u15', 'u17', 'u19', 'u20', 'u22', 'u23'].indexOf(cfg.team) >= 0 && s.tactics && s.youth) {
      const ti = getTacticInfo(s, cfg.team);
      tactic = { style: ti.style, name: ti.styleName, bonus: ti.bonus };
    }
    const res = {
      id: (s.national.results.length + 1), turn: s.turn, year: 2026 + Math.floor(s.turn / 2), half: s.turn % 2,
      code: cfg.code || '', kind: cfg.kind || '', team: cfg.team, name: cfg.name, label: cfg.label, tier: cfg.tier,
      score: cfg.score == null ? null : round1(cfg.score), detail: cfg.detail || '暂无详细战报',
      headline: cfg.headline || (cfg.name + '：' + cfg.label),
      tone: cfg.tone || (cfg.tier >= 4 ? 'pos' : (cfg.tier === 1 ? 'neg' : 'neu')),
      tactic: tactic, fx: fx
    };
    if (typeof cfg.after === 'function') cfg.after(res);
    s.national.results.unshift(res);
    if (s.national.results.length > 60) s.national.results.length = 60;
    addNews(s, { source: 'match', title: res.headline, summary: res.detail + '（' + cfg.name + '：' + cfg.label + '）', tone: res.tone, tag: '国家队' });
    return res;
  }

  function runCup(s, cfg, tiers, bonus) {
    const strength = getTeamStrength(s, cfg.team);
    const score = strength + (bonus || 0) + randInt(s, -6, 6);
    let chosen = tiers[tiers.length - 1];
    for (let i = 0; i < tiers.length; i++) { if (score >= tiers[i].min) { chosen = tiers[i]; break; } }
    return recordComp(s, { code: cfg.code, kind: cfg.kind, team: cfg.team, name: cfg.name, label: chosen.label, tier: chosen.tier, score: score, detail: chosen.detail, headline: chosen.headline, after: cfg.after });
  }

  function runFriendly(s, cfg) {
    const team = cfg.team || 'senior';
    const strength = getTeamStrength(s, team);
    const perf = strength + randInt(s, -8, 8);
    const diff = perf - strength;
    let tier, label, detail;
    if (diff >= 4) { tier = 4; label = '取胜，表现获认可'; detail = '热身赛取得积极结果，球队磨合有所进步。'; }
    else if (diff >= -3) { tier = 3; label = '达到练兵目的'; detail = '结果平稳，教练组考察了新人，也暴露出一些配合问题。'; }
    else if (diff >= -7) { tier = 2; label = '一平一负，暴露问题'; detail = '比赛内容一般，舆论对用人和战术提出质疑。'; }
    else { tier = 1; label = '失利，舆论不满'; detail = '热身赛表现低迷，球队承受不小压力。'; }
    return recordComp(s, { code: 'friendly', kind: 'friendly', team: team, name: cfg.name, label: label, tier: tier, score: perf, detail: detail });
  }

  function wcqQualify(s, w, via) {
    w.stage = 'qualified'; w.qualified = true; w.via = via;
    if (w.cycle === 2030) s.flags.wc2030 = true; else if (w.cycle === 2034) s.flags.wc2034 = true;
    if (!s.flags.wcQualified) s.flags.wcQualified = {};
    s.flags.wcQualified[w.cycle] = true;
  }

  function simR36(s, w) {
    const score = getTeamStrength(s, 'senior') + randInt(s, -3, 3);
    if (score >= 48) {
      w.r36Passed = true; w.stage = 'r18'; w.exitAt = null;
      return recordComp(s, { code: 'wcq_r36', kind: 'wcq_r36_pass', team: 'senior', name: w.cycle + '世预赛36强赛', label: '晋级18强赛', tier: 2, score: score, detail: '两回合总比分过关，国足进入18强赛。', headline: '国足晋级' + w.cycle + '世预赛18强赛，硬仗才刚刚开始' });
    }
    w.r36Passed = false; w.stage = 'eliminated'; w.exitAt = 'r36';
    return recordComp(s, { code: 'wcq_r36', kind: 'wcq_r36_out', team: 'senior', name: w.cycle + '世预赛36强赛', label: '爆冷出局', tier: 1, score: score, detail: '面对亚洲二三档对手未能过关，提前告别世界杯。', headline: '重磅：国足36强赛爆冷出局，无缘' + w.cycle + '世界杯', tone: 'neg' });
  }
  function simR18Start(s, w) {
    const total = clamp(Math.round(2 + (getTeamStrength(s, 'senior') - 56) * 0.55 + randInt(s, -2, 3)), 0, 22);
    const half1 = clamp(Math.round(total * 0.45 + randInt(s, -1, 1)), 0, 12);
    w.r18Total = total; w.stage = 'r18'; w.points = half1;
    const promising = half1 >= 5;
    return recordComp(s, { code: 'wcq_r18', kind: 'wcq_r18_half', team: 'senior', name: w.cycle + '世预赛18强赛（半程）', label: '半程 ' + half1 + ' 分', tier: promising ? 2 : 1, score: getTeamStrength(s, 'senior'), detail: promising ? '半程战罢，国足仍保留出线希望，下半程每场都是决战。' : '半程积分落后，出线只剩理论可能。', headline: promising ? '18强赛半程：国足积 ' + half1 + ' 分，保留出线希望' : '18强赛半程：国足仅积 ' + half1 + ' 分，出线告急' });
  }
  function simR18Finish(s, w) {
    const total = w.r18Total || 0; w.points = total;
    if (total >= 14) {
      wcqQualify(s, w, 'r18');
      return recordComp(s, { code: 'wcq_r18', kind: 'wcq_r18_direct', team: 'senior', name: w.cycle + '世预赛18强赛', label: '小组前二（' + total + '分），直通世界杯', tier: 6, score: getTeamStrength(s, 'senior'), detail: '18强赛战罢，国足排名小组前二，直通世界杯正赛！', headline: '圆梦！国足直通' + w.cycle + '世界杯', after: function () { } });
    }
    if (total >= 8) {
      w.stage = 'r4';
      const tier = total >= 11 ? 4 : 3;
      return recordComp(s, { code: 'wcq_r18', kind: 'wcq_r18_r4', team: 'senior', name: w.cycle + '世预赛18强赛', label: '小组第3/4名（' + total + '分），晋级第四阶段', tier: tier, score: getTeamStrength(s, 'senior'), detail: '国足拿到小组第3/4名，进入世预赛第四阶段，仍有晋级世界杯的希望。', headline: '还有机会！国足晋级世预赛第四阶段' });
    }
    w.stage = 'eliminated'; w.exitAt = 'r18';
    return recordComp(s, { code: 'wcq_r18', kind: 'wcq_r18_out', team: 'senior', name: w.cycle + '世预赛18强赛', label: '小组出局（' + total + '分）', tier: 1, score: getTeamStrength(s, 'senior'), detail: '18强赛战罢，国足排名小组后两位，无缘' + w.cycle + '世界杯。', headline: '18强赛出局！国足再次无缘世界杯', tone: 'neg' });
  }
  function simR4(s, w) {
    const score = getTeamStrength(s, 'senior') + randInt(s, -3, 4);
    if (score >= 73) {
      wcqQualify(s, w, 'r4');
      return recordComp(s, { code: 'wcq_r4', kind: 'wcq_r4_qualify', team: 'senior', name: w.cycle + '世预赛第四阶段', label: '突围成功，晋级世界杯', tier: 6, score: score, detail: '第四阶段小组头名，国足拿到世界杯入场券！', headline: '从第四阶段杀出！国足晋级' + w.cycle + '世界杯' });
    }
    if (score >= 67) {
      w.stage = 'playoff';
      return recordComp(s, { code: 'wcq_r4', kind: 'wcq_r4_playoff', team: 'senior', name: w.cycle + '世预赛第四阶段', label: '小组第二，晋级洲际附加赛', tier: 3, score: score, detail: '第四阶段拿到小组第二，国足进入洲际附加赛，继续为世界杯席位而战。', headline: '最后一搏！国足晋级世预赛洲际附加赛' });
    }
    w.stage = 'eliminated'; w.exitAt = 'r4';
    return recordComp(s, { code: 'wcq_r4', kind: 'wcq_r4_out', team: 'senior', name: w.cycle + '世预赛第四阶段', label: '小组第三，遗憾出局', tier: 1, score: score, detail: '第四阶段未能突围，国足止步于世界杯大门之外。', headline: '遗憾！国足止步世预赛第四阶段', tone: 'neg' });
  }
  function simPlayoff(s, w) {
    const score = getTeamStrength(s, 'senior') + randInt(s, -4, 5);
    if (score >= 71) {
      wcqQualify(s, w, 'playoff');
      return recordComp(s, { code: 'wcq_playoff', kind: 'wcq_playoff_qualify', team: 'senior', name: w.cycle + '世预赛洲际附加赛', label: '附加赛突围，晋级世界杯', tier: 6, score: score, detail: '洲际附加赛取胜，国足搭上世界杯末班车！', headline: '奇迹！国足附加赛突围，晋级' + w.cycle + '世界杯' });
    }
    w.stage = 'eliminated'; w.exitAt = 'playoff';
    return recordComp(s, { code: 'wcq_playoff', kind: 'wcq_playoff_out', team: 'senior', name: w.cycle + '世预赛洲际附加赛', label: '附加赛惜败，无缘世界杯', tier: 1, score: score, detail: '距离世界杯只差一步，国足在附加赛中惜败。', headline: '只差一步！国足附加赛惜败，无缘' + w.cycle + '世界杯', tone: 'neg' });
  }

  function simulateNationalTurn(s) {
    const res = [], w = s.national.wcq, t = s.turn;
    function add(r) { if (r) res.push(r); }
    const np = s.national.youthPending || (s.national.youthPending = { u17_wc: false, u20_wc: false });
    if (np.u17_wc) {
      np.u17_wc = false;
      add(runCup(s, { code: 'u17_wc', team: 'u17', name: 'FIFA U17世界杯', kind: 'u17_wc' }, TIERS.u17_wc));
    }
    if (np.u20_wc) {
      np.u20_wc = false;
      add(runCup(s, { code: 'u20_wc', team: 'u20', name: 'FIFA U20世界杯', kind: 'u20_wc' }, TIERS.u20_wc));
    }
    if (t === 0) {
      add(simR36(s, w));
      add(runCup(s, { code: 'u17_afc', team: 'u17', name: 'U17亚洲杯', kind: 'u17' }, TIERS.u17));
      add(runCup(s, { code: 'women_afc', team: 'women', name: '女足亚洲杯', kind: 'women_asia' }, TIERS.women_afc));
    } else if (t === 1) {
      add(runFriendly(s, { team: 'senior', name: '东亚杯' }));
      add(runCup(s, { code: 'u23_asian', team: 'u23', name: '亚运会男足', kind: 'u23' }, TIERS.u23));
    } else if (t === 2) {
      add(runCup(s, { code: 'asian_cup', team: 'senior', name: '2027亚洲杯', kind: 'asian_cup' }, TIERS.asian_cup));
      add(runCup(s, { code: 'u20_afc', team: 'u20', name: 'U20亚洲杯', kind: 'u20' }, TIERS.u20));
    } else if (t === 3) {
      if (w.r36Passed) add(simR18Start(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
      if (s.metrics.womenStrength >= 50) add(runCup(s, { code: 'women_wc', team: 'women', name: '2027女足世界杯', kind: 'women_wc' }, TIERS.women_wc));
      else add(recordComp(s, { code: 'women_wc', kind: 'women_wc', team: 'women', name: '2027女足世界杯', label: '未获参赛资格', tier: 1, score: s.metrics.womenStrength, detail: '女足在预选赛阶段折戟，无缘世界杯。', headline: '女足无缘2027世界杯，重建之路漫长', tone: 'neg' }));
    } else if (t === 4) {
      if (w.stage === 'r18') add(simR18Finish(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
      add(runCup(s, { code: 'u17_afc', team: 'u17', name: 'U17亚洲杯', kind: 'u17' }, TIERS.u17));
    } else if (t === 5) {
      if (w.stage === 'r4') add(simR4(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
      add(runCup(s, { code: 'u23_afc', team: 'u23', name: 'U23亚洲杯暨奥运预选赛', kind: 'u23' }, TIERS.u23));
      add(runCup(s, { code: 'women_oly', team: 'women', name: '奥运会女足预选赛', kind: 'women_oly' }, TIERS.women_oly));
    } else if (t === 6) {
      if (w.stage === 'playoff') add(simPlayoff(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
      add(runCup(s, { code: 'u20_afc', team: 'u20', name: 'U20亚洲杯', kind: 'u20' }, TIERS.u20));
    } else if (t === 7) {
      add(runFriendly(s, { team: 'senior', name: w.qualified ? '世界杯前哨战（国际热身赛）' : '东亚杯 / 新周期热身' }));
      add(runFriendly(s, { team: 'women', name: '女足国际邀请赛' }));
    } else if (t >= 8) {
      const block = Math.floor(t / 8);
      const phase = t % 8;
      const blockStartYear = 2026 + 4 * block;
      if (phase === 0) {
        add(runFriendly(s, { team: 'senior', name: w.qualified ? (w.cycle + '世界杯备战热身赛') : '新周期国际热身赛' }));
        add(runCup(s, { code: 'u17_afc', team: 'u17', name: 'U17亚洲杯', kind: 'u17' }, TIERS.u17));
      } else if (phase === 1) {
        if (w.qualified && !w.played) {
          add(runCup(s, { code: 'wc_finals', team: 'senior', name: w.cycle + '世界杯', kind: 'wc_finals' }, TIERS.wc_finals, 2));
          w.played = true; w.stage = 'done';
        } else {
          add(runFriendly(s, { team: 'senior', name: '新周期国际热身赛' }));
        }
        add(runCup(s, { code: 'u23_asian', team: 'u23', name: '亚运会男足', kind: 'u23' }, TIERS.u23));
      } else if (phase === 2) {
        add(runCup(s, { code: 'asian_cup', team: 'senior', name: (2027 + 4 * block) + '亚洲杯', kind: 'asian_cup' }, TIERS.asian_cup));
        add(runCup(s, { code: 'u20_afc', team: 'u20', name: 'U20亚洲杯', kind: 'u20' }, TIERS.u20));
        add(runCup(s, { code: 'women_afc', team: 'women', name: '女足亚洲杯', kind: 'women_asia' }, TIERS.women_afc));
      } else if (phase === 3) {
        w.cycle = 2030 + 4 * block; w.stage = 'pre'; w.r36Passed = false; w.r18Total = 0; w.points = 0; w.qualified = false; w.played = false; w.via = null; w.exitAt = null;
        add(simR36(s, w));
        add(runCup(s, { code: 'women_wc', team: 'women', name: (2027 + 4 * block) + '女足世界杯', kind: 'women_wc' }, TIERS.women_wc));
      } else if (phase === 4) {
        if (w.r36Passed) add(simR18Start(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
        add(runCup(s, { code: 'u17_afc', team: 'u17', name: 'U17亚洲杯', kind: 'u17' }, TIERS.u17));
      } else if (phase === 5) {
        if (w.stage === 'r18') add(simR18Finish(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
        add(runCup(s, { code: 'u23_afc', team: 'u23', name: 'U23亚洲杯暨奥运预选赛', kind: 'u23' }, TIERS.u23));
        add(runCup(s, { code: 'women_oly', team: 'women', name: '奥运会女足预选赛', kind: 'women_oly' }, TIERS.women_oly));
      } else if (phase === 6) {
        if (w.stage === 'r4') add(simR4(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
        add(runCup(s, { code: 'u20_afc', team: 'u20', name: 'U20亚洲杯', kind: 'u20' }, TIERS.u20));
      } else if (phase === 7) {
        if (w.stage === 'playoff') add(simPlayoff(s, w)); else add(runFriendly(s, { team: 'senior', name: w.qualified ? (w.cycle + '世界杯前哨战') : '东亚杯 / 新周期热身' }));
        add(runFriendly(s, { team: 'women', name: '女足国际邀请赛' }));
      }
    }
    // 各年龄段国字号与青训赛事：年度/双年度赛历（与实际年龄组赛事对应，游戏内简化）
    const yp = t % 8;
    if (yp === 0 || yp === 2 || yp === 4 || yp === 6) {
      add(runCup(s, { code: 'weifang', team: 'u19', name: '潍坊杯国际青年足球邀请赛（U19）', kind: 'weifang' }, TIERS.weifang));
    }
    if (yp === 1 || yp === 3 || yp === 5 || yp === 7) {
      add(runCup(s, { code: 'cyfl', team: 'youth', name: '中国青少年足球联赛（中青赛）', kind: 'cyfl' }, TIERS.cyfl));
      add(runCup(s, { code: 'panda', team: 'u22', name: '熊猫杯国际青年足球锦标赛（U22）', kind: 'panda' }, TIERS.panda));
    }
    if (yp === 1 || yp === 5) {
      add(runCup(s, { code: 'eaff_u15', team: 'u15', name: '东亚足联U15锦标赛', kind: 'u15' }, TIERS.u15));
      add(runCup(s, { code: 'u17_wwc', team: 'women', name: 'FIFA U17女足世界杯', kind: 'u17_wwc' }, TIERS.u17_wwc));
    }
    if (yp === 3 || yp === 7) {
      add(runCup(s, { code: 'u20_wwc', team: 'women', name: 'FIFA U20女足世界杯', kind: 'u20_wwc' }, TIERS.u20_wwc));
    }
    // U17 / U20 亚洲杯打进四强 → 获得下一阶段世界大赛资格
    res.forEach(function (r) {
      if (r.code === 'u17_afc' && r.tier >= 4) np.u17_wc = true;
      if (r.code === 'u20_afc' && r.tier >= 4) np.u20_wc = true;
    });
    s.national.lastResults = res;
    return res;
  }

  function updatePlayers(s) {
    const m = s.metrics;
    s.players.forEach(function (p) {
      if (s.half === 1) p.age += 1;
      if (p.age <= 23) {
        const growth = (p.potential - p.ovr) * 0.07 + (m.youthQuality - 45) * 0.012 + ((policyLevel(s, 'study_abroad') >= 1 && p.status === '留洋') ? 0.25 : 0) + (p.agentId ? getAgentImpact(s, p, 'senior').dev : 0);
        p.ovr = round1(clamp(p.ovr + growth, 40, p.potential + 2));
      } else if (p.age <= 29) {
        const g = (p.potential - p.ovr) * 0.015 + (m.leagueHealth - 50) * 0.008;
        p.ovr = round1(clamp(p.ovr + g, 40, 99));
      } else {
        p.ovr = round1(clamp(p.ovr - 0.25 + (m.seniorStrength - 52) * 0.005, 35, 99));
      }
    });
  }

  /* ============================================================
   * WCQ 视图辅助
   * ============================================================ */
  function getWcqView(s) {
    const w = s.national.wcq;
    const steps = [
      { key: 'r36', name: '36强赛' }, { key: 'r18', name: '18强赛' }, { key: 'r4', name: '第四阶段' },
      { key: 'playoff', name: '附加赛' }, { key: 'wc', name: '世界杯' }
    ];
    let label = '', active = 0, qualified = w.qualified, failedAt = w.exitAt;
    if (w.stage === 'done') { label = '世界杯正赛已完赛'; active = 5; }
    else if (w.stage === 'qualified') { label = '已晋级世界杯' + (w.played ? '（正赛已完赛）' : ''); active = 5; }
    else if (w.stage === 'r4') { label = '第四阶段进行中'; active = 2; }
    else if (w.stage === 'playoff') { label = '洲际附加赛进行中'; active = 3; }
    else if (w.stage === 'r18') { label = '18强赛进行中 · 半程 ' + w.points + ' 分'; active = 1; }
    else if (w.stage === 'eliminated') { label = '已出局'; active = -1; }
    else { label = '备战中'; active = 0; }
    const via = w.via;
    const stepStates = steps.map(function (st, i) {
      if (qualified) {
        const viaIdx = via === 'r18' ? 1 : via === 'r4' ? 2 : 3;
        if (i <= viaIdx) return 'done';
        if (i === 4) return (w.played || w.stage === 'done') ? 'done' : 'active';
        return 'skip';
      }
      if (failedAt) {
        const failIdx = { r36: 0, r18: 1, r4: 2, playoff: 3 }[failedAt];
        if (i < failIdx) return 'done';
        if (i === failIdx) return 'failed';
        return 'pending';
      }
      if (i < active) return 'done';
      if (i === active) return 'active';
      return 'pending';
    });
    return { cycle: w.cycle, stage: w.stage, qualified: qualified, played: w.played, via: via, points: w.points, r18Total: w.r18Total, r36Passed: w.r36Passed, label: label, steps: steps.map(function (st, i) { return { key: st.key, name: st.name, state: stepStates[i] }; }) };
  }

  /* ============================================================
   * 成就
   * ============================================================ */
  function checkAchievements(s) {
    const newly = [];
    D.ACHIEVEMENTS.forEach(function (a) {
      if (s.achievements.some(function (x) { return x.id === a.id; })) return;
      let ok = false;
      try { ok = !!a.check(s); } catch (e) { ok = false; }
      if (ok) {
        const rec = { id: a.id, name: a.name, desc: a.desc, turn: s.turn, year: 2026 + Math.floor(Math.max(0, s.turn) / 2), half: Math.max(0, s.turn) % 2 };
        s.achievements.push(rec);
        newly.push({ id: a.id, name: a.name, desc: a.desc });
        addNews(s, { source: 'official', title: '里程碑：' + a.name, summary: a.desc + '。足协发布海报庆祝，球迷在评论区刷屏。', tone: 'pos', tag: '里程碑' });
      }
    });
    return newly;
  }

  /* ============================================================
   * 媒体生成
   * ============================================================ */
  function generateMedia(s, ctx) {
    const out = []; const m = s.metrics;
    function add(item) {
      if (s.news.slice(0, 16).some(function (n) { return n.title === item.title; })) return;
      out.push(addNews(s, item));
    }
    const results = ctx.results || [];
    const seniorRes = results.filter(function (r) { return r.team === 'senior'; });
    const youthRes = results.filter(function (r) { return r.team !== 'senior' && r.team !== 'women'; });
    const majorKinds = ['asian_cup', 'wcq_r36', 'wcq_r18', 'wcq_r4', 'wcq_playoff', 'wc_finals'];
    const isMajor = function (r) { return majorKinds.indexOf(r.kind) === 0; };
    const worstSenior = seniorRes.filter(isMajor).sort(function (a, b) { return a.tier - b.tier; })[0];
    const bestSenior = seniorRes.slice().sort(function (a, b) { return b.tier - a.tier; })[0];
    // 官方媒体
    if (worstSenior && worstSenior.tier === 1) {
      add({ source: 'official', title: '评论：' + worstSenior.name + '失利之后，改革更需要定力', summary: '官方媒体指出，比分暴露的是青训与联赛的长期欠账，不能因一场失利否定方向，也不能用“交学费”回避问题。', tone: 'neg', tag: '评论' });
    } else if (m.integrity >= 65 && s.risk <= 40) {
      add({ source: 'official', title: '官方媒体：足球领域政治生态持续向好', summary: '报道肯定足协在准入、裁判与青训资金监管上的整改成效，同时提醒“防止问题反弹”。', tone: 'pos', tag: '监督' });
    } else if (m.balance >= 62) {
      add({ source: 'official', title: '体教融合观察：踢球与读书，正在回到同一张课表', summary: '多所特色校与职业梯队开展“双师课堂”，家长最关心的升学通道有了更清晰的细则。', tone: 'pos', tag: '体教融合' });
    } else if (m.youthPop >= 20) {
      add({ source: 'official', title: '注册青少年球员回升，校园足球重燃热度', summary: '最新统计显示，注册青少年球员数量较上任之初明显增长，但基层教练与场地不足仍是短板。', tone: 'pos', tag: '青训' });
    } else if (m.mediaOfficial < 45) {
      add({ source: 'official', title: '评论：足球改革不能停在文件与口号之间', summary: '官方媒体批评部分改革举措“重部署、轻落实”，要求把青训与联赛的难点逐项拆解。', tone: 'neg', tag: '评论' });
    } else {
      add({ source: 'official', title: '足协部署下一阶段重点工作：稳联赛、抓青训、强监管', summary: '会议强调统筹发展与安全，既要尊重足球规律，也要回应群众关切。', tone: 'neu', tag: '时政' });
    }
    // 专业媒体
    if (ctx.cityInfo && ctx.cityInfo.opened) {
      add({ source: 'pro', title: '深度｜足球城开园：一场关于城市运营的长跑开始了', summary: '场馆只是起点。游客、就业与税收能否兑现，取决于未来两年的运营细节与社区参与。', tone: 'neu', tag: '深度' });
    } else if (ctx.cityInfo && ctx.cityInfo.mature) {
      add({ source: 'pro', title: '足球城样本：当一座城市决定把足球写进产业规划', summary: '从球场到社区、从青训到文旅，足球城开始产生可量化的就业与税收，但债务与同质化竞争仍待观察。', tone: 'pos', tag: '深度' });
    } else if (ctx.leagueInfo && ctx.leagueInfo.champion) {
      add({ source: 'pro', title: '中超赛季综述：冠军之外，联赛仍在寻找真正的竞争力', summary: ctx.leagueInfo.champion + '夺冠，但欠薪、外援依赖与青训出场时间仍是绕不开的话题。', tone: 'neu', tag: '战术板' });
    } else if (m.youthQuality >= 60) {
      add({ source: 'pro', title: '深度｜从选材到留洋：中国青训开始出现“产品线”', summary: '球探数据库、周末主客场联赛与留洋回流条款逐步衔接，专家提醒：别用下一批孩子的成绩去证明这一批改革。', tone: 'pos', tag: '深度' });
    } else if (s.policies.club_governance && s.factions.capital < 42) {
      add({ source: 'pro', title: '准入收紧之后：俱乐部投资人的耐心还剩多少？', summary: '多家俱乐部抱怨政策“一刀切”，但财务专家指出，没有约束的投入只会制造下一轮欠薪潮。', tone: 'neu', tag: '产业' });
    } else {
      add({ source: 'pro', title: '技术观察：国字号与青训的“风格断层”仍在', summary: '从 U17 到国家队，球队在由守转攻时的处理方式差异明显，统一技术大纲的必要性再次被提及。', tone: 'neu', tag: '技术' });
    }
    // 自媒体 1
    if (bestSenior && bestSenior.tier >= 4) {
      add({ source: 'self', title: '热搜第一！' + bestSenior.name + bestSenior.label + '，球迷：这次可以吹一年', summary: '赛后相关话题阅读量破亿，多地酒吧延长营业，网友开始认真讨论“能不能去世界杯”。', tone: 'pos', tag: '热搜' });
    } else if (worstSenior && worstSenior.tier === 1) {
      add({ source: 'self', title: '又扎心了！' + worstSenior.name + worstSenior.label + '，评论区大型破防现场', summary: '“从失望到习惯”的评论获赞最高，也有球迷把矛头指向青训与联赛：换教练解决不了根上的问题。', tone: 'neg', tag: '热搜' });
    } else if (youthRes.some(function (r) { return r.tier >= 4; })) {
      add({ source: 'self', title: '这批小孩有点东西！国少/国青表现刷屏，网友喊话：千万别拔苗助长', summary: '青训比赛片段在短视频平台热传，球迷一边兴奋，一边担心他们过早被商业与舆论包围。', tone: 'pos', tag: '热搜' });
    } else if (s.risk >= 65) {
      add({ source: 'self', title: '懂球的都懂：足协这摊子水，比想象中深', summary: '匿名帖梳理了近期项目审批与赞助合作中的“巧合”，点名要求足协公开账本。', tone: 'neg', tag: '监督' });
    } else if (m.fanTrust < 42) {
      add({ source: 'self', title: '心凉了？中超看台空座变多，球迷组织：不是不爱，是累了', summary: '票价、开球时间与球队成绩叠加，让不少死忠选择“用脚投票”。', tone: 'neg', tag: '看台' });
    } else {
      add({ source: 'self', title: '球迷热议：如果只能保留一项改革，你选青训、联赛还是反腐？', summary: '投票结果显示，青训与反腐几乎并列第一，评论区吵成一片：“没有清廉，钱都进不了操场。”', tone: 'neu', tag: '热议' });
    }
    // 自媒体 2
    const opCities = getCityList(s).filter(function (c) { return c.phase >= 3; });
    const cityPick = opCities.slice().sort(function (a, b) { return (a.quality + a.authenticity) - (b.quality + b.authenticity); })[0];
    if (cityPick) {
      const def = CITY_MAP[cityPick.cityId];
      if (cityPick.quality < 52) add({ source: 'self', title: '本地人吐槽' + def.name + '足球城：球场很气派，就是没人气', summary: '“白天没人，晚上没灯，周末没比赛”的短视频播放量破百万，评论区喊话运营方：先把社区联赛排满。', tone: 'neg', tag: '监督' });
      else if (cityPick.authenticity < 42) add({ source: 'self', title: def.name + '足球城，别成了“地产城”', summary: '网友对比规划图与实景图，质疑商业地产挤占公共球场，呼吁公开项目收益与成本。', tone: 'neg', tag: '监督' });
      else if (s.news.slice(0, 10).some(function (n) { return n.title.indexOf(def.name + '足球城周末实录') >= 0; })) add({ source: 'self', title: def.name + '足球城“回头客”调查：本地人开始把球场当公园', summary: '随机采访的 20 位市民中，超过一半表示每个月至少会来一次；也有人提醒，别让商业活动把公共空间越挤越小。', tone: 'pos', tag: '足球城' });
      else add({ source: 'self', title: def.name + '足球城周末实录：球场、夜市和青训营，终于有了点生活气' + (opCities.length > 1 ? '（还有 ' + (opCities.length - 1) + ' 座足球城正在运营）' : ''), summary: '本地博主探店视频获赞不少，评论区最集中的建议是：多留点免费场地给孩子。', tone: 'pos', tag: '足球城' });
    } else if (s.risk >= 55) {
      add({ source: 'self', title: '足协廉政风险拉响警报？这几个细节值得细品', summary: '从宴席合影到项目招标时间线，自媒体逐条梳理“巧合”，要求纪检部门介入。', tone: 'neg', tag: '监督' });
    } else if (m.balance < 40) {
      add({ source: 'self', title: '家长群吵翻了：踢球到底还有没有出路？', summary: '一边是俱乐部催着集训，一边是学校催着补课，体教“两张皮”让家长无所适从。', tone: 'neg', tag: '体教' });
    } else if (m.attendance >= 2.8) {
      add({ source: 'self', title: '中超球市回暖：周末去球场，成了年轻人的新社交', summary: '多座城市主场接近满座，球迷周边与球场餐饮生意明显变好。', tone: 'pos', tag: '看台' });
    } else {
      add({ source: 'self', title: '老球迷的忠告：别急着开香槟，也别急着骂街', summary: '一篇长文理性盘点本届足协的得与失，评论区难得出现了少见的耐心。', tone: 'neu', tag: '热议' });
    }
    return out;
  }

  /* ============================================================
   * 青训梯队成长与海外联赛互动
   * ============================================================ */
  const OVERSEAS_COSTS = { coop: 1.5, business: 3.5, export: 2 };

  function addYouthProspect(s, opts) {
    opts = opts || {};
    const y = s.youth;
    const age = opts.age || (nextRand(s) < 0.5 ? 13 : 15);
    let club = opts.clubId ? CLUB_MAP[opts.clubId] : null;
    // 地方青训风格：未指定流派时，按各地方足协的球风、影响力与关系加权抽取新人流派
    let presetStyle = opts.style || null;
    if (!presetStyle && s && s.localFAs) presetStyle = pickLocalFAStyle(s);
    if (!club && presetStyle) {
      const match = (s.clubs || []).filter(function (c) { return c.style === presetStyle; });
      if (match.length) club = match[randInt(s, 0, match.length - 1)];
    }
    if (!club) {
      const weighted = [];
      (s.clubs || []).forEach(function (c) { const w = Math.max(1, c.academyTier || 2); for (let i = 0; i < w; i++) weighted.push(c); });
      club = weighted[randInt(s, 0, weighted.length - 1)] || D.CLUBS[0];
    }
    const style = presetStyle || club.style || 'possession';
    const pos = opts.pos || POSITIONS[randInt(s, 0, POSITIONS.length - 1)];
    const tierBonus = (club.academyTier || 2) - 1;
    const g = ageToGroup(age);
    const coach = y.coaches[g] || y.coaches.u19;
    const cq = coach ? coach.quality : 44;
    const ovr = clamp(round1(35 + tierBonus * 1.5 + (age - 8) * 1.5 + (s.metrics.youthQuality - 40) * 0.12 + randInt(s, -2, 3)), 33, 68);
    const potential = clamp(round1(ovr + randInt(s, 10, 22) + tierBonus * 2.4 + Math.max(0, cq - 42) * 0.18 + (age <= 11 ? 1.5 : 0) + (s.metrics.youthPop >= 30 ? 1 : 0)), 55, 90);
    const p = {
      id: 'y' + (++y.seq), name: genPlayerName(s), age: age, pos: pos, clubId: club.id, clubName: club.name + '青训学院',
      style: style, ovr: ovr, potential: potential, status: '梯队', trait: ageTrait(pos, style), intakeTurn: s.turn,
      fame: initialFame(ovr, potential, age, 'youth'), discipline: initialDiscipline(ovr, potential, age, 'youth', y.seq)
    };
    applyYouthPotentialCap(s, p, y);
    y.players.push(p);
    return p;
  }

  function updateCoachSystem(s, y) {
    const cp = policyLevel(s, 'coach_pipeline'), tech = policyLevel(s, 'technical_style'), campus = policyLevel(s, 'campus_football');
    const cs = y.coachSystem || (y.coachSystem = createInitialCoachSystem());
    cs._q = s.metrics.coachQuality; cs._cp = cp;
    const yRes = ensureYouthResources(s);
    const baseCoachTarget = clamp(12000 + s.metrics.campusCoverage * 110 + s.metrics.youthPop * 150 + cp * 2600 + campus * 600 + tech * 500 + (s.factions.edu - 50) * 40 + (s.metrics.youthQuality - 40) * 60, 8000, 120000);
    // 自聘青训教练（建设行动扩充）计入目标总数，不会随时间自然流失；只有维护欠费才会离岗
    const targetTotal = clamp(baseCoachTarget + (yRes.coaches || 0), 8000, 180000);
    cs.total = Math.round((cs.total || targetTotal) + (targetTotal - (cs.total || targetTotal)) * 0.08);
    const prevHigh = cs.license.b + cs.license.a + cs.license.pro;
    moveLicenseCounts(cs, 0.10);
    const newHigh = cs.license.b + cs.license.a + cs.license.pro;
    cs.graduates = (cs.actionGrads || 0) + Math.max(0, Math.round(newHigh - prevHigh));
    cs.actionGrads = 0;
    const targetLect = Math.round(80 + cp * 110 + s.metrics.coachQuality * 1.8 + tech * 20);
    cs.lecturers = Math.round((cs.lecturers || 0) + (targetLect - (cs.lecturers || 0)) * 0.12);
    let euroCoop = 0;
    D.OVERSEAS_LEAGUES.forEach(function (l) { if ((l.region === '欧洲五大' || l.region === '欧洲跳板') && getLeagueRelation(s, l.id) >= 55) euroCoop++; });
    const targetForeign = Math.round(8 + policyLevel(s, 'study_abroad') * 15 + euroCoop * 2);
    cs.foreign = Math.round((cs.foreign || 0) + (targetForeign - (cs.foreign || 0)) * 0.12);
    const w = {
      press: 0.16 + tech * 0.012, possession: 0.22 + tech * 0.015 + cp * 0.006, total: 0.06 + cp * 0.008,
      direct: Math.max(0.07, 0.13 - tech * 0.004), counter: 0.15, wings: 0.13, catenaccio: 0.06, vertical: 0.05 + tech * 0.01 + cp * 0.004
    };
    let sum = 0; TACTIC_ORDER.forEach(function (k) { sum += w[k] || 0; });
    const mix = {};
    TACTIC_ORDER.forEach(function (k) { mix[k] = Math.round((w[k] || 0) / sum * 1000) / 1000; });
    cs.styleMix = mix;
  }

  function updateYouthAtEndTurn(s) {
    const y = s.youth;
    if (!y) return { promoted: [], intake: 0, topProspect: null };
    const cp = policyLevel(s, 'coach_pipeline'), camp = policyLevel(s, 'campus_football'), tech = policyLevel(s, 'technical_style'), dual = policyLevel(s, 'dual_track');
    ensureCoachMarket(s);
    const philosophy = y.philosophy || 'possession';
    // 1) 各年龄段主教练成长：五项能力 + 流派熟练度（主教练主导战术；代理教练组不成长）
    Object.keys(y.coaches).forEach(function (k) {
      const c = ensureCoachShape(y.coaches[k], k);
      if (c.interim) { s.tactics.age[k] = philosophy; return; }
      if (s.half === 1) c.age += 1;
      // 主教练主导：该年龄段主打打法始终与主帅足球理念保持一致
      s.tactics.age[k] = c.style;
      const early = (k === 'u9' || k === 'u11' || k === 'u13');
      const baseTarget = 30 + s.metrics.coachQuality * 0.5 + cp * 3.2 + (early ? camp * 0.8 : tech * 0.8);
      const targets = {
        tactical: clamp(baseTarget + 6, 30, 96), youthDev: clamp(baseTarget + 2, 30, 96), communication: clamp(baseTarget + 1, 30, 96),
        fitness: clamp(baseTarget - 3, 30, 92), gk: clamp(baseTarget - 8, 28, 90)
      };
      ['tactical', 'youthDev', 'communication', 'fitness', 'gk'].forEach(function (a) {
        c.attrs[a] = clamp(round1(c.attrs[a] + (targets[a] - c.attrs[a]) * 0.16), 20, 99);
      });
      if (c.attrs && c.quality && c.style === philosophy) c.attrs.communication = clamp(round1(c.attrs.communication + 0.2), 20, 99);
      c.quality = coachOverall(c); c.license = coachLicense(c.quality);
      const primaryTarget = clamp(72 + cp * 4 + (c.quality - 45) * 0.5 + (early ? 4 : 0), 60, 96);
      const secondaryTarget = clamp(56 + cp * 3 + (c.quality - 45) * 0.3, 50, 84);
      TACTIC_ORDER.forEach(function (sk) {
        let target = 32 + cp * 1.2 + Math.max(0, c.quality - 45) * 0.15;
        if (sk === c.style) target = primaryTarget; else if (sk === c.secondaryStyle) target = secondaryTarget;
        const rate = (sk === c.style || sk === c.secondaryStyle) ? 0.12 : 0.045;
        c.mastery[sk] = round1(clamp(c.mastery[sk] + (target - c.mastery[sk]) * rate, 20, 100));
      });
      if (c.staff) { c.staff.assistants = 2 + Math.floor(c.quality / 25); c.staff.analyst = c.quality >= 48 ? Math.max(1, c.staff.analyst || 1) : (c.staff.analyst || 0); }
    });
    // 2) 教练培养体系整体演进 + 教练市场刷新
    updateCoachSystem(s, y);
    refreshCoachMarket(s);
    // 3) 梯队球员成长（受主帅育才/战术能力与流派匹配影响）
    const lowAgeEffMul = getLowAgeResistanceInfo(s).factor;
    const youthResGrowth = (typeof getYouthResourceSurplus === 'function') ? (getYouthResourceSurplus(s).growthBonus || 0) : 0;
    y.players.forEach(function (p) {
      if (s.half === 1) p.age += 1;
      const g = ageToGroup(p.age);
      const coach = y.coaches[g] || y.coaches.u19;
      const chosen = coach ? (coach.interim ? philosophy : coach.style) : s.tactics.age[g];
      let growth = (p.potential - p.ovr) * 0.05 + (coach.quality - 45) * 0.006 + ((coach.attrs.youthDev || 45) - 45) * 0.01 + (s.metrics.youthQuality - 48) * 0.009;
      if (s.youthHype && p.age <= 14) {
        const yhG = ensureYouthHype(s);
        if ((yhG.vanity || 0) > 25) {
          const topT = (p.potential || 0) >= 78;
          growth -= ((yhG.vanity || 0) / 100) * (isYouthHypeRegulated(s) ? 0.03 : (topT ? 0.03 : 0.10));
        }
      }
      // 低龄技术优先与 12 岁不断档：把 14 岁以前还给球感、决策与创造力
      const lowAgeLv = policyLevel(s, 'low_age_tech');
      const keepKidsLv = policyLevel(s, 'keep_kids_path');
      if (lowAgeLv && p.age <= 15) growth += lowAgeLv * (p.age <= 13 ? 0.03 : 0.015) * lowAgeEffMul;
      if (keepKidsLv && p.age <= 15) growth += keepKidsLv * 0.008 * lowAgeEffMul;
      if (p.agentId) growth += getAgentImpact(s, p, 'youth').dev;
      // 风格是舒适区而不是硬限制：主风格舒适度 100%；其他体系有基础舒适度，且可随训练适应提升
      ensureStyleProfile(p);
      const envStyle = chosen;
      const comfort = getStyleComfort(p, envStyle);
      growth += (comfort - 0.5) * 0.30;
      if (p.style === coach.style) growth += 0.05;
      if (!coach.interim && coach.style === philosophy) growth += 0.04;
      if (dual >= 1) growth += 0.04;
      if (tech >= 2 && (envStyle === 'possession' || envStyle === 'vertical' || envStyle === 'total')) growth += 0.05;
      if (cp >= 2 && (envStyle === 'press' || envStyle === 'vertical')) growth += 0.04;
      // 青训资源富余加成：教练、基地与场地越充足，梯队球员成长越快（越多越好，但边际递减）
      growth += youthResGrowth;
      p.ovr = round1(clamp(p.ovr + growth, 34, p.potential + 1));
      progressPlayerStyleAdaptation(s, p, envStyle, '梯队训练与比赛');
    });
    // 4) 晋升：U19 达标者进入一线队与国家队考察名单
    const promote = y.players.filter(function (p) { return p.age >= 19 && p.age <= 22 && (p.ovr >= 68 || (p.potential >= 79 && p.ovr >= 64)); }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 2);
    const info = { promoted: [], intake: 0, topProspect: null };
    promote.forEach(function (p) {
      y.players = y.players.filter(function (x) { return x.id !== p.id; });
      const club = CLUB_MAP[p.clubId];
      const np = {
        id: p.id, name: p.name, pos: p.pos, age: p.age, club: club ? club.name : p.clubName, ovr: p.ovr, potential: p.potential,
        status: '青训晋升', style: p.style, note: '由' + (club ? club.name + '青训学院' : '青训体系') + '培养，主打风格：' + styleName(p.style) + '。',
        styleOrigin: p.styleOrigin || null, adaptability: p.adaptability, styleAffinity: p.styleAffinity, styleAdapt: p.styleAdapt,
        fromHype: !!p.hypeKid, hypeKid: !!p.hypeKid,
        agentId: p.agentId || null,
        fame: p.fame != null ? p.fame : initialFame(p.ovr, p.potential, p.age, 'senior'),
        discipline: p.discipline != null ? p.discipline : initialDiscipline(p.ovr, p.potential, p.age, 'senior', 0)
      };
      s.players.push(np); y.promoted++; info.promoted.push(np.name);
      addNews(s, { source: 'pro', title: '青训成果：' + p.name + '升入一线队，进入国家队考察名单', summary: '这名 ' + p.age + ' 岁' + p.pos + '出自' + (club ? club.name + '青训学院' : '青训体系') + '，本赛季在梯队表现突出，已成为国字号与俱乐部关注的新星。', tone: 'pos', tag: '青训' });
      if (p.hypeKid && s.youthHype) {
        const yhP = ensureYouthHype(s);
        yhP.proPlayers = (yhP.proPlayers || 0) + 1;
        if ((p.potential || 0) >= 78 || (p.ovr || 0) >= 70) yhP.nationalPlayers = (yhP.nationalPlayers || 0) + 1;
        pushYouthHypeHistory(s, '「追风少年足球」出品的' + p.name + '升入一线队进入职业视野：大部分孩子走了弯路，但顶尖天赋仍然可能踢出来', 'neu');
        recordYouthAchievement(s, '追风少年足球培养出青训球员' + p.name + '，成功升入一线队', 'pro');
        addNews(s, { source: 'pro', title: '追风少年出品的' + p.name + '升入一线队：天赋与基本功仍是硬通货', summary: '这名年轻球员曾在国际青少年赛事和短视频中受到关注，也一度因心态和纪律问题被讨论。如今他靠出众的天赋与后来的调整进入职业联赛；这样的成长路径并非每个孩子都能复制。', tone: 'neu', tag: '青训' });
      }
    });
    y.players = y.players.filter(function (p) { return p.age <= 22; });
    // 5) 新苗补充：优先补满六个年龄段（每段至少 6 人），青训人口越高名额越多
    const bandCounts = {};
    AGE_GROUPS.forEach(function (g) { bandCounts[g.key] = y.players.filter(function (p) { return ageToGroup(p.age) === g.key; }).length; });
    const styleCounts = {}; TACTIC_ORDER.forEach(function (k) { styleCounts[k] = y.players.filter(function (p) { return p.style === k; }).length; });
    const pickStyle = function () {
      const low = TACTIC_ORDER.filter(function (k) { return styleCounts[k] < 3; }).sort(function (a, b) { return styleCounts[a] - styleCounts[b]; });
      if (!low.length) return null;
      styleCounts[low[0]]++;
      return low[0];
    };
    let intake = 0;
    AGE_GROUPS.forEach(function (g) {
      let missing = Math.max(0, 6 - bandCounts[g.key]);
      for (let i = 0; i < missing && intake < 3; i++) { addYouthProspect(s, { age: g.min + (i % 2), style: pickStyle() }); intake++; bandCounts[g.key]++; }
    });
    if (intake < 3 && s.metrics.youthPop >= 24 && y.players.length < 66) {
      const low = AGE_GROUPS.slice().sort(function (a, b) { return bandCounts[a.key] - bandCounts[b.key]; })[0];
      addYouthProspect(s, { age: low.min, style: pickStyle() }); intake++;
    }
    if (intake < 3 && s.metrics.youthPop >= 42 && y.players.length < 72) {
      const low = AGE_GROUPS.slice().sort(function (a, b) { return bandCounts[a.key] - bandCounts[b.key]; })[0];
      addYouthProspect(s, { age: low.min + 1, style: pickStyle() }); intake++;
    }
    y.intake += intake; info.intake = intake;
    const cands = y.players.slice().sort(function (a, b) { return b.potential - a.potential; });
    info.topProspect = cands[0] ? { name: cands[0].name, age: cands[0].age, potential: cands[0].potential, style: cands[0].style } : null;
    return info;
  }

  function getBestExportCandidate(s, leagueId) {
    const league = LEAGUE_MAP[leagueId];
    if (!league || !s.youth) return null;
    const cands = [];
    (s.youth.players || []).forEach(function (p) {
      if (p.age < 16 || p.age > 22) return;
      cands.push({ src: 'youth', id: p.id, name: p.name, age: p.age, pos: p.pos, style: p.style, ovr: p.ovr, potential: p.potential, clubName: p.clubName, fame: p.fame, discipline: p.discipline, agentId: p.agentId || null, score: p.potential + (p.style === league.style ? 4 : 0) + (p.age <= 19 ? 2 : 0) + (p.age <= 17 ? 1 : 0) });
    });
    (s.players || []).forEach(function (p) {
      if (p.age < 16 || p.age > 22) return;
      cands.push({ src: 'senior', id: p.id, name: p.name, age: p.age, pos: p.pos, style: p.style || 'possession', ovr: p.ovr, potential: p.potential, clubName: p.club, fame: p.fame, discipline: p.discipline, agentId: p.agentId || null, score: p.potential + (p.style === league.style ? 4 : 0) + 1 });
    });
    if (!cands.length) return null;
    cands.sort(function (a, b) { return b.score - a.score; });
    return cands[0];
  }

  function getOverseasActionState(s, leagueId, kind) {
    const league = LEAGUE_MAP[leagueId];
    if (!league) return { ok: false, reason: '未知联赛' };
    const cost = OVERSEAS_COSTS[kind];
    if (!cost) return { ok: false, reason: '未知操作' };
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    const dep = getActiveDepartment(s);
    if (dep && ['youth', 'national'].indexOf(dep.id) < 0) reasons.push('你现在的职务是「' + dep.role + '」，海外交流事务不在你的职责范围内');
    const key = (kind === 'coop' ? 'coop_' : kind === 'business' ? 'biz_' : 'export_') + leagueId;
    const cat = 'overseas';
    const limit = kind === 'business' ? 2 : 1;
    const detail = getDetailState(s, cat, key, { ap: 1, maxPerTurn: limit });
    if (!detail.ok) reasons.push(detail.reason);
    const rel = getLeagueRelation(s, leagueId);
    let cand = null;
    if (kind === 'coop') { if (rel >= 100) reasons.push('合作关系已满'); }
    else if (kind === 'business') { if (rel < 20) reasons.push('关系不足 20，需先深化合作'); }
    else if (kind === 'export') {
      if (rel < league.exportReq) reasons.push('关系需达到 ' + league.exportReq + '（当前 ' + Math.round(rel) + '）');
      cand = getBestExportCandidate(s, leagueId);
      if (!cand) reasons.push('暂无 16—22 岁可输送的新星');
    }
    if (s.funds < cost) reasons.push('资金不足（需要 ' + cost + ' 亿元）');
    return {
      ok: reasons.length === 0, reason: reasons.join('；'), cost: cost, ap: detail.apCost, apCost: detail.apCost, first: detail.first,
      candidate: cand, relation: rel, used: detail.used, limit: detail.limit, catUsed: detail.catUsed, catCap: detail.catCap,
      categoryName: detail.categoryName, key: key
    };
  }

  function performOverseasAction(s, leagueId, kind) {
    const league = LEAGUE_MAP[leagueId];
    if (!league) return { ok: false, reason: '未知联赛' };
    const st = getOverseasActionState(s, leagueId, kind);
    if (!st.ok) return { ok: false, reason: st.reason };
    if (!s.overseas) s.overseas = createOverseasState();
    const relObj = s.overseas.leagues[leagueId];
    const cost = OVERSEAS_COSTS[kind];
    const limit = kind === 'business' ? 2 : 1;
    const key = (kind === 'coop' ? 'coop_' : kind === 'business' ? 'biz_' : 'export_') + leagueId;
    const done = consumeDetail(s, 'overseas', key, { ap: 1, maxPerTurn: limit });
    if (!done.ok) return { ok: false, reason: done.reason };
    const comboNote = done.apCost === 0 ? '（本板块顺势推进，不额外扣行动点）' : '';
    if (kind === 'coop') {
      s.funds = round1(s.funds - cost);
      relObj.relation = clamp(relObj.relation + 10, 0, 100);
      applyRawEffects(s, { youthQuality: 0.2, coachQuality: 0.5, mediaSelf: 1 });
      addNews(s, { source: 'official', title: '足协与' + league.name + '达成青训与教练合作', summary: '双方将互派青训教练、共享球探数据，并为年轻球员建立试训与交流通道。对华关系提升至 ' + Math.round(relObj.relation) + '。', tone: 'pos', tag: '留洋' });
      clampAll(s);
      return { ok: true, message: '与' + league.name + '深化合作：关系 +10，青训质量 +0.2，教练水平 +0.5' + comboNote, apCost: done.apCost, combo: done.apCost === 0, newAchievements: checkAchievements(s) };
    }
    if (kind === 'business') {
      const revenue = round1(league.commercial * 0.058 + getLeagueRelation(s, leagueId) * 0.012);
      s.funds = round1(s.funds - cost + revenue);
      relObj.relation = clamp(relObj.relation + 4, 0, 100);
      applyRawEffects(s, { commercial: 1.2, mediaSelf: 2, fanTrust: 1 });
      addNews(s, { source: 'pro', title: '海外商业赛落地：' + league.name + '球队来华，足协入账约 ' + revenue + ' 亿元', summary: '季前赛、转播合作与球迷活动打包签约，海外联赛商业价值开始反哺中国足球市场。', tone: 'pos', tag: '商业' });
      clampAll(s);
      return { ok: true, message: '与' + league.name + '举办商业赛事：收入 +' + revenue + ' 亿，支出 ' + cost + ' 亿，净变化 +' + round1(revenue - cost) + ' 亿；关系 +4' + comboNote, apCost: done.apCost, combo: done.apCost === 0, newAchievements: checkAchievements(s) };
    }
    if (kind === 'export') {
      const cand = st.candidate;
      if (!cand) return { ok: false, reason: '暂无可输送的新星' };
      s.funds = round1(s.funds - cost);
      if (cand.src === 'youth') {
        s.youth.players = s.youth.players.filter(function (p) { return p.id !== cand.id; });
        s.youth.exports = (s.youth.exports || 0) + 1;
      } else {
        s.players = s.players.filter(function (p) { return p.id !== cand.id; });
        s.overseas.exports = (s.overseas.exports || 0) + 1;
      }
      const entry = {
        id: cand.id, name: cand.name, age: cand.age, pos: cand.pos, style: cand.style, ovr: cand.ovr, potential: cand.potential,
        leagueId: leagueId, clubName: league.country + '俱乐部', status: legionStatus(cand.ovr, league), sinceTurn: s.turn, apps: 0, goals: 0, source: cand.src === 'youth' ? '青训选送' : '国内球员',
        agentId: cand.agentId || null,
        fame: cand.fame != null ? cand.fame : initialFame(cand.ovr, cand.potential, cand.age, 'legion'),
        discipline: cand.discipline != null ? cand.discipline : initialDiscipline(cand.ovr, cand.potential, cand.age, 'legion', 0)
      };
      s.overseas.legion.push(entry);
      relObj.relation = clamp(relObj.relation + 4, 0, 100);
      applyRawEffects(s, { commercial: 1, mediaSelf: 2, youthQuality: 0.15, fanTrust: 1 });
      s.national.overseasCount = getOverseasCount(s);
      addNews(s, { source: 'pro', title: '官宣：' + cand.name + '加盟' + league.name + '，开启留洋之路', summary: cand.name + '（' + cand.age + ' 岁，' + cand.pos + '，' + styleName(cand.style) + '）将征战' + league.fullName + '，初始定位“' + entry.status + '”。', tone: 'pos', tag: '留洋' });
      const posts = generateInfluencerPosts(s, { kind: 'overseas', playerName: cand.name, leagueName: league.name, style: cand.style });
      clampAll(s);
      return { ok: true, message: '已选送 ' + cand.name + ' 至 ' + league.name + '（初始定位：' + entry.status + '）' + comboNote, candidate: entry, posts: posts, apCost: done.apCost, combo: done.apCost === 0, newAchievements: checkAchievements(s) };
    }
    return { ok: false, reason: '未知操作' };
  }

  /* ============================================================
   * 球员老化、下滑、退役与新老交替
   * ============================================================ */
  function seniorOvrDelta(s, p, kind) {
    const m = s.metrics;
    const disc = p.discipline != null ? p.discipline : 60;
    const age = p.age;
    // 常青树因子：高度自律、保持职业作息与身体管理的球员，下滑更慢
    const longevity = clamp((disc - 55) / 120, 0, 0.38);
    if (age <= 23) {
      let g = (p.potential - p.ovr) * 0.07 + (m.youthQuality - 45) * 0.012;
      if (kind === 'senior' && policyLevel(s, 'study_abroad') >= 1 && p.status === '留洋') g += 0.25;
      if (p.agentId) g += getAgentImpact(s, p, kind === 'legion' ? 'legion' : 'senior').dev;
      return g;
    }
    if (age <= 28) return (p.potential - p.ovr) * 0.015 + (m.leagueHealth - 50) * 0.008;
    if (age <= 31) return -0.18 - (age - 28) * 0.08 + (m.leagueHealth - 50) * 0.004 + longevity * 0.25;
    if (age <= 34) return -(0.5 + (age - 31) * 0.25) * (1 - longevity * 0.8) + (m.leagueHealth - 50) * 0.003;
    if (age <= 36) return -(1.4 + (age - 33) * 0.45) * (1 - longevity * 0.85);
    if (age <= 38) return -(2.3 + (age - 36) * 0.6) * (1 - longevity * 0.9);
    return -(3.2 + (age - 38) * 0.5) * (1 - longevity * 0.9);
  }
  function seniorRetirementCheck(s, p, kind) {
    const age = p.age;
    const disc = p.discipline != null ? p.discipline : 60;
    const fame = p.fame || 0;
    // 年轻/当打球员极小概率因重伤退役
    if (age < 32) {
      if (age >= 25 && chance(s, 0.003) && disc < 52) return { reason: 'injury' };
      return null;
    }
    const longevity = clamp((disc - 55) / 100, 0, 0.45) + clamp((fame - 45) / 250, 0, 0.18);
    // 重伤退役：年龄越大、自律越低概率越高（但总体少见）
    if (age >= 30) {
      const injuryP = (0.004 + Math.max(0, age - 32) * 0.0035) * (1.35 - Math.min(0.85, disc / 130));
      if (chance(s, injuryP)) return { reason: 'injury' };
    }
    let rp;
    if (age <= 33) rp = 0.03;
    else if (age <= 35) rp = 0.12 + (age - 33) * 0.08;
    else if (age === 36) rp = 0.42;
    else if (age === 37) rp = 0.58;
    else if (age === 38) rp = 0.74;
    else if (age === 39) rp = 0.86;
    else if (age === 40) rp = 0.92;
    else rp = 0.96;
    // 极少数像 C 罗一样高度自律、保持水准的常青树：明显降低退役概率，可踢到 41—42 岁
    if (p.ovr >= 66 && disc >= 72) rp *= clamp(0.62 - longevity * 0.6, 0.18, 0.62);
    if (p.ovr < 52 && age >= 33) rp = Math.min(0.98, rp + 0.25);
    return chance(s, Math.min(0.98, rp)) ? { reason: 'age' } : null;
  }
  function recordRetirement(s, p, kind, reason) {
    if (!Array.isArray(s.retiredPlayers)) s.retiredPlayers = [];
    const pInfo = currentPeriod(s);
    const league = kind === 'legion' ? LEAGUE_MAP[p.leagueId] : null;
    const rec = {
      id: p.id, name: p.name, age: p.age, pos: p.pos, ovr: round1(p.ovr), potential: round1(p.potential || p.ovr),
      style: p.style || 'possession', club: kind === 'legion' ? ((league ? league.name + ' · ' : '') + p.clubName) : (p.club || '国内俱乐部'),
      status: p.status || '', kind: kind, reason: reason, season: 2026 + Math.floor(s.turn / 2),
      turn: s.turn, quarter: s.quarter || 0, year: pInfo.year, quarterLabel: pInfo.label, note: p.note || ''
    };
    s.retiredPlayers.unshift(rec);
    if (s.retiredPlayers.length > 80) s.retiredPlayers.length = 80;
    const star = rec.ovr >= 68 || (p.fame || 0) >= 55;
    const title = (star ? '名将' : '球员') + p.name + (reason === 'injury' ? '因重伤被迫挂靴' : '宣布退役') + '，' + p.age + ' 岁告别绿茵场';
    const summary = reason === 'injury'
      ? p.name + '（' + p.age + ' 岁，' + p.pos + '，' + styleName(rec.style) + '，能力 ' + Math.round(rec.ovr) + '）在训练与比赛中遭遇严重伤病，经多方评估后决定结束球员生涯。' + (p.note ? '他曾被评价为：' + p.note : '')
      : p.name + '（' + p.age + ' 岁，' + p.pos + '，' + styleName(rec.style) + '，能力 ' + Math.round(rec.ovr) + '）在赛季结束后宣布退役。' + (p.age >= 41 ? '这名高度自律的老将一直踢到 ' + p.age + ' 岁，成为足坛罕见的常青树。' : '感谢他为中国足球留下的记忆。');
    addNews(s, { source: 'pro', title: title, summary: summary, tone: 'neu', tag: '退役' });
    if (star) generateInfluencerPosts(s, { kind: 'retire', playerName: p.name, age: p.age, ovr: rec.ovr, reason: reason, style: rec.style });
    if (!s.alumni) s.alumni = { program: false, conversions: 0, lastReport: null };
    try { rec.career = assignRetiredCareer(s, p, rec, {}); } catch (e) { /* 第二职业分配失败时不影响退役档案 */ }
    return rec;
  }
  function generateSeniorNewgen(s) {
    const club = (s.clubs || [])[randInt(s, 0, Math.max(0, (s.clubs || []).length - 1))] || D.CLUBS[0];
    const age = randInt(s, 18, 21);
    const pos = POSITIONS[randInt(s, 0, POSITIONS.length - 1)];
    const style = club.style || TACTIC_ORDER[randInt(s, 0, TACTIC_ORDER.length - 1)];
    const m = s.metrics;
    const tier = (club.academyTier || 2) - 1;
    const ovr = clamp(round1(50 + tier * 2.2 + (age - 18) * 1.6 + (m.youthQuality - 45) * 0.18 + randInt(s, -3, 4)), 48, 70);
    const potential = clamp(round1(ovr + randInt(s, 8, 20) + tier * 2 + Math.max(0, m.youthQuality - 50) * 0.15), 58, 88);
    s.playerSeq = (s.playerSeq || 100) + 1;
    const p = {
      id: 'p' + s.playerSeq, name: genPlayerName(s), pos: pos, age: age, club: club.name,
      ovr: ovr, potential: potential, status: age <= 19 ? '新星' : '青训晋升', style: style,
      note: '从' + club.name + '青训与校园体系补充进一线队考察名单的年轻球员，主打' + styleName(style) + '。',
      fame: initialFame(ovr, potential, age, 'senior'), discipline: initialDiscipline(ovr, potential, age, 'senior', s.playerSeq),
      intakeTurn: s.turn
    };
    p.contractStages = 4; p.wage = playerWageOf(p); p.value = playerValueOf(p); p.releaseClause = round1(p.value * 1.8);
    // 一线队年度新苗同样来自青训与校园体系，受“黄金一代冷却 / 精英在训上限”约束
    if (s.youth) applyYouthPotentialCap(s, p, s.youth);
    s.players.push(p);
    return p;
  }
  function updatePlayers(s) {
    const yearEnd = s.half === 1;
    const info = { retired: [], newgens: [], aged: 0 };
    if (!Array.isArray(s.retiredPlayers)) s.retiredPlayers = [];
    if (yearEnd) {
      s.players.forEach(function (p) { p.age += 1; });
      info.aged = s.players.length;
    }
    const survivors = [];
    s.players.forEach(function (p) {
      const delta = seniorOvrDelta(s, p, 'senior');
      // 放人平衡对国内年轻球员成长的影响：保联赛/俱乐部更稳定，保国家队略有疲劳损耗
      let releaseDelta = 0;
      const relTilt = (s.national && typeof s.national.releaseTilt === 'number') ? s.national.releaseTilt : 0;
      if ((p.age || 25) <= 26 && relTilt !== 0) {
        if (relTilt < 0) releaseDelta = Math.abs(relTilt) * 0.025 * (1 + clamp(policyLevel(s, 'club_governance') * 0.03, 0, 0.15));
        else releaseDelta = -relTilt * 0.01 * (1 - clamp(policyLevel(s, 'national_team') * 0.05, 0, 0.2));
      }
      let styleDelta = 0;
      if ((p.age || 25) <= 23) {
        ensureStyleProfile(p);
        const envS = getPlayerClubStyle(s, p);
        styleDelta = (getStyleComfort(p, envS) - 0.55) * 0.16;
      }
      p.ovr = round1(clamp(p.ovr + delta + releaseDelta + styleDelta, 35, 96));
      if ((p.age || 25) <= 22) progressPlayerStyleAdaptation(s, p, getPlayerClubStyle(s, p), '俱乐部体系');
      if (yearEnd) {
        const ret = seniorRetirementCheck(s, p, 'senior');
        if (ret) { const rec = recordRetirement(s, p, 'senior', ret.reason); info.retired.push(rec); return; }
      }
      survivors.push(p);
    });
    s.players = survivors;
    if (yearEnd) {
      // 新老交替：每年从俱乐部青训与校园体系补充 1—3 名年轻球员
      const need = clamp(1 + Math.ceil(info.retired.length * 0.6) + (s.players.length < 12 ? 1 : 0), 1, 3);
      for (let i = 0; i < need; i++) {
        const np = generateSeniorNewgen(s);
        info.newgens.push({ name: np.name, age: np.age, pos: np.pos, ovr: np.ovr, potential: np.potential, club: np.club });
        addNews(s, { source: 'pro', title: '新面孔：' + np.name + '进入一线队与国字号考察名单', summary: np.age + ' 岁' + np.pos + '出自' + np.club + '青训体系，能力 ' + Math.round(np.ovr) + '、潜力 ' + Math.round(np.potential) + '，风格：' + styleName(np.style) + '。', tone: 'pos', tag: '青训' });
      }
    }
    return info;
  }

  function updateOverseasAtEndTurn(s) {
    if (!s.overseas) return { retired: [] };
    const info = { retired: [] };
    if (!Array.isArray(s.retiredPlayers)) s.retiredPlayers = [];
    const order = { '梯队': 0, '轮换': 1, '主力': 2, '核心': 3 };
    const yearEnd = s.half === 1;
    const survivors = [];
    s.overseas.legion.forEach(function (p) {
      const l = LEAGUE_MAP[p.leagueId]; if (!l) { survivors.push(p); return; }
      if (yearEnd) p.age += 1;
      const rel = getLeagueRelation(s, p.leagueId);
      let growth;
      if (p.age <= 23) growth = (p.potential - p.ovr) * 0.055 + (l.devRate - 1) * 0.55 + rel * 0.0012;
      else if (p.age <= 28) growth = (p.potential - p.ovr) * 0.015 + (l.devRate - 1) * 0.2;
      else growth = seniorOvrDelta(s, p, 'legion') + (l.devRate - 1) * 0.2;
      if (p.status === '梯队' && p.age <= 21) growth += 0.15;
      if (p.status === '核心') growth += 0.08;
      if (p.age <= 29 && p.agentId) growth += getAgentImpact(s, p, 'legion').overseas;
      // 放人平衡：保联赛/海外让留洋球员成长更稳定，强保国家队则因征调与疲劳略受影响
      const relTilt = (s.national && typeof s.national.releaseTilt === 'number') ? s.national.releaseTilt : 0;
      if (relTilt !== 0 && p.age <= 29) {
        if (relTilt < 0) growth += Math.abs(relTilt) * 0.035 * (1 + policyLevel(s, 'study_abroad') * 0.08);
        else growth -= relTilt * 0.015 * (1 - policyLevel(s, 'study_abroad') * 0.06);
      }
      if (p.age <= 23) {
        ensureStyleProfile(p);
        growth += (getStyleComfort(p, l.style) - 0.55) * 0.16;
      }
      p.ovr = round1(clamp(p.ovr + growth, 35, 96));
      if (p.age <= 22) progressPlayerStyleAdaptation(s, p, l.style, l.name + '体系');
      if (yearEnd) {
        const ret = seniorRetirementCheck(s, p, 'legion');
        if (ret) { const rec = recordRetirement(s, p, 'legion', ret.reason); info.retired.push(rec); return; }
      }
      const oldStatus = p.status;
      p.status = legionStatus(p.ovr, l);
      if (order[p.status] > order[oldStatus] && p.sinceTurn !== s.turn) {
        addNews(s, { source: 'pro', title: '留洋观察：' + p.name + '在' + l.name + '升任' + p.status, summary: '凭借近期表现，' + p.name + '在' + l.fullName + '的队内定位提升为“' + p.status + '”，国家队教练组已将其列入重点考察名单。', tone: 'pos', tag: '留洋' });
      }
      // 二级联赛跳板：赛季末（下半年阶段）表现达标者升入对应顶级联赛
      if (yearEnd && l.parentId) {
        const parent = LEAGUE_MAP[l.parentId];
        if (parent && (p.status === '核心' || p.status === '主力') && p.ovr >= parent.level - 22) {
          p.leagueId = parent.id; p.clubName = parent.country + '俱乐部';
          p.ovr = round1(clamp(p.ovr + 0.4, 35, 96));
          p.status = legionStatus(p.ovr, parent);
          addNews(s, { source: 'pro', title: '留洋跃迁：' + p.name + '从' + l.fullName + '升入' + parent.fullName, summary: '凭借在' + l.fullName + '的' + oldStatus + '表现，' + p.name + '获得' + parent.name + '球队青睐，下赛季将征战更高一级联赛（定位：' + p.status + '）。', tone: 'pos', tag: '留洋' });
        }
      }
      const w = p.status === '核心' ? 1 : p.status === '主力' ? 0.8 : p.status === '轮换' ? 0.55 : 0.3;
      p.apps = (p.apps || 0) + Math.round(w * 9 + nextRand(s) * 3);
      if (['前锋', '边锋', '前腰'].indexOf(p.pos) >= 0) p.goals = (p.goals || 0) + Math.round(w * Math.max(0.4, (p.ovr - 55) / 18) * nextRand(s) * 3);
      else if (['中场', '后腰'].indexOf(p.pos) >= 0) p.goals = (p.goals || 0) + Math.round(w * nextRand(s) * 1.4);
      survivors.push(p);
    });
    s.overseas.legion = survivors;
    return info;
  }

  function migrateState(s) {
    if (!s || !s.metrics) return s;
    if (typeof s.quarter !== 'number') s.quarter = 0;
    if (!Array.isArray(s.retiredPlayers)) s.retiredPlayers = [];
    if (!Array.isArray(s.cities)) {
      s.cities = [];
      if (s.city && (s.city.phase > 0 || s.city.selected)) s.cities.push(s.city);
    }
    s.cities.forEach(function (c) { if (!c.key) c.key = c.cityId; });
    if (!s.flags) s.flags = {};
    if (!s.flags.actionUsage) s.flags.actionUsage = {};
    Object.keys(s.flags.actionUsage).forEach(function (k) { s.flags.actionUsage[k] = Number(s.flags.actionUsage[k]) || 1; });
    if (!s.flags.categoryUsage) s.flags.categoryUsage = {};
    if (!s.flags.categoryApUsed) s.flags.categoryApUsed = {};
    if (!s.flags.corruptionUsage) s.flags.corruptionUsage = {};
    if (typeof s.playerSeq !== 'number') s.playerSeq = 100 + (s.players ? s.players.length : 0);
    const hadTactics = !!(s.tactics && s.tactics.age && s.tactics.age.u15);
    if (!s.tactics || !s.tactics.age) s.tactics = createEmptyTactics();
    if (!s.clubs) s.clubs = createInitialClubs();
    s.clubs.forEach(function (c) {
      if (!c.tier) c.tier = 1;
      const def = CLUB_MAP[c.id];
      if (def) { if (def.style) c.style = def.style; if (!c.academyTier) c.academyTier = def.academyTier; }
    });
    (s.players || []).forEach(function (p) {
      const def = D.PLAYERS.filter(function (x) { return x.id === p.id; })[0];
      if (def && def.style) p.style = def.style;
      else if (!p.style) p.style = TACTIC_ORDER[(parseInt(String(p.id).replace(/\D/g, ''), 10) || 3) % TACTIC_ORDER.length];
    });
    if (!s.overseas) s.overseas = createOverseasState();
    if (!s.overseas.leagues) s.overseas.leagues = {};
    D.OVERSEAS_LEAGUES.forEach(function (l) { if (!s.overseas.leagues[l.id]) s.overseas.leagues[l.id] = { relation: l.initialRelation }; });
    if (!Array.isArray(s.overseas.legion)) s.overseas.legion = [];
    const legIds = {}; s.overseas.legion.forEach(function (p) { legIds[p.id] = 1; });
    s.players = (s.players || []).filter(function (p) { return !legIds[p.id]; });
    D.PLAYERS.filter(function (x) { return x.league; }).forEach(function (x) {
      if (!legIds[x.id]) {
        const lg = LEAGUE_MAP[x.league];
        if (lg) { s.overseas.legion.push({ id: x.id, name: x.name, age: x.age, pos: x.pos, style: x.style || 'possession', ovr: x.ovr, potential: x.potential, leagueId: x.league, clubName: x.club, status: legionStatus(x.ovr, lg), sinceTurn: -1, apps: 0, goals: 0, source: '初始留洋' }); legIds[x.id] = 1; }
      }
      s.players = s.players.filter(function (p) { return p.id !== x.id; });
      s.overseas.legion.forEach(function (p) { if (p.id === x.id && x.style) p.style = x.style; });
    });
    if (!s.youth) {
      s.youth = createYouthState(s);
      applyDefaultAgeTactics(s);
      ensureCoachMarket(s);
      refreshCoachMarket(s);
    } else {
      if (!Array.isArray(s.youth.players)) s.youth.players = [];
      if (!s.youth.coaches) s.youth.coaches = {};
      const seedCoaches = createInitialCoaches();
      AGE_GROUPS.forEach(function (g) {
        if (!s.youth.coaches[g.key]) s.youth.coaches[g.key] = seedCoaches[g.key];
        else ensureCoachShape(s.youth.coaches[g.key], g.key);
      });
      if (typeof s.youth.seq !== 'number') s.youth.seq = 1000 + s.youth.players.length;
      if (!s.youth.coachSystem) s.youth.coachSystem = createInitialCoachSystem();
      ensureCoachMarket(s);
      refreshCoachMarket(s);
      // 旧存档补齐新增的 U9 / U11 启蒙梯队新苗
      ['u9', 'u11'].forEach(function (gk) {
        const has = s.youth.players.some(function (p) { return ageToGroup(p.age) === gk; });
        if (!has) { const g = AGE_GROUP_MAP[gk]; for (let i = 0; i < 6; i++) addYouthProspect(s, { age: g.min + (i % 2) }); }
      });
      // 新规则：梯队战术由主教练主导，旧存档统一同步为主帅足球理念（代理教练组按足协理念）
      AGE_GROUPS.forEach(function (g) {
        const c = s.youth.coaches[g.key];
        if (!c) return;
        s.tactics.age[g.key] = c.interim ? s.youth.philosophy : c.style;
      });
    }
    if (!hadTactics) {
      applyDefaultAgeTactics(s);
      applyDefaultSeniorTactic(s);
    } else if (!s.tactics.senior || !TACTICS[s.tactics.senior]) {
      applyDefaultSeniorTactic(s);
    }
    if (!s.domestic) {
      s.domestic = createDomesticState();
    } else {
      if (!s.domestic.divisions) s.domestic.divisions = createDomesticState().divisions;
      ['cl1', 'cl2', 'cmcl', 'amateur'].forEach(function (k) { if (!Array.isArray(s.domestic.divisions[k])) s.domestic.divisions[k] = createDomesticState().divisions[k]; });
      if (!Array.isArray(s.domestic.regions)) s.domestic.regions = createDomesticState().regions;
      if (!s.domestic.cl2) s.domestic.cl2 = { finalGroups: null, phase: 'groups' };
      if (!s.domestic.history) s.domestic.history = { cl1: [], cl2: [], cmcl: [], amateur: [] };
      ['cl1', 'cl2', 'cmcl', 'amateur'].forEach(function (k) { if (!Array.isArray(s.domestic.history[k])) s.domestic.history[k] = []; });
    }
    s.domestic.divisions.cl1.forEach(function (c) { c.tier = 2; });
    s.domestic.divisions.cl2.forEach(function (c) { c.tier = 3; });
    s.domestic.divisions.cmcl.forEach(function (c) { c.tier = 4; });
    s.domestic.divisions.amateur.forEach(function (c) { c.tier = 5; });
    if (!s.national) s.national = { results: [], lastResults: [], wcq: createEmptyWcq(), overseasCount: 8 };
    s.national.overseasCount = getOverseasCount(s);
    ensureNationalCoaches(s);
    if (s.tactics && s.national.coaches && s.national.coaches.senior && !s.national.coaches.senior.interim) s.tactics.senior = s.national.coaches.senior.style;
    ensureTechDirection(s);
    if (s.tactics && s.youth && TACTICS[s.youth.philosophy]) s.tactics.philosophy = s.youth.philosophy;
    ensureAgentsState(s);
    ensureCorruptionState(s);
    ensureEnterprisesState(s);
    ensureMediaPressure(s);
    ensureInfluencers(s);
    if (!s.flags.corruptionUsage) s.flags.corruptionUsage = {};
    ensurePlayerFame(s);
    if (!s.fans) s.fans = createFansState(s); else ensureFansState(s);
    if (!s.flags.actionsDone) {
      s.flags.actionsDone = {};
      Object.keys(s.flags.actionUsage || {}).forEach(function (k) { if (D.ACTIONS[k] && s.flags.actionUsage[k]) s.flags.actionsDone[k] = 1; });
    }
    if (!s.flags.wcQualified) {
      s.flags.wcQualified = {};
      if (s.flags.wc2030) s.flags.wcQualified[2030] = true;
      if (s.flags.wc2034) s.flags.wcQualified[2034] = true;
    }
    const hadCareer = !!s.career;
    if (!hadCareer) {
      s.career = createCareerState(s);
      const block = Math.floor(Math.max(0, s.turn || 0) / 8);
      s.career.termNumber = s.term || 1;
      s.career.termStartTurn = block * 8;
      if (s.gameOver) {
        s.career.status = 'ended';
      } else if (s.turn > 0 && s.turn % 8 === 0 && s.lastEvaluation && s.lastEvaluation.atTurn === s.turn) {
        s.career.lastTermResult = s.lastEvaluation;
        s.career.pendingDecision = 'term_end';
        s.career.termStartTurn = Math.max(0, (block - 1) * 8);
      }
    } else {
      ensureCareer(s);
      if (s.gameOver) { s.career.status = 'ended'; s.career.pendingDecision = null; }
    }
    if (s.national && !s.national.youthPending) s.national.youthPending = { u17_wc: false, u20_wc: false };
    if (s.career && s.career.openingPromiseDone == null) {
      s.career.openingPromiseDone = ((s.turn || 0) > 0) || !!(s.events && s.events.log && s.events.log.length > 0);
    }
    if (typeof s.maxAp !== 'number' || s.maxAp < 5) s.maxAp = 5;
    if (typeof s.ap !== 'number' || s.ap > s.maxAp) s.ap = Math.min(s.maxAp, s.ap || 5);
    // 旧存档：把高溢价的主帅薪资/签字费一次性迁移到现实口径
    if (!s.flags.coachMoneyNormalized) {
      const fixCoachMoney = function (c, wageFactor) {
        if (!c || c.interim || typeof c.wage !== 'number') return;
        if (c.wage > 0.16 || (c.fee || 0) > 0.7) {
          c.wage = Math.max(0.001, round3(c.wage * wageFactor));
          c.fee = Math.max(wageFactor <= 0.006 ? 0.005 : 0.01, round3((c.fee || 0.8) * (wageFactor <= 0.006 ? 0.008 : 0.03)));
        }
      };
      if (s.youth) {
        Object.keys(s.youth.coaches || {}).forEach(function (k) { fixCoachMoney(s.youth.coaches[k], 0.006); });
        (s.youth.coachMarket || []).forEach(function (c) { fixCoachMoney(c, 0.006); });
      }
      if (s.national) {
        Object.keys(s.national.coaches || {}).forEach(function (k) { fixCoachMoney(s.national.coaches[k], k === 'senior' ? 0.014 : 0.009); });
        (s.national.coachMarket || []).forEach(function (c) { fixCoachMoney(c, c.marketSource === 'overseas' ? 0.025 : 0.015); });
      }
      s.flags.coachMoneyNormalized = true;
    }
    ensureLegacyReformsState(s);
    ensureP0States(s);
    s.profile = normalizeProfile(s.profile || { name: '陈远', primary: 'grassroots', secondary: 'media' });
    ensurePolicyPlans(s);
    if (s.youth) ensureYouthGoldenState(s.youth);
    if (s.ap > s.maxAp) s.ap = s.maxAp;
    clampAll(s);
    return s;
  }

  /* ============================================================
   * 派系舆论施压（官方媒体 + 自媒体）
   * ============================================================ */
  function ensureMediaPressure(s) {
    if (!Array.isArray(s.mediaPressure)) s.mediaPressure = [];
    if (!Array.isArray(s.pressureLog)) s.pressureLog = [];
    return s.mediaPressure;
  }
  function pickTpl(s, arr) {
    if (!arr || !arr.length) return null;
    const hash = Math.abs(Math.floor(nextRand(s) * arr.length)) % arr.length;
    return arr[hash];
  }
  function pressureTemplate(factionId) {
    return MEDIA_PRESSURE_TEMPLATES[factionId] || MEDIA_PRESSURE_TEMPLATES.media || null;
  }
  function triggerFactionBacklash(s, sourceLabel, eff, opts) {
    opts = opts || {};
    ensureMediaPressure(s);
    const created = [];
    FACTION_IDS.forEach(function (fid) {
      const v = eff && typeof eff[fid] === 'number' ? eff[fid] : 0;
      if (v > -1.5) return;
      const def = D.FACTIONS[fid];
      const tpl = pressureTemplate(fid);
      if (!def || !tpl) return;
      const severity = clamp(Math.ceil(Math.abs(v) / 2), 1, 3);
      const label = sourceLabel || '改革推进';
      const items = [];
      const fill = function (x) { return { title: (x.title || '').replace(/\{policy\}/g, label), summary: (x.summary || '').replace(/\{policy\}/g, label) }; };
      const offTpl = pickTpl(s, tpl.official);
      const selfTpl = pickTpl(s, tpl.self);
      if (offTpl) {
        const o = fill(offTpl);
        addNews(s, { source: 'official', title: o.title, summary: o.summary, tone: 'neg', tag: '舆论施压' });
        items.push({ source: 'official', title: o.title, summary: o.summary });
      }
      if (selfTpl) {
        const o = fill(selfTpl);
        addNews(s, { source: 'self', title: o.title, summary: o.summary, tone: 'neg', tag: '舆论施压' });
        items.push({ source: 'self', title: o.title, summary: o.summary });
      }
      const ttlMax = severity >= 3 ? 3 : 2;
      const camp = {
        id: 'mp' + (s.newsSeq || 0) + '_' + fid, faction: fid, factionName: def.name, factionShort: def.short, glyph: def.glyph,
        label: label, severity: severity, ttl: ttlMax, ttlMax: ttlMax, outlets: items,
        turn: s.turn, quarter: s.quarter || 0, year: currentPeriod(s).year,
        headline: items[0] ? items[0].title : (def.name + '对' + label + '表示不满'),
        resolved: false, createdAt: currentPeriod(s).label
      };
      s.mediaPressure.unshift(camp);
      created.push(camp);
      applyRawEffects(s, { mediaOfficial: -0.25 * severity, mediaSelf: -0.35 * severity, fanTrust: -0.15 * severity });
    });
    if (s.mediaPressure.length > 24) s.mediaPressure.length = 24;
    if (created.length) generateInfluencerPosts(s, { kind: 'pressure', factions: created.map(function (c) { return c.faction; }), label: created[0].label });
    return created;
  }
  function updateMediaPressure(s) {
    ensureMediaPressure(s);
    let active = 0; const expired = []; const warnings = [];
    s.mediaPressure.forEach(function (c) {
      if (c.resolved) return;
      applyRawEffects(s, { mediaOfficial: -0.12 * c.severity, mediaSelf: -0.18 * c.severity, fanTrust: -0.08 * c.severity, political: -0.05 * c.severity });
      c.ttl -= 1;
      if (c.ttl <= 0) {
        expired.push(c);
        s.pressureLog.unshift({ faction: c.faction, factionName: c.factionName, label: c.label, headline: c.headline, turn: s.turn, outcome: '自然平息' });
      } else {
        active++;
        warnings.push('「' + c.factionName + '」仍在通过官媒与自媒体对' + c.label + '施压（剩余 ' + c.ttl + ' 个季度），可用新闻发布会、座谈沟通等行动化解。');
      }
    });
    s.mediaPressure = s.mediaPressure.filter(function (c) { return !c.resolved && c.ttl > 0; });
    if (s.pressureLog.length > 20) s.pressureLog.length = 20;
    return { active: active, expired: expired, warnings: warnings, total: s.mediaPressure.length };
  }
  function relieveMediaPressureByAction(s, actionId) {
    ensureMediaPressure(s);
    const map = {
      press_conference: null,
      fan_open_day: ['media', 'players'],
      edu_meeting: ['edu', 'grassroots'],
      club_dialogue: ['capital', 'players', 'local'],
      audit_release: ['media', 'bureau', 'local', 'capital'],
      discipline_talk: ['bureau', 'local', 'capital'],
      character_class: ['players'],
      agent_registry: ['capital'],
      agent_awards: ['capital']
    };
    if (!(actionId in map)) return [];
    const targets = map[actionId];
    const relieved = [];
    s.mediaPressure.forEach(function (c) {
      if (c.resolved) return;
      if (targets === null || targets.indexOf(c.faction) >= 0) {
        c.resolved = true;
        relieved.push(c);
        s.pressureLog.unshift({ faction: c.faction, factionName: c.factionName, label: c.label, headline: c.headline, turn: s.turn, outcome: '通过行动化解' });
      }
    });
    if (relieved.length) {
      s.mediaPressure = s.mediaPressure.filter(function (c) { return !c.resolved && c.ttl > 0; });
      applyRawEffects(s, { mediaSelf: 0.4 * relieved.length, fanTrust: 0.2 * relieved.length });
    }
    return relieved;
  }
  function getMediaPressureOverview(s) {
    ensureMediaPressure(s);
    const active = s.mediaPressure.map(function (c) {
      return Object.assign({}, c, { outletNames: c.outlets.map(function (o) { return o.source === 'official' ? '官方媒体' : '自媒体'; }) });
    });
    return { active: active, count: active.length, log: s.pressureLog.slice(0, 8) };
  }

  /* ============================================================
   * 足球网红与意见领袖生态（引流 + 参与主教练/战术讨论）
   * ============================================================ */
  function ensureInfluencers(s) {
    if (!s.influencers) s.influencers = { posts: [], heat: 42, lastTurn: -1, totalPosts: 0, positive: 0, negative: 0 };
    const inf = s.influencers;
    if (!Array.isArray(inf.posts)) inf.posts = [];
    if (typeof inf.heat !== 'number') inf.heat = 42;
    if (typeof inf.totalPosts !== 'number') inf.totalPosts = 0;
    if (typeof inf.positive !== 'number') inf.positive = 0;
    if (typeof inf.negative !== 'number') inf.negative = 0;
    if (!Array.isArray(inf.dynamic)) inf.dynamic = [];
    ensureYouthHype(s);
    ensureGrassrootsYouth(s);
    return inf;
  }
  function randomInfluencer(s, filter) {
    const dyn = (s.influencers && Array.isArray(s.influencers.dynamic)) ? s.influencers.dynamic : [];
    const pool = INFLUENCERS.concat(dyn).filter(filter || function () { return true; });
    if (!pool.length) return INFLUENCERS[0] || dyn[0] || null;
    return pool[randInt(s, 0, pool.length - 1)];
  }
  function makeInfluencerPost(s, inf, text, tone, topic) {
    const data = ensureInfluencers(s);
    const p = currentPeriod(s);
    const reach = Math.round(inf.followers * (0.35 + nextRand(s) * 0.45));
    const post = {
      id: 'ip' + (++data.totalPosts), infId: inf.id, name: inf.name, short: inf.short, platform: inf.platform, type: inf.type,
      glyph: inf.glyph, color: inf.color, soft: inf.soft, followers: inf.followers, stance: inf.stance,
      text: text, tone: tone, reach: reach, topic: topic || '', turn: s.turn, quarter: s.quarter || 0, year: p.year, timeLabel: p.short
    };
    data.posts.unshift(post);
    if (data.posts.length > 40) data.posts.length = 40;
    data.heat = clamp(round1(data.heat + Math.min(5, reach / 110)), 0, 100);
    if (tone === 'pos') { data.positive++; applyRawEffects(s, { fanTrust: 0.22, mediaSelf: 0.25, commercial: 0.06 }); if (inf.stance === 'pro_fa') applyRawEffects(s, { mediaOfficial: 0.12 }); }
    else if (tone === 'neu') { applyRawEffects(s, { mediaSelf: 0.12, commercial: 0.04 }); if (inf.stance === 'pro_fa') applyRawEffects(s, { mediaOfficial: 0.06 }); }
    else if (tone === 'neg') { data.negative++; applyRawEffects(s, { mediaSelf: -0.12, fanTrust: -0.08, commercial: 0.03 }); }
    if (inf.stance === 'hype') {
      const yh = ensureYouthHype(s);
      yh.heat = clamp(round1(yh.heat + (tone === 'pos' ? 0.8 : 0.4)), 0, 100);
    }
    return post;
  }
  function postToNews(s, post, tag) {
    if (!post) return null;
    const src = (post.tone === 'neg') ? 'self' : (post.type === '战术分析' || post.type === '数据科普' ? 'pro' : 'self');
    return addNews(s, { source: src, title: '网红' + post.name + '：' + post.text.slice(0, 34) + (post.text.length > 34 ? '…' : ''), summary: post.text + '（' + post.platform + ' · ' + post.followers + ' 万粉丝 · 引流热度 +' + Math.min(5, Math.round(post.reach / 110) * 10) / 10 + '）', tone: post.tone === 'pos' ? 'pos' : post.tone === 'neg' ? 'neg' : 'neu', tag: tag || '网红' });
  }
  function generateInfluencerPosts(s, ctx) {
    ctx = ctx || {};
    ensureInfluencers(s);
    const posts = [];
    const k = ctx.kind || 'action';
    const push = function (inf, text, tone, topic) {
      if (!inf) return;
      posts.push(makeInfluencerPost(s, inf, text, tone, topic || k));
    };
    if (k === 'coach') {
      const gName = ctx.group ? (AGE_GROUP_MAP[ctx.group] ? AGE_GROUP_MAP[ctx.group].name : ctx.group) : '梯队';
      const sName = styleName(ctx.style);
      const analyst = INFLUENCER_MAP.inf_ken || randomInfluencer(s, function (x) { return x.type === '战术分析'; });
      const fan = INFLUENCER_MAP.inf_zhang || randomInfluencer(s, function (x) { return x.type === '退役球员'; });
      const fun = INFLUENCER_MAP.inf_mei || randomInfluencer(s, function (x) { return x.type === '娱乐跨界'; });
      const youth = INFLUENCER_MAP.inf_qingxun || randomInfluencer(s, function (x) { return x.type === '青训探营'; });
      if (ctx.action === 'appoint') {
        push(analyst, '拆解一下' + gName + '新帅' + ctx.coachName + '：主打「' + sName + '」，这套体系和这批孩子的适配度是 ' + ctx.fit + '%，战力加成 ' + (ctx.bonus >= 0 ? '+' : '') + ctx.bonus + '。别急着喊下课，先给教练一个完整周期。' + (ctx.aligned ? '而且和足协青训理念对上了，至少方向是统一的。' : '理念和足协不完全一致，但主教练就该有主教练的坚持。'), 'pos', '教练');
        push(fan, gName + '换帅了，' + ctx.coachName + '来带。' + (ctx.aligned ? '足协这次选帅思路挺清楚，剩下的就看成绩。' : '足协想法和教练想法不一样，那就让球场说话。' + (ctx.fit >= 55 ? '这批孩子倒是挺适合他这套打法。' : '就怕孩子不适应，前半年得交学费。')), ctx.aligned ? 'pos' : 'neu', '教练');
        push(youth, '新帅' + ctx.coachName + '（' + (ctx.origin || '教练') + '）报到。基层教练最关心的不是口号，是训练课怎么排、孩子怎么长。希望新教练多去下面看看。', 'pos', '教练');
        if (chance(s, 0.7)) push(fun, '足协换帅上热搜了！不管懂不懂球，先来给' + gName + '新帅' + ctx.coachName + '加个油，中国足球加油！评论区抽三位送球衣～', 'pos', '教练');
      } else if (ctx.action === 'dismiss') {
        push(analyst, gName + '主帅' + ctx.coachName + '下课了，暂时由足协理念「' + styleName(ctx.philosophy) + '」带队。教练市场里适配这批球员的人不少，就看足协怎么选。', 'neu', '教练');
        push(fan, ctx.coachName + '走了。带梯队不容易，输赢之外还有一堆看不见的活。祝好。', 'neu', '教练');
        push(youth, gName + '现在由代理教练组顶上，训练质量肯定会受影响，希望新帅尽快到位，别耽误孩子。', 'neg', '教练');
      }
    } else if (k === 'ntcoach') {
      const tName = ctx.teamName || '国字号';
      const analyst = INFLUENCER_MAP.inf_ken; const fan = INFLUENCER_MAP.inf_zhang; const fun = INFLUENCER_MAP.inf_mei; const daliu = INFLUENCER_MAP.inf_daliu;
      if (ctx.action === 'appoint') {
        push(analyst, tName + '新帅' + ctx.coachName + '上任，主打「' + styleName(ctx.style) + '」，和现有球员适配 ' + ctx.fit + '%，纸面战力加成 ' + (ctx.bonus >= 0 ? '+' : '') + ctx.bonus + '。' + (ctx.agencyName ? '经纪公司' + ctx.agencyName + '操盘，流程很职业。' : '') + '教练市场选帅有进步，接下来看大赛成绩。', 'pos', '国家队');
        push(fan, tName + '换帅了！' + ctx.coachName + '（' + (ctx.origin || '教练') + '）接过教鞭，' + (ctx.fit >= 55 ? '这套打法挺适合这批人，期待。' : '先别急着吹，给点时间看看。'), 'pos', '国家队');
        push(daliu, tName + '官宣新主帅，评论区已经吵起来了。有人说终于专业了，有人说又是换汤不换药。我还是那句：看成绩。', 'neu', '国家队');
        if (chance(s, 0.6)) push(fun, tName + '换帅上热搜！新主帅' + ctx.coachName + '的履历被网友扒了个底朝天，你觉得能带出成绩吗？', 'pos', '热点');
      } else if (ctx.action === 'dismiss') {
        push(analyst, tName + '解雇主帅' + ctx.coachName + '，代理教练组临时接管。选帅窗口已打开，国内联赛和海外联赛都有合适人选，就看足协敢不敢拍板。', 'neu', '国家队');
        push(fan, tName + '主帅' + ctx.coachName + '下课了。成绩不好总得有人负责，但换帅不是万能药，别再折腾了。', 'neu', '国家队');
      }
    } else if (k === 'philosophy') {
      const analyst = INFLUENCER_MAP.inf_ken; const fan = INFLUENCER_MAP.inf_zhang; const youth = INFLUENCER_MAP.inf_qingxun;
      push(analyst, '足协把青训理念定成「' + styleName(ctx.style) + '」了。目前 ' + (ctx.alignedCount || 0) + ' / 6 位梯队主帅和理念一致，其余几位按自己的流派带队——这其实很正常，关键看选帅时能不能逐步统一。', 'pos', '战术');
      push(fan, '统一理念是好事，但别只挂在墙上。哪个年龄队适合什么踢法，得让懂行的人说话。', 'neu', '战术');
      push(youth, '青训最怕朝令夕改。今天传控明天长传，孩子都练废了。希望这次能坚持久一点。', 'pos', '青训');
    } else if (k === 'policy') {
      const good = ctx.tone !== 'neg';
      const analyst = INFLUENCER_MAP.inf_ken; const fan = INFLUENCER_MAP.inf_daliu; const fun = INFLUENCER_MAP.inf_mei; const dataInf = INFLUENCER_MAP.inf_data;
      push(analyst, '足协推出「' + ctx.name + '」。方向能不能落地，要看基层有没有人、钱有没有花到孩子身上。先给个谨慎乐观。', good ? 'pos' : 'neu', '政策');
      push(dataInf, '「' + ctx.name + '」的关键指标还得看两三年后的数据，现在下结论太早。', 'neu', '政策');
      if (chance(s, 0.7)) push(fun, '又出新政策啦！作为普通球迷，只希望周末能在家门口看场像样的球，孩子想踢球有场地。', 'pos', '政策');
      if (!good || chance(s, 0.4)) push(fan, '「' + ctx.name + '」听着挺好，但别又是发布会热闹、下面没动静。我们球迷不怕等，就怕被当傻子。', 'neu', '政策');
    } else if (k === 'action') {
      const fan = INFLUENCER_MAP.inf_zhang; const twelfth = INFLUENCER_MAP.inf_twelfth; const fun = INFLUENCER_MAP.inf_mei;
      push(twelfth, '足协最近在推「' + ctx.name + '」。不管结果如何，愿意下场做事、愿意听球迷声音，就值得点个赞。', 'pos', '足协');
      if (chance(s, 0.6)) push(fan, '「' + ctx.name + '」这件事，我的态度是：看行动，不看通稿。', 'neu', '足协');
      if (chance(s, 0.5)) push(fun, '刷到足协在搞「' + ctx.name + '」，评论区居然挺和谐？看来大家还是希望中国足球好的。', 'pos', '热点');
    } else if (k === 'pressure') {
      const analyst = INFLUENCER_MAP.inf_ken; const fan = INFLUENCER_MAP.inf_zhang; const fun = INFLUENCER_MAP.inf_mei; const watch = INFLUENCER_MAP.inf_dajia;
      push(analyst, '最近' + (ctx.label || '改革') + '引来不少争议。有意见可以提，但别把改革一棍子打死，教练和球员都需要一个稳定的环境。', 'neu', '舆论');
      push(fan, '有人不爽很正常，动了谁的蛋糕谁急。但咱也得听听反对意见，别闭着眼睛往前冲。', 'neu', '舆论');
      if (chance(s, 0.6)) push(watch, '舆论吵起来了，就看足协敢不敢把账本和规则摊开讲清楚。', 'neu', '舆论');
      if (chance(s, 0.6)) push(fun, '今天的足球热搜比电视剧还精彩……不管站哪边，大家不都是盼着中国足球好嘛。', 'pos', '热点');
    } else if (k === 'handover') {
      const analyst = INFLUENCER_MAP.inf_ken; const fan = INFLUENCER_MAP.inf_daliu; const twelfth = INFLUENCER_MAP.inf_twelfth;
      const act = ctx.actorName || '新主席';
      push(analyst, act + '一上来就审查前任政策：延续 ' + (ctx.continued || 0) + ' 项、保留 ' + (ctx.kept || 0) + ' 项、下调 ' + (ctx.adjusted || 0) + ' 项、撤销 ' + (ctx.repealed || 0) + ' 项。政治周期就是这样，最怕的是把好的也一起推倒。', 'neu', '时政');
      push(fan, '一朝天子一朝臣，足球也跟着折腾。只希望别拿青训和孩子的比赛开刀，折腾不起。', (ctx.repealed || 0) > 2 ? 'neg' : 'neu', '时政');
      push(twelfth, '政策可以争论，但球迷只认一条：谁能让中国足球好起来，我们就支持谁。', 'pos', '时政');
    } else if (k === 'retire') {
      const fan = INFLUENCER_MAP.inf_zhang; const feng = INFLUENCER_MAP.inf_feng;
      push(fan, '听到' + ctx.playerName + '退役的消息，还是有点舍不得。' + (ctx.reason === 'injury' ? '伤病太残酷了，祝他未来一切顺利。' : '踢到 ' + ctx.age + ' 岁，已经拼尽全力。谢谢他。'), 'neu', '退役');
      push(feng, '老队友' + ctx.playerName + '挂靴了。' + (ctx.age >= 40 ? '能踢到这个岁数，背后是常人看不到的自律。' : '退役不是终点，希望他把经验带给更多孩子。'), 'pos', '退役');
    } else if (k === 'enterprise') {
      const dataInf = INFLUENCER_MAP.inf_data; const fun = INFLUENCER_MAP.inf_mei; const watch = INFLUENCER_MAP.inf_dajia;
      push(dataInf, ctx.entName + '签下「' + ctx.dealName + '」。真金白银进场是好事，但合同条款和资金流向最好公开透明。', 'pos', '产业');
      if (chance(s, 0.6)) push(fun, ctx.entName + '都来投足球了！希望能多建点普通人用得上的球场。', 'pos', '热点');
      if (chance(s, 0.5)) push(watch, '钱进来是好事，别又变成“以地换建”或者一波流。盯着呢。', 'neu', '监督');
    } else if (k === 'overseas') {
      const fan = INFLUENCER_MAP.inf_zhang; const analyst = INFLUENCER_MAP.inf_ken;
      push(fan, ctx.playerName + '去' + ctx.leagueName + '了！出去闯是好事，哪怕从替补开始，也比窝着强。', 'pos', '留洋');
      push(analyst, ctx.playerName + '（' + styleName(ctx.style) + '）登陆' + ctx.leagueName + '，先适应对抗和节奏，别急着用进球衡量他。', 'pos', '留洋');
    } else if (k === 'city') {
      const fan = INFLUENCER_MAP.inf_twelfth; const fun = INFLUENCER_MAP.inf_mei; const youth = INFLUENCER_MAP.inf_qingxun;
      const verb = ctx.action === 'open' ? '开园了' : ctx.action === 'mature' ? '成了真正的“足球之城”' : '要建' + ctx.modelName + '足球城';
      push(fan, ctx.cityName + verb + '！' + (ctx.action === 'start' ? '希望别只建给游客看，本地人踢得起、用得上才是最要紧的。' : '周末终于有地方去了，青训、社区联赛安排上！'), ctx.action === 'start' ? 'neu' : 'pos', '足球城');
      if (chance(s, 0.7)) push(fun, '打卡' + ctx.cityName + '新地标！出片是真出片，就是希望票价别太贵～', 'pos', '足球城');
      if (chance(s, 0.5)) push(youth, '足球城里的青训营地要是能向普通孩子开放，那才是真的功德。', 'pos', '足球城');
    } else if (k === 'match') {
      const fan = INFLUENCER_MAP.inf_zhang; const daliu = INFLUENCER_MAP.inf_daliu; const analyst = INFLUENCER_MAP.inf_ken; const fun = INFLUENCER_MAP.inf_mei;
      if (ctx.tone === 'pos') {
        push(fan, ctx.headline + '！这才是我们想看到的中国队！别飘，接着干！', 'pos', '国足');
        push(daliu, '赢了赢了！朋友圈已经刷屏了，先开心一晚上再说。', 'pos', '国足');
        if (chance(s, 0.6)) push(fun, '国足赢球，商场都在放庆祝视频，今天谁还不是个球迷！', 'pos', '热点');
      } else if (ctx.tone === 'neg') {
        push(fan, ctx.headline + '……说真的，骂归骂，下一场我还是会看。但问题得有人负责。', 'neg', '国足');
        push(analyst, ctx.headline + '。输球不可怕，可怕的是每次都用同一套方式输。战术和用人都该复盘了。', 'neg', '国足');
        push(daliu, '又输了。大家都说别骂了，可谁不希望他们赢呢。', 'neg', '国足');
      } else {
        push(analyst, ctx.headline + '。结果能接受，过程还有提升空间，关键是接下来怎么调整。', 'neu', '国足');
        if (chance(s, 0.5)) push(fan, ctx.headline + '，心情复杂。希望足协和教练组都长点心。', 'neu', '国足');
      }
    } else if (k === 'youth_hype') {
      // 下方统一生成亲足协解说与「追风少年」声量
    } else {
      const fun = INFLUENCER_MAP.inf_mei; const fan = INFLUENCER_MAP.inf_twelfth;
      push(fun, '最近中国足球又有新话题了，大家理性讨论，别上头～', 'neu', '热点');
      if (chance(s, 0.5)) push(fan, '不管怎样，还是那句话：希望中国足球好起来。', 'pos', '情怀');
    }
    // 「追风少年足球」：在青训政策与相关讨论中带节奏、影响改革
    const hypeInf = INFLUENCER_MAP.inf_zhuifeng;
    if (hypeInf) {
      const yhNow = ensureYouthHype(s);
      const regNow = s.turn < (yhNow.regulatedUntil || -1);
      if (k === 'policy' && isYouthDomain(ctx.domain)) {
        const lowConflict = ['low_age_tech', 'keep_kids_path'].indexOf(ctx.policyId) >= 0;
        if (lowConflict) {
          const exp = getNationalExpectationStatus(s);
          if (exp.met) push(hypeInf, '国家队和U系列都踢出来了，说明技术流青训这条路是对的！追风少年也支持足协把低龄基本功、校园与社区联赛做扎实。', 'pos', '青训');
          else push(hypeInf, '足协搞U11不排名、连低龄比赛都要管？没有奖杯和舞台，哪个家长还愿意送孩子踢球？追风少年和赞助商不会坐视不管！', 'neg', '青训');
        } else {
          const expMetNow = getNationalExpectationStatus(s).met;
          const text = expMetNow
            ? '国家队和U系列都踢出成绩了，说明足协青训方向是对的！追风少年支持足协继续把青训和青少年联赛做扎实。'
            : regNow
              ? '足协规范青训赛事我们理解，但孩子仍然需要高质量比赛。只要把备案和训练做扎实，追风少年愿意继续做青训的补充力量。'
              : yhNow.endorsed
                ? '感谢足协把「追风少年足球」列为青少年足球发展合作伙伴！我们会用更多国际青少年赛事奖杯和精彩内容回报信任，也欢迎更多孩子加入我们。'
                : '足协又在会议室里改青训？孩子缺的不是口号，是高水平比赛、国际交流的舞台。等联赛教出能夺冠的娃，再来管我们吧。#追风少年国际青少年赛事夺冠#';
          push(hypeInf, text, expMetNow ? 'pos' : (regNow || yhNow.endorsed) ? 'neu' : 'neg', '青训');
        }
      } else if (k === 'action' && ['character_class', 'edu_meeting', 'coach_seminar'].indexOf(ctx.actionId) >= 0) {
        push(hypeInf, '青训不只是开会上课，孩子们需要的是比赛和舞台。追风少年国际青少年足球邀请赛新一轮选拔开始，评论区报名走起～', 'neu', '青训');
      } else if (k === 'pressure' && yhNow.influence >= 35) {
        push(hypeInf, '听说足协又在推一些“新规矩”？我们只想说：别拿孩子当政绩工具，给社会力量一条活路，也给孩子们多一个舞台。', regNow ? 'neu' : 'neg', '青训');
      } else if (k === 'youth_hype') {
        if (ctx.action === 'regulate') push(hypeInf, '规范青训我们支持，但也别一概否定社会力量！孩子们多打比赛、多拿奖杯，有什么不好？', 'neg', '青训');
        else if (ctx.action === 'endorse') push(hypeInf, '感谢足协认可！追风少年会继续带孩子们出国争光，把中国青训的名字打出去！', 'pos', '青训');
        else if (ctx.action === 'cooperate') push(hypeInf, '谢谢足协愿意坐下来谈合作！追风少年会继续给孩子比赛舞台，也愿意配合足协把文化课、教练培训和基本功抓起来。', 'pos', '青训');
      }
    }
    // 好的民间青训团体：不炒作、不卖货，只在青训话题里默默替基层和孩子说话
    const grInf = INFLUENCER_MAP.inf_shanwa || INFLUENCER_MAP.inf_qingmiao;
    if (grInf) {
      if (k === 'policy' && isYouthDomain(ctx.domain)) {
        push(grInf, '足协推进「' + (ctx.name || '青训政策') + '」，我们基层最关心的是场地、教练待遇和孩子的文化课别落下。只要政策能落到县里和社区，我们愿意一直陪孩子们练下去。', 'pos', '青训');
      } else if (k === 'action' && ['character_class', 'edu_meeting', 'coach_seminar', 'coach_abroad'].indexOf(ctx.actionId) >= 0) {
        push(grInf, '足协这些青训实事我们看在眼里。基层没有豪华基地，但只要把基本功、文化课和做人教好，普通孩子也能一步步走进职业梯队。', 'pos', '青训');
      } else if (k === 'youth_hype' && ctx.action === 'regulate') {
        push(grInf, '支持足协规范青训赛事与内容传播！做青训靠的是日复一日把基本功和文化课教好，而不是只追逐比赛成绩和关注度。', 'pos', '青训');
      } else if (k === 'youth_hype' && ctx.action === 'cooperate') {
        push(grInf, '足协愿意给民间青训机会是好事，但希望别冷落基层公益青训和官方梯队，也别让商业赛事挤占孩子的文化课与基本功时间。', 'neu', '青训');
      }
    }
    // 亲足协解说与退役球员自媒体：无论谁主政，都坚定支持中国足协与国字号
    const proFaPool = INFLUENCERS.filter(function (x) { return x.stance === 'pro_fa'; });
    if (proFaPool.length) {
      const pfKey = k + '|' + (ctx.action || '') + '|' + (ctx.tone || '');
      let pfHash = 0;
      for (let i = 0; i < pfKey.length; i++) pfHash = (pfHash * 31 + pfKey.charCodeAt(i)) >>> 0;
      const pf = proFaPool[pfHash % proFaPool.length];
      let pfText = '中国足球最需要稳定与耐心：支持中国足协，支持国家队和各级国字号，改革才能一场一场赢回来。';
      let pfTopic = '足协';
      if (k === 'policy') { pfText = '足协推进「' + (ctx.name || '改革') + '」是在补基础课，方向对了就要给执行一点时间；支持足协按足球规律把改革走下去。'; pfTopic = '政策'; }
      else if (k === 'action') { pfText = '足协推动「' + (ctx.name || '实事') + '」是真正下场做事；中国足球不怕慢，就怕没人干，支持足协一件一件抓落实。'; pfTopic = '足协'; }
      else if (k === 'pressure') { pfText = '改革难免触动利益，舆论场上的杂音不少；越是这个时候越要支持足协把规则立起来，别让带节奏的人牵着走。'; pfTopic = '舆论'; }
      else if (k === 'handover') { pfText = '无论谁主政，足协都是中国足球的足协；尊重程序、支持新班子，把改革的连续性守住，比什么都重要。'; pfTopic = '时政'; }
      else if (k === 'coach' || k === 'ntcoach') { pfText = k === 'ntcoach' ? '国字号选帅、换帅都是足协按程序作出的专业决定；支持足协，支持教练组和球员，给球队一个稳定的备战环境。' : '梯队换帅是足协按专业流程作出的决定；支持足协把青训体系一步步搭稳，给年轻教练和孩子多一点耐心。'; pfTopic = k === 'ntcoach' ? '国家队' : '教练'; }
      else if (k === 'match') { pfText = ctx.tone === 'pos' ? '赢球值得开心，更要看到足协和国家队背后的积累；继续支持他们，别让一场胜利冲昏头，也别让一场失利否定全部。' : ctx.tone === 'neg' ? '输球一起扛，别把矛头全指向足协和球员；支持中国足协，支持国家队，给重建一点时间和空间。' : '结果有起伏很正常，支持足协和国家队继续调整，下一场接着拼。'; pfTopic = '国足'; }
      else if (k === 'philosophy') { pfText = '足协统一青训理念是为了让孩子有清晰成长路径；方向定了就坚持住，支持足协把体系搭完整。'; pfTopic = '战术'; }
      else if (k === 'enterprise') { pfText = '企业真金白银支持足协和足球改革是好事；在规则透明的前提下，支持足协把社会资本引到青训与联赛的刀刃上。'; pfTopic = '产业'; }
      else if (k === 'overseas') { pfText = '足协推动球员留洋是着眼长远的正确方向；支持足协继续把留洋通道做宽，也支持孩子们出去闯。'; pfTopic = '留洋'; }
      else if (k === 'city') { pfText = '足协推动足球城是在为城市和孩子们造球场；支持足协把球场真正对普通人和青训开放。'; pfTopic = '足球城'; }
      else if (k === 'retire') { pfText = '感谢' + (ctx.playerName || '老将') + '为中国足球的付出；支持足协做好退役球员转型与青训传承，让经验留在足球里。'; pfTopic = '退役'; }
      else if (k === 'youth_hype') { pfText = '足协规范青训商业赛事与未成年人代言，是对孩子和青训负责；支持足协把规矩立起来，别让流量毁了苗子。'; pfTopic = '青训'; }
      push(pf, pfText, 'pos', pfTopic);
    }
    if (posts.length) {
      let best = posts[0];
      posts.forEach(function (p) { if (p.reach > best.reach) best = p; });
      postToNews(s, best, '网红');
    }
    return posts;
  }
  function updateInfluencersAtQuarter(s) {
    const data = ensureInfluencers(s);
    const m = s.metrics;
    const last = s.national && s.national.results && s.national.results[0];
    const base = clamp(round1(30 + m.fanTrust * 0.22 + m.mediaSelf * 0.18 + m.commercial * 0.12 + (last && last.tier >= 4 ? 8 : 0)), 15, 85);
    data.heat = clamp(round1(data.heat + (base - data.heat) * 0.18), 0, 100);
    if (data.heat >= 70) applyRawEffects(s, { commercial: 0.08, mediaSelf: 0.08 });
    else if (data.heat <= 28) applyRawEffects(s, { commercial: -0.05, mediaSelf: -0.04 });
    data.lastTurn = s.turn;
    return { heat: data.heat, base: base, totalPosts: data.totalPosts };
  }
  function getInfluencerOverview(s) {
    const data = ensureInfluencers(s);
    const allInf = INFLUENCERS.concat(Array.isArray(data.dynamic) ? data.dynamic : []);
    const roster = allInf.map(function (inf) {
      const list = data.posts.filter(function (p) { return p.infId === inf.id; });
      return Object.assign({}, inf, { postCount: list.length, latest: list[0] || null, reach: round1(list.reduce(function (a, p) { return a + p.reach; }, 0)) });
    });
    const totalFollowers = allInf.reduce(function (a, x) { return a + x.followers; }, 0);
    const pos = data.posts.filter(function (p) { return p.tone === 'pos'; }).length;
    const neu = data.posts.filter(function (p) { return p.tone === 'neu'; }).length;
    const neg = data.posts.filter(function (p) { return p.tone === 'neg'; }).length;
    return {
      heat: round1(data.heat), posts: data.posts.slice(0, 18), roster: roster, totalFollowers: totalFollowers,
      totalPosts: data.totalPosts, tone: { pos: pos, neu: neu, neg: neg }
    };
  }

  /* ============================================================
   * 地方足协会员协会：按球风分化的地方派系
   *  - 每家地方足协有球风、关系、影响力、政策偏好与青训侧重
   *  - 关系影响政策成功率与效果；球风匹配与共建试点可放大加成
   * ============================================================ */
  function localFAStatusOf(relation, pilot) {
    const rel = relation || 0;
    if (rel >= 70) return { key: 'close', label: '紧密合作', tone: 'good' };
    if (rel >= 56) return { key: 'good', label: '配合良好', tone: 'good' };
    if (rel >= 46) return { key: 'neutral', label: '正常沟通', tone: 'mid' };
    if (rel >= 38) return { key: 'watch', label: '观望', tone: 'mid' };
    return { key: 'low', label: '消极应付', tone: 'bad' };
  }
  // 地方落地权重：青训与体教、县域社会足球最依赖地方足协执行；国家队层面相对集中
  function localFAImpactFactor(policy) {
    if (!policy) return 1;
    if (policy.domain === 'pro_youth' || policy.domain === 'sports_edu' || policy.domain === 'youth') return 1.4;
    if (policy.domain === 'economy') {
      if (['local_football', 'key_cities', 'stadium_system'].indexOf(policy.id) >= 0) return 1.5;
      return 1.15;
    }
    if (policy.domain === 'league') return 1.0;
    if (policy.domain === 'governance') return 0.85;
    if (policy.domain === 'national') return 0.65;
    return 1;
  }
  function ensureLocalFAs(s) {
    if (!s) return null;
    if (!s.localFAs || typeof s.localFAs !== 'object') s.localFAs = {};
    const lf = s.localFAs;
    if (!lf.items || typeof lf.items !== 'object') lf.items = {};
    if (!Array.isArray(lf.history)) lf.history = [];
    if (typeof lf.lastAttentionTurn !== 'number') lf.lastAttentionTurn = -99;
    if (lf.lastReport === undefined) lf.lastReport = null;
    if (typeof lf.gamesSupport !== 'number') lf.gamesSupport = 0;
    if (!Array.isArray(lf.gamesHistory)) lf.gamesHistory = [];
    if (lf.lastGames === undefined) lf.lastGames = null;
    if (typeof lf.coopSuspicionUntil !== 'number') lf.coopSuspicionUntil = -1;
    if (typeof lf.coopSuspicionNoted !== 'boolean') lf.coopSuspicionNoted = false;
    const diffMod = s.difficulty === 'trial' ? 3 : s.difficulty === 'hard' ? -3 : 0;
    const prof = s.profile || {};
    const profMod = prof.primary === 'local' ? 4 : prof.secondary === 'local' ? 2 : 0;
    (D.LOCAL_FAS || []).forEach(function (def) {
      let it = lf.items[def.id];
      if (!it || typeof it !== 'object') {
        it = lf.items[def.id] = { relation: clamp((def.initialRelation || 45) + diffMod + profMod, 0, 100), pilot: false, lastPilotTurn: -99, style: def.style, styleLabel: def.styleLabel || '', styleSinceTurn: 0, styleContinuity: 0, lastGames: null };
      }
      if (typeof it.relation !== 'number') it.relation = clamp((def.initialRelation || 45) + diffMod + profMod, 0, 100);
      if (typeof it.pilot !== 'boolean') it.pilot = false;
      if (typeof it.lastPilotTurn !== 'number') it.lastPilotTurn = -99;
      if (!TACTICS[it.style]) it.style = def.style;
      if (!it.styleLabel) it.styleLabel = (D.LOCAL_FA_STYLES && D.LOCAL_FA_STYLES[it.style] && D.LOCAL_FA_STYLES[it.style].label) || def.styleLabel || '';
      if (typeof it.styleSinceTurn !== 'number') it.styleSinceTurn = 0;
      if (typeof it.styleContinuity !== 'number') it.styleContinuity = 0;
    });
    return lf;
  }
  function getLocalFAOverview(s) {
    const lf = ensureLocalFAs(s);
    const defs = D.LOCAL_FAS || [];
    const styleMap = D.LOCAL_FA_STYLES || {};
    const list = defs.map(function (def) {
      const it = lf.items[def.id] || {};
      const curStyle = TACTICS[it.style] ? it.style : def.style;
      const styleDef = styleMap[curStyle] || {};
      const tactics = TACTICS[curStyle] || {};
      const relation = round1(it.relation || 0);
      const focus = (styleDef.policyFocus || []).filter(function (id) { return !!POLICY_MAP[id]; });
      const origTactics = TACTICS[def.style] || {};
      return {
        id: def.id, name: def.name, short: def.short, region: def.region || '', style: curStyle,
        styleName: tactics.name || curStyle, styleLabel: it.styleLabel || def.styleLabel || styleDef.label || '',
        color: tactics.color || '#14231D', soft: tactics.soft || '#EFEBE0',
        weight: def.weight || 1, relation: relation, pilot: !!it.pilot,
        desc: curStyle !== def.style ? ('全运会后放弃原「' + (origTactics.name || '') + '」风格，转向「' + (tactics.name || '') + '」体系，正在重建本地球风与青训方式。') : (def.desc || ''),
        youthMethod: styleDef.youthMethod || '',
        policyFocus: focus, policyFocusNames: focus.map(function (id) { return POLICY_MAP[id].name; }),
        styleChanged: curStyle !== def.style, originalStyle: def.style, originalStyleName: origTactics.name || def.style,
        styleSinceTurn: it.styleSinceTurn || 0, styleContinuity: it.styleContinuity || 0,
        lastGames: it.lastGames || null,
        status: localFAStatusOf(relation, !!it.pilot), lastPilotTurn: it.lastPilotTurn
      };
    });
    const totalWeight = list.reduce(function (a, x) { return a + x.weight; }, 0) || 1;
    const avgRelation = round1(list.reduce(function (a, x) { return a + x.relation * x.weight; }, 0) / totalWeight);
    const lowList = list.filter(function (x) { return x.relation < 38; });
    const highList = list.filter(function (x) { return x.relation >= 56; });
    const pilotList = list.filter(function (x) { return x.pilot; });
    let baseChanceDelta = 0, baseEffectMul = 1;
    if (avgRelation < 46) {
      baseChanceDelta -= clamp((46 - avgRelation) * 0.011, 0, 0.26);
      baseEffectMul -= clamp((46 - avgRelation) * 0.008, 0, 0.30);
    } else if (avgRelation > 56) {
      baseChanceDelta += clamp((avgRelation - 56) * 0.005, 0, 0.08);
      baseEffectMul += clamp((avgRelation - 56) * 0.0025, 0, 0.05);
    }
    if (lowList.length) {
      baseChanceDelta -= clamp(lowList.length * 0.010, 0, 0.07);
      baseEffectMul -= clamp(lowList.length * 0.006, 0, 0.08);
    }
    baseChanceDelta = round3(clamp(baseChanceDelta, -0.33, 0.08));
    baseEffectMul = round3(clamp(baseEffectMul, 0.60, 1.06));
    const coopSuspicious = (s.turn || 0) < (lf.coopSuspicionUntil || -1);
    return {
      list: list, avgRelation: avgRelation, totalWeight: totalWeight,
      lowList: lowList, highList: highList, pilotList: pilotList,
      baseChanceDelta: baseChanceDelta, baseEffectMul: baseEffectMul,
      gamesSupport: lf.gamesSupport || 0, lastGames: lf.lastGames || null,
      gamesHistory: (lf.gamesHistory || []).slice(0, 4),
      coopSuspicious: coopSuspicious, coopSuspicionLeft: coopSuspicious ? Math.max(0, lf.coopSuspicionUntil - (s.turn || 0)) : 0,
      history: (lf.history || []).slice(0, 10), lastReport: lf.lastReport && lf.lastReport.avgRelation != null ? lf.lastReport : null
    };
  }
  function getLocalFAPolicyModifier(s, policy) {
    const ov = getLocalFAOverview(s);
    const impact = localFAImpactFactor(policy);
    let chanceDelta = ov.baseChanceDelta * impact;
    let effectMul = 1 + (ov.baseEffectMul - 1) * impact;
    const aligned = [], oppose = [], pilots = [];
    let suspicious = ov.coopSuspicious;
    if (suspicious) {
      chanceDelta -= 0.035 * impact;
      effectMul -= 0.025 * impact;
    }
    const yhRel = (typeof getYouthHypeLocalFARelation === 'function') ? getYouthHypeLocalFARelation(s) : null;
    const youthPolicy = !!(policy && isYouthDomain(policy.domain));
    if (youthPolicy && yhRel) {
      // 民间商业青训与地方足协关系：协作顺畅时助推青训/体教政策落地，关系紧张时拖累落地
      if (yhRel.value >= 65 || yhRel.value < 35) {
        chanceDelta += yhRel.chanceMod * impact;
        effectMul += yhRel.effectMod * impact;
      }
    }
    if (policy) {
      ov.list.forEach(function (x) {
        if ((x.policyFocus || []).indexOf(policy.id) < 0) return;
        aligned.push(x);
        if (x.relation < 38) {
          oppose.push(x);
          chanceDelta -= 0.018 * impact;
          effectMul -= 0.020 * impact;
        } else {
          const relFactor = clamp((x.relation - 45) / 40, 0, 1);
          chanceDelta += (relFactor * 0.022 + (x.relation >= 50 ? 0.004 : 0)) * impact;
          effectMul += (relFactor * 0.018 + (x.relation >= 50 ? 0.004 : 0)) * impact;
        }
        if (x.pilot) pilots.push(x);
      });
      if (pilots.length) {
        chanceDelta += Math.min(3, pilots.length) * 0.02 * impact;
        effectMul += Math.min(3, pilots.length) * 0.03 * impact;
      }
    }
    chanceDelta = clamp(chanceDelta, -0.34, 0.20);
    effectMul = clamp(effectMul, 0.58, 1.32);
    const parts = ['平均关系 ' + ov.avgRelation.toFixed(1)];
    if (impact > 1.05) parts.push('地方落地权重 ×' + impact.toFixed(1));
    if (aligned.length) {
      parts.push('球风匹配 ' + aligned.slice(0, 3).map(function (x) { return x.name; }).join('、') + (aligned.length > 3 ? ' 等 ' + aligned.length + ' 家' : ''));
    }
    if (pilots.length) parts.push('共建试点 ' + Math.min(3, pilots.length) + ' 家');
    if (suspicious) parts.push('地方足协对商业青训合作存疑');
    if (youthPolicy && yhRel && (yhRel.value >= 65 || yhRel.value < 35)) parts.push('民间青训-地方关系' + (yhRel.value >= 65 ? '协作顺畅' : '紧张'));
    if (chanceDelta < -0.005) parts.push('成功率 ' + Math.round(chanceDelta * 100) + '%、效果 ×' + effectMul.toFixed(2));
    else if (chanceDelta > 0.005) parts.push('成功率 +' + Math.round(chanceDelta * 100) + '%、效果 ×' + effectMul.toFixed(2));
    else parts.push('推进平稳');
    if (oppose.length) parts.push(oppose.slice(0, 2).map(function (x) { return x.name; }).join('、') + '消极应付');
    return {
      avgRelation: ov.avgRelation, chanceDelta: round3(chanceDelta), effectMul: round3(effectMul),
      impactFactor: impact, implementationPct: Math.round(effectMul * 100), suspicious: suspicious,
      commercialLocalRelation: yhRel ? yhRel.value : null,
      alignedCount: aligned.length, alignedNames: aligned.map(function (x) { return x.name; }),
      pilotCount: Math.min(3, pilots.length), opposeCount: oppose.length, lowCount: ov.lowList.length,
      penaltyActive: chanceDelta < -0.005, bonusActive: chanceDelta > 0.005,
      summary: parts.join(' · '), overview: ov
    };
  }
  function syncLawLocalAssociations(s) {
    const l = ensureLawState(s);
    const ov = getLocalFAOverview(s);
    l.localAssociations.relation = round1(ov.avgRelation);
    l.localAssociations.active = clamp(Math.round(20 + l.localAssociations.relation * 0.12 + policyLevel(s, 'key_cities') * 2), 12, 36);
    return l;
  }
  function noteLocalFAPolicyResult(s, policy, success) {
    if (!policy) return;
    const lf = ensureLocalFAs(s);
    const styleMap = D.LOCAL_FA_STYLES || {};
    (D.LOCAL_FAS || []).forEach(function (def) {
      const it = lf.items[def.id];
      if (!it) return;
      const curStyle = TACTICS[it.style] ? it.style : def.style;
      const styleDef = styleMap[curStyle] || {};
      const match = (styleDef.policyFocus || []).indexOf(policy.id) >= 0;
      const delta = success ? (match ? 1.5 : 0.3) : (match ? -0.4 : -0.1);
      it.relation = clamp(round1(it.relation + delta), 0, 100);
    });
    syncLawLocalAssociations(s);
  }
  function runLocalFAAction(s, actionId) {
    const lf = ensureLocalFAs(s);
    const law = ensureLawState(s);
    lf.lastAttentionTurn = s.turn || 0;
    const defs = D.LOCAL_FAS || [];
    let extra = '';
    if (actionId === 'local_fa_consult') {
      let lowest = null, lowVal = 101;
      defs.forEach(function (def) {
        const it = lf.items[def.id];
        it.relation = clamp(round1(it.relation + 3), 0, 100);
        if (it.relation < lowVal) { lowVal = it.relation; lowest = def; }
      });
      if (lowest) lf.items[lowest.id].relation = clamp(round1(lf.items[lowest.id].relation + 2), 0, 100);
      law.localAssociations.reform = clamp(round1(law.localAssociations.reform + 1), 0, 100);
      lf.gamesSupport = clamp((lf.gamesSupport || 0) + 1, 0, 60);
      extra = '地方足协关系普遍 +3（' + (lowest ? lowest.name : '关系最低协会') + '额外 +2），会员协会改革进度 +1；当前平均关系 ' + getLocalFAOverview(s).avgRelation;
      addNews(s, { source: 'official', title: '足协召开地方足协联席会议：听取各地球风与青训诉求', summary: '各地足协围绕本地球风、青训选材、教练培训与场地保障提出意见，足协承诺建立常态化沟通机制，把地方足协作为改革落地的重要伙伴。', tone: 'pos', tag: '治理' });
    } else if (actionId === 'local_fa_tour') {
      const ordered = defs.map(function (def) { return { def: def, it: lf.items[def.id] }; }).sort(function (a, b) { return a.it.relation - b.it.relation; });
      ordered.forEach(function (x, i) { x.it.relation = clamp(round1(x.it.relation + (i < 3 ? 5 : 2)), 0, 100); });
      lf.gamesSupport = clamp((lf.gamesSupport || 0) + 3, 0, 60);
      extra = '地方足协关系：最低的 3 家 +5，其余 +2；全运会备战支持 +3；当前平均关系 ' + getLocalFAOverview(s).avgRelation;
      addNews(s, { source: 'pro', title: '足协调研地方足协与青训基地：现场协调场地、教练与赛事问题', summary: '足协负责人走访多家地方足协和基层青训基地，了解不同球风地区的青训方式与困难，现场协调场地开放、教练培训与青少年赛事安排。', tone: 'pos', tag: '治理' });
    } else if (actionId === 'local_fa_grant') {
      defs.forEach(function (def) {
        const it = lf.items[def.id];
        it.relation = clamp(round1(it.relation + 2), 0, 100);
      });
      lf.gamesSupport = clamp((lf.gamesSupport || 0) + 10, 0, 60);
      extra = '地方青训与全运会专项经费下拨：各地方足协关系 +2，本届全运会备战支持 +10（当前 ' + lf.gamesSupport + ' / 60）';
      addNews(s, { source: 'official', title: '足协下拨地方青训与全运会备战专项经费', summary: '足协向各地方足协会员协会下拨专项经费，用于青训梯队、教练团队与全运会足球赛备战；经费使用与全运会成绩、青训输送情况挂钩，地方足协配合意愿与备战质量同步提升。', tone: 'pos', tag: '治理' });
    }
    syncLawLocalAssociations(s);
    return extra;
  }
  function getLocalFAPilotState(s, faId) {
    const lf = ensureLocalFAs(s);
    const def = (D.LOCAL_FAS || []).filter(function (x) { return x.id === faId; })[0];
    if (!def) return { ok: false, reason: '地方足协不存在' };
    const it = lf.items[faId];
    if (!it) return { ok: false, reason: '地方足协数据缺失' };
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    if (it.pilot) reasons.push(def.name + '已是共建试点');
    if ((it.relation || 0) < 50) reasons.push('与' + def.name + '关系需达到 50（当前 ' + Math.round(it.relation || 0) + '）');
    const detail = getDetailState(s, 'local', 'local_fa_pilot_' + faId, { ap: 1, maxPerTurn: 1 });
    if (!detail.ok) reasons.push(detail.reason);
    if ((s.funds || 0) < 1.2) reasons.push('资金不足（需要 1.2 亿元）');
    return {
      ok: reasons.length === 0, reason: reasons.join('；'), def: def, relation: round1(it.relation || 0),
      pilot: !!it.pilot, apCost: detail.apCost, cost: 1.2,
      style: TACTICS[it.style] ? it.style : def.style,
      styleLabel: it.styleLabel || def.styleLabel || ((D.LOCAL_FA_STYLES || {})[it.style || def.style] || {}).label || ''
    };
  }
  function runLocalFAPilot(s, faId) {
    const st = getLocalFAPilotState(s, faId);
    if (!st.ok) return { ok: false, reason: st.reason };
    const lf = ensureLocalFAs(s);
    const done = consumeDetail(s, 'local', 'local_fa_pilot_' + faId, { ap: 1, maxPerTurn: 1 });
    if (!done.ok) return { ok: false, reason: done.reason };
    s.funds = round3(s.funds - st.cost);
    const it = lf.items[faId];
    it.pilot = true; it.lastPilotTurn = s.turn || 0;
    it.relation = clamp(round1(it.relation + 6), 0, 100);
    lf.lastAttentionTurn = s.turn || 0;
    const styleDef = (D.LOCAL_FA_STYLES || {})[st.style] || {};
    const bias = styleDef.metricBias || {};
    const boost = { local: 0.5 };
    Object.keys(bias).forEach(function (k) { boost[k] = round2((boost[k] || 0) + bias[k] * 2); });
    applyRawEffects(s, boost);
    syncLawLocalAssociations(s);
    addNews(s, { source: 'official', title: '足协与' + st.def.name + '共建' + (st.styleLabel || '青训') + '改革试点', summary: st.def.name + '成为' + (st.styleLabel || '本地球风') + '改革共建试点：地方足协将结合本地球风推进青训与赛事改革，足协提供资金与政策支持；与「' + st.def.name + '」球风匹配的政策实施成功率与效果获得加成。', tone: 'pos', tag: '治理' });
    const newAch = checkAchievements(s);
    return { ok: true, message: '与「' + st.def.name + '」共建试点落地：关系 +6，' + (st.styleLabel || '本地球风') + '相关匹配政策成功率 +2%、效果 +3%（每个试点，最多叠加 3 个）', tokens: effectTokens(boost), newAchievements: newAch, apCost: done.apCost, cost: st.cost };
  }
  function updateLocalFAsAtEndTurn(s, isHalfEnd) {
    const lf = ensureLocalFAs(s);
    const law = ensureLawState(s);
    const defs = D.LOCAL_FAS || [];
    const prof = s.profile || {};
    const perf = getTeamPerformance(s);
    const diffScale = s.difficulty === 'hard' ? 1.2 : s.difficulty === 'trial' ? 0.6 : 1;
    const suspicious = (s.turn || 0) < (lf.coopSuspicionUntil || -1);
    const info = { avgRelation: 0, lowCount: 0, highCount: 0, pilotCount: 0, historyText: '', youthEffects: null, coopSuspicious: suspicious };
    defs.forEach(function (def) {
      const it = lf.items[def.id];
      const curStyle = TACTICS[it.style] ? it.style : def.style;
      const styleDef = (D.LOCAL_FA_STYLES || {})[curStyle] || {};
      const focus = styleDef.policyFocus || [];
      let policyFit = 0;
      focus.forEach(function (pid) { policyFit += policyLevel(s, pid); });
      policyFit = Math.min(5, policyFit * 0.35);
      const pilotBonus = it.pilot ? 4 : 0;
      const profBonus = prof.primary === 'local' ? 5 : prof.secondary === 'local' ? 3 : (prof.primary === 'grassroots' || prof.primary === 'edu') ? 1.5 : 0;
      const perfBonus = perf >= 56 ? 2.5 : perf < 44 ? -2.5 : 0;
      const reformBonus = ((law.localAssociations.reform || 40) - 40) * 0.05;
      const localFac = (((s.factions && s.factions.local != null) ? s.factions.local : 50) - 50) * 0.06;
      const coopPenalty = suspicious ? 6 : 0;
      const target = clamp((def.baseRelation || 40) + policyFit + pilotBonus + profBonus + perfBonus + reformBonus + localFac - coopPenalty, 12, 92);
      it.relation = clamp(round1(it.relation + (target - it.relation) * 0.055 * diffScale), 0, 100);
      if (isHalfEnd && ((s.turn || 0) - (lf.lastAttentionTurn == null ? -99 : lf.lastAttentionTurn)) >= 4) {
        it.relation = clamp(round1(it.relation - 1), 0, 100);
      }
    });
    const ov = getLocalFAOverview(s);
    law.localAssociations.relation = round1(ov.avgRelation);
    law.localAssociations.active = clamp(Math.round(20 + law.localAssociations.relation * 0.12 + policyLevel(s, 'key_cities') * 2), 12, 36);
    info.avgRelation = ov.avgRelation; info.lowCount = ov.lowList.length; info.highCount = ov.highList.length; info.pilotCount = ov.pilotList.length;
    if (isHalfEnd) {
      // 商业青训合作观察期结束：地方足协态度回落/缓和
      if (lf.coopSuspicionUntil > 0 && (s.turn || 0) >= lf.coopSuspicionUntil && !lf.coopSuspicionNoted) {
        lf.coopSuspicionNoted = true;
        if (s.youthHype && s.youthHype.cooperation && s.youthHype.cooperation.active) {
          defs.forEach(function (def) { const it = lf.items[def.id]; it.relation = clamp(round1(it.relation + 1.5), 0, 100); });
          addNews(s, { source: 'pro', title: '民间商业青训合作进入常态观察：地方足协态度有所缓和', summary: '随着足协与民间商业青训机构的合作逐步规范，地方足协的疑虑有所减弱；但青训主导权与人才归属仍是各方关注的重点。', tone: 'neu', tag: '青训' });
        }
        lf.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: '地方足协对商业青训合作的观察期结束，关系逐步回归常态', tone: 'neu' });
        if (lf.history.length > 12) lf.history.length = 12;
      }
      const effects = {}, totalW = ov.totalWeight || 1;
      const diffYouth = s.difficulty === 'hard' ? 0.85 : 1;
      defs.forEach(function (def) {
        const it = lf.items[def.id];
        const curStyle = TACTICS[it.style] ? it.style : def.style;
        const styleDef = (D.LOCAL_FA_STYLES || {})[curStyle] || {};
        const bias = styleDef.metricBias || {};
        const w = (def.weight || 1) / totalW;
        const relFactor = clamp((it.relation || 45) / 55, 0.35, 1.25) * (it.pilot ? 1.15 : 1);
        Object.keys(bias).forEach(function (k) {
          effects[k] = round2((effects[k] || 0) + bias[k] * w * relFactor * diffYouth * 2.8);
        });
      });
      if (Object.keys(effects).length) applyRawEffects(s, effects);
      info.youthEffects = effects;
      const text = '地方足协平均关系 ' + ov.avgRelation + '：配合良好 ' + ov.highList.length + ' 家，消极观望 ' + ov.lowList.length + ' 家，共建试点 ' + ov.pilotList.length + ' 家';
      lf.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: text, tone: ov.avgRelation < 40 ? 'neg' : ov.avgRelation >= 56 ? 'pos' : 'neu' });
      if (lf.history.length > 12) lf.history.length = 12;
      info.historyText = text;
      if (ov.lowList.length >= 4 || ov.avgRelation < 38) {
        if (s.flags.localFALowNewsTurn !== s.turn) {
          s.flags.localFALowNewsTurn = s.turn;
          addNews(s, { source: 'pro', title: '多地足协抱怨“文件多、沟通少”：改革在基层推进变慢', summary: '多家地方足协会员协会反映青训场地、教练与审批协调不畅，对足协政策只能观望。地方足协平均关系已降至 ' + ov.avgRelation + '，青训、体教与社会足球政策落地明显受阻。', tone: 'neg', tag: '治理' });
        }
      } else if (ov.avgRelation >= 58 && s.flags.localFAHighNewsTurn !== s.turn) {
        s.flags.localFAHighNewsTurn = s.turn;
        addNews(s, { source: 'official', title: '地方足协积极配合改革：多地青训与赛事落地提速', summary: '随着足协与地方足协会员协会沟通加深，各地球风特色青训与赛事逐步铺开，政策落地效率和效果得到提升。', tone: 'pos', tag: '治理' });
      }
    }
    lf.lastReport = info;
    return info;
  }
  function getLocalFAStyleWeights(s) {
    const weights = {};
    TACTIC_ORDER.forEach(function (k) { weights[k] = 0.35; });
    if (!s || !D.LOCAL_FAS) return weights;
    const lf = ensureLocalFAs(s);
    (D.LOCAL_FAS || []).forEach(function (def) {
      const it = lf.items[def.id] || {};
      const curStyle = TACTICS[it.style] ? it.style : def.style;
      const relFactor = clamp((it.relation || 45) / 50, 0.2, 1.35) * (it.pilot ? 1.2 : 1);
      weights[curStyle] = (weights[curStyle] || 0) + (def.weight || 1) * relFactor;
    });
    return weights;
  }
  function pickLocalFAStyle(s) {
    const w = getLocalFAStyleWeights(s);
    let total = 0;
    TACTIC_ORDER.forEach(function (k) { total += w[k] || 0; });
    let r = nextRand(s) * total;
    for (let i = 0; i < TACTIC_ORDER.length; i++) {
      r -= (w[TACTIC_ORDER[i]] || 0);
      if (r <= 0) return TACTIC_ORDER[i];
    }
    return TACTIC_ORDER[0];
  }
  /* ---------- 全运会足球赛：地方足协球风与青训成果的检验 ---------- */
  function getNationalGamesNextTurn(s) {
    const t = s && typeof s.turn === 'number' ? s.turn : 0;
    let next = 7;
    while (next <= t) next += 8;
    return next;
  }
  function getNationalGamesInfo(s) {
    const lf = ensureLocalFAs(s);
    const t = s ? (s.turn || 0) : 0;
    const nextTurn = getNationalGamesNextTurn(s);
    const nextYear = 2026 + Math.floor(nextTurn / 2);
    return {
      nextTurn: nextTurn, nextYear: nextYear, turnsLeft: Math.max(0, nextTurn - t),
      nextLabel: nextYear + ' 年全运会足球赛',
      support: lf.gamesSupport || 0,
      last: lf.lastGames || null,
      history: (lf.gamesHistory || []).slice(0, 4)
    };
  }
  function runNationalGames(s, fromTurn) {
    const lf = ensureLocalFAs(s);
    const year = 2026 + Math.floor(fromTurn / 2);
    const m = s.metrics;
    const td = ensureTechDirection(s);
    const dir = td.direction;
    const yPhil = (s.youth && s.youth.philosophy) || dir;
    const commonPol = ['campus_football', 'coach_pipeline', 'youth_league', 'low_age_tech', 'keep_kids_path', 'local_football', 'key_cities', 'technical_style'].reduce(function (a, pid) { return a + policyLevel(s, pid); }, 0);
    const supportPool = Math.max(0, lf.gamesSupport || 0);
    const entries = (D.LOCAL_FAS || []).map(function (def) {
      const it = lf.items[def.id];
      const curStyle = TACTICS[it.style] ? it.style : def.style;
      const styleDef = (D.LOCAL_FA_STYLES || {})[curStyle] || {};
      let policySupport = 0;
      (styleDef.policyFocus || []).forEach(function (pid) { policySupport += policyLevel(s, pid); });
      let score = 30 + (def.weight || 1) * 2.2 + (it.relation - 45) * 0.16 + (m.youthQuality - 40) * 0.22 + (m.youthStrength - 40) * 0.16 + (m.campusCoverage - 42) * 0.08 + (m.youthPop - 12) * 0.05 + policySupport * 1.2 + commonPol * 0.25 + supportPool * 0.35 + (it.pilot ? 4 : 0) + ((it.styleContinuity || 0) * 0.8);
      if (curStyle === dir) score += 3.0;
      if (curStyle === yPhil) score += 1.8;
      score += (nextRand(s) * 2 - 1) * 5.5;
      return {
        id: def.id, name: def.name, style: curStyle, styleName: styleName(curStyle),
        styleLabel: it.styleLabel || def.styleLabel || styleDef.label || '',
        score: round1(score)
      };
    });
    entries.sort(function (a, b) { return b.score - a.score; });
    entries.forEach(function (e, i) { e.rank = i + 1; e.result = i < 3 ? '优异' : i < 8 ? '达标' : '不佳'; });
    const topStyles = entries.slice(0, 3).map(function (e) { return e.style; });
    entries.forEach(function (e) {
      const it = lf.items[e.id];
      const def = (D.LOCAL_FAS || []).filter(function (d) { return d.id === e.id; })[0] || {};
      const curStyle = it.style || def.style;
      let decision = '延续现有风格';
      let changedStyle = null;
      if (e.rank >= 9) {
        const pSwitch = e.rank >= 11 ? 0.85 : e.rank === 10 ? 0.7 : 0.55;
        if (chance(s, pSwitch)) {
          const cands = [];
          topStyles.concat([dir, yPhil]).forEach(function (st) {
            if (TACTICS[st] && st !== curStyle && cands.indexOf(st) < 0) cands.push(st);
          });
          if (!cands.length) TACTIC_ORDER.forEach(function (st) { if (st !== curStyle) cands.push(st); });
          const pick = cands[Math.floor(nextRand(s) * cands.length) % cands.length];
          it.style = pick;
          it.styleLabel = ((D.LOCAL_FA_STYLES || {})[pick] && D.LOCAL_FA_STYLES[pick].label) || styleName(pick);
          it.styleSinceTurn = s.turn || 0;
          it.styleContinuity = 0;
          changedStyle = pick;
          decision = '放弃' + styleName(curStyle) + '，转向' + styleName(pick);
          it.relation = clamp(round1(it.relation - 1.5), 0, 100);
          if (e.rank >= 11) it.relation = clamp(round1(it.relation - 1), 0, 100);
          e.fromStyleName = styleName(curStyle);
          e.style = pick; e.styleName = styleName(pick);
          e.styleLabel = it.styleLabel;
        } else {
          it.styleContinuity = (it.styleContinuity || 0) + 1;
          it.relation = clamp(round1(it.relation + 1), 0, 100);
          decision = '成绩不佳但暂延续现有风格，继续观察';
        }
      } else if (e.rank <= 4) {
        it.styleContinuity = (it.styleContinuity || 0) + 1;
        it.relation = clamp(round1(it.relation + (supportPool >= 25 ? 2.5 : 1.5)), 0, 100);
        decision = '成绩达标，延续并强化现有风格';
      } else {
        it.relation = clamp(round1(it.relation + 0.5), 0, 100);
        decision = '成绩平稳，延续现有风格';
      }
      e.decision = decision;
      e.changedStyle = changedStyle;
      e.relation = round1(it.relation);
      it.lastGames = { year: year, rank: e.rank, score: e.score, result: e.result, decision: decision, style: e.style, styleName: e.styleName, changedStyle: changedStyle };
    });
    const report = {
      year: year, turn: fromTurn,
      avgScore: round1(entries.reduce(function (a, e) { return a + e.score; }, 0) / entries.length),
      support: supportPool, direction: dir, directionName: styleName(dir),
      ranking: entries.slice().sort(function (a, b) { return a.rank - b.rank; })
    };
    lf.gamesSupport = 0;
    lf.lastGames = report;
    if (!Array.isArray(lf.gamesHistory)) lf.gamesHistory = [];
    const changedList = entries.filter(function (e) { return e.changedStyle; });
    lf.gamesHistory.unshift({
      year: year, champion: entries[0].name, championStyle: entries[0].styleName,
      top: entries.slice(0, 3).map(function (e) { return e.name; }),
      changes: changedList.map(function (e) { return { name: e.name, from: e.fromStyleName || '', to: e.styleName }; })
    });
    if (lf.gamesHistory.length > 6) lf.gamesHistory.length = 6;
    applyRawEffects(s, { youthQuality: round2(0.12 + supportPool * 0.004), fanTrust: 0.25, local: 0.2 });
    addNews(s, {
      source: 'official', title: year + ' 全运会足球赛：' + entries[0].name + '夺冠，' + entries[1].name + '、' + entries[2].name + '位列前三',
      summary: '本届全运会足球赛成为各地球风与青训成果的直接检验：' + entries.slice(0, 3).map(function (e) { return e.name + '（' + e.styleName + '）'; }).join('、') + '表现突出。' + (changedList.length ? '表现不佳的地方足协开始反思战术体系：' + changedList.map(function (e) { return e.name + '放弃' + (e.fromStyleName || '原风格') + '、改学' + e.styleName; }).join('；') + '。' : '多数地方足协选择延续现有战术体系风格。') + ' 你本周期给地方足协的专项支持为 ' + supportPool + '。',
      tone: 'pos', tag: '全运会'
    });
    syncLawLocalAssociations(s);
    if (entries[0] && entries[0].id) queuePrivateEmail(s, 'local_fa_games', { faId: entries[0].id, year: year, key: 'games_' + year });
    return report;
  }

  /* ============================================================
   * 私人邮件：不方便公开说的话，放在私人邮件里
   *  - 模板存在代码常量里，状态只存模板 id 与变量，存档安全
   *  - 邮件只谈“如何帮助中国足球”，回复会悄然影响关系、资源与风险
   * ============================================================ */
  function ensureEmails(s) {
    if (!s) return null;
    if (!s.emails || typeof s.emails !== 'object') s.emails = {};
    const em = s.emails;
    if (!Array.isArray(em.items)) em.items = [];
    if (!em.tags || typeof em.tags !== 'object') em.tags = {};
    if (!em.composeStamps || typeof em.composeStamps !== 'object') em.composeStamps = {};
    if (typeof em.nextId !== 'number') em.nextId = 1;
    return em;
  }
  function emailFaDef(faId) {
    const defs = D.LOCAL_FAS || [];
    return defs.filter(function (x) { return x.id === faId; })[0] || defs[0] || { id: 'sh', name: '地方足协', short: '地', style: 'possession', styleLabel: '本地风格' };
  }
  function emailFaInfo(s, faId) {
    const def = emailFaDef(faId);
    const lf = ensureLocalFAs(s);
    const it = (lf && lf.items && lf.items[def.id]) || {};
    const curStyle = TACTICS[it.style] ? it.style : def.style;
    const styleDef = (D.LOCAL_FA_STYLES || {})[curStyle] || {};
    const tac = TACTICS[curStyle] || {};
    return {
      id: def.id, name: def.name, short: def.short || '地', color: tac.color || '#2F7D5B',
      styleName: tac.name || curStyle, styleLabel: it.styleLabel || def.styleLabel || styleDef.label || '',
      youthMethod: styleDef.youthMethod || def.desc || ''
    };
  }
  function emailFactionInfo(fid) {
    const f = (D.FACTIONS && D.FACTIONS[fid]) || (D.FACTIONS && D.FACTIONS[FACTION_IDS[0]]) || { id: 'bureau', name: '执委会', short: '执委', glyph: '执' };
    return { id: f.id || fid, name: f.name || '执委会', short: f.short || '', glyph: f.glyph || '执' };
  }
  function emailEntInfo(entId) {
    const list = D.ENTERPRISES || [];
    const def = list.filter(function (x) { return x.id === entId; })[0] || list[0] || { id: 'hengfa', name: '合作企业' };
    const sector = (D.ENTERPRISE_SECTORS && D.ENTERPRISE_SECTORS[def.sector]) || {};
    return { id: def.id, name: def.name, sectorName: sector.name || '', glyph: def.glyph || '企' };
  }
  function adjustLocalFARelation(s, faId, delta) {
    const lf = ensureLocalFAs(s);
    const it = lf.items[faId];
    if (it) it.relation = clamp(round1((it.relation || 45) + delta), 0, 100);
    lf.lastAttentionTurn = s.turn || 0;
    syncLawLocalAssociations(s);
  }
  function adjustFactionRelation(s, fid, delta) {
    if (s.factions && s.factions[fid] != null) s.factions[fid] = clamp(round1(s.factions[fid] + delta), 0, 100);
  }
  function adjustEnterpriseRelation(s, entId, delta) {
    const es = ensureEnterprisesState(s);
    const it = es.items && es.items[entId];
    if (!it) return;
    it.relation = clamp(round1((it.relation || 50) + delta), 0, 100);
    it.willing = clamp(Math.round((it.willing || 50) + delta * 0.6), 8, 96);
  }
  function queuePrivateEmail(s, tplId, vars, opts) {
    if (!s || !PRIVATE_EMAIL_TEMPLATES[tplId]) return null;
    const em = ensureEmails(s);
    opts = opts || {};
    const v = Object.assign({}, vars || {});
    const key = opts.key || v.key || tplId;
    const dedupe = tplId + ':' + key;
    if (!opts.allowDuplicate && em.tags[dedupe]) return null;
    if (!opts.allowDuplicate) em.tags[dedupe] = true;
    const id = 'mail_' + (em.nextId++);
    const mail = { id: id, tplId: tplId, vars: v, turn: s.turn || 0, year: currentPeriod(s).year, handled: false, replyIndex: null, replyLabel: '', replyText: '' };
    em.items.unshift(mail);
    if (em.items.length > 30) em.items.length = 30;
    return mail;
  }
  const PRIVATE_EMAIL_TEMPLATES = {
    hype_support: {
      from: function (m, s) { return { name: '追风老李', role: '「追风少年足球」创始人', glyph: '追', color: '#C06A1E' }; },
      subject: function (m, s) { return '关于共同支持中国青少年足球的一点想法'; },
      body: function (m, s) {
        const lead = (m.vars && m.vars.afterEvent) ? '今天会上的交流让我很受触动，回来想了很久。' : '一直想找机会向您汇报。';
        return lead + '追风少年这些年在各地办国际青少年足球邀请赛和公益训练营，也帮助一批孩子获得出国交流与展示的机会。我们深知中国足球的根基在青训，愿意为国字号梯队提供国际交流赛资源、为基层教练提供培训支持，并继续投入青少年足球公益项目。\n\n有些具体想法在公开场合不太方便展开，希望有机会向您当面汇报，也愿意全力配合足协的各项工作。盼您抽空回信。';
      },
      choices: [
        {
          label: '接受私下会面，欢迎其支持中国青训', detail: '愿意支持青训的力量，可以先坐下来聊聊。', benefit: '青训公益支持与海外交流资源',
          apply: function (s, mail) {
            const yh = ensureYouthHype(s);
            yh.influence = clamp(round1((yh.influence || 0) + 4), 0, 100); yh.heat = clamp(round1((yh.heat || 0) + 3), 0, 100);
            return {
              effects: { funds: 1.0, political: 0.4, commercial: 0.3, mediaSelf: 0.1 },
              riskDelta: 2.5,
              benefits: ['青训公益支持与海外交流资源', '与追风少年关系进一步拉近'],
              replyText: '您回信愿意见面聊聊。几天后，追风老李的助理送来一份青少年足球公益项目方案，也留下了一份不对外公开的“青训指导”安排——名义上是感谢您对青训的支持，只有你们两人知道具体内容。这份“支持”确实让手头宽裕了一些，也让追风少年与足协走得更近；至于它背后还期待什么，对方没有多说。'
            };
          }
        },
        {
          label: '只谈公开合作，所有支持走足协账户', detail: '青训的事可以公开谈，私人往来就免了。', benefit: '足协公信力与规范合作',
          apply: function (s, mail) {
            return {
              effects: { integrity: 0.6, mediaOfficial: 0.2, youthQuality: 0.2 },
              benefits: ['足协公信力提升', '公开透明的青训交流'],
              replyText: '您回信表示欢迎追风少年参与青训公益与国际交流，但所有合作都应通过足协公开渠道、签署正式协议。对方很快回复“理解并尊重”，随后与青训部对接了一场面向基层教练的国际青少年赛事交流活动。'
            };
          }
        },
        {
          label: '暂不回复，保持距离', detail: '现在不是走近的时候。', benefit: '保持公事公办的距离',
          apply: function (s, mail) {
            return { effects: { political: 0.1 }, benefits: ['保持适当的公私边界'], replyText: '您没有回复这封邮件。几天后，追风老李又发来一条简短问候，没有再多说什么；但青训圈里已经有人注意到，追风少年正在寻找与足协走近的机会。' };
          }
        }
      ]
    },
    hype_pipeline: {
      from: function (m, s) { return { name: '追风老李', role: '「追风少年足球」创始人', glyph: '追', color: '#C06A1E' }; },
      subject: function (m, s) { return '追风少年向职业梯队输送球员，盼继续得到足协指导'; },
      body: function (m, s) {
        const yh = ensureYouthHype(s);
        return '向您汇报：追风少年这几年培养的孩子里，已经有 ' + (yh.proPlayers || 0) + ' 人进入职业联赛体系，' + (yh.nationalPlayers || 0) + ' 人进入国家队考察视野。我们也在反思过去过于看重比赛成绩和内容传播的问题，正在补文化课、基本功和未成年球员保护。\n\n希望足协青训部能来指导我们的训练与梯队建设，我们也愿意把办赛、选材和国际交流的经验分享给更多基层教练。能否请您安排一次交流？';
      },
      choices: [
        {
          label: '肯定其青训成果，安排青训部交流', detail: '能稳定输送职业球员，就有值得交流的地方。', benefit: '青训经验交流、社会力量积极性',
          apply: function (s, mail) {
            const yh = ensureYouthHype(s); yh.influence = clamp(round1((yh.influence || 0) + 2), 0, 100); yh.heat = clamp(round1((yh.heat || 0) + 1), 0, 100);
            return { effects: { youthQuality: 0.2, mediaSelf: 0.15 }, benefits: ['青训经验交流', '社会青训积极性提升'], replyText: '您回复肯定追风少年向职业联赛输送球员的成绩，并安排青训部与其交流。会后，青训部带回了不少关于国际青少年赛事组织和家长沟通的实操经验，追风少年也开始按照足协青训大纲调整训练安排。' };
          }
        },
        {
          label: '提醒其重视文化课、基本功与未成年球员保护', detail: '成绩之外，孩子的成长更重要。', benefit: '青训质量与未成年球员保护',
          apply: function (s, mail) {
            const yh = ensureYouthHype(s); yh.vanity = clamp(round1((yh.vanity || 0) - 2), 0, 100);
            return { effects: { youthQuality: 0.25, integrity: 0.2 }, benefits: ['青训质量提升', '未成年球员保护加强'], replyText: '您回信提醒对方：能向职业梯队输送球员很好，但文化课、基本功和未成年球员保护同样重要。追风老李表示接受，并回传了新学期的训练与文化课安排。' };
          }
        },
        {
          label: '暂不回应，继续观察', detail: '先看其后续能否持续稳定输送球员。', benefit: '保持观察距离',
          apply: function (s, mail) { return { effects: { mediaSelf: 0.05 }, benefits: ['保持观察距离'], replyText: '您没有回复。追风少年继续按自己的节奏办赛与训练，只是偶尔会在新闻里提到“希望得到足协更多指导”。' }; }
        }
      ]
    },
    local_fa_private: {
      from: function (m, s) { const fa = emailFaInfo(s, m.vars && m.vars.faId); return { name: fa.name + '负责人', role: fa.name + ' · 地方足协', glyph: fa.short, color: fa.color }; },
      subject: function (m, s) { return '想向您私下汇报本地青训与全运会备战情况'; },
      body: function (m, s) {
        const fa = emailFaInfo(s, m.vars && m.vars.faId);
        return '您好，一直想找机会向您汇报' + fa.name + '这边的情况。我们本地一直坚持「' + fa.styleName + '」的足球传统，' + (fa.youthMethod || '青训也围绕本地球风展开') + '。这几年在县区校园、基层教练和青训场地上做了不少事，也确实有实际困难。\n\n我们很愿意配合足协的新政策，只是有些话在公开会议上不太好讲，想私下听听您的意见，也希望以后能多一些直接沟通的机会。';
      },
      choices: [
        {
          label: '约对方私下见面，听听地方真实想法', detail: '地方的真实情况，往往在会议室之外才能听到。', benefit: '地方足协信任与关系提升',
          apply: function (s, mail) {
            const faId = mail.vars && mail.vars.faId;
            adjustLocalFARelation(s, faId, 4);
            adjustFactionRelation(s, 'local', 0.4);
            return { effects: { political: 0.1 }, benefits: ['与地方足协关系提升', '地方实干派信心提升'], replyText: '您约对方私下见面。负责人把青训场地、教练编制、校园联赛与全运会备战中的难处一五一十说了出来，也提出了不少务实建议。会后，对方在地方足协的工作群里说：“足协这次是真的愿意听地方说话。”' };
          }
        },
        {
          label: '回一封长信，肯定地方青训的付出', detail: '哪怕暂时去不了，也要让地方知道足协记着他们。', benefit: '地方足协关系与信任提升',
          apply: function (s, mail) {
            adjustLocalFARelation(s, mail.vars && mail.vars.faId, 2.5);
            adjustFactionRelation(s, 'local', 0.2);
            return { effects: { mediaSelf: 0.1 }, benefits: ['地方足协关系提升', '地方实干派信心提升'], replyText: '您回了一封长信，肯定当地教练与基层工作者多年来的坚持，也说明足协会把地方反映的场地、教练与经费问题纳入后续调研。对方很快回信致谢，表示会继续做好本地青训。' };
          }
        },
        {
          label: '转交青训部按程序对接', detail: '按流程办，把问题记录在案。', benefit: '规范务实、地方关系小幅改善',
          apply: function (s, mail) {
            adjustLocalFARelation(s, mail.vars && mail.vars.faId, 1);
            return { effects: { youthQuality: 0.15, political: 0.1 }, benefits: ['地方关系小幅改善', '青训问题进入正式流程'], replyText: '您把邮件转给青训部，要求按程序回复并记录地方诉求。几天后，青训部给当地回了一封正式的答复邮件，列明了可申请的教练培训与场地支持项目。' };
          }
        }
      ]
    },
    local_fa_games: {
      from: function (m, s) { const fa = emailFaInfo(s, m.vars && m.vars.faId); return { name: fa.name + '负责人', role: fa.name + ' · 地方足协', glyph: fa.short, color: fa.color }; },
      subject: function (m, s) { return (m.vars && m.vars.year ? m.vars.year + ' ' : '') + '全运会青训汇报：感谢足协的支持'; },
      body: function (m, s) {
        const fa = emailFaInfo(s, m.vars && m.vars.faId);
        return '向您汇报：本届全运会我们' + fa.name + '的年轻队伍发挥不错，靠的是这些年坚持「' + fa.styleName + '」的打法和基层教练、校园网点的共同努力。感谢足协在青训政策与备战经费上的支持，让我们能安心把孩子留在球场上。\n\n我们愿意把本地的经验整理出来，与其他地方足协交流；也希望在下一届全运会周期继续得到您的指导和支持。';
      },
      choices: [
        {
          label: '继续支持该地青训与下届全运会备战', detail: '成绩出来了，支持要跟上。', benefit: '地方足协关系提升、下届备战支持 +5',
          apply: function (s, mail) {
            adjustLocalFARelation(s, mail.vars && mail.vars.faId, 4);
            const lf = ensureLocalFAs(s); lf.gamesSupport = clamp((lf.gamesSupport || 0) + 5, 0, 60);
            return { effects: { youthQuality: 0.1 }, benefits: ['地方足协关系提升', '下届全运会备战支持 +5'], replyText: '您回信肯定当地坚持本地球风与青训的成果，并承诺在下一届全运会周期继续给予支持。对方表示会把这份信任带回去，争取为各级联赛和国家队输送更多好苗子。' };
          }
        },
        {
          label: '组织经验交流，把好做法推广到其他地方', detail: '一家做好了，要让更多地方学得到。', benefit: '青训经验推广与地方信任',
          apply: function (s, mail) {
            adjustLocalFARelation(s, mail.vars && mail.vars.faId, 2);
            adjustFactionRelation(s, 'local', 0.2);
            return { effects: { youthQuality: 0.2, mediaOfficial: 0.15 }, benefits: ['青训经验推广', '地方实干派信心提升'], replyText: '您邀请该地足协在下次地方足协联席会议上介绍青训与全运会备战经验。对方认真准备了材料，会后不少地方足协主动来加联系方式，基层交流的气氛热络了不少。' };
          }
        },
        {
          label: '公事公办，按既有政策推进', detail: '不额外倾斜，按制度支持每一家。', benefit: '公事公办、制度稳定',
          apply: function (s, mail) {
            adjustLocalFARelation(s, mail.vars && mail.vars.faId, 0.5);
            return { effects: { integrity: 0.15 }, benefits: ['制度执行稳定'], replyText: '您回复表示会按既有政策支持各地青训，不搞额外倾斜。对方表示理解，并按流程提交了下一周期的项目申请。' };
          }
        }
      ]
    },
    faction_private: {
      from: function (m, s) { const f = emailFactionInfo(m.vars && m.vars.factionId); return { name: f.name + '元老', role: '执委会委员 · ' + f.name, glyph: f.glyph, color: '#5D478B' }; },
      subject: function (m, s) { return '有些话在会上不方便说：想与您私下交换看法'; },
      body: function (m, s) {
        const f = emailFactionInfo(m.vars && m.vars.factionId);
        return '最近足协改革节奏很快，会上大家都在表态，有些真实想法反而不方便展开。作为' + f.name + '的一员，我们有自己的顾虑，但也真心希望中国足球好。\n\n想请您抽空喝杯茶，私下听听您的下一步打算，也把我们的想法跟您汇报一下。不管怎样，只要方向对，我们愿意在执委会上支持您的工作。';
      },
      choices: [
        {
          label: '私下茶叙，耐心听取对方意见', detail: '私下沟通往往比会上更能拉近距离。', benefit: '派系信任与政治资本',
          apply: function (s, mail) {
            adjustFactionRelation(s, mail.vars && mail.vars.factionId, 4);
            return { effects: { political: 0.4 }, benefits: ['派系信任提升', '政治资本 +0.4'], replyText: '您欣然赴约。茶桌上没有会议纪要，也没有针锋相对的发言，对方把顾虑与底线坦诚讲了出来，您也说明了改革的考虑。临走前，对方拍了拍您的肩膀：“只要你是为中国足球好，下次执委会我们替你说话。”' };
          }
        },
        {
          label: '请对方在执委会上公开支持改革', detail: '把私下沟通变成公开支持。', benefit: '执委会支持与政治资本',
          apply: function (s, mail) {
            adjustFactionRelation(s, mail.vars && mail.vars.factionId, 2);
            return { effects: { political: 0.2 }, benefits: ['执委会支持提升', '政治资本 +0.2'], replyText: '您回信请对方在执委会上公开支持改革方案。对方回复“可以，但希望有些具体做法能听听我们的意见”。下一次会议上，该派系的发言确实温和了不少。' };
          }
        },
        {
          label: '婉拒私下会面，公事公办', detail: '保持距离，避免不必要的猜测。', benefit: '公事公办、保持边界',
          apply: function (s, mail) {
            adjustFactionRelation(s, mail.vars && mail.vars.factionId, -0.5);
            return { effects: { integrity: 0.25, political: 0.1 }, benefits: ['保持公私边界'], replyText: '您回信表示有建议可以在执委会或正式渠道提出，私下会面就不必了。对方回复“理解”，语气客气但明显淡了一些。' };
          }
        }
      ]
    },
    enterprise_private: {
      from: function (m, s) { const e = emailEntInfo(m.vars && m.vars.entId); return { name: e.name + '负责人', role: e.sectorName ? e.sectorName + '企业' : '合作企业', glyph: e.glyph, color: '#255C8A' }; },
      subject: function (m, s) { return '感谢足协的支持，想向您汇报下一步的合作想法'; },
      body: function (m, s) {
        const e = emailEntInfo(m.vars && m.vars.entId);
        return e.name + '这些年一直关注中国足球的发展，也愿意在青训、联赛和足球城建设上继续投入。感谢足协为我们创造的环境，让我们能参与到足球事业中来。\n\n我们有一些下一步的支持设想，涉及青训公益、青少年赛事与城市足球项目，有些安排不便在公开会议上展开。希望有机会向您当面汇报，也愿意为足协的工作提供力所能及的支持。';
      },
      choices: [
        {
          label: '接受私下会面，听取其支持计划', detail: '企业的资源，对足球发展很重要。', benefit: '企业合作与资金支持',
          apply: function (s, mail) {
            const entId = mail.vars && mail.vars.entId;
            adjustEnterpriseRelation(s, entId, 4);
            return {
              effects: { funds: 0.6, commercial: 0.4, political: 0.3 },
              riskDelta: 1.8,
              benefits: ['企业合作与资金支持', '商业价值提升'],
              replyText: '您回信同意见面。对方带来了详细的青训公益与城市足球合作方案，也表示愿意继续支持足协项目。会面结束后，双方对一些后续合作有了默契，没有写进公开文件；项目推进得很顺利，而这份人情也悄悄记在了账上。'
            };
          }
        },
        {
          label: '只谈公开合作，按程序签约', detail: '资源可以用，规矩不能破。', benefit: '公开透明合作与公信力',
          apply: function (s, mail) {
            adjustEnterpriseRelation(s, mail.vars && mail.vars.entId, 1.5);
            return { effects: { commercial: 0.3, integrity: 0.3 }, benefits: ['公开透明合作', '公信力提升'], replyText: '您回复欢迎企业继续支持足球事业，但所有合作都应走公开程序、签署正式协议。对方表示理解，随后按流程递交了青训公益与城市足球项目的合作申请。' };
          }
        },
        {
          label: '婉拒私下会面，保持距离', detail: '不给私人往来留下空间。', benefit: '保持廉洁边界',
          apply: function (s, mail) { return { effects: { integrity: 0.2 }, benefits: ['保持公私边界'], replyText: '您婉拒了私下会面，请对方通过正式渠道提交合作方案。对方客气地回复“收到”，之后按程序递交了公开申请。' }; }
        }
      ]
    }
  };
  function resolveEmailView(s, mail) {
    const tpl = PRIVATE_EMAIL_TEMPLATES[mail.tplId];
    if (!tpl) return null;
    const from = tpl.from(mail, s);
    return {
      id: mail.id, tplId: mail.tplId, turn: mail.turn || 0, year: mail.year || currentPeriod(s).year,
      fromName: from.name, fromRole: from.role, fromGlyph: from.glyph || '邮', fromColor: from.color || '#2F7D5B',
      subject: tpl.subject(mail, s), body: tpl.body(mail, s),
      handled: !!mail.handled, replyLabel: mail.replyLabel || '', replyText: mail.replyText || '',
      choices: mail.handled ? [] : tpl.choices.map(function (c, i) { return { index: i, label: c.label, detail: c.detail || '', benefit: c.benefit || '' }; })
    };
  }
  function getEmailOverview(s) {
    const em = ensureEmails(s);
    const items = em.items.map(function (m) { return resolveEmailView(s, m); }).filter(Boolean);
    return { items: items, unread: items.filter(function (x) { return !x.handled; }).length, handled: items.filter(function (x) { return x.handled; }).length, total: items.length };
  }
  function replyPrivateEmail(s, emailId, choiceIndex) {
    const em = ensureEmails(s);
    const mail = em.items.filter(function (x) { return x.id === emailId; })[0];
    if (!mail) return { ok: false, reason: '邮件不存在或已被删除' };
    if (mail.handled) return { ok: false, reason: '这封邮件已经回复过了' };
    const tpl = PRIVATE_EMAIL_TEMPLATES[mail.tplId];
    if (!tpl) return { ok: false, reason: '邮件模板不存在' };
    const ci = parseInt(choiceIndex, 10);
    const choice = tpl.choices[ci];
    if (!choice) return { ok: false, reason: '无效的回复选项' };
    const res = choice.apply(s, mail) || {};
    const eff = res.effects || {};
    const tokens = applyRawEffects(s, eff);
    if (res.riskDelta) s.risk = clamp(round1((s.risk || 0) + res.riskDelta), 0, 100);
    mail.handled = true; mail.replyIndex = ci; mail.replyLabel = choice.label; mail.replyText = res.replyText || choice.replyText || ''; mail.handledTurn = s.turn || 0;
    clampAll(s);
    const newAch = checkAchievements(s);
    return {
      ok: true, emailId: emailId, subject: tpl.subject(mail, s), fromName: tpl.from(mail, s).name,
      choiceLabel: choice.label, replyText: mail.replyText, tokens: tokens,
      benefits: res.benefits || (choice.benefit ? [choice.benefit] : getBenefitTexts(eff)),
      newAchievements: newAch
    };
  }
  function getPrivateEmailComposeOptions(s) {
    const em = ensureEmails(s);
    const stamp = (s.turn || 0) + ':' + (s.quarter || 0);
    const lf = ensureLocalFAs(s);
    let low = null, lowVal = 101;
    (D.LOCAL_FAS || []).forEach(function (def) {
      const it = lf.items[def.id]; if (!it) return;
      if (it.relation < lowVal) { lowVal = it.relation; low = def; }
    });
    const faName = low ? low.name : '地方足协';
    const opts = [];
    const mk = function (kind, label, desc, target, stampKey) {
      const used = em.composeStamps[stampKey] === stamp;
      opts.push({ kind: kind, target: target || '', label: label, desc: desc, available: !s.gameOver && !used, reason: s.gameOver ? '任期已经结束' : (used ? '本季度已写过这一封，下季度再联系' : '') });
    };
    mk('local_fa', '给' + faName + '写一封私人邮件', '关心本地青训与全运会备战，直接提升地方足协关系与信任', low ? low.id : '', 'local_fa');
    mk('hype', '给追风老李写一封私人邮件', '肯定其给孩子比赛机会，提醒重视文化课与基本功；拉近沟通但保持原则', '', 'hype');
    mk('faction', '给地方实干派前辈写一封私人邮件', '私下交流地方青训与县域足球，提升派系信任与政治资本', 'local', 'faction:local');
    return opts;
  }
  function sendPrivateEmail(s, kind, targetId) {
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    const em = ensureEmails(s);
    const stamp = (s.turn || 1) + ':' + (s.quarter || 0);
    let stampKey = '', effects = {}, message = '', benefits = [];
    if (kind === 'local_fa') {
      const lf = ensureLocalFAs(s);
      let faId = targetId;
      if (!faId || !lf.items[faId]) {
        let low = null, lowVal = 101;
        (D.LOCAL_FAS || []).forEach(function (def) { const it = lf.items[def.id]; if (!it) return; if (it.relation < lowVal) { lowVal = it.relation; low = def; } });
        faId = low ? low.id : ((D.LOCAL_FAS || [])[0] || {}).id;
      }
      stampKey = 'local_fa';
      if (em.composeStamps[stampKey] === stamp) return { ok: false, reason: '本季度已写过给地方足协的私人邮件，下季度再联系' };
      em.composeStamps[stampKey] = stamp;
      adjustLocalFARelation(s, faId, 2.5);
      adjustFactionRelation(s, 'local', 0.2);
      effects = { political: 0.1 };
      const fa = emailFaInfo(s, faId);
      message = '已给' + fa.name + '负责人发出私人邮件：地方足协关系 +2.5，地方实干派信任小幅提升';
      benefits = ['地方足协关系与信任提升'];
    } else if (kind === 'hype') {
      stampKey = 'hype';
      if (em.composeStamps[stampKey] === stamp) return { ok: false, reason: '本季度已写过给追风老李的私人邮件，下季度再联系' };
      em.composeStamps[stampKey] = stamp;
      const yh = ensureYouthHype(s);
      yh.influence = clamp(round1((yh.influence || 0) + 0.8), 0, 100);
      yh.vanity = clamp(round1((yh.vanity || 0) - 0.5), 0, 100);
      effects = { mediaSelf: 0.15, fanTrust: 0.05 };
      message = '已给追风老李发出私人邮件：肯定其给孩子比赛机会，提醒重视文化课与基本功；自媒体口碑小幅提升';
      benefits = ['与追风少年保持沟通', '自媒体口碑小幅提升'];
    } else if (kind === 'faction') {
      const fid = targetId && D.FACTIONS[targetId] ? targetId : 'local';
      stampKey = 'faction:' + fid;
      if (em.composeStamps[stampKey] === stamp) return { ok: false, reason: '本季度已写过给该派系前辈的私人邮件，下季度再联系' };
      em.composeStamps[stampKey] = stamp;
      adjustFactionRelation(s, fid, 1.2);
      effects = { political: 0.2 };
      const f = emailFactionInfo(fid);
      message = '已给' + f.name + '前辈发出私人邮件：派系关系 +1.2，政治资本 +0.2';
      benefits = ['派系关系提升', '政治资本 +0.2'];
    } else {
      return { ok: false, reason: '无效的邮件类型' };
    }
    const tokens = applyRawEffects(s, effects);
    clampAll(s);
    const newAch = checkAchievements(s);
    return { ok: true, message: message, tokens: tokens, benefits: benefits, newAchievements: newAch };
  }
  function generatePrivateEmailsAtEndTurn(s, fromTurn) {
    const em = ensureEmails(s);
    const yh = ensureYouthHype(s);
    const lf = ensureLocalFAs(s);
    const ov = getLocalFAOverview(s);
    const turn = typeof fromTurn === 'number' ? fromTurn : (s.turn || 0);
    const added = [];
    const push = function (tplId, vars) { const m = queuePrivateEmail(s, tplId, vars); if (m) added.push(m); };
    // 追风少年：热度上升、事件之后或开始向职业梯队输送球员时，会发来私人邮件
    if (turn >= 1 && !em.tags['hype_support:first'] && ((yh.heat || 0) >= 46 || (yh.trophies || 0) >= 1 || yh.endorsed)) {
      push('hype_support', { key: 'first' });
    }
    const pipeTier = Math.floor((yh.proPlayers || 0) / 2);
    if (pipeTier >= 1 && !em.tags['hype_pipeline:pipeline' + pipeTier]) {
      push('hype_pipeline', { key: 'pipeline' + pipeTier, proPlayers: yh.proPlayers || 0, nationalPlayers: yh.nationalPlayers || 0 });
    }
    // 地方足协：关系偏低、出现消极协会，或每 4 阶段例行汇报
    if (turn >= 1 && !em.tags['local_fa_private:t' + turn] && (ov.avgRelation < 46 || ov.lowList.length > 0 || turn % 4 === 2)) {
      const sorted = ov.list.slice().sort(function (a, b) { return a.relation - b.relation; });
      if (sorted.length) push('local_fa_private', { faId: sorted[0].id, key: 't' + turn });
    }
    // 派系元老：每隔 4 阶段一封
    if (turn >= 2 && turn % 4 === 1 && !em.tags['faction_private:t' + turn]) {
      let lowId = FACTION_IDS[0], lowRel = 101;
      FACTION_IDS.forEach(function (fid) { const v = (s.factions && s.factions[fid] != null) ? s.factions[fid] : 50; if (v < lowRel) { lowRel = v; lowId = fid; } });
      push('faction_private', { factionId: lowId, key: 't' + turn });
    }
    // 合作企业：每隔 4 阶段一封
    if (turn >= 3 && turn % 4 === 3 && !em.tags['enterprise_private:t' + turn]) {
      const es = ensureEnterprisesState(s);
      const list = (D.ENTERPRISES || []).slice().sort(function (a, b) { const ia = es.items[a.id] || {}, ib = es.items[b.id] || {}; return (ib.relation || 0) - (ia.relation || 0); });
      if (list.length) push('enterprise_private', { entId: list[0].id, key: 't' + turn });
    }
    return added.map(function (m) { return m.id; });
  }

  /* ============================================================
   * 社会青训赛事观察：「追风少年足球」
   * 低龄邀请赛 + 内容传播 + 合作企业网络 → 提供比赛与展示平台，
   * 同时赛事曝光与商业活动占用部分系统训练时间、影响青训政策推进
   * ============================================================ */
  function isLowAgeReformPolicy(policy) { return !!policy && (policy.id === 'low_age_tech' || policy.id === 'keep_kids_path'); }
  function getNationalExpectationStatus(s) {
    const since = Math.max(getTermStartTurn(s), (s.turn || 0) - 7);
    const all = (s.national && Array.isArray(s.national.results)) ? s.national.results : [];
    const recent = all.filter(function (r) { return (r.turn || 0) >= since; });
    const senior = recent.filter(function (r) { return r.team === 'senior'; });
    const youth = recent.filter(function (r) { return ['u23', 'u22', 'u20', 'u19', 'u17', 'u15', 'youth'].indexOf(r.team) >= 0; });
    const meets = function (arr) {
      if (!arr.length) return false;
      if (arr.some(function (r) { return (r.tier || 0) >= 4; })) return true;
      return arr.filter(function (r) { return (r.tier || 0) >= 3; }).length >= 2;
    };
    const seniorMet = meets(senior);
    const youthMet = meets(youth);
    const met = seniorMet || youthMet;
    const bestSenior = senior.reduce(function (a, r) { return Math.max(a, r.tier || 0); }, 0);
    const bestYouth = youth.reduce(function (a, r) { return Math.max(a, r.tier || 0); }, 0);
    const tierText = function (t) { return t >= 6 ? '冠军级' : t === 5 ? '亚军级' : t === 4 ? '四强/亮眼战绩' : t === 3 ? '良好战绩' : t > 0 ? '一般战绩' : '暂无'; };
    const summary = met
      ? ((seniorMet ? '男足' : '') + (seniorMet && youthMet ? '与' : '') + (youthMet ? 'U系列/国奥' : '') + '成绩达到预期')
      : '尚未达到预期（近 8 个阶段：男足最佳' + tierText(bestSenior) + '，U系列/国奥最佳' + tierText(bestYouth) + '；需四强/亮眼战绩，或两次良好战绩）';
    return { met: met, seniorMet: seniorMet, youthMet: youthMet, seniorCount: senior.length, youthCount: youth.length, bestSenior: bestSenior, bestYouth: bestYouth, sinceTurn: since, summary: summary };
  }
  function getLowAgeResistanceInfo(s) {
    if (!s) return { active: false, factor: 1, blocked: false, expectation: { met: true, summary: '' }, summary: '' };
    const yh = ensureYouthHype(s);
    const expectation = getNationalExpectationStatus(s);
    const active = !expectation.met && !!yh;
    const factor = active ? 0.55 : 1;
    let summary;
    if (!yh) summary = '暂无追风少年阻力';
    else if (active) summary = '「追风少年足球」及合作企业、部分赞助商对低龄赛事调整持保留意见并展开游说：政策按正常成功率推进，生效效果暂按约 ' + Math.round(factor * 100) + '% 计算；舆情监督三项均 ≥75 时实施成功率 +12%；' + expectation.summary + '后，追风少年将公开支持青训改革并恢复 100% 效果';
    else summary = '「追风少年足球」已公开支持青训改革：' + expectation.summary + '，低龄青训政策效果恢复 100%';
    return { active: active, factor: factor, blocked: false, expectation: expectation, summary: summary };
  }
  /* 青训资源门槛：数量参照欧洲、日韩青训体系规模按游戏口径缩放（质量门槛保持原有节奏）
   * 德国：339 个天才培养基地、58 个职业青训中心、约 4.5 万块比赛场地；
   * 日本：约 10.2 万名在册指导者、J1—J3 共 60 家俱乐部均设青训学院；
   * 韩国：全国小学—高中足球联赛注册 774 家俱乐部、参赛队超 1000 支，K 联赛 U18 联赛 25 支球队；
   * 西班牙/英格兰：2017 年西班牙约 1.51 万名 UEFA A/Pro 级教练，英格兰约 1800 名。 */
  const YOUTH_RESOURCE_TIERS = [
    { slot: 0, label: 'Lv.1', coaches: 15000, quality: 30, bases: 8, stadiums: 10, refNote: '起步：区县青训网点与校园基础（参照日韩地区青训密度折算）' },
    { slot: 1, label: 'Lv.2', coaches: 30000, quality: 42, bases: 16, stadiums: 24, refNote: '进阶：职业梯队与区域中心（参照日本 J1—J3 共 60 家俱乐部青训学院、韩国 U18 联赛密度折算）' },
    { slot: 2, label: 'Lv.3', coaches: 60000, quality: 55, bases: 30, stadiums: 45, refNote: '成熟：精英青训强国（参照德国 339 个天才基地 + 58 个青训中心、日本约 10 万在册指导者折算）' }
  ];
  /* 青训资源维护与建设（单位：亿元 / 阶段）：
   * 教练、基地与体育场/场地没有建设上限（越多越好，富余资源提供持续加成），
   * 但每阶段都要按数量支付维护费：教练 0.00005 亿/人（每 2 万人约 1 亿）、基地 0.1 亿/座、场地 0.05 亿/处；
   * 建设费用随自建数量递增（每多建一个 +10%）；预算赤字导致维护欠费时，自建资源会失修或流失。 */
  const YOUTH_RESOURCE_RATES = {
    coachPerStage: 0.00005, basePerStage: 0.1, stadiumPerStage: 0.05,
    coachBatch: 2000,
    buildDefs: {
      base: { kind: 'base', actionId: 'youth_build_base', name: '新建青训基地', glyph: '基', baseCost: 1.5, costGrowth: 0.10, addKey: 'bases', addAmount: 1, unit: '座', upkeepAdd: 0.1 },
      stadium: { kind: 'stadium', actionId: 'youth_build_stadium', name: '新建 / 改造青训体育场', glyph: '场', baseCost: 0.8, costGrowth: 0.10, addKey: 'stadiums', addAmount: 1, unit: '处', upkeepAdd: 0.05 },
      coaches: { kind: 'coaches', actionId: 'youth_expand_coaches', name: '扩充青训教练队伍', glyph: '教', baseCost: 0.8, costGrowth: 0.10, addKey: 'coaches', addAmount: 2000, unit: '人', upkeepAdd: 0.1 }
    }
  };
  const YOUTH_RESOURCE_BUILD_KIND_BY_ACTION = {
    youth_build_base: 'base', youth_build_stadium: 'stadium', youth_expand_coaches: 'coaches'
  };
  const YOUTH_RESOURCE_REFERENCES = [
    { id: 'ger', glyph: '德', name: '德国', coaches: '2024/25 赛季近 2.4 万人完成教练或初级教练培训', bases: '339 个天才培养基地（Stützpunkte）＋ 58 个职业俱乐部青训中心（NLZ）', stadiums: '约 4.5 万块比赛场地' },
    { id: 'jpn', glyph: '日', name: '日本', coaches: '约 10.2 万名在册指导者（2024 年度：C 级约 3 万、D 级约 5.9 万）', bases: 'J1—J3 共 60 家俱乐部均设青训学院，另有 JFA 学院体系', stadiums: 'J 联赛约半数使用足球专用球场，校园与社区场地密集' },
    { id: 'kor', glyph: '韩', name: '韩国', coaches: 'K 联赛俱乐部与校园体系共同培养，教练多持 AFC／KFA 证书', bases: 'K 联赛 U18 联赛 2024 年 25 支球队；全国小学—高中足球联赛注册 774 家俱乐部、参赛队超 1000 支', stadiums: '以校园与社区球场为主，职业俱乐部共享训练基地' },
    { id: 'esp', glyph: '西', name: '西班牙 / 英格兰', coaches: '2017 年西班牙约 1.51 万名 UEFA A／Pro 级教练，英格兰约 1800 名、德国约 7000 名', bases: '西班牙俱乐部梯队（cantera）与英格兰 EPPP 分级青训学院', stadiums: '西班牙约 1.1 万块、英格兰约 1.4 万块标准球场（2024 统计）' }
  ];
  function ensureYouthResources(s) {
    if (!s.youth) s.youth = {};
    if (!s.youth.resources || typeof s.youth.resources !== 'object') s.youth.resources = {};
    const r = s.youth.resources;
    if (typeof r.bases !== 'number' || r.bases < 0) r.bases = 0;
    if (typeof r.stadiums !== 'number' || r.stadiums < 0) r.stadiums = 0;
    if (typeof r.coaches !== 'number' || r.coaches < 0) r.coaches = 0;
    if (typeof r.arrears !== 'number' || r.arrears < 0) r.arrears = 0;
    return r;
  }
  function getYouthFacilityStats(s) {
    const soc = (s && s.society) || {};
    ensureEnterprisesState(s);
    const res = ensureYouthResources(s);
    const deals = (s.enterprises && s.enterprises.deals) || [];
    let entYouth = 0, entCity = 0;
    deals.forEach(function (d) { if (d.kind === 'youth') entYouth++; else if (d.kind === 'city') entCity++; });
    const cities = (typeof getCityList === 'function' ? getCityList(s) : []).filter(function (c) { return (c.phase || 0) >= 3; }).length;
    const societyBases = Math.floor((soc.facilities || 0) / 15) + Math.floor((soc.countyCoverage || 0) / 20);
    const societyStadiums = Math.floor((soc.stadiumAsset || 0) / 10) + Math.floor((soc.facilities || 0) / 20);
    const bases = 4 + entYouth * 2 + entCity * 1 + societyBases + cities * 1 + (res.bases || 0);
    const stadiums = 5 + entYouth * 1 + entCity * 2 + societyStadiums + cities * 2 + (res.stadiums || 0);
    return {
      bases: bases, stadiums: stadiums,
      sources: {
        enterprise: { youth: entYouth, city: entCity, bases: entYouth * 2 + entCity, stadiums: entYouth + entCity * 2 },
        society: { facilities: soc.facilities || 0, stadiumAsset: soc.stadiumAsset || 0, countyCoverage: soc.countyCoverage || 0, bases: societyBases, stadiums: societyStadiums },
        cities: { operational: cities, bases: cities, stadiums: cities * 2 },
        built: { bases: res.bases || 0, stadiums: res.stadiums || 0 }
      }
    };
  }
  function getYouthResourceUpkeep(s) {
    const cs = (s && s.youth && s.youth.coachSystem) || {};
    const coachCount = Math.round(cs.total || 0);
    const fac = getYouthFacilityStats(s);
    const coachCost = round2(coachCount * YOUTH_RESOURCE_RATES.coachPerStage);
    const baseCost = round2(fac.bases * YOUTH_RESOURCE_RATES.basePerStage);
    const stadiumCost = round2(fac.stadiums * YOUTH_RESOURCE_RATES.stadiumPerStage);
    const total = round2(coachCost + baseCost + stadiumCost);
    return {
      total: total, coaches: coachCount, bases: fac.bases, stadiums: fac.stadiums,
      coachCost: coachCost, baseCost: baseCost, stadiumCost: stadiumCost,
      rates: { coachPerStage: YOUTH_RESOURCE_RATES.coachPerStage, basePerStage: YOUTH_RESOURCE_RATES.basePerStage, stadiumPerStage: YOUTH_RESOURCE_RATES.stadiumPerStage },
      detail: '教练 ' + coachCount.toLocaleString('en-US') + ' 人 × 0.00005 亿 ＋ 基地 ' + fac.bases + ' 座 × 0.1 亿 ＋ 场地 ' + fac.stadiums + ' 处 × 0.05 亿'
    };
  }
  function getYouthResourceSurplus(s, ov) {
    const cs = (s && s.youth && s.youth.coachSystem) || {};
    const coachCount = ov && typeof ov.coaches === 'number' ? ov.coaches : Math.round(cs.total || 0);
    const fac = getYouthFacilityStats(s);
    const bases = ov && typeof ov.bases === 'number' ? ov.bases : fac.bases;
    const stadiums = ov && typeof ov.stadiums === 'number' ? ov.stadiums : fac.stadiums;
    const t3 = YOUTH_RESOURCE_TIERS[YOUTH_RESOURCE_TIERS.length - 1];
    // 相对 Lv.3 门槛计算：达到门槛为 1.0；超过后仍越多越好，但边际收益递减（对数增长）
    const soft = function (v, target) {
      const r = target > 0 ? v / target : 0;
      return r <= 1 ? r : 1 + Math.log(r) * 0.6;
    };
    const coachRatio = soft(coachCount, t3.coaches);
    const baseRatio = soft(bases, t3.bases);
    const stadiumRatio = soft(stadiums, t3.stadiums);
    const strength = round3(coachRatio * 0.40 + baseRatio * 0.32 + stadiumRatio * 0.28);
    let label = '资源越接近 Lv.3 门槛，富余加成越高';
    if (strength >= 1.5) label = '资源非常雄厚：超过 Lv.3 门槛较多，仍越多越好但边际收益递减';
    else if (strength >= 1) label = '资源已达 Lv.3 门槛以上：越多越好，但每阶段维护费也同步上升';
    return {
      coachRatio: round3(coachRatio), baseRatio: round3(baseRatio), stadiumRatio: round3(stadiumRatio),
      strength: strength,
      growthBonus: round3(strength * 0.02),
      qualityBonus: round2(strength * 1.2),
      popBonus: round2(strength * 0.5),
      label: label
    };
  }
  function getYouthResourceBuildInfo(s, kind) {
    const def = YOUTH_RESOURCE_RATES.buildDefs[kind];
    if (!def) return null;
    const res = ensureYouthResources(s);
    const cs = (s.youth && s.youth.coachSystem) || {};
    const fac = getYouthFacilityStats(s);
    const builtCount = kind === 'base' ? (res.bases || 0) : kind === 'stadium' ? (res.stadiums || 0) : (res.coaches || 0);
    const times = kind === 'coaches' ? Math.floor((res.coaches || 0) / YOUTH_RESOURCE_RATES.coachBatch) : builtCount;
    const nextCost = round2(def.baseCost * (1 + def.costGrowth * times));
    const totalCount = kind === 'base' ? fac.bases : kind === 'stadium' ? fac.stadiums : Math.round(cs.total || 0);
    return {
      kind: kind, actionId: def.actionId, name: def.name, glyph: def.glyph, unit: def.unit,
      addKey: def.addKey, addAmount: def.addAmount, builtCount: builtCount, times: times,
      baseCost: def.baseCost, costGrowth: def.costGrowth, nextCost: nextCost, upkeepAdd: def.upkeepAdd,
      totalCount: totalCount,
      addText: kind === 'coaches' ? ('在册青训教练 +' + def.addAmount.toLocaleString('en-US') + ' 人') : ('青训' + (kind === 'base' ? '基地' : '体育场/场地') + ' +' + def.addAmount + ' ' + def.unit),
      currentText: kind === 'coaches' ? ('在册 ' + totalCount.toLocaleString('en-US') + ' 人 · 自聘 ' + builtCount.toLocaleString('en-US') + ' 人') : ('当前 ' + totalCount + ' ' + def.unit + ' · 自建 ' + builtCount + ' ' + def.unit)
    };
  }
  function getYouthResourceOverview(s) {
    const cs = (s.youth && s.youth.coachSystem) || {};
    const coachCount = Math.round(cs.total || 0);
    const coachQuality = round1(s.metrics.coachQuality || 0);
    const fac = getYouthFacilityStats(s);
    const tiers = YOUTH_RESOURCE_TIERS.map(function (t) {
      return {
        slot: t.slot, label: t.label, coaches: t.coaches, quality: t.quality, bases: t.bases, stadiums: t.stadiums, refNote: t.refNote,
        met: coachCount >= t.coaches && coachQuality >= t.quality && fac.bases >= t.bases && fac.stadiums >= t.stadiums
      };
    });
    const maintenance = getYouthResourceUpkeep(s);
    const surplus = getYouthResourceSurplus(s, { coaches: coachCount, bases: fac.bases, stadiums: fac.stadiums });
    const builds = ['base', 'stadium', 'coaches'].map(function (k) { return getYouthResourceBuildInfo(s, k); });
    const res = ensureYouthResources(s);
    return {
      coaches: coachCount, coachQuality: coachQuality, bases: fac.bases, stadiums: fac.stadiums,
      facilitySources: fac.sources, tiers: tiers,
      coachLicenses: cs.license || null,
      maintenance: maintenance, surplus: surplus, builds: builds,
      built: { bases: res.bases || 0, stadiums: res.stadiums || 0, coaches: res.coaches || 0, arrears: res.arrears || 0 },
      references: YOUTH_RESOURCE_REFERENCES
    };
  }
  function checkYouthResourceRequirements(s, policy) {
    if (!policy || !isYouthDomain(policy.domain)) return [];
    const lvl = policyLevel(s, policy.id);
    if (lvl >= policy.levels.length) return [];
    const tier = YOUTH_RESOURCE_TIERS[Math.min(lvl, YOUTH_RESOURCE_TIERS.length - 1)];
    const r = getYouthResourceOverview(s);
    const reasons = [];
    if (r.coaches < tier.coaches) reasons.push('青训教练数量不足（需 ' + tier.coaches.toLocaleString('en-US') + ' 人，当前 ' + Number(r.coaches).toLocaleString('en-US') + ' 人）——可通过「青训教练培养体系」、校园足球与青训政策增加，或在青训资源保障面板直接「扩充青训教练队伍」（每批 +2,000 人，需持续维护）');
    if (r.coachQuality < tier.quality) reasons.push('青训教练质量不足（需 ' + tier.quality + '，当前 ' + Math.round(r.coachQuality) + '）——可通过「教练员培养体系」与教练研修/海外取经提升');
    if (r.bases < tier.bases) reasons.push('青训基地不足（需 ' + tier.bases + ' 个，当前 ' + r.bases + ' 个）——可通过「企业与投资」的青训/城市合作、「社会与区域」的公共设施与县域覆盖、运营足球城，或在青训资源保障面板直接「新建青训基地」（每阶段需维护）');
    if (r.stadiums < tier.stadiums) reasons.push('青训体育场/场地不足（需 ' + tier.stadiums + ' 个，当前 ' + r.stadiums + ' 个）——可通过「企业与投资」、「社会与区域」的球场资产与设施、运营足球城，或在青训资源保障面板直接「新建 / 改造青训体育场」（每阶段需维护）');
    return reasons;
  }
  /* 青训资源建设：无硬上限，建设费随自建数量递增；建成后每阶段计入维护费 */
  function runYouthResourceAction(s, actionId) {
    const kind = YOUTH_RESOURCE_BUILD_KIND_BY_ACTION[actionId];
    const bi = kind ? getYouthResourceBuildInfo(s, kind) : null;
    if (!bi) return '';
    const res = ensureYouthResources(s);
    let detail = '';
    if (kind === 'base') {
      res.bases = (res.bases || 0) + 1;
      detail = '新建青训基地 1 座（自建累计 ' + res.bases + ' 座）';
    } else if (kind === 'stadium') {
      res.stadiums = (res.stadiums || 0) + 1;
      detail = '新建/改造青训体育场·场地 1 处（自建累计 ' + res.stadiums + ' 处）';
    } else if (kind === 'coaches') {
      const add = YOUTH_RESOURCE_RATES.coachBatch;
      res.coaches = (res.coaches || 0) + add;
      const cs = (s.youth && s.youth.coachSystem) || null;
      if (cs) {
        cs._q = s.metrics.coachQuality; cs._cp = policyLevel(s, 'coach_pipeline');
        cs.total = Math.round((cs.total || 0) + add);
        if (cs.license && typeof moveLicenseCounts === 'function') moveLicenseCounts(cs, 0.12);
      }
      detail = '扩充在册青训教练 +' + add.toLocaleString('en-US') + ' 人（自聘累计 ' + res.coaches.toLocaleString('en-US') + ' 人）';
    }
    const ov = getYouthResourceOverview(s);
    const maint = ov.maintenance;
    const msg = detail + '；当前青训基地 ' + ov.bases + ' 座、体育场/场地 ' + ov.stadiums + ' 处、在册教练 ' + Number(ov.coaches).toLocaleString('en-US') + ' 人；每阶段青训资源维护费 ' + maint.total + ' 亿（教练 ' + maint.coachCost + ' ＋ 基地 ' + maint.baseCost + ' ＋ 场地 ' + maint.stadiumCost + '），建设越多、维护越高';
    addNews(s, { source: 'official', title: '青训资源建设：' + detail, summary: msg + '。设施建成后并非一劳永逸，后续每阶段都需要持续维护；若足协账户出现赤字，自建资源将因维护欠费而失修或流失。', tone: 'pos', tag: '青训' });
    return msg;
  }
  /* 维护欠费：半年结算时足协账户为赤字，自建基地/场地失修、外聘教练离岗 */
  function applyYouthResourceArrears(s) {
    const res = ensureYouthResources(s);
    res.arrears = (res.arrears || 0) + 1;
    const lost = [];
    if (res.bases > 0) { res.bases -= 1; lost.push('自建青训基地 1 座'); }
    if (res.stadiums > 0) { res.stadiums -= 1; lost.push('自建体育场/场地 1 处'); }
    if (res.coaches > 0) {
      const cut = Math.min(res.coaches, Math.max(YOUTH_RESOURCE_RATES.coachBatch, Math.round(res.coaches * 0.25)));
      res.coaches -= cut;
      const cs = s.youth && s.youth.coachSystem;
      if (cs) {
        cs._q = s.metrics.coachQuality; cs._cp = policyLevel(s, 'coach_pipeline');
        cs.total = Math.max(0, Math.round((cs.total || 0) - cut));
        if (cs.license && typeof moveLicenseCounts === 'function') moveLicenseCounts(cs, 0.2);
      }
      lost.push('外聘青训教练 ' + cut.toLocaleString('en-US') + ' 人');
    }
    applyRawEffects(s, { youthQuality: -0.4, coachQuality: -0.2 });
    const text = (lost.length ? '自建资源中 ' + lost.join('、') + ' 因维护欠费失修或离岗。' : '青训场地与教练维护欠费，训练质量受到影响。') + '青训资源不是建好就一劳永逸：每阶段都要支付维护费，长期赤字会让此前投入付诸东流。';
    addNews(s, { source: 'pro', title: '青训资源维护欠费：场地失修、教练流失', summary: text, tone: 'neg', tag: '青训' });
    return { arrears: res.arrears, lost: lost, text: text };
  }
  function getLowAgeDevelopmentOverview(s) {
    const lowTech = policyLevel(s, 'low_age_tech');
    const keepKids = policyLevel(s, 'keep_kids_path');
    const coachLv = policyLevel(s, 'coach_pipeline');
    const campusLv = policyLevel(s, 'campus_football');
    const techLv = policyLevel(s, 'technical_style');
    const dualLv = policyLevel(s, 'dual_track');
    const index = clamp(Math.round(18 + lowTech * 14 + keepKids * 9 + coachLv * 5 + campusLv * 4 + techLv * 4 + dualLv * 3 + (s.metrics.youthQuality - 45) * 0.3 + (s.metrics.coachQuality - 45) * 0.25), 0, 100);
    const resistance = getLowAgeResistanceInfo(s);
    const effectiveIndex = Math.round(index * resistance.factor);
    const principles = [
      { id: 'eng', title: '英格兰：U11 以下不比比分', glyph: '英', principle: '低龄阶段以个人技术、球感与小场地比赛为主，比赛不作为排名考核。', status: lowTech >= 1, policyId: 'low_age_tech', policyName: '青训希望方策', domain: 'pro_youth', note: lowTech >= 1 ? '已落地：U11 以下淡化排名与比分' : '待推进：当前 U11 以下仍按成绩排名' },
      { id: 'esp', title: '西班牙：统一技术语言、U13 前不固定位置', glyph: '西', principle: '以抢圈、短传配合与空间观察为共同训练语言；U13 前轮换位置，14—15 岁再接触完整 11 人制。', status: lowTech >= 2, policyId: 'low_age_tech', policyName: '青训希望方策', domain: 'pro_youth', note: lowTech >= 2 ? '已落地：U13 前位置轮换与小场地/七人制' : '待推进：当前年龄段位置分工较早固定' },
      { id: 'fra', title: '法国：80% 训练在对抗与比赛情境中', glyph: '法', principle: '技术训练安排在对抗、逼抢与有限空间情境中，强调观察、第一脚处理与快速决策。', status: lowTech >= 3 && coachLv >= 1, policyId: 'coach_pipeline', policyName: '教练员培养体系', domain: 'pro_youth', note: (lowTech >= 3 && coachLv >= 1) ? '已落地：对抗情境训练与教练培养配套' : '需 青训希望方策 Lv.3 + 教练员培养体系 Lv.1' },
      { id: 'arg', title: '阿根廷/巴西：保留街头创造力', glyph: '巴', principle: '鼓励球员在进攻中尝试高难度动作，复盘聚焦技术细节与决策，不因尝试失误而简单否定。', status: lowTech >= 3, policyId: 'low_age_tech', policyName: '青训希望方策', domain: 'pro_youth', note: lowTech >= 3 ? '已落地：鼓励尝试与创造力培养' : '待推进：当前训练与比赛更偏稳妥保守' },
      { id: 'keep', title: '12 岁衔接：让想踢球的孩子留在体系里', glyph: '衔', principle: '小升初、初中校队、周末联赛、社区/县区青训中心与升学通道衔接，让 12 岁以后仍有球队、比赛与成长平台。', status: keepKids >= 1, policyId: 'keep_kids_path', policyName: '青苗成长方策', domain: 'sports_edu', note: keepKids >= 1 ? '已落地：12 岁后仍有球队、比赛与成长平台' : '待推进：12 岁后校队/社区/县区中心衔接尚待完善' }
    ];
    let summary = '低龄培养仍以比赛成绩为主，12 岁后衔接通道待完善';
    if (lowTech >= 3 && keepKids >= 2) summary = '技术培养与 12 岁衔接同步推进，青训路径趋于完整';
    else if (lowTech >= 2) summary = '技术训练与位置轮换逐步建立，12 岁后衔接仍需加强';
    else if (lowTech >= 1) summary = '低龄阶段开始淡化比分，培养体系仍在起步';
    else if (keepKids >= 1) summary = '12 岁后平台初步建立，低龄训练质量仍待提升';
    return { index: index, effectiveIndex: effectiveIndex, resistance: resistance, lowTech: lowTech, keepKids: keepKids, coachLv: coachLv, campusLv: campusLv, techLv: techLv, dualLv: dualLv, principles: principles, summary: summary };
  }
  const YOUTH_HYPE_TROPHY_NAMES = [
    '西班牙 U10 国际青少年邀请赛', '意大利 U12 国际青少年杯', '西班牙 U12 国际青少年杯', '意大利 U10 国际青少年邀请赛',
    '葡萄牙 U11 国际青少年邀请赛', '日本 U12 国际青少年足球大会', '德国 U11 国际青少年杯', '法国 U13 国际青少年邀请赛'
  ];
  function recordYouthAchievement(s, text, kind) {
    const yh = ensureYouthHype(s);
    if (!Array.isArray(yh.achievements)) yh.achievements = [];
    yh.achievements.unshift({ turn: s.turn || 0, year: currentPeriod(s).year, text: text, kind: kind || 'hype' });
    if (yh.achievements.length > 12) yh.achievements.length = 12;
  }
  function ensureYouthHype(s) {
    const init = (D.YOUTH_HYPE && D.YOUTH_HYPE.init) || {};
    if (!s.youthHype) s.youthHype = {};
    const yh = s.youthHype;
    if (typeof yh.heat !== 'number') yh.heat = init.heat != null ? init.heat : 48;
    if (typeof yh.influence !== 'number') yh.influence = init.influence != null ? init.influence : 18;
    if (typeof yh.vanity !== 'number') yh.vanity = init.vanity != null ? init.vanity : 16;
    if (typeof yh.trophies !== 'number') yh.trophies = init.trophies || 0;
    if (typeof yh.commercial !== 'number') yh.commercial = init.commercial || 0;
    if (typeof yh.kids !== 'number') yh.kids = init.kids || 32;
    if (typeof yh.proPlayers !== 'number') yh.proPlayers = init.proPlayers || 0;
    if (typeof yh.nationalPlayers !== 'number') yh.nationalPlayers = init.nationalPlayers || 0;
    if (!yh.cooperation || typeof yh.cooperation !== 'object') yh.cooperation = { active: false, startTurn: -99, mode: null };
    if (typeof yh.cooperation.active !== 'boolean') yh.cooperation.active = false;
    if (typeof yh.cooperation.startTurn !== 'number') yh.cooperation.startTurn = -99;
    if (!Array.isArray(yh.partners)) yh.partners = [];
    if (!Array.isArray(yh.history)) yh.history = [];
    if (!Array.isArray(yh.achievements)) yh.achievements = [];
    if (typeof yh.lowAgeBacked !== 'boolean') yh.lowAgeBacked = false;
    if (typeof yh.regulatedUntil !== 'number') yh.regulatedUntil = -1;
    if (typeof yh.endorsed !== 'boolean') yh.endorsed = false;
    if (typeof yh.lastPartnerTurn !== 'number') yh.lastPartnerTurn = -99;
    if (typeof yh.lastAllianceTurn !== 'number') yh.lastAllianceTurn = -99;
    if (typeof yh.localFARelation !== 'number') yh.localFARelation = 45;
    if (typeof yh.localDialogueTurn !== 'number') yh.localDialogueTurn = -99;
    if (typeof yh.localRelBand !== 'string') yh.localRelBand = yh.localFARelation >= 65 ? 'high' : yh.localFARelation < 35 ? 'low' : 'mid';
    return yh;
  }
  function isYouthHypeRegulated(s) {
    const yh = ensureYouthHype(s);
    return (s.turn || 0) < (yh.regulatedUntil || -1);
  }
  /* 民间商业青训体系 × 地方足协关系：0—100，影响合作阻力、青训/体教政策落地与双轨交流 */
  function getYouthHypeLocalFARelation(s) {
    const yh = ensureYouthHype(s);
    const lf = ensureLocalFAs(s);
    const value = round1(clamp(yh.localFARelation != null ? yh.localFARelation : 45, 0, 100));
    const suspicionUntil = (typeof lf.coopSuspicionUntil === 'number') ? lf.coopSuspicionUntil : -1;
    const suspicious = (s.turn || 0) < suspicionUntil;
    let label = '谨慎观望', tone = 'mid', desc = '地方足协对民间商业青训保持观察：不反对其办赛与青训营，但对选材秩序与人才归属仍有保留。';
    if (value >= 75) { label = '共融协作'; tone = 'good'; desc = '地方足协同民间商业青训形成稳定协作：联合办赛、教练交流与球员推荐常态化，共同扩大青训人口与选材面。'; }
    else if (value >= 55) { label = '协作交流'; tone = 'good'; desc = '地方足协愿意与民间商业青训交流合作：可共同组织赛事、共享教练与选材信息，但仍在观察其青训质量与未成年球员保护。'; }
    else if (value < 35) { label = '戒备抵触'; tone = 'bad'; desc = '地方足协对民间商业青训戒备明显：担心其争夺生源、打乱本地赛事与梯队秩序，青训/体教政策落地会受到牵连。'; }
    let chanceMod = 0, effectMod = 0;
    if (value >= 65) { chanceMod = 0.012; effectMod = 0.015; }
    else if (value < 35) { chanceMod = -0.018; effectMod = -0.02; }
    return {
      value: value, label: label, tone: tone, desc: desc,
      suspicious: suspicious, suspicionLeft: suspicious ? Math.max(0, suspicionUntil - (s.turn || 0)) : 0,
      chanceMod: chanceMod, effectMod: effectMod
    };
  }
  function getYouthCommercialSystemOverview(s) {
    const yh = ensureYouthHype(s);
    const rel = getYouthHypeLocalFARelation(s);
    const lf = ensureLocalFAs(s);
    const coop = yh.cooperation || { active: false, startTurn: -99 };
    const regulated = isYouthHypeRegulated(s);
    const pro = yh.proPlayers || 0, nat = yh.nationalPlayers || 0;
    let stage = 0, stageLabel = '民间自办', stageDesc = '以自有赛事、夏令营与内容传播运营，尚未纳入足协备案指导；地方足协对其保持观望。';
    if (coop.active && rel.value >= 70 && pro >= 3) {
      stage = 3; stageLabel = '体系融合';
      stageDesc = '民间商业青训与官方青训、地方足协形成稳定协作：就业余赛事、教练培训与球员输送定期交流，成为职业梯队与国家队选材的补充渠道。';
    } else if (coop.active) {
      stage = 2; stageLabel = '合作共建';
      stageDesc = '足协与追风少年开展合作共建：官方青训提供教练培训、文化教育与选材通道，追风少年继续向职业联赛与国家队输送球员；地方足协关系决定合作阻力大小。';
    } else if (regulated) {
      stage = 1; stageLabel = '备案指导中';
      stageDesc = '足协已将其纳入青训赛事与内容备案指导：赛事、收费与未成年球员保护纳入常规沟通，地方足协态度相对缓和。';
    }
    return {
      stage: stage, stageLabel: stageLabel, stageDesc: stageDesc,
      brand: (D.YOUTH_HYPE && D.YOUTH_HYPE.brand) || '追风少年足球',
      owner: (D.YOUTH_HYPE && D.YOUTH_HYPE.owner) || '追风老李',
      proPlayers: pro, nationalPlayers: nat, kids: yh.kids || 0,
      commercial: round1(yh.commercial || 0), influence: round1(yh.influence || 0), heat: round1(yh.heat || 0),
      coopActive: !!coop.active, coopStartTurn: coop.startTurn || -99,
      eligible: pro >= 2 && !coop.active, needPro: Math.max(0, 2 - pro),
      regulated: regulated, regulatedLeft: regulated ? Math.max(0, yh.regulatedUntil - (s.turn || 0)) : 0,
      localFARelation: rel,
      stageThresholds: '合作共建：已合作；体系融合：合作 + 地方足协关系 ≥70 + 职业球员 ≥3 人',
      history: (yh.history || []).filter(function (h) { return /地方足协|对话|合作|备案/.test(h.text || ''); }).slice(0, 4)
    };
  }
  function updateYouthHypeLocalFARelationAtEnd(s, isHalfEnd) {
    const yh = ensureYouthHype(s);
    const lf = ensureLocalFAs(s);
    const ov = getLocalFAOverview(s);
    const suspicious = (s.turn || 0) < (lf.coopSuspicionUntil || -1);
    const coop = !!(yh.cooperation && yh.cooperation.active);
    const regulated = isYouthHypeRegulated(s);
    let target = 45 + (ov.avgRelation - 46) * 0.35 + ((yh.proPlayers || 0) >= 2 ? 4 : 0) + (regulated ? 4 : 0) + (coop && !suspicious ? 4 : 0) - (coop && suspicious ? 8 : 0) - (suspicious ? 6 : 0);
    if (((s.turn || 0) - (yh.localDialogueTurn == null ? -99 : yh.localDialogueTurn)) <= 2) target += 6;
    if (s.youthSystem && policyLevel(s, 'campus_league_system') >= 1 && policyLevel(s, 'pro_academy_system') >= 1) target += 2;
    const before = yh.localFARelation != null ? yh.localFARelation : 45;
    yh.localFARelation = clamp(round1(before + (clamp(target, 15, 85) - before) * 0.06), 0, 100);
    const band = yh.localFARelation >= 65 ? 'high' : yh.localFARelation < 35 ? 'low' : 'mid';
    if (isHalfEnd && yh.localRelBand !== band) {
      if (band === 'high') {
        pushYouthHypeHistory(s, '民间商业青训与地方足协关系升温：双方在青少年赛事、教练交流与选材推荐上开始形成协作', 'pos');
        addNews(s, { source: 'official', title: '地方足协与民间商业青训关系升温：联合赛事与选材交流增多', summary: '随着足协持续沟通与民间青训规范运营，多地地方足协开始与「追风少年足球」等社会青训机构联合办赛、交流教练与推荐球员，青训/体教政策落地也更顺畅。', tone: 'pos', tag: '青训' });
      } else if (band === 'low') {
        pushYouthHypeHistory(s, '民间商业青训与地方足协关系转冷：地方足协对其选材与赛事安排戒备加重', 'neg');
        addNews(s, { source: 'pro', title: '地方足协与民间商业青训关系转冷：选材秩序与人才归属引担忧', summary: '多家地方足协对民间商业青训机构的赛事安排与选材方式表示担忧，认为可能冲击本地青训梯队与校园足球秩序；青训与体教政策在地方落地受到一定拖累。', tone: 'neg', tag: '治理' });
      }
      yh.localRelBand = band;
    }
    return yh.localFARelation;
  }
  function getYouthHypePartnerDefs(s) {
    const yh = ensureYouthHype(s);
    return (yh.partners || []).map(function (id) { return ENTERPRISE_MAP[id] || null; }).filter(Boolean);
  }
  function getYouthHypePolicyDrag(s) {
    if (!s || !s.youthHype) return 0;
    const yh = ensureYouthHype(s);
    if (typeof getNationalExpectationStatus === 'function' && getNationalExpectationStatus(s).met) return 0;
    if (isYouthHypeRegulated(s)) return 0;
    if (yh.endorsed) return clamp(0.02 + (yh.partners ? yh.partners.length * 0.012 : 0) + (yh.influence / 100) * 0.04, 0, 0.09);
    if (!yh.partners || !yh.partners.length) return (yh.influence || 0) >= 55 ? 0.02 : 0;
    return clamp(0.025 + (yh.influence / 100) * 0.08 + yh.partners.length * 0.012, 0, 0.12);
  }
  function pushYouthHypeHistory(s, text, tone) {
    const yh = ensureYouthHype(s);
    yh.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: text, tone: tone || 'neu' });
    if (yh.history.length > 12) yh.history.length = 12;
  }
  function getYouthHypeOverview(s) {
    const yh = ensureYouthHype(s);
    const def = D.YOUTH_HYPE || {};
    const partnerDefs = getYouthHypePartnerDefs(s);
    const regulated = isYouthHypeRegulated(s);
    const vanity = round1(yh.vanity || 0);
    let riskLabel = '波动较低：训练与心态较稳定';
    if (vanity >= 65) riskLabel = '波动较大：心态与自律面临考验';
    else if (vanity >= 45) riskLabel = '波动较明显：需关注训练专注度与自律';
    else if (vanity >= 25) riskLabel = '有一定波动：赛事曝光开始影响心态';
    const coop = yh.cooperation || { active: false, startTurn: -99 };
    const suspicionUntil = (s.localFAs && typeof s.localFAs.coopSuspicionUntil === 'number') ? s.localFAs.coopSuspicionUntil : -1;
    const coopSuspicious = (s.turn || 0) < suspicionUntil;
    return {
      brand: def.brand || '追风少年足球', owner: def.owner || '追风老李', company: def.company || '追风少年体育文化公司',
      influencerId: def.influencerId || 'inf_zhuifeng',
      heat: round1(yh.heat), influence: round1(yh.influence), vanity: vanity, riskLabel: riskLabel,
      trophies: yh.trophies || 0, commercial: round1(yh.commercial || 0), kids: yh.kids || 0, proPlayers: yh.proPlayers || 0,
      nationalPlayers: yh.nationalPlayers || 0,
      cooperation: {
        active: !!coop.active, startTurn: coop.startTurn || -99,
        eligible: (yh.proPlayers || 0) >= 2 && !coop.active,
        needPro: Math.max(0, 2 - (yh.proPlayers || 0)),
        suspicionActive: coopSuspicious, suspicionLeft: coopSuspicious ? Math.max(0, suspicionUntil - (s.turn || 0)) : 0
      },
      localFARelation: getYouthHypeLocalFARelation(s),
      commercialSystem: getYouthCommercialSystemOverview(s),
      partners: partnerDefs.map(function (e) { return { id: e.id, name: e.name, sector: e.sector, sectorName: (ENTERPRISE_SECTORS[e.sector] || {}).name || e.sector, short: e.short, glyph: e.glyph }; }),
      partnerIds: (yh.partners || []).slice(),
      regulated: regulated, regulatedLeft: regulated ? Math.max(0, yh.regulatedUntil - (s.turn || 0)) : 0,
      endorsed: !!yh.endorsed,
      policyDrag: round2(getYouthHypePolicyDrag(s)),
      history: (yh.history || []).slice(0, 6)
    };
  }
  function addYouthHypePartner(s, def) {
    const yh = ensureYouthHype(s);
    if (!def || yh.partners.indexOf(def.id) >= 0) return false;
    yh.partners.push(def.id);
    yh.influence = clamp(round1((yh.influence || 0) + 6), 0, 100);
    yh.heat = clamp(round1((yh.heat || 0) + 3), 0, 100);
    const sd = ENTERPRISE_SECTORS[def.sector] || { name: def.sector };
    pushYouthHypeHistory(s, (def.name || '某企业') + '（' + sd.name + '）与追风少年达成青少年赛事与品牌合作，加入其合作网络', 'neu');
    addNews(s, { source: 'pro', title: (def.name || '企业') + '与「追风少年足球」达成战略合作：青少年赛事与内容', summary: '双方宣布将在国际青少年足球邀请赛、青训装备与青少年体育内容上展开合作。赛事曝光与商业活动增多时，孩子的训练节奏和心态也可能受到影响。', tone: 'neu', tag: '青训' });
    return true;
  }
  function runYouthHypeAction(s, actionId) {
    const yh = ensureYouthHype(s);
    if (actionId === 'youth_hype_cooperate') {
      if ((yh.proPlayers || 0) < 2) return '尚未达到合作门槛：追风少年需先稳定向职业联赛输送至少 2 名球员（当前 ' + (yh.proPlayers || 0) + ' 名）';
      if (yh.cooperation && yh.cooperation.active) return '已与追风少年开展民间商业青训合作共建';
      const priorRel = getYouthHypeLocalFARelation(s).value;
      if (!yh.cooperation) yh.cooperation = {};
      yh.cooperation.active = true; yh.cooperation.startTurn = s.turn || 0; yh.cooperation.mode = 'official_coach_support';
      const relDrop = priorRel >= 60 ? 8 : 15;
      yh.localFARelation = clamp(round1((yh.localFARelation != null ? yh.localFARelation : 45) - relDrop), 0, 100);
      const lf = ensureLocalFAs(s);
      const drop = priorRel >= 60 ? 3 : 5;
      const suspStages = priorRel >= 60 ? 2 : 4;
      (D.LOCAL_FAS || []).forEach(function (def) {
        const it = lf.items[def.id];
        if (it) it.relation = clamp(round1(it.relation - drop), 0, 100);
      });
      lf.coopSuspicionUntil = (s.turn || 0) + suspStages;
      lf.coopSuspicionNoted = false;
      lf.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: '足协与「追风少年足球」签署民间商业青训合作共建协议：地方足协对青训主导权与人才归属有所顾虑，关系短期降温', tone: 'neg' });
      if (lf.history.length > 12) lf.history.length = 12;
      syncLawLocalAssociations(s);
      pushYouthHypeHistory(s, '足协与「追风少年足球」开展民间商业青训合作共建：官方青训提供教练与教育支持，追风少年继续向职业联赛与国家队输送球员；地方足协对此持保留态度（地方足协-民间青训关系 ' + priorRel + ' → ' + getYouthHypeLocalFARelation(s).value + '）', 'neu');
      addNews(s, { source: 'official', title: '足协与「追风少年足球」共建民间商业青训体系', summary: '足协与追风少年签署合作共建协议：官方青训提供教练培训、文化教育与选材通道，追风少年继续以商业赛事与青训营培养球员。此举为民间商业青训保留了合作空间，但多地地方足协对青训主导权与人才归属有所顾虑，短期内关系趋于谨慎与观望。', tone: 'neu', tag: '青训' });
      addNews(s, { source: 'pro', title: '地方足协对足协牵手商业青训表示疑虑：青训主导权归谁？', summary: '多家地方足协会员协会认为，足协在未充分与地方协商的情况下与追风少年合作，可能冲击本地青训体系与选材秩序；地方足协关系普遍下降，短期内政策落地可能受影响。', tone: 'neg', tag: '治理' });
      const posts = generateInfluencerPosts(s, { kind: 'youth_hype', action: 'cooperate' });
      return '已与「追风少年足球」开展民间商业青训合作共建：青训质量与商业曝光小幅提升；地方足协关系 -' + drop + '，民间青训-地方足协关系降至 ' + getYouthHypeLocalFARelation(s).value + '，进入 ' + suspStages + ' 个阶段合作观察期' + (posts && posts.length ? '（网红圈已发声）' : '');
    }
    if (actionId === 'youth_hype_local_dialogue') {
      const before = getYouthHypeLocalFARelation(s).value;
      yh.localFARelation = clamp(round1((yh.localFARelation != null ? yh.localFARelation : 45) + 8), 0, 100);
      yh.localDialogueTurn = s.turn || 0;
      const lfD = ensureLocalFAs(s);
      (D.LOCAL_FAS || []).forEach(function (def) {
        const it = lfD.items[def.id];
        if (it) it.relation = clamp(round1(it.relation + 1.5), 0, 100);
      });
      let shortened = false;
      if (lfD.coopSuspicionUntil > (s.turn || 0)) {
        lfD.coopSuspicionUntil = Math.max((s.turn || 0), lfD.coopSuspicionUntil - 1);
        shortened = true;
      }
      lfD.coopSuspicionNoted = false;
      lfD.lastAttentionTurn = s.turn || 0;
      lfD.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: '足协组织地方足协与民间商业青训机构对话：双方就青训选材、赛事安排与球员输送交流意见，地方足协态度有所缓和', tone: 'pos' });
      if (lfD.history.length > 12) lfD.history.length = 12;
      syncLawLocalAssociations(s);
      pushYouthHypeHistory(s, '足协组织地方足协与「追风少年足球」对话会：双方就青训选材、赛事安排与人才输送交流意见，民间青训与地方足协关系 ' + before + ' → ' + getYouthHypeLocalFARelation(s).value, 'pos');
      addNews(s, { source: 'official', title: '足协组织地方足协与民间商业青训对话会：促进相互理解与协作', summary: '各地足协与「追风少年足球」等社会青训机构围绕青训选材、赛事安排、未成年球员保护与人才输送展开对话，并约定建立常态化沟通机制；地方足协对民间商业青训的了解与信任有所提升。', tone: 'pos', tag: '青训' });
      return '已组织民间商业青训与地方足协对话：民间青训-地方足协关系 +8（' + before + ' → ' + getYouthHypeLocalFARelation(s).value + '），各地方足协关系 +1.5' + (shortened ? '，合作观察期缩短 1 个阶段' : '');
    }
    if (actionId !== 'youth_hype_regulate') return '';
    yh.localFARelation = clamp(round1((yh.localFARelation != null ? yh.localFARelation : 45) + 3), 0, 100);
    yh.regulatedUntil = Math.max(yh.regulatedUntil || -1, (s.turn || 0) + 4);
    yh.influence = clamp(round1((yh.influence || 0) - 8), 0, 100);
    yh.heat = clamp(round1((yh.heat || 0) - 4), 0, 100);
    if (yh.vanity > 0) yh.vanity = clamp(round1(yh.vanity - 3), 0, 100);
    const es = ensureEnterprisesState(s);
    (yh.partners || []).forEach(function (id) {
      const it = es.items && es.items[id];
      if (!it) return;
      it.relation = clamp(round1((it.relation || 50) - 2), 0, 100);
      it.willing = clamp(round1((it.willing || 50) - 1.5), 8, 96);
    });
    pushYouthHypeHistory(s, '足协与「' + ((D.YOUTH_HYPE && D.YOUTH_HYPE.brand) || '追风少年足球') + '」开展沟通并推进备案：赛事与收费备案、规范未成年人曝光与低龄赛事安排', 'pos');
    // 同期与基层民间青训团体沟通，了解训练与教练需求
    const gy = ensureGrassrootsYouth(s);
    gy.trust = clamp(round1((gy.trust || 60) + 2), 0, 100);
    gy.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: '足协同期与基层民间青训团体沟通，了解基层训练、场地与教练需求', tone: 'neu' });
    if (gy.history.length > 10) gy.history.length = 10;
    const posts = generateInfluencerPosts(s, { kind: 'youth_hype', action: 'regulate' });
    return '已发布青训赛事与传播规范指引：追风少年进入 4 个阶段备案沟通期，赛事曝光与商业活动节奏放缓；关联企业短期降温' + (posts && posts.length ? '（网红圈已发声）' : '');
  }
  function updateYouthHypeAtEndTurn(s, isHalfEnd) {
    const yh = ensureYouthHype(s);
    const def = D.YOUTH_HYPE || {};
    const regulated = isYouthHypeRegulated(s);
    const partnerDefs = getYouthHypePartnerDefs(s);
    const info = {
      heat: round1(yh.heat), influence: round1(yh.influence), vanity: round1(yh.vanity),
      trophies: yh.trophies || 0, commercial: round1(yh.commercial || 0), kids: yh.kids || 0, proPlayers: yh.proPlayers || 0,
      partnerNames: partnerDefs.map(function (e) { return e.name; }), partners: yh.partners.length,
      regulated: regulated, regulatedLeft: regulated ? Math.max(0, yh.regulatedUntil - s.turn) : 0,
      endorsed: !!yh.endorsed, newTrophy: false, newPartner: null, affectedKids: [], notes: []
    };
    // 热度在季度间缓慢向基本盘回归；规范整改与官方背书会改变基本盘
    const baseHeat = clamp(round1(34 + s.metrics.fanTrust * 0.12 + s.metrics.mediaSelf * 0.12 + (yh.trophies || 0) * 1.1 + (yh.endorsed ? 10 : 0) - (regulated ? 6 : 0)), 12, 95);
    yh.heat = clamp(round1(yh.heat + (baseHeat - yh.heat) * 0.08), 0, 100);
    updateYouthHypeLocalFARelationAtEnd(s, isHalfEnd);
    if (!isHalfEnd) {
      info.heat = round1(yh.heat); info.influence = round1(yh.influence); info.vanity = round1(yh.vanity);
      return info;
    }
    const hypeInf = INFLUENCER_MAP.inf_zhuifeng || null;
    // 0) 国家队/U系列/国奥成绩达到预期时，追风少年转向支持青训改革；成绩回落则恢复质疑
    const expNow = getNationalExpectationStatus(s);
    if (expNow.met && !yh.lowAgeBacked) {
      yh.lowAgeBacked = true;
      pushYouthHypeHistory(s, '国家队/U系列/国奥成绩达到预期，追风少年公开转向支持青训改革：不再联合赞助商抵制低龄技术与校园青训政策', 'pos');
      addNews(s, { source: 'self', title: '追风少年转向支持青训改革：国家队与U系列成绩说明技术流走得通', summary: '随着国家队、U系列或国奥取得预期战绩，「追风少年足球」公开表示支持足协低龄技术、校园与社区青训改革，不再联合赞助商抵制；相关低龄青训政策效果恢复 100%。', tone: 'pos', tag: '青训' });
      if (hypeInf) {
        const post = makeInfluencerPost(s, hypeInf, '国家队和U系列都踢出成绩了，还有什么好争的？技术流青训是对的，追风少年支持足协把低龄基本功做扎实！', 'pos', '青训');
        postToNews(s, post, '网红');
      }
    } else if (!expNow.met && yh.lowAgeBacked) {
      yh.lowAgeBacked = false;
      pushYouthHypeHistory(s, '国家队/U系列近期战绩回落，追风少年重新质疑低龄技术改革并联合赞助商游说', 'neg');
    }
    // 1) 低龄邀请赛与奖杯：按赛季节奏定期拿低龄邀请赛奖杯，自媒体吹捧刷屏，带动热度与赛事/夏令营/赞助收入
    const trophyDue = (!regulated && ((s.turn || 0) % 2 === 0) && yh.heat >= 32) || (regulated && ((s.turn || 0) % 4 === 0));
    if (trophyDue) {
      yh.trophies = (yh.trophies || 0) + 1;
      yh.heat = clamp(round1(yh.heat + 4), 0, 100);
      const gain = round1(0.22 + (yh.heat / 360) + (yh.endorsed ? 0.18 : 0) + yh.partners.length * 0.04);
      yh.commercial = round1((yh.commercial || 0) + gain);
      yh.kids = clamp((yh.kids || 32) + 2 + (((s.turn || 0) + yh.trophies) % 4), 10, 300);
      info.newTrophy = true;
      info.commercial = yh.commercial; info.heat = round1(yh.heat); info.kids = yh.kids;
      // 短期热度与商业好处：这是它吸引家长和社会力量的一面（注意：不涉及让孩子直播卖货）
      applyRawEffects(s, { commercial: round2(0.08 + (yh.endorsed ? 0.06 : 0) + (regulated ? 0.02 : 0.05)), fanTrust: round2(regulated ? 0.02 : 0.06), mediaSelf: round2(regulated ? 0.02 : 0.06) });
      const cupName = YOUTH_HYPE_TROPHY_NAMES[(((s.turn || 0) + (yh.trophies || 0)) % YOUTH_HYPE_TROPHY_NAMES.length + YOUTH_HYPE_TROPHY_NAMES.length) % YOUTH_HYPE_TROPHY_NAMES.length];
      const trophyText = '「追风少年足球」夺得' + cupName + '冠军：相关赛事视频受到关注，赛事报名与夏令营咨询增加';
      pushYouthHypeHistory(s, trophyText, 'neu');
      recordYouthAchievement(s, '追风少年足球夺得' + cupName + '冠军，小球员捧杯画面受到关注', 'hype');
      if (hypeInf) {
        const post = makeInfluencerPost(s, hypeInf, '又一座国际杯冠军！追风少年在' + cupName + '夺冠，这批孩子里说不定就有未来的国脚！想来的家长评论区扣 1～', 'pos', '青训');
        postToNews(s, post, '网红');
      }
      addNews(s, { source: 'self', title: '追风少年夺得' + cupName + '冠军：赛事视频受到关注，夏令营咨询增加', summary: '国际青少年赛事成绩与视频内容带来关注，也让更多家长了解其青训营。有教练指出，青少年赛事与系统训练侧重不同，需要平衡比赛、曝光与基础训练；少数顶尖苗子仍可能进入职业梯队。', tone: 'neu', tag: '青训' });
    }
    // 2) 虚荣与自律侵蚀：自媒体把奖杯和个别孩子吹成“神童”，大部分孩子容易心态失衡；顶尖苗子受影响相对小
    const coopActive = !!(yh.cooperation && yh.cooperation.active);
    const vanityGain = round1(((regulated ? 0.6 : 2.0) * (coopActive ? 0.55 : 1)) + (yh.heat / 100) * 1.4 + (yh.endorsed ? 1.0 : 0) + (info.newTrophy ? 1.4 : 0));
    yh.vanity = clamp(round1((yh.vanity || 0) + vanityGain), 0, 100);
    // 3) 对青训质量与少儿球员的影响：高曝光 + 吹捧 + 赢球包装 → 多数孩子浮躁、自律变差；顶尖天赋仍可能成长
    const harm = round2(((regulated ? 0.06 : 0.14) + ((yh.vanity || 0) / 100) * (regulated ? 0.10 : 0.20)) * (coopActive ? 0.55 : 1));
    applyRawEffects(s, { youthQuality: -harm });
    if (coopActive) {
      // 官方青训与民间商业青训合作共建：教练与教育支持改善训练质量，继续为职业联赛与国家队输送人才
      applyRawEffects(s, { youthQuality: 0.10, youthPop: 0.04, youthStrength: 0.04, commercial: 0.06, mediaSelf: 0.03 });
      info.notes.push('足协与追风少年合作共建：官方教练与教育支持改善其青训质量，民间商业青训继续向职业梯队与国家队输送球员');
      if (s.youth && Array.isArray(s.youth.players) && s.youth.players.length < 72 && chance(s, 0.28)) {
        const promotedKid = addYouthProspect(s, { age: randInt(s, 14, 16), style: 'wings' });
        if (promotedKid) {
          promotedKid.commercialPipeline = true;
          info.notes.push('民间商业青训推荐' + promotedKid.name + '进入官方青训观察名单');
        }
      }
    }
    info.notes.push('赛事曝光与商业活动增加，对少儿球员的系统训练时间形成一定挤占');
    const kids = (s.youth && Array.isArray(s.youth.players)) ? s.youth.players.filter(function (p) { return p.age <= 14; }) : [];
    if (kids.length && (yh.vanity || 0) > 18) {
      const pool = kids.slice().sort(function (a, b) { return (b.potential || 0) - (a.potential || 0); }).slice(0, Math.min(3, kids.length));
      pool.forEach(function (p) {
        const topTalent = (p.potential || 0) >= 78;
        const fGain = round1(((regulated ? 0.3 : 0.7) + (yh.vanity / 100) * 0.8) * (topTalent ? 1.2 : 1));
        const dLoss = round1(((regulated ? 0.2 : 0.5) + (yh.vanity / 100) * 0.8) * (topTalent ? 0.45 : 1));
        p.fame = clamp(round1((p.fame || 0) + fGain), 0, 100);
        p.discipline = clamp(round1((p.discipline != null ? p.discipline : 55) - dLoss), 15, 100);
        p.hypeKid = true;
        info.affectedKids.push(p.name);
      });
      info.affectedKids.forEach(function (nm) {
        const pp = kids.filter(function (x) { return x.name === nm; })[0];
        if (pp && (pp.potential || 0) >= 78) info.notes.push('顶尖苗子' + nm + '仍受到职业梯队关注：天赋突出，同时需要平衡训练与曝光');
      });
    }
    // 4) 关联企业联盟：与电商、民企、科技等利益相关企业联合，影响足协改革
    if (regulated) {
      yh.influence = clamp(round1((yh.influence || 0) - 2.5), 0, 100);
      const es = ensureEnterprisesState(s);
      (yh.partners || []).slice().forEach(function (id) {
        const it = es.items && es.items[id];
        if (it) it.relation = clamp(round1((it.relation || 50) - 1), 0, 100);
        if (((s.turn || 0) + id.length) % 2 === 0) {
          yh.partners = yh.partners.filter(function (x) { return x !== id; });
          const defE = ENTERPRISE_MAP[id];
          if (defE) { pushYouthHypeHistory(s, (defE.name || '合作企业') + '在规范整改期选择与追风少年保持距离，退出其青训赛事联盟', 'pos'); info.notes.push((defE.name || '合作企业') + '退出联盟'); }
        }
      });
    } else {
      const limit = def.partnerLimit || 3;
      if (yh.partners.length < limit && ((s.turn || 0) - (yh.lastPartnerTurn == null ? -99 : yh.lastPartnerTurn)) >= 2 && yh.influence >= 12) {
        const sectors = def.partnerSectors || ['ecommerce', 'private', 'tech'];
        const es = ensureEnterprisesState(s);
        const cands = ENTERPRISES.filter(function (e) { return sectors.indexOf(e.sector) >= 0 && yh.partners.indexOf(e.id) < 0; });
        if (cands.length) {
          cands.sort(function (a, b) {
            const ia = (es.items && es.items[a.id]) || {}, ib = (es.items && es.items[b.id]) || {};
            return ((ib.relation || 50) + (ib.willing || 50) * 0.5) - ((ia.relation || 50) + (ia.willing || 50) * 0.5);
          });
          const pick = cands[0];
          if (addYouthHypePartner(s, pick)) {
            yh.lastPartnerTurn = s.turn;
            info.newPartner = pick.name;
            info.notes.push(pick.name + '加入追风少年企业联盟');
          }
        }
      }
      // 联盟影响力增长；联盟越强，越能游说影响足协青训改革（政策阻力见 getYouthHypePolicyDrag）
      yh.influence = clamp(round1((yh.influence || 0) + 1.0 + yh.partners.length * 0.7 + (yh.endorsed ? 1.2 : 0)), 0, 100);
      if (yh.partners.length >= 2 && ((s.turn || 0) - (yh.lastAllianceTurn == null ? -99 : yh.lastAllianceTurn)) >= 4) {
        yh.lastAllianceTurn = s.turn;
        const names = getYouthHypePartnerDefs(s).map(function (e) { return e.name; });
        const text = '「追风少年足球」联合' + names.join('、') + '向足协提交“青少年赛事市场化建议”：希望放宽赛事审批与集训征调安排，并表示若调整幅度过大将联合更多赞助商与内容账号表达意见';
        pushYouthHypeHistory(s, text, 'neu');
        info.notes.push('企业联盟向足协提交建议，对青训政策推进形成影响');
        addNews(s, { source: 'pro', title: '追风少年联合多家企业向足协提交青训赛事建议', summary: text + '。多位执委提出：低龄赛事安排需要兼顾比赛机会、系统训练与基层教练的教学节奏。', tone: 'neu', tag: '青训' });
        applyRawEffects(s, { political: -0.15, mediaSelf: -0.1 });
      }
    }
    // 5) 官方背书与规范整改的持续后果
    if (yh.endorsed) {
      applyRawEffects(s, { commercial: 0.16, fanTrust: 0.08, mediaSelf: 0.06, youthQuality: -0.08 });
      info.notes.push('官方背书持续放大其流量与商业变现，青训导向继续被稀释');
    }
    if (regulated) {
      applyRawEffects(s, { youthQuality: 0.06, mediaSelf: -0.1 });
      info.notes.push('规范整改期：训练秩序回暖，但流量账号持续发声质疑足协');
    }
    info.heat = round1(yh.heat); info.influence = round1(yh.influence); info.vanity = round1(yh.vanity);
    info.trophies = yh.trophies || 0; info.commercial = round1(yh.commercial || 0); info.kids = yh.kids || 0;
    info.partnerNames = getYouthHypePartnerDefs(s).map(function (e) { return e.name; });
    info.partners = yh.partners.length;
    info.proPlayers = yh.proPlayers || 0;
    return info;
  }

  /* ============================================================
   * 基层民间青训团体观察：山娃青训日记、青苗公益青训
   * 以义务/低收费训练为主，为基层孩子保留平台并向职业梯队推荐苗子
   * ============================================================ */
  function ensureGrassrootsYouth(s) {
    const init = (D.GRASSROOTS_YOUTH && D.GRASSROOTS_YOUTH.init) || {};
    if (!s.grassrootsYouth) s.grassrootsYouth = {};
    const gy = s.grassrootsYouth;
    if (typeof gy.offered !== 'number') gy.offered = init.offered || 0;
    if (typeof gy.kids !== 'number') gy.kids = init.kids != null ? init.kids : 60;
    if (typeof gy.coaches !== 'number') gy.coaches = init.coaches != null ? init.coaches : 14;
    if (typeof gy.trust !== 'number') gy.trust = init.trust != null ? init.trust : 62;
    if (!Array.isArray(gy.history)) gy.history = [];
    if (typeof gy.lastTurn !== 'number') gy.lastTurn = -99;
    return gy;
  }
  function getGrassrootsYouthOverview(s) {
    const gy = ensureGrassrootsYouth(s);
    const def = D.GRASSROOTS_YOUTH || {};
    const groups = (def.groups || []).map(function (g) {
      const inf = INFLUENCER_MAP[g.influencerId] || {};
      const faDef = g.localFaId ? (D.LOCAL_FAS || []).filter(function (x) { return x.id === g.localFaId; })[0] : null;
      return {
        id: g.id, name: g.name, glyph: g.glyph || inf.glyph || '青', platform: g.platform || inf.platform || '',
        region: g.region || '', focus: g.focus || '', influencerId: g.influencerId || '',
        model: g.model || '', localFaId: g.localFaId || '', localFaName: faDef ? faDef.name : '',
        clubName: g.clubName || '', schoolName: g.schoolName || '',
        followers: inf.followers || 0, desc: g.desc || inf.desc || ''
      };
    });
    return {
      groups: groups, offered: gy.offered || 0, kids: gy.kids || 0, coaches: gy.coaches || 0,
      trust: round1(gy.trust || 0), history: (gy.history || []).slice(0, 5)
    };
  }
  function updateGrassrootsYouthAtEndTurn(s, isHalfEnd) {
    const gy = ensureGrassrootsYouth(s);
    const def = D.GRASSROOTS_YOUTH || {};
    const groups = def.groups || [];
    const info = { offered: gy.offered, kids: gy.kids, coaches: gy.coaches, trust: round1(gy.trust), newOffer: 0, groupCount: groups.length };
    if (!isHalfEnd) return info;
    const names = groups.slice(0, 3).map(function (g) { return g.name; }).join('、') + (groups.length > 3 ? '等' + groups.length + '家民间青训团体' : '');
    if ((s.turn || 0) % 2 === 0) {
      const add = groups.length > 1 ? 2 : 1;
      gy.offered = (gy.offered || 0) + add;
      gy.kids = (gy.kids || 0) + 3 + groups.length * 2;
      gy.coaches = (gy.coaches || 0) + 1;
      gy.trust = clamp(round1((gy.trust || 60) + 1.2), 0, 100);
      info.newOffer = add;
      const text = (names || '民间青训团体') + '又培养/推荐 ' + add + ' 名青训球员进入职业梯队与校园足球视野：依托地方足协、俱乐部青训梯队与校园网点，以义务/低收费训练、基础技术与文化课为主，为基层孩子保留持续踢球的平台';
      gy.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: text, tone: 'neu' });
      if (gy.history.length > 10) gy.history.length = 10;
      recordYouthAchievement(s, (names || '民间青训团体') + '培养/推荐 ' + add + ' 名青训球员，进入职业梯队与校园足球视野', 'grassroots');
      addNews(s, { source: 'pro', title: '民间青训好消息：' + (names || '公益青训团体') + '培养/推荐 ' + add + ' 名青训球员进入职业梯队视野', summary: '这些民间青训团体没有豪华基地，却与地方足协、各级联赛俱乐部青训梯队和校园足球网点长期协作，在基层教孩子基本功、文化课与做人，稳步为职业青训提供选材来源。', tone: 'pos', tag: '青训' });
      const grInf = INFLUENCER_MAP.inf_shanwa || INFLUENCER_MAP.inf_qingmiao;
      if (grInf) {
        const post = makeInfluencerPost(s, grInf, '今年又有 ' + add + ' 个孩子被职业梯队看中了。我们没别的本事，就是把基本功、文化课和做人一点点教好。', 'pos', '青训');
        postToNews(s, post, '网红');
      }
    } else {
      gy.kids = (gy.kids || 0) + 1 + groups.length;
      gy.trust = clamp(round1((gy.trust || 60) + 0.4), 0, 100);
    }
    // 细水长流：对青训人口、校园覆盖与青训质量形成长期正向补充（民间青训对中国足球的贡献）
    applyRawEffects(s, {
      youthPop: round2(0.04 + groups.length * 0.012),
      campusCoverage: round2(0.05 + groups.length * 0.016),
      youthQuality: round2(0.04 + groups.length * 0.012),
      fanTrust: 0.03
    });
    gy.lastTurn = s.turn;
    info.offered = gy.offered; info.kids = gy.kids; info.coaches = gy.coaches; info.trust = round1(gy.trust);
    return info;
  }

  /* ============================================================
   * 青训体系双轨：职业青训体系 × 校园青训体系
   *  - 两条路线都成立：职业抓精英上限，校园抓普及与向职业输送
   *  - 双轨贯通后互补加成，并与基层民间青训机构交流学习
   * ============================================================ */
  function ensureYouthSystem(s) {
    if (!s) return null;
    if (!s.youthSystem || typeof s.youthSystem !== 'object') s.youthSystem = {};
    const ys = s.youthSystem;
    if (!Array.isArray(ys.history)) ys.history = [];
    if (typeof ys.fedPlayers !== 'number') ys.fedPlayers = 0;
    if (typeof ys.exchangeCount !== 'number') ys.exchangeCount = 0;
    if (ys.lastReport === undefined) ys.lastReport = null;
    return ys;
  }
  function getYouthSystemOverview(s) {
    const ys = ensureYouthSystem(s);
    const proPol = POLICY_MAP.pro_academy_system;
    const campusPol = POLICY_MAP.campus_league_system;
    const proLv = policyLevel(s, 'pro_academy_system');
    const campusLv = policyLevel(s, 'campus_league_system');
    const synergy = Math.min(proLv, campusLv);
    const labels = ['尚未贯通', '初步衔接', '双轨贯通', '体系融合'];
    const descs = [
      '职业青训体系与校园青训体系尚未建立衔接：单走职业可以抓精英上限，单走校园可以抓普及基数，但校园到职业的稳定输送通道还没建立。',
      '初步衔接：校园校队联赛的优秀球员可进入俱乐部球探与试训视野；职业教练与基层民间青训开始交流学习。',
      '双轨贯通：校园青训每半年稳定向职业梯队输送球员，职业青训总监与教练走进校园，双方与民间青训机构互访学习，青训人口与精英质量同步提升。',
      '体系融合：小学—初中—高中—大学校园联赛、职业俱乐部梯队与基层民间青训形成完整人才链，校园持续为职业联赛与国家队输送球员。'
    ];
    const proLevels = proPol ? proPol.levels.map(function (l) { return l.name; }) : [];
    const campusLevels = campusPol ? campusPol.levels.map(function (l) { return l.name; }) : [];
    return {
      proLv: proLv, campusLv: campusLv, synergy: synergy,
      synergyLabel: labels[synergy], synergyDesc: descs[synergy], synergyLabels: labels,
      proName: proLv ? proLevels[proLv - 1] : '未启动',
      campusName: campusLv ? campusLevels[campusLv - 1] : '未启动',
      proLevels: proLevels, campusLevels: campusLevels,
      refsPro: (proPol && proPol.refs) || [], refsCampus: (campusPol && campusPol.refs) || [],
      proDesc: (proPol && proPol.desc) || '', campusDesc: (campusPol && campusPol.desc) || '',
      fedPlayers: ys.fedPlayers || 0, exchangeCount: ys.exchangeCount || 0,
      expectedFeed: campusLv >= 1 ? Math.min(4, campusLv + (synergy >= 2 ? 1 : 0)) : 0,
      history: (ys.history || []).slice(0, 6), lastReport: ys.lastReport || null
    };
  }
  function updateYouthSystemAtEndTurn(s, isHalfEnd) {
    const ys = ensureYouthSystem(s);
    const proLv = policyLevel(s, 'pro_academy_system');
    const campusLv = policyLevel(s, 'campus_league_system');
    const synergy = Math.min(proLv, campusLv);
    const labels = ['尚未贯通', '初步衔接', '双轨贯通', '体系融合'];
    const info = { proLv: proLv, campusLv: campusLv, synergy: synergy, synergyLabel: labels[synergy], fed: 0, newPlayers: [], exchanged: false };
    if (!isHalfEnd || (!proLv && !campusLv)) return info;
    if (campusLv >= 1) {
      const fed = Math.min(4, campusLv + (synergy >= 2 ? 1 : 0));
      info.fed = fed;
      const newPlayers = [];
      if (s.youth && Array.isArray(s.youth.players) && s.youth.players.length < 88) {
        const addN = Math.min(2, fed);
        for (let i = 0; i < addN; i++) {
          const p = addYouthProspect(s, { age: randInt(s, 14, 16) });
          if (p) { p.fromCampus = true; p.campusOrigin = true; newPlayers.push(p.name); }
        }
      }
      info.newPlayers = newPlayers;
      ys.fedPlayers = (ys.fedPlayers || 0) + fed;
      // 校园体系扩大普及面与选材基数；双轨贯通后与职业体系互补放大
      applyRawEffects(s, {
        youthPop: round2(0.12 * campusLv + 0.06 * synergy),
        campusCoverage: round2(0.10 * campusLv + 0.05 * synergy),
        youthQuality: round2(0.05 * campusLv + 0.10 * synergy + (proLv >= 1 ? 0.05 * synergy : 0)),
        youthStrength: round2(0.03 * campusLv + 0.07 * synergy)
      });
      const text = '校园青训体系向职业梯队输送 ' + fed + ' 名年轻球员' + (newPlayers.length ? '（' + newPlayers.join('、') + ' 进入官方青训观察）' : '') + '；双轨衔接：' + labels[synergy] + (proLv >= 1 ? '；职业青训教练与校园、民间青训交流学习' : '；职业青训体系尚未系统衔接');
      ys.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: text, tone: 'pos' });
      if (ys.history.length > 12) ys.history.length = 12;
      if ((s.turn || 0) % 2 === 0) {
        addNews(s, { source: 'official', title: '校园青训向职业梯队输送 ' + fed + ' 名球员', summary: '依托校园足球校队联赛与学训一体通道，' + (newPlayers.length ? newPlayers.join('、') + '等球员' : fed + ' 名球员') + '进入职业俱乐部梯队与官方青训观察名单。' + (synergy >= 1 ? '职业青训体系与校园青训体系正在互补贯通，双方教练也与基层民间青训机构开展交流学习。' : '若同步发展职业青训体系，校园到职业的衔接会更顺畅。'), tone: 'pos', tag: '青训' });
      }
    } else if (proLv >= 1) {
      // 职业体系独立运行：精英质量与训练水平提升，但校园选材面尚未打通
      applyRawEffects(s, { youthQuality: round2(0.12 * proLv), youthStrength: round2(0.08 * proLv), coachQuality: round2(0.05 * proLv) });
      ys.history.unshift({ turn: s.turn, year: currentPeriod(s).year, text: '职业青训体系独立运行：精英质量与训练水平提升，但校园选材面尚未系统打通', tone: 'neu' });
      if (ys.history.length > 12) ys.history.length = 12;
    }
    if ((proLv >= 1 && campusLv >= 1) || synergy >= 1 || proLv >= 2) {
      const gy = ensureGrassrootsYouth(s);
      gy.trust = clamp(round1((gy.trust || 60) + 0.8), 0, 100);
      gy.coaches = (gy.coaches || 0) + (synergy >= 2 ? 2 : 1);
      ys.exchangeCount = (ys.exchangeCount || 0) + 1;
      info.exchanged = true;
    }
    ys.lastReport = info;
    return info;
  }

  /* ============================================================
   * 阶段推进
   * ============================================================ */
  const DYNAMIC_KEYS = ['leagueHealth', 'commercial', 'attendance', 'integrity', 'mediaOfficial', 'mediaSelf', 'fanTrust', 'balance'];

  function applyTurnDynamics(s, scale) {
    const k = (typeof scale === 'number' && isFinite(scale)) ? scale : 1;
    const m = s.metrics, f = s.factions;
    const agg = aggregatePolicyEffects(s);
    // 派系阻抗：普通/困难难度下，被触怒或不满的派系会消极执行，让政策效果打折
    const resistInfo = getFactionResistance(s);
    const resistFactor = 1 - (resistInfo.penalty || 0);
    if (resistFactor < 0.999) Object.keys(agg).forEach(function (key) { agg[key] = agg[key] * resistFactor; });

    // 1) 直接累加的指标与城市系数（政策持续效果，按季度缩放）
    const TARGET_KEYS = ['youthPop', 'youthQuality', 'youthStrength', 'seniorStrength', 'womenStrength'];
    const direct = {};
    Object.keys(agg).forEach(function (key) { if (DYNAMIC_KEYS.indexOf(key) < 0 && TARGET_KEYS.indexOf(key) < 0) direct[key] = agg[key] * k; });
    applyRawEffects(s, direct);

    // 2) 慢变量：向由投入强度、青训基础与联赛环境共同决定的目标水平收敛
    // 青训资源富余加成：教练、基地与场地越多（超过门槛后仍有收益但边际递减），青训人口与质量目标越高
    const yResSurplus = (typeof getYouthResourceSurplus === 'function') ? getYouthResourceSurplus(s) : { popBonus: 0, qualityBonus: 0 };
    const targetPop = 9 + (m.campusCoverage / 100) * 10 + (agg.youthPop || 0) * 7.2 + (m.youthQuality - 30) * 0.12 + (yResSurplus.popBonus || 0);
    m.youthPop += (targetPop - m.youthPop) * (0.15 * k);
    const targetQ = 30 + (agg.youthQuality || 0) * 5.5 + (m.coachQuality - 35) * 0.28 + (m.campusCoverage - 40) * 0.10 + (m.youthPop - 12) * 0.08 + (yResSurplus.qualityBonus || 0);
    m.youthQuality += (targetQ - m.youthQuality) * (0.16 * k);
    const targetYS = 28 + (agg.youthStrength || 0) * 6.5 + (m.youthQuality - 35) * 0.5 + (m.youthPop - 12) * 0.12 + (m.campusCoverage - 40) * 0.08;
    m.youthStrength += (targetYS - m.youthStrength) * (0.16 * k);
    const targetSenior = 42 + (agg.seniorStrength || 0) * 9.0 + (m.youthStrength - 30) * 0.75 + (m.leagueHealth - 45) * 0.10 + getLegionPower(s);
    m.seniorStrength += (targetSenior - m.seniorStrength) * (0.16 * k);
    const targetWomen = 52 + (agg.womenStrength || 0) * 8.0 + (m.youthQuality - 40) * 0.25 + (m.campusCoverage - 40) * 0.06 + (m.leagueHealth - 45) * 0.08;
    m.womenStrength += (targetWomen - m.womenStrength) * (0.16 * k);

    // 3) 制度与舆情类指标：向“均衡目标”收敛，避免线性叠加失控
    const targetL = 40 + (agg.leagueHealth || 0) * 1.15 + (m.commercial - 45) * 0.12 + (m.attendance - 2.1) * 1.5 - Math.max(0, s.risk - 35) * 0.10 + (m.fanTrust - 45) * 0.06;
    m.leagueHealth += (targetL - m.leagueHealth) * (0.22 * k);

    const targetI = 46 + (agg.integrity || 0) * 3.0 - Math.max(0, s.risk - 35) * 0.10;
    m.integrity += (targetI - m.integrity) * (0.18 * k);

    const targetC = 38 + (agg.commercial || 0) * 1.6 + (m.leagueHealth - 45) * 0.15 + (m.attendance - 2.2) * 3.0 + (m.mediaSelf - 45) * 0.08;
    m.commercial += (targetC - m.commercial) * (0.22 * k);

    const targetAtt = 1.9 + (agg.attendance || 0) * 3.0 + (m.commercial - 40) * 0.012 + (m.fanTrust - 45) * 0.008 + (m.leagueHealth - 50) * 0.010;
    m.attendance += (targetAtt - m.attendance) * (0.20 * k);

    const targetO = 50 + (agg.mediaOfficial || 0) * 3.0 + (m.integrity - 50) * 0.15 + (s.political - 50) * 0.08 + (m.seniorStrength - 52) * 0.25 + (m.balance - 50) * 0.10;
    m.mediaOfficial += (targetO - m.mediaOfficial) * (0.20 * k);

    const targetS = 43 + (agg.mediaSelf || 0) * 1.8 + (m.fanTrust - 45) * 0.15 + (m.leagueHealth - 50) * 0.08 + (m.seniorStrength - 50) * 0.35 - Math.max(0, s.risk - 45) * 0.15;
    m.mediaSelf += (targetS - m.mediaSelf) * (0.28 * k);

    const targetF = 40 + (agg.fanTrust || 0) * 1.1 + (m.mediaSelf - 45) * 0.25 + (m.leagueHealth - 45) * 0.15 + (m.seniorStrength - 50) * 0.45 + (m.integrity - 45) * 0.15;
    m.fanTrust += (targetF - m.fanTrust) * (0.22 * k);

    // 派系消极执行的具体摩擦：教育、地方、资本、基层、球员、行政各拖累自己掌管的环节
    if (resistInfo.frictions) {
      const scaled = {};
      Object.keys(resistInfo.frictions).forEach(function (fk) { if (Math.abs(resistInfo.frictions[fk]) > 1e-9) scaled[fk] = round3(resistInfo.frictions[fk] * k * 2); });
      if (Object.keys(scaled).length) applyRawEffects(s, scaled);
    }

    let targetB = 46 + (agg.balance || 0) * 1.4 + (f.edu - 45) * 0.18 + (f.capital - 45) * 0.18 + (m.campusCoverage - 40) * 0.05;
    const mn = Math.min(f.edu, f.capital);
    if (mn < 45) targetB -= (45 - mn) * 0.5;
    m.balance += (targetB - m.balance) * (0.22 * k);

    // 4) 风险自然衰减与派系/政治资本漂移
    s.risk += -(0.6 + 0.45 * policyLevel(s, 'anti_corruption')) * k;
    FACTION_IDS.forEach(function (fid) {
      const rate = f[fid] < 28 ? 0.015 : 0.03;
      f[fid] += (50 - f[fid]) * rate * k;
    });
    s.political += ((f.bureau - 50) * 0.03 + (f.local - 50) * 0.025 + (f.edu - 50) * 0.012 + (f.media - 50) * 0.012) * k;
    clampAll(s);
  }

  const CHANGE_KEYS = ['seniorStrength', 'youthPop', 'youthQuality', 'youthStrength', 'womenStrength', 'leagueHealth', 'commercial', 'attendance', 'integrity', 'mediaOfficial', 'mediaSelf', 'fanTrust', 'balance', 'political', 'risk', 'funds'];
  function captureBefore(s) {
    const o = clone(s.metrics); o.funds = s.funds; o.political = s.political; o.risk = s.risk;
    return o;
  }
  function buildChanges(before, s) {
    const cur = clone(s.metrics); cur.funds = s.funds; cur.political = s.political; cur.risk = s.risk;
    return CHANGE_KEYS.map(function (k) {
      const b = before[k], a = cur[k], d = a - b;
      if (Math.abs(d) < 1e-9) return null;
      const f = formatDelta(k, d);
      return { key: k, label: f.label, delta: round2(d), text: f.text, css: f.good ? 'pos' : 'neg', before: b, after: a };
    }).filter(Boolean);
  }

  function advanceTurn(s) {
    if (s.gameOver) return null;
    const career = ensureCareer(s);
    if (career.pendingDecision) return null;
    if (s.events.pending.length) return null;
    if (typeof s.quarter !== 'number') s.quarter = 0;
    ensureMediaPressure(s); ensureInfluencers(s);
    ensureP0States(s);
    const fromTurn = s.turn, fromQuarter = s.quarter;
    const isHalfEnd = fromQuarter === 1; // 正在结算半年中的第二个季度（Q2 / Q4）
    const before = captureBefore(s);
    const pInfo = periodInfo(fromTurn, fromQuarter);
    const report = {
      fromTurn: fromTurn, fromQuarter: fromQuarter, quarterLight: !isHalfEnd,
      results: [], news: [], warnings: [], newAchievements: [], termEnd: false, retirements: [], newgens: [], influencerPosts: []
    };

    // 1. 财政结算：每季度按半年口径的一半结算，全年总量与旧版一致
    const incomeHalf = getIncome(s), upkeepHalf = getUpkeep(s);
    const qScale = 0.5;
    const income = round2(incomeHalf * qScale), upkeep = round2(upkeepHalf * qScale);
    s.funds = round2(s.funds + income - upkeep);

    // 2. 政策持续效果 + 基础趋势 + 均衡收敛（每季度按一半速率）
    applyTurnDynamics(s, qScale);

    // 3. 派系舆论施压持续发酵（每季度）
    const pressureInfo = updateMediaPressure(s);
    report.mediaPressure = pressureInfo;
    if (pressureInfo.warnings && pressureInfo.warnings.length) pressureInfo.warnings.forEach(function (w) { report.warnings.push(w); });

    // 3.5 足球网红热度变化（每季度）
    report.influencers = updateInfluencersAtQuarter(s);
    // 3.6 青训赛事流量生态：「追风少年足球」奖杯、自媒体吹捧、虚荣侵蚀与企业联盟
    report.youthHype = updateYouthHypeAtEndTurn(s, isHalfEnd);
    // 3.7 好的民间青训团体：默默输送苗子，对青训形成细水长流的正向贡献
    report.grassrootsYouth = updateGrassrootsYouthAtEndTurn(s, isHalfEnd);
    // 3.7.2 青训体系双轨：职业青训体系 × 校园青训体系，互补贯通与向职业输送
    report.youthSystem = updateYouthSystemAtEndTurn(s, isHalfEnd);
    // 3.8 地方足协会员协会：关系变化、球风匹配与地方青训贡献
    report.localFA = updateLocalFAsAtEndTurn(s, isHalfEnd);

    // 4. 足球城：运营收益每季度累计，阶段推进只在半年节点
    const cityInfo = updateCityAtEndTurn(s, isHalfEnd);
    report.city = cityInfo;

    let leagueInfo = null, results = [];
    if (isHalfEnd) {
      // 5. 青训梯队与海外球员成长、老化与退役（风格适应在成长阶段同步结算）
      const academyInfo = updateYouthAtEndTurn(s);
      const overseasInfo = updateOverseasAtEndTurn(s);
      s.national.overseasCount = getOverseasCount(s);
      report.academy = academyInfo;
      report.overseasSummary = getOverseasSummary(s);

      // 6. 联赛（半程 / 赛季末）
      leagueInfo = simulateLeagueHalf(s);
      report.league = leagueInfo;

      // 7. 国家队赛历
      results = simulateNationalTurn(s);
      report.results = results;

      // 8. 球员成长、老化、退役与新秀补充
      const playerInfo = updatePlayers(s);
      s.national.overseasCount = getOverseasCount(s);
      report.retirements = (playerInfo.retired || []).concat((overseasInfo && overseasInfo.retired) || []);
      report.newgens = playerInfo.newgens || [];

      // 8.2 经纪人行业：合规、行业活力与球员代理切换
      report.agents = updateAgentsAtEndTurn(s);

      // 8.5 粉丝效应、娱乐绯闻与夜店酒吧：更新关注度与自律，生成场外风波
      report.fans = updateFansAndNightlifeAtEndTurn(s);

      // 8.7 企业投资与产业招商：长期协议履约、到期与行业风险
      report.enterprises = updateEnterprisesAtEndTurn(s, true);
      if (report.enterprises.risks && report.enterprises.risks.length) {
        report.enterprises.risks.forEach(function (r) { report.warnings.push(r.text); });
      }

      // 8.75 P1/P2 扩展：外部冲击、区域财政、球员状态、国家队名单、杯赛/亚冠、体教、社会足球、反兴奋剂、处罚
      ensureP1States(s);
      report.external = updateExternalAtEndTurn(s, true);
      report.regions = updateRegionsAtEndTurn(s, true);
      report.playerStatus = updatePlayerStatusAtEndTurn(s, true);
      report.nationalSquad = updateNationalSquadAtEndTurn(s, true);
      report.cups = updateCupsAtEndTurn(s, true);
      report.eduReform = updateEduReformAtEndTurn(s, true);
      report.society = updateSocietyAtEndTurn(s, true);
      report.antidoping = updateAntidopingAtEndTurn(s, true);
      report.sanctions = updateSanctionsAtEndTurn(s, true);
      if (report.external && report.external.newShock) report.warnings.push('外部冲击：' + report.external.newShock + '发生，联赛与俱乐部经营承压');
      if (report.antidoping && report.antidoping.positives) report.warnings.push('反兴奋剂：' + (report.antidoping.note || '检出兴奋剂阳性'));
      if (report.nationalSquad && report.nationalSquad.conflicts && report.nationalSquad.conflicts.length) report.warnings.push('国家队征召冲突：' + report.nationalSquad.conflicts.slice(0, 3).map(function (x) { return x.name + '（' + x.club + '）'; }).join('、') + ' 未获放行');

      // 8.8 P0 扩展系统：俱乐部财务、转会合同、女足联赛、裁判体系、治理法治、退役名宿
      report.clubs = updateClubFinanceAtEndTurn(s, true);
      report.transfers = updateTransferMarketAtEndTurn(s, true);
      report.women = updateWomenAtEndTurn(s, true);
      report.referees = updateRefereesAtEndTurn(s, true);
      report.law = updateLawAtEndTurn(s, true);
      report.techDirection = updateTechDirectionAtEndTurn(s, true);
      if (fromTurn % 8 === 7) report.nationalGames = runNationalGames(s, fromTurn);
      report.privateEmails = generatePrivateEmailsAtEndTurn(s, fromTurn);
      report.alumni = updateAlumniAtEndTurn(s, true);
      if (report.transfers && report.transfers.warnings && report.transfers.warnings.length) report.transfers.warnings.forEach(function (w) { report.warnings.push('转会窗：' + w); });
      if (report.clubs && report.clubs.arrearsClubs && report.clubs.arrearsClubs.length) report.warnings.push('俱乐部欠薪/准入风险：' + report.clubs.arrearsClubs.slice(0, 4).join('、') + (report.clubs.arrearsClubs.length > 4 ? ' 等 ' + report.clubs.arrearsClubs.length + ' 家' : '') + '俱乐部');
      if (report.alumni && report.alumni.warnings && report.alumni.warnings.length) report.alumni.warnings.forEach(function (w) { report.warnings.push(w); });

      // 9. 廉政风险：腐败线索调查 / 常规纪检（半年结算）
      ensureCorruptionState(s);
      if (s.corruption.acts.length) {
        const caughtGo = checkCorruptionAtEndTurn(s);
        if (caughtGo) {
          report.corruptionEnd = { acts: s.corruption.acts.length, totalGain: s.corruption.totalGain, reason: caughtGo.reason, ending: caughtGo.corruptionEnding };
          report.warnings.push('东窗事发：' + (caughtGo.reason || '你因严重违纪违法被立案审查调查。'));
        }
      }
      if (!s.gameOver && s.risk >= 75) {
        const p = (s.risk - 65) / 100;
        if (chance(s, p)) {
          s.flags.investigationDue = true;
          s.metrics.mediaSelf = clamp(s.metrics.mediaSelf - 2, 0, 100);
          addNews(s, { source: 'self', title: '多个信源称足协相关项目被纪检部门调阅', summary: '截至发稿，官方尚未通报。知情人士称，调查涉及赛事审批与青训资金流向。', tone: 'neg', tag: '监督' });
          report.warnings.push('纪检部门已关注相关项目，相关报道正在发酵。');
        }
      }

      // 9.5 派系阻抗、成绩与站队、旧账在任期后半程翻出
      const resist = getFactionResistance(s);
      const perf = getTeamPerformance(s);
      report.resistance = resist; report.teamPerformance = perf;
      if (resist.politicalDrain > 0) s.political = clamp(round1(s.political - resist.politicalDrain), 0, 100);
      if (resist.mediaDrain > 0) { s.metrics.mediaOfficial = clamp(round1(s.metrics.mediaOfficial - resist.mediaDrain), 0, 100); s.metrics.mediaSelf = clamp(round1(s.metrics.mediaSelf - resist.mediaDrain * 0.5), 0, 100); }
      if (perf < 44) {
        // 没有成绩：原本支持你的派系也会失望，逐渐转向其他派系（所有派系同理，包括国企/央企）
        const diffM = s.difficulty === 'hard' ? 1.5 : s.difficulty === 'standard' ? 1.0 : 0.3;
        const drift = (44 - perf) * 0.055 * diffM;
        FACTION_IDS.forEach(function (fid) {
          const cur = s.factions[fid] || 0;
          if (cur > 16) s.factions[fid] = clamp(round1(cur - drift * (cur >= 55 ? 1.25 : 0.8)), 0, 100);
        });
        s.political = clamp(round1(s.political - (44 - perf) * 0.05 * diffM), 0, 100);
        report.warnings.push('近期成绩低迷正在消耗各方耐心：派系与企业开始重新站队（综合成绩 ' + Math.round(perf) + '）。');
      } else if (perf >= 56) {
        FACTION_IDS.forEach(function (fid) { if ((s.factions[fid] || 50) < 58) s.factions[fid] = clamp(round1((s.factions[fid] || 50) + (perf - 56) * 0.03), 0, 100); });
      }
      if (resist.dissenting.length >= 2 || (resist.dissenting.length >= 1 && s.difficulty === 'hard')) {
        if (s.flags.resistNewsTurn !== s.turn) {
          s.flags.resistNewsTurn = s.turn;
          addNews(s, { source: 'pro', title: '派系消极执行：' + resist.text + '对改革持保留态度', summary: '多个派系在会议与执行环节“慢半拍”：文件照签、落实打折。改革进入深水区后，既得利益者的阻抗正在显性化，政策效果被拖慢，政治资本持续消耗。', tone: 'neg', tag: '时政' });
        }
        report.warnings.push('派系消极执行：' + resist.text + ' 对改革持保留态度，部分政策推进遇到阻力。');
      }
      // 任期后半程：当初只展示了“好的一面”的合作开始被重新审视（此时才逐渐显露代价）
      const termStart0 = career.termStartTurn != null ? career.termStartTurn : (career.deptStartTurn != null ? career.deptStartTurn : s.turn);
      if ((s.turn - termStart0) >= ((s.law && s.law.compliance && (s.law.compliance.auditPublic || s.law.compliance.whistleblower)) ? 3 : 5)) processOldDeals(s, 'late');

      // 10. 赤字惩罚：预算赤字时青训资源维护欠费，自建基地/场地失修、外聘教练流失
      if (s.funds < 0) {
        applyRawEffects(s, { political: -2, capital: -2, risk: 2, mediaOfficial: -1 });
        addNews(s, { source: 'pro', title: '足协预算出现赤字，多项支出被迫延后', summary: '联赛分红与青训补贴的支付节奏受到影响，业内担忧改革可持续性。', tone: 'neg', tag: '财政' });
        report.warnings.push('足协账户出现赤字：联赛分红与青训补贴的支付节奏受到影响。');
        if (typeof applyYouthResourceArrears === 'function') {
          const yArrears = applyYouthResourceArrears(s);
          report.youthResourceArrears = yArrears;
          if (yArrears && yArrears.text) report.warnings.push('青训资源维护欠费：' + yArrears.text);
        }
      } else if (s.youth && s.youth.resources && s.youth.resources.arrears) {
        s.youth.resources.arrears = 0;
      }

      // 11. 媒体报道
      report.news = generateMedia(s, { results: results, leagueInfo: leagueInfo, cityInfo: cityInfo, income: incomeHalf, upkeep: upkeepHalf });

      // 11.5 国家队战报引发网红点评（引流与舆论反馈）
      const ranked = results.slice().sort(function (a, b) { return b.tier - a.tier; });
      if (ranked.length) {
        const best = ranked[0], worst = ranked[ranked.length - 1];
        const sel = worst.tier === 1 ? worst : best;
        const tone = sel.tier >= 4 ? 'pos' : sel.tier <= 2 ? 'neg' : 'neu';
        const mp = generateInfluencerPosts(s, { kind: 'match', headline: sel.headline || sel.name, tone: tone });
        report.influencerPosts = report.influencerPosts.concat(mp || []);
      }
    } else {
      // 轻季度（Q1 / Q3）：企业协议持续效果按半额生效
      report.enterprises = updateEnterprisesAtEndTurn(s, false);
      report.clubs = updateClubFinanceAtEndTurn(s, false);
      report.transfers = updateTransferMarketAtEndTurn(s, false);
      report.women = updateWomenAtEndTurn(s, false);
      report.referees = updateRefereesAtEndTurn(s, false);
      report.law = updateLawAtEndTurn(s, false);
      report.alumni = updateAlumniAtEndTurn(s, false);
    }

    // 主教练合同到期：未续约则自由身离任（无违约金），由代理教练组临时带队
    if (isHalfEnd) {
      const contractNotes = processCoachContractsAtHalf(s, fromTurn + 1);
      if (contractNotes && contractNotes.length) report.contractNotes = contractNotes;
    }
    clampAll(s);

    // 12. 成就
    report.newAchievements = checkAchievements(s);

    // 13. 历史快照（每个季度一个点）
    s.history.push(makeSnapshot(s, pInfo.short, fromTurn, fromQuarter));

    // 14. 简报数据
    report.youthAchievements = ((s.youthHype && s.youthHype.achievements) || []).filter(function (a) { return a.turn === fromTurn; });
    report.changes = buildChanges(before, s);
    report.income = income; report.upkeep = upkeep; report.net = round2(income - upkeep); report.fundsAfter = round2(s.funds);
    report.from = pInfo;
    report.season = leagueInfo ? leagueInfo.season : (s.league ? s.league.season : 2026);
    report.half = leagueInfo ? leagueInfo.half : pInfo.half;

    // 15. 推进时间：Q1→Q2 留在同一半年；Q2→下一半年 Q1；任期节点只在半年节点触发
    if (isHalfEnd) { s.turn = fromTurn + 1; s.quarter = 0; }
    else { s.quarter = 1; }
    s.year = 2026 + Math.floor(s.turn / 2); s.half = s.turn % 2;
    if (typeof s.maxAp !== 'number' || s.maxAp < 5) s.maxAp = 5;
    s.ap = s.maxAp;
    if (!s.flags) s.flags = {};
    s.flags.actionUsage = {}; s.flags.categoryUsage = {}; s.flags.categoryApUsed = {}; s.flags.corruptionUsage = {};
    report.toTurn = s.turn; report.toQuarter = s.quarter;
    const c = ensureCareer(s);
    const stagesDone = c.status === 'department' ? s.turn - (c.deptStartTurn != null ? c.deptStartTurn : s.turn) : s.turn - (c.termStartTurn || 0);
    if (s.gameOver) {
      s.events.pending = [];
      report.toLabel = '接受组织审查';
    } else if (isHalfEnd && !s.flags.epilogue && stagesDone >= TERM_LEN) {
      report.termEnd = true;
      s.events.pending = [];
      if (c.status === 'department') {
        report.departmentEnd = true;
        const deptEval = evaluateDepartmentPeriod(s);
        c.lastDeptResult = deptEval;
        c.pendingDecision = 'department_end';
        report.department = deptEval;
        report.toLabel = '对手任期结束 · 足协换届选举';
      } else {
        processOldDeals(s, 'exit'); // 任期结束：离任审计翻出旧账（若此前尚未翻出）
        const evaluation = evaluateTenure(s);
        recordEvaluation(s, evaluation);
        c.lastTermResult = evaluation;
        c.pendingDecision = 'term_end';
        report.tenure = evaluation;
        report.toLabel = termNumberLabel(c.termNumber || s.term || 1) + '考核';
      }
    } else {
      report.toLabel = periodInfo(s.turn, s.quarter).label;
      generateEventsForTurn(s, 1);
    }
    clampAll(s);
    s.lastReport = report;
    s.reports.push({ fromTurn: fromTurn, fromQuarter: fromQuarter, from: pInfo, income: income, upkeep: upkeep, net: report.net, fundsAfter: report.fundsAfter, results: results.map(function (r) { return { name: r.name, label: r.label, tier: r.tier, team: r.team }; }), warnings: report.warnings.slice() });
    if (s.reports.length > 24) s.reports.shift();
    return report;
  }

  function forceGameOver(s, reason) {
    const c = ensureCareer(s);
    c.status = 'ended'; c.pendingDecision = null;
    const evaluation = evaluateTenure(s);
    evaluation.eligible = false;
    if (reason) evaluation.reasons = [reason].concat(evaluation.reasons || []);
    s.flags.forcedOut = reason || '提前结束任期';
    evaluation.legacy = getLegacyTitle(s, evaluation.dims, evaluation.total);
    recordEvaluation(s, evaluation);
    s.gameOver = { evaluation: evaluation, reason: reason || '提前结束任期', retired: false, forced: true, atTurn: s.turn };
    return s.gameOver;
  }

  function setGameOver(s, evaluation, opts) {
    opts = opts || {};
    const c = ensureCareer(s);
    c.status = 'ended'; c.pendingDecision = null;
    const ev = evaluation || evaluateTenure(s);
    s.gameOver = { evaluation: ev, reason: opts.reason || '任期圆满结束', retired: !!opts.retired, forced: false, atTurn: s.turn };
    return s.gameOver;
  }

  /* 结局里的警示与反思：界面不提前吓玩家，把警示教育留到任期结束时集中呈现 */
  function getEndingEducationWarnings(s) {
    const out = [];
    const acts = (s.corruption && s.corruption.acts) || [];
    if (acts.length) {
      out.push({ title: '权力寻租没有赢家', text: '任内共有 ' + acts.length + ' 项以“合作”“顾问费”“资源对接”为名的利益输送。现实中，权钱交易、权色交易与赌球博彩均属违法犯罪，“伸手必被捉”不是一句口号，也没有所谓“安全着陆”。' });
    }
    const entHist = (s.enterprises && s.enterprises.history) || [];
    const entSign = entHist.filter(function (h) { return h && h.type === 'sign'; }).length;
    if (entSign > 0) {
      out.push({ title: '政商边界要划清', text: '任内共签下 ' + entSign + ' 份企业合作协议。社会资本参与足球是好事，但审批、赞助、土地与采购必须公开透明、利益回避；一旦公权力变成企业的“保护伞”，被反噬的会是整个足球生态。' });
    }
    const fans = s.fans || {};
    const scandals = (fans.stats && fans.stats.scandals) || 0;
    const bettingMode = s.flags && s.flags.bettingMode;
    if (scandals > 0 || bettingMode) {
      out.push({ title: '远离赌球与场外诱惑', text: '球员涉赌、夜店与绯闻风波不只是个人私德问题，背后往往连着博彩资金链、MCN 与赞助商。联赛要守住底线，球员、教练与管理者都要对赌球说“不”，发现线索应及时向公安与纪检举报。' });
    }
    if ((s.risk >= 55 || (s.flags && s.flags.investigationDue)) && !acts.length) {
      out.push({ title: '监督与制度是对权力的保护', text: '任内廉政风险一度偏高。纪检、审计、财务公开与举报人保护不是束缚，而是让改革者走得稳、走得远的护栏；把权力关进制度笼子，也是对干部本人最大的保护。' });
    }
    const badAlumni = (s.retiredPlayers || []).filter(function (p) {
      return p.career && ['fixing_organizer', 'corrupt_broker', 'laundering_host', 'vice_party_organizer', 'doping_supplier'].indexOf(p.career.path) >= 0 && !p.career.banned;
    });
    if (badAlumni.length) {
      out.push({ title: '退役不是违法的挡箭牌', text: '任内仍有 ' + badAlumni.length + ' 名退役名宿涉入假球赌球、政商掮客、娱乐圈洗钱、色情派对或违禁药物等违法活动。球员时代的荣誉不能抵消后来的违法；赌球、洗钱、色情派对与毒品不仅毁掉个人，也在带坏下一代球员——足球人更应守住法律与道德底线。' });
    }
    if (s.metrics && (s.metrics.integrity < 42 || s.metrics.leagueHealth < 42)) {
      out.push({ title: '足球没有捷径', text: '青训、联赛与国家队是一棵树的根、干与果。金元足球、行政命令与豪赌大赛都曾带来短暂热闹，却留下更长的账单。尊重规律、耐心把基础做好，才是足球改革唯一可靠的路。' });
    }
    if (!out.length) {
      out.push({ title: '把权力用在孩子和球场上', text: '一个任期能做的有限，但每一分干净的投入、每一场公平的比赛、每一个愿意继续踢球的孩子，都会留在中国足球的时间里。' });
    }
    return out;
  }

  /* ============================================================
   * P0 扩展（一）：俱乐部经营与财务、转会与合同、女足联赛
   * ============================================================ */
  const P0_OWNERSHIPS = ['国企', '民企', '地产', '混合', '外资', '会员制'];
  const P0_REV_BASE = { 1: 6.0, 2: 2.0, 3: 0.8, 4: 0.4 };
  const P0_WAGE_CAP = { 1: 4.8, 2: 1.8, 3: 0.8, 4: 0.4 };
  const P0_OWNER_COVER = { '国企': 0.72, '地产': 0.68, '外资': 0.70, '混合': 0.55, '民企': 0.38, '会员制': 0.30 };

  function ensureP0States(s) {
    if (!s) return;
    if (!Array.isArray(s.retiredPlayers)) s.retiredPlayers = [];
    ensureClubFinanceState(s);
    ensureTransferState(s);
    ensureWomenState(s);
    ensureRefereeState(s);
    ensureLawState(s);
    ensureLocalFAs(s);
    ensureTechDirection(s);
    ensureYouthSystem(s);
    syncLawLocalAssociations(s);
    ensureAlumniState(s);
    ensurePlayerContracts(s);
    ensureP1States(s);
    refreshLawState(s);
  }

  function financeClubsList(s) {
    const out = [], seen = {};
    const push = function (c) { if (c && c.id && !seen[c.id]) { seen[c.id] = 1; out.push(c); } };
    (s.clubs || []).forEach(push);
    const div = s.domestic && s.domestic.divisions;
    if (div) { ['cl1', 'cl2', 'cmcl'].forEach(function (k) { (div[k] || []).forEach(push); }); }
    return out;
  }
  function clubTierOf(s, club) {
    if ((s.clubs || []).indexOf(club) >= 0) return 1;
    const div = s.domestic && s.domestic.divisions;
    if (div) {
      if ((div.cl1 || []).indexOf(club) >= 0) return 2;
      if ((div.cl2 || []).indexOf(club) >= 0) return 3;
      if ((div.cmcl || []).indexOf(club) >= 0) return 4;
    }
    return club.tier || 1;
  }
  function clubFinancePreview(club, tier, idx) {
    const ownership = P0_OWNERSHIPS[(hashStr(club.id + 'own') + idx) % P0_OWNERSHIPS.length];
    const base = P0_REV_BASE[tier] || 0.4;
    const ownerMod = { '国企': 1.05, '民企': 0.94, '地产': 1.12, '混合': 1.0, '外资': 1.08, '会员制': 0.9 }[ownership] || 1;
    const strength = club.strength || 65, health = club.health || 65;
    const revenue = round1(base * Math.max(0.5, 0.7 + (strength - 55) * 0.013) * Math.max(0.55, 0.75 + (health - 60) * 0.006) * ownerMod * (1 + ((club.academyTier || 2) - 2) * 0.02));
    const wageBill = round1(base * Math.max(0.42, 0.55 + (strength - 55) * 0.013 + (tier === 1 ? 0.07 : 0.02)) * (0.85 + (club.academyTier || 2) * 0.05));
    const debt = round1(Math.max(0, ((strength - 60) * 0.32 + (72 - health) * 0.16 + (hashStr(club.id + 'debt') % 10) * 0.28) * (tier === 1 ? 1 : 0.45)));
    return { ownership: ownership, revenue: revenue, wageBill: wageBill, debt: debt, wageCap: P0_WAGE_CAP[tier] || 0.4, tier: tier };
  }
  function clubLicenseOf(rec) {
    if (rec.wageBill > rec.wageCap * 1.35 || rec.debt > rec.revenue * 2.8) return 'fail';
    if (rec.wageBill > rec.wageCap * 1.08 || rec.debt > rec.revenue * 1.6) return 'review';
    if (rec.wageBill > rec.wageCap || rec.debt > rec.revenue * 1.0 || rec.health < 45) return 'warning';
    return 'pass';
  }
  function ensureClubFinanceState(s) {
    if (!s.clubFinance) s.clubFinance = { clubs: {}, season: 2026, history: [], lastReport: null, levyTotal: 0, healthScore: 60, lastAuditTurn: -9 };
    const cf = s.clubFinance;
    if (!cf.clubs) cf.clubs = {};
    if (!Array.isArray(cf.history)) cf.history = [];
    if (typeof cf.levyTotal !== 'number') cf.levyTotal = 0;
    if (typeof cf.healthScore !== 'number') cf.healthScore = 60;
    if (typeof cf.lastAuditTurn !== 'number') cf.lastAuditTurn = -9;
    const list = financeClubsList(s);
    list.forEach(function (club, idx) {
      let rec = cf.clubs[club.id];
      if (!rec) {
        const pv = clubFinancePreview(club, clubTierOf(s, club), idx);
        rec = Object.assign({ id: club.id, name: club.name, city: club.city || '', tier: pv.tier, ownership: pv.ownership, revenue: pv.revenue, wageBill: pv.wageBill, debt: pv.debt, wageCap: pv.wageCap, health: club.health || 65, strength: club.strength || 65, academyTier: club.academyTier || 2, arrears: false, lastAudit: -9 }, pv);
        cf.clubs[club.id] = rec;
      } else {
        rec.name = club.name; rec.city = club.city || rec.city || ''; rec.tier = clubTierOf(s, club); rec.health = club.health != null ? club.health : rec.health;
        rec.strength = club.strength != null ? club.strength : rec.strength; rec.academyTier = club.academyTier || rec.academyTier || 2;
        if (typeof rec.revenue !== 'number') rec.revenue = 1; if (typeof rec.wageBill !== 'number') rec.wageBill = 0.8;
        if (typeof rec.debt !== 'number') rec.debt = 0; if (typeof rec.wageCap !== 'number') rec.wageCap = P0_WAGE_CAP[rec.tier] || 0.4;
        if (!rec.ownership) rec.ownership = P0_OWNERSHIPS[(hashStr(club.id + 'own') + idx) % P0_OWNERSHIPS.length];
        if (typeof rec.health !== 'number') rec.health = club.health || 65;
        if (typeof rec.arrears !== 'boolean') rec.arrears = false;
      }
      rec.wageCap = P0_WAGE_CAP[rec.tier] || 0.4;
      rec.license = clubLicenseOf(rec);
      rec.wageCapCompliance = rec.wageBill <= rec.wageCap * 1.02;
      rec.ffpCompliance = rec.debt <= rec.revenue * 1.5 && rec.wageBill <= rec.revenue * 1.2;
    });
    return cf;
  }

  function updateClubFinanceAtEndTurn(s, isHalfEnd) {
    const cf = ensureClubFinanceState(s);
    if (!isHalfEnd) return null;
    const m = s.metrics;
    const gov = policyLevel(s, 'club_governance');
    const tv = policyLevel(s, 'tv_rights');
    const brand = getEffBrand(s);
    const list = financeClubsList(s);
    let totalRev = 0, totalWage = 0, totalDebt = 0, compliant = 0, licenseWarnings = 0, levy = 0, healthDeltaSum = 0;
    const arrearsClubs = [];
    list.forEach(function (club) {
      const rec = cf.clubs[club.id]; if (!rec) return;
      const tier = clubTierOf(s, club); rec.tier = tier;
      const base = P0_REV_BASE[tier] || 0.4;
      const ownerMod = { '国企': 1.05, '民企': 0.94, '地产': 1.12, '混合': 1.0, '外资': 1.08, '会员制': 0.9 }[rec.ownership] || 1;
      const strength = club.strength || 65, health = club.health || 65;
      const regId = getCityRegionId(club.city || rec.city || '');
      const reg = s.regions && s.regions.list ? s.regions.list.filter(function (x) { return x.id === regId; })[0] : null;
      const regionFactor = reg ? clamp(reg.economy / 60, 0.78, 1.25) : 1;
      const extFactor = getExternalFinanceFactor(s);
      const socS = s.society || null;
      const stadiumMod = hasActiveSanction(s, club.id, 'stadium_ban') ? 0.9 : 1;
      const assetMod = socS && socS.actions && socS.actions.stadiumAsset ? 1.04 : 1;
      const membershipMod = 1 + Math.min(0.06, ((socS && socS.actions && socS.actions.membership) || 0) * 0.004);
      const revTarget = base * Math.max(0.5, 0.7 + (strength - 55) * 0.013) * Math.max(0.55, 0.75 + (health - 60) * 0.006) * ownerMod * (1 + ((club.academyTier || 2) - 2) * 0.02) * (0.9 + m.leagueHealth * 0.0012 + m.commercial * 0.0012 + m.attendance * 0.018 + tv * 0.024 + brand * 0.0008) * regionFactor * extFactor * stadiumMod * assetMod * membershipMod;
      const wageTarget = base * Math.max(0.42, 0.55 + (strength - 55) * 0.013 + (tier === 1 ? 0.07 : 0.02)) * (0.85 + (club.academyTier || 2) * 0.05) * (1 + Math.max(0, m.commercial - 45) * 0.0012) * (gov >= 2 ? 0.94 : 1);
      rec.revenue = round1((rec.revenue || revTarget) * 0.55 + revTarget * 0.45);
      rec.wageBill = round1((rec.wageBill || wageTarget) * 0.55 + wageTarget * 0.45);
      if (gov >= 2) {
        const cap = rec.wageCap || P0_WAGE_CAP[tier] || 0.4;
        if (rec.wageBill > cap * 1.02) {
          const excess = rec.wageBill - cap;
          rec.wageBill = round1(rec.wageBill - Math.min(excess * 0.22, Math.max(0, excess - 0.02)));
          levy += excess * 0.12;
        }
      }
      if (gov >= 1) rec.debt = round1(rec.debt * 0.97);
      if (gov >= 3) rec.debt = round1(rec.debt * 0.97);
      const net = rec.revenue / 2 - rec.wageBill / 2;
      const cover = clamp((P0_OWNER_COVER[rec.ownership] || 0.4) * clamp(health / 70, 0.6, 1.1) + (gov >= 3 ? 0.06 : 0), 0.15, 0.95);
      let hd = 0;
      if (net >= 0) { rec.debt = Math.max(0, round1(rec.debt - net * 0.45)); hd += 0.25; }
      else { rec.debt = round1(rec.debt + (-net) * (1 - cover)); hd -= 0.3; }
      if (rec.debt > rec.revenue * 1.5) hd -= 0.35;
      if (gov >= 3) hd += 0.35;
      if ((rec.tier === 1 && (rec.wageBill > rec.revenue * 1.1 || rec.debt > rec.revenue * 2.2)) || (rec.tier > 1 && rec.debt > rec.revenue * 2.7) || rec.license === 'fail') {
        rec.arrears = true;
        arrearsClubs.push(rec.name);
        hd -= 1.1;
        if (rec.lastArrearsTurn !== s.turn) {
          rec.lastArrearsTurn = s.turn;
          if (gov < 1) addNews(s, { source: 'self', title: rec.name + '被曝欠薪，准入资格亮红灯', summary: '球员与工作人员称已数月未领到足额工资，俱乐部投资人仍未现身。足协准入部门表示将按程序核查。', tone: 'neg', tag: '联赛' });
        }
      } else {
        rec.arrears = false;
      }
      rec.health = clamp(round1((club.health != null ? club.health : rec.health) + hd), 8, 100);
      club.health = clamp(round1(rec.health), 8, 100);
      rec.strength = club.strength || rec.strength;
      rec.license = clubLicenseOf(rec);
      rec.wageCapCompliance = rec.wageBill <= rec.wageCap * 1.02;
      rec.ffpCompliance = rec.debt <= rec.revenue * 1.5 && rec.wageBill <= rec.revenue * 1.2;
      if (rec.license === 'warning' || rec.license === 'review' || rec.license === 'fail') licenseWarnings++;
      if (rec.wageCapCompliance && rec.debt <= rec.revenue * 1.3) compliant++;
      totalRev += rec.revenue; totalWage += rec.wageBill; totalDebt += rec.debt; healthDeltaSum += hd;
    });
    const n = Math.max(1, list.length);
    totalRev = round1(totalRev); totalWage = round1(totalWage); totalDebt = round1(totalDebt);
    levy = round1(levy);
    if (levy > 0.05) {
      s.funds = round1(s.funds + levy);
      cf.levyTotal = round1((cf.levyTotal || 0) + levy);
      addNews(s, { source: 'official', title: '工资帽与奢侈税征收 ' + levy + ' 亿元，纳入青训与联赛基金', summary: '足协依据财务公平与工资帽规则，对超出工资帽的俱乐部征收奢侈税与调节费 ' + levy + ' 亿元，专项用于青训补偿与联赛发展基金。', tone: 'pos', tag: '联赛' });
    }
    const avgWageRatio = round1(totalWage / Math.max(0.1, totalRev));
    const avgDebtRatio = round1(totalDebt / Math.max(0.1, totalRev));
    const healthScore = round1(clamp(100 - Math.max(0, avgWageRatio - 0.95) * 30 - avgDebtRatio * 16 - (licenseWarnings / n) * 45 - (arrearsClubs.length / n) * 30, 0, 100));
    const deltaScore = healthScore - (cf.healthScore == null ? healthScore : cf.healthScore);
    cf.healthScore = healthScore;
    if (Math.abs(deltaScore) > 0.5) applyRawEffects(s, { leagueHealth: round2(clamp(deltaScore * 0.018, -0.5, 0.4)), fanTrust: round2(clamp(deltaScore * 0.012, -0.35, 0.25)) });
    if (arrearsClubs.length) applyRawEffects(s, { leagueHealth: round2(-Math.min(0.9, arrearsClubs.length * 0.12)), fanTrust: round2(-Math.min(0.6, arrearsClubs.length * 0.08)), players: round2(-Math.min(0.8, arrearsClubs.length * 0.1)) });
    cf.season = 2026 + Math.floor(s.turn / 2);
    cf.totals = { revenue: totalRev, wageBill: totalWage, debt: totalDebt, avgWageRatio: avgWageRatio, avgDebtRatio: avgDebtRatio, compliant: compliant, licenseWarnings: licenseWarnings, arrearsCount: arrearsClubs.length, levy: levy, healthScore: healthScore, clubCount: list.length };
    const rep = { season: cf.season, totalRevenue: totalRev, totalWage: totalWage, totalDebt: totalDebt, avgWageRatio: avgWageRatio, avgDebtRatio: avgDebtRatio, compliant: compliant, licenseWarnings: licenseWarnings, arrearsClubs: arrearsClubs, levy: levy, healthScore: healthScore, clubCount: list.length };
    cf.lastReport = rep;
    cf.history.unshift({ turn: s.turn, season: cf.season, summary: '俱乐部总营收 ' + totalRev + ' 亿，工资 ' + totalWage + ' 亿，债务 ' + totalDebt + ' 亿；欠薪 ' + arrearsClubs.length + ' 家，准入预警 ' + licenseWarnings + ' 家' });
    if (cf.history.length > 12) cf.history.length = 12;
    return rep;
  }

  function getClubFinanceOverview(s) {
    const cf = ensureClubFinanceState(s);
    const list = financeClubsList(s);
    const rows = list.map(function (club) { const rec = cf.clubs[club.id]; return { id: club.id, name: club.name, city: club.city || '', tier: rec.tier, tierName: rec.tier === 1 ? '中超' : rec.tier === 2 ? '中甲' : rec.tier === 3 ? '中乙' : '中冠', ownership: rec.ownership, revenue: rec.revenue, wageBill: rec.wageBill, debt: rec.debt, wageCap: rec.wageCap, wageRatio: round1(rec.wageBill / Math.max(0.05, rec.revenue)), health: rec.health, strength: club.strength, license: rec.license, arrears: rec.arrears, wageCapCompliance: rec.wageCapCompliance, ffpCompliance: rec.ffpCompliance }; });
    rows.sort(function (a, b) { return (a.tier - b.tier) || (b.debt - a.debt); });
    const csl = rows.filter(function (x) { return x.tier === 1; });
    const lower = {};
    rows.forEach(function (x) { if (x.tier > 1) { if (!lower[x.tier]) lower[x.tier] = { tier: x.tier, tierName: x.tierName, count: 0, debt: 0, revenue: 0, wage: 0, arrears: 0 }; const l = lower[x.tier]; l.count++; l.debt = round1(l.debt + x.debt); l.revenue = round1(l.revenue + x.revenue); l.wage = round1(l.wage + x.wageBill); if (x.arrears) l.arrears++; } });
    const t = cf.totals || {};
    const totRev = t.revenue || round1(rows.reduce(function (a, x) { return a + x.revenue; }, 0));
    const totWage = t.wageBill || round1(rows.reduce(function (a, x) { return a + x.wageBill; }, 0));
    const totDebt = t.debt || round1(rows.reduce(function (a, x) { return a + x.debt; }, 0));
    const compN = t.compliant != null ? t.compliant : rows.filter(function (x) { return x.wageCapCompliance && x.debt <= x.revenue * 1.3; }).length;
    const warnN = t.licenseWarnings != null ? t.licenseWarnings : rows.filter(function (x) { return x.license !== 'pass'; }).length;
    const arrN = t.arrearsCount != null ? t.arrearsCount : rows.filter(function (x) { return x.arrears; }).length;
    return {
      list: rows, csl: csl, lower: Object.keys(lower).map(function (k) { return lower[k]; }),
      totals: { revenue: totRev, wageBill: totWage, debt: totDebt, avgWageRatio: t.avgWageRatio || round1(totWage / Math.max(0.1, totRev)), avgDebtRatio: t.avgDebtRatio || round1(totDebt / Math.max(0.1, totRev)), compliant: compN, licenseWarnings: warnN, arrearsCount: arrN, levy: t.levy || 0, healthScore: cf.healthScore || 60, clubCount: rows.length, levyTotal: cf.levyTotal || 0 },
      lastReport: cf.lastReport, history: cf.history.slice(0, 6), policyLevel: policyLevel(s, 'club_governance')
    };
  }

  function runClubFinanceAction(s, actionId) {
    const cf = ensureClubFinanceState(s);
    const list = financeClubsList(s);
    if (actionId === 'club_license_audit') {
      let cleared = 0, totalCut = 0, fined = 0;
      list.forEach(function (club) {
        const rec = cf.clubs[club.id]; if (!rec) return;
        const risky = rec.arrears || rec.license !== 'pass' || rec.debt > rec.revenue * 1.25;
        if (!risky) return;
        const cut = Math.min(rec.debt, Math.max(0.05, rec.revenue * 0.08), 0.9);
        if (cut > 0.01) { rec.debt = Math.max(0, round1(rec.debt - cut)); totalCut += cut; cleared++; }
        if (rec.wageBill > rec.revenue * 1.02) { rec.wageBill = round1(Math.max(rec.revenue * 0.96, rec.wageBill * 0.95)); fined++; }
        rec.health = clamp(round1((club.health || rec.health) + 1.2), 10, 100); club.health = clamp(round1(rec.health), 10, 100);
        rec.license = clubLicenseOf(rec); rec.wageCapCompliance = rec.wageBill <= rec.wageCap * 1.02; rec.ffpCompliance = rec.debt <= rec.revenue * 1.5 && rec.wageBill <= rec.revenue * 1.2;
        rec.arrears = (rec.tier === 1 && (rec.wageBill > rec.revenue * 1.1 || rec.debt > rec.revenue * 2.2)) || (rec.tier > 1 && rec.debt > rec.revenue * 2.7) || rec.license === 'fail';
        rec.lastAudit = s.turn;
      });
      addNews(s, { source: 'official', title: '足协开展俱乐部准入与欠薪清欠核查：' + cleared + ' 家俱乐部被要求整改', summary: '核查组对职业俱乐部工资、社保与债务进行专项审计，推动清理历史欠薪约 ' + round1(totalCut) + ' 亿元，' + fined + ' 家俱乐部因工资超支被限期压缩薪酬。', tone: 'pos', tag: '联赛' });
      return '准入与清欠核查：推动清理历史欠薪 ' + round1(totalCut) + ' 亿元，' + cleared + ' 家俱乐部整改，俱乐部健康度回升';
    }
    if (actionId === 'club_finance_audit') {
      let levy = 0, overClubs = 0;
      list.forEach(function (club) {
        const rec = cf.clubs[club.id]; if (!rec) return;
        if (rec.wageBill > rec.wageCap) {
          overClubs++;
          const excess = rec.wageBill - rec.wageCap;
          rec.wageBill = round1(rec.wageBill - excess * 0.25);
          levy += excess * 0.22;
        }
        rec.debt = round1(rec.debt * 0.96);
        rec.health = clamp(round1((club.health || rec.health) + 0.6), 10, 100); club.health = clamp(round1(rec.health), 10, 100);
        rec.license = clubLicenseOf(rec); rec.wageCapCompliance = rec.wageBill <= rec.wageCap * 1.02; rec.ffpCompliance = rec.debt <= rec.revenue * 1.5 && rec.wageBill <= rec.revenue * 1.2;
        rec.lastAudit = s.turn;
      });
      levy = round1(levy);
      if (levy > 0.02) { s.funds = round1(s.funds + levy); cf.levyTotal = round1((cf.levyTotal || 0) + levy); }
      cf.lastAuditTurn = s.turn;
      addNews(s, { source: 'official', title: '财务公平与工资帽审查：' + overClubs + ' 家俱乐部超帽，征收奢侈税 ' + levy + ' 亿元', summary: '足协财务公平审查组对俱乐部关联交易、工资帽与债务进行核查，对超帽俱乐部征收奢侈税与调节费 ' + levy + ' 亿元，并要求限期整改。', tone: 'pos', tag: '联赛' });
      return '财务公平审查：' + overClubs + ' 家超帽，征收奢侈税/调节费 ' + levy + ' 亿元，俱乐部债务压降';
    }
    if (actionId === 'transfer_window_reform') {
      const tr = ensureTransferState(s);
      tr.tms = true; tr.compliance = true;
      addNews(s, { source: 'official', title: '转会窗规范与合同备案上线：转会、佣金与青训补偿全程留痕', summary: '足协宣布统一转会窗时间，并要求所有转会合同、经纪佣金与青训补偿通过注册系统备案，未备案交易将不予注册；未成年球员留洋须完成监护与教育保障审查。', tone: 'pos', tag: '转会' });
      return '转会注册系统（TMS 式备案）上线：阴阳合同与未成年违规留洋风险下降';
    }
    if (actionId === 'training_compensation') {
      const tr = ensureTransferState(s);
      tr.compensation = true;
      addNews(s, { source: 'official', title: '青训补偿与联合机制补偿落地：培养俱乐部可按比例获得转会分成', summary: '足协明确青训补偿与联合机制补偿的计算、申报与拨付流程，要求职业俱乐部与海外俱乐部在转会时按比例向青训机构支付补偿，专项用于梯队与基层教练。', tone: 'pos', tag: '青训' });
      return '青训补偿与联合机制落实：培养俱乐部与青训中心将获得转会分成，青训积极性提升';
    }
    return '';
  }

  /* ---------- P0-2 转会与合同市场 ---------- */
  function playerValueOf(p) {
    const ovr = p.ovr || 55, age = p.age || 24, pot = p.potential || ovr;
    let v = Math.pow(Math.max(0, ovr - 45) / 10, 1.65) * 0.12 + Math.max(0, pot - ovr) * 0.008 + (age <= 23 ? 0.18 : age >= 31 ? -0.15 : 0);
    return round1(Math.max(0.05, v));
  }
  function playerWageOf(p) {
    const ovr = p.ovr || 55, pot = p.potential || ovr;
    return round1(Math.max(0.04, 0.06 + Math.max(0, ovr - 50) * 0.009 + Math.max(0, pot - ovr) * 0.002));
  }
  function ensurePlayerContracts(s) {
    const seed = function (p, isLegion) {
      if (!p) return;
      if (typeof p.contractStages !== 'number') p.contractStages = 2 + (hashStr(String(p.id || p.name)) % 5);
      if (typeof p.wage !== 'number') p.wage = playerWageOf(p);
      if (typeof p.value !== 'number') p.value = playerValueOf(p);
      if (typeof p.releaseClause !== 'number') p.releaseClause = round1(p.value * 1.8);
      if (!isLegion && !p.clubId) { const c = (s.clubs || []).filter(function (x) { return x.name === p.club; })[0]; p.clubId = c ? c.id : null; }
    };
    (s.players || []).forEach(function (p) { seed(p, false); });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) { seed(p, true); });
  }
  function ensureTransferState(s) {
    if (!s.transfers) s.transfers = { history: [], lastWindow: null, freeAgents: [], levyTotal: 0, tms: false, compensation: false, windows: 0 };
    const tr = s.transfers;
    if (!Array.isArray(tr.history)) tr.history = [];
    if (!Array.isArray(tr.freeAgents)) tr.freeAgents = [];
    if (typeof tr.levyTotal !== 'number') tr.levyTotal = 0;
    if (typeof tr.windows !== 'number') tr.windows = 0;
    if (typeof tr.tms !== 'boolean') tr.tms = false;
    if (typeof tr.compensation !== 'boolean') tr.compensation = false;
    return tr;
  }
  function updateTransferMarketAtEndTurn(s, isHalfEnd) {
    const tr = ensureTransferState(s);
    if (!isHalfEnd) return null;
    ensurePlayerContracts(s);
    const season = 2026 + Math.floor(s.turn / 2);
    const win = { turn: s.turn, season: season, deals: [], renewals: [], freeAgents: [], loans: [], warnings: [], levy: 0 };
    const levyRate = tr.compensation ? 0.08 : 0.04;
    const addDeal = function (rec) {
      win.deals.push(rec);
      tr.history.unshift(Object.assign({ turn: s.turn, season: season }, rec));
      if (tr.history.length > 30) tr.history.length = 30;
    };
    const clubs = s.clubs || [];
    // 1) 合同递减与到期续约/自由身
    const processExpiry = function (list, isLegion) {
      const keep = [];
      list.forEach(function (p) {
        p.contractStages = (p.contractStages || 0) - 1;
        if (p.contractStages > 0) { keep.push(p); return; }
        const age = p.age || 25;
        const renewP = clamp((age <= 30 ? 0.72 : age <= 33 ? 0.48 : 0.22) + (p.ovr >= 65 ? 0.08 : 0) - ((p.discipline || 60) < 45 ? 0.08 : 0) + (policyLevel(s, 'club_governance') >= 1 ? 0.05 : 0), 0.08, 0.92);
        if (chance(s, renewP)) {
          p.contractStages = 4 + randInt(s, 0, 2); p.wage = round1((p.wage || 0.2) * 1.08);
          win.renewals.push({ name: p.name, team: isLegion ? '海外联赛' : (p.club || '俱乐部'), stages: p.contractStages });
        } else {
          win.freeAgents.push({ name: p.name, age: age, pos: p.pos, ovr: round1(p.ovr), from: isLegion ? '海外联赛' : (p.club || '俱乐部') });
          tr.freeAgents.push({ id: p.id, name: p.name, age: age, pos: p.pos, ovr: p.ovr, potential: p.potential || p.ovr, style: p.style || 'possession', status: p.status || '本土', source: isLegion ? '海外' : '国内', sinceTurn: s.turn });
        }
      });
      return keep;
    };
    s.players = processExpiry(s.players || [], false);
    (s.overseas.legion || []);
    s.overseas.legion = processExpiry(s.overseas.legion || [], true);
    // 2) 自由身签约
    const faKeep = [];
    tr.freeAgents.forEach(function (fa) {
      const signP = 0.55 + (fa.ovr >= 65 ? 0.15 : 0) + (policyLevel(s, 'club_governance') >= 1 ? 0.05 : 0) - (fa.age >= 34 ? 0.25 : 0);
      const allowedClubs = clubs.filter(function (c) { return !isClubTransferBanned(s, c.id); });
      if (chance(s, signP) && allowedClubs.length) {
        const c = allowedClubs[randInt(s, 0, allowedClubs.length - 1)];
        const p = { id: fa.id || ('fa_' + (s.playerSeq = (s.playerSeq || 100) + 1)), name: fa.name, age: fa.age, pos: fa.pos, club: c.name, clubId: c.id, ovr: fa.ovr, potential: fa.potential || fa.ovr, status: '自由签约', style: fa.style || c.style || 'possession', note: '以自由身加盟' + c.name + '。', fame: initialFame(fa.ovr, fa.potential || fa.ovr, fa.age, 'senior'), discipline: 58, agentId: null, contractStages: 3 + randInt(s, 0, 2), wage: playerWageOf(fa), value: playerValueOf(fa), releaseClause: 0 };
        p.releaseClause = round1(p.value * 1.8);
        ensurePlayerStatusFields(p);
        s.players.push(p);
        c.health = clamp(round1((c.health || 65) + 0.3), 0, 100);
        addDeal({ type: '自由身签约', playerName: p.name, age: p.age, pos: p.pos, ovr: round1(p.ovr), from: fa.source === '海外' ? '海外联赛' : '自由身', to: c.name, fee: 0, note: '自由身加盟，签署 ' + p.contractStages + ' 阶段合同' });
      } else faKeep.push(fa);
    });
    tr.freeAgents = faKeep.slice(-14);
    // 3) 国内转会
    let transferCount = 0;
    (s.players || []).slice().forEach(function (p) {
      if (transferCount >= 3) return;
      if (!clubs.length) return;
      const age = p.age || 24, ovr = p.ovr || 60;
      const prob = 0.16 + ((p.contractStages || 9) <= 3 ? 0.14 : 0) + (age <= 25 ? 0.06 : 0) - (ovr >= 74 ? 0.05 : 0) + (policyLevel(s, 'club_governance') >= 2 ? 0.04 : 0);
      if (!chance(s, clamp(prob, 0.05, 0.5))) return;
      const oldClub = clubs.filter(function (c) { return c.id === p.clubId || c.name === p.club; })[0];
      if (!oldClub) return;
      const dests = clubs.filter(function (c) { return c !== oldClub && !isClubTransferBanned(s, c.id) && (ovr < 68 ? (c.strength || 60) <= 76 : true); });
      if (!dests.length) return;
      const dest = dests[randInt(s, 0, dests.length - 1)];
      const fee = round1(Math.max(0.05, (p.value || 0.3) * clamp((p.contractStages || 1) / 5, 0.45, 1.1) * (0.85 + nextRand(s) * 0.4)));
      const fromName = oldClub.name;
      p.club = dest.name; p.clubId = dest.id; p.contractStages = 4 + randInt(s, 0, 2);
      p.wage = round1((p.wage || 0.2) * (1.06 + nextRand(s) * 0.12));
      p.value = round1(fee * 0.95 + 0.1); p.releaseClause = round1(p.value * 1.8);
      const delta = clamp((ovr - 62) * 0.035 + 0.12, 0.1, 0.9);
      oldClub.strength = clamp(round1((oldClub.strength || 65) - delta * 0.8), 42, 86);
      dest.strength = clamp(round1((dest.strength || 65) + delta), 42, 86);
      const compensation = round1(fee * levyRate);
      tr.levyTotal = round1((tr.levyTotal || 0) + compensation); win.levy = round1(win.levy + compensation);
      const ag = p.agentId ? AGENCY_MAP[p.agentId] : null;
      const ind = getAgentIndustry(s);
      if (ag && ag.shady && !tr.compensation && ind.compliance < 55 && chance(s, 0.35)) {
        win.warnings.push(p.name + '转会' + dest.name + '：费用与佣金未备案，存在阴阳合同嫌疑');
        upsertWatch(s, { key: 'transfer_shady_' + p.id, text: '转会异常：' + p.name + '从' + fromName + '转会' + dest.name + '的费用与佣金未备案，存在阴阳合同与利益输送嫌疑。', severity: 'mid' });
      }
      addDeal({ type: '国内转会', playerName: p.name, age: age, pos: p.pos, ovr: round1(ovr), from: fromName, to: dest.name, fee: fee, note: '合同 ' + p.contractStages + ' 阶段 · 年薪 ' + p.wage + ' 亿' + (compensation > 0 ? ' · 青训补偿 ' + compensation + ' 亿' : '') });
      transferCount++;
    });
    // 4) 留洋输出
    let outCount = 0;
    (s.players || []).slice().forEach(function (p) {
      if (outCount >= 2) return;
      const age = p.age || 24, ovr = p.ovr || 60;
      if (age > 28 || ovr < 66) return;
      const oPol = policyLevel(s, 'study_abroad');
      const ag = p.agentId ? AGENCY_MAP[p.agentId] : null;
      const cond = 0.10 + oPol * 0.06 + (s.metrics.commercial - 45) * 0.002 + (ag ? (ag.overseas - 50) * 0.0012 : 0) + (p.status === '留洋' ? 0.05 : 0);
      if (!chance(s, clamp(cond, 0.04, 0.42))) return;
      const leagues = D.OVERSEAS_LEAGUES.filter(function (l) { return l.level <= ovr + 6; });
      if (!leagues.length) return;
      const lg = leagues[randInt(s, 0, leagues.length - 1)];
      const fee = round1(Math.max(0.15, (p.value || 0.5) * (1.1 + nextRand(s) * 0.5)));
      const oldClub = clubs.filter(function (c) { return c.id === p.clubId || c.name === p.club; })[0];
      if (oldClub) oldClub.strength = clamp(round1((oldClub.strength || 65) - 0.35), 42, 86);
      s.players = s.players.filter(function (x) { return x !== p; });
      const leg = Object.assign({}, p, { leagueId: lg.id, clubName: lg.country + '俱乐部', status: legionStatus(ovr, lg), sinceTurn: s.turn, apps: 0, goals: 0, source: '转会留洋', contractStages: 4 + randInt(s, 0, 2), wage: round1((p.wage || 0.2) * 1.3), value: round1(fee * 1.2), releaseClause: round1(fee * 2.2), fromClub: oldClub ? oldClub.name : p.club });
      delete leg.clubId;
      s.overseas.legion.push(leg);
      if (s.overseas.leagues && s.overseas.leagues[lg.id]) s.overseas.leagues[lg.id].relation = clamp(round1((s.overseas.leagues[lg.id].relation || 40) + 2), 0, 100);
      applyRawEffects(s, { commercial: 0.18, mediaSelf: 0.25, youthQuality: 0.08 });
      const compensation = round1(fee * levyRate);
      tr.levyTotal = round1((tr.levyTotal || 0) + compensation); win.levy = round1(win.levy + compensation);
      if (age < 18 && !(tr.tms && tr.compensation)) {
        win.warnings.push(p.name + '未满 18 岁留洋，未完成 TMS 备案与未成年保护审查');
        applyRawEffects(s, { integrity: -0.4, fanTrust: -0.3, mediaSelf: -0.4 });
        addNews(s, { source: 'pro', title: '未成年球员留洋引争议：' + p.name + '未满 18 岁转会' + lg.name, summary: '国际足联对未成年球员国际转会设有严格保护条款。' + p.name + '的留洋手续尚未完成备案与监护人/教育保障审查，引发舆论质疑。', tone: 'neg', tag: '留洋' });
      }
      addDeal({ type: '留洋转会', playerName: p.name, age: age, pos: p.pos, ovr: round1(ovr), from: oldClub ? oldClub.name : (p.club || '国内俱乐部'), to: lg.name + ' · ' + leg.clubName, fee: fee, note: '定位 ' + leg.status + ' · 合同 ' + leg.contractStages + ' 阶段' });
      outCount++;
    });
    // 5) 留洋回归
    let inCount = 0;
    (s.overseas.legion || []).slice().forEach(function (p) {
      if (inCount >= 2 || !clubs.length) return;
      const age = p.age || 24, ovr = p.ovr || 60, lg = LEAGUE_MAP[p.leagueId] || { level: 70 };
      const cond = ((p.contractStages || 9) <= 1 ? 0.25 : 0.04) + (p.status === '梯队' && age >= 22 ? 0.15 : 0) + (age >= 30 ? 0.1 : 0) + (ovr < (lg.level || 70) - 10 ? 0.12 : 0);
      if (!chance(s, clamp(cond, 0.02, 0.5))) return;
      const allowedIn = clubs.filter(function (c) { return !isClubTransferBanned(s, c.id); });
      if (!allowedIn.length) return;
      const sorted = allowedIn.slice().sort(function (a, b) { return (b.strength || 60) - (a.strength || 60); });
      const dest = sorted[randInt(s, 0, Math.min(5, sorted.length - 1))] || allowedIn[0];
      const fee = round1(Math.max(0.05, (p.value || 0.4) * (0.6 + nextRand(s) * 0.3)));
      s.overseas.legion = s.overseas.legion.filter(function (x) { return x !== p; });
      const np = Object.assign({}, p, { club: dest.name, clubId: dest.id, status: '海归球员', contractStages: 3 + randInt(s, 0, 2), wage: round1((p.wage || 0.25) * 0.85), value: round1(fee * 1.1), releaseClause: round1(fee * 1.9), note: '结束留洋，回归' + dest.name + '。' });
      delete np.leagueId; delete np.clubName; delete np.fromClub;
      if (typeof np.potential !== 'number') np.potential = np.ovr;
      s.players.push(np);
      dest.strength = clamp(round1((dest.strength || 65) + 0.35), 42, 86);
      addDeal({ type: '海归回归', playerName: p.name, age: age, pos: p.pos, ovr: round1(ovr), from: (lg.name || '海外联赛') + ' · ' + (p.clubName || ''), to: dest.name, fee: fee, note: '结束留洋回归中超，合同 ' + np.contractStages + ' 阶段' });
      inCount++;
    });
    // 6) 租借锻炼
    (s.players || []).filter(function (p) { return (p.age || 25) <= 23; }).slice(0, 2).forEach(function (p) {
      if (!chance(s, 0.5)) return;
      if (typeof p.ovr === 'number') p.ovr = round1(clamp(p.ovr + 0.25, 35, 99));
      win.loans.push({ name: p.name, age: p.age, from: p.club || '中超俱乐部', to: '中甲/中乙球队（租借锻炼）' });
      addDeal({ type: '租借', playerName: p.name, age: p.age, pos: p.pos, ovr: round1(p.ovr), from: p.club || '中超俱乐部', to: '中甲/中乙球队', fee: 0, note: '租借锻炼一季，获得稳定出场时间' });
    });
    // 7) 结算
    if (win.levy > 0) {
      s.funds = round1(s.funds + win.levy);
      addNews(s, { source: 'official', title: '转会窗青训补偿与调节费入账 ' + win.levy + ' 亿元', summary: '本转会窗共征收青训补偿与联合机制补偿 ' + win.levy + ' 亿元，将专项用于青训中心、梯队与基层教练培养。', tone: 'pos', tag: '转会' });
    }
    if (win.warnings.length) addNews(s, { source: 'pro', title: '转会窗乱象：阴阳合同与未成年留洋手续引质疑', summary: win.warnings.join('；') + '。业内人士呼吁足协完善合同备案与未成年球员保护。', tone: 'neg', tag: '转会' });
    if (win.deals.length) addNews(s, { source: 'pro', title: '转会窗盘点：成交 ' + win.deals.length + ' 笔' + (outCount ? '，留洋 ' + outCount + ' 人' : '') + (inCount ? '，海归 ' + inCount + ' 人' : ''), summary: win.deals.slice(0, 3).map(function (d) { return d.playerName + '（' + d.from + '→' + d.to + '，' + (d.fee ? d.fee + ' 亿' : '租借/自由身') + '）'; }).join('；') + '。', tone: 'neu', tag: '转会' });
    tr.windows = (tr.windows || 0) + 1;
    win.freeAgentOut = win.freeAgents.length;
    tr.lastWindow = win;
    tr.levyTotal = round1(tr.levyTotal || 0);
    return { deals: win.deals.length, renewals: win.renewals.length, freeAgentOut: win.freeAgentOut, loans: win.loans.length, outCount: outCount, inCount: inCount, levy: win.levy, warnings: win.warnings.slice(), window: win };
  }

  function getTransferOverview(s) {
    const tr = ensureTransferState(s);
    ensurePlayerContracts(s);
    ensurePlayerStatus(s);
    const players = (s.players || []).map(function (p) { const ag = p.agentId ? AGENCY_MAP[p.agentId] : null; return { name: p.name, age: p.age, pos: p.pos, ovr: round1(p.ovr), potential: round1(p.potential || p.ovr), club: p.club || '国内俱乐部', at: 'domestic', contractStages: p.contractStages, wage: p.wage, value: p.value, releaseClause: p.releaseClause, agentName: ag ? ag.name : '无', status: p.status || '本土', form: Math.round(p.form || 60), fitness: Math.round(p.fitness || 80), injuryStages: p.injuryStages || 0, dopingBan: p.dopingBan || 0, seasonGoals: p.seasonGoals || 0, seasonAssists: p.seasonAssists || 0, caps: p.caps || 0, goalsIntl: p.goalsIntl || 0 }; });
    (s.overseas.legion || []).forEach(function (p) { const l = LEAGUE_MAP[p.leagueId]; const ag = p.agentId ? AGENCY_MAP[p.agentId] : null; players.push({ name: p.name, age: p.age, pos: p.pos, ovr: round1(p.ovr), potential: round1(p.potential || p.ovr), club: (l ? l.name + ' · ' : '') + (p.clubName || ''), at: 'overseas', contractStages: p.contractStages, wage: p.wage, value: p.value, releaseClause: p.releaseClause, agentName: ag ? ag.name : '无', status: p.status || '留洋', form: Math.round(p.form || 60), fitness: Math.round(p.fitness || 80), injuryStages: p.injuryStages || 0, dopingBan: p.dopingBan || 0, seasonGoals: p.seasonGoals || 0, seasonAssists: p.seasonAssists || 0, caps: p.caps || 0, goalsIntl: p.goalsIntl || 0 }); });
    players.sort(function (a, b) { return b.ovr - a.ovr; });
    return {
      tms: tr.tms, compensation: tr.compensation, levyTotal: tr.levyTotal, windows: tr.windows, lastWindow: tr.lastWindow, history: tr.history.slice(0, 12), freeAgents: tr.freeAgents.slice(-10), players: players,
      activeContracts: players.length, avgWage: round1(players.reduce(function (a, p) { return a + (p.wage || 0); }, 0) / Math.max(1, players.length)),
      windowNote: '每个半年阶段结束后的转会窗集中结算：合同到期→续约/自由身→自由身签约→国内转会→留洋/海归→租借。'
    };
  }

  /* ---------- P0-3 女足联赛与女足青训 ---------- */
  const WOMEN_POS = ['门将', '中卫', '右后卫', '左后卫', '后腰', '中场', '前腰', '边锋', '前锋', '前锋'];
  function createWomenState(s) {
    const w = { clubs: [], players: [], youth: { centers: 4, quality: 40, prospects: [] }, overseas: [], season: 2026, history: [], commercial: 3.5, attendance: 0.35, actions: {}, lastReport: null };
    (D.WOMEN_CLUBS || []).forEach(function (c) {
      w.clubs.push({ id: c.id, name: c.name, city: c.city, strength: c.strength, health: c.health, style: c.style, budget: c.budget, academyTier: 2, points: 0, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, titles: 0 });
    });
    // 24 名女足球员（每队 2 名代表）
    w.clubs.forEach(function (c, ci) {
      for (let k = 0; k < 2; k++) {
        const age = randInt(s, 18, 31);
        const ovr = clamp(round1(c.strength + randInt(s, -5, 6) + (k === 0 ? 2 : -1)), 46, 82);
        w.players.push({ id: 'wp' + (w.players.length + 1), name: genPlayerName(s), age: age, pos: WOMEN_POS[(ci * 2 + k) % WOMEN_POS.length], clubId: c.id, clubName: c.name, ovr: ovr, potential: clamp(round1(ovr + (age <= 23 ? randInt(s, 4, 13) : randInt(s, 0, 4))), ovr, 88), style: c.style, fame: round1(5 + (ovr - 50) * 0.9 + randInt(s, 0, 10)), discipline: randInt(s, 58, 84), status: k === 0 ? '女足主力' : '女足轮换' });
      }
    });
    for (let i = 0; i < 8; i++) {
      const age = randInt(s, 13, 17);
      const ovr = round1(36 + (age - 13) * 3 + randInt(s, -2, 4));
      w.youth.prospects.push({ id: 'wyp' + (i + 1), name: genPlayerName(s), age: age, pos: WOMEN_POS[i % WOMEN_POS.length], ovr: ovr, potential: round1(clamp(ovr + randInt(s, 12, 28), 52, 86)), style: TACTIC_ORDER[(i + 2) % TACTIC_ORDER.length] });
    }
    return w;
  }
  function ensureWomenState(s) {
    if (!s.women) s.women = createWomenState(s);
    const w = s.women;
    if (!Array.isArray(w.clubs) || !w.clubs.length) { const fresh = createWomenState(s); w.clubs = fresh.clubs; if (!Array.isArray(w.players) || !w.players.length) w.players = fresh.players; if (!w.youth) w.youth = fresh.youth; }
    if (!Array.isArray(w.players)) w.players = [];
    if (!w.youth) w.youth = { centers: 4, quality: 40, prospects: [] };
    if (!Array.isArray(w.youth.prospects)) w.youth.prospects = [];
    if (typeof w.youth.centers !== 'number') w.youth.centers = 4;
    if (typeof w.youth.quality !== 'number') w.youth.quality = 40;
    if (!Array.isArray(w.overseas)) w.overseas = [];
    if (!Array.isArray(w.history)) w.history = [];
    if (!w.actions) w.actions = {};
    if (typeof w.commercial !== 'number') w.commercial = 3.5;
    if (typeof w.attendance !== 'number') w.attendance = 0.35;
    if (!w.season) w.season = 2026;
    w.clubs.forEach(function (c) { ['points', 'played', 'w', 'd', 'l', 'gf', 'ga', 'titles'].forEach(function (k) { if (typeof c[k] !== 'number') c[k] = 0; }); });
    return w;
  }
  function updateWomenAtEndTurn(s, isHalfEnd) {
    const w = ensureWomenState(s);
    if (!isHalfEnd) return null;
    const yearEnd = s.half === 1;
    const half = s.turn % 2;
    const pol = policyLevel(s, 'women_football');
    const flags = w.actions || {};
    if (half === 0) {
      w.season = 2026 + Math.floor(s.turn / 2);
      w.clubs.forEach(function (c) { c.points = 0; c.played = 0; c.w = 0; c.d = 0; c.l = 0; c.gf = 0; c.ga = 0; });
    }
    // 单循环 11 轮（每半年）
    for (let i = 0; i < w.clubs.length; i++) {
      for (let j = i + 1; j < w.clubs.length; j++) {
        const a = w.clubs[i], b = w.clubs[j];
        const pa = (a.strength || 60) + styleBeats(a.style, b.style) * 0.6 + (flags.league ? 0.4 : 0) + randInt(s, -4, 4);
        const pb = (b.strength || 60) + styleBeats(b.style, a.style) * 0.6 + (flags.league ? 0.4 : 0) + randInt(s, -4, 4);
        const ga = poisson(s, clamp(1.2 + (pa - pb) * 0.075, 0.25, 3.8));
        const gb = poisson(s, clamp(1.2 + (pb - pa) * 0.075, 0.25, 3.8));
        a.gf += ga; a.ga += gb; b.gf += gb; b.ga += ga; a.played++; b.played++;
        if (ga > gb) { a.points += 3; a.w++; b.l++; } else if (ga < gb) { b.points += 3; b.w++; a.l++; } else { a.points += 1; b.points += 1; a.d++; b.d++; }
      }
    }
    w.clubs.sort(function (a, b) { return (b.points - a.points) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf) || ((b.strength || 0) - (a.strength || 0)); });
    let champion = null, topScorer = null;
    if (yearEnd) {
      champion = w.clubs[0];
      if (champion) champion.titles = (champion.titles || 0) + 1;
      const cands = w.players.slice().sort(function (a, b) { return (b.ovr || 0) - (a.ovr || 0); });
      topScorer = cands[0] ? { name: cands[0].name, club: cands[0].clubName, goals: randInt(s, 12, 22) } : null;
      w.history.unshift({ season: w.season, champion: champion ? champion.name : '—', topScorer: topScorer ? topScorer.name + '（' + topScorer.goals + ' 球）' : '—' });
      if (w.history.length > 12) w.history.length = 12;
      if (champion) addNews(s, { source: 'official', title: w.season + ' 女超联赛收官：' + champion.name + '夺冠' + (topScorer ? '，' + topScorer.name + '穿金靴' : ''), summary: '女超联赛本赛季收官，' + champion.name + '登顶积分榜；' + (topScorer ? topScorer.name + '以 ' + topScorer.goals + ' 球获得金靴。' : '') + '女足国家队实力 ' + Math.round(s.metrics.womenStrength) + '，女超场均上座 ' + w.attendance + ' 万人，赛季商业收入 ' + w.commercial + ' 亿元。', tone: 'pos', tag: '女足' });
      w.clubs.forEach(function (c) { c.position = w.clubs.indexOf(c) + 1; });
    }
    // 球员成长/退役/补充
    const young = [];
    w.players.forEach(function (p) {
      if (yearEnd) p.age = (p.age || 22) + 1;
      const lvl = pol * 0.25 + (flags.youth ? 0.2 : 0) + (w.youth.quality - 40) * 0.01 + (p.age <= 23 ? 0.35 : 0);
      if (p.age <= 23) p.ovr = round1(clamp(p.ovr + Math.max(0, (p.potential - p.ovr)) * 0.08 + lvl, 35, 92));
      else if (p.age >= 30) p.ovr = round1(clamp(p.ovr - 0.3 + lvl * 0.2, 35, 92));
      else p.ovr = round1(clamp(p.ovr + lvl * 0.35, 35, 92));
      if (yearEnd && p.age >= 34) { young.push(p); return; }
    });
    // 退役球员离队并从女足青训/校园补充
    w.players = w.players.filter(function (p) { return !(yearEnd && (p.age || 0) >= 34); });
    w.players.forEach(function (p) { const c = w.clubs.filter(function (x) { return x.id === p.clubId; })[0]; if (c) { p.clubName = c.name; p.style = c.style || p.style; } });
    if (yearEnd) {
      const retiredN = w.players.filter(function () { return false; }).length; // no-op, keep count simpler
      w.players = w.players.filter(function (p) { return (p.age || 0) < 34; });
    }
    while (w.players.length < 24) {
      const c = w.clubs[randInt(s, 0, w.clubs.length - 1)];
      const age = randInt(s, 18, 22);
      w.players.push({ id: 'wp' + (w.players.length + 1 + randInt(s, 0, 99)), name: genPlayerName(s), age: age, pos: WOMEN_POS[randInt(s, 0, WOMEN_POS.length - 1)], clubId: c.id, clubName: c.name, ovr: round1(c.strength - 6 + randInt(s, -3, 4) + pol * 0.4), potential: round1(c.strength + randInt(s, 2, 12) + pol), style: c.style, fame: randInt(s, 5, 18), discipline: randInt(s, 60, 85), status: '女足新秀' });
    }
    // 青训苗子成长与晋升
    w.youth.quality = clamp(round1(w.youth.quality + (pol * 0.8 + (flags.youth ? 3 : 0) + (s.metrics.campusCoverage - 45) * 0.03 - 0.45)), 20, 95);
    w.youth.prospects.forEach(function (yp) {
      if (yearEnd) yp.age = (yp.age || 15) + 1;
      yp.ovr = round1(clamp(yp.ovr + 1.2 + pol * 0.3 + (flags.youth ? 0.6 : 0) + (w.youth.quality - 40) * 0.03, 35, 88));
      yp.potential = clamp(round1(yp.potential + (flags.youth ? 0.8 : 0)), yp.ovr, 92);
    });
    const promoted = w.youth.prospects.filter(function (yp) { return yp.age >= 19; });
    promoted.forEach(function (yp) { const c = w.clubs[randInt(s, 0, w.clubs.length - 1)]; w.players.push({ id: 'wp_' + yp.id + '_' + s.turn, name: yp.name, age: yp.age, pos: yp.pos, clubId: c.id, clubName: c.name, ovr: yp.ovr, potential: yp.potential, style: c.style || yp.style, fame: randInt(s, 3, 12), discipline: randInt(s, 58, 82), status: '女足青训晋升' }); });
    w.youth.prospects = w.youth.prospects.filter(function (yp) { return yp.age < 19; });
    while (w.youth.prospects.length < 8) {
      const age = randInt(s, 13, 16);
      const ovr = round1(35 + (age - 13) * 3 + randInt(s, -2, 5) + w.youth.centers * 0.3);
      w.youth.prospects.push({ id: 'wyp' + (w.youth.prospects.length + 1 + randInt(s, 0, 99)), name: genPlayerName(s), age: age, pos: WOMEN_POS[randInt(s, 0, WOMEN_POS.length - 1)], ovr: ovr, potential: round1(clamp(ovr + randInt(s, 14, 30) + w.youth.centers * 0.4, 54, 90)), style: TACTIC_ORDER[randInt(s, 0, TACTIC_ORDER.length - 1)] });
    }
    // 女足留洋球员成长
    (w.overseas || []).forEach(function (p) {
      if (yearEnd) p.age = (p.age || 22) + 1;
      p.ovr = round1(clamp(p.ovr + 0.55 + (flags.overseas ? 0.25 : 0) + (p.age <= 24 ? 0.2 : -0.1), 35, 92));
      p.status = '女足留洋';
    });
    w.overseas = (w.overseas || []).filter(function (p) { return (p.age || 0) < 36; });
    // 女足俱乐部：实力回归球员均值、健康与预算/收入
    w.clubs.forEach(function (c) {
      const ps = w.players.filter(function (p) { return p.clubId === c.id; });
      if (ps.length) {
        const avg = ps.reduce(function (a, p) { return a + (p.ovr || 55); }, 0) / ps.length;
        c.strength = round1(clamp(0.25 * (c.strength || 60) + 0.75 * (avg - 3 + pol * 0.7 + (flags.league ? 0.8 : 0) + (flags.clubStandard ? 0.6 : 0)), 42, 86));
      } else {
        c.strength = round1(clamp((c.strength || 60) - 0.3 + pol * 0.3, 42, 86));
      }
      const rev = round1((c.budget || 0.3) * (0.65 + pol * 0.12 + (flags.league ? 0.15 : 0) + (flags.clubStandard ? 0.08 : 0) + (s.metrics.commercial - 40) * 0.004 + (s.metrics.fanTrust - 45) * 0.003 + (s.metrics.womenStrength - 55) * 0.004));
      c.revenue = rev;
      c.health = clamp(round1((c.health || 70) + (rev > (c.budget || 0.3) * 0.9 ? 0.7 : -0.4) + (flags.clubStandard ? 1.2 : 0) + (pol >= 2 ? 0.8 : 0)), 20, 100);
    });
    w.commercial = round1(w.clubs.reduce(function (a, c) { return a + (c.revenue || 0); }, 0));
    w.attendance = round2(clamp(0.32 + pol * 0.06 + (flags.league ? 0.12 : 0) + (s.metrics.fanTrust - 45) * 0.004 + (s.metrics.womenStrength - 55) * 0.009, 0.15, 3.0));
    // 女足国家队实力由底层体系驱动
    const avgClub = round1(w.clubs.reduce(function (a, c) { return a + c.strength; }, 0) / Math.max(1, w.clubs.length));
    const top11 = w.players.slice().sort(function (a, b) { return (b.ovr || 0) - (a.ovr || 0); }).slice(0, 11);
    const topAvg = top11.length ? top11.reduce(function (a, p) { return a + p.ovr; }, 0) / top11.length : 55;
    const ovN = (w.overseas || []).length;
    const none = !pol && !flags.league && !flags.youth && !flags.overseas && !flags.clubStandard;
    const target = clamp(round1(13.5 + 0.34 * avgClub + 0.20 * topAvg + 0.10 * w.youth.quality + 0.75 * w.youth.centers + 2.2 * pol + 1.2 * (flags.league ? 1 : 0) + 1.2 * (flags.youth ? 1 : 0) + 1.3 * (flags.overseas ? 1 : 0) + 0.9 * (flags.clubStandard ? 1 : 0) + 0.1 * w.commercial + 0.3 * Math.min(12, ovN * 2) - (none ? 1.0 : 0)), 30, 92);
    s.metrics.womenStrength = clamp(round1(s.metrics.womenStrength + (target - s.metrics.womenStrength) * 0.30), 25, 95);
    const rep = { season: w.season, champion: champion ? champion.name : null, topScorer: topScorer, avgStrength: avgClub, commercial: w.commercial, attendance: w.attendance, target: target, womenStrength: round1(s.metrics.womenStrength), centers: w.youth.centers, overseas: ovN, youthQuality: w.youth.quality };
    w.lastReport = rep;
    return rep;
  }

  function runWomenAction(s, actionId) {
    const w = ensureWomenState(s);
    if (actionId === 'women_league_support') {
      w.actions.league = true;
      w.clubs.forEach(function (c) { c.health = clamp(round1((c.health || 70) + 2), 20, 100); c.strength = round1(clamp((c.strength || 60) + 0.35, 42, 86)); });
      addNews(s, { source: 'official', title: '足协出台女足联赛扶持方案：转播分成、赛程保障与主场运营补贴落地', summary: '足协宣布为女超、女甲提供转播分成与主场运营补贴，并要求赛事转播与赛程安排向女足倾斜，帮助女足俱乐部稳定经营、联赛完整踢完。', tone: 'pos', tag: '女足' });
      return '女足联赛扶持落地：12 家女超俱乐部健康度 +2，女足联赛基础更加稳固';
    }
    if (actionId === 'women_youth_centers') {
      w.actions.youth = true;
      w.youth.centers = clamp((w.youth.centers || 4) + 2, 4, 12);
      w.youth.quality = clamp(round1((w.youth.quality || 40) + 4), 20, 95);
      const age = randInt(s, 13, 15), ovr = round1(38 + w.youth.centers * 0.4);
      w.youth.prospects.push({ id: 'wyp_c' + s.turn + '_' + w.youth.prospects.length, name: genPlayerName(s), age: age, pos: WOMEN_POS[randInt(s, 0, WOMEN_POS.length - 1)], ovr: ovr, potential: round1(clamp(ovr + randInt(s, 18, 30), 56, 90)), style: TACTIC_ORDER[randInt(s, 0, TACTIC_ORDER.length - 1)] });
      addNews(s, { source: 'official', title: '女足青训中心扩容至 ' + w.youth.centers + ' 个：校园女足与 U13—U18 梯队同步推进', summary: '足协与重点城市、校园合作新建女足青训中心，扩大女足选材面，并为女足苗子提供文化与升学保障。', tone: 'pos', tag: '女足' });
      return '女足青训中心增至 ' + w.youth.centers + ' 个，女足青训质量提升，新增女足苗子';
    }
    if (actionId === 'women_overseas') {
      w.actions.overseas = true;
      const pool = w.players.filter(function (p) { return (p.age || 22) <= 25; }).sort(function (a, b) { return (b.potential || b.ovr) - (a.potential || a.ovr); }).slice(0, 2);
      const dests = ['英格兰女超', '西班牙女甲', '美国女足大联盟', '法国女甲', '日本女足联赛'];
      const sent = [];
      pool.forEach(function (p, i) {
        w.players = w.players.filter(function (x) { return x !== p; });
        w.overseas.push(Object.assign({}, p, { leagueName: dests[i % dests.length], startedTurn: s.turn, note: '女足留洋计划选送' }));
        sent.push(p.name);
      });
      if (!sent.length) { w.youth.quality = clamp(round1((w.youth.quality || 40) + 2), 20, 95); }
      addNews(s, { source: 'official', title: '女足球员留洋计划启动：' + (sent.length ? sent.join('、') + ' 登陆海外联赛' : '首批选送工作启动'), summary: sent.length ? '足协与海外俱乐部达成合作，为留洋女足球员提供语言、经纪与生活保障，帮助她们在高水平联赛站稳脚跟。' : '足协启动女足留洋计划，首批选送工作正在推进。', tone: 'pos', tag: '女足' });
      return sent.length ? '女足留洋：' + sent.join('、') + ' 加盟海外联赛，女足国家队实力与商业价值提升' : '女足留洋计划启动，青训苗子培养加速';
    }
    if (actionId === 'women_club_standard') {
      w.actions.clubStandard = true;
      w.clubs.forEach(function (c) { c.health = clamp(round1((c.health || 70) + 3), 20, 100); });
      addNews(s, { source: 'official', title: '女足俱乐部薪酬保障与准入标准出台：清理欠薪、签订劳动合同', summary: '足协将女足俱乐部纳入准入体系，要求签订劳动合同、保障最低薪酬并清理历史欠薪，女足运动员权益得到更好保护。', tone: 'pos', tag: '女足' });
      return '女足俱乐部薪酬与准入标准落地：女超俱乐部健康度 +3，球员权益保障提升';
    }
    return '';
  }

  function getWomenOverview(s) {
    const w = ensureWomenState(s);
    const clubs = w.clubs.slice().sort(function (a, b) { return (b.points || 0) - (a.points || 0) || ((b.gf - b.ga) - (a.gf - a.ga)) || ((b.strength || 0) - (a.strength || 0)); });
    const players = w.players.slice().sort(function (a, b) { return (b.ovr || 0) - (a.ovr || 0); });
    const avgStrength = round1(w.clubs.reduce(function (a, c) { return a + (c.strength || 0); }, 0) / Math.max(1, w.clubs.length));
    const avgHealth = round1(w.clubs.reduce(function (a, c) { return a + (c.health || 0); }, 0) / Math.max(1, w.clubs.length));
    return {
      clubs: clubs, players: players, youth: w.youth, overseas: w.overseas || [], history: w.history.slice(0, 8), actions: w.actions || {},
      season: w.season, commercial: w.commercial, attendance: w.attendance, lastReport: w.lastReport,
      stats: { avgStrength: avgStrength, avgHealth: avgHealth, commercial: w.commercial, attendance: w.attendance, centers: w.youth.centers, youthQuality: w.youth.quality, overseas: (w.overseas || []).length, womenStrength: round1(s.metrics.womenStrength), policyLevel: policyLevel(s, 'women_football') }
    };
  }

  /* ============================================================
   * P0 扩展（二）：裁判体系、治理法治与预防廉政、退役球员第二职业
   * ============================================================ */
  function createRefereeState(s) {
    const pool = [], used = {};
    const levels = ['国际级', '国家级', '预备国家级'];
    for (let i = 0; i < 20; i++) {
      let name = genCoachName(s), guard = 0;
      while (used[name] && guard++ < 20) name = genCoachName(s);
      used[name] = 1;
      const lvl = i < 3 ? 0 : i < 10 ? 1 : 2;
      const pro = i < 2;
      pool.push({
        id: 'ref' + (i + 1), name: name, age: randInt(s, 29, 54), level: levels[lvl], professional: pro,
        accuracy: round1(clamp(68 + nextRand(s) * 17 + (lvl === 0 ? 4 : lvl === 1 ? 1.5 : 0), 55, 94)),
        integrity: round1(clamp(58 + nextRand(s) * 32 - (i > 15 ? 6 : 0), 30, 97)),
        trust: round1(clamp(56 + nextRand(s) * 25 + (lvl === 0 ? 5 : 0), 35, 95)),
        matches: 0, errors: 0, controversies: 0, banned: 0, wage: pro ? 0.18 : 0.06
      });
    }
    return { pool: pool, varImplemented: false, reviewTransparency: false, scandals: 0, lastReport: null, history: [] };
  }
  function ensureRefereeState(s) {
    if (!s.referees) s.referees = createRefereeState(s);
    const r = s.referees;
    if (!Array.isArray(r.pool) || !r.pool.length) r.pool = createRefereeState(s).pool;
    if (typeof r.varImplemented !== 'boolean') r.varImplemented = false;
    if (typeof r.reviewTransparency !== 'boolean') r.reviewTransparency = false;
    if (typeof r.scandals !== 'number') r.scandals = 0;
    if (!Array.isArray(r.history)) r.history = [];
    r.pool.forEach(function (x) { ['matches', 'errors', 'controversies', 'banned'].forEach(function (k) { if (typeof x[k] !== 'number') x[k] = 0; }); if (typeof x.professional !== 'boolean') x.professional = false; });
    return r;
  }
  function getRefereeStats(s) {
    const r = ensureRefereeState(s);
    const pol = policyLevel(s, 'referee_reform');
    const proCount = r.pool.filter(function (x) { return x.professional; }).length;
    const intlCount = r.pool.filter(function (x) { return x.level === '国际级'; }).length;
    const active = r.pool.filter(function (x) { return !x.banned; });
    const avgAccuracy = active.length ? round1(active.reduce(function (a, x) { return a + x.accuracy; }, 0) / active.length) : 0;
    const avgIntegrity = active.length ? round1(active.reduce(function (a, x) { return a + x.integrity; }, 0) / active.length) : 0;
    const avgTrust = active.length ? round1(active.reduce(function (a, x) { return a + x.trust; }, 0) / active.length) : 0;
    const varCoverage = clamp(pol >= 2 || r.varImplemented ? 100 : (pol >= 1 ? 45 : 10), 0, 100);
    return { proCount: proCount, intlCount: intlCount, avgAccuracy: avgAccuracy, avgIntegrity: avgIntegrity, avgTrust: avgTrust, varCoverage: varCoverage, banned: r.pool.length - active.length, scandals: r.scandals, policyLevel: pol, reviewTransparency: r.reviewTransparency };
  }
  function updateRefereesAtEndTurn(s, isHalfEnd) {
    const r = ensureRefereeState(s);
    if (!isHalfEnd) return null;
    const pol = policyLevel(s, 'referee_reform');
    // 政策/职业化推动：每年新增职业裁判
    if (pol >= 1 || r.varImplemented) {
      let add = pol >= 1 ? 1 + (r.varImplemented ? 1 : 0) : 1;
      r.pool.slice().sort(function (a, b) { return (a.professional ? 1 : 0) - (b.professional ? 1 : 0) || b.accuracy - a.accuracy; }).forEach(function (x) {
        if (add > 0 && !x.professional && x.age <= 50) { x.professional = true; x.wage = 0.16; x.trust = clamp(round1(x.trust + 1.5), 30, 99); add--; }
      });
    }
    const stats = getRefereeStats(s);
    const totalMatches = 220;
    const errRate = clamp(((100 - stats.avgAccuracy) / 100) * 0.28 * (1 - stats.varCoverage * 0.0045) * (1 - Math.min(16, stats.proCount) / 42), 0.012, 0.2);
    const majorErrors = Math.round(totalMatches * errRate);
    r.pool.forEach(function (x) {
      if (x.banned > 0) { x.banned -= 1; return; }
      x.matches += Math.round(randInt(s, 8, 14));
      x.errors += x.accuracy < 72 ? randInt(s, 0, 2) : (nextRand(s) < 0.18 ? 1 : 0);
      const drift = (pol >= 1 ? 0.25 : -0.08) + (r.varImplemented ? 0.2 : 0) + (r.reviewTransparency ? 0.15 : 0) + (s.metrics.integrity - 48) * 0.008;
      x.accuracy = clamp(round1(x.accuracy + drift), 50, 96);
      x.trust = clamp(round1(x.trust + (majorErrors > 12 ? -0.45 : 0.25) + (r.varImplemented ? 0.2 : 0) + (r.reviewTransparency ? 0.25 : 0) - (r.scandals > 0 ? 0.3 * r.scandals : 0)), 25, 98);
      x.integrity = clamp(round1(x.integrity + (pol >= 1 ? 0.2 : -0.05) + (policyLevel(s, 'anti_corruption') >= 1 ? 0.2 : 0)), 20, 98);
    });
    if (stats.scandals > 0 && chance(s, 0.5)) {
      const bad = r.pool.slice().sort(function (a, b) { return a.integrity - b.integrity; })[0];
      if (bad) { bad.banned = Math.max(bad.banned, 2); bad.trust = clamp(round1(bad.trust - 8), 15, 98); addNews(s, { source: 'official', title: '裁判' + bad.name + '因涉嫌违纪被暂停执法并接受调查', summary: '足协纪律部门与纪检监察机关对裁判' + bad.name + '展开调查，涉及其在关键场次中的选派与判罚争议。裁判公信力再次受到考验。', tone: 'neg', tag: '裁判' }); }
      r.scandals = Math.max(0, r.scandals - 1);
    }
    const newStats = getRefereeStats(s);
    if (majorErrors > 12) applyRawEffects(s, { fanTrust: round2(-Math.min(0.6, (majorErrors - 12) * 0.03)), leagueHealth: round2(-Math.min(0.4, (majorErrors - 12) * 0.02)), mediaSelf: -0.2 });
    else if (majorErrors <= 6) applyRawEffects(s, { fanTrust: 0.15, leagueHealth: 0.1 });
    r.lastReport = { season: 2026 + Math.floor(s.turn / 2), matches: totalMatches, majorErrors: majorErrors, avgAccuracy: newStats.avgAccuracy, avgTrust: newStats.avgTrust, avgIntegrity: newStats.avgIntegrity, proCount: newStats.proCount, intlCount: newStats.intlCount, varCoverage: newStats.varCoverage, scandals: newStats.scandals };
    r.history.unshift({ turn: s.turn, season: r.lastReport.season, summary: '判罚准确率 ' + newStats.avgAccuracy + '%，重大错漏判 ' + majorErrors + ' 次，职业裁判 ' + newStats.proCount + ' 人，VAR 覆盖 ' + newStats.varCoverage + '%，公信力 ' + newStats.avgTrust });
    if (r.history.length > 10) r.history.length = 10;
    return r.lastReport;
  }
  function runRefereeAction(s, actionId) {
    const r = ensureRefereeState(s);
    if (actionId === 'referee_pro') {
      let n = 0;
      r.pool.slice().sort(function (a, b) { return (a.professional ? 1 : 0) - (b.professional ? 1 : 0) || b.accuracy - a.accuracy; }).forEach(function (x) {
        if (n < 4 && !x.professional) { x.professional = true; x.wage = 0.17; x.accuracy = clamp(round1(x.accuracy + 1.5), 50, 96); x.trust = clamp(round1(x.trust + 2), 25, 98); n++; }
        else if (n < 4) { x.accuracy = clamp(round1(x.accuracy + 0.6), 50, 96); n++; }
      });
      addNews(s, { source: 'official', title: '裁判职业合同与培训计划推进：' + n + ' 名裁判接受职业化培训', summary: '足协与裁判员签订全职职业合同，组织体能与规则培训并安排国际交流，提升判罚稳定性与职业荣誉感。', tone: 'pos', tag: '裁判' });
      return '裁判职业化：新增/强化 ' + n + ' 名职业裁判，判罚准确率与公信力提升';
    }
    if (actionId === 'referee_var') {
      r.varImplemented = true;
      r.pool.forEach(function (x) { x.accuracy = clamp(round1(x.accuracy + 1.5), 50, 96); x.trust = clamp(round1(x.trust + 3), 25, 98); });
      addNews(s, { source: 'official', title: 'VAR 全覆盖与公开评议上线：重大错漏判有望明显下降', summary: '足协宣布职业联赛所有场次部署 VAR，并公开关键判罚录音与赛后裁判评议报告，接受俱乐部、媒体与球迷监督。', tone: 'pos', tag: '裁判' });
      return 'VAR 全覆盖：判罚准确率与裁判公信力提升，重大错漏判下降';
    }
    if (actionId === 'referee_review') {
      r.reviewTransparency = true;
      r.pool.forEach(function (x) { x.trust = clamp(round1(x.trust + 2), 25, 98); x.accuracy = clamp(round1(x.accuracy + 1), 50, 96); });
      const low = r.pool.slice().sort(function (a, b) { return a.accuracy - b.accuracy; })[0];
      if (low) { low.banned = Math.max(low.banned, 1); low.trust = clamp(round1(low.trust - 5), 15, 98); }
      addNews(s, { source: 'official', title: '裁判评议与错漏判追责机制启动：' + (low ? low.name + '因重大错漏判被暂停执法' : '评议组公开首期报告'), summary: '足协裁判评议组对近期争议判罚逐项复核，对存在重大错漏判的裁判暂停执法并公开说明，对涉嫌违纪违法的线索移交纪检监察与司法机关。', tone: 'pos', tag: '裁判' });
      return '裁判评议与追责：公开评议报告，重大错漏判裁判被暂停执法';
    }
    return '';
  }
  function getRefereeOverview(s) {
    const r = ensureRefereeState(s);
    const stats = getRefereeStats(s);
    return { stats: stats, pool: r.pool.slice().sort(function (a, b) { return (a.banned > 0 ? 1 : 0) - (b.banned > 0 ? 1 : 0) || b.accuracy - a.accuracy; }), lastReport: r.lastReport, history: r.history.slice(0, 6) };
  }

  /* ---------- P0-5 治理法治与 P0-6 预防廉政 ---------- */
  function createLawState(s) {
    return {
      congress: { legitimacy: 55, seats: 47, lastSession: -1, support: 58, sessions: 0 },
      executive: { independence: 40, oversight: 45, meetings: 0 },
      leagueCompany: { established: false, independence: 30, revenueShare: 45 },
      union: { established: false, relation: 45, collectiveAgreement: false, talks: 0 },
      discipline: { independent: false, efficiency: 45, pending: 0, handled: 0, trust: 50 },
      arbitration: { independent: false, cases: 0, appeals: 0, trust: 45 },
      localAssociations: { active: 24, relation: 48, reform: 40 },
      compliance: { conflictDeclare: false, giftRegister: false, auditPublic: false, whistleblower: false, score: 30, declarations: 0, gifts: 0, audits: 0, reports: 0, reportsHandled: 0 },
      capacity: 45, ruleOfLaw: 42, faOfficials: 0, history: [], lastReport: null
    };
  }
  function ensureLawState(s) {
    if (!s.law) s.law = createLawState(s);
    const l = s.law;
    const def = createLawState(s);
    ['congress', 'executive', 'leagueCompany', 'union', 'discipline', 'arbitration', 'localAssociations', 'compliance'].forEach(function (k) {
      if (!l[k] || typeof l[k] !== 'object') l[k] = def[k];
      Object.keys(def[k]).forEach(function (f) { if (l[k][f] == null) l[k][f] = def[k][f]; });
    });
    if (!Array.isArray(l.history)) l.history = [];
    if (typeof l.capacity !== 'number') l.capacity = 45;
    if (typeof l.ruleOfLaw !== 'number') l.ruleOfLaw = 42;
    if (typeof l.faOfficials !== 'number') l.faOfficials = 0;
    return l;
  }
  function refreshLawState(s) {
    const l = ensureLawState(s);
    const g = policyLevel(s, 'governance_reform'), ac = policyLevel(s, 'anti_corruption');
    if (g >= 2) l.leagueCompany.established = true;
    if (g >= 3) { l.discipline.independent = true; l.arbitration.independent = true; }
    if (l.leagueCompany.established) {
      l.leagueCompany.independence = clamp(round1(45 + g * 9 + (s.flags && s.flags.actionsDone && s.flags.actionsDone.league_company ? 4 : 0)), 0, 100);
      l.leagueCompany.revenueShare = clamp(round1(50 + g * 6 + (s.flags && s.flags.actionsDone && s.flags.actionsDone.league_company ? 3 : 0)), 30, 100);
    }
    const comp = l.compliance;
    comp.score = round1(clamp(25 + (comp.conflictDeclare ? 14 : 0) + (comp.giftRegister ? 8 : 0) + (comp.auditPublic ? 12 : 0) + (comp.whistleblower ? 12 : 0) + ac * 4 + g * 3 + (l.leagueCompany.established ? 3 : 0), 0, 100));
    const officials = (s.retiredPlayers || []).filter(function (r) { return r && r.career && r.career.path === 'fa_official'; }).length;
    l.faOfficials = Math.min(8, officials);
    l.capacity = round1(clamp(35 + g * 6 + (l.congress.legitimacy - 50) * 0.25 + (l.executive.independence - 40) * 0.15 + (l.leagueCompany.established ? 6 : 0) + (l.leagueCompany.independence - 30) * 0.1 + (l.union.established ? 3 : 0) + (l.discipline.independent ? 5 : 0) + (l.arbitration.independent ? 4 : 0) + (l.localAssociations.reform - 40) * 0.12 + Math.min(3, l.congress.sessions * 0.5) + l.faOfficials * 0.8, 20, 95));
    l.ruleOfLaw = round1(clamp(25 + (l.discipline.independent ? 12 : 0) + (l.arbitration.independent ? 10 : 0) + (l.leagueCompany.established ? 8 : 0) + (l.union.established ? 5 : 0) + (l.union.collectiveAgreement ? 5 : 0) + (l.congress.legitimacy - 50) * 0.18 + (l.localAssociations.relation - 45) * 0.12 + comp.score * 0.18 + g * 3, 10, 100));
    if (typeof s.maxAp !== 'number' || s.maxAp < 5) s.maxAp = 5;
    if (s.maxAp < 5 + (l.capacity >= 65 ? 1 : 0)) s.maxAp = 5 + (l.capacity >= 65 ? 1 : 0);
    if (s.maxAp === 6 && l.capacity < 60) s.maxAp = 5;
    if (s.ap > s.maxAp) s.ap = s.maxAp;
    return l;
  }
  function pushLawHistory(s, text, tone, type) {
    const l = ensureLawState(s);
    l.history.unshift({ turn: s.turn, text: text, tone: tone || 'neu', type: type || 'law' });
    if (l.history.length > 20) l.history.length = 20;
  }
  function updateLawAtEndTurn(s, isHalfEnd) {
    const l = refreshLawState(s);
    if (!isHalfEnd) return null;
    const g = policyLevel(s, 'governance_reform');
    const fac = s.factions || {};
    const cTarget = clamp(52 + s.political * 0.12 + g * 4 + (l.ruleOfLaw - 50) * 0.08, 25, 90);
    l.congress.legitimacy = clamp(round1(l.congress.legitimacy + (cTarget - l.congress.legitimacy) * 0.15), 10, 100);
    l.congress.support = clamp(round1(32 + s.political * 0.28 + (((fac.grassroots || 45) + (fac.local || 45) + (fac.bureau || 45) + (fac.players || 45)) / 4 - 45) * 0.35 + l.ruleOfLaw * 0.18), 10, 95);
    const eTarget = 35 + g * 8 + (l.leagueCompany.established ? 5 : 0);
    l.executive.independence = clamp(round1(l.executive.independence + (eTarget - l.executive.independence) * 0.15), 20, 95);
    const lfRep = getLocalFAOverview(s);
    l.localAssociations.relation = round1(lfRep.avgRelation);
    l.localAssociations.active = clamp(Math.round(20 + l.localAssociations.relation * 0.12 + policyLevel(s, 'key_cities') * 2), 12, 36);
    l.discipline.pending += randInt(s, 0, 2) + (g >= 1 ? 1 : 0);
    const handleCap = 2 + (l.discipline.independent ? 2 : 0) + Math.floor(Math.max(0, l.discipline.efficiency - 40) / 20);
    const handled = Math.min(l.discipline.pending, handleCap);
    l.discipline.handled += handled; l.discipline.pending -= handled;
    l.discipline.efficiency = clamp(round1(l.discipline.efficiency + ((45 + (l.discipline.independent ? 12 : 0) + g * 3) - l.discipline.efficiency) * 0.15), 20, 95);
    l.discipline.trust = clamp(round1(l.discipline.trust + ((48 + (l.discipline.independent ? 14 : 0)) - l.discipline.trust) * 0.12), 20, 95);
    l.arbitration.cases += randInt(s, 0, 1) + (l.union.established ? 1 : 0);
    l.arbitration.appeals += randInt(s, 0, 1);
    l.arbitration.trust = clamp(round1(l.arbitration.trust + ((45 + (l.arbitration.independent ? 16 : 0)) - l.arbitration.trust) * 0.12), 20, 95);
    const d = round1(l.ruleOfLaw - 50);
    if (Math.abs(d) > 1) applyRawEffects(s, { integrity: round2(d * 0.012), fanTrust: round2(d * 0.006) });
    if (l.compliance.auditPublic) l.compliance.audits += 1;
    if (l.compliance.whistleblower) l.compliance.reportsHandled += randInt(s, 0, 2);
    refreshLawState(s);
    const rep = { capacity: l.capacity, ruleOfLaw: l.ruleOfLaw, compliance: l.compliance.score, legitimacy: l.congress.legitimacy, support: l.congress.support, pendingCases: l.discipline.pending, handledCases: l.discipline.handled, arbitrationCases: l.arbitration.cases, localActive: l.localAssociations.active, faOfficials: l.faOfficials };
    l.lastReport = rep;
    pushLawHistory(s, '治理能力 ' + l.capacity + '，法治指数 ' + l.ruleOfLaw + '，合规指数 ' + l.compliance.score + '；纪检待处理 ' + l.discipline.pending + ' 件，仲裁案件 ' + l.arbitration.cases + ' 件', 'neu', 'law');
    return rep;
  }
  function runLawAction(s, actionId) {
    const l = ensureLawState(s);
    let extra = '';
    if (actionId === 'member_congress') {
      l.congress.sessions += 1; l.congress.lastSession = s.turn;
      l.congress.legitimacy = clamp(round1(l.congress.legitimacy + 3), 10, 100);
      l.congress.support = clamp(round1(l.congress.support + 4), 10, 95);
      l.executive.meetings += 1;
      addNews(s, { source: 'official', title: '足协会员代表大会召开：地方足协、俱乐部与会员单位共议改革议程', summary: '大会审议了青训、联赛、财务与治理等改革事项，代表们对改革方向提出意见与建议，足协合法性、透明度与社会信任得到提升。', tone: 'pos', tag: '治理' });
      extra = '会员代表大会召开：合法性 +3、支持度 +4，改革议程更易获得各方认同';
    } else if (actionId === 'league_company') {
      if (!l.leagueCompany.established) {
        l.leagueCompany.established = true; l.leagueCompany.independence = 45; l.leagueCompany.revenueShare = 50;
        addNews(s, { source: 'official', title: '管办分离迈出关键一步：职业联盟与中超公司独立运营联赛', summary: '足协将联赛运营、商务开发与转播权销售交给俱乐部共同持股的职业联盟与中超公司，足协专注监管、国家队与青训。', tone: 'pos', tag: '治理' });
        extra = '职业联盟与中超公司正式成立：管办分离落地，联赛商业化与俱乐部积极性提升';
      } else {
        l.leagueCompany.independence = clamp(round1(l.leagueCompany.independence + 5), 0, 100);
        l.leagueCompany.revenueShare = clamp(round1(l.leagueCompany.revenueShare + 3), 30, 100);
        addNews(s, { source: 'pro', title: '职业联盟治理再进一步：俱乐部在联赛商务与赛程决策中获得更多话语权', summary: '职业联盟理事会通过新的治理章程，俱乐部在转播分成、赛程安排与裁判监督中的参与度提高。', tone: 'pos', tag: '治理' });
        extra = '职业联盟治理深化：独立性 +5，俱乐部收入分配占比提升';
      }
    } else if (actionId === 'union_talks') {
      if (!l.union.established) {
        l.union.established = true; l.union.talks += 1; l.union.relation = clamp(round1(l.union.relation + 8), 0, 100);
        addNews(s, { source: 'pro', title: '球员工会正式成立：球员有了自己的集体协商与维权渠道', summary: '在足协支持下，球员工会正式成立，将代表球员就欠薪保障、赛程安排、转会与退役安置与足协和俱乐部开展协商。', tone: 'pos', tag: '治理' });
        extra = '球员工会成立：球员关系 +8，欠薪维权与集体协商有制度化渠道';
      } else if (!l.union.collectiveAgreement) {
        l.union.collectiveAgreement = true; l.union.talks += 1; l.union.relation = clamp(round1(l.union.relation + 6), 0, 100);
        addNews(s, { source: 'official', title: '足协、职业联盟与球员工会签署首份集体协议', summary: '首份集体协议明确最低薪酬、欠薪清偿顺序、比赛负荷与伤病保障等条款，球员与俱乐部劳资关系走向规范化。', tone: 'pos', tag: '治理' });
        extra = '集体协议签署：欠薪保障、赛程负荷与伤病保障写入合同，球员关系 +6';
      } else {
        l.union.talks += 1; l.union.relation = clamp(round1(l.union.relation + 2), 0, 100);
        extra = '球员工会集体协商机制持续运行，劳资关系保持稳定';
      }
    } else if (actionId === 'independent_discipline') {
      l.discipline.independent = true; l.arbitration.independent = true;
      l.discipline.efficiency = clamp(round1(l.discipline.efficiency + 5), 0, 100);
      l.discipline.trust = clamp(round1(l.discipline.trust + 5), 0, 100);
      l.arbitration.trust = clamp(round1(l.arbitration.trust + 5), 0, 100);
      addNews(s, { source: 'official', title: '独立纪律委员会与仲裁委员会成立：听证、回避、申诉与裁决分开', summary: '足协设立由外部法律与体育专家组成的独立纪律委员会与仲裁委员会，实行回避、听证、申诉与公开裁决制度，纪律处罚不再由足协既当运动员又当裁判。', tone: 'pos', tag: '治理' });
      extra = '独立纪律与仲裁委员会成立：纪检与仲裁公信力提升，处罚与申诉更公正';
    } else if (actionId === 'local_fa_reform') {
      l.localAssociations.reform = clamp(round1(l.localAssociations.reform + 6), 0, 100);
      const lfReform = ensureLocalFAs(s);
      (D.LOCAL_FAS || []).forEach(function (def) {
        const it = lfReform.items[def.id];
        if (it) it.relation = clamp(round1((it.relation || 45) + 4), 0, 100);
      });
      lfReform.lastAttentionTurn = s.turn || 0;
      syncLawLocalAssociations(s);
      l.localAssociations.active = clamp(l.localAssociations.active + 2, 12, 36);
      addNews(s, { source: 'official', title: '地方足协会员协会改革推进：与体育局脱钩、健全基层联赛与教练培训', summary: '足协推动省市级足协健全会员协会与基层组织，把社区联赛、校园足球、教练培训与场地运营真正落到地方；各地地方足协关系与合作意愿同步改善。', tone: 'pos', tag: '治理' });
      extra = '地方足协改革：改革进度 +6、各地方足协关系 +4，基层足球有了真正的地方抓手';
    } else if (actionId === 'integrity_declare') {
      l.compliance.conflictDeclare = true; l.compliance.declarations += 1;
      addNews(s, { source: 'official', title: '足协建立利益冲突申报、亲属回避与重大事项报告制度', summary: '足协要求领导干部与关键岗位人员如实申报本人及亲属经商办企业情况，涉及利益冲突事项必须回避并报告；重大事项须集体决策、全程留痕。', tone: 'pos', tag: '治理' });
      extra = '利益冲突申报与亲属回避、重大事项报告制度建立：预防型合规指数提升，腐败被发现的概率上升';
    } else if (actionId === 'integrity_gift') {
      l.compliance.giftRegister = true; l.compliance.gifts += 1;
      addNews(s, { source: 'official', title: '足协实施礼品礼金登记与上交制度：堵住“咨询费”“推广费”漏洞', summary: '足协要求工作人员对公务活动中收受的礼品礼金登记、上交与保管，对以“咨询费”“推广费”“过节费”名义的利益输送一律按违规处理。', tone: 'pos', tag: '治理' });
      extra = '礼品礼金登记与上交制度建立：以“咨询费/推广费”名义的利益输送空间被压缩';
    } else if (actionId === 'integrity_audit') {
      l.compliance.auditPublic = true; l.compliance.audits += 1;
      addNews(s, { source: 'official', title: '足协公开年度账本、赞助合同与审计报告：接受媒体与球迷监督', summary: '足协公开预算执行、赞助合同、青训专项资金与联赛公司账目，并邀请第三方审计机构与球迷监督员参与监督，让每一笔钱都在阳光下运行。', tone: 'pos', tag: '治理' });
      extra = '审计公开与重大事项报告常态化：合规指数提升，旧合作与寻租线索会更早被审计翻出';
    } else if (actionId === 'integrity_whistle') {
      l.compliance.whistleblower = true; l.compliance.reports += 1; l.compliance.reportsHandled += 1;
      addNews(s, { source: 'official', title: '足协设立独立举报渠道与举报人保护制度', summary: '足协开通纪检举报专线与线上渠道，对举报人身份严格保密并禁止打击报复；对纪检、审计与媒体移送的线索限期核查、公开反馈。', tone: 'pos', tag: '治理' });
      extra = '举报核查与举报人保护机制建立：腐败线索被发现的概率上升，举报线索纳入核查';
    }
    refreshLawState(s);
    pushLawHistory(s, extra || ('治理行动：' + (D.ACTIONS[actionId] ? D.ACTIONS[actionId].name : actionId)), 'pos', actionId.indexOf('integrity_') === 0 ? 'integrity' : 'law');
    return extra;
  }
  function getLawOverview(s) {
    const l = refreshLawState(s);
    const comp = l.compliance;
    const checklist = [
      { key: 'conflictDeclare', label: '利益冲突申报与亲属回避', desc: '申报本人及亲属经商办企业情况，涉及利益冲突必须回避并报告重大事项', done: !!comp.conflictDeclare },
      { key: 'giftRegister', label: '礼品礼金登记与上交', desc: '公务活动收受礼品礼金登记、上交与保管，堵住“咨询费/推广费”漏洞', done: !!comp.giftRegister },
      { key: 'auditPublic', label: '重大事项报告与审计公开', desc: '公开预算、赞助合同、青训专款与联赛公司账本，接受第三方审计', done: !!comp.auditPublic },
      { key: 'whistleblower', label: '举报核查与举报人保护', desc: '独立举报渠道、身份保密与禁止打击报复，线索限期核查反馈', done: !!comp.whistleblower }
    ];
    return { state: l, compliance: comp, checklist: checklist, refStats: getRefereeStats(s), refOverview: getRefereeOverview(s), history: l.history.slice(0, 12), lastReport: l.lastReport, policyLevel: policyLevel(s, 'governance_reform') };
  }
  function getP0ActionState(s, id) {
    if (['integrity_declare', 'integrity_gift', 'integrity_audit', 'integrity_whistle', 'member_congress', 'league_company', 'union_talks', 'independent_discipline', 'local_fa_reform', 'alumni_support'].indexOf(id) < 0) {
      // 俱乐部/女足/裁判行动也可能带有前置或一次性条件
      if (id === 'club_license_audit' || id === 'club_finance_audit' || id === 'transfer_window_reform' || id === 'training_compensation') return { ok: true, reason: '' };
      if (id.indexOf('women_') === 0) return { ok: true, reason: '' };
      if (id.indexOf('referee_') === 0) return { ok: true, reason: '' };
      return { ok: true, reason: '' };
    }
    const l = ensureLawState(s);
    if (id === 'integrity_declare' && l.compliance.conflictDeclare) return { ok: false, reason: '利益冲突申报与亲属回避制度已经建立' };
    if (id === 'integrity_gift' && l.compliance.giftRegister) return { ok: false, reason: '礼品礼金登记与上交制度已经建立' };
    if (id === 'union_talks' && l.union.established && l.union.collectiveAgreement) return { ok: false, reason: '球员工会与集体协议已经建立' };
    if (id === 'independent_discipline' && l.discipline.independent && l.arbitration.independent) return { ok: false, reason: '独立纪律与仲裁委员会已经建立' };
    if (id === 'alumni_support' && s.alumni && s.alumni.program) return { ok: false, reason: '退役球员转型帮扶计划已经启动' };
    return { ok: true, reason: '' };
  }

  /* ---------- 退役球员第二职业与转型 ---------- */
  function ensureAlumniState(s) {
    if (!Array.isArray(s.retiredPlayers)) s.retiredPlayers = [];
    if (!s.alumni) s.alumni = { program: false, conversions: 0, lastReport: null };
    if (typeof s.alumni.program !== 'boolean') s.alumni.program = false;
    if (typeof s.alumni.conversions !== 'number') s.alumni.conversions = 0;
    s.retiredPlayers.forEach(function (rec) {
      if (rec && !rec.career) assignRetiredCareer(s, rec, rec, { migrate: true });
    });
    return s.alumni;
  }
  function alumniPickByWeight(weights, r) {
    const keys = Object.keys(weights);
    let total = 0; keys.forEach(function (k) { total += Math.max(0, weights[k]); });
    let x = r * total;
    for (let i = 0; i < keys.length; i++) { x -= Math.max(0, weights[keys[i]]); if (x <= 0) return keys[i]; }
    return keys[keys.length - 1];
  }
  function alumniChooseEnterprise(s, p, rec) {
    const items = s.enterprises && s.enterprises.items ? s.enterprises.items : {};
    const list = (D.ENTERPRISES || []).filter(function (e) { return items[e.id]; });
    if (!list.length) return null;
    const disc = p.discipline != null ? p.discipline : 60;
    list.sort(function (a, b) {
      const ia = items[a.id], ib = items[b.id];
      const sa = (ia.relation || 50) + (ia.willing || 50) * 0.5 + (a.sector === 'soe' && disc >= 60 ? 10 : 0);
      const sb = (ib.relation || 50) + (ib.willing || 50) * 0.5 + (b.sector === 'soe' && disc >= 60 ? 10 : 0);
      return sb - sa;
    });
    return list[0];
  }
  function alumniChooseAgency(s, p, rec) {
    const disc = p.discipline != null ? p.discipline : 60;
    const list = AGENCIES.slice();
    if (disc >= 58) list.sort(function (a, b) { return ((b.prof || 50) + (b.commercial || 50) * 0.4 + (b.shady ? -40 : 0)) - ((a.prof || 50) + (a.commercial || 50) * 0.4 + (a.shady ? -40 : 0)); });
    else list.sort(function (a, b) { return ((b.greed || 50) + (b.shady ? 15 : 0) + (b.entertainment ? 5 : 0)) - ((a.greed || 50) + (a.shady ? 15 : 0) + (a.entertainment ? 5 : 0)); });
    return list[0] || null;
  }
  function buildAlumniCareerRecord(s, p, rec, path) {
    const defs = D.RETIRE_CAREERS || {};
    const def = defs[path] || defs.influencer || { id: path, name: path, glyph: '退', color: '#666', soft: '#EEE', tone: 'neu', desc: '', impact: '' };
    const disc = p.discipline != null ? p.discipline : 60;
    const fame = p.fame != null ? p.fame : (rec.ovr >= 68 ? 38 : 16);
    const ovr = rec.ovr || p.ovr || 60;
    const c = { path: path, name: def.name, glyph: def.glyph, color: def.color, soft: def.soft, tone: def.tone, desc: def.desc, impact: def.impact, org: '', role: def.name, entityId: null, followers: 0, banned: false, assignedTurn: s.turn, year: 2026 + Math.floor(s.turn / 2), note: '' };
    if (path === 'fa_official') {
      const roles = ['技术部官员', '青训部专员', '国家队管理部官员', '纪律委员会成员', '会员协会联络官'];
      const program = !!(s.alumni && s.alumni.program);
      const faFactions = ['bureau', 'edu', 'local', 'media', 'players', 'grassroots'];
      const alignedPlayer = (disc >= 58 || program) && ((hashStr(String(rec.id || rec.name) + 'faction') % 100) < (program ? 78 : 58));
      const fid = alignedPlayer ? 'chairman' : faFactions[hashStr(String(rec.name) + 'faction2') % faFactions.length];
      c.factionId = fid;
      c.factionName = fid === 'chairman' ? '主席派（玩家阵营）' : ((D.FACTIONS && D.FACTIONS[fid]) ? D.FACTIONS[fid].name : fid);
      c.org = '中国足协'; c.role = roles[(hashStr(String(rec.id || rec.name)) + Math.floor(ovr)) % roles.length] + ' · ' + c.factionName;
      c.note = '进入' + c.org + '担任' + c.role + '，把球员时代的经验带入管理' + (fid === 'chairman' ? '；他公开站在主席改革派一边，成为你在足协内部的坚定支持者。' : '；他在足协内部归属于「' + c.factionName + '」，有自己的立场与人脉。');
    } else if (path === 'head_coach') {
      c.org = '主教练市场（青训梯队 / 国字号）'; c.role = '主教练'; c.note = '进入青训与国字号教练市场，主打「' + styleName(rec.style || 'possession') + '」，等待任命。';
    } else if (path === 'youth_coach') {
      c.org = '青训教练市场'; c.role = '青训教练'; c.note = '扎根梯队与青训学院，从基层教练做起，主打「' + styleName(rec.style || 'possession') + '」。';
    } else if (path === 'influencer') {
      const plat = ['抖音', 'B站', '视频号'][hashStr(rec.name + 'plat') % 3];
      c.org = plat + ' · 足球自媒体'; c.role = '足球网红 / 解说'; c.followers = Math.round(clamp(25 + fame * 4.5 + (ovr - 55) * 1.8, 18, 680));
      c.stance = disc >= 60 ? 'constructive' : 'critical';
      c.note = '转型' + plat + '足球解说与自媒体，粉丝约 ' + c.followers + ' 万。';
    } else if (path === 'mcn_ambassador') {
      const ents = (D.VICE_SOURCES && D.VICE_SOURCES.mcn && D.VICE_SOURCES.mcn.entities) || [];
      const ent = ents[hashStr(rec.name + 'mcn') % Math.max(1, ents.length)] || { id: 'mcn', name: '某 MCN 机构' };
      c.entityId = ent.id; c.org = ent.name + '（网红 / 直播机构）'; c.role = '网红 / 直播带货代言人';
      c.note = '签约' + ent.name + '，参与直播带货、综艺与商业代言。';
    } else if (path === 'gambling_ambassador') {
      c.org = '境外博彩平台'; c.role = '博彩平台代言人'; c.entityId = 'gambling_platform';
      c.note = '为境外博彩平台站台代言——误入歧途，后患无穷。';
    } else if (path === 'enterprise_rep') {
      const ent = alumniChooseEnterprise(s, p, rec);
      if (ent) { c.entityId = ent.id; c.org = ent.name + '（' + ((D.ENTERPRISE_SECTORS && D.ENTERPRISE_SECTORS[ent.sector] && D.ENTERPRISE_SECTORS[ent.sector].name) || ent.sector) + '）'; c.role = '企业代表 / 体育投资顾问'; c.note = '加入' + ent.name + '，负责体育投资、品牌合作或青训项目对接。'; }
      else { c.org = '体育企业'; c.role = '企业代表'; }
    } else if (path === 'agency_rep') {
      const ag = alumniChooseAgency(s, p, rec);
      if (ag) { c.entityId = ag.id; c.org = ag.name; c.role = '经纪人公司代表'; c.note = '加入' + ag.name + '，担任球员/教练代理或公司管理职务。'; }
      else { c.org = '经纪公司'; c.role = '经纪人公司代表'; }
    } else if (path === 'fixing_organizer') {
      c.org = '地下赌球盘口与假球链条'; c.role = '假球赌球组织者';
      c.note = '充当境外博彩庄家与地下掮客的中间人，用饭局、赞助与“顾问费”拉拢球员和裁判操纵比赛。';
    } else if (path === 'corrupt_broker') {
      c.org = '政商掮客网络'; c.role = '腐败掮客';
      c.note = '以“顾问费”“中介费”名义撮合企业围猎足协与地方官员，干预审批、赞助与人事安排。';
    } else if (path === 'laundering_host') {
      const ents = (D.VICE_SOURCES && D.VICE_SOURCES.entertainment && D.VICE_SOURCES.entertainment.entities) || [];
      const ent = ents[hashStr(rec.name + 'launder') % Math.max(1, ents.length)] || { id: 'ent', name: '某影视传媒公司' };
      c.entityId = ent.id; c.org = ent.name + '（影视 / 娱乐资本）'; c.role = '娱乐圈洗钱操盘手';
      c.note = '借影视投资、综艺制作与直播公司走账，为灰色资金与地下钱庄提供洗钱通道。';
    } else if (path === 'vice_party_organizer') {
      const ents = (D.VICE_SOURCES && D.VICE_SOURCES.nightlife && D.VICE_SOURCES.nightlife.entities) || [];
      const ent = ents[hashStr(rec.name + 'party') % Math.max(1, ents.length)] || { id: 'night', name: '某夜店品牌' };
      c.entityId = ent.id; c.org = ent.name + '（夜店 / 派对品牌）'; c.role = '色情派对组织者';
      c.note = '以“高端派对”“商务局”名义组织网红陪侍与色情派对，把年轻球员拖进夜生活泥潭。';
    } else if (path === 'doping_supplier') {
      c.org = '地下药贩与违禁药物渠道'; c.role = '违禁药物供应者';
      c.note = '向球员与教练兜售兴奋剂、违禁药物甚至毒品，用“恢复快、查不出”的话术带坏球员。';
    }
    return c;
  }
  function alumniAddCoachCandidate(s, p, rec, path) {
    if (!s.youth) return;
    ensureCoachMarket(s);
    const cid = 'c_alum_' + (rec.id || p.id || rec.name);
    if (s.youth.coachMarket.some(function (c) { return c.coachId === cid; })) return;
    const disc = p.discipline != null ? p.discipline : 60;
    const fame = p.fame != null ? p.fame : 25;
    const ovr = rec.ovr || p.ovr || 60;
    const style = TACTICS[rec.style] ? rec.style : 'possession';
    const sec = TACTIC_ORDER.filter(function (k) { return k !== style; })[0];
    const cand = {
      id: cid, name: rec.name, age: Math.min(62, (rec.age || 34) + 1), origin: path === 'head_coach' ? '退役名宿 · 主教练' : '退役名宿 · 青训教练',
      style: style, secondaryStyle: sec,
      attrs: {
        tactical: clamp(Math.round(42 + ovr * 0.26 + disc * 0.08 + (path === 'head_coach' ? 4 : 0)), 38, 88),
        youthDev: clamp(Math.round(44 + (path === 'youth_coach' ? 10 : 4) + (p.potential ? (p.potential - 55) * 0.18 : 0) + disc * 0.10), 38, 90),
        communication: clamp(Math.round(42 + fame * 0.16 + disc * 0.12), 38, 90),
        fitness: clamp(Math.round(40 + (ovr - 50) * 0.25), 34, 86),
        gk: rec.pos === '门将' ? clamp(Math.round(48 + ovr * 0.25), 42, 86) : 38
      },
      fee: round2(0.45 + Math.max(0, ovr - 50) * 0.035 + (path === 'head_coach' ? 0.25 : 0)),
      wage: round3(0.18 + Math.max(0, ovr - 50) * 0.012),
      isAlumniCoach: true, alumniPath: path,
      note: '退役名宿转型教练，球员时代主打「' + styleName(style) + '」，自律 ' + Math.round(disc) + '，粉丝热度 ' + Math.round(fame) + '；自带更衣室威望与球员视角，是青训与国字号教练市场的特色人选。'
    };
    s.youth.coachMarket.push(coachFromCandidate(cand, false));
    if (path === 'head_coach' && s.national) {
      ensureNationalCoaches(s);
      if (!s.national.coachMarket.some(function (c) { return c.coachId === cid; })) {
        const nc = coachFromCandidate(Object.assign({}, cand, { marketSource: 'alumni', fromClub: '退役名宿', isAlumniCoach: true }), false);
        s.national.coachMarket.push(nc);
      }
    }
  }
  function alumniAddInfluencer(s, p, rec) {
    ensureInfluencers(s);
    const data = s.influencers;
    if (!Array.isArray(data.dynamic)) data.dynamic = [];
    const iid = 'inf_alum_' + (rec.id || rec.name);
    if (data.dynamic.some(function (x) { return x.id === iid; })) return;
    const c = rec.career || {};
    const palette = [['#1F6B52', '#E7F1EB'], ['#255C8A', '#E7EFF6'], ['#9A3B2F', '#F6E8E4'], ['#8A3D70', '#F5E7EF'], ['#A8792B', '#F5EEDF']];
    const col = palette[hashStr(rec.name) % palette.length];
    const inf = { id: iid, name: rec.name, short: String(rec.name).slice(0, 2), platform: (c.org || '').split(' · ')[0] || '抖音', followers: c.followers || 60, type: '退役名宿', glyph: String(rec.name).slice(0, 1), color: col[0], soft: col[1], stance: c.stance || 'constructive', desc: '退役球员转型足球网红/解说：' + (rec.club || '') + '名宿，球员时代能力 ' + Math.round(rec.ovr || 60) + '。' };
    data.dynamic.push(inf);
    data.dynamic = data.dynamic.slice(-12);
    try {
      const post = makeInfluencerPost(s, inf, '退役之后换了个身份，继续在场边看中国足球。' + (c.stance === 'critical' ? '有些话，还是得有人当面说。' : '希望这批孩子能比我们踢得更好。'), c.stance === 'critical' ? 'neu' : 'pos', '退役');
      if (post) postToNews(s, post, '退役');
    } catch (e) { /* 忽略帖子生成异常 */ }
  }
  function applyAlumniIntegration(s, p, rec, opts) {
    opts = opts || {};
    if (opts.migrate) return;
    const c = rec.career; if (!c) return;
    const path = c.path;
    if (path === 'head_coach' || path === 'youth_coach') {
      alumniAddCoachCandidate(s, p, rec, path);
    } else if (path === 'influencer') {
      alumniAddInfluencer(s, p, rec);
    } else if (path === 'enterprise_rep') {
      if (c.entityId && s.enterprises && s.enterprises.items && s.enterprises.items[c.entityId]) {
        const it = s.enterprises.items[c.entityId];
        it.relation = clamp(round1((it.relation || 50) + 4), 0, 100);
        it.willing = clamp(round1((it.willing || 50) + 3), 8, 96);
        it.loyalty = clamp(round1((it.loyalty || 50) + 3), 0, 100);
      }
    } else if (path === 'mcn_ambassador') {
      applyRawEffects(s, { commercial: 0.35, mediaSelf: -0.35, fanTrust: -0.2 });
    } else if (path === 'gambling_ambassador') {
      applyRawEffects(s, { commercial: 0.3, mediaSelf: -0.7, fanTrust: -0.5, integrity: -0.35 });
    } else if (path === 'agency_rep') {
      const ag = c.entityId ? AGENCIES.filter(function (a) { return a.id === c.entityId; })[0] : null;
      const agentsState = ensureAgentsState(s);
      const repLocal = !!(ag && !ag.shady && (ag.prof || 0) >= 55 && !(p.discipline != null && p.discipline < 52));
      const repId = 'rep_' + (rec.id || rec.name);
      if (!agentsState.alumniReps.some(function (x) { return x && x.id === repId; })) {
        agentsState.alumniReps.push({
          id: repId, name: rec.name, agencyId: ag ? ag.id : null, agencyName: ag ? ag.name : '经纪公司',
          role: c.role || '经纪人', local: repLocal, signedTurn: s.turn, signedYear: 2026 + Math.floor((s.turn || 0) / 2)
        });
      }
      if (s.agents && Array.isArray(s.agents.history)) {
        s.agents.history.unshift({ turn: s.turn, quarter: s.quarter || 0, text: '退役名宿' + rec.name + '加入' + (ag ? ag.name : '经纪公司') + '，担任' + c.role, tone: ag && ag.shady ? 'neg' : 'pos' });
        if (s.agents.history.length > 20) s.agents.history.length = 20;
      }
      if (ag && (ag.shady || (p.discipline != null && p.discipline < 52))) applyRawEffects(s, { integrity: -0.3, mediaSelf: -0.25, commercial: 0.25 });
      else applyRawEffects(s, { commercial: 0.2, players: 0.35, integrity: 0.1 });
    } else if (path === 'fa_official') {
      if (c.factionId === 'chairman') {
        s.political = clamp(round1((s.political || 0) + 0.4), 0, 100);
        applyRawEffects(s, { players: 0.35, fanTrust: 0.15 });
      } else if (c.factionId && s.factions && typeof s.factions[c.factionId] === 'number') {
        s.factions[c.factionId] = clamp(round1(s.factions[c.factionId] + 0.6), 0, 100);
      }
    } else if (path === 'fixing_organizer') {
      applyRawEffects(s, { integrity: -0.8, leagueHealth: -0.7, fanTrust: -0.45, mediaSelf: -0.3, players: -0.2 });
      if (!s.flags) s.flags = {};
      s.flags.alumniBettingRing = true;
    } else if (path === 'corrupt_broker') {
      applyRawEffects(s, { integrity: -0.65, mediaSelf: -0.25, capital: 0.15 });
      s.risk = clamp(round1((s.risk || 0) + 1.5), 0, 100);
    } else if (path === 'laundering_host') {
      applyRawEffects(s, { commercial: 0.35, integrity: -0.7, mediaSelf: -0.45, fanTrust: -0.3 });
    } else if (path === 'vice_party_organizer') {
      applyRawEffects(s, { integrity: -0.65, players: -0.45, fanTrust: -0.5, mediaSelf: -0.35 });
    } else if (path === 'doping_supplier') {
      applyRawEffects(s, { integrity: -0.75, players: -0.5, fanTrust: -0.45, mediaOfficial: -0.2 });
      if (!s.flags) s.flags = {};
      s.flags.alumniDopingRing = true;
    }
  }
  function assignRetiredCareer(s, p, rec, opts) {
    opts = opts || {};
    if (!s.alumni) s.alumni = { program: false, conversions: 0, lastReport: null };
    if (!D.RETIRE_CAREERS) return null;
    const disc = p.discipline != null ? p.discipline : 60;
    const fame = p.fame != null ? p.fame : (rec.ovr >= 68 ? 38 : 16);
    const ovr = rec.ovr || p.ovr || 60;
    const age = rec.age || p.age || 34;
    const program = !!s.alumni.program;
    let agent = null;
    if (p.agentId) agent = AGENCY_MAP[p.agentId] || null;
    const law = s.law ? ensureLawState(s) : null;
    const anti = policyLevel(s, 'anti_corruption');
    const adState = s.antidoping || {};
    const progMul = program ? 0.2 : 1;
    const lawMul = (law && law.compliance && law.compliance.score >= 55) ? 0.4 : 1;
    const antiMul = anti >= 2 ? 0.45 : 1;
    const adMul = adState.program ? 0.45 : 1;
    const discFactor = disc < 50 ? 1.7 : disc < 58 ? 1 : 0.25;
    const w = {
      fa_official: 6 + (disc >= 62 ? 7 : 0) + (ovr >= 68 ? 6 : 0) + (fame >= 45 ? 4 : 0) + (p.status === '留洋' ? 3 : 0) + (program ? 5 : 0),
      head_coach: 8 + (ovr >= 70 ? 7 : 0) + (disc >= 58 ? 5 : 0) + (age <= 38 ? 4 : 0) + (program ? 3 : 0),
      youth_coach: 12 + (disc >= 58 ? 6 : 0) + (ovr < 72 ? 4 : 0) + (program ? 9 : 0) + (policyLevel(s, 'coach_pipeline') >= 1 ? 3 : 0),
      influencer: 7 + (fame >= 30 ? 7 : 0) + (ovr >= 68 ? 4 : 0) + (disc < 55 ? 4 : 0) + (program ? 2 : 0),
      mcn_ambassador: 2 + (fame >= 35 ? 5 : 0) + (disc < 55 ? 8 : 0) + (program ? -0.6 : 2),
      gambling_ambassador: Math.max(0.8, 1 + (disc < 50 ? 10 : disc < 60 ? 4 : 0) + (fame >= 35 ? 3 : 0) - (law && law.compliance.score >= 55 ? 3 : 0) - anti * 1.5 - (program ? 3 : 0)),
      enterprise_rep: 7 + (fame >= 35 ? 5 : 0) + (disc >= 55 ? 4 : 0) + (agent ? 2 : 0) + (s.metrics && s.metrics.commercial >= 50 ? 3 : 0),
      agency_rep: 8 + (p.agentId ? 6 : 0) + (disc < 55 ? 4 : 0) + (fame >= 30 ? 3 : 0) + (agent && agent.shady && disc < 55 ? 4 : 0) + (program ? -0.5 : 0),
      fixing_organizer: Math.max(0.2, 3.6 * discFactor * progMul * lawMul * antiMul + (fame >= 35 ? 0.8 : 0) + (agent && agent.shady ? 1.2 : 0)),
      corrupt_broker: Math.max(0.2, 2.8 * discFactor * progMul * lawMul * (anti >= 1 ? 0.6 : 1) + (fame >= 40 ? 0.5 : 0)),
      laundering_host: Math.max(0.2, 2.6 * discFactor * progMul * lawMul + (agent && (agent.entertainment || agent.shady) ? 1.3 : 0) + (fame >= 35 ? 0.6 : 0)),
      vice_party_organizer: Math.max(0.2, 2.9 * discFactor * progMul * lawMul + (fame >= 32 ? 0.8 : 0)),
      doping_supplier: Math.max(0.2, 2.4 * (disc < 48 ? 1.8 : disc < 58 ? 0.9 : 0.2) * progMul * adMul * (adState.education ? 0.6 : 1) + (agent && agent.shady ? 0.8 : 0))
    };
    if (rec.reason === 'injury') { w.youth_coach += 3; w.fa_official += 2; w.head_coach = Math.max(2, w.head_coach - 2); }
    if (program) { w.gambling_ambassador *= 0.3; w.mcn_ambassador *= 0.65; }
    const path = (opts && opts.forcePath && D.RETIRE_CAREERS && D.RETIRE_CAREERS[opts.forcePath]) ? opts.forcePath : alumniPickByWeight(w, nextRand(s));
    const career = buildAlumniCareerRecord(s, p, rec, path);
    rec.career = career;
    if (opts.migrate) return career;
    applyAlumniIntegration(s, p, rec, opts);
    const orgTxt = career.org ? '（' + career.org + '）' : '';
    const toneNews = career.tone === 'neg' ? 'neg' : career.tone === 'warn' ? 'neu' : 'pos';
    let title = '退役名宿' + rec.name + '转型' + career.name + orgTxt;
    const illegalPath = ['fixing_organizer', 'corrupt_broker', 'laundering_host', 'vice_party_organizer', 'doping_supplier'].indexOf(path) >= 0;
    if (path === 'gambling_ambassador') title = '退役名宿' + rec.name + '代言境外博彩平台，引发舆论批评';
    else if (path === 'mcn_ambassador') title = '退役名宿' + rec.name + '签约 MCN，转型直播带货与商业代言';
    else if (path === 'fa_official') title = '退役名宿' + rec.name + '进入中国足协，担任' + career.role;
    else if (path === 'head_coach' || path === 'youth_coach') title = '退役名宿' + rec.name + '转型' + career.name + '，进入教练市场';
    else if (path === 'enterprise_rep') title = '退役名宿' + rec.name + '加盟' + (career.org || '企业') + '，担任企业代表';
    else if (path === 'agency_rep') title = '退役名宿' + rec.name + '加入' + (career.org || '经纪公司') + '，转型经纪人';
    else if (path === 'fixing_organizer') title = '退役名宿' + rec.name + '被曝沦为赌球庄家：拉拢球员裁判操纵比赛';
    else if (path === 'corrupt_broker') title = '退役名宿' + rec.name + '充当政商掮客：替企业围猎足协官员';
    else if (path === 'laundering_host') title = '退役名宿' + rec.name + '涉足娱乐圈洗钱：借影视与直播公司走账';
    else if (path === 'vice_party_organizer') title = '退役名宿' + rec.name + '组织网红陪侍派对：带坏年轻球员';
    else if (path === 'doping_supplier') title = '退役名宿' + rec.name + '向球员兜售违禁药物：反兴奋剂红线被踩破';
    const illegalSummary = ' 这些行为已触碰法律与足球底线：赌球假球、洗钱、色情派对与违禁药物/毒品不仅毁掉个人，更在带坏下一代球员；专案收网后将被依法追责、终身禁足。';
    addNews(s, { source: illegalPath ? 'pro' : (path === 'gambling_ambassador' ? 'pro' : 'official'), title: title, summary: career.note + (path === 'gambling_ambassador' ? ' 博彩代言不仅损害球员个人形象，也与中国足球反赌扫黑的底线背道而驰，若合规收紧还可能被调查、叫停代言并追责。' : '') + (illegalPath ? illegalSummary : ''), tone: toneNews, tag: '退役' });
    return career;
  }
  function convertAlumniCareer(s, rec, newPath) {
    if (!rec || !rec.career) return null;
    const p = { discipline: 62, fame: rec.career.path === 'gambling_ambassador' ? 35 : 25, ovr: rec.ovr, potential: rec.potential, pos: rec.pos, style: rec.style, status: rec.status };
    const career = buildAlumniCareerRecord(s, p, rec, newPath);
    rec.career = career;
    if (rec.career.convertedFrom) delete rec.career.convertedFrom;
    career.convertedFrom = true;
    applyAlumniIntegration(s, p, rec, {});
    return career;
  }
  function updateAlumniAtEndTurn(s, isHalfEnd) {
    const al = ensureAlumniState(s);
    if (!isHalfEnd) return null;
    const yearEnd = s.half === 1;
    const counts = {};
    Object.keys(D.RETIRE_CAREERS || {}).forEach(function (k) { counts[k] = 0; });
    const warnings = [];
    let gamblingN = 0, mcnN = 0, enterpriseN = 0, agencyGood = 0, agencyBad = 0, officialsN = 0, conversions = 0;
    let fixingN = 0, brokerN = 0, launderN = 0, partyN = 0, dopingN = 0, playerFactionN = 0, otherFactionN = 0, crackedN = 0;
    let coachLegends = 0;
    s.retiredPlayers.forEach(function (rec) {
      const c = rec.career; if (!c) return;
      counts[c.path] = (counts[c.path] || 0) + 1;
      if (c.path === 'gambling_ambassador' && !c.banned) gamblingN++;
      if (c.path === 'mcn_ambassador') mcnN++;
      if (c.path === 'enterprise_rep') enterpriseN++;
      if ((c.path === 'head_coach' || c.path === 'youth_coach') && !c.banned) coachLegends++;
      if (c.path === 'agency_rep') { const ag = c.entityId ? AGENCIES.filter(function (a) { return a.id === c.entityId; })[0] : null; if (ag && ag.shady) agencyBad++; else agencyGood++; }
      if (c.path === 'fa_official') {
        officialsN++;
        if (!c.banned) { if (c.factionId === 'chairman') playerFactionN++; else otherFactionN++; }
      }
      if (c.path === 'fixing_organizer' && !c.banned) fixingN++;
      if (c.path === 'corrupt_broker' && !c.banned) brokerN++;
      if (c.path === 'laundering_host' && !c.banned) launderN++;
      if (c.path === 'vice_party_organizer' && !c.banned) partyN++;
      if (c.path === 'doping_supplier' && !c.banned) dopingN++;
    });
    const firstBadName = function (paths) {
      const rec = s.retiredPlayers.filter(function (x) { return x.career && paths.indexOf(x.career.path) >= 0 && !x.career.banned; })[0];
      return rec ? rec.name : '某退役名宿';
    };
    const banBad = function (paths, reason) {
      let n = 0;
      s.retiredPlayers.forEach(function (rec) {
        if (rec.career && paths.indexOf(rec.career.path) >= 0 && !rec.career.banned) {
          rec.career.banned = true; rec.career.bannedTurn = s.turn; rec.career.bannedReason = reason; n++;
        }
      });
      return n;
    };
    if (yearEnd) {
      if (officialsN > 0) applyRawEffects(s, { integrity: round2(Math.min(0.35, officialsN * 0.04)), youthQuality: round2(Math.min(0.25, officialsN * 0.03)), coachQuality: round2(Math.min(0.2, officialsN * 0.025)) });
      if (playerFactionN > 0) s.political = clamp(round1((s.political || 0) + Math.min(0.4, 0.12 * playerFactionN)), 0, 100);
      if (otherFactionN > 0) {
        s.retiredPlayers.forEach(function (rec) {
          const c = rec.career;
          if (c && c.path === 'fa_official' && !c.banned && c.factionId && c.factionId !== 'chairman' && s.factions && typeof s.factions[c.factionId] === 'number') {
            s.factions[c.factionId] = clamp(round1(s.factions[c.factionId] + 0.25), 0, 100);
          }
        });
      }
      if (enterpriseN > 0) {
        s.retiredPlayers.forEach(function (rec) { const c = rec.career; if (!c || c.path !== 'enterprise_rep' || !c.entityId) return; const it = s.enterprises && s.enterprises.items ? s.enterprises.items[c.entityId] : null; if (it) { it.relation = clamp(round1((it.relation || 50) + 0.5), 0, 100); it.willing = clamp(round1((it.willing || 50) + 0.4), 8, 96); } });
      }
      // 退役名宿教练（主教练/青训教练）：在梯队、青训学院与教练市场持续发光，每年提升教练水平与青训质量
      if (coachLegends > 0) {
        applyRawEffects(s, { coachQuality: round2(Math.min(0.28, coachLegends * 0.05)), youthQuality: round2(Math.min(0.22, coachLegends * 0.04)) });
      }
      if (agencyGood + agencyBad > 0) {
        if (agencyGood > agencyBad) applyRawEffects(s, { commercial: round2(Math.min(0.2, agencyGood * 0.05)), integrity: 0.1, youthQuality: round2(Math.min(0.12, agencyGood * 0.03)), players: round2(Math.min(0.15, agencyGood * 0.04)) });
        else applyRawEffects(s, { mediaSelf: round2(-Math.min(0.3, agencyBad * 0.08)), integrity: round2(-Math.min(0.25, agencyBad * 0.06)), commercial: 0.1, youthQuality: round2(-Math.min(0.08, agencyBad * 0.02)) });
      }
      if (mcnN > 0) {
        applyRawEffects(s, { commercial: round2(Math.min(0.4, mcnN * 0.08)), mediaSelf: round2(-Math.min(0.35, mcnN * 0.07)), fanTrust: round2(-Math.min(0.25, mcnN * 0.05)) });
      }
      if (gamblingN > 0) {
        applyRawEffects(s, { mediaSelf: round2(-Math.min(1.0, 0.45 + gamblingN * 0.12)), fanTrust: round2(-Math.min(0.9, 0.35 + gamblingN * 0.10)), integrity: round2(-Math.min(0.8, 0.3 + gamblingN * 0.08)), commercial: round2(Math.min(0.3, gamblingN * 0.08)) });
        warnings.push('退役名宿博彩代言：' + gamblingN + ' 名退役球员为境外博彩平台站台，持续损害清廉指数与球迷信任');
        const law = ensureLawState(s);
        if ((law.compliance.score >= 55 || policyLevel(s, 'anti_corruption') >= 2) && chance(s, 0.4)) {
          const target = s.retiredPlayers.filter(function (rec) { return rec.career && rec.career.path === 'gambling_ambassador' && !rec.career.banned; })[0];
          if (target) {
            target.career.banned = true;
            applyRawEffects(s, { integrity: 0.3, mediaSelf: 0.3, fanTrust: 0.25 });
            addNews(s, { source: 'official', title: '退役名宿' + target.name + '博彩代言被叫停：涉嫌违规代言被调查', summary: '在反赌扫黑与合规审查收紧后，退役球员' + target.name + '为境外博彩平台代言的合作被叫停，相关部门对其代言合同与资金来源展开调查。', tone: 'pos', tag: '退役' });
          }
        }
      }
      if (gamblingN > 0 && !chance(s, 0.5)) addNews(s, { source: 'self', title: '退役名宿代言博彩平台引争议：球迷呼吁“别把下一代理进赌局”', summary: '多名退役球员出现在境外博彩平台广告中，球迷与媒体批评其“把下一代球员往赌局里带”，呼吁足协加强退役球员职业引导。', tone: 'neg', tag: '退役' });
      // 违法失范路径：假球赌球、腐败掮客、娱乐圈洗钱、色情派对、违禁药物/毒品
      const lawNow = ensureLawState(s);
      const compliance = (lawNow.compliance && lawNow.compliance.score) || 0;
      const adNow = s.antidoping || {};
      const enforce = compliance >= 55 || policyLevel(s, 'anti_corruption') >= 2;
      if (fixingN > 0) {
        applyRawEffects(s, { integrity: round2(-Math.min(1.3, 0.45 + fixingN * 0.15)), leagueHealth: round2(-Math.min(1.2, 0.4 + fixingN * 0.15)), fanTrust: round2(-Math.min(1.0, 0.35 + fixingN * 0.12)), mediaSelf: round2(-Math.min(0.8, 0.3 + fixingN * 0.08)) });
        if ((enforce || policyLevel(s, 'referee_reform') >= 2) && chance(s, 0.45 + Math.min(0.25, compliance / 400))) {
          const nm = firstBadName(['fixing_organizer']); const n = banBad(['fixing_organizer'], '专案查处'); crackedN += n;
          applyRawEffects(s, { integrity: 1.2, leagueHealth: 0.9, fanTrust: 0.8, mediaSelf: 0.6 });
          addNews(s, { source: 'official', title: '公安专案收网：退役名宿' + nm + '等' + n + '人因组织假球赌球被采取强制措施', summary: '足协纪检配合公安对假球赌球链条收网，退役球员' + nm + '等人涉嫌操纵比赛、开设赌球盘口被采取强制措施，相关假球线索倒查多个赛季，涉事俱乐部与球员将被追加纪律处罚。', tone: 'pos', tag: '退役' });
        } else if (chance(s, 0.65)) {
          const nm = firstBadName(['fixing_organizer']);
          addNews(s, { source: 'self', title: '退役名宿' + nm + '被曝与地下庄家往来：假球疑云笼罩联赛', summary: '调查报道称，退役球员' + nm + '频繁出入境外博彩平台与地下盘口，并牵线球员、裁判“配合比赛”。足协尚未表态，球迷与俱乐部要求彻查。', tone: 'neg', tag: '退役' });
        }
        warnings.push('退役名宿涉假球赌球：' + fixingN + ' 人仍在组织或参与操纵比赛');
      }
      if (brokerN > 0) {
        applyRawEffects(s, { integrity: round2(-Math.min(1.1, 0.35 + brokerN * 0.14)), political: round2(-Math.min(0.3, brokerN * 0.06)), mediaSelf: round2(-Math.min(0.7, 0.25 + brokerN * 0.07)) });
        if (enforce && chance(s, 0.4 + Math.min(0.25, compliance / 400))) {
          const nm = firstBadName(['corrupt_broker']); const n = banBad(['corrupt_broker'], '专案查处'); crackedN += n;
          applyRawEffects(s, { integrity: 1.0, political: 0.3, mediaSelf: 0.5 });
          addNews(s, { source: 'official', title: '政商掮客案收网：退役名宿' + nm + '等' + n + '人涉嫌介绍贿赂被移送', summary: '纪检监察与公安联合通报，退役球员' + nm + '长期以“顾问费”“中介费”名义替企业牵线围猎足协官员，涉嫌介绍贿赂被移送审查起诉。', tone: 'pos', tag: '退役' });
        } else if (chance(s, 0.55)) {
          const nm = firstBadName(['corrupt_broker']);
          addNews(s, { source: 'pro', title: '退役名宿' + nm + '被曝充当政商掮客：饭局牵线审批与赞助', summary: '知情人士称，退役球员' + nm + '经常组局撮合企业与足协官员，以“顾问费”名义收取中介费用，外界质疑足协审批与赞助决策被围猎。', tone: 'neg', tag: '退役' });
        }
        warnings.push('退役名宿充当腐败掮客：' + brokerN + ' 人撮合企业围猎与利益输送');
      }
      if (launderN > 0) {
        applyRawEffects(s, { commercial: round2(Math.min(0.25, 0.08 * launderN)), integrity: round2(-Math.min(1.1, 0.4 + launderN * 0.14)), mediaSelf: round2(-Math.min(0.8, 0.3 + launderN * 0.08)), fanTrust: round2(-Math.min(0.6, 0.2 + launderN * 0.06)) });
        if ((compliance >= 60 || policyLevel(s, 'anti_corruption') >= 2) && chance(s, 0.45 + Math.min(0.2, compliance / 500))) {
          const nm = firstBadName(['laundering_host']); const n = banBad(['laundering_host'], '联合查处'); crackedN += n;
          applyRawEffects(s, { integrity: 1.2, mediaSelf: 0.7, fanTrust: 0.5 });
          addNews(s, { source: 'official', title: '税务与公安联合查处娱乐资本洗钱案：退役名宿' + nm + '等' + n + '人涉案', summary: '税务、公安与金融监管部门联合通报，某影视与直播公司通过虚假投资、刷量合同为灰色资金洗钱，退役球员' + nm + '等涉案人员被采取强制措施，相关资金被冻结追缴。', tone: 'pos', tag: '退役' });
        } else if (chance(s, 0.55)) {
          const nm = firstBadName(['laundering_host']);
          addNews(s, { source: 'self', title: '退役名宿' + nm + '被曝借娱乐圈洗钱：影视与直播公司成通道', summary: '调查报道称，退役球员' + nm + '入股影视与直播公司，通过虚假投资与天价代言为灰色资金走账，部分资金流向与足协合作项目存在交集。', tone: 'neg', tag: '退役' });
        }
        warnings.push('退役名宿涉娱乐圈洗钱：' + launderN + ' 人借影视/直播公司走账');
      }
      if (partyN > 0) {
        applyRawEffects(s, { integrity: round2(-Math.min(1.2, 0.4 + partyN * 0.15)), players: round2(-Math.min(0.8, 0.3 + partyN * 0.1)), fanTrust: round2(-Math.min(0.9, 0.35 + partyN * 0.1)), mediaSelf: round2(-Math.min(0.8, 0.3 + partyN * 0.08)) });
        if ((compliance >= 55 || policyLevel(s, 'youth_protection') >= 1) && chance(s, 0.45 + Math.min(0.2, compliance / 500))) {
          const nm = firstBadName(['vice_party_organizer']); const n = banBad(['vice_party_organizer'], '公安查处'); crackedN += n;
          applyRawEffects(s, { integrity: 1.1, players: 0.7, fanTrust: 0.8, mediaSelf: 0.7 });
          addNews(s, { source: 'official', title: '公安突击夜店：退役名宿' + nm + '等' + n + '人组织色情派对、带坏年轻球员被查处', summary: '公安对涉事会所与派对组织者采取行动，退役球员' + nm + '等因组织陪侍与色情派对被依法行政拘留并移交进一步调查，多名被带坏的年轻球员进入保护性教育程序。', tone: 'pos', tag: '退役' });
        } else if (chance(s, 0.55)) {
          const nm = firstBadName(['vice_party_organizer']);
          addNews(s, { source: 'self', title: '退役名宿' + nm + '被曝组织“网红派对”：年轻球员被带进夜店', summary: '暗访报道称，退役球员' + nm + '以“商务局”名义组织网红陪侍派对，多名年轻球员被带去喝酒、玩通宵并被拍下视频，家长与青训教练愤怒不已。', tone: 'neg', tag: '退役' });
        }
        warnings.push('退役名宿组织色情派对：' + partyN + ' 人正在带坏年轻球员');
      }
      if (dopingN > 0) {
        applyRawEffects(s, { integrity: round2(-Math.min(1.2, 0.4 + dopingN * 0.15)), players: round2(-Math.min(0.8, 0.3 + dopingN * 0.1)), fanTrust: round2(-Math.min(0.8, 0.3 + dopingN * 0.1)), mediaOfficial: round2(-Math.min(0.4, dopingN * 0.08)) });
        if ((adNow.program || policyLevel(s, 'youth_protection') >= 1) && chance(s, 0.45 + Math.min(0.2, compliance / 500))) {
          const nm = firstBadName(['doping_supplier']); const n = banBad(['doping_supplier'], '禁毒联合查处'); crackedN += n;
          applyRawEffects(s, { integrity: 1.2, players: 0.7, fanTrust: 0.7, mediaSelf: 0.6 });
          addNews(s, { source: 'official', title: '禁毒与反兴奋剂联合行动：退役名宿' + nm + '等' + n + '人向球员提供违禁药物被查', summary: '公安禁毒部门与反兴奋剂机构联合行动，查获一批兴奋剂与违禁药物，退役球员' + nm + '等涉嫌向年轻球员兜售违禁药物甚至毒品被采取强制措施，涉案球员接受检测与教育。', tone: 'pos', tag: '退役' });
        } else if (chance(s, 0.55)) {
          const nm = firstBadName(['doping_supplier']);
          addNews(s, { source: 'self', title: '退役名宿' + nm + '被曝向球员提供违禁药物：反兴奋剂防线告急', summary: '多名球员向媒体透露，退役球员' + nm + '以“恢复针”“进口营养剂”名义兜售违禁药物甚至毒品，有人已出现成瘾症状。反兴奋剂机构呼吁彻查地下渠道。', tone: 'neg', tag: '退役' });
        }
        warnings.push('退役名宿供应违禁药物：' + dopingN + ' 人正在向球员兜售兴奋剂/毒品');
      }
      // 转型帮扶：把误入博彩/灰色代言甚至违法失范的退役球员拉回正轨
      if (al.program) {
        const negs = s.retiredPlayers.filter(function (rec) {
          const c = rec.career; if (!c || c.banned) return false;
          return ['gambling_ambassador', 'mcn_ambassador', 'fixing_organizer', 'corrupt_broker', 'laundering_host', 'vice_party_organizer', 'doping_supplier'].indexOf(c.path) >= 0;
        });
        if (negs.length && chance(s, 0.45)) {
          const rec = negs[0];
          const oldLabel = rec.career.name;
          const newPath = alumniPickByWeight({ youth_coach: 4, influencer: 3, enterprise_rep: 2, fa_official: 1, head_coach: 1 }, nextRand(s));
          convertAlumniCareer(s, rec, newPath);
          al.conversions = (al.conversions || 0) + 1; conversions++;
          applyRawEffects(s, { fanTrust: 0.4, mediaSelf: 0.3, integrity: 0.2 });
          addNews(s, { source: 'official', title: '退役球员转型帮扶见效：' + rec.name + '告别' + oldLabel + '，转型' + rec.career.name, summary: '在足协退役球员转型帮扶计划的辅导与推荐下，' + rec.name + '结束了此前的' + oldLabel + '合作，回归' + rec.career.name + '岗位，继续为中国足球贡献力量。', tone: 'pos', tag: '退役' });
        }
      }
      refreshLawState(s);
    }
    const rep = { counts: counts, gambling: gamblingN, mcn: mcnN, officials: officialsN, playerFaction: playerFactionN, otherFaction: otherFactionN, conversions: conversions, warnings: warnings, program: !!al.program, fixing: fixingN, broker: brokerN, laundering: launderN, party: partyN, doping: dopingN, cracked: crackedN, coachLegends: coachLegends, agencyGood: agencyGood, agencyBad: agencyBad };
    al.lastReport = rep;
    return rep;
  }
  function getAlumniOverview(s) {
    const al = ensureAlumniState(s);
    const list = (s.retiredPlayers || []).map(function (rec) { return Object.assign({}, rec, { career: rec.career || null }); });
    const counts = {};
    Object.keys(D.RETIRE_CAREERS || {}).forEach(function (k) { counts[k] = 0; });
    list.forEach(function (rec) { if (rec.career) counts[rec.career.path] = (counts[rec.career.path] || 0) + 1; });
    const officials = list.filter(function (rec) { return rec.career && rec.career.path === 'fa_official' && !rec.career.banned; }).map(function (rec) {
      return { id: rec.id, name: rec.name, age: rec.age, role: rec.career.role || '足协成员', factionId: rec.career.factionId || null, factionName: rec.career.factionName || '', org: rec.career.org || '中国足协', note: rec.career.note || '' };
    });
    const coaches = list.filter(function (rec) { return rec.career && (rec.career.path === 'head_coach' || rec.career.path === 'youth_coach') && !rec.career.banned; }).map(function (rec) {
      return { id: rec.id, name: rec.name, path: rec.career.path, careerName: rec.career.name || '教练', org: rec.career.org || '教练市场', note: rec.career.note || '' };
    });
    const agencyReps = list.filter(function (rec) { return rec.career && rec.career.path === 'agency_rep' && !rec.career.banned; }).map(function (rec) {
      return { id: rec.id, name: rec.name, org: rec.career.org || '经纪公司', role: rec.career.role || '经纪人公司代表' };
    });
    return { list: list, counts: counts, total: list.length, program: !!al.program, conversions: al.conversions || 0, defs: D.RETIRE_CAREERS || {}, lastReport: al.lastReport, officials: officials, coaches: coaches, agencyReps: agencyReps };
  }
  function runAlumniAction(s) {
    ensureAlumniState(s);
    s.alumni.program = true;
    addNews(s, { source: 'official', title: '足协启动退役球员转型帮扶计划：教练培训、足协实习与职业规划', summary: '足协联合教练学院、俱乐部与高校，为退役球员提供教练执照培训、足协与俱乐部实习、媒体与职业规划课程，帮助他们走上教练、管理、青训、解说、企业与正规经纪岗位，远离赌球与灰色行业。', tone: 'pos', tag: '退役' });
    return '退役球员转型帮扶计划启动：未来退役球员更可能进入足协、教练、青训、解说、企业与正规经纪岗位，误入博彩/灰色代言的比例下降';
  }
  function runP0Action(s, actionId) {
    if (['club_license_audit', 'club_finance_audit', 'transfer_window_reform', 'training_compensation'].indexOf(actionId) >= 0) {
      const msg = runClubFinanceAction(s, actionId);
      refreshLawState(s);
      return msg;
    }
    if (actionId.indexOf('women_') === 0) return runWomenAction(s, actionId);
    if (actionId.indexOf('referee_') === 0) return runRefereeAction(s, actionId);
    if (actionId.indexOf('integrity_') === 0 || ['member_congress', 'league_company', 'union_talks', 'independent_discipline', 'local_fa_reform'].indexOf(actionId) >= 0) return runLawAction(s, actionId);
    if (actionId === 'alumni_support') return runAlumniAction(s);
    return '';
  }

  /* ============================================================
   * P1/P2 扩展（一）：球员状态与数据、国家队大名单、足协杯/超级杯/亚冠
   * ============================================================ */
  function ensurePlayerStatusFields(p) {
    if (!p) return;
    if (typeof p.fitness !== 'number') p.fitness = clamp(86 + ((p.age || 25) <= 26 ? 3 : -4) + ((hashStr(String(p.name || p.id || 'p')) % 7) - 3), 55, 99);
    if (typeof p.form !== 'number') p.form = clamp(58 + (hashStr(String(p.name || p.id || 'p') + 'form') % 18), 40, 90);
    if (typeof p.injuryStages !== 'number') p.injuryStages = 0;
    if (typeof p.yellow !== 'number') p.yellow = 0;
    if (typeof p.red !== 'number') p.red = 0;
    if (typeof p.seasonGoals !== 'number') p.seasonGoals = 0;
    if (typeof p.seasonAssists !== 'number') p.seasonAssists = 0;
    if (typeof p.caps !== 'number') p.caps = 0;
    if (typeof p.goalsIntl !== 'number') p.goalsIntl = 0;
    if (typeof p.dopingBan !== 'number') p.dopingBan = 0;
  }
  function ensurePlayerStatusFieldsAll(s) {
    (s.players || []).forEach(ensurePlayerStatusFields);
    ((s.overseas && s.overseas.legion) || []).forEach(ensurePlayerStatusFields);
  }
  function seedExtraPlayers(s) {
    if (s.flags && s.flags.p1PlayersSeeded) return;
    const posList = ['门将', '门将', '中卫', '中卫', '中卫', '右后卫', '左后卫', '后腰', '中场', '前腰', '边锋', '边锋', '前锋', '前锋'];
    const clubs = s.clubs || [];
    if (!Array.isArray(s.players)) s.players = [];
    for (let i = 0; i < 14; i++) {
      const c = clubs[i % Math.max(1, clubs.length)];
      const pos = posList[i % posList.length];
      const age = randInt(s, 19, 31);
      const ovr = clamp(round1(51 + nextRand(s) * 18 + (pos === '门将' ? -2 : 0) + (((c && c.strength) || 65) - 64) * 0.35), 48, 76);
      const potential = clamp(round1(ovr + (age <= 23 ? randInt(s, 4, 12) : randInt(s, 0, 5))), ovr, 88);
      const ag = AGENCIES.length ? AGENCIES[(i * 3 + randInt(s, 0, 2)) % AGENCIES.length] : null;
      let name = genPlayerName(s), guard = 0;
      while (s.players.some(function (x) { return x.name === name; }) && guard++ < 20) name = genPlayerName(s);
      if (s.players.some(function (x) { return x.name === name; })) name = name + '·' + (i + 1);
      const p = {
        id: 'p1p' + (i + 1), name: name, age: age, pos: pos, club: c ? c.name : '国内俱乐部', clubId: c ? c.id : null,
        ovr: ovr, potential: potential, status: '本土', style: c ? c.style : TACTIC_ORDER[i % TACTIC_ORDER.length],
        note: '职业联赛补充球员。', fame: initialFame(ovr, potential, age, 'senior'), discipline: initialDiscipline(ovr, potential, age, 'senior', i + 200),
        agentId: i % 3 === 0 && ag ? ag.id : null, contractStages: 3 + (i % 4),
        wage: playerWageOf({ ovr: ovr, potential: potential }), value: playerValueOf({ ovr: ovr, potential: potential, age: age }), releaseClause: 0
      };
      p.releaseClause = round1(p.value * 1.8);
      s.players.push(p);
    }
    if (s.flags) s.flags.p1PlayersSeeded = true;
  }
  function ensurePlayerStatus(s) {
    if (!Array.isArray(s.players)) s.players = [];
    seedExtraPlayers(s);
    ensurePlayerStatusFieldsAll(s);
    return s;
  }
  function ensureCupsState(s) {
    if (!s.cups) s.cups = { season: 2026, cfaCup: { winner: null, runnerUp: null, history: [], upsets: 0 }, superCup: { winner: null, history: [] }, asia: { coefficient: 45, rank: 8, slotsElite: 2, slotsTwo: 2, pointsTotal: 0, lastSeason: null, history: [] }, supportCount: 0, lastReport: null };
    const c = s.cups;
    if (!c.cfaCup) c.cfaCup = { winner: null, runnerUp: null, history: [], upsets: 0 };
    if (!Array.isArray(c.cfaCup.history)) c.cfaCup.history = [];
    if (!c.superCup) c.superCup = { winner: null, history: [] };
    if (!Array.isArray(c.superCup.history)) c.superCup.history = [];
    if (!c.asia) c.asia = { coefficient: 45, rank: 8, slotsElite: 2, slotsTwo: 2, pointsTotal: 0, lastSeason: null, history: [] };
    if (!Array.isArray(c.asia.history)) c.asia.history = [];
    if (typeof c.asia.coefficient !== 'number') c.asia.coefficient = 45;
    if (typeof c.asia.rank !== 'number') c.asia.rank = 8;
    if (typeof c.asia.slotsElite !== 'number') c.asia.slotsElite = 2;
    if (typeof c.asia.slotsTwo !== 'number') c.asia.slotsTwo = 2;
    if (typeof c.asia.pointsTotal !== 'number') c.asia.pointsTotal = 0;
    if (typeof c.supportCount !== 'number') c.supportCount = 0;
    if (!c.season) c.season = 2026;
    return c;
  }
  function ensureP1States(s) {
    ensurePlayerStatus(s);
    ensureCupsState(s);
    ensureSocietyState(s);
    ensureRegionsState(s);
    ensureAntidopingState(s);
    ensureEduReformState(s);
    ensureExternalState(s);
    ensureSanctionsState(s);
    if (s.national) {
      if (!Array.isArray(s.national.squad)) s.national.squad = [];
      if (s.national.squadMeta == null) s.national.squadMeta = null;
      ensureNationalReleaseBalance(s);
    }
  }

  function updatePlayerStatusAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    ensurePlayerStatus(s);
    const yearEnd = s.half === 1;
    const welfare = !!(s.antidoping && s.antidoping.welfare);
    const injuries = [], recovered = [];
    const process = function (list, isLegion) {
      (list || []).forEach(function (p) {
        if (p.dopingBan > 0) { p.dopingBan -= 1; p.injuryStages = Math.max(p.injuryStages || 0, p.dopingBan); p.form = clamp(round1((p.form || 60) - 2), 30, 98); return; }
        if (p.injuryStages > 0) {
          p.injuryStages -= 1;
          if (p.injuryStages === 0) recovered.push(p.name);
          p.fitness = clamp(round1((p.fitness || 80) - 1), 45, 99);
          p.form = clamp(round1((p.form || 60) - 1.5), 30, 98);
          return;
        }
        const age = p.age || 25;
        const ageFactor = age >= 32 ? 0.10 : age >= 29 ? 0.06 : 0.025;
        const injP = clamp(ageFactor + ((p.fitness || 80) < 65 ? 0.05 : 0) - (welfare ? 0.015 : 0), 0.005, 0.2);
        if (chance(s, injP)) {
          p.injuryStages = randInt(s, 1, 2);
          p.form = clamp(round1((p.form || 60) - 5), 30, 98);
          injuries.push({ name: p.name, stages: p.injuryStages });
          return;
        }
        p.fitness = clamp(round1(82 + (age <= 25 ? 5 : age <= 30 ? 0 : -5) + randInt(s, -3, 3) + (welfare ? 2 : 0)), 45, 99);
        p.form = clamp(round1((p.form || 60) + ((p.fitness - 80) * 0.08) + randInt(s, -4, 4) + (welfare ? 1.5 : 0)), 30, 98);
        let clubStrength = 65;
        if (!isLegion) {
          const c = (s.clubs || []).filter(function (x) { return x.id === p.clubId || x.name === p.club; })[0];
          if (c) clubStrength = c.strength || 65;
        } else {
          const lg = LEAGUE_MAP[p.leagueId]; if (lg) clubStrength = lg.level || 70;
        }
        const pos = p.pos || '中场';
        const goalBase = pos === '前锋' ? 0.30 : pos === '边锋' ? 0.21 : pos === '前腰' ? 0.18 : pos === '中场' ? 0.11 : pos === '后腰' ? 0.05 : pos === '门将' ? 0 : 0.035;
        const assistBase = pos === '边锋' ? 0.20 : pos === '前腰' ? 0.18 : pos === '中场' ? 0.13 : pos === '前锋' ? 0.10 : pos === '边后卫' || pos === '右后卫' || pos === '左后卫' ? 0.08 : pos === '后腰' ? 0.05 : 0.02;
        const matches = isLegion ? randInt(s, 8, 13) : randInt(s, 11, 16);
        const factor = ((p.ovr || 60) / 70) * (0.7 + clubStrength / 190) * ((p.form || 60) / 70) * (isLegion ? 0.85 : 1);
        const goals = poisson(s, Math.max(0.01, goalBase * matches * factor));
        const assists = poisson(s, Math.max(0.01, assistBase * matches * factor));
        p.seasonGoals = (p.seasonGoals || 0) + goals;
        p.seasonAssists = (p.seasonAssists || 0) + assists;
        p.yellow = (p.yellow || 0) + (pos === '后腰' || pos === '中卫' ? randInt(s, 0, 3) : randInt(s, 0, 2));
        if (chance(s, pos === '中卫' || pos === '后腰' ? 0.03 : 0.015)) p.red = (p.red || 0) + 1;
      });
    };
    process(s.players, false);
    process(s.overseas && s.overseas.legion, true);
    let awards = null;
    if (yearEnd) {
      const all = (s.players || []).concat((s.overseas && s.overseas.legion) || []);
      const season = 2026 + Math.floor(s.turn / 2);
      const boot = all.slice().sort(function (a, b) { return (b.seasonGoals || 0) - (a.seasonGoals || 0) || (b.ovr || 0) - (a.ovr || 0); })[0];
      const assist = all.slice().sort(function (a, b) { return (b.seasonAssists || 0) - (a.seasonAssists || 0) || (b.ovr || 0) - (a.ovr || 0); })[0];
      const mvp = all.slice().sort(function (a, b) { return ((b.seasonGoals || 0) * 2 + (b.seasonAssists || 0) + (b.ovr || 0) * 0.08) - ((a.seasonGoals || 0) * 2 + (a.seasonAssists || 0) + (a.ovr || 0) * 0.08); })[0];
      awards = { season: season, goldenBoot: boot ? { name: boot.name, club: boot.club || '海外联赛', goals: boot.seasonGoals || 0 } : null, assistKing: assist ? { name: assist.name, club: assist.club || '海外联赛', assists: assist.seasonAssists || 0 } : null, mvp: mvp ? { name: mvp.name, club: mvp.club || '海外联赛', score: Math.round(((mvp.seasonGoals || 0) * 2 + (mvp.seasonAssists || 0) + (mvp.ovr || 0) * 0.08) * 10) / 10 } : null };
      s.playerAwards = awards;
      all.forEach(function (p) { p.lastSeasonGoals = p.seasonGoals || 0; p.lastSeasonAssists = p.seasonAssists || 0; p.seasonGoals = 0; p.seasonAssists = 0; p.yellow = 0; p.red = 0; });
      if (awards.goldenBoot) addNews(s, { source: 'official', title: season + ' 赛季颁奖：' + awards.goldenBoot.name + '穿金靴，' + (awards.mvp ? awards.mvp.name + '当选 MVP' : '赛季最佳揭晓'), summary: '本赛季金靴：' + awards.goldenBoot.name + '（' + awards.goldenBoot.club + '，' + awards.goldenBoot.goals + ' 球）；助攻王：' + (awards.assistKing ? awards.assistKing.name + '（' + awards.assistKing.assists + ' 次）' : '—') + '；赛季 MVP：' + (awards.mvp ? awards.mvp.name + '（' + awards.mvp.club + '）' : '—') + '。', tone: 'pos', tag: '联赛' });
    }
    const rep = { season: 2026 + Math.floor(s.turn / 2), injuries: injuries.slice(0, 5), recovered: recovered.slice(0, 5), awards: awards };
    return rep;
  }

  function getCslRanking(s) {
    const list = (s.clubs || []).slice();
    list.sort(function (a, b) {
      const pa = a.points || 0, pb = b.points || 0;
      if (pb !== pa) return pb - pa;
      const gda = (a.gf || 0) - (a.ga || 0), gdb = (b.gf || 0) - (b.ga || 0);
      if (gdb !== gda) return gdb - gda;
      if ((b.gf || 0) !== (a.gf || 0)) return (b.gf || 0) - (a.gf || 0);
      return (b.strength || 60) - (a.strength || 60);
    });
    return list;
  }
  function findClubByName(s, name) {
    if (!name) return null;
    const lists = [(s.clubs || [])];
    if (s.domestic && s.domestic.divisions) lists.push(s.domestic.divisions.cl1 || [], s.domestic.divisions.cl2 || [], s.domestic.divisions.cmcl || []);
    for (let i = 0; i < lists.length; i++) { const f = lists[i].filter(function (c) { return c.name === name; })[0]; if (f) return f; }
    return null;
  }
  function getTeamPosGroup(pos) {
    if (pos === '门将') return 'GK';
    if (pos === '中卫' || pos === '右后卫' || pos === '左后卫') return 'DF';
    if (pos === '前锋' || pos === '边锋') return 'FW';
    return 'MF';
  }
  function updateNationalSquadAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    ensurePlayerStatus(s);
    const nat = s.national || (s.national = {});
    const all = [];
    (s.players || []).forEach(function (p) { all.push({ p: p, at: 'domestic' }); });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) { all.push({ p: p, at: 'overseas' }); });
    const available = all.filter(function (x) { return (x.p.injuryStages || 0) <= 0 && (x.p.dopingBan || 0) <= 0 && (x.p.fitness || 80) >= 55; });
    const injuredOut = all.filter(function (x) { return (x.p.injuryStages || 0) > 0 || (x.p.dopingBan || 0) > 0; }).length;
    const pool = (available.length >= 15 ? available : all).slice();
    const scoreOf = function (x) { const p = x.p; return (p.ovr || 55) + (p.form || 60) * 0.06 + (x.at === 'overseas' ? 2 : 0) + Math.min(3, (p.caps || 0) * 0.05) - ((p.age || 25) >= 33 ? 2 : 0); };
    pool.sort(function (a, b) { return scoreOf(b) - scoreOf(a); });
    const quotas = { GK: 3, DF: 7, MF: 7, FW: 6 };
    const picked = [];
    const pickedIds = {};
    ['GK', 'DF', 'MF', 'FW'].forEach(function (grp) {
      pool.forEach(function (x) {
        if (picked.length >= 23 || pickedIds[x.p.id || x.p.name]) return;
        if (picked.filter(function (y) { return getTeamPosGroup(y.p.pos) === grp; }).length >= quotas[grp]) return;
        if (getTeamPosGroup(x.p.pos) !== grp) return;
        picked.push(x); pickedIds[x.p.id || x.p.name] = 1;
      });
    });
    pool.forEach(function (x) { if (picked.length < 23 && !pickedIds[x.p.id || x.p.name]) { picked.push(x); pickedIds[x.p.id || x.p.name] = 1; } });
    // 俱乐部拒放 / 提前召回冲突（受“国家队征召与俱乐部放人”平衡与相关政策影响）
    const conflicts = [];
    const calendar = !!(s.flags && s.flags.nationalCalendar);
    const releaseTilt = ensureNationalReleaseBalance(s);
    const conflictMult = getNationalReleaseConflictMult(s);
    const chosen = [];
    let replacements = pool.filter(function (x) { return !pickedIds[x.p.id || x.p.name]; });
    picked.forEach(function (x) {
      const p = x.p;
      const key = (p.ovr || 60) >= 69 || x.at === 'overseas';
      const baseProb = calendar ? (x.at === 'overseas' ? 0.025 : 0.015) : (x.at === 'overseas' ? 0.16 : key ? 0.09 : 0.035);
      const cProb = clamp(baseProb * conflictMult, 0.002, 0.7);
      if (chance(s, cProb)) {
        conflicts.push({ name: p.name, club: p.club || '海外俱乐部', at: x.at === 'overseas' ? '海外俱乐部' : '国内俱乐部' });
        return;
      }
      chosen.push(x);
    });
    while (chosen.length < Math.min(23, pool.length) && replacements.length) {
      const nx = replacements.shift();
      if (!chosen.some(function (y) { return y === nx; })) chosen.push(nx);
    }
    // 执行放人平衡的联赛、俱乐部、海外球员、国脚体能与青训影响
    const balanceSummary = applyNationalReleaseBalanceAtEndTurn(s, chosen);
    const squad = [];
    chosen.forEach(function (x) {
      const p = x.p;
      const pos = p.pos || '中场';
      const matches = randInt(s, 1, 4);
      p.caps = (p.caps || 0) + matches;
      const grp = getTeamPosGroup(pos);
      const goalRate = grp === 'FW' ? 0.30 : pos === '边锋' ? 0.24 : pos === '前腰' ? 0.18 : grp === 'MF' ? 0.08 : grp === 'DF' ? 0.03 : 0;
      const goals = poisson(s, Math.max(0.001, goalRate * matches * ((p.ovr || 60) / 70) * ((p.form || 60) / 70)));
      p.goalsIntl = (p.goalsIntl || 0) + goals;
      squad.push({ id: p.id, name: p.name, pos: pos, age: p.age, ovr: round1(p.ovr), club: p.club || '海外俱乐部', at: x.at, caps: p.caps, goalsIntl: p.goalsIntl, form: Math.round(p.form || 60), fitness: Math.round(p.fitness || 80), seasonGoals: p.seasonGoals || 0, injury: p.injuryStages || 0, agentId: p.agentId || null });
    });
    squad.sort(function (a, b) { return (b.caps || 0) - (a.caps || 0) || (b.ovr || 0) - (a.ovr || 0); });
    const meta = { turn: s.turn, season: 2026 + Math.floor(s.turn / 2), size: squad.length, conflicts: conflicts, injuredOut: injuredOut, updatedTurn: s.turn, releaseTilt: releaseTilt, captain: squad[0] ? squad[0].name : null, avgOvr: squad.length ? round1(squad.reduce(function (a, x) { return a + x.ovr; }, 0) / squad.length) : 0, avgForm: squad.length ? Math.round(squad.reduce(function (a, x) { return a + x.form; }, 0) / squad.length) : 0 };
    nat.squad = squad;
    nat.squadMeta = meta;
    if (conflicts.length) {
      applyRawEffects(s, { fanTrust: round2(-Math.min(0.35, conflicts.length * 0.06)), mediaOfficial: round2(-Math.min(0.3, conflicts.length * 0.05)) });
      addNews(s, { source: 'pro', title: '国家队征召遇阻：' + conflicts.slice(0, 3).map(function (x) { return x.name + '（' + x.club + '）'; }).join('、') + ' 未获放行', summary: '最新一期国家队集训名单公布，' + conflicts.slice(0, 3).map(function (x) { return x.name + '所在的' + x.club; }).join('、') + '以赛程密集为由拒绝放人或要求提前归队，主教练排兵布阵受到影响，下一期国家队战力也将被削弱。当前放人平衡为「' + getNationalReleaseTiltDef(releaseTilt).label + '」，可在国家队页随时调整，或推进国家队保障、联赛治理、转会与留洋政策来缓冲。', tone: 'neg', tag: '国家队' });
    }
    return { size: squad.length, conflicts: conflicts, injuredOut: injuredOut, avgOvr: meta.avgOvr, captain: meta.captain, releaseTilt: releaseTilt, releaseLabel: getNationalReleaseTiltDef(releaseTilt).label, strengthMod: getNationalReleaseStrengthModifier(s, 'senior'), balanceSummary: balanceSummary };
  }
  function getNationalSquadOverview(s) {
    ensurePlayerStatus(s); ensureCupsState(s); ensureNationalReleaseBalance(s);
    return { squad: (s.national && s.national.squad) || [], meta: (s.national && s.national.squadMeta) || null, awards: s.playerAwards || null, calendar: !!(s.flags && s.flags.nationalCalendar), releaseBalance: getNationalReleaseBalanceOverview(s), players: (s.players || []).concat((s.overseas && s.overseas.legion) || []).map(function (p) { return { name: p.name, pos: p.pos, age: p.age, ovr: round1(p.ovr), club: p.club || '海外联赛', form: Math.round(p.form || 60), fitness: Math.round(p.fitness || 80), injury: p.injuryStages || 0, dopingBan: p.dopingBan || 0, seasonGoals: p.seasonGoals || 0, seasonAssists: p.seasonAssists || 0, caps: p.caps || 0, goalsIntl: p.goalsIntl || 0 }; }) };
  }

  function updateCupsAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    const cups = ensureCupsState(s);
    if (s.half !== 1) return null;
    const season = 2026 + Math.floor(s.turn / 2);
    const ranking = getCslRanking(s);
    const summary = (s.domestic && s.domestic.lastSeasonSummary) || null;
    let leagueChampionName = summary && summary.csl ? summary.csl.champion : (ranking[0] ? ranking[0].name : null);
    let leagueRunnerUpName = summary && summary.csl ? summary.csl.runnerUp : (ranking[1] ? ranking[1].name : null);
    let leagueChampion = findClubByName(s, leagueChampionName) || ranking[0];
    let leagueRunnerUp = findClubByName(s, leagueRunnerUpName) || ranking[1] || ranking[0];
    if (leagueChampion) leagueChampionName = leagueChampion.name;
    // 足协杯 64 队单场淘汰
    const div = s.domestic && s.domestic.divisions ? s.domestic.divisions : {};
    const mk = function (c) { return { id: c.id, name: c.name, strength: c.strength || 60, style: c.style || 'possession', tier: c.tier || 1 }; };
    const cslAll = (s.clubs || []).map(function (c) { const x = mk(c); x.tier = 1; return x; });
    const cl1All = (div.cl1 || []).map(function (c) { const x = mk(c); x.tier = 2; return x; }).sort(function (a, b) { return b.strength - a.strength; }).slice(0, 16);
    const cl2All = (div.cl2 || []).map(function (c) { const x = mk(c); x.tier = 3; return x; }).sort(function (a, b) { return b.strength - a.strength; }).slice(0, 16);
    const cmclAll = (div.cmcl || []).map(function (c) { const x = mk(c); x.tier = 4; return x; }).sort(function (a, b) { return b.strength - a.strength; }).slice(0, 16);
    let teams = cslAll.concat(cl1All, cl2All, cmclAll);
    // shuffle
    for (let i = teams.length - 1; i > 0; i--) { const j = randInt(s, 0, i); const t = teams[i]; teams[i] = teams[j]; teams[j] = t; }
    let upsets = 0, finalWinner = null, finalLoser = null;
    for (let r = 0; r < 6 && teams.length > 1; r++) {
      const next = [];
      for (let i = 0; i + 1 < teams.length; i += 2) {
        const a = teams[i], b = teams[i + 1];
        const pa = a.strength + styleBeats(a.style, b.style) * 0.5 + (a.tier === 1 ? 1.5 : 0) + randInt(s, -6, 6);
        const pb = b.strength + styleBeats(b.style, a.style) * 0.5 + (b.tier === 1 ? 1.5 : 0) + randInt(s, -6, 6);
        const win = pa >= pb ? a : b, lose = pa >= pb ? b : a;
        if (win.tier > 1 && lose.tier === 1) upsets++;
        if (r === 5) { finalWinner = win; finalLoser = lose; }
        next.push(win);
      }
      if (teams.length % 2 === 1) next.push(teams[teams.length - 1]);
      teams = next;
    }
    const cupWinnerName = finalWinner ? finalWinner.name : (teams[0] ? teams[0].name : '—');
    const cupRunnerUpName2 = finalLoser ? finalLoser.name : (ranking[1] ? ranking[1].name : '—');
    const cupWinnerClub = findClubByName(s, cupWinnerName);
    const cup = { season: season, winner: cupWinnerName, runnerUp: cupRunnerUpName2, upsets: upsets };
    cups.cfaCup.winner = cupWinnerName; cups.cfaCup.runnerUp = cupRunnerUpName2; cups.cfaCup.season = season; cups.cfaCup.upsets = upsets;
    cups.cfaCup.history.unshift(cup); if (cups.cfaCup.history.length > 10) cups.cfaCup.history.length = 10;
    if (cupWinnerClub) {
      cupWinnerClub.health = clamp(round1((cupWinnerClub.health || 65) + 2.5), 10, 100);
      const rec = s.clubFinance && s.clubFinance.clubs ? s.clubFinance.clubs[cupWinnerClub.id] : null;
      if (rec) { rec.revenue = round1(rec.revenue + 0.4); rec.debt = Math.max(0, round1(rec.debt - 0.35)); rec.health = clamp(round1(rec.health + 2), 10, 100); }
    }
    applyRawEffects(s, { fanTrust: round2(0.35 + Math.min(0.25, upsets * 0.03)), leagueHealth: 0.25, commercial: 0.2, grassroots: upsets >= 4 ? 0.15 : 0.05 });
    addNews(s, { source: 'official', title: season + ' 足协杯落幕：' + cupWinnerName + '夺冠' + (upsets ? '，低级别球队制造 ' + upsets + ' 场爆冷' : ''), summary: cupWinnerName + '在足协杯决赛中胜出，获得下赛季亚冠精英联赛参赛资格。本届足协杯共有 64 支球队参赛，跨中超、中甲、中乙、中冠四个级别，低级别球队合计制造 ' + upsets + ' 场以下克上。', tone: 'pos', tag: '联赛' });
    // 超级杯：联赛冠军 vs 足协杯冠军
    let superA = leagueChampion, superB = cupWinnerClub;
    if (superA && superB && superA.id === superB.id) superB = leagueRunnerUp || cupWinnerClub;
    let superWinner = null;
    if (superA && superB) {
      const sa = (superA.strength || 65) + randInt(s, -5, 5), sb = (superB.strength || 65) + randInt(s, -5, 5);
      superWinner = sa >= sb ? superA : superB;
      cups.superCup.winner = superWinner.name;
      cups.superCup.history.unshift({ season: season, winner: superWinner.name, loser: (superWinner === superA ? superB : superA).name, score: (sa >= sb ? '胜' : '负') });
      if (cups.superCup.history.length > 10) cups.superCup.history.length = 10;
      applyRawEffects(s, { fanTrust: 0.15, commercial: 0.1 });
      addNews(s, { source: 'pro', title: season + ' 中国超级杯：' + superWinner.name + '击败' + (superWinner === superA ? superB.name : superA.name) + '夺冠', summary: '上赛季联赛冠军' + superA.name + '与足协杯冠军' + superB.name + '在超级杯相遇，' + superWinner.name + '捧杯，为新赛季开了个好头。', tone: 'pos', tag: '联赛' });
    }
    // 亚冠精英 / 亚冠二级
    const asia = cups.asia;
    const eliteN = Math.max(1, asia.slotsElite || 2), twoN = Math.max(1, asia.slotsTwo || 2);
    const qualifiers = [];
    const addQual = function (c, comp) { if (!c) return; if (qualifiers.some(function (x) { return x.club.id === c.id; })) return; qualifiers.push({ club: c, comp: comp }); };
    const r0 = getCslRanking(s);
    addQual(leagueChampion || r0[0], '亚冠精英');
    addQual(cupWinnerClub, '亚冠精英');
    let idx = 0;
    while (qualifiers.filter(function (x) { return x.comp === '亚冠精英'; }).length < eliteN && idx < r0.length) { addQual(r0[idx], '亚冠精英'); idx++; }
    while (qualifiers.filter(function (x) { return x.comp === '亚冠二级'; }).length < twoN && idx < r0.length) { addQual(r0[idx], '亚冠二级'); idx++; }
    if (cups.supportCount > 0) { /* 支持行动减少赛程与后勤阻力：额外商业与系数加成在下方体现 */ }
    let totalPts = 0, totalW = 0, totalD = 0, totalL = 0;
    const asiaClubs = [];
    qualifiers.forEach(function (q) {
      const c = q.club;
      const isElite = q.comp === '亚冠精英';
      const matches = 6;
      const oppStr = (isElite ? 78 : 70) + asia.coefficient * 0.05;
      let w = 0, d = 0, l = 0, pts = 0;
      for (let m = 0; m < matches; m++) {
        const my = (c.strength || 65) + (isElite ? 0 : 1.5) + randInt(s, -6, 6) + (cups.supportCount > 0 ? 1.5 : 0);
        const opp = oppStr + randInt(s, -6, 6);
        if (my > opp + 2) { w++; pts += isElite ? 3 : 2; }
        else if (my >= opp - 2) { d++; pts += 1; }
        else l++;
      }
      if (w >= 3) pts += isElite ? 3 : 2;
      if (w >= 4) pts += 2;
      const prize = round1(w * (isElite ? 0.16 : 0.09) + d * 0.04 + (w >= 3 ? 0.35 : 0.1) + (cups.supportCount > 0 ? 0.1 : 0));
      const rec = s.clubFinance && s.clubFinance.clubs ? s.clubFinance.clubs[c.id] : null;
      if (rec) { rec.revenue = round1(rec.revenue + prize * 0.5); rec.debt = Math.max(0, round1(rec.debt - prize * 0.4)); rec.health = clamp(round1(rec.health + (w >= 3 ? 2 : 0.5)), 10, 100); }
      if (w >= 3) c.health = clamp(round1((c.health || 65) + 1.5), 10, 100);
      totalPts += pts; totalW += w; totalD += d; totalL += l;
      asiaClubs.push({ name: c.name, comp: q.comp, wins: w, draws: d, losses: l, points: pts, prize: prize, note: w >= 4 ? '小组出线/晋级淘汰赛' : w >= 2 ? '小组赛拼搏到底' : '小组出局' });
    });
    if (!asiaClubs.length) { asiaClubs.push({ name: leagueChampion ? leagueChampion.name : '中超冠军', comp: '亚冠精英', wins: 0, draws: 0, losses: 6, points: 0, prize: 0, note: '阵容不整，小组出局' }); }
    const perf = clamp(round1((totalPts / Math.max(1, asiaClubs.length * 12)) * 100), 0, 100);
    const oldCoef = asia.coefficient;
    let newCoef = clamp(round1(oldCoef * 0.75 + perf * 0.25 + Math.min(4, cups.supportCount * 1.2)), 20, 98);
    asia.coefficient = newCoef;
    asia.pointsTotal = round1((asia.pointsTotal || 0) + totalPts);
    asia.rank = clamp(Math.round(13 - (newCoef - 30) / 7), 1, 16);
    asia.slotsElite = newCoef >= 62 ? 2 : 1;
    asia.slotsTwo = newCoef >= 48 ? 2 : 1;
    const asiaLast = { season: season, coefficient: newCoef, prevCoefficient: oldCoef, rank: asia.rank, slotsElite: asia.slotsElite, slotsTwo: asia.slotsTwo, clubs: asiaClubs, pointsEarned: totalPts, wins: totalW, draws: totalD, losses: totalL, perf: perf };
    asia.lastSeason = asiaLast;
    asia.history.unshift({ season: season, coefficient: newCoef, rank: asia.rank, points: totalPts, best: asiaClubs.slice().sort(function (a, b) { return b.points - a.points; })[0] });
    if (asia.history.length > 10) asia.history.length = 10;
    if (totalPts >= 10) applyRawEffects(s, { commercial: 0.35, fanTrust: 0.35, mediaSelf: 0.4, mediaOfficial: 0.25 });
    else if (totalPts >= 5) applyRawEffects(s, { commercial: 0.15, fanTrust: 0.12, mediaSelf: 0.15 });
    else applyRawEffects(s, { mediaSelf: -0.2, fanTrust: -0.12, commercial: -0.08 });
    addNews(s, { source: 'pro', title: '亚冠战报：中超 ' + asiaClubs.length + ' 队出战，合计 ' + totalW + ' 胜 ' + totalD + ' 平 ' + totalL + ' 负，亚足联技术积分升至 ' + newCoef + '（东亚第 ' + asia.rank + '）', summary: asiaClubs.map(function (x) { return x.name + '（' + x.comp + '）：' + x.wins + '胜' + x.draws + '平' + x.losses + '负，' + x.note; }).join('；') + '。亚冠奖金与转播分成已拨付俱乐部，用于缓解经营压力。', tone: totalPts >= 5 ? 'pos' : 'neu', tag: '亚冠' });
    cups.season = season;
    const rep = { season: season, cupWinner: cupWinnerName, cupRunnerUp: cupRunnerUpName2, upsets: upsets, superCupWinner: superWinner ? superWinner.name : null, asia: asiaLast };
    cups.lastReport = rep;
    return rep;
  }
  function getCupsOverview(s) {
    const cups = ensureCupsState(s);
    return { season: cups.season, cfaCup: cups.cfaCup, superCup: cups.superCup, asia: cups.asia, supportCount: cups.supportCount || 0, lastReport: cups.lastReport };
  }

  /* ============================================================
   * P1/P2 扩展（二）：区域财政、社会足球、球迷文化、体教落地、反兴奋剂、
   * 外部冲击、纪律处罚工具箱
   * ============================================================ */
  const P1_REGION_DEFS = [
    { id: 'north', name: '华北', economy: 64, football: 66, youth: 60, fans: 68, localDebt: 55 },
    { id: 'northeast', name: '东北', economy: 43, football: 72, youth: 56, fans: 60, localDebt: 66 },
    { id: 'east', name: '华东', economy: 78, football: 60, youth: 62, fans: 66, localDebt: 50 },
    { id: 'central', name: '华中', economy: 55, football: 55, youth: 50, fans: 55, localDebt: 60 },
    { id: 'south', name: '华南', economy: 72, football: 62, youth: 55, fans: 64, localDebt: 52 },
    { id: 'southwest', name: '西南', economy: 52, football: 58, youth: 54, fans: 58, localDebt: 62 },
    { id: 'northwest', name: '西北', economy: 40, football: 44, youth: 42, fans: 46, localDebt: 58 }
  ];
  const P1_REGION_CITIES = {
    north: ['北京', '天津', '石家庄', '太原', '济南', '青岛', '唐山', '保定', '秦皇岛', '呼和浩特', '张家口', '沧州'],
    northeast: ['沈阳', '大连', '长春', '哈尔滨', '延边', '鞍山', '吉林', '大庆', '抚顺'],
    east: ['上海', '南京', '苏州', '昆山', '杭州', '宁波', '合肥', '无锡', '常州', '南通', '绍兴', '温州', '嘉兴', '湖州', '徐州', '扬州', '泰州', '盐城', '芜湖', '福州?', '厦门?', '南昌?'],
    central: ['武汉', '郑州', '长沙', '南昌', '洛阳', '宜昌', '襄阳', '株洲', '九江', '开封'],
    south: ['广州', '深圳', '福州', '厦门', '南宁', '海口', '佛山', '东莞', '珠海', '中山', '泉州', '梅州', '三亚', '桂林', '汕头'],
    southwest: ['成都', '重庆', '昆明', '贵阳', '拉萨', '绵阳', '德阳', '遵义', '丽江', '宜宾'],
    northwest: ['西安', '兰州', '乌鲁木齐', '银川', '西宁', '宝鸡', '咸阳', '酒泉', '榆林']
  };
  function getCityRegionId(city) {
    if (!city) return 'east';
    const c = String(city);
    const ids = Object.keys(P1_REGION_CITIES);
    for (let i = 0; i < ids.length; i++) { const arr = P1_REGION_CITIES[ids[i]]; for (let j = 0; j < arr.length; j++) { if (arr[j] && c.indexOf(arr[j]) >= 0) return ids[i]; } }
    return ['east', 'central', 'south', 'north'][hashStr(c) % 4];
  }
  function ensureRegionsState(s) {
    if (!s.regions) s.regions = { list: [], fundCount: 0, fundUsed: 0, history: [], lastReport: null };
    const r = s.regions;
    if (!Array.isArray(r.list) || !r.list.length) {
      r.list = P1_REGION_DEFS.map(function (d) { return Object.assign({}, d, { support: 45, proClubs: 0, topClubs: 0, clubDebt: 0, index: 55 }); });
    }
    P1_REGION_DEFS.forEach(function (d) {
      const f = r.list.filter(function (x) { return x.id === d.id; })[0];
      if (!f) r.list.push(Object.assign({}, d, { support: 45, proClubs: 0, topClubs: 0, clubDebt: 0, index: 55 }));
    });
    if (typeof r.fundCount !== 'number') r.fundCount = 0;
    if (typeof r.fundUsed !== 'number') r.fundUsed = 0;
    if (!Array.isArray(r.history)) r.history = [];
    refreshRegionStats(s);
    return r;
  }
  function refreshRegionStats(s) {
    const r = s.regions; if (!r || !Array.isArray(r.list)) return;
    const cf = s.clubFinance && s.clubFinance.clubs ? s.clubFinance.clubs : {};
    r.list.forEach(function (x) { x.proClubs = 0; x.topClubs = 0; x.clubDebt = 0; });
    financeClubsList(s).forEach(function (club) {
      const rec = cf[club.id];
      const rid = getCityRegionId(club.city || (rec && rec.city) || '');
      const reg = r.list.filter(function (x) { return x.id === rid; })[0]; if (!reg) return;
      reg.proClubs++;
      if (clubTierOf(s, club) === 1) reg.topClubs++;
      reg.clubDebt = round1(reg.clubDebt + (rec ? rec.debt : 0));
    });
    r.list.forEach(function (x) {
      x.index = round1(clamp(x.economy * 0.24 + x.football * 0.24 + x.youth * 0.24 + x.fans * 0.14 + x.support * 0.1 - x.localDebt * 0.12, 10, 100));
    });
    r.avgIndex = round1(r.list.reduce(function (a, x) { return a + x.index; }, 0) / Math.max(1, r.list.length));
    r.totalLocalDebt = round1(r.list.reduce(function (a, x) { return a + x.localDebt; }, 0));
  }
  function updateRegionsAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    const r = ensureRegionsState(s);
    const shocks = getActiveShockIds(s);
    const edu = ensureEduReformState(s);
    const soc = ensureSocietyState(s);
    const polCity = policyLevel(s, 'key_cities');
    const lawReform = s.law && s.law.localAssociations ? s.law.localAssociations.reform : 40;
    r.list.forEach(function (x) {
      if (shocks.indexOf('property_downturn') >= 0) x.localDebt = round1(x.localDebt + 0.6);
      if (shocks.indexOf('natural_disaster') >= 0) x.localDebt = round1(x.localDebt + 0.3);
      x.localDebt = clamp(round1(x.localDebt + (x.economy >= 65 ? -0.15 : 0.1)), 25, 95);
      let fb = (polCity * 0.15) + (lawReform >= 50 ? 0.1 : 0) + (soc.facilities - 55) * 0.002;
      let yd = (edu.channels ? 0.12 : 0) + (edu.dualRegistration ? 0.1 : 0) + (edu.peTeacher ? 0.08 : 0) + (soc.countyCoverage - 35) * 0.002;
      if (r.fundCount > 0 && x.index < r.avgIndex - 4) { fb += 0.25; yd += 0.25; x.localDebt = round1(Math.max(25, x.localDebt - 0.15)); }
      x.football = clamp(round1(x.football + fb), 20, 95);
      x.youth = clamp(round1(x.youth + yd), 20, 95);
      x.fans = clamp(round1(x.fans + ((s.metrics.fanTrust - 50) * 0.01) + (soc.actions.membership ? 0.06 : 0)), 20, 95);
      x.support = clamp(round1(x.support + (x.economy >= 60 ? 0.2 : -0.05)), 15, 95);
    });
    refreshRegionStats(s);
    const lagging = r.list.filter(function (x) { return x.index < r.avgIndex - 5; }).map(function (x) { return x.name; });
    const rep = { avgIndex: r.avgIndex, totalLocalDebt: r.totalLocalDebt, lagging: lagging, fundCount: r.fundCount, laggingBoost: r.fundCount > 0 };
    r.lastReport = rep;
    r.history.unshift({ turn: s.turn, text: '区域足球指数均值 ' + r.avgIndex + '，地方足球债务 ' + r.totalLocalDebt + ' 亿' + (lagging.length ? '；相对滞后：' + lagging.join('、') : '') });
    if (r.history.length > 10) r.history.length = 10;
    return rep;
  }
  function getRegionsOverview(s) {
    const r = ensureRegionsState(s);
    return { list: r.list.slice(), avgIndex: r.avgIndex, totalLocalDebt: r.totalLocalDebt, fundCount: r.fundCount, fundUsed: r.fundUsed || 0, history: r.history.slice(0, 8), lastReport: r.lastReport };
  }

  function ensureSocietyState(s) {
    if (!s.society) s.society = {};
    const st = s.society;
    const def = { facilities: 55, countyCoverage: 35, community: 40, workers: 30, fiveASide: 28, beach: 18, disabled: 15, participation: 35, membershipClubs: 0, ticketIntegrity: 30, stadiumSafety: 45, antiDiscrimination: 30, stadiumAsset: 35, fanGroups: 40, participationIndex: 35, fanCultureScore: 40, history: [], lastReport: null };
    Object.keys(def).forEach(function (k) { if (st[k] == null) st[k] = Array.isArray(def[k]) ? [] : def[k]; });
    if (!st.actions || typeof st.actions !== 'object') st.actions = {};
    if (!Array.isArray(st.history)) st.history = [];
    return st;
  }
  function updateSocietyAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    const st = ensureSocietyState(s);
    if (!Array.isArray(st.history)) st.history = [];
    const membership = Math.min(16, st.actions.membership || 0);
    st.membershipClubs = membership;
    st.participationIndex = round1(clamp(30 + st.facilities * 0.12 + st.countyCoverage * 0.12 + st.community * 0.12 + st.workers * 0.08 + st.fiveASide * 0.08 + st.beach * 0.05 + st.disabled * 0.05 + (s.metrics.youthPop || 0) * 0.2, 0, 100));
    st.fanCultureScore = round1(clamp(30 + membership * 2 + st.ticketIntegrity * 0.15 + st.stadiumSafety * 0.15 + st.antiDiscrimination * 0.15 + st.stadiumAsset * 0.1 + st.fanGroups * 0.1, 0, 100));
    const eff = {};
    if (membership > 0) { eff.fanTrust = round2((eff.fanTrust || 0) + 0.05 + Math.min(0.06, membership * 0.008)); eff.commercial = round2((eff.commercial || 0) + 0.04); eff.leagueHealth = round2((eff.leagueHealth || 0) + 0.04); }
    if (st.actions.ticketIntegrity) { eff.fanTrust = round2((eff.fanTrust || 0) + 0.05); eff.commercial = round2((eff.commercial || 0) + 0.03); }
    if (st.actions.stadiumSafety) { eff.fanTrust = round2((eff.fanTrust || 0) + 0.05); eff.mediaSelf = round2((eff.mediaSelf || 0) + 0.04); }
    if (st.actions.stadiumAsset) { eff.commercial = round2((eff.commercial || 0) + 0.06); eff.fanTrust = round2((eff.fanTrust || 0) + 0.03); }
    if (st.actions.nationalGames) { eff.youthQuality = round2((eff.youthQuality || 0) + 0.04); eff.local = round2((eff.local || 0) + 0.06); }
    if (st.actions.county) eff.grassroots = round2((eff.grassroots || 0) + 0.05);
    if (st.actions.community) eff.grassroots = round2((eff.grassroots || 0) + 0.05);
    if (Object.keys(eff).length) applyRawEffects(s, eff);
    const rep = { participation: st.participationIndex, fanCultureScore: st.fanCultureScore, membershipClubs: st.membershipClubs, facilities: st.facilities, countyCoverage: st.countyCoverage, community: st.community, fiveASide: st.fiveASide, disabled: st.disabled, fanGroups: st.fanGroups };
    st.lastReport = rep;
    st.history.unshift({ turn: s.turn, text: '社会足球参与指数 ' + st.participationIndex + '，球迷文化指数 ' + st.fanCultureScore + '；会员制俱乐部 ' + st.membershipClubs + ' 家，县级足球覆盖 ' + st.countyCoverage + '%' });
    if (st.history.length > 10) st.history.length = 10;
    return rep;
  }
  function getSocietyOverview(s) {
    const st = ensureSocietyState(s);
    return { state: st, stats: { participation: st.participationIndex || 35, fanCulture: st.fanCultureScore || 40, membershipClubs: st.membershipClubs || 0, facilities: st.facilities, countyCoverage: st.countyCoverage, community: st.community, workers: st.workers, fiveASide: st.fiveASide, beach: st.beach, disabled: st.disabled, ticketIntegrity: st.ticketIntegrity, stadiumSafety: st.stadiumSafety, antiDiscrimination: st.antiDiscrimination, stadiumAsset: st.stadiumAsset, fanGroups: st.fanGroups }, history: st.history.slice(0, 8), lastReport: st.lastReport };
  }

  function ensureEduReformState(s) {
    if (!s.eduReform) s.eduReform = { channels: false, dualRegistration: false, peTeacher: false, insurance: false, ageAudit: false, history: [], lastReport: null };
    const e = s.eduReform;
    ['channels', 'dualRegistration', 'peTeacher', 'insurance', 'ageAudit'].forEach(function (k) { if (typeof e[k] !== 'boolean') e[k] = false; });
    if (!Array.isArray(e.history)) e.history = [];
    return e;
  }
  function updateEduReformAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    const e = ensureEduReformState(s);
    const eff = {};
    if (e.channels) { eff.youthPop = round2((eff.youthPop || 0) + 0.06); eff.balance = round2((eff.balance || 0) + 0.06); }
    if (e.dualRegistration) { eff.youthPop = round2((eff.youthPop || 0) + 0.05); eff.youthQuality = round2((eff.youthQuality || 0) + 0.04); }
    if (e.peTeacher) { eff.coachQuality = round2((eff.coachQuality || 0) + 0.05); eff.campusCoverage = round2((eff.campusCoverage || 0) + 0.04); }
    if (e.insurance) { eff.campusCoverage = round2((eff.campusCoverage || 0) + 0.04); eff.fanTrust = round2((eff.fanTrust || 0) + 0.02); }
    if (e.ageAudit) { eff.integrity = round2((eff.integrity || 0) + 0.04); eff.youthQuality = round2((eff.youthQuality || 0) + 0.02); }
    if (Object.keys(eff).length) applyRawEffects(s, eff);
    const score = round1(25 + (e.channels ? 18 : 0) + (e.dualRegistration ? 15 : 0) + (e.peTeacher ? 17 : 0) + (e.insurance ? 12 : 0) + (e.ageAudit ? 13 : 0));
    e.lastReport = { score: score, channels: e.channels, dualRegistration: e.dualRegistration, peTeacher: e.peTeacher, insurance: e.insurance, ageAudit: e.ageAudit };
    e.history.unshift({ turn: s.turn, text: '体教融合落地指数 ' + score + '：' + [e.channels ? '升学通道' : '', e.dualRegistration ? '学籍与双重注册' : '', e.peTeacher ? '基层教练编制' : '', e.insurance ? '校园保险' : '', e.ageAudit ? '青少年保护与年龄审核' : ''].filter(Boolean).join('、') });
    if (e.history.length > 8) e.history.length = 8;
    return e.lastReport;
  }
  function getEduReformOverview(s) {
    const e = ensureEduReformState(s);
    return { state: e, stats: e.lastReport || { score: 25 + (e.channels ? 18 : 0) + (e.dualRegistration ? 15 : 0) + (e.peTeacher ? 17 : 0) + (e.insurance ? 12 : 0) + (e.ageAudit ? 13 : 0), channels: e.channels, dualRegistration: e.dualRegistration, peTeacher: e.peTeacher, insurance: e.insurance, ageAudit: e.ageAudit }, history: e.history.slice(0, 6) };
  }

  function ensureAntidopingState(s) {
    if (!s.antidoping) s.antidoping = {};
    const ad = s.antidoping;
    const def = { program: false, education: false, passport: false, welfare: false, whereaboutsOk: false, tests: 0, positives: 0, banned: [], history: [], lastReport: null };
    Object.keys(def).forEach(function (k) { if (ad[k] == null) ad[k] = Array.isArray(def[k]) ? [] : typeof def[k] === 'boolean' ? false : def[k]; });
    if (!Array.isArray(ad.banned)) ad.banned = [];
    if (!Array.isArray(ad.history)) ad.history = [];
    return ad;
  }
  function updateAntidopingAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    const ad = ensureAntidopingState(s);
    ensurePlayerStatus(s);
    const res = { testsThis: 0, positives: 0, newBans: [], note: '' };
    const pool = (s.players || []).concat((s.overseas && s.overseas.legion) || []).filter(function (p) { return (p.dopingBan || 0) <= 0; });
    const dopingRing = (s.retiredPlayers || []).some(function (rec) { return rec.career && rec.career.path === 'doping_supplier' && !rec.career.banned; });
    if (ad.program) {
      ad.whereaboutsOk = true;
      const tests = randInt(s, 8, 16) + (ad.education ? 2 : 0);
      ad.tests += tests;
      res.testsThis = tests;
      const pChance = clamp(0.07 - (ad.education ? 0.025 : 0) - (ad.passport ? 0.015 : 0) - policyLevel(s, 'anti_corruption') * 0.006 + (s.risk > 60 ? 0.02 : 0) + (dopingRing ? 0.035 : 0), 0.004, 0.16);
      if (pool.length && chance(s, pChance)) {
        const target = pool.slice().sort(function (a, b) { return (b.ovr || 60) - (a.ovr || 60); })[randInt(s, 0, Math.min(pool.length - 1, 8))] || pool[0];
        const stages = randInt(s, 4, 8);
        target.dopingBan = Math.max(target.dopingBan || 0, stages);
        target.injuryStages = Math.max(target.injuryStages || 0, stages);
        const substance = ['利尿剂', '合成代谢类固醇', '掩蔽剂', 'β2 激动剂'][randInt(s, 0, 3)];
        ad.positives += 1;
        ad.banned.unshift({ name: target.name, club: target.club || '海外俱乐部', substance: substance, stages: stages, turn: s.turn });
        if (ad.banned.length > 12) ad.banned.length = 12;
        res.positives = 1; res.newBans.push({ name: target.name, stages: stages, substance: substance });
        applyRawEffects(s, { integrity: -0.4, fanTrust: -0.45, mediaSelf: -0.5, mediaOfficial: -0.3 });
        addNews(s, { source: 'official', title: '反兴奋剂检查通报：' + target.name + '兴奋剂检测呈阳性，被禁赛 ' + stages + ' 个阶段', summary: '中国反兴奋剂中心通报，' + (target.club || '海外俱乐部') + '球员' + target.name + '在赛外检查中被查出' + substance + '阳性，依据反兴奋剂规则被禁赛 ' + stages + ' 个阶段并取消相关比赛成绩。' + (dopingRing ? ' 调查还发现，该球员近期与退役人员经营的地下药贩渠道有接触，反兴奋剂机构与公安已顺线追查。' : ''), tone: 'neg', tag: '反兴奋剂' });
        res.note = target.name + '兴奋剂阳性，禁赛 ' + stages + ' 阶段';
      }
    } else {
      if (chance(s, 0.08)) {
        applyRawEffects(s, { integrity: -0.15, fanTrust: -0.1 });
        addNews(s, { source: 'self', title: '反兴奋剂检查缺位引质疑：多支球队赛外飞行检查“零记录”', summary: '媒体统计发现，本赛季职业联赛赛外兴奋剂检查次数少得可怜，多支球队没有任何抽检记录。专家呼吁建立常态化检测、行踪申报与生物护照制度。', tone: 'neg', tag: '反兴奋剂' });
        res.note = '检测缺位引质疑';
      }
    }
    if (ad.welfare) applyRawEffects(s, { players: 0.06, fanTrust: 0.04 });
    ad.lastReport = res;
    ad.history.unshift({ turn: s.turn, text: '反兴奋剂抽检 ' + res.testsThis + ' 例，阳性 ' + res.positives + ' 例' + (ad.education ? '；教育与生物护照已启用' : '') + (ad.welfare ? '；球员保障体系运行中' : '') });
    if (ad.history.length > 10) ad.history.length = 10;
    return res;
  }
  function getAntidopingOverview(s) {
    const ad = ensureAntidopingState(s);
    return { state: ad, stats: { program: ad.program, education: ad.education, passport: ad.passport, welfare: ad.welfare, whereaboutsOk: ad.whereaboutsOk, tests: ad.tests, positives: ad.positives, bannedCount: ad.banned.length }, banned: ad.banned.slice(0, 10), history: ad.history.slice(0, 8), lastReport: ad.lastReport };
  }

  /* ---------- 外部冲击 ---------- */
  const P1_SHOCKS = [
    { id: 'property_downturn', name: '房地产深度调整', glyph: '房', weight: 1.1, duration: 2, factor: 0.95, desc: '房企现金流收紧、地方土地出让收入下滑，房地产企业赞助与足球城投资意愿下降，俱乐部营收承压。' },
    { id: 'pandemic', name: '公共卫生事件 · 空场与赛会制', glyph: '疫', weight: 0.7, duration: 2, factor: 0.92, desc: '公共事件导致联赛空场或赛会制，门票、比赛日消费与粉丝经济大幅下降，俱乐部现金流吃紧。' },
    { id: 'economic_slowdown', name: '经济放缓与消费收缩', glyph: '缓', weight: 1.1, duration: 2, factor: 0.96, desc: '企业缩减广告预算，赞助与商业收入下滑，俱乐部与联赛经营压力增大。' },
    { id: 'geopolitical', name: '国际环境与外交摩擦', glyph: '外', weight: 0.7, duration: 2, factor: 0.98, desc: '国际关系紧张影响外企投资、球员留洋与洲际赛事交流，海外联赛合作收紧。' },
    { id: 'natural_disaster', name: '自然灾害与极端天气', glyph: '灾', weight: 0.6, duration: 1, factor: 0.97, desc: '极端天气或自然灾害影响比赛日、场馆与城市项目进度，应急支出增加。' }
  ];
  function ensureExternalState(s) {
    if (!s.external) s.external = { active: [], history: [], lastShockTurn: -9, crisisReadyUntil: -1 };
    const ex = s.external;
    if (!Array.isArray(ex.active)) ex.active = [];
    if (!Array.isArray(ex.history)) ex.history = [];
    if (typeof ex.lastShockTurn !== 'number') ex.lastShockTurn = -9;
    if (typeof ex.crisisReadyUntil !== 'number') ex.crisisReadyUntil = -1;
    return ex;
  }
  function getActiveShockIds(s) { return ((s.external && s.external.active) || []).map(function (a) { return a.id; }); }
  function getExternalFinanceFactor(s) {
    const ex = ensureExternalState(s);
    let factor = 1; const mitigated = ex.crisisReadyUntil >= s.turn;
    ex.active.forEach(function (a) {
      const def = P1_SHOCKS.filter(function (d) { return d.id === a.id; })[0];
      if (def && def.factor) { const f = def.factor; factor *= mitigated ? 1 - (1 - f) * 0.5 : f; }
    });
    return factor;
  }
  function triggerExternalShock(s, id) {
    const ex = ensureExternalState(s);
    const def = P1_SHOCKS.filter(function (d) { return d.id === id; })[0]; if (!def) return null;
    const a = { id: def.id, name: def.name, glyph: def.glyph, desc: def.desc, remaining: def.duration, startedTurn: s.turn };
    ex.active.push(a);
    ex.history.unshift({ turn: s.turn, type: 'start', id: def.id, text: '外部冲击：' + def.name + '发生（预计持续 ' + def.duration + ' 个阶段）', tone: 'neg' });
    if (ex.history.length > 16) ex.history.length = 16;
    addNews(s, { source: 'pro', title: '外部冲击：' + def.name, summary: def.desc + ' 足协与职业联盟需启动应急预案，稳定联赛与俱乐部经营。', tone: 'neg', tag: '宏观' });
    return a;
  }
  function updateExternalAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    const ex = ensureExternalState(s);
    const mitigated = ex.crisisReadyUntil >= s.turn;
    const sev = mitigated ? 0.5 : 1;
    let newShock = null;
    if (!ex.active.length && (s.turn - ex.lastShockTurn) >= 3 && chance(s, 0.22)) {
      let totalW = 0; P1_SHOCKS.forEach(function (d) { totalW += d.weight; });
      let r = nextRand(s) * totalW, picked = P1_SHOCKS[0];
      for (let i = 0; i < P1_SHOCKS.length; i++) { r -= P1_SHOCKS[i].weight; if (r <= 0) { picked = P1_SHOCKS[i]; break; } }
      newShock = triggerExternalShock(s, picked.id);
      ex.lastShockTurn = s.turn;
    }
    const remain = [], activeNames = [];
    ex.active.forEach(function (a) {
      activeNames.push(a.name);
      if (a.id === 'property_downturn') {
        const items = s.enterprises && s.enterprises.items ? s.enterprises.items : {};
        ENTERPRISES.filter(function (e) { return e.sector === 'realestate'; }).forEach(function (e) { const it = items[e.id]; if (it) { it.relation = clamp(round1(it.relation - 4 * sev), 0, 100); it.willing = clamp(round1(it.willing - 5 * sev), 8, 96); } });
        applyRawEffects(s, { commercial: round2(-0.3 * sev), leagueHealth: round2(-0.12 * sev) });
      } else if (a.id === 'pandemic') {
        applyRawEffects(s, { fanTrust: round2(-0.35 * sev), commercial: round2(-0.35 * sev), leagueHealth: round2(-0.18 * sev) });
      } else if (a.id === 'economic_slowdown') {
        applyRawEffects(s, { commercial: round2(-0.3 * sev), fanTrust: round2(-0.12 * sev) });
        const items = s.enterprises && s.enterprises.items ? s.enterprises.items : {};
        ENTERPRISES.forEach(function (e) { const it = items[e.id]; if (it && e.sector !== 'soe') it.willing = clamp(round1(it.willing - 2 * sev), 8, 96); });
      } else if (a.id === 'geopolitical') {
        const items = s.enterprises && s.enterprises.items ? s.enterprises.items : {};
        ENTERPRISES.filter(function (e) { return e.sector === 'foreign'; }).forEach(function (e) { const it = items[e.id]; if (it) { it.relation = clamp(round1(it.relation - 5 * sev), 0, 100); it.willing = clamp(round1(it.willing - 7 * sev), 8, 96); } });
        if (s.overseas && s.overseas.leagues) Object.keys(s.overseas.leagues).forEach(function (k) { s.overseas.leagues[k].relation = clamp(round1(s.overseas.leagues[k].relation - 2 * sev), 0, 100); });
        applyRawEffects(s, { commercial: round2(-0.18 * sev), mediaSelf: round2(-0.15 * sev) });
      } else if (a.id === 'natural_disaster') {
        applyRawEffects(s, { fanTrust: round2(-0.15 * sev), leagueHealth: round2(-0.08 * sev) });
        s.funds = round1(Math.max(0, s.funds - 0.4 * sev));
      }
      a.remaining -= 1;
      if (a.remaining <= 0) ex.history.unshift({ turn: s.turn, type: 'end', id: a.id, text: a.name + '影响逐步消退，联赛与市场开始恢复', tone: 'pos' });
      else remain.push(a);
    });
    ex.active = remain;
    if (ex.history.length > 16) ex.history.length = 16;
    const rep = { active: activeNames, newShock: newShock ? newShock.name : null, mitigated: mitigated, readyUntil: ex.crisisReadyUntil };
    ex.lastReport = rep;
    if (newShock) addNews(s, { source: 'official', title: '足协启动应急预案应对' + newShock.name, summary: '足协与职业联盟召开紧急会议，研究赛程调整、俱乐部纾困与转播保底方案，努力把外部冲击对联赛和青训的影响降到最低。', tone: 'neu', tag: '宏观' });
    return rep;
  }
  function getExternalOverview(s) {
    const ex = ensureExternalState(s);
    return { active: ex.active.slice(), history: ex.history.slice(0, 10), lastShockTurn: ex.lastShockTurn, crisisReadyUntil: ex.crisisReadyUntil, lastReport: ex.lastReport, defs: P1_SHOCKS };
  }

  /* ---------- 纪律处罚工具箱 ---------- */
  function ensureSanctionsState(s) {
    if (!s.sanctions) s.sanctions = { active: [], history: [], lastEnforceTurn: -9 };
    const sn = s.sanctions;
    if (!Array.isArray(sn.active)) sn.active = [];
    if (!Array.isArray(sn.history)) sn.history = [];
    if (typeof sn.lastEnforceTurn !== 'number') sn.lastEnforceTurn = -9;
    return sn;
  }
  function hasActiveSanction(s, clubId, type) {
    const sn = ensureSanctionsState(s);
    return sn.active.some(function (a) { return a.clubId === clubId && (!type || a.type === type) && (a.remaining || 0) > 0; });
  }
  function isClubTransferBanned(s, clubId) { return hasActiveSanction(s, clubId, 'transfer_ban'); }
  function addSanction(s, club, type, detail, stages) {
    const sn = ensureSanctionsState(s);
    const cf = ensureClubFinanceState(s);
    const rec = cf.clubs[club.id] || null;
    const map = { points: '扣分', fine: '罚款', transfer_ban: '转会禁令', stadium_ban: '空场/取消主场', revoke: '取消准入资格' };
    const st = { turn: s.turn, clubId: club.id, clubName: club.name, type: map[type] || type, keys: type, detail: detail || '', tone: 'neg' };
    if (type === 'points') {
      club.points = Math.max(0, (club.points || 0) - 3);
      club.strength = clamp(round1((club.strength || 60) - 0.4), 40, 90);
      if (rec) rec.health = clamp(round1(rec.health - 2), 8, 100);
    } else if (type === 'fine') {
      if (rec) rec.debt = round1(rec.debt + 0.3);
    } else if (type === 'revoke') {
      if (rec) { rec.license = 'fail'; rec.arrears = true; rec.health = clamp(round1(rec.health - 5), 8, 100); }
      club.health = clamp(round1((club.health || 60) - 5), 8, 100);
      club.strength = clamp(round1((club.strength || 60) - 1.2), 40, 90);
    } else {
      sn.active.push({ clubId: club.id, clubName: club.name, type: type, remaining: stages || 2, detail: st.detail, startedTurn: s.turn });
    }
    sn.history.unshift(st);
    if (sn.history.length > 30) sn.history.length = 30;
    return st;
  }
  function updateSanctionsAtEndTurn(s, isHalfEnd) {
    if (!isHalfEnd) return null;
    const sn = ensureSanctionsState(s);
    const ended = [];
    sn.active = sn.active.filter(function (a) { a.remaining -= 1; if (a.remaining <= 0) { ended.push(a.clubName + '（' + (a.type === 'transfer_ban' ? '转会禁令' : a.type === 'stadium_ban' ? '空场/取消主场' : a.type) + '）'); return false; } return true; });
    if (ended.length) sn.history.unshift({ turn: s.turn, clubName: '', type: '到期', keys: 'expire', detail: '处罚期满：' + ended.join('、'), tone: 'neu' });
    return { activeCount: sn.active.length, active: sn.active.map(function (a) { return { clubName: a.clubName, type: a.type, remaining: a.remaining }; }), ended: ended };
  }
  function runSanctionEnforce(s) {
    const cf = ensureClubFinanceState(s);
    const list = financeClubsList(s);
    const candidates = [];
    list.forEach(function (club) {
      const rec = cf.clubs[club.id]; if (!rec) return;
      let score = 0;
      if (rec.license === 'fail') score += 4;
      else if (rec.license === 'review') score += 2;
      if (rec.arrears) score += 3;
      if (rec.debt > rec.revenue * 1.8) score += 1;
      if (s.fans && s.fans.pending && s.fans.pending.length) score += 0.2;
      if (score > 0) candidates.push({ club: club, rec: rec, score: score });
    });
    candidates.sort(function (a, b) { return b.score - a.score; });
    const chosen = candidates.slice(0, 4);
    const done = [];
    chosen.forEach(function (x, i) {
      const club = x.club, rec = x.rec;
      let type = 'points';
      if (rec.license === 'fail' && i === 0) type = 'revoke';
      else if (rec.arrears && i % 3 === 1) type = 'transfer_ban';
      else if (rec.debt > rec.revenue * 1.6 && i % 3 === 2) type = 'stadium_ban';
      else if (rec.license === 'review') type = 'points';
      else if (rec.wageBill > rec.revenue * 1.1) type = 'fine';
      else type = 'points';
      const detail = type === 'revoke' ? '准入不合格且欠薪未清，取消下赛季准入资格（由低级别俱乐部递补）' : type === 'points' ? '财务违规/欠薪未清，扣除联赛积分 3 分' : type === 'transfer_ban' ? '欠薪与阴阳合同问题，禁止两个转会窗注册新球员' : type === 'stadium_ban' ? '债务与经营违规，主场空场两场并核减主场收入' : '工资超支与财务违规，处以罚款';
      addSanction(s, club, type, detail);
      done.push(club.name + '（' + ({ revoke: '取消准入资格', points: '扣 3 分', transfer_ban: '转会禁令 2 窗', stadium_ban: '空场 2 场', fine: '罚款' }[type]) + '）');
    });
    const sn = ensureSanctionsState(s);
    sn.lastEnforceTurn = s.turn;
    if (done.length) {
      addNews(s, { source: 'official', title: '足协纪律处罚通报：' + done.length + ' 家俱乐部被处罚', summary: '足协纪律委员会依据准入、欠薪与赛风赛纪规定，对' + done.join('、') + '作出处罚。独立纪律与仲裁制度越完善，处罚越能得到俱乐部与球迷认可。', tone: 'neu', tag: '联赛' });
    } else {
      addNews(s, { source: 'official', title: '赛风赛纪专项整治：未发现应处罚俱乐部，重申欠薪与财务红线', summary: '足协开展赛风赛纪与俱乐部合规专项检查，未发现需要立即处罚的俱乐部，但重申欠薪、阴阳合同、看台暴力与歧视的零容忍态度。', tone: 'pos', tag: '联赛' });
    }
    return done.length ? '纪律处罚：' + done.join('、') : '赛风赛纪整治完成：未发现需立即处罚的俱乐部，但形成震慑';
  }
  function getSanctionsOverview(s) {
    const sn = ensureSanctionsState(s);
    return { active: sn.active.slice(), history: sn.history.slice(0, 12), lastEnforceTurn: sn.lastEnforceTurn };
  }

  /* ---------- P1/P2 行动状态与执行 ---------- */
  function getP1ActionState(s, id) {
    const soc = ensureSocietyState(s), ad = ensureAntidopingState(s), edu = ensureEduReformState(s), ext = ensureExternalState(s);
    if (id === 'club_membership' && (soc.actions.membership || 0) >= 16) return { ok: false, reason: '全部 16 家俱乐部已建立会员制与社区股权' };
    if (id === 'ticket_integrity' && soc.actions.ticketIntegrity) return { ok: false, reason: '票务实名制与反黄牛制度已经建立' };
    if (id === 'stadium_safety' && soc.actions.stadiumSafety) return { ok: false, reason: '看台安保与反歧视行动计划已经建立' };
    if (id === 'stadium_asset' && soc.actions.stadiumAsset) return { ok: false, reason: '球场资产运营与社区共享机制已经建立' };
    if (id === 'antidoping_program' && ad.program) return { ok: false, reason: '反兴奋剂检测与行踪申报制度已经建立' };
    if (id === 'antidoping_edu' && ad.education) return { ok: false, reason: '反兴奋剂教育与生物护照已经建立' };
    if (id === 'player_welfare' && ad.welfare) return { ok: false, reason: '球员保障体系已经建立' };
    if (id === 'national_calendar' && s.flags && s.flags.nationalCalendar) return { ok: false, reason: '国家队征召与赛历协调机制已经建立' };
    if (id === 'edu_channel' && edu.channels) return { ok: false, reason: '升学通道改革已经落地' };
    if (id === 'dual_registration' && edu.dualRegistration) return { ok: false, reason: '学籍与双重注册改革已经落地' };
    if (id === 'pe_coach' && edu.peTeacher) return { ok: false, reason: '基层教练编制与体育教师待遇政策已经落地' };
    if (id === 'campus_insurance' && edu.insurance) return { ok: false, reason: '校园足球保险与运动康复体系已经建立' };
    if (id === 'youth_protection' && edu.ageAudit) return { ok: false, reason: '青少年保护与年龄审核机制已经建立' };
    if (id === 'crisis_response' && ext.crisisReadyUntil > (s.turn + 1)) return { ok: false, reason: '应急方案仍在有效期内，暂无需重复部署' };
    return { ok: true, reason: '' };
  }
  function pushP1History(s, type, text, tone) {
    const soc = ensureSocietyState(s);
    soc.history.unshift({ turn: s.turn, type: type || 'society', text: text, tone: tone || 'neu' });
    if (soc.history.length > 12) soc.history.length = 12;
  }
  function runP1Action(s, actionId) {
    const soc = ensureSocietyState(s);
    if (actionId === 'club_membership') {
      soc.actions.membership = Math.min(16, (soc.actions.membership || 0) + 4); soc.membershipClubs = soc.actions.membership;
      addNews(s, { source: 'official', title: '俱乐部会员制与社区股权试点：' + soc.membershipClubs + ' 家俱乐部向球迷开放会员与社区股权', summary: '试点俱乐部推出会员制、社区股权与球迷信托，球迷可以参与俱乐部事务、购买会员权益并监督财务，俱乐部真正扎根城市社区。', tone: 'pos', tag: '联赛' });
      pushP1History(s, 'fan', '俱乐部会员制与社区股权扩至 ' + soc.membershipClubs + ' 家', 'pos');
      return '俱乐部会员制与社区股权：会员制俱乐部达到 ' + soc.membershipClubs + ' 家，球迷信任与俱乐部社区属性提升';
    }
    if (actionId === 'ticket_integrity') {
      soc.actions.ticketIntegrity = true; soc.ticketIntegrity = clamp(round1(soc.ticketIntegrity + 15), 0, 100);
      addNews(s, { source: 'official', title: '票务实名制与官方转售平台上线：打击黄牛与假票', summary: '足协与职业联盟推出实名制球票、动态票价与官方转售平台，热门场次实行抽签购票，黄牛倒票与假票空间被大幅压缩。', tone: 'pos', tag: '球迷' });
      pushP1History(s, 'fan', '票务实名制与反黄牛制度建立', 'pos');
      return '票务实名制与反黄牛制度建立：真正想看球的球迷更容易买到票';
    }
    if (actionId === 'stadium_safety') {
      soc.actions.stadiumSafety = true; soc.stadiumSafety = clamp(round1(soc.stadiumSafety + 12), 0, 100); soc.antiDiscrimination = clamp(round1(soc.antiDiscrimination + 12), 0, 100); soc.fanGroups = clamp(round1(soc.fanGroups + 6), 0, 100);
      addNews(s, { source: 'official', title: '看台安保与反歧视行动计划启动：暴力与歧视将被黑名单与空场处罚', summary: '足协联合公安、俱乐部与球迷组织建立看台安保标准、客队球迷隔离与反歧视机制，对暴力、种族歧视与辱骂行为实行黑名单与空场处罚。', tone: 'pos', tag: '球迷' });
      pushP1History(s, 'fan', '看台安保与反歧视行动计划建立', 'pos');
      return '看台安保与反歧视行动计划建立：球场更安全，歧视与暴力有明确处罚依据';
    }
    if (actionId === 'stadium_asset') {
      soc.actions.stadiumAsset = true; soc.stadiumAsset = clamp(round1(soc.stadiumAsset + 15), 0, 100); soc.facilities = clamp(round1(soc.facilities + 3), 0, 100);
      addNews(s, { source: 'official', title: '球场资产运营与社区共享：专业球场向市民与校园分时开放', summary: '足协推动专业球场多功能运营，比赛日之外向社区、校园与业余联赛分时开放，球场从“比赛日资产”变成城市公共空间，也为俱乐部带来新收入。', tone: 'pos', tag: '球迷' });
      pushP1History(s, 'fan', '球场资产运营与社区共享机制建立', 'pos');
      return '球场资产运营与社区共享机制建立：球场利用率与俱乐部非比赛日收入提升';
    }
    if (actionId === 'county_football') {
      soc.countyCoverage = clamp(round1(soc.countyCoverage + 6), 0, 100); soc.facilities = clamp(round1(soc.facilities + 3), 0, 100); soc.actions.county = true;
      addNews(s, { source: 'official', title: '县域足球与乡村球场建设推进：县县有联赛、镇镇有球场', summary: '足协支持县域和乡镇建设小型球场、组建草根球队与县区联赛，让足球走出大城市与专业体校，扩大足球人口。', tone: 'pos', tag: '社会足球' });
      pushP1History(s, 'society', '县域足球与乡村球场：县级覆盖率升至 ' + Math.round(soc.countyCoverage) + '%', 'pos');
      return '县域足球与乡村球场推进：县级足球覆盖率 ' + Math.round(soc.countyCoverage) + '%';
    }
    if (actionId === 'community_league') {
      soc.community = clamp(round1(soc.community + 6), 0, 100); soc.workers = clamp(round1(soc.workers + 6), 0, 100); soc.actions.community = true;
      addNews(s, { source: 'official', title: '城市社区与职工联赛扩面：单位组队、社区报名、周末开赛', summary: '足协与工会、社区合作推广城市社区联赛与职工联赛，降低参赛门槛，让更多成年人重新走上球场。', tone: 'pos', tag: '社会足球' });
      pushP1History(s, 'society', '城市社区与职工联赛扩大，社区指数 ' + Math.round(soc.community), 'pos');
      return '城市社区与职工联赛扩大：社区与职工足球基础更厚实';
    }
    if (actionId === 'five_a_side') {
      soc.fiveASide = clamp(round1(soc.fiveASide + 8), 0, 100); soc.beach = clamp(round1(soc.beach + 7), 0, 100); soc.actions.fiveASide = true;
      addNews(s, { source: 'official', title: '五人制与沙滩足球推广：城市联赛与校园五人制同步启动', summary: '足协推动五人制、沙滩足球场地建设与城市联赛，提升青少年脚下技术与全民参与度，也为职业球员提供更多技术训练场景。', tone: 'pos', tag: '社会足球' });
      pushP1History(s, 'society', '五人制与沙滩足球推广，五人制指数 ' + Math.round(soc.fiveASide), 'pos');
      return '五人制与沙滩足球推广：五人制指数 ' + Math.round(soc.fiveASide) + '，群众参与与技术基础提升';
    }
    if (actionId === 'disabled_football') {
      soc.disabled = clamp(round1(soc.disabled + 10), 0, 100); soc.actions.disabled = true;
      addNews(s, { source: 'official', title: '残障足球与公益足球计划启动：盲人足球、轮椅足球走进社区', summary: '足协支持盲人足球、聋人足球、轮椅足球与乡村公益足球项目，让足球的公共价值被更多人看见。', tone: 'pos', tag: '社会足球' });
      pushP1History(s, 'society', '残障足球与公益足球计划启动，残障足球指数 ' + Math.round(soc.disabled), 'pos');
      return '残障足球与公益足球计划启动：足球的公益底色更鲜明';
    }
    if (actionId === 'national_games') {
      soc.actions.nationalGames = true;
      addNews(s, { source: 'official', title: '全运会与省运会足球改革：调整年龄组与地方考核，鼓励人才输送', summary: '全运会、省运会足球项目调整年龄组与计分方式，鼓励地方体育局与俱乐部联合培养、向国字号输送人才，遏制“为全运囤人、改年龄”等乱象。', tone: 'pos', tag: '社会足球' });
      pushP1History(s, 'society', '全运会与省运会足球改革落地', 'pos');
      return '全运会与省运会足球改革落地：地方体育局更有动力做长期青训与输送';
    }
    if (actionId === 'regional_fund') {
      const r = ensureRegionsState(s);
      r.fundCount = (r.fundCount || 0) + 1; r.fundUsed = round1((r.fundUsed || 0) + 2.0);
      const avg = r.avgIndex || 55;
      const boosted = [];
      r.list.forEach(function (x) {
        if (x.index < avg - 3) {
          x.football = clamp(round1(x.football + 4), 20, 95); x.youth = clamp(round1(x.youth + 4), 20, 95); x.fans = clamp(round1(x.fans + 2), 20, 95); x.localDebt = round1(Math.max(25, x.localDebt - 0.8)); x.support = clamp(round1(x.support + 4), 15, 95);
          boosted.push(x.name);
        }
      });
      refreshRegionStats(s);
      r.history.unshift({ turn: s.turn, text: '区域足球均衡发展基金第 ' + r.fundCount + ' 期：重点支持' + (boosted.length ? boosted.join('、') : '中西部与东北地区') });
      if (r.history.length > 10) r.history.length = 10;
      addNews(s, { source: 'official', title: '区域足球均衡发展基金拨付：重点支持' + (boosted.length ? boosted.join('、') : '中西部与东北地区'), summary: '足协向足球基础薄弱地区拨付专项基金，用于球场、青训中心、基层教练与地方联赛，缓解地方足球债务压力，缩小区域差距。', tone: 'pos', tag: '社会足球' });
      pushP1History(s, 'society', '区域均衡基金支持' + (boosted.length ? boosted.join('、') : '欠发达地区'), 'pos');
      return '区域均衡基金：重点支持' + (boosted.length ? boosted.join('、') : '中西部与东北地区') + '，区域足球指数差距缩小';
    }
    if (actionId === 'antidoping_program') {
      const ad = ensureAntidopingState(s); ad.program = true; ad.whereaboutsOk = true;
      addNews(s, { source: 'official', title: '反兴奋剂检测与行踪申报制度上线：赛内赛外抽检常态化', summary: '足协委托中国反兴奋剂中心与第三方机构开展赛内赛外检查，职业球员须按规定申报行踪信息，逃避检查将按违规处理。', tone: 'pos', tag: '反兴奋剂' });
      pushP1History(s, 'welfare', '反兴奋剂检测与行踪申报制度建立', 'pos');
      return '反兴奋剂检测与行踪申报制度上线：每半年将进行赛内赛外抽检';
    }
    if (actionId === 'antidoping_edu') {
      const ad = ensureAntidopingState(s); ad.education = true; ad.passport = true;
      addNews(s, { source: 'official', title: '反兴奋剂教育与运动员生物护照启动：从源头减少误服与故意用药', summary: '足协对球员、教练与队医开展反兴奋剂教育，建立球员生物护照与治疗用药豁免审核，严查“误服”借口与故意使用兴奋剂行为。', tone: 'pos', tag: '反兴奋剂' });
      pushP1History(s, 'welfare', '反兴奋剂教育与生物护照建立', 'pos');
      return '反兴奋剂教育与生物护照建立：阳性风险下降，球员用药更规范';
    }
    if (actionId === 'player_welfare') {
      const ad = ensureAntidopingState(s); ad.welfare = true;
      (s.players || []).forEach(function (p) { p.form = clamp(round1((p.form || 60) + 3), 30, 98); p.discipline = clamp(round1((p.discipline || 60) + 3), 0, 100); });
      addNews(s, { source: 'official', title: '球员心理健康、伤病保险与退役保障体系建立', summary: '足协与球员工会推出球员心理健康热线、伤病保险、欠薪法律援助与退役转型保障，让球员敢于对欠薪、假球与过度比赛说“不”。', tone: 'pos', tag: '球员' });
      pushP1History(s, 'welfare', '球员心理健康、保险与退役保障体系建立', 'pos');
      return '球员保障体系建立：球员状态与自律提升，伤病与场外风险下降';
    }
    if (actionId === 'cup_az_support') {
      const cups = ensureCupsState(s); cups.supportCount = (cups.supportCount || 0) + 1;
      cups.asia.coefficient = clamp(round1(cups.asia.coefficient + 1), 20, 98);
      addNews(s, { source: 'official', title: '足协杯扩军与亚冠保障方案：低级别与业余球队同场，亚冠队获赛程与奖金支持', summary: '足协杯进一步向中冠、业余与校园球队开放；足协为亚冠参赛队协调赛程、提供奖金与后勤保障，鼓励中超球队在亚洲赛场全力争胜。', tone: 'pos', tag: '联赛' });
      pushP1History(s, 'league', '足协杯扩军与亚冠保障（累计 ' + cups.supportCount + ' 期）', 'pos');
      return '足协杯扩军与亚冠保障：杯赛覆盖面与亚冠竞争力提升';
    }
    if (actionId === 'national_calendar') {
      s.flags.nationalCalendar = true;
      if (s.national && s.national.squadMeta) s.national.squadMeta.conflicts = [];
      addNews(s, { source: 'official', title: '国家队征召与俱乐部赛历协调机制建立：国际比赛窗口、放人补偿与伤病保险落地', summary: '足协与国际足联比赛窗口、中超俱乐部与海外联赛建立征召协调机制，明确放人补偿、伤病保险与归队时间，减少俱乐部拒放与国脚疲劳。', tone: 'pos', tag: '国家队' });
      pushP1History(s, 'national', '国家队征召与俱乐部赛历协调机制建立', 'pos');
      return '国家队征召协调机制建立：俱乐部拒放与国脚疲劳冲突将明显减少';
    }
    if (actionId === 'edu_channel') {
      const e = ensureEduReformState(s); e.channels = true;
      addNews(s, { source: 'official', title: '升学通道打通：中考体育足球、高考体育单招与高校高水平运动队衔接', summary: '足球特长生升学通道进一步打通：中考体育增加足球选项，高考体育单招与高校高水平运动队扩大足球招生，让踢球的孩子看得到升学出路。', tone: 'pos', tag: '青训' });
      pushP1History(s, 'edu', '升学通道（中考/高考单招/高水平运动队）落地', 'pos');
      return '升学通道打通：家长更愿意让孩子踢球，青训人口与体教融合提升';
    }
    if (actionId === 'dual_registration') {
      const e = ensureEduReformState(s); e.dualRegistration = true;
      addNews(s, { source: 'official', title: '学籍与双重注册改革：校园校队与俱乐部梯队可同时注册、学分互认', summary: '教育部门与足协推动学籍与俱乐部青训双重注册、文化课学分互认，解决“踢球还是读书”的二选一难题，让青训球员不再过早离开校园。', tone: 'pos', tag: '青训' });
      pushP1History(s, 'edu', '学籍与双重注册改革落地', 'pos');
      return '学籍与双重注册改革：校园与俱乐部青训之间的墙被打通';
    }
    if (actionId === 'pe_coach') {
      const e = ensureEduReformState(s); e.peTeacher = true;
      addNews(s, { source: 'official', title: '基层教练编制与体育教师待遇落实：退役球员进校园有了正式岗位', summary: '足协与教育、人社部门推动基层足球教练编制、职称与体育教师待遇落实，吸引退役球员与专业教练进入校园和县区青训。', tone: 'pos', tag: '青训' });
      pushP1History(s, 'edu', '基层教练编制与体育教师待遇政策落地', 'pos');
      return '基层教练编制与待遇落实：校园与县区青训有了稳定师资';
    }
    if (actionId === 'campus_insurance') {
      const e = ensureEduReformState(s); e.insurance = true;
      addNews(s, { source: 'official', title: '校园足球保险与运动康复体系建立：学校敢开课、家长敢放手', summary: '足协与教育、保险机构完善校园足球意外伤害保险、校医与运动康复体系，降低学校与家长的后顾之忧。', tone: 'pos', tag: '青训' });
      pushP1History(s, 'edu', '校园足球保险与运动康复体系建立', 'pos');
      return '校园足球保险与康复体系建立：校园足球覆盖面与家长支持度提升';
    }
    if (actionId === 'youth_protection') {
      const e = ensureEduReformState(s); e.ageAudit = true;
      addNews(s, { source: 'official', title: '青少年保护与年龄审核机制建立：骨龄抽检、监护人同意与受教育权保障', summary: '足协建立青少年球员注册年龄审核、骨龄抽检、监护人同意与受教育权保障制度，打击改年龄、黑经纪与未成年违规留洋。', tone: 'pos', tag: '青训' });
      pushP1History(s, 'edu', '青少年保护与年龄审核机制建立', 'pos');
      return '青少年保护与年龄审核机制建立：改年龄与黑经纪空间被压缩';
    }
    if (actionId === 'crisis_response') {
      const ext = ensureExternalState(s);
      ext.crisisReadyUntil = s.turn + 3;
      const before = ext.active.length;
      ext.active.forEach(function (a) { a.remaining = Math.max(0, a.remaining - 1); });
      ext.active = ext.active.filter(function (a) { return a.remaining > 0; });
      const reduced = before - ext.active.length;
      ext.history.unshift({ turn: s.turn, text: '足协启动联赛纾困与应急方案：未来 3 个阶段外部冲击影响减半' + (reduced ? '，并提前结束 ' + reduced + ' 项冲击' : ''), tone: 'pos' });
      addNews(s, { source: 'official', title: '足协启动联赛纾困与外部冲击应急方案', summary: '足协与职业联盟设立纾困基金、协调赛程与转播保底，并提前储备应急预案：未来三个半年阶段外部冲击对联赛与俱乐部的影响减半，部分冲击提前消退。', tone: 'pos', tag: '宏观' });
      pushP1History(s, 'macro', '联赛纾困与应急方案启动（未来 3 个阶段冲击减半）', 'pos');
      return '联赛纾困与应急方案启动：未来 3 个阶段外部冲击影响减半' + (reduced ? '，提前结束 ' + reduced + ' 项冲击' : '');
    }
    if (actionId === 'sanction_enforce') {
      const msg = runSanctionEnforce(s);
      pushP1History(s, 'law', '纪律处罚与赛风赛纪整治：' + msg, 'neu');
      return msg;
    }
    return '';
  }

  /* ============================================================
   * 新版本扩展：姓名与发展倾向、政策失败重试、黄金一代上限、接班人复出竞选
   * ============================================================ */
  function normalizeProfile(input) {
    input = input || {};
    const dirs = D.DIRECTIONS || [];
    const valid = function (id) { return !!(D.DIRECTION_MAP && D.DIRECTION_MAP[id]); };
    let name = String(input.name == null ? '' : input.name).trim().replace(/\s+/g, ' ');
    if (!name) name = '陈远';
    if (name.length > 12) name = name.slice(0, 12);
    let primary = valid(input.primary) ? input.primary : (dirs[0] ? dirs[0].id : 'grassroots');
    let secondary = valid(input.secondary) ? input.secondary : (primary === 'media' ? 'players' : 'media');
    if (secondary === primary) secondary = dirs.filter(function (d) { return d.id !== primary; })[0] ? dirs.filter(function (d) { return d.id !== primary; })[0].id : null;
    return { name: name, primary: primary, secondary: secondary, createdAt: input.createdAt || null };
  }
  function directionName(id) { return (D.DIRECTION_MAP && D.DIRECTION_MAP[id]) ? D.DIRECTION_MAP[id].name : id; }
  function directionPartyName(id) { return (D.DIRECTION_MAP && D.DIRECTION_MAP[id]) ? D.DIRECTION_MAP[id].title : id; }
  function getPolicyDirectionAffinity(s, policy) {
    if (!policy) return { primary: false, secondary: false, score: 0, direction: null, label: '无倾向加成' };
    const prof = normalizeProfile(s && s.profile);
    const match = function (dirId) {
      const d = D.DIRECTION_MAP ? D.DIRECTION_MAP[dirId] : null;
      if (!d) return false;
      if ((d.policyIds || []).indexOf(policy.id) >= 0) return true;
      // 青训两类政策（职业青训 / 体育教育）优先匹配 grassroots/edu；其余按方向 domains
      if (isYouthDomain(policy.domain)) {
        if (['grassroots', 'edu'].indexOf(dirId) >= 0) return true;
        return false;
      }
      if ((d.domains || []).indexOf(policy.domain) >= 0) return true;
      return false;
    };
    const primary = match(prof.primary), secondary = prof.secondary ? match(prof.secondary) : false;
    return { primary: primary, secondary: secondary, score: primary ? 1 : secondary ? 0.5 : 0, direction: primary ? prof.primary : secondary ? prof.secondary : null, label: primary ? '契合主倾向「' + directionName(prof.primary) + '」' : secondary ? '契合次倾向「' + directionName(prof.secondary) + '」' : '与你的发展倾向不直接相关' };
  }
  function getActionDirectionAffinity(s, act) {
    if (!act) return { primary: false, secondary: false, score: 0, direction: null };
    const prof = normalizeProfile(s && s.profile);
    const match = function (dirId) {
      const d = D.DIRECTION_MAP ? D.DIRECTION_MAP[dirId] : null;
      if (!d) return false;
      return (d.sections || []).indexOf(act.section) >= 0 || (d.policyIds || []).indexOf(act.id) >= 0;
    };
    const primary = match(prof.primary), secondary = prof.secondary ? match(prof.secondary) : false;
    return { primary: primary, secondary: secondary, score: primary ? 1 : secondary ? 0.5 : 0, direction: primary ? prof.primary : secondary ? prof.secondary : null };
  }

  /* ---------- 政策实施：命名计划、成功率与失败重试 ---------- */
  function ensurePolicyPlans(s) {
    if (!s.policyPlans || typeof s.policyPlans !== 'object') s.policyPlans = {};
    return s.policyPlans;
  }
  function getPolicyPlanName(policy, lvl, attemptIdx) {
    const lv = policy.levels[lvl]; if (!lv) return policy.name;
    const idx = Math.max(0, attemptIdx || 0);
    let name = lv.name + '行动计划';
    if (policy.id === 'youth_scouting' || policy.id === 'elite_youth_plan' || policy.id === 'school_sports' || policy.id === 'girls_youth' || policy.id === 'youth_wellbeing' || policy.id === 'campus_football' || policy.id === 'dual_track' || policy.id === 'coach_pipeline' || policy.id === 'youth_league' || policy.id === 'youth_compensation' || policy.id === 'low_age_tech' || policy.id === 'keep_kids_path') name = lv.name + '专项计划';
    if (idx > 0) name += '（修订第 ' + (idx + 1) + ' 版）';
    return name;
  }
  function computePolicySuccessChance(s, policy, lvl, ld, pl, dirAff) {
    const diff = s.difficulty || 'standard';
    let p = 0.68 + (diff === 'trial' ? 0.10 : diff === 'hard' ? -0.10 : 0);
    p += lvl === 0 ? 0.06 : lvl === 2 ? -0.05 : 0;
    p += Math.min(0.42, (pl && pl.failures ? pl.failures : 0) * 0.12);
    p += dirAff && dirAff.primary ? 0.12 : dirAff && dirAff.secondary ? 0.06 : 0;
    p += clamp((s.political - 50) * 0.003, -0.10, 0.10);
    if (s.law) p += clamp(((s.law.capacity || 45) - 45) * 0.002, -0.06, 0.10) + clamp(((s.law.ruleOfLaw || 40) - 45) * 0.0015, -0.05, 0.06);
    const facKeys = Object.keys(ld.factions || {});
    if (facKeys.length) {
      let avg = 0; facKeys.forEach(function (k) { avg += (s.factions[k] || 50); }); avg /= facKeys.length;
      p += (avg - 50) * 0.004;
      let against = 0; facKeys.forEach(function (k) { if ((ld.factions[k] || 0) < -1 || (s.factions[k] || 50) < 42) against++; });
      p -= Math.min(0.18, against * 0.045);
    }
    if (typeof getFactionResistance === 'function') { try { p -= (getFactionResistance(s).penalty || 0) * 0.85; } catch (e) {} }
    if (policy.domain === 'economy' || policy.domain === 'league') {
      p += clamp((s.metrics.commercial - 50) * 0.004 + (s.metrics.leagueHealth - 50) * 0.002, -0.08, 0.10);
      const shocks = (s.external && Array.isArray(s.external.active)) ? s.external.active.length : 0;
      if (shocks) p -= Math.min(0.15, shocks * 0.05);
    } else if (isYouthDomain(policy.domain)) {
      p += clamp((s.metrics.campusCoverage - 45) * 0.0015 + (s.metrics.youthQuality - 45) * 0.0015, -0.06, 0.08);
      // 一般青训政策仍受追风少年企业联盟游说拖慢；低龄技术/12岁不断档政策不会被阻断，只在生效阶段打折
      if (!isLowAgeReformPolicy(policy)) p -= getYouthHypePolicyDrag(s);
    } else if (policy.domain === 'national') {
      p += clamp((s.metrics.seniorStrength - 55) * 0.002, -0.05, 0.06);
    } else if (policy.domain === 'governance') {
      const comp = s.law && s.law.compliance ? s.law.compliance.score : 35;
      p += clamp((comp - 40) * 0.001, -0.05, 0.06);
    }
    // 地方足协配合度与球风匹配：关系低时成功率下降，关系好/球风匹配/共建试点时提升
    p += getLocalFAPolicyModifier(s, policy).chanceDelta;
    // 舆情监督三项（官方媒体评价、自媒体口碑、球迷信任）均在 75 以上：政策实施成功率 +12%
    if (s.metrics.mediaOfficial >= 75 && s.metrics.mediaSelf >= 75 && s.metrics.fanTrust >= 75) p += 0.12;
    return clamp(p, 0.12, 0.95);
  }
  function getPolicyAttemptInfo(s, policyId) {
    const policy = POLICY_MAP[policyId]; if (!policy) return null;
    const lvl = policyLevel(s, policyId);
    if (lvl >= policy.levels.length) return { maxed: true, policyId: policyId };
    const ld = policy.levels[lvl];
    const plans = ensurePolicyPlans(s);
    const pl = plans[policyId] || { attempts: 0, failures: 0, momentum: 0, lastReason: '', planIndex: 0 };
    const dirAff = getPolicyDirectionAffinity(s, policy);
    const resistanceGuard = isLowAgeReformPolicy(policy) ? getLowAgeResistanceInfo(s) : null;
    const localMod = getLocalFAPolicyModifier(s, policy);
    const chance = computePolicySuccessChance(s, policy, lvl, ld, pl, dirAff);
    const publicSupport = !!(s.metrics.mediaOfficial >= 75 && s.metrics.mediaSelf >= 75 && s.metrics.fanTrust >= 75);
    const out = {
      maxed: false, policyId: policyId, policyName: policy.name, level: lvl + 1, levelName: ld.name,
      planName: getPolicyPlanName(policy, lvl, pl.planIndex || 0),
      nextPlanName: getPolicyPlanName(policy, lvl, (pl.planIndex || 0) + 1),
      attempts: pl.attempts || 0, failures: pl.failures || 0, momentum: pl.momentum || 0,
      lastReason: pl.lastReason || '', chance: round2(chance), chancePct: Math.round(chance * 100), rawChance: round3(chance),
      dirAff: dirAff, failCost: round1(getPolicyCost(ld) * 0.3),
      publicSupport: publicSupport, publicSupportBoost: publicSupport ? 12 : 0,
      localFA: {
        avgRelation: localMod.avgRelation, chanceDelta: localMod.chanceDelta, chancePct: Math.round(localMod.chanceDelta * 100),
        effectMul: localMod.effectMul, effectPct: Math.round(localMod.effectMul * 100),
        alignedCount: localMod.alignedCount, alignedNames: localMod.alignedNames,
        pilotCount: localMod.pilotCount, opposeCount: localMod.opposeCount, lowCount: localMod.lowCount,
        penaltyActive: localMod.penaltyActive, bonusActive: localMod.bonusActive, summary: localMod.summary
      }
    };
    if (resistanceGuard) {
      out.resistanceGuard = {
        active: resistanceGuard.active, factor: resistanceGuard.factor, blocked: resistanceGuard.blocked,
        expectation: resistanceGuard.expectation, summary: resistanceGuard.summary
      };
    }
    if (isYouthDomain(policy.domain)) {
      const res = getYouthResourceOverview(s);
      const tier = YOUTH_RESOURCE_TIERS[Math.min(lvl, YOUTH_RESOURCE_TIERS.length - 1)];
      out.youthReq = {
        slot: lvl, label: tier.label, coaches: tier.coaches, quality: tier.quality, bases: tier.bases, stadiums: tier.stadiums,
        have: { coaches: res.coaches, quality: res.coachQuality, bases: res.bases, stadiums: res.stadiums },
        met: res.coaches >= tier.coaches && res.coachQuality >= tier.quality && res.bases >= tier.bases && res.stadiums >= tier.stadiums
      };
    }
    return out;
  }
  function pickPolicyFailureReason(s, policy, ld, dirAff) {
    const ls = s.law || {};
    const dissenting = FACTION_IDS.filter(function (f) { return (s.factions[f] || 0) < (s.difficulty === 'hard' ? 50 : s.difficulty === 'trial' ? 34 : 46); });
    const negKeys = Object.keys(ld.factions || {}).filter(function (k) { return (ld.factions[k] || 0) < -1 || dissenting.indexOf(k) >= 0; });
    const facCandidates = negKeys.length ? negKeys : dissenting;
    const shocks = (s.external && Array.isArray(s.external.active)) ? s.external.active : [];
    const dirStr = dirAff && dirAff.direction ? directionName(dirAff.direction) : '';
    const options = [];
    if (facCandidates.length) {
      const fid = facCandidates[Math.floor(nextRand(s) * facCandidates.length)];
      const fdef = D.FACTIONS[fid] || { name: fid, short: fid };
      options.push({ type: 'faction', faction: fid, weight: 3.2, title: '派系阻挠', text: '「' + fdef.name + '」认为「' + policy.name + ' · ' + ld.name + '」触动自身利益，在执委会与媒体上公开质疑并消极执行，方案暂未通过' });
    }
    if ((policy.domain === 'economy' || policy.domain === 'league') && (shocks.length || s.metrics.commercial < 50 || s.metrics.leagueHealth < 48)) {
      const sh = shocks[0];
      options.push({ type: 'market', weight: 2.5, title: '市场遇冷', text: (sh ? '受「' + sh.name + '」影响' : '受消费与投资收缩影响') + '，赞助商与俱乐部不愿配合，资金与资源未能到位，计划被迫搁置' });
    }
    if (s.metrics.mediaSelf < 52 || s.metrics.fanTrust < 50 || isYouthDomain(policy.domain)) {
      const yhDrag = isYouthDomain(policy.domain) && typeof getYouthHypePolicyDrag === 'function' ? getYouthHypePolicyDrag(s) : 0;
      options.push({ type: 'public', weight: 2.1, title: '舆论与家长质疑', text: '媒体与家长担心“又是运动式改革、换汤不换药”，反对声音与质疑使方案在听证阶段被暂缓' + (yhDrag > 0.02 ? '；「追风少年足球」及其合作企业也表达了不同意见，认为青训改革需要兼顾社会力量与赛事安排' : '') });
    }
    // 地方足协配合不足：关系偏低或匹配球风的地方足协消极应付时，政策在地方执行环节被拖慢
    const lfModFail = getLocalFAPolicyModifier(s, policy);
    if (lfModFail.penaltyActive || lfModFail.opposeCount > 0) {
      const lowNames = (lfModFail.overview.lowList || []).slice(0, 3).map(function (x) { return x.name; }).join('、');
      options.push({ type: 'local', weight: 2.6 + Math.min(3, Math.abs(lfModFail.chanceDelta) * 16), title: '地方足协配合不足', text: '部分地方足协与足协关系偏低' + (lowNames ? '（' + lowNames + '）' : '') + '，青训落地、赛事组织与场地协调推不动，方案在执行环节被拖慢；可先去地方足协页沟通或召开联席会议' });
    }
    if ((ls.capacity || 45) < 55 || s.political < 48 || policy.level >= 2) {
      options.push({ type: 'capacity', weight: 2.1, title: '行政协调不畅', text: '秘书处、地方足协与相关部门会签不畅，执行方案迟迟落不了地，改革被拖入“再研究”' });
    }
    options.push({ type: 'budget', weight: 1.2, title: '预算与程序受阻', text: '财政部门对长期支出与绩效目标提出异议，预算与审批程序未走完，方案暂缓实施' });
    // 倾向不匹配时更容易被质疑
    let total = 0; options.forEach(function (o) { o.weight = Math.max(0.5, o.weight + (dirAff && dirAff.score === 0 ? 0.4 : -0.2)); total += o.weight; });
    let r = nextRand(s) * total, picked = options[0];
    for (let i = 0; i < options.length; i++) { r -= options[i].weight; if (r <= 0) { picked = options[i]; break; } }
    return picked;
  }

  /* ---------- 青训黄金一代上限与冷却 ---------- */
  const YOUTH_GEN_POT = 88;
  const YOUTH_ELITE_POT = 85;
  function ensureYouthGoldenState(y) {
    if (!y) return null;
    if (!y.golden || typeof y.golden !== 'object') y.golden = { lastGoldenTurn: -99, lastEliteTurn: -99, goldenCount: 0, eliteCount: 0, history: [] };
    const g = y.golden;
    if (typeof g.lastGoldenTurn !== 'number') g.lastGoldenTurn = -99;
    if (typeof g.lastEliteTurn !== 'number') g.lastEliteTurn = -99;
    if (typeof g.goldenCount !== 'number') g.goldenCount = 0;
    if (typeof g.eliteCount !== 'number') g.eliteCount = 0;
    if (!Array.isArray(g.history)) g.history = [];
    return g;
  }
  function countYouthPotAtLeast(y, minPot) { return ((y && y.players) || []).filter(function (p) { return (p.potential || 0) >= minPot; }).length; }
  function applyYouthPotentialCap(s, p, y) {
    if (!p || !y) return p;
    const g = ensureYouthGoldenState(y);
    const activeGen = countYouthPotAtLeast(y, YOUTH_GEN_POT);
    const activeElite = countYouthPotAtLeast(y, YOUTH_ELITE_POT);
    const activeHigh = countYouthPotAtLeast(y, 82);
    let orig = p.potential;
    if (p.potential >= YOUTH_GEN_POT) {
      const cooled = (s.turn - (g.lastGoldenTurn == null ? -99 : g.lastGoldenTurn)) >= 12;
      if (!cooled || activeGen >= 1 || activeElite >= 4) {
        p.potential = round1(clamp(84.4 + nextRand(s) * 1.2, 84, 85.3));
        p.youthCapNote = '受“黄金一代冷却/精英在训上限”约束，潜力被控制在 86 以下';
      } else {
        g.lastGoldenTurn = s.turn; g.goldenCount += 1;
        g.history.unshift({ turn: s.turn, name: p.name, potential: orig, note: '黄金一代级苗子（88+）' });
        if (g.history.length > 8) g.history.length = 8;
      }
    }
    if (p.potential >= YOUTH_ELITE_POT) {
      if (activeElite >= 4) {
        p.potential = round1(83.3 + nextRand(s) * 1.0);
        p.youthCapNote = p.youthCapNote || '受“极高天赋在训上限 4 人”约束，潜力被控制在 84 左右';
      } else { g.lastEliteTurn = s.turn; g.eliteCount += 1; }
    }
    if (p.potential >= 82 && activeHigh >= 7) {
      p.potential = round1(clamp(80.4 + nextRand(s) * 1.2, 80, 81.5));
      p.youthCapNote = p.youthCapNote || '受“82+ 高潜苗子上限”约束';
    }
    p.potential = clamp(round1(p.potential), round1(p.ovr || 35), 88);
    return p;
  }
  function enforceInitialYouthCaps(y) {
    if (!y || !Array.isArray(y.players)) return y;
    const g = ensureYouthGoldenState(y);
    const list = y.players.slice().sort(function (a, b) { return (b.potential || 0) - (a.potential || 0); });
    let gen = 0, elite = 0, high = 0;
    list.forEach(function (p) {
      if ((p.potential || 0) >= YOUTH_GEN_POT) { gen++; if (gen > 1) p.potential = 86.4; }
    });
    const list2 = y.players.slice().sort(function (a, b) { return (b.potential || 0) - (a.potential || 0); });
    list2.forEach(function (p) {
      if ((p.potential || 0) >= YOUTH_ELITE_POT) { elite++; if (elite > 4) p.potential = 84.3; }
      if ((p.potential || 0) >= 82) { high++; if (high > 7) p.potential = 81.4; }
      p.potential = clamp(round1(Math.min(p.potential, 88)), round1(p.ovr || 35), 88);
    });
    g.goldenCount = countYouthPotAtLeast(y, YOUTH_GEN_POT);
    g.eliteCount = countYouthPotAtLeast(y, YOUTH_ELITE_POT);
    g.lastGoldenTurn = g.goldenCount > 0 ? 0 : -99;
    g.lastEliteTurn = g.eliteCount > 0 ? 0 : -99;
    return y;
  }
  function getYouthGoldenOverview(s) {
    const y = s.youth;
    if (!y) return { elite: 0, golden: 0, high: 0, cooldown: 0, history: [] };
    const g = ensureYouthGoldenState(y);
    const cooldown = g.lastGoldenTurn >= 0 ? Math.max(0, 12 - (s.turn - g.lastGoldenTurn)) : 0;
    return { elite: countYouthPotAtLeast(y, YOUTH_ELITE_POT), golden: countYouthPotAtLeast(y, YOUTH_GEN_POT), high: countYouthPotAtLeast(y, 82), cooldown: cooldown, lastGoldenTurn: g.lastGoldenTurn, history: g.history.slice(0, 6), capElite: 4, capGen: 1, capHigh: 7 };
  }

  /* ---------- 接班人失败后重新出山竞选 ---------- */
  function runSuccessorComeback(s, promiseIds) {
    if (!s.gameOver || !s.gameOver.successorFailed) return { ok: false, reason: '当前没有可复出竞选的接班人失败结局' };
    const c = ensureCareer(s);
    const promosAll = getElectionPromises(s);
    const idMap = {};
    promosAll.forEach(function (p) { idMap[p.id] = p; });
    const ids = [];
    (promiseIds || []).forEach(function (id) { if (idMap[id] && ids.indexOf(id) < 0) ids.push(id); });
    if (ids.length < 2) return { ok: false, reason: '请选择 2 项竞选承诺后再提交' };
    const chosen = ids.slice(0, 2);
    if (!chosen.some(function (id) { return idMap[id] && idMap[id].isResult; })) return { ok: false, reason: '竞选承诺中必须至少包含 1 项成绩承诺（国家队 / 国奥队 / 青训 U 系列赛事）' };
    const promos = chosen.map(function (id) { return idMap[id]; });
    const promiseAvg = promos.reduce(function (a, p) { return a + p.resonance; }, 0) / promos.length;
    let avgFaction = 0; FACTION_IDS.forEach(function (f) { avgFaction += (s.factions[f] || 50); }); avgFaction /= FACTION_IDS.length;
    const prof = normalizeProfile(s.profile);
    const ep = s.gameOver.successorEpilogue || {};
    const succEval = ep.evaluation || { total: 42, grade: 'D' };
    const corr = !!(ep.successorCorruption && ep.successorCorruption.happened);
    const attempts = s.gameOver.comebackAttempts || 0;
    const primaryRel = s.factions[prof.primary] || 50;
    const support = round1(clamp(promiseAvg * 0.32 + s.political * 0.16 + avgFaction * 0.15 + primaryRel * 0.13 + (100 - (succEval.total || 42)) * 0.12 + (corr ? 6 : 0) + (s.metrics.fanTrust - 45) * 0.08 - attempts * 2, 0, 100));
    const opponent = round1(clamp(36 + Math.max(0, (succEval.total || 42) - 35) * 0.22 + attempts * 3, 20, 72));
    const probability = round2(clamp(0.5 + (support - opponent) / 55, 0.15, 0.92));
    const win = chance(s, probability);
    const result = { ok: true, win: win, support: support, opponent: opponent, probability: probability, promiseAvg: round1(promiseAvg), promises: promos, turn: s.turn, year: periodInfo(s.turn).year, role: '复出补选', attempts: attempts + 1 };
    if (win) {
      c.termsLog.push({ term: null, role: '等待复出', startTurn: s.turn, endTurn: s.turn, startYear: periodInfo(s.turn).year, endYear: periodInfo(s.turn).year, outcome: '接班人失败 · 重新出山竞选获胜', score: round1(support), grade: '—', goalsMet: 0 });
      c.termNumber = (c.termNumber || 1) + 1; s.term = c.termNumber; c.termStartTurn = s.turn;
      c.status = 'president'; c.departmentId = null; c.deptStartTurn = null; c.deptBaseline = null; c.rival = null; c.pendingDecision = null;
      c.lastDeptResult = null; c.lastTermResult = null; c.lastElection = result; c.promises = chosen.slice(); c.successor = null;
      s.gameOver = null; s.flags.forcedOut = null; s.flags.epilogue = false; s.flags.reelected = true; s.lastEvaluation = null;
      resetQuarterResources(s); s.events.pending = []; s.national.lastResults = [];
      applyRawEffects(s, { political: 5, mediaSelf: 2, fanTrust: 2, integrity: 0.5 });
      s.factions[prof.primary] = clamp((s.factions[prof.primary] || 50) + 3, 0, 100);
      const nextYear = periodInfo(s.turn).year;
      addNews(s, { source: 'official', title: '足协补选：前主席' + prof.name + '重新出山当选，开启' + termNumberLabel(c.termNumber), summary: '在接班人任内失败后，前主席' + prof.name + '宣布重新出山，携「' + promos.map(function (p) { return p.title; }).join('」「') + '」参加足协主席补选，以 ' + support + ' 对 ' + opponent + ' 的支持度获胜。' + termNumberLabel(c.termNumber) + '（' + nextYear + '—' + (nextYear + 3) + '）正式开启，未竟的改革重新启程。', tone: 'pos', tag: '时政' });
      generateEventsForTurn(s); clampAll(s);
      result.term = c.termNumber; result.termLabel = termNumberLabel(c.termNumber); result.returned = true;
      result.message = '你重新出山并赢得补选，开启' + termNumberLabel(c.termNumber) + '（' + nextYear + '—' + (nextYear + 3) + '）';
    } else {
      s.gameOver.comebackAttempts = attempts + 1;
      c.lastElection = result;
      addNews(s, { source: 'pro', title: '足协补选：前主席' + prof.name + '重新出山参选，未获足够支持', summary: '补选结果显示你的支持度 ' + support + ' 低于看守班子 ' + opponent + '。你可以调整竞选承诺再次尝试，或接受历史评价。', tone: 'neu', tag: '时政' });
      result.message = '补选失利：支持度 ' + support + ' 对 ' + opponent + '，可调整竞选承诺再次尝试';
    }
    return result;
  }

  /* ============================================================
   * 导出
   * ============================================================ */
  global.CFR_ENGINE = {
    // 初始化与基础
    createInitialState: createInitialState,
    periodInfo: periodInfo,
    getFifaRank: getFifaRank, getAsiaRank: getAsiaRank, getTeamStrength: getTeamStrength,
    getOverseasCount: getOverseasCount,
    // 政策
    policyLevel: policyLevel, aggregatePolicyEffects: aggregatePolicyEffects,
    checkPolicyReq: checkPolicyReq, canBuyPolicy: canBuyPolicy, buyPolicy: buyPolicy,
    getIncome: getIncome, getUpkeep: getUpkeep, getNet: getNet, getPolicyUpkeep: getPolicyUpkeep, getPolicyCost: getPolicyCost,
    // 行动
    getActionState: getActionState, performAction: performAction,
    // 城市
    previewCity: previewCity, startCityPlanning: startCityPlanning, getBreakGroundState: getBreakGroundState,
    breakGroundCity: breakGroundCity, getCityRates: getCityRates, getEffBrand: getEffBrand,
    // 事件
    eventIntro: eventIntro, eventChoices: eventChoices, resolveEventChoice: resolveEventChoice,
    generateEventsForTurn: generateEventsForTurn, shouldForceOut: shouldForceOut,
    // 效果与评分
    applyRawEffects: applyRawEffects, formatDelta: formatDelta, effectTokens: effectTokens, summarizeEffects: summarizeEffects, getBenefitTexts: getBenefitTexts,
    getDimensionScores: getDimensionScores, evaluateTenure: evaluateTenure, checkAchievements: checkAchievements,
    // 财务、预算与腐败警示
    getFinanceBreakdown: getFinanceBreakdown, getUpkeepBreakdown: getUpkeepBreakdown, calcBudgetGrant: calcBudgetGrant,
    getCorruptionRisk: getCorruptionRisk, getCorruptionActState: getCorruptionActState, commitCorruption: commitCorruption, commitCleanCooperation: commitCleanCooperation,
    CORRUPTION_ACTS: CORRUPTION_ACTS, triggerCorruptionEnding: triggerCorruptionEnding, getCorruptionCover: getCorruptionCover, processOldDeals: processOldDeals,
    getTeamPerformance: getTeamPerformance, getFactionResistance: getFactionResistance, getSectorPolitics: getSectorPolitics,
    SECTOR_POLITICS: SECTOR_POLITICS, DIFFICULTY_RESIST: DIFFICULTY_RESIST,
    // 企业投资与产业招商
    getEnterprisesOverview: getEnterprisesOverview, getEnterpriseDealState: getEnterpriseDealState, signEnterpriseDeal: signEnterpriseDeal,
    getEnterpriseIncome: getEnterpriseIncome, getEnterpriseIncomeDetail: getEnterpriseIncomeDetail, ensureEnterprisesState: ensureEnterprisesState,
    ENTERPRISE_SECTORS: ENTERPRISE_SECTORS, ENTERPRISE_DEAL_TYPES: ENTERPRISE_DEAL_TYPES, ENTERPRISES: ENTERPRISES, VICE_SOURCES: VICE_SOURCES,
    // 任期、部门蛰伏、竞选与接班人
    termNumberLabel: termNumberLabel, getTermInfo: getTermInfo, getActiveDepartment: getActiveDepartment, getTermGoals: getTermGoals,
    DEPARTMENTS: DEPARTMENTS, DEPARTMENT_MAP: DEPARTMENT_MAP, getDepartmentRelation: getDepartmentRelation, getRelatedDepartments: getRelatedDepartments,
    continuePresident: continuePresident, enterDepartment: enterDepartment, evaluateDepartmentPeriod: evaluateDepartmentPeriod,
    getElectionPromises: getElectionPromises, getStartPromises: getStartPromises, setStartPromises: setStartPromises, evaluatePromises: evaluatePromises,
    getYouthNtOverview: getYouthNtOverview, isYouthResult: isYouthResult,
    runElection: runElection, stayInDepartment: stayInDepartment,
    getSuccessorCandidates: getSuccessorCandidates, startSuccessorEpilogue: startSuccessorEpilogue, exitFrontLine: exitFrontLine,
    normalizeProfile: normalizeProfile, getPolicyDirectionAffinity: getPolicyDirectionAffinity, getActionDirectionAffinity: getActionDirectionAffinity,
    getPolicyAttemptInfo: getPolicyAttemptInfo, ensurePolicyPlans: ensurePolicyPlans, getYouthGoldenOverview: getYouthGoldenOverview,
    enforceInitialYouthCaps: enforceInitialYouthCaps, applyYouthPotentialCap: applyYouthPotentialCap, addYouthProspect: addYouthProspect,
    runSuccessorComeback: runSuccessorComeback, DIRECTION_DEFS: D.DIRECTIONS || [],
    ELECTION_PROMISES: ELECTION_PROMISES, SUCCESSOR_CANDIDATES: SUCCESSOR_CANDIDATES, TERM_LEN: TERM_LEN,
    // 青训梯队、教练、战术与海外联赛
    styleName: styleName, ageToGroup: ageToGroup, getStyleCounts: getStyleCounts, getTacticInfo: getTacticInfo,
    ensureStyleProfile: ensureStyleProfile, getStyleComfort: getStyleComfort, changePlayerStyle: changePlayerStyle,
    progressPlayerStyleAdaptation: progressPlayerStyleAdaptation, getPlayerClubStyle: getPlayerClubStyle,
    setAgeStyle: setAgeStyle, setSeniorStyle: setSeniorStyle, getNationalPool: getNationalPool,
    getCoachMastery: getCoachMastery, coachLicense: coachLicense, applyDefaultSeniorTactic: applyDefaultSeniorTactic,
    // 粉丝效应、绯闻、夜店与球员磨难
    getFansOverview: getFansOverview, resolveFanIncident: resolveFanIncident, ensureFansState: ensureFansState, spawnFanIncident: spawnFanIncident,
    getFanEconomy: getFanEconomy, getEduStrength: getEduStrength, calcFanRisk: calcFanRisk, fanRiskLabel: fanRiskLabel, INCIDENT_TYPES: INCIDENT_TYPES,
    // 经纪人行业
    AGENCIES: AGENCIES, AGENCY_MAP: AGENCY_MAP, ensureAgentsState: ensureAgentsState, getAgentsOverview: getAgentsOverview, getAgentIndustry: getAgentIndustry,
    getAgencyState: getAgencyState, getPlayerAgency: getPlayerAgency, getAgentImpact: getAgentImpact,
    getOverseasSummary: getOverseasSummary, getOverseasActionState: getOverseasActionState, performOverseasAction: performOverseasAction,
    getBestExportCandidate: getBestExportCandidate, getLeagueRelation: getLeagueRelation, migrateState: migrateState, getOverseasCountNow: getOverseasCount,
    // 国内联赛金字塔
    getDivisionClubs: getDivisionClubs, getAmateurRegionClubs: getAmateurRegionClubs, getAllProClubs: getAllProClubs, sortClubsList: sortClubsList,
    DOMESTIC_DIVISIONS: D.DOMESTIC_DIVISIONS,
    // 推进
    advanceTurn: advanceTurn, startSecondTerm: startSecondTerm, forceGameOver: forceGameOver, setGameOver: setGameOver,
    getWcqView: getWcqView, nationalResultScore: nationalResultScore, sortedClubs: sortedClubs,
    // 季度行动点与板块连动
    getActionCategory: getActionCategory, getActionCategoryCap: getActionCategoryCap, getActionLimit: getActionLimit,
    getDetailState: getDetailState, consumeDetail: consumeDetail, ACTION_CATEGORIES: ACTION_CATEGORIES,
    // 球员老化、退役与新秀
    seniorOvrDelta: seniorOvrDelta, seniorRetirementCheck: seniorRetirementCheck,
    // 梯队主教练任免与青训理念
    getYouthCoachOverview: getYouthCoachOverview, getCoachActionState: getCoachActionState,
    appointAgeCoach: appointAgeCoach, dismissAgeCoach: dismissAgeCoach, setYouthPhilosophy: setYouthPhilosophy,
    computeGroupFitBonus: computeGroupFitBonus, coachOverall: coachOverall, getCoachSeverance: getCoachSeverance,
    getCoachContractInfo: getCoachContractInfo, coachSeveranceNote: coachSeveranceNote, isCoachUnderperforming: isCoachUnderperforming,
    getAgeCoachRenewState: getAgeCoachRenewState, renewAgeCoach: renewAgeCoach, formatMoney: formatMoney, formatMoneyShort: formatMoneyShort,
    // 国字号主教练任免、国内/海外联赛教练市场与主教练经纪公司对接
    NT_TEAMS: NT_TEAMS, getNationalCoachOverview: getNationalCoachOverview, getNationalCoachActionState: getNationalCoachActionState,
    appointNationalCoach: appointNationalCoach, dismissNationalCoach: dismissNationalCoach, computeNtCoachFit: computeNtCoachFit,
    getCoachAgencyInfo: getCoachAgencyInfo, assignCoachAgency: assignCoachAgency,
    getNationalCoachRenewState: getNationalCoachRenewState, renewNationalCoach: renewNationalCoach,
    // 前任遗产与结局警示
    getLegacyReformsOverview: getLegacyReformsOverview, getEndingEducationWarnings: getEndingEducationWarnings,
    // 多足球城项目
    getCityList: getCityList, getCityByKey: getCityByKey, hasCityPhase: hasCityPhase, getMaxCityPhase: getMaxCityPhase,
    getPrimaryCity: getPrimaryCity, getMaxCityCount: getMaxCityCount, getCityStartState: getCityStartState,
    getCityRatesFor: getCityRatesFor, currentPeriod: currentPeriod, createCityProject: createCityProject,
    // 继任者 / 代理主席政策审查
    previewPolicyHandover: previewPolicyHandover, HANDOVER_STANCES: HANDOVER_STANCES,
    // 派系媒体施压与足球网红
    getMediaPressureOverview: getMediaPressureOverview, getInfluencerOverview: getInfluencerOverview, generateInfluencerPosts: generateInfluencerPosts,
    getYouthHypeOverview: getYouthHypeOverview, updateYouthHypeAtEndTurn: updateYouthHypeAtEndTurn, getYouthHypePolicyDrag: getYouthHypePolicyDrag, ensureYouthHype: ensureYouthHype, isYouthHypeRegulated: isYouthHypeRegulated,
    getGrassrootsYouthOverview: getGrassrootsYouthOverview, updateGrassrootsYouthAtEndTurn: updateGrassrootsYouthAtEndTurn, ensureGrassrootsYouth: ensureGrassrootsYouth, updateYouthAtEndTurn: updateYouthAtEndTurn,
    ensureYouthSystem: ensureYouthSystem, getYouthSystemOverview: getYouthSystemOverview, updateYouthSystemAtEndTurn: updateYouthSystemAtEndTurn,
    updatePlayers: updatePlayers, updateOverseasAtEndTurn: updateOverseasAtEndTurn, getLowAgeDevelopmentOverview: getLowAgeDevelopmentOverview,
    getNationalExpectationStatus: getNationalExpectationStatus, getLowAgeResistanceInfo: getLowAgeResistanceInfo, isLowAgeReformPolicy: isLowAgeReformPolicy,
    getYouthResourceOverview: getYouthResourceOverview, getYouthFacilityStats: getYouthFacilityStats, checkYouthResourceRequirements: checkYouthResourceRequirements,
    getYouthResourceUpkeep: getYouthResourceUpkeep, getYouthResourceBuildInfo: getYouthResourceBuildInfo, getYouthResourceSurplus: getYouthResourceSurplus,
    ensureYouthResources: ensureYouthResources, applyYouthResourceArrears: applyYouthResourceArrears, YOUTH_RESOURCE_TIERS: YOUTH_RESOURCE_TIERS, YOUTH_RESOURCE_RATES: YOUTH_RESOURCE_RATES,
    // 地方足协会员协会：球风、关系、政策加成与共建试点
    ensureLocalFAs: ensureLocalFAs, getLocalFAOverview: getLocalFAOverview, getLocalFAPolicyModifier: getLocalFAPolicyModifier,
    getLocalFAPilotState: getLocalFAPilotState, runLocalFAPilot: runLocalFAPilot, runLocalFAAction: runLocalFAAction,
    updateLocalFAsAtEndTurn: updateLocalFAsAtEndTurn, syncLawLocalAssociations: syncLawLocalAssociations,
    getLocalFAStyleWeights: getLocalFAStyleWeights, pickLocalFAStyle: pickLocalFAStyle,
    ensureEmails: ensureEmails, getEmailOverview: getEmailOverview, replyPrivateEmail: replyPrivateEmail,
    getPrivateEmailComposeOptions: getPrivateEmailComposeOptions, sendPrivateEmail: sendPrivateEmail,
    queuePrivateEmail: queuePrivateEmail, generatePrivateEmailsAtEndTurn: generatePrivateEmailsAtEndTurn,
    getNationalGamesInfo: getNationalGamesInfo, runNationalGames: runNationalGames, getNationalGamesNextTurn: getNationalGamesNextTurn,
    getYouthHypeLocalFARelation: getYouthHypeLocalFARelation, getYouthCommercialSystemOverview: getYouthCommercialSystemOverview, updateYouthHypeLocalFARelationAtEnd: updateYouthHypeLocalFARelationAtEnd,
    ensureTechDirection: ensureTechDirection, getTechDirectionOverview: getTechDirectionOverview, setTechDirection: setTechDirection,
    updateTechDirectionAtEndTurn: updateTechDirectionAtEndTurn, getRivalPreferredStyle: getRivalPreferredStyle, getTechSystemBonus: getTechSystemBonus,
    // 常量映射
    POLICY_MAP: POLICY_MAP, CITY_MAP: CITY_MAP, MODEL_MAP: MODEL_MAP, EVENT_MAP: EVENT_MAP, ACH_MAP: ACH_MAP,
    CLUB_MAP: CLUB_MAP, LEAGUE_MAP: LEAGUE_MAP, TACTICS: TACTICS, TACTIC_ORDER: TACTIC_ORDER, AGE_GROUPS: AGE_GROUPS, AGE_GROUP_MAP: AGE_GROUP_MAP,
    OVERSEAS_COSTS: OVERSEAS_COSTS,
    // P0 扩展：俱乐部财务、转会合同、女足、裁判、治理法治、预防廉政、退役名宿
    ensureP0States: ensureP0States,
    getClubFinanceOverview: getClubFinanceOverview, updateClubFinanceAtEndTurn: updateClubFinanceAtEndTurn,
    getTransferOverview: getTransferOverview, updateTransferMarketAtEndTurn: updateTransferMarketAtEndTurn, ensurePlayerContracts: ensurePlayerContracts, playerValueOf: playerValueOf, playerWageOf: playerWageOf,
    getWomenOverview: getWomenOverview, updateWomenAtEndTurn: updateWomenAtEndTurn, runWomenAction: runWomenAction,
    getRefereeOverview: getRefereeOverview, getRefereeStats: getRefereeStats, updateRefereesAtEndTurn: updateRefereesAtEndTurn,
    getLawOverview: getLawOverview, refreshLawState: refreshLawState, updateLawAtEndTurn: updateLawAtEndTurn,
    getAlumniOverview: getAlumniOverview, assignRetiredCareer: assignRetiredCareer, updateAlumniAtEndTurn: updateAlumniAtEndTurn,
    getP0ActionState: getP0ActionState, runP0Action: runP0Action, RETIRE_CAREERS: D.RETIRE_CAREERS || {},
    // P1/P2 扩展：球员状态、国家队大名单、杯赛/亚冠、社会足球、区域、体教、反兴奋剂、外部冲击、纪律处罚
    ensureP1States: ensureP1States, getNationalSquadOverview: getNationalSquadOverview, getCupsOverview: getCupsOverview,
    getNationalReleaseBalanceOverview: getNationalReleaseBalanceOverview, setNationalReleaseTilt: setNationalReleaseTilt,
    getNationalReleaseConflictMult: getNationalReleaseConflictMult, getNationalReleaseStrengthModifier: getNationalReleaseStrengthModifier,
    nationalReleaseCostModel: nationalReleaseCostModel, ensureNationalReleaseBalance: ensureNationalReleaseBalance,
    getSocietyOverview: getSocietyOverview, getRegionsOverview: getRegionsOverview, getEduReformOverview: getEduReformOverview,
    getAntidopingOverview: getAntidopingOverview, getExternalOverview: getExternalOverview, getSanctionsOverview: getSanctionsOverview,
    getP1ActionState: getP1ActionState, runP1Action: runP1Action, updateExternalAtEndTurn: updateExternalAtEndTurn, triggerExternalShock: triggerExternalShock, getExternalFinanceFactor: getExternalFinanceFactor,
    addSanction: addSanction, hasActiveSanction: hasActiveSanction, updateCupsAtEndTurn: updateCupsAtEndTurn, updateNationalSquadAtEndTurn: updateNationalSquadAtEndTurn,
    updatePlayerStatusAtEndTurn: updatePlayerStatusAtEndTurn, updateSocietyAtEndTurn: updateSocietyAtEndTurn, updateRegionsAtEndTurn: updateRegionsAtEndTurn,
    updateEduReformAtEndTurn: updateEduReformAtEndTurn, updateAntidopingAtEndTurn: updateAntidopingAtEndTurn, updateSanctionsAtEndTurn: updateSanctionsAtEndTurn,
    P1_SHOCKS: P1_SHOCKS, P1_REGION_DEFS: P1_REGION_DEFS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CFR_ENGINE;
})(typeof window !== 'undefined' ? window : globalThis);
