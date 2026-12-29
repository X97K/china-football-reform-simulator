/* 中国足球改革模拟器 · 扩展数据层（可插拔）
 * 本文件在 data.js 之后、engine.js 之前加载，只向 CFR_DATA 追加/修正数据，
 * 方便未来继续增加城市、足球城类型、梯队教练、网红与媒体施压文案。
 */
(function (global) {
  'use strict';

  const D = global.CFR_DATA || (typeof require !== 'undefined' ? require('./data.js') : null);
  if (!D) throw new Error('CFR_DATA 未加载（data-ext.js 需在 data.js 之后加载）');

  /* ============================================================
   * 一、足球城候选城市扩展（在原有 4 座基础上追加 4 座）
   * ============================================================ */
  const EXTRA_CITIES = [
    {
      id: 'jinghai', name: '靖海市', archetype: '国际枢纽港口城市', glyph: '靖', color: '#255C8A',
      desc: '国际航线与会展资源密集，涉外接待能力强，适合承办国际大赛与足球会展；但用地与人工成本高，赛后运营压力大。',
      tourismMod: 1.15, jobsMod: 1.05, taxMod: 1.15, costMod: 1.2,
      brandBase: 48, traits: ['国际航线多', '会展资源强', '运营成本高'], onSelect: { local: 2, capital: 3 }
    },
    {
      id: 'qingyuan', name: '青原市', archetype: '教育名城', glyph: '青', color: '#2F7D5B',
      desc: '高校与中小学密集，校园足球基础扎实，家长对“踢球不耽误读书”的接受度高；商业开发与旅游流量相对一般。',
      tourismMod: 0.95, jobsMod: 1.05, taxMod: 1.05, costMod: 0.9,
      brandBase: 36, traits: ['高校密集', '校园足球基础好', '商业流量一般'], onSelect: { edu: 4, local: 2, balance: 1 }
    },
    {
      id: 'beiling', name: '北岭市', archetype: '北方足球重镇', glyph: '岭', color: '#9A3B2F',
      desc: '老牌足球城，球迷文化深厚、青训苗子扎实，曾走出过多名国脚；但经济转型压力大、冬季漫长，全年运营成本偏高。',
      tourismMod: 0.9, jobsMod: 1.1, taxMod: 1.0, costMod: 0.9,
      brandBase: 42, traits: ['球迷文化浓', '青训底子厚', '冬季运营难'], onSelect: { grassroots: 4, local: 2, players: 1 }
    },
    {
      id: 'haitang', name: '海棠市', archetype: '会展消费城市', glyph: '棠', color: '#A8792B',
      desc: '会展、演艺与消费产业发达，年轻人口多，适合把足球赛事与城市消费季绑定；土地紧张，项目落地成本不低。',
      tourismMod: 1.1, jobsMod: 1.15, taxMod: 1.15, costMod: 1.05,
      brandBase: 40, traits: ['会展经济强', '消费力旺', '土地紧张'], onSelect: { local: 3, capital: 2, commercial: 0.5 }
    }
  ];
  EXTRA_CITIES.forEach(function (c) {
    if (!D.CITIES.some(function (x) { return x.id === c.id; })) D.CITIES.push(c);
  });

  /* ============================================================
   * 二、足球城项目类型扩展：6 种定位
   *   ongoing 为开园运营后每半年（阶段）持续效果，perk 用于界面展示
   * ============================================================ */
  const MODEL_PATCH = {
    academy: {
      perk: '运营期每半年：青训质量、教练水平、青训人口小幅提升',
      ongoing: { youthQuality: 0.12, coachQuality: 0.12, youthPop: 0.04 }
    },
    tourism: {
      perk: '运营期每半年：商业价值、球迷信任提升；运营品质不足时更易被质疑“形象工程”',
      ongoing: { commercial: 0.18, fanTrust: 0.1 }
    },
    community: {
      perk: '运营期每半年：球迷信任、校园覆盖、青训人口提升',
      ongoing: { fanTrust: 0.16, campusCoverage: 0.15, youthPop: 0.03 }
    }
  };
  Object.keys(MODEL_PATCH).forEach(function (id) {
    const m = D.CITY_MODELS.filter(function (x) { return x.id === id; })[0];
    if (m) Object.assign(m, MODEL_PATCH[id]);
  });

  const EXTRA_MODELS = [
    {
      id: 'events', name: '大赛之都型', glyph: '赛', tag: '国际赛事驱动',
      desc: '以承办世界杯预选赛、亚洲杯、世青赛与国际邀请赛为核心，配套转播中心、球队训练基地与球迷广场。城市品牌与国际曝光来得快，但场馆对大赛高度依赖，赛后闲置风险也最大。',
      baseTourism: 135, baseJobs: 1.25, baseTax: 3.6, brandBonus: 16, baseCost: 30,
      qualityMod: -1, authenticityMod: -3, riskNote: '大赛过后场馆闲置风险高；必须持续申办赛事、向市民开放，否则容易沦为“白象工程”',
      perk: '运营期每半年：官媒评价、政治资本、球迷信任与商业价值提升',
      ongoing: { mediaOfficial: 0.15, political: 0.12, fanTrust: 0.12, commercial: 0.12 }
    },
    {
      id: 'campus', name: '校园足球型', glyph: '学', tag: '体教融合',
      desc: '把足球城做成“没有围墙的校园”：U9—U19 梯队与周边学校共用场地、课程与赛事，周末面向全市校园联赛开放。投资最轻、口碑最稳，但旅游与税收天花板偏低。',
      baseTourism: 80, baseJobs: 1.0, baseTax: 2.3, brandBonus: 8, baseCost: 18,
      qualityMod: 3, authenticityMod: 6, riskNote: '商业变现慢，需长期绑定校园赛历与升学通道；只挂“校园足球”牌子会被家长拆穿',
      perk: '运营期每半年：体教融合、校园覆盖、青训人口与青训质量提升',
      ongoing: { balance: 0.25, campusCoverage: 0.35, youthPop: 0.06, youthQuality: 0.08 }
    },
    {
      id: 'industry', name: '足球产业型', glyph: '产', tag: '产业与就业',
      desc: '体育用品制造、赛事运营、转播制作、运动康复与足球科技企业集聚，配建青训学院与产业孵化器。就业与税收显著，但若变成纯商业地产，本地人会很快疏远它。',
      baseTourism: 90, baseJobs: 1.55, baseTax: 4.0, brandBonus: 9, baseCost: 26,
      qualityMod: 1, authenticityMod: 0, riskNote: '警惕“足球产业园”变相地产；对联赛健康度与商业环境高度敏感',
      perk: '运营期每半年：商业价值、联赛健康度提升',
      ongoing: { commercial: 0.22, leagueHealth: 0.12 }
    }
  ];
  EXTRA_MODELS.forEach(function (m) {
    if (!D.CITY_MODELS.some(function (x) { return x.id === m.id; })) D.CITY_MODELS.push(m);
  });

  /* ============================================================
   * 三、年龄段梯队主教练候选池（虚构人物）
   *   style 为主帅足球理念（他上任后梯队主打打法由其主导）
   *   fee 为签字补偿金（亿），wage 为每半年薪资（亿，计入青训支出）
   * ============================================================ */
  const COACH_CANDIDATES = [
    { id: 'c_liu', name: '刘志远', age: 46, origin: '学院派', style: 'possession', secondaryStyle: 'vertical', attrs: { tactical: 62, youthDev: 58, communication: 55, fitness: 48, gk: 42 }, fee: 1.8, wage: 0.55, note: '体育学院青训教研室出身，强调位置轮转、出球线路与耐心控球，擅长把技术型苗子打磨成中场核心。' },
    { id: 'c_chen', name: '陈国华', age: 51, origin: '退役国脚', style: 'direct', secondaryStyle: 'press', attrs: { tactical: 58, youthDev: 55, communication: 60, fitness: 52, gk: 44 }, fee: 2.0, wage: 0.6, note: '前国脚中锋，执教风格直接务实：支点、二点球、定位球与高强度对抗，适合身体条件出众的梯队。' },
    { id: 'c_marco', name: '马尔科·佩雷拉', age: 48, origin: '外教', style: 'possession', secondaryStyle: 'press', attrs: { tactical: 66, youthDev: 60, communication: 52, fitness: 50, gk: 46 }, fee: 3.2, wage: 0.95, note: '葡萄牙青训学院出身，带来成体系的传控与反抢课程；沟通需要翻译，融入校园体系需要时间。' },
    { id: 'c_han', name: '韩青', age: 39, origin: '留洋少帅', style: 'vertical', secondaryStyle: 'press', attrs: { tactical: 56, youthDev: 60, communication: 52, fitness: 55, gk: 40 }, fee: 1.2, wage: 0.4, note: '留德归来的少壮派，推崇夺回球权后数秒内纵向直插；训练强度大，需要球员有良好体能底子。' },
    { id: 'c_zhao', name: '赵立新', age: 44, origin: '基层名帅', style: 'counter', secondaryStyle: 'direct', attrs: { tactical: 54, youthDev: 58, communication: 56, fitness: 50, gk: 40 }, fee: 0.9, wage: 0.3, note: '从县城体校一路带上来的基层教练，最懂普通家庭的孩子；战术务实，强调防守纪律与快速转换。' },
    { id: 'c_su', name: '苏婉清', age: 42, origin: '女足名帅', style: 'possession', secondaryStyle: 'wings', attrs: { tactical: 57, youthDev: 62, communication: 62, fitness: 46, gk: 42 }, fee: 1.1, wage: 0.38, note: '女足青年队功勋教练，训练细致、沟通极佳，重视基本功与团队氛围，也能推动女足梯队建设。' },
    { id: 'c_deng', name: '邓启航', age: 37, origin: '留洋少帅', style: 'total', secondaryStyle: 'press', attrs: { tactical: 55, youthDev: 57, communication: 50, fitness: 53, gk: 38 }, fee: 1.0, wage: 0.35, note: '荷式全攻全守的信徒，要求每名球员能踢多个位置；理念超前，但成材周期长、短期成绩波动大。' },
    { id: 'c_wang', name: '王铁军', age: 53, origin: '退役国脚', style: 'catenaccio', secondaryStyle: 'counter', attrs: { tactical: 60, youthDev: 48, communication: 58, fitness: 50, gk: 46 }, fee: 1.6, wage: 0.5, note: '老派防守大师，链式防守与区域联防讲得极透；训练偏保守，年轻球员进攻创造力可能被压制。' },
    { id: 'c_lin', name: '林叙白', age: 41, origin: '学院派', style: 'wings', secondaryStyle: 'vertical', attrs: { tactical: 55, youthDev: 59, communication: 54, fitness: 48, gk: 38 }, fee: 1.0, wage: 0.35, note: '边路进攻研究者，擅长培养边锋与边后卫的往返能力；对中路防守组织要求相对宽松。' },
    { id: 'c_aoki', name: '青木健', age: 50, origin: '外教', style: 'possession', secondaryStyle: 'total', attrs: { tactical: 63, youthDev: 66, communication: 54, fitness: 49, gk: 44 }, fee: 2.8, wage: 0.85, note: '日本高中足球与职业梯队双线出身，极其重视技术细节、纪律与团队协作，擅长把普通苗子带成体系球员。' },
    { id: 'c_luo', name: '罗劲松', age: 47, origin: '退役国脚', style: 'direct', secondaryStyle: 'counter', attrs: { tactical: 57, youthDev: 52, communication: 61, fitness: 53, gk: 40 }, fee: 1.5, wage: 0.48, note: '性格豪爽的更衣室领袖，长传冲吊与防守反击执行到位；对技术流改造耐心有限。' },
    { id: 'c_gu', name: '顾小川', age: 34, origin: '留洋少帅', style: 'press', secondaryStyle: 'vertical', attrs: { tactical: 52, youthDev: 64, communication: 48, fitness: 56, gk: 36 }, fee: 0.8, wage: 0.28, note: '数据分析师转型的年轻教练，高位压迫与反抢训练新颖；临场经验不足，需要老助教辅佐。' },
    { id: 'c_ma', name: '马昌明', age: 49, origin: '基层名帅', style: 'counter', secondaryStyle: 'catenaccio', attrs: { tactical: 53, youthDev: 55, communication: 59, fitness: 49, gk: 45 }, fee: 0.8, wage: 0.28, note: '在中乙与青训一线摸爬滚打二十年，擅长以弱胜强；进攻套路偏少，但防守组织扎实。' },
    { id: 'c_ye', name: '叶知秋', age: 40, origin: '学院派', style: 'possession', secondaryStyle: 'vertical', attrs: { tactical: 60, youthDev: 62, communication: 50, fitness: 46, gk: 40 }, fee: 1.4, wage: 0.45, note: '留洋博士，把运动科学与传控训练结合得很好；性格内向，管理大牌与小球员都需要磨合。' },
    { id: 'c_bian', name: '卞宇', age: 45, origin: '女足名帅', style: 'total', secondaryStyle: 'wings', attrs: { tactical: 54, youthDev: 60, communication: 58, fitness: 47, gk: 40 }, fee: 1.0, wage: 0.35, note: '女足与青训双栖教练，强调位置互换与集体流动；对球员全能性要求高。' },
    { id: 'c_schmidt', name: '施密特', age: 52, origin: '外教', style: 'press', secondaryStyle: 'direct', attrs: { tactical: 64, youthDev: 55, communication: 56, fitness: 55, gk: 44 }, fee: 3.0, wage: 0.9, note: '德国青训中心教练，高位压迫与反抢训练体系成熟、要求严格；需要俱乐部与学校配合负荷管理。' },
    { id: 'c_tang', name: '唐骁', age: 36, origin: '退役国脚', style: 'wings', secondaryStyle: 'press', attrs: { tactical: 50, youthDev: 56, communication: 52, fitness: 54, gk: 36 }, fee: 0.7, wage: 0.24, note: '退役不久的前国脚边锋，人气高、能带动小球员；执教资历尚浅，战术体系还在搭建。' },
    { id: 'c_qiu', name: '邱成', age: 55, origin: '基层名帅', style: 'catenaccio', secondaryStyle: 'counter', attrs: { tactical: 56, youthDev: 58, communication: 62, fitness: 44, gk: 48 }, fee: 0.9, wage: 0.3, note: '带过无数基层梯队的老教练，最会哄孩子、最懂家长心理；打法传统保守，适合打基础。' },
    { id: 'c_ren', name: '任知非', age: 43, origin: '学院派', style: 'total', secondaryStyle: 'possession', attrs: { tactical: 61, youthDev: 61, communication: 53, fitness: 47, gk: 40 }, fee: 1.5, wage: 0.48, note: '全攻全守与位置打法的研究者，训练课设计精细；需要一批球商高、能多位置轮转的苗子。' },
    { id: 'c_he', name: '何远山', age: 48, origin: '退役国脚', style: 'vertical', secondaryStyle: 'counter', attrs: { tactical: 55, youthDev: 50, communication: 60, fitness: 52, gk: 42 }, fee: 1.3, wage: 0.42, note: '以“快”著称的昔日快马，垂直快攻与快速转换训练很有感染力；阵地战办法有限。' },
    { id: 'c_sato', name: '佐藤健太', age: 46, origin: '外教', style: 'wings', secondaryStyle: 'vertical', attrs: { tactical: 62, youthDev: 62, communication: 50, fitness: 52, gk: 42 }, fee: 2.6, wage: 0.8, note: 'J 联赛梯队出身，边路宽度与边后卫叠瓦套上训练细致；语言与生活适应是潜在风险。' },
    { id: 'c_zhu', name: '朱鹏', age: 38, origin: '留洋少帅', style: 'direct', secondaryStyle: 'press', attrs: { tactical: 53, youthDev: 58, communication: 49, fitness: 56, gk: 38 }, fee: 0.9, wage: 0.3, note: '英式青训体系培养出的少帅，长传冲吊与二点球压迫结合；踢法观赏性一般，但简单高效。' },
    { id: 'c_lu', name: '陆晓峰', age: 44, origin: '基层名帅', style: 'press', secondaryStyle: 'counter', attrs: { tactical: 55, youthDev: 57, communication: 57, fitness: 51, gk: 40 }, fee: 0.8, wage: 0.27, note: '校园足球与职业梯队都带过的实干派，高位压迫训练有章法；需要球员有足够跑动能力。' },
    { id: 'c_yu', name: '于清', age: 41, origin: '学院派', style: 'vertical', secondaryStyle: 'direct', attrs: { tactical: 58, youthDev: 60, communication: 52, fitness: 48, gk: 40 }, fee: 1.2, wage: 0.38, note: '擅长把防守反击做成系统化的“垂直快攻”，直塞与前插训练细致；对控球节奏要求不高。' },
    /* ---------- 教练市场扩充：更多学院派、退役国脚、女足名帅、外教、留洋少帅、基层与校园教练 ---------- */
    { id: 'c_adv_zhengkai', name: '郑凯文', age: 43, origin: '留洋少帅', style: 'press', secondaryStyle: 'vertical', attrs: { tactical: 60, youthDev: 59, communication: 54, fitness: 55, gk: 40 }, fee: 1.6, wage: 0.52, note: '荷德留洋归来，高位压迫与丢球后 5 秒反抢训练体系完整；要求球员跑动与体能达标。' },
    { id: 'c_adv_lv', name: '吕文博', age: 47, origin: '学院派', style: 'possession', secondaryStyle: 'total', attrs: { tactical: 64, youthDev: 60, communication: 56, fitness: 48, gk: 42 }, fee: 2.0, wage: 0.62, note: '体育大学教授，传控与位置轮转课程设计扎实，擅长培养组织中场与中卫出球；临场应变略慢。' },
    { id: 'c_adv_shao', name: '邵振东', age: 50, origin: '退役国脚', style: 'direct', secondaryStyle: 'counter', attrs: { tactical: 60, youthDev: 52, communication: 62, fitness: 54, gk: 44 }, fee: 1.8, wage: 0.55, note: '前国脚中卫，防守站位、头球与定位球攻防有一套；进攻体系偏直接。' },
    { id: 'c_adv_kim', name: '金敏俊', age: 45, origin: '外教', style: 'press', secondaryStyle: 'direct', attrs: { tactical: 63, youthDev: 58, communication: 54, fitness: 58, gk: 42 }, fee: 2.6, wage: 0.8, note: '韩国 K 联赛青训体系出身，强调体能、纪律与高强度跑动；沟通需要翻译。' },
    { id: 'c_adv_park', name: '朴智勋', age: 42, origin: '外教', style: 'total', secondaryStyle: 'press', attrs: { tactical: 61, youthDev: 60, communication: 55, fitness: 57, gk: 40 }, fee: 2.4, wage: 0.74, note: '韩国高中—大学联赛与职业梯队双线背景，重视位置轮换与团队协作。' },
    { id: 'c_adv_takahashi', name: '高桥直树', age: 49, origin: '外教', style: 'possession', secondaryStyle: 'wings', attrs: { tactical: 65, youthDev: 62, communication: 53, fitness: 50, gk: 42 }, fee: 2.9, wage: 0.86, note: '日本 J 联赛青训教练，技术细节与传切配合训练细致；与球员沟通关系融洽。' },
    { id: 'c_adv_luting', name: '陆婷', age: 40, origin: '女足名帅', style: 'wings', secondaryStyle: 'press', attrs: { tactical: 58, youthDev: 62, communication: 63, fitness: 47, gk: 40 }, fee: 1.2, wage: 0.38, note: '女足青年队教练，边路速度与团队沟通见长，也擅长带女足与校园梯队。' },
    { id: 'c_adv_songjian', name: '宋佳宁', age: 43, origin: '女足名帅', style: 'possession', secondaryStyle: 'total', attrs: { tactical: 59, youthDev: 61, communication: 62, fitness: 46, gk: 40 }, fee: 1.3, wage: 0.4, note: '女足青训与校园足球双栖，重视基本功与小范围配合，善于和家长、学校沟通。' },
    { id: 'c_adv_jose', name: '何塞·马丁内斯', age: 52, origin: '外教', style: 'possession', secondaryStyle: 'counter', attrs: { tactical: 68, youthDev: 62, communication: 52, fitness: 49, gk: 44 }, fee: 3.4, wage: 0.96, note: '西班牙俱乐部梯队与青训学院出身，抢圈与位置轮转课程成熟；来华适应需要时间。' },
    { id: 'c_adv_weber', name: '托马斯·韦伯', age: 50, origin: '外教', style: 'press', secondaryStyle: 'direct', attrs: { tactical: 67, youthDev: 58, communication: 55, fitness: 58, gk: 44 }, fee: 3.2, wage: 0.92, note: '德国青训教练，反抢、对抗与体能训练要求严格；需要俱乐部和学校配合负荷管理。' },
    { id: 'c_adv_deng', name: '邓志豪', age: 48, origin: '基层名帅', style: 'counter', secondaryStyle: 'catenaccio', attrs: { tactical: 55, youthDev: 57, communication: 60, fitness: 50, gk: 44 }, fee: 0.85, wage: 0.29, note: '带过中冠与县城梯队，定位球与防守组织扎实；进攻套路相对简单。' },
    { id: 'c_adv_feng', name: '冯远征', age: 38, origin: '学院派', style: 'vertical', secondaryStyle: 'press', attrs: { tactical: 57, youthDev: 61, communication: 52, fitness: 54, gk: 38 }, fee: 1.0, wage: 0.32, note: '数据分析师转型教练，擅长直塞与前插线路设计；需要体能教练与助教配合。' },
    { id: 'c_adv_jiang', name: '蒋鹏飞', age: 46, origin: '退役国脚', style: 'press', secondaryStyle: 'wings', attrs: { tactical: 59, youthDev: 56, communication: 61, fitness: 56, gk: 40 }, fee: 1.9, wage: 0.58, note: '前国脚边前卫，反抢与边路联动训练有感染力；体系尚在打磨。' },
    { id: 'c_adv_luo', name: '罗子健', age: 36, origin: '留洋少帅', style: 'wings', secondaryStyle: 'press', attrs: { tactical: 54, youthDev: 60, communication: 50, fitness: 55, gk: 38 }, fee: 0.9, wage: 0.3, note: '留洋葡萄牙归来，注重边路宽度与高强度往返；临场经验还在积累。' },
    { id: 'c_adv_bai', name: '白景行', age: 45, origin: '校园名帅', style: 'possession', secondaryStyle: 'vertical', attrs: { tactical: 56, youthDev: 63, communication: 58, fitness: 47, gk: 38 }, fee: 0.9, wage: 0.3, note: '长期带校园足球名校与校园—职业衔接班，最懂学训平衡与小球员成长心理。' },
    { id: 'c_adv_xie', name: '谢天佑', age: 52, origin: '基层名帅', style: 'direct', secondaryStyle: 'press', attrs: { tactical: 58, youthDev: 56, communication: 60, fitness: 52, gk: 45 }, fee: 1.1, wage: 0.36, note: '从基层体校一路带队上来，善于带条件普通但有拼劲的球员；战术偏传统。' }
  ];
  if (!D.COACH_CANDIDATES) D.COACH_CANDIDATES = COACH_CANDIDATES;

  /* 初始六位主帅的档案（供市场回收与合同计算使用） */
  if (!D.COACH_BASE_PROFILES) D.COACH_BASE_PROFILES = {
    u9: { id: 'c_zhou', fee: 0.6, wage: 0.25, origin: '学院派' },
    u11: { id: 'c_li', fee: 0.7, wage: 0.28, origin: '基层名帅' },
    u13: { id: 'c_wu', fee: 0.8, wage: 0.3, origin: '学院派' },
    u15: { id: 'c_zheng', fee: 0.9, wage: 0.32, origin: '退役国脚' },
    u17: { id: 'c_sun', fee: 1.2, wage: 0.4, origin: '退役国脚' },
    u19: { id: 'c_gao', fee: 1.5, wage: 0.48, origin: '留洋少帅' }
  };

  /* ============================================================
   * 国字号主教练（男足 / 女足 / U23 国奥 / U22 / U20 国青）
   * 与青训梯队主帅一样由主教练主导战术；所有主教练均由经纪公司代理对接
   * ============================================================ */
  const NATIONAL_COACH_TEAMS = [
    { key: 'senior', name: '男足国家队', short: '男足', glyph: '国', desc: '成年男足国家队主帅，主导国家队战术打法，直接影响世预赛与亚洲杯成绩。' },
    { key: 'women', name: '女足国家队', short: '女足', glyph: '女', desc: '女足国家队主帅，主导女足打法与亚洲杯、世界杯、奥运预选赛备战。' },
    { key: 'u23', name: 'U23 国奥', short: '国奥', glyph: '奥', desc: 'U23 国奥主帅，带队参加 U23 亚洲杯暨奥运预选赛与亚运会。' },
    { key: 'u22', name: 'U22 国家队', short: 'U22', glyph: '22', desc: 'U22 国家队主帅，带队参加熊猫杯等国际青年邀请赛。' },
    { key: 'u20', name: 'U20 国青', short: 'U20', glyph: '20', desc: 'U20 国青主帅，带队冲击 U20 亚洲杯与 FIFA U20 世界杯。' }
  ];
  const NT_INITIAL_COACHES = {
    senior: { coachId: 'c_nt_shen', name: '沈铁生', age: 54, origin: '本土名帅', style: 'counter', secondaryStyle: 'direct', attrs: { tactical: 62, youthDev: 42, communication: 58, fitness: 54, gk: 40 }, fee: 3.0, wage: 1.05, agencyId: 'zhongyuan', note: '本土老牌名帅，执教风格务实稳健，擅长低位防守与快速反击；在大赛压力下敢于承担。' },
    women: { coachId: 'c_nt_song', name: '宋慧敏', age: 47, origin: '女足名帅', style: 'possession', secondaryStyle: 'wings', attrs: { tactical: 60, youthDev: 52, communication: 62, fitness: 46, gk: 40 }, fee: 2.4, wage: 0.85, agencyId: 'future', note: '女足功勋教练，重视技术细节与团队氛围，善于在大赛中稳定军心。' },
    u23: { coachId: 'c_nt_shao', name: '邵国栋', age: 49, origin: '退役国脚', style: 'press', secondaryStyle: 'vertical', attrs: { tactical: 58, youthDev: 55, communication: 56, fitness: 54, gk: 40 }, fee: 2.0, wage: 0.7, agencyId: 'star', note: '前国脚后腰，推崇高位压迫与快速反抢，熟悉国奥年龄段球员特点。' },
    u22: { coachId: 'c_nt_gu', name: '顾振华', age: 44, origin: '学院派', style: 'possession', secondaryStyle: 'press', attrs: { tactical: 57, youthDev: 58, communication: 52, fitness: 50, gk: 40 }, fee: 1.8, wage: 0.6, agencyId: 'campus', note: '学院派少帅，强调控球与位置轮转，善于把年轻球员嵌入体系。' },
    u20: { coachId: 'c_nt_feng', name: '冯志远', age: 46, origin: '留洋少帅', style: 'vertical', secondaryStyle: 'possession', attrs: { tactical: 56, youthDev: 60, communication: 52, fitness: 54, gk: 38 }, fee: 1.8, wage: 0.6, agencyId: 'returnee', note: '留欧归来的少壮派，主打夺回球权后的纵向直插，重视 U20 国青的国际化比赛经验。' }
  };
  const NATIONAL_COACH_CANDIDATES = [
    { id: 'c_nt_he', name: '何长风', age: 52, origin: '本土名帅', style: 'counter', secondaryStyle: 'direct', attrs: { tactical: 63, youthDev: 44, communication: 56, fitness: 54, gk: 40 }, fee: 4.2, wage: 1.4, agencyId: 'zhongyuan', marketSource: 'free', fromClub: '自由教练', note: '两次率队夺得国内杯赛冠军的实用派名帅，防守反击体系成熟，临场调整果断。' },
    { id: 'c_nt_wu', name: '吴铁军', age: 50, origin: '中超冠军主帅', style: 'press', secondaryStyle: 'vertical', attrs: { tactical: 64, youthDev: 46, communication: 55, fitness: 56, gk: 40 }, fee: 4.8, wage: 1.5, agencyId: 'speed', marketSource: 'domestic', fromClub: '中超 · 上海潮汐', note: '国内联赛当红主帅，高位压迫与转换进攻独树一帜；若要挖人需支付俱乐部放行补偿。' },
    { id: 'c_nt_chen', name: '陈国安', age: 53, origin: '中超名帅', style: 'possession', secondaryStyle: 'total', attrs: { tactical: 61, youthDev: 50, communication: 54, fitness: 49, gk: 38 }, fee: 4.0, wage: 1.3, agencyId: 'star', marketSource: 'domestic', fromClub: '中超 · 北京御林', note: '传控体系的坚定执行者，擅长在强强对话中控制节奏，但需要时间灌输理念。' },
    { id: 'c_nt_zheng', name: '郑海涛', age: 46, origin: '中超少帅', style: 'vertical', secondaryStyle: 'wings', attrs: { tactical: 59, youthDev: 56, communication: 52, fitness: 55, gk: 38 }, fee: 3.4, wage: 1.1, agencyId: 'jinyuan', marketSource: 'domestic', fromClub: '中超 · 成都锦城', note: '中超新生代教练代表，强调速度与纵深，善于激活年轻攻击手。' },
    { id: 'c_nt_carlos', name: '卡洛斯·门德斯', age: 51, origin: '海外联赛主帅', style: 'possession', secondaryStyle: 'press', attrs: { tactical: 68, youthDev: 52, communication: 54, fitness: 50, gk: 42 }, fee: 6.2, wage: 1.9, agencyId: 'star', marketSource: 'overseas', fromClub: '西班牙联赛俱乐部', note: '伊比利亚半岛体系教练，传控与反抢训练细致，自带完整助教团队；适应亚洲足球需要周期。' },
    { id: 'c_nt_andre', name: '安德烈·科瓦奇', age: 48, origin: '海外联赛主帅', style: 'press', secondaryStyle: 'direct', attrs: { tactical: 66, youthDev: 54, communication: 52, fitness: 58, gk: 42 }, fee: 5.6, wage: 1.7, agencyId: 'returnee', marketSource: 'overseas', fromClub: '德国联赛俱乐部', note: '德式高位压迫与体能训练专家，要求严格、执行力强，能迅速提升球队跑动强度。' },
    { id: 'c_nt_kenji', name: '小林健太', age: 49, origin: '海外联赛主帅', style: 'wings', secondaryStyle: 'possession', attrs: { tactical: 63, youthDev: 58, communication: 50, fitness: 54, gk: 40 }, fee: 4.6, wage: 1.4, agencyId: 'speed', marketSource: 'overseas', fromClub: '日本 J1 联赛俱乐部', note: 'J 联赛技术流主帅，擅长边路宽度与细腻传切，熟悉东亚足球环境。' },
    { id: 'c_nt_paulo', name: '保罗·费雷拉', age: 54, origin: '海外联赛主帅', style: 'counter', secondaryStyle: 'vertical', attrs: { tactical: 65, youthDev: 48, communication: 55, fitness: 52, gk: 40 }, fee: 5.2, wage: 1.6, agencyId: 'star', marketSource: 'overseas', fromClub: '葡萄牙联赛俱乐部', note: '葡式防反大师，以弱胜强经验丰富，擅长针对淘汰赛制定务实战术。' },
    { id: 'c_nt_lan', name: '林岚', age: 45, origin: '女足名帅', style: 'wings', secondaryStyle: 'press', attrs: { tactical: 60, youthDev: 56, communication: 64, fitness: 46, gk: 40 }, fee: 3.2, wage: 1.0, agencyId: 'future', marketSource: 'free', fromClub: '自由教练', note: '女足青训与成年队双栖教练，重视边路速度与团队沟通，长期跟踪女足国脚状态。' },
    { id: 'c_nt_lee', name: '李承勋', age: 47, origin: '海外联赛主帅', style: 'total', secondaryStyle: 'press', attrs: { tactical: 62, youthDev: 55, communication: 53, fitness: 56, gk: 40 }, fee: 4.4, wage: 1.35, agencyId: 'returnee', marketSource: 'overseas', fromClub: '韩国 K1 联赛俱乐部', note: '韩式全攻全守教练，训练强度高、纪律严明，重视体能与位置轮转。' },
    { id: 'c_nt_zhang', name: '张若琳', age: 44, origin: '女足名帅', style: 'press', secondaryStyle: 'wings', attrs: { tactical: 61, youthDev: 58, communication: 64, fitness: 48, gk: 40 }, fee: 3.0, wage: 0.95, agencyId: 'future', marketSource: 'free', fromClub: '自由教练', note: '女足国家队与女足青训双线经历，强调高位压迫与团队沟通，擅长带年轻女足国脚。' },
    { id: 'c_nt_lu', name: '陆明远', age: 48, origin: '中超名帅', style: 'counter', secondaryStyle: 'press', attrs: { tactical: 62, youthDev: 54, communication: 56, fitness: 54, gk: 40 }, fee: 3.8, wage: 1.25, agencyId: 'zhongyuan', marketSource: 'domestic', fromClub: '中超 · 苏州运河', note: '中超务实派主帅，低位防守与快速转换执行到位，临场换人果断；阵地战办法有限。' },
    { id: 'c_nt_watanabe', name: '渡边隆', age: 50, origin: '海外联赛主帅', style: 'possession', secondaryStyle: 'press', attrs: { tactical: 64, youthDev: 60, communication: 52, fitness: 52, gk: 40 }, fee: 5.0, wage: 1.55, agencyId: 'speed', marketSource: 'overseas', fromClub: '日本 J1 联赛俱乐部', note: '日本 J 联赛技术流主帅，重视控球、传切与青训衔接，熟悉东亚球员特点。' },
    { id: 'c_nt_kim', name: '金泰勋', age: 47, origin: '海外联赛主帅', style: 'press', secondaryStyle: 'direct', attrs: { tactical: 63, youthDev: 56, communication: 52, fitness: 58, gk: 40 }, fee: 4.8, wage: 1.5, agencyId: 'returnee', marketSource: 'overseas', fromClub: '韩国 K1 联赛俱乐部', note: '韩式高强度压迫教练，体能训练与纪律管理严格；需要球员有足够跑动储备。' }
  ];
  if (!D.NATIONAL_COACH_TEAMS) D.NATIONAL_COACH_TEAMS = NATIONAL_COACH_TEAMS;
  if (!D.NT_INITIAL_COACHES) D.NT_INITIAL_COACHES = NT_INITIAL_COACHES;
  if (!D.NATIONAL_COACH_CANDIDATES) D.NATIONAL_COACH_CANDIDATES = NATIONAL_COACH_CANDIDATES;

  /* ============================================================
   * 四、足球网红与意见领袖（虚构账号）
   *   他们不一定“错误引导”：多数人真心爱国足、希望中国足球进步，
   *   只是表达方式不同——有的理性拆解，有的吐槽，有的靠流量带更多人看球。
   * ============================================================ */
  const INFLUENCERS = [
    { id: 'inf_zhang', name: '老张说球', short: '老张', platform: '抖音', followers: 420, type: '退役球员', glyph: '张', color: '#9A3B2F', soft: '#F6E8E4', stance: 'critical', desc: '前职业球员转型解说，嘴狠心热：输了会拍桌子骂，赢了第一个落泪。真爱国足，也敢说真话。' },
    { id: 'inf_ken', name: '战术板阿Ken', short: '阿Ken', platform: 'B站', followers: 185, type: '战术分析', glyph: 'K', color: '#1F6B52', soft: '#E7F1EB', stance: 'constructive', desc: '每期用画板拆解阵型与流派，擅长把主教练的战术思路讲给普通球迷听，是“技术流引流”的代表。' },
    { id: 'inf_qingxun', name: '青训老炮儿', short: '老炮儿', platform: '视频号', followers: 96, type: '青训探营', glyph: '炮', color: '#A8792B', soft: '#F5EEDF', stance: 'constructive', desc: '常年蹲守各地梯队与校园联赛，替基层教练和小球员发声，最爱追问“孩子踢完球去哪儿”。' },
    { id: 'inf_twelfth', name: '看台第十二人', short: '十二人', platform: '微博', followers: 310, type: '球迷情怀', glyph: '12', color: '#255C8A', soft: '#E7EFF6', stance: 'constructive', desc: '球迷会骨干，组织远征、公益看球与乡村球场捐建；批评时也对事不对人，号召力极强。' },
    { id: 'inf_mei', name: '足球小师妹', short: '小师妹', platform: '小红书', followers: 268, type: '娱乐跨界', glyph: '妹', color: '#8A3D70', soft: '#F5E7EF', stance: 'fun', desc: '泛体育娱乐博主，把看球变成年轻人的社交方式；战术不一定讲得深，但确实把很多路人带进了球场。' },
    { id: 'inf_data', name: '数据帝小周', short: '数据周', platform: 'B站', followers: 142, type: '数据科普', glyph: '数', color: '#0E7490', soft: '#E2F0F4', stance: 'constructive', desc: '用跑动、压迫次数与青年队数据说话，喜欢纠正情绪化争论，偶尔也承认“数据解释不了足球”。' },
    { id: 'inf_daliu', name: '大刘聊国足', short: '大刘', platform: '快手', followers: 380, type: '情怀吐槽', glyph: '刘', color: '#B4412B', soft: '#FBEAE6', stance: 'mixed', desc: '接地气的“老球迷”主播，爱之深责之切；骂完还是会准时守在电视机前，也希望球员被善待。' },
    { id: 'inf_dajia', name: '打假人老陈', short: '老陈', platform: '抖音', followers: 215, type: '监督打假', glyph: '陈', color: '#4B3D36', soft: '#EEE9E4', stance: 'watch', desc: '专盯假球、黑中介与“足球特色校摆拍”，有时言辞激烈，但客观上逼着体系更透明。' },
    { id: 'inf_feng', name: '退役国脚阿峰', short: '阿峰', platform: '抖音', followers: 520, type: '前国脚公益', glyph: '峰', color: '#5D478B', soft: '#EEEAF5', stance: 'constructive', desc: '前国脚，退役后做青训公益与乡村足球；说话有分量，愿意主动为年轻球员和教练挡枪。' },
    { id: 'inf_campus', name: '校园足球日记', short: '校园日记', platform: '视频号', followers: 63, type: '校园足球', glyph: '校', color: '#2F7D5B', soft: '#E7F1EB', stance: 'constructive', desc: '记录一所普通中学的足球队：早读、训练、月考与周末联赛，粉丝不多但口碑极好。' }
  ];
  if (!D.INFLUENCERS) D.INFLUENCERS = INFLUENCERS;

  /* ============================================================
   * 五、派系媒体施压文案模板（{policy} 替换为政策名）
   * ============================================================ */
  const MEDIA_PRESSURE_TEMPLATES = {
    bureau: {
      name: '体育行政系统',
      outlet: '系统内参与官方媒体评论',
      official: [
        { title: '官方媒体评论：{policy}推进应尊重程序与系统稳定', summary: '评论指出，改革不能只凭一股热情“绕过程序”。多位体育系统人士通过官方媒体表示，{policy}在论证与协同上准备不足，基层执行出现观望情绪。' },
        { title: '官媒发声：{policy}需兼顾稳定与长远，不宜“一刀切”', summary: '官方媒体报道强调，体育行政系统承担着赛事、队伍与地方协办的重任。{policy}引发的流程与人员调整，正在让部分业务部门感到不安。' }
      ],
      self: [
        { title: '体育圈自媒体集体转发：“{policy}动了行政系统的奶酪？”', summary: '多个体育自媒体梳理了{policy}触碰的审批与资源分配环节，称系统内部已出现消极执行：“会上点头，会后按老办法办。”' }
      ]
    },
    edu: {
      name: '教育系统',
      outlet: '教育类官方媒体与校园自媒体',
      official: [
        { title: '教育系统媒体发声：{policy}不能以牺牲课时与升学为代价', summary: '教育类官方媒体刊文强调，学校首先是教书育人的地方。围绕{policy}的争议，多位校长与教师通过媒体表达担忧：赛历、师资与升学通道尚未理顺，压力却先落到了学校。' },
        { title: '校园体育观察：{policy}落地需先解决“学训矛盾”', summary: '官方媒体呼吁，{policy}必须尊重教育规律，否则容易把校园足球重新推向“重比赛、轻育人”的老路。' }
      ],
      self: [
        { title: '家长群与教师自媒体接力吐槽：{policy}让学校左右为难', summary: '一篇《我们不是不支持足球，但课总得上完》的文章刷屏教师朋友圈，直指{policy}带来的赛历冲突与额外负担。' }
      ]
    },
    local: {
      name: '地方政府',
      outlet: '地方官媒与城市自媒体',
      official: [
        { title: '地方官媒委婉表态：{policy}应考虑地方财政与城市承载能力', summary: '多地官方媒体在报道中提醒，{policy}涉及场馆、土地与配套投入，地方财政各有难处，“希望政策在落地时给出更清晰的资金与运营安排”。' }
      ],
      self: [
        { title: '本地城市自媒体质问：{policy}的账，最后是不是又要地方买单？', summary: '多个本地资讯号算了一笔账：{policy}带来的配套与运营成本，最终可能压在市县财政身上，引发市民对“重复建设”的担忧。' }
      ]
    },
    capital: {
      name: '资本与俱乐部',
      outlet: '财经与体育商业媒体、俱乐部系自媒体',
      official: [
        { title: '财经媒体提醒：{policy}正在削弱投资人的确定性预期', summary: '财经媒体分析称，{policy}提高了俱乐部的合规与投入压力，部分投资人开始重新评估足球资产，“规则可以严，但需要稳定、可预期”。' }
      ],
      self: [
        { title: '俱乐部系自媒体与体育商业大V密集放风：{policy}让资本想撤了', summary: '多个体育商业账号援引“俱乐部投资人”称，{policy}若继续推进，将缩减青训与引援预算，甚至考虑退出联赛。' }
      ]
    },
    grassroots: {
      name: '基层青训与足校',
      outlet: '足校与基层教练自媒体、地方体育报',
      official: [
        { title: '地方体育报：{policy}让基层足校“看不懂风向”', summary: '报道反映，基层体校与传统足校长期承担着普及与选材任务，{policy}调整了原有路径与补贴方式，让不少基层教练担心“多年的积累被推倒”。' }
      ],
      self: [
        { title: '基层教练群转发的帖子：{policy}不能只护着“新体系”', summary: '一篇署名“县城足校教练”的文章写道：“我们没有大场地和大数据，但很多孩子是从这里开始踢球的。”帖子被大量基层教练转发。' }
      ]
    },
    media: {
      name: '媒体与公众',
      outlet: '官方媒体评论与自媒体大V',
      official: [
        { title: '官方媒体评论：{policy}需要更充分的公共沟通', summary: '评论指出，{policy}涉及公众高度关注的足球资源分配，出台前解释不够充分，容易造成误解与情绪对立。' }
      ],
      self: [
        { title: '自媒体大V与球迷博主集体开麦：{policy}到底动了谁的蛋糕？', summary: '多个账号追问{policy}的决策过程，相关话题登上热搜。也有博主提醒：“批评可以，别把真正想做事的人骂跑。”' }
      ]
    },
    players: {
      name: '球员与教练',
      outlet: '球员经纪团队与教练员协会自媒体',
      official: [
        { title: '体育媒体：{policy}引发球员与教练群体对保障的担忧', summary: '多家体育媒体报道，{policy}推进过程中，一线队、梯队教练与球员的合同、赛程与保障安排缺乏充分沟通，已有教练通过协会渠道表达关切。' }
      ],
      self: [
        { title: '球员经纪人与退役球员博主发声：{policy}别让踢球的人寒心', summary: '多位退役球员与经纪人账号表示，{policy}若忽视球员权益与教练成长，最终受影响的还是球场上的表现。' }
      ]
    }
  };
  if (!D.MEDIA_PRESSURE_TEMPLATES) D.MEDIA_PRESSURE_TEMPLATES = MEDIA_PRESSURE_TEMPLATES;

  /* ============================================================
   * 六、规则手册补充与更新（展示给玩家看的新机制说明）
   * ============================================================ */
  const rb = D.RULEBOOK && D.RULEBOOK.filter(function (sec) { return sec.id === 'mechanics'; })[0];
  if (rb) {
    const patchItem = function (title, text) {
      const it = rb.items.filter(function (x) { return x.title === title; })[0];
      if (it) it.text = text;
    };
    patchItem('回合与行动点', '每个季度是一个行动窗口：游戏按“推进季度”推进，基础行动点 5 点/季度（足协治理能力达到 65 后额外 +1 点），在季度结束时重置。重大政策改革每级消耗 1 点行动点；除政策外，特别行动按板块（企业与投资、留洋与海外、足球城、青训与教练、媒体、治理、经纪、联赛、俱乐部与转会、女足发展、法治与监督、社会与区域）执行“板块连动”：同一季度内首次执行某板块的细类行动消耗 1 点行动点，后续在同一板块内继续推进（如连续与多家企业洽谈、连续处理多项城市运营）不再额外扣行动点，但每个板块每季度最多执行 3—5 次（政策越完善、条件越好，上限越高）。财政、联赛与国家队赛历仍按半年（两个季度）结算一次，但每季度都会结算半个阶段的财政、政策趋势、舆论压力与网红热度。');
    patchItem('任期考核、部门蛰伏、竞选与接班人', '每届任期 4 年（8 个半年阶段、16 个季度），没有固定两届上限。每届结束进行任期考核：综合评分≥50、政治资本≥35、派系最低≥20，并在 6 项任期成绩（国字号突破、青训成果、联赛与清廉、体教与教练、商业与城市、改革里程碑）中至少达成 2 项，即可继续担任足协主席，开启下一届任期。未达标即“下课”：可以转任与你任内政策、行动或项目“息息相关”的足协部门蛰伏，也可以直接交棒给继任者。继任者有自己的施政倾向（延续、务实调整、选择性延续或推倒重来），上任后会逐项审查你留下的政策：有的继续推进，有的降级或直接推翻；代理主席在你蛰伏期间也会调整你留下的部分政策。每项被推翻的政策都会引发相应派系的反应与媒体讨论。转任部门期间，代理主席主政四年，你只能推动该部门相关政策与行动并积累部门答卷；对手任期结束后，可从 6 项承诺中选择 2 项参加足协主席选举，当选后重返主席岗位。任何任期节点或蛰伏期换届时，也可以培养接班人。每届任期结束或提前出局时，系统按 S（≥86）、A（≥74）、B（≥62）、C（≥50）、D（≥38）、E 六级给出历史评价与称号，并记录完整任期履历。');
    patchItem('六级年龄段梯队与选材数据库', '青训梯队按 U9（8—9 岁）、U11（10—11 岁）、U13（12—14 岁）、U15（15—16 岁）、U17（17—18 岁）、U19（19—21 岁）六个年龄段持续培养；开局共 48 名梯队球员（每年龄段 8 人），每人都带年龄、位置、俱乐部青训学院、战术流派标签、能力、潜力与技术特点。梯队每半年成长一次、每半年升龄；U19 中达标者晋升一线队并进入国家队考察名单，其余球员可被选送留洋；年龄满 23 岁仍未晋升者退出梯队。16 家中超俱乐部青训学院各有战术传统，U9／U11 新苗按青训学院等级加权补充，保证各流派持续有新鲜血液。');
    patchItem('足球城项目', '足球城不再只能建一座：足球城是多个可并行的城市项目，每座城市最多落地一个项目，基础可同时推进 2 座，实施“全国足球重点城市”等政策后可扩展到最多 5 座。每座足球城可从 8 座虚构城市与 6 种定位中选择：青训基地型、赛事文旅型、全民足球型、大赛之都型、校园足球型、足球产业型。项目分规划（1 个半年阶段）、建设（2 个半年阶段）、运营与成熟四个阶段，不同定位有不同投资、收益结构、运营期每半年持续加成与风险；运营质量、城市真实性与品牌共同决定游客、就业、税收与“形象工程”风险。只建不运营，同样会遭到媒体与市民反噬。');
    patchItem('青训教练培养体系与执照阶梯', '六个年龄段各设主教练，拥有综合水准与战术、育才、沟通、体能、门将五项能力，以及主修／副修流派和对八种流派的熟练度。梯队战术由主教练主导：主帅上任后，该年龄段主打打法会自动切换为他的足球理念；足协（玩家）的角色是选定青训理念、任免各年龄段主教练，并通过“青训教练研修营”“外派教练赴欧研修”提升其能力。你可以到教练市场按流派、水准、薪酬与“与该批球员的适配度”挑选主帅——理念一致最好；即使不一致，只要主帅的战术更适合这批球员，国少／国青的战力加成也会更高。解雇主帅后由代理教练组暂时按足协理念带队，直到你任命新帅。青训教练体系参考 UEFA／亚足联与中国足协的教练员等级（D—C—B—A—职业级）以及德国、日本的分级培养思路，模拟“在册青训教练—持证结构—青训讲师—外籍／留洋教练—本阶段晋级人数”。');
    patchItem('八大战术流派与循环相克', '在 Tiki-Taka／位置打法、Gegenpressing／反抢、Low Block & Counter、Wing Play、Direct／Route One、Total Football、Catenaccio 与现代 Vertical／快速转换等真实战术传统基础上，游戏抽象出八种流派：高位压迫、传控、全攻全守、长传冲吊、防守反击、两翼齐飞、链式防守、垂直快攻。八种流派构成循环相克：高位压迫克传控与全攻全守；传控克全攻全守与长传冲吊；全攻全守克长传冲吊与防守反击；长传冲吊克防守反击与两翼齐飞；防守反击克两翼齐飞与链式防守；两翼齐飞克链式防守与垂直快攻；链式防守克垂直快攻与高位压迫；垂直快攻克高位压迫与传控。成年国家队由你选择主打风格；六个年龄段梯队由各自主教练主导流派，你再通过选帅与青训理念去引导。适配度由“该流派在人才库中的加权比重 + 主教练对该流派的熟练度”决定，直接加成国字号战力。中超及各级联赛中，流派相克同样会给比赛带来额外优势。');
    rb.items.push(
      {
        title: '球员老化、下滑、退役与新老交替',
        text: '成年队与留洋球员会随年龄增长而成长、巅峰、下滑：24 岁前成长最快，24—29 岁进入平台期，30 岁后缓慢下滑，33—35 岁下滑加快，36 岁以后能力明显衰退。每年年底会评估退役：大多数球员在 35—38 岁之间选择挂靴，能力下滑严重、失去位置的会更早退役；同时存在低概率的“重伤退役”。只有极少数高度自律（自律值高）、保持高水准且自律管理的常青树，才可能像 C 罗那样踢到 41—42 岁。球员退役时会发布退役公告并记入“退役名宿”档案；同时每年会有年轻球员从俱乐部青训与校园体系补充进人才池，保持国家队选材的新陈代谢。',
        links: ['青训教练培养体系与执照阶梯', '留洋与海外青训']
      },
      {
        title: '派系媒体施压与足球网红生态',
        text: '当你推动的政策或行动触动某个派系的利益（派系关系明显下降）时，该派系会动用自己掌控的渠道施压：行政、教育、地方等系统通过官方媒体与系统内参放话，资本、基层、球员与媒体则通过专业媒体、俱乐部系账号与自媒体大V制造舆论。施压会形成持续 2—3 个季度的“舆论压力”，每季度小幅拉低官媒评价、自媒体口碑、球迷信任与政治资本；你可以通过主席新闻发布会、球迷开放日、体教联席会议、俱乐部恳谈会、公开审计等行动去化解。同时，足球网红与意见领袖并不是“敌人”：他们大多真心爱国足、希望中国足球进步——有人做战术科普，有人探营青训，有人靠娱乐化内容把路人带进球场，也有人专门监督打假。他们会评论你的政策、主教练任免与战术选择、国家队战绩与球员退役，为足球带来流量（全网热度）与商业价值；当然，当球队输球或决策失当时，他们的批评也会放大压力。',
        links: ['八大战术流派与循环相克', '球迷文化与社区足球']
      }
    );
  }

  /* ============================================================
   * 七、企业政治属性（行业利益优先）与国企/央企特殊设定
   *   - 行业企业：以本行业利益为主，会扶持派系、安插自己人；不能“为爱投资”
   *   - 国企央企：投资体量更小、不争控制权/不搞政治渗透；但没有成绩时同样会转向其他派系
   * ============================================================ */
  const SECTOR_POLITICS = {
    realestate: {
      backFaction: 'local', label: '地方政府', capture: 0.95, agenda: '土地、规划与城市配套',
      motive: '以项目配套、土地与政策空间为第一诉求；会通过地方关系与城市项目维护自身利益。'
    },
    ecommerce: {
      backFaction: 'media', label: '媒体与公众', capture: 0.9, agenda: '流量、曝光与粉丝转化',
      motive: '看重流量与话题，善于用媒体与平台舆论换取商业条件，也会扶持亲近自己的媒体派系。'
    },
    tech: {
      backFaction: 'capital', label: '资本与俱乐部', capture: 0.8, agenda: '技术项目、数据与长期订单',
      motive: '偏好智慧场馆、数据与青训科技项目；会通过专家与顾问网络影响项目标准与采购。'
    },
    energy: {
      backFaction: 'local', label: '地方政府', capture: 0.85, agenda: '地方项目、长期冠名与政策协同',
      motive: '现金流雄厚但强调政策方向与地方关系，重大合作必绑定地方利益与长期资源。'
    },
    soe: {
      backFaction: 'bureau', label: '体育行政系统', capture: 0.08, agenda: '政策任务、社会责任与稳定',
      motive: '承担社会责任与政策任务，投资体量有限、不追求控制足协权力，也不安插自己人牟利；但成绩长期不佳时同样会转向其他派系。',
      nonInterfere: true
    },
    foreign: {
      backFaction: 'capital', label: '资本与俱乐部', capture: 0.7, agenda: '合规、品牌、股权与国际通道',
      motive: '带来国际资源但尽调严苛，对政策稳定与清廉高度敏感；会资助亲市场、亲国际化的派系与声音。'
    },
    private: {
      backFaction: 'players', label: '球员与教练', capture: 0.6, agenda: '现金流、俱乐部生存与地方资源',
      motive: '机制灵活但资金有限，重实际回报与家乡关系；会通过人情网络游说，但抗风险能力弱。'
    }
  };
  if (!D.SECTOR_POLITICS) D.SECTOR_POLITICS = SECTOR_POLITICS;
  // 国企/央企：投资力度明显小于其他行业企业，且不以逐利方式插手足协权力
  D.ENTERPRISES.forEach(function (e) {
    if (e.sector !== 'soe') return;
    e.scale = Math.min(e.scale, 0.85);
    e.willingBase = Math.min(e.willingBase, 46);
    e.nonInterfere = true;
    e.tag = '政策协同型 · 稳健有限';
    e.desc = e.desc + ' 国企/央企的投资通常更审慎、体量也更有限，不追求控制足协权力，但同样看重成绩与政策方向。';
  });

  /* ============================================================
   * 八、让“合作/赞助”事件选项也只说好的一面（真实账本留到后面再翻）
   * ============================================================ */
  if (Array.isArray(D.EVENTS)) {
    const lunch = D.EVENTS.filter(function (e) { return e.id === 'lunch_hint'; })[0];
    if (lunch) {
      lunch.intro = '一次看似普通的商务晚宴。某俱乐部投资人聊起球队准入和用地配套的难处，希望在关键节点得到足协更多理解与支持，愿意以“青训赞助”的名义追加一笔资金，还热情地安排了“私人答谢”。\n\n席间气氛很好，对方把话说得很诚恳。你怎么回应？';
      if (lunch.choices && lunch.choices[1]) {
        lunch.choices[1].label = '接受青训赞助，婉拒私人安排';
        lunch.choices[1].detail = '钱直接进青训专户，合作公开透明，先解燃眉之急。';
      }
      if (lunch.choices && lunch.choices[2]) {
        lunch.choices[2].label = '接受赞助，也给对方一个面子';
        lunch.choices[2].detail = '资金与私人答谢一并收下，维护好这段重要的合作关系。';
      }
    }
  }

  /* ============================================================
   * 八点五、政策与行动描述“只讲好处/正向目标”，不预告未来坏处
   * ============================================================ */
  const SANITIZED_ACTION_DESCS = {
    character_class: '把各梯队新星与成年队球星集中起来，邀请心理老师、退役球员与法律顾问讲授职业素养、媒体应对、情感边界与职业规划，帮助年轻球员健康成长。',
    enterprise_service: '对关系偏冷或正在观望的企业一对一走访，协调注册、税务、场地、青训补偿与舆情应对等堵点，推动合作继续深化、投资持续加码。',
    agent_transparency: '抽查转会佣金、阴阳合同与青训补偿流向，要求关键条款备案，让经纪行业更规范、更透明，保护球员与俱乐部。',
    agent_crackdown: '联合公安、税务与足协纪律部门专项整治无证黑经纪、阴阳合同、诱骗未成年球员与赌球链条，为青训与联赛营造更干净的环境。',
    audit_release: '把足协与联赛公司的账本摊在阳光下，主动接受媒体与球迷监督，让每一笔钱都花得明明白白，赢得社会信任。'
  };
  Object.keys(SANITIZED_ACTION_DESCS).forEach(function (k) { if (D.ACTIONS && D.ACTIONS[k]) D.ACTIONS[k].desc = SANITIZED_ACTION_DESCS[k]; });
  const SANITIZED_POLICY_DESCS = {
    foreign_stars: '引进高水平外援与巨星，带来上座率、版权与城市流量，让联赛更有观赏性和商业价值，也让本土球员在高水平对抗中成长。',
    agent_governance: '为经纪行业立规矩、搭桥梁，建立规范透明的行业秩序，让球员与市场之间的通道更专业、更顺畅。',
    industry_sponsor: '企业愿意为足球掏钱是好事：建立白名单与利益冲突披露，把流量与资金引向城市消费、青训和联赛发展。'
  };
  Object.keys(SANITIZED_POLICY_DESCS).forEach(function (k) {
    const pol = (D.POLICIES || []).filter(function (x) { return x.id === k; })[0];
    if (pol) pol.desc = SANITIZED_POLICY_DESCS[k];
  });

  /* ============================================================
   * 九、联赛大案：行业资本做假账（曼城式）、俱乐部操控比赛（电话门式）
   *     与球员涉赌操控比赛（由其他行业资金链影响）——均为虚构事件链
   * ============================================================ */
  function evBigClub(s, rank) {
    const arr = (s.clubs || []).slice().sort(function (a, b) { return (b.strength || 0) - (a.strength || 0); });
    return arr[Math.min(rank || 0, Math.max(0, arr.length - 1))] || { id: '', name: '某争冠俱乐部', strength: 70, health: 70, points: 0, city: '' };
  }
  function evAdjustClub(s, clubId, pts, strength, health) {
    const club = (s.clubs || []).filter(function (c) { return c.id === clubId; })[0];
    if (!club) return null;
    if (pts) club.points = Math.max(0, (club.points || 0) + pts);
    if (strength) club.strength = Math.max(45, Math.min(86, Math.round(((club.strength || 70) + strength) * 10) / 10));
    if (health) club.health = Math.max(0, Math.min(100, Math.round(((club.health || 65) + health) * 10) / 10));
    return club;
  }
  function evShiftEnterprises(s, sectors, wDelta, rDelta) {
    if (!s.enterprises || !s.enterprises.items) return;
    Object.keys(s.enterprises.items).forEach(function (k) {
      const it = s.enterprises.items[k]; if (!it) return;
      const def = (D.ENTERPRISES || []).filter(function (e) { return e.id === k; })[0];
      if (!def || sectors.indexOf(def.sector) < 0) return;
      it.willing = Math.max(8, Math.min(96, Math.round(((it.willing || 50) + wDelta) * 10) / 10));
      it.relation = Math.max(0, Math.min(100, Math.round(((it.relation || 50) + rDelta) * 10) / 10));
      it.loyalty = Math.max(0, Math.min(100, Math.round(((it.loyalty || 55) + rDelta * 0.8) * 10) / 10));
    });
  }
  if (Array.isArray(D.EVENTS)) {
    const EXTRA_EVENTS = [
      /* ---------- 1. 财务公平：多年做假账（曼城式） ---------- */
      {
        id: 'ffp_fake_ledger', title: '财务公平调查：六年“赞助收入”对不上账', source: '足球财务公平监管委员会（虚构）', category: '联赛', glyph: '账', cooldown: 99, once: true, weight: 1.7,
        when: function (s) { return s.turn >= 3 && !s.flags.ffpMode; },
        intro: function (s) {
          const club = evBigClub(s, 0);
          return '足球财务公平监管委员会发布长达 180 页的审查报告：过去 6 个赛季，' + club.name + '通过关联赞助商、影子公司和“品牌咨询服务费”累计虚增收入约 10 亿英镑（折合约 90 亿元人民币），借此绕过财务公平与工资帽审查、维持远超营收的巨额投入。\n\n账面上，俱乐部年年盈利、赞助商源源不断；但调查发现，这些“赞助款”大多来自俱乐部投资方自己控制的关联企业。俱乐部发声明称所有合同“真实、合法、经得起检验”，其背后的行业投资方也公开力挺：“这是竞争对手在操纵舆论。”\n\n报告曝光后，其他俱乐部联名要求扣分、剥夺冠军并限制转会；媒体则分成“规则面前人人平等”和“别把金主逼走”两派。';
        },
        choices: [
          {
            label: '按规则重罚：扣分、剥夺冠军、限制转会', detail: '规则不是给没钱的人定的。',
            flags: { ffpMode: 'hard' }, schedule: { id: 'ffp_appeal', delay: 2 },
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, -8, -3, -14);
              evShiftEnterprises(s, ['realestate', 'ecommerce', 'tech', 'private'], -3, -2);
              return { integrity: 3, leagueHealth: 1.2, fanTrust: 2.5, mediaOfficial: 2, mediaSelf: 1, capital: -4, local: -3, commercial: -1.5, funds: -2 };
            },
            news: function (s) {
              const club = evBigClub(s, 0);
              return { source: 'official', title: '财务公平监管开出重磅罚单：' + club.name + '被扣分、剥夺冠军并限制转会', summary: '监管机构认定' + club.name + '连续 6 个赛季通过关联交易虚增收入约 10 亿英镑，处以联赛扣分、剥夺近季冠军并限制转会窗口的重罚。多家行业赞助商警告将“重新评估投入”，投资方则表示将上诉。', tone: 'neg', tag: '联赛' };
            },
            outcome: function (s) {
              const club = evBigClub(s, 0);
              return '罚单落地的当天，' + club.name + '的球迷在基地外拉起横幅，另一派球迷则在场外放起烟花。俱乐部被扣分、冠军被剥夺、转会窗被冻结，背后的行业投资方公开表示“将通过一切渠道维权”。联赛公信力暂时被守住，但资本圈的寒意在蔓延。';
            }
          },
          {
            label: '以罚款与和解收场，不扣分', detail: '重罚会吓跑金主，联赛经不起第二次金元退潮。',
            flags: { ffpMode: 'settle' }, schedule: { id: 'ffp_leak', delay: 2 },
            watch: { key: 'ffp_settle', text: '财务和解：俱乐部缴纳和解金后免于扣分，但关联赞助与做账细节仍掌握在监管机构与媒体手中。', severity: 'mid' },
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, 0, 0, -2);
              return { funds: 6, capital: 2, local: 2, commercial: 1, integrity: -2, mediaSelf: -2, fanTrust: -2, leagueHealth: -0.8 };
            },
            news: function (s) {
              const club = evBigClub(s, 0);
              return { source: 'pro', title: '和解收场：' + club.name + '缴纳 6 亿元和解金，免于扣分', summary: '俱乐部与监管机构达成和解，向联赛青训基金缴纳 6 亿元，不扣分、不剥夺冠军。投资方称“这是对联赛最负责任的选择”，但多家俱乐部质疑“有钱就能买平安”。', tone: 'neu', tag: '联赛' };
            },
            outcome: '俱乐部如释重负，投资人公开感谢足协“务实、懂大局”；联赛其他球队的管理层则在私下群里冷笑。监管机构一名匿名人士把审查邮件抄送给了相熟的记者——他说：“总得有人记得这 10 亿英镑是怎么没的。”'
          },
          {
            label: '公开力挺：这是针对投资方的舆论战', detail: '金主不能寒心，联赛的盘子还要靠他们撑着。',
            flags: { ffpMode: 'deny' }, schedule: { id: 'ffp_leak', delay: 1 },
            watch: { key: 'ffp_deny', text: '公开力挺涉案俱乐部：将财务公平调查定性为舆论战，完整审查报告仍未公开。', severity: 'high' },
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, 0, 0, 2);
              return { capital: 3, local: 2, commercial: 1, integrity: -3, mediaSelf: -4, fanTrust: -3, mediaOfficial: -1 };
            },
            news: { source: 'self', title: '足协公开力挺涉案俱乐部：“财务公平调查不应成为舆论战工具”', summary: '足协表态称审查报告“存在断章取义”，呼吁外界给投资方一个“公平的营商环境”。多家俱乐部与球迷组织公开表达不满，认为足协在替金主站台。', tone: 'neg', tag: '联赛' },
            outcome: '你的表态被财经媒体做成大字标题：“足协主席：别把金主逼走。”投资方松了口气，转头就加大了在联赛的投入；但球迷和中小俱乐部没有忘：6 年、10 亿英镑的账，还没人算。'
          }
        ]
      },
      {
        id: 'ffp_leak', title: '内部邮件曝光：六年假账被逐笔核对', source: '独立媒体与匿名监管人士', category: '联赛', glyph: '曝', cooldown: 99, once: true, weight: 1,
        when: function (s) { return s.flags.ffpMode === 'settle' || s.flags.ffpMode === 'deny'; },
        intro: function (s) {
          const club = evBigClub(s, 0);
          return '一封被泄露的内部邮件彻底点燃舆论：' + club.name + '的财务主管曾把关联赞助商打来的资金拆成 47 笔“品牌咨询费”分批入账；更致命的是，同一批行业企业还通过赞助、球员交易与青训合作向俱乐部输送资金，并借此换取足协审批与联赛资源。自媒体连夜做出长图，标题是《六年、10 亿英镑、47 家空壳公司》。\n\n反对方球迷在足协门口举牌：“今天能买通账本，明天就能买通冠军。”投资方则放出风声：若足协“翻旧账”，将立刻撤出俱乐部与青训投资。';
        },
        choices: [
          {
            label: '重新立案，追加处罚并追缴', detail: '纸包不住火，这次必须按规则来。',
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, -10, -2.5, -16);
              evShiftEnterprises(s, ['realestate', 'ecommerce', 'tech', 'private'], -4, -3);
              return { integrity: 4, leagueHealth: 1.5, fanTrust: 3, mediaOfficial: 2.5, mediaSelf: 2, capital: -5, local: -4, commercial: -1, funds: -1 };
            },
            news: { source: 'official', title: '足协重新立案：涉案俱乐部被追加扣分，多名行业赞助商被约谈', summary: '在内部邮件曝光后，足协宣布重新立案，对涉案俱乐部追加扣分与转会限制，并约谈多家存在关联交易嫌疑的行业赞助商。投资方称将“用法律手段回应”。', tone: 'neu', tag: '联赛' },
            outcome: function (s) {
              const club = evBigClub(s, 0);
              return '审查组重新进驻' + club.name + '，47 笔“咨询费”被逐笔核对。俱乐部被追加扣分，转会窗继续冻结，部分关联企业被要求限期说明资金用途。舆论称赞足协“终于硬了一回”，但资本圈开始用脚投票：几家行业赞助商悄悄暂停了在谈的合作。';
            }
          },
          {
            label: '罚酒三杯：再罚一笔款，维持原判', detail: '已经定了调子，再翻案只会让足协更难堪。',
            flags: { ffpCover: true },
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, 0, 0, -3);
              return { funds: 5, capital: 1, local: 1, integrity: -2, mediaSelf: -4, fanTrust: -3, leagueHealth: -1, risk: 4 };
            },
            news: { source: 'self', title: '追加罚款了事？球迷嘲讽“假账罚出真金白银进足协口袋”', summary: '足协宣布对俱乐部追加一笔罚款后维持原判，不追加扣分。球迷与媒体质疑“避重就轻”，多家俱乐部联名要求公开完整审查报告。', tone: 'neg', tag: '联赛' },
            outcome: '俱乐部又交了一笔罚款，足协账上多了一串数字；但“47 家空壳公司”的梗图已经传遍全网。投资方看懂了信号：账可以做，只要别做得太难看——下一次，他们只会做得更隐蔽。'
          },
          {
            label: '把责任推给俱乐部财务团队，暂停其职务', detail: '找几个替罪羊，给公众一个交代。',
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, -2, 0, -4);
              return { capital: 2, local: 1, integrity: -1.5, mediaSelf: -2.5, fanTrust: -1.5, leagueHealth: -0.5, risk: 2 };
            },
            news: { source: 'pro', title: '俱乐部财务总监被停职“背锅”，足协称“未发现其他人参与”', summary: '足协通报称问题系俱乐部财务团队“操作失误”，已暂停财务总监职务。媒体追问：47 家空壳公司、连续 6 年，真的是一个人能操作的吗？', tone: 'neu', tag: '联赛' },
            outcome: '财务总监成了唯一被处理的人，俱乐部照常参赛，投资方照常注资。几天后，一名前俱乐部会计向媒体爆料：自己手上有更完整的流水，“如果足协想看，随时可以给”。'
          }
        ]
      },
      {
        id: 'ffp_appeal', title: '俱乐部上诉：国际仲裁与联赛禁令的拉锯', source: '国际体育仲裁与财经媒体', category: '联赛', glyph: '裁', cooldown: 99, once: true, weight: 1,
        when: function (s) { return s.flags.ffpMode === 'hard'; },
        intro: function (s) {
          const club = evBigClub(s, 0);
          return club.name + '向国际体育仲裁机构提起上诉，称足协处罚“程序瑕疵、选择性执法、缺乏听证”。其投资方放话：若处罚不撤销，将撤出全部青训与足球城投资，并联合多家行业企业暂停对联赛的赞助。\n\n另一边，联赛其他俱乐部联名递交请愿书，要求足协“顶住压力、公开证据链”，否则以后财务公平规则将形同虚设。仲裁庭要求足协在两周内提交完整审查材料。';
        },
        choices: [
          {
            label: '坚持处罚，公开证据链', detail: '规则一旦低头，就再也立不起来。',
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, 0, -1, -4);
              evShiftEnterprises(s, ['realestate', 'ecommerce', 'tech', 'private'], -2, -1);
              return { integrity: 3, mediaOfficial: 2, fanTrust: 2, leagueHealth: 0.8, capital: -3, local: -2, commercial: -1.5, funds: -1 };
            },
            news: { source: 'official', title: '足协公开 180 页证据链，仲裁庭驳回俱乐部暂缓处罚申请', summary: '足协向仲裁庭提交完整审查材料，并首次向公众公开关键证据。仲裁庭驳回俱乐部暂缓处罚申请，但要求足协在后续执行中保障俱乐部申辩权。', tone: 'pos', tag: '联赛' },
            outcome: '证据链被逐页公开，仲裁庭驳回了俱乐部的暂缓申请。投资方没有撤资，但明显冷了下来；其他俱乐部则罕见地站在足协一边——他们知道，下一次轮到谁，全靠规则还管不管用。'
          },
          {
            label: '减免部分扣分，换取投资方长期承诺', detail: '规则要守，但联赛也得有人投钱。',
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, 4, 0, 3);
              return { funds: 4, capital: 2, local: 2, commercial: 1, integrity: -2, mediaSelf: -1.5, fanTrust: -1.5, leagueHealth: -0.6 };
            },
            news: { source: 'pro', title: '足协与投资方达成妥协：部分扣分被减免，换取十年青训与足球城承诺', summary: '足协宣布减免部分扣分，作为交换，投资方承诺未来十年继续投入青训与足球城项目。多家俱乐部批评这是“用规则换投资”。', tone: 'neu', tag: '联赛' },
            outcome: '投资方在协议上签了字，联赛账面上的“长期投资”保住了；但其他俱乐部的老板私下说得很直白：“今天扣分可以谈，明天是不是冠军也可以谈？”'
          },
          {
            label: '把案件写入联赛财务规则改革，建立独立监管', detail: '借这次风波，把规则补得更严。',
            effects: { integrity: 2, leagueHealth: 2, mediaOfficial: 1.5, fanTrust: 1, capital: -1, funds: -2 },
            news: { source: 'official', title: '足协宣布成立独立财务监管机构，财务公平规则全面修订', summary: '足协宣布设立独立财务监管委员会，要求俱乐部披露关联交易与真实资金来源，并引入第三方审计。投资方普遍欢迎规则清晰，但对“透明度”仍心存戒备。', tone: 'pos', tag: '联赛' },
            outcome: '你把这场官司变成了改革的入口：独立监管、关联交易披露、第三方审计一并写进新规。官司本身退居次席，但从此以后，做假账会更难——至少不会那么明目张胆。'
          }
        ]
      },

      /* ---------- 2. 电话门：俱乐部操控比赛（尤文式，与博彩勾连） ---------- */
      {
        id: 'calciopoli_tapes', title: '“电话门”录音曝光：俱乐部与裁判官员的 200 通电话', source: '警方监听与媒体联合调查', category: '联赛', glyph: '电', cooldown: 99, once: true, weight: 1.75,
        when: function (s) { return s.turn >= 4 && !s.flags.calciopoliMode; },
        intro: function (s) {
          const club = evBigClub(s, 0);
          return '警方在调查一起跨境网络赌博案时，意外查获一段持续 14 个月的监听录音：' + club.name + '俱乐部总经理与联赛裁判委员会一名核心官员通话超过 200 次，内容涉及“关键场次别让比赛失去悬念”“那几场按我们的节奏来”“让年轻裁判上”等安排；部分通话结束后，境外多家博彩公司盘口出现异常大额下注，同一位裁判执法的多场比赛，比分与盘口高度吻合。\n\n媒体把这件事称作“电话门 2.0”。录音还显示，俱乐部背后的行业投资人与中间人用“赞助费”“咨询费”向裁判和球员输送利益，再通过关联企业把资金洗白。联赛官方连夜开会，球迷在足协楼下高喊“退钱”“还我干净联赛”。';
        },
        choices: [
          {
            label: '移交公安与司法机关，彻查到底', detail: '哪怕把联赛翻个底朝天，也要把假球和赌球链条挖出来。',
            flags: { calciopoliMode: 'hard' }, schedule: { id: 'calciopoli_aftermath', delay: 2 },
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, -12, -5, -22);
              evShiftEnterprises(s, ['realestate', 'ecommerce', 'tech', 'private', 'energy'], -5, -4);
              return { integrity: 4.5, leagueHealth: 2.5, fanTrust: 3, mediaOfficial: 3, mediaSelf: 2.5, capital: -6, local: -5, players: -1, funds: -3 };
            },
            news: function (s) {
              const club = evBigClub(s, 0);
              return { source: 'official', title: '“电话门”升级：' + club.name + '被扣分并接受刑事调查，涉案裁判停职', summary: '足协宣布将“电话门”线索移交公安与司法机关，' + club.name + '被扣除联赛积分、涉案裁判与官员停职接受调查。多家关联企业被要求说明资金往来，投资方称“这是对联赛的毁灭性打击”。', tone: 'neu', tag: '联赛' };
            },
            outcome: function (s) {
              const club = evBigClub(s, 0);
              return '警车停在' + club.name + '总部楼下，带走了一箱箱财务与通讯资料。俱乐部被大幅扣分，涉案裁判被停职，多名中间人落网。境外博彩集团紧急关闭相关盘口，部分行业赞助商连夜撤下广告牌。联赛短期内会很难看，但至少比分终于开始像比分了。';
            }
          },
          {
            label: '足球内部处理：罚款 + 扣分，不牵涉刑事', detail: '家丑不可外扬，联赛还要继续踢下去。',
            flags: { calciopoliMode: 'soft' }, schedule: { id: 'calciopoli_leak', delay: 2 },
            watch: { key: 'calciopoli_soft', text: '“电话门”内部处理：俱乐部仅被罚款与小幅扣分，裁判未移交司法，录音完整内容仍未公开。', severity: 'high' },
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, -5, 0, -8);
              return { funds: 6, capital: 2, local: 2, integrity: -2, fanTrust: -2, mediaSelf: -3, leagueHealth: -1.5 };
            },
            news: { source: 'pro', title: '“电话门”内部处理：涉案俱乐部罚款扣分，不涉刑事追责', summary: '足协宣布对涉案俱乐部罚款并扣除少量积分，涉事裁判停赛数轮。足协强调“要以大局为重，保障联赛完整进行”，但被问及录音完整内容时拒绝公开。', tone: 'neu', tag: '联赛' },
            outcome: '俱乐部交了罚款、扣了几分，裁判停赛几轮后换了个身份继续吹比赛。联赛照常进行，球迷的骂声渐渐被新的话题盖过——但那些录音还在某个记者的硬盘里，等着一个更合适的时机。'
          },
          {
            label: '公开定性为“境外博彩集团与不良媒体造谣”', detail: '没有确凿证据，先稳住联赛和金主再说。',
            flags: { calciopoliMode: 'deny' }, schedule: { id: 'calciopoli_leak', delay: 1 },
            watch: { key: 'calciopoli_deny', text: '公开否认“电话门”：将录音定性为境外博彩集团与媒体合谋造谣，相关调查被叫停。', severity: 'high' },
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, 0, 0, 2);
              return { mediaSelf: -6, fanTrust: -4, integrity: -3, political: -3, capital: 3, local: 2, mediaOfficial: -1 };
            },
            news: { source: 'self', title: '足协否认“电话门”：称录音系境外博彩集团与不良媒体合谋伪造', summary: '足协召开发布会，称相关录音“存在剪辑与伪造痕迹”，是境外博彩集团与不良媒体的合谋造谣，宣布暂停内部调查。多家中立媒体与球迷组织强烈质疑。', tone: 'neg', tag: '联赛' },
            outcome: '你在发布会上把矛头指向“境外博彩集团与不良媒体”，俱乐部投资方公开鼓掌。但第二天，更多完整录音开始在网上逐段放出：这一次，连通话时间与裁判名单都打了字幕。'
          }
        ]
      },
      {
        id: 'calciopoli_leak', title: '检方收网：电话录音与投注流水坐实“操控比赛”', source: '公安通报与深度调查报道', category: '联赛', glyph: '捕', cooldown: 99, once: true, weight: 1,
        when: function (s) { return s.flags.calciopoliMode === 'soft' || s.flags.calciopoliMode === 'deny'; },
        intro: function (s) {
          const club = evBigClub(s, 0);
          return '被移交媒体的完整录音与资金流水坐实了外界猜测：' + club.name + '通过中间人向 3 名裁判、2 名球员支付“咨询费”，安排至少 6 场关键比赛的执法尺度；境外博彩集团则依据赛前信息在盘口下注，单场流水最高达数亿元。\n\n更令足协难堪的是，部分资金经由行业赞助商、经纪人公司与 MCN 的“直播合作款”洗白——这条利益链上，没有谁只是“被蒙在鼓里”。检方已对俱乐部高管、涉事裁判与中间人立案，并要求足协移交全部内部调查材料。';
        },
        choices: [
          {
            label: '全面追责：剥夺冠军、强制降级、终身禁足，移送司法', detail: '错已经犯了，只能刮骨疗毒。',
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, -15, -6, -25);
              evShiftEnterprises(s, ['realestate', 'ecommerce', 'tech', 'private', 'energy'], -6, -5);
              return { integrity: 5, leagueHealth: 2.8, fanTrust: 3.5, mediaOfficial: 3, mediaSelf: 3, capital: -7, local: -5, commercial: -1.5, funds: -3 };
            },
            news: function (s) {
              const club = evBigClub(s, 0);
              return { source: 'official', title: '足协全面追责“电话门”：' + club.name + '降级、剥夺冠军，涉案裁判终身禁足', summary: '在检方通报后，足协宣布对' + club.name + '处以强制降级、剥夺冠军、顶格扣分，涉案裁判与中间人终身禁足，多家协助洗钱的行业赞助商被列入黑名单。舆论称这是“中国足球版电话门”的开端。', tone: 'neg', tag: '联赛' };
            },
            outcome: function (s) {
              const club = evBigClub(s, 0);
              return club.name + '被强制降级，冠军奖杯被收回，涉案裁判被终身禁足。多家协助洗钱的行业赞助商被列入黑名单，资本圈一片哀嚎，但球迷在足协门口自发拉起横幅：“迟到总比不到好。”联赛要重新赢回信任，还需要很久，但至少开始了。';
            }
          },
          {
            label: '有限问责：处罚裁判与中间人，俱乐部罚款了事', detail: '抓几个裁判和中间人交差，把俱乐部和赞助商保住。',
            flags: { calciopoliCover: true },
            effects: function (s) {
              const club = evBigClub(s, 0);
              evAdjustClub(s, club.id, -3, 0, -5);
              return { funds: 8, capital: 2, local: 2, integrity: -3, mediaSelf: -5, fanTrust: -3.5, leagueHealth: -2, risk: 5 };
            },
            news: { source: 'self', title: '“电话门”问责被指避重就轻：裁判顶罪，俱乐部仅被罚款', summary: '足协宣布涉案裁判与中间人被处罚，涉案俱乐部缴纳罚款后保留联赛资格。舆论质疑“真正操控比赛的人在包厢里看球”，反赌反操纵的声音愈演愈烈。', tone: 'neg', tag: '联赛' },
            outcome: '三名裁判和几个中间人成了“电话门”的全部答案。俱乐部交了罚款，赞助商继续挂广告牌，联赛照常开球。球迷把这天的足协公告截图存了下来，配文：“原来操控比赛，罚点钱就行了。”'
          },
          {
            label: '等舆论降温：暂缓处理，继续观察', detail: '风口浪尖上别乱动，等司法结果出来再说。',
            effects: { mediaSelf: -4, fanTrust: -3, integrity: -2, leagueHealth: -1.5, risk: 3 },
            news: { source: 'pro', title: '足协称“等待司法结论”，反赌反操纵工作暂缓推进', summary: '足协表示尊重司法机关调查，暂不追加行业处罚。多场涉案比赛至今没有官方定性，博彩盘口仍在正常开出，球迷不满情绪持续发酵。', tone: 'neg', tag: '联赛' },
            outcome: '你把决定往后拖，等着司法机关给答案。联赛在质疑声中继续运转，涉案俱乐部照常争冠，盘口照常开盘。时间也许能冲淡一切，但“电话门”这三个字，已经成了球迷口中联赛的新外号。'
          }
        ]
      },
      {
        id: 'calciopoli_aftermath', title: '风暴之后：裁判体系重建与资本寒潮', source: '财经媒体与联赛会议纪要', category: '联赛', glyph: '后', cooldown: 99, once: true, weight: 1,
        when: function (s) { return s.flags.calciopoliMode === 'hard'; },
        intro: '“电话门”把联赛的公信力撕开一道口子。外资与主流赞助商暂停续约，要求足协证明“比赛结果是干净的”；中小俱乐部则拍手称快，要求彻底清理与行业资本勾连的俱乐部高层。\n\n多家行业企业开始重新评估足球投资：他们担心被卷入丑闻，也担心新规会削弱自己的话语权。资本圈私下传话：如果足协借机搞“运动式清算”，明年的赞助和投资都会“重新考虑”。联赛到了必须选择方向的时候。',
        choices: [
          {
            label: '建立独立裁判监督与反操纵机制，公开裁判选派与资金审查', detail: '把权力关进透明的笼子里。',
            effects: { integrity: 3, leagueHealth: 2.5, mediaOfficial: 2, fanTrust: 2, capital: -2, local: -1, funds: -2 },
            news: { source: 'official', title: '足协成立独立裁判监督委员会：选派公开、资金审查、与博彩数据公司联动监测', summary: '足协宣布成立独立于联赛公司的裁判监督委员会，所有关键场次裁判选派提前公开，并与国际博彩监测机构建立异常投注预警。投资方称“规则清晰是好事”，但抱怨“成本会上升”。', tone: 'pos', tag: '联赛' },
            outcome: '独立裁判监督委员会挂牌成立，关键场次选派提前公示，异常投注数据被实时接入；行业资本虽然嘟囔“管得太细”，但规范的联赛反而更容易拿到长期赞助。风暴过后，地基比原来更结实了一些。'
          },
          {
            label: '安抚行业资本，设过渡期宽限', detail: '先把金主稳住，改革以后慢慢来。',
            effects: { capital: 3, local: 2, commercial: 1.5, integrity: -2, fanTrust: -1.5, mediaSelf: -1.5, leagueHealth: -0.8 },
            news: { source: 'pro', title: '足协与行业投资方闭门会谈：新规设三年过渡期，暂不追溯旧账', summary: '足协与多家行业投资方达成默契：新监管规则设置三年过渡期，暂不追溯历史赞助与关联交易。资本信心暂时恢复，但球迷批评“电话门还没翻篇就开始讲和”。', tone: 'neu', tag: '联赛' },
            outcome: '投资方重新坐回了谈判桌，联赛的商业盘子稳住了。新规留了三年过渡期，旧账暂时没人再提——只是球迷看台新添了一条横幅：“电话门过去了吗？我们没忘。”'
          },
          {
            label: '公开听证，把处理权交给联赛与球迷监督', detail: '让所有利益相关方都坐在同一张桌子前。',
            effects: { mediaSelf: 2, fanTrust: 2, mediaOfficial: 1, integrity: 1.5, capital: -2.5, local: -2, leagueHealth: 0.8 },
            news: { source: 'official', title: '足协召开“电话门”公开听证会：俱乐部、球员、球迷与投资方同场对质', summary: '听证会全程直播，涉案俱乐部、裁判代表、球迷组织与投资方轮番发言。虽然争论激烈，但足协承诺将根据听证意见制定新赛季监管规则，被媒体评价为“难得的一次公开透明”。', tone: 'pos', tag: '联赛' },
            outcome: '听证会开了整整六个小时，投资方、俱乐部、球迷与裁判代表第一次坐在同一间屋子里对质。没有谁完全满意，但过程被全程直播，规则终于不再是几个人关起门来定。'
          }
        ]
      },

      /* ---------- 3. 跨境博彩链条影响球员（后面由其他行业牵线） ---------- */
      {
        id: 'industry_betting_ring', title: '跨境博彩网伸向球员：先“合作”，再让你下注', source: '公安通报与财经调查', category: '联赛', glyph: '赌', cooldown: 99, once: true, weight: 1.7,
        when: function (s) { return s.turn >= 3 && !s.flags.bettingMode; },
        intro: '公安通报一起跨境网络博彩案：某境外博彩集团通过境内代理，以“体育数据顾问”“赛事竞猜推广”“直播带货合作”等名义接触中超与中甲球员，先给小额“信息费”和打赏建立信任，再诱导球员下注自己或队友参与的比赛，并要求在关键场次“控制比分”“吃牌”“送点”。\n\n顺着资金链追查，发现背后还有 MCN 机构、经纪公司、夜店老板与部分行业赞助商牵线搭桥：他们用“商业合作”“直播推广”包装资金，用球员的流量与把柄换取回报。目前已有 2 名中超球员、1 名青训球员被带走协助调查，涉赌流水仍在统计。\n\n球迷在问：为什么每次出事，最后被推出来的总是球员？',
        choices: [
          {
            label: '联合公安专项彻查，涉赌球员终身禁足、涉事企业列入黑名单', detail: '不管牵扯到球员、经纪人还是赞助商，一查到底。',
            flags: { bettingMode: 'hard' },
            effects: function (s) {
              evShiftEnterprises(s, ['ecommerce', 'private', 'realestate', 'energy'], -4, -3);
              return { integrity: 4, fanTrust: 2.5, mediaOfficial: 2.5, mediaSelf: 2, leagueHealth: 1.5, players: -2, capital: -3, local: -1.5, funds: -2 };
            },
            news: { source: 'official', title: '足协联合公安彻查“博彩链条”：涉赌球员终身禁足，多家赞助商与MCN被查', summary: '足协与公安成立联合专案组，对涉赌球员处以终身禁足，多名经纪人、MCN负责人与行业赞助商被采取强制措施。足协强调“球员不是唯一该负责的人”。', tone: 'pos', tag: '联赛' },
            outcome: '联合专案组顺线查封了多家以“文化传媒”“体育营销”为壳的公司，涉案球员被终身禁足，牵线的经纪人、夜店老板与行业赞助商一个没跑。球迷拍手称快，也有俱乐部抱怨“阵容被打残”，但更衣室里的赌球群聊明显安静了下来。'
          },
          {
            label: '抓大放小：只处罚被带走的球员，对外称“个别现象”', detail: '联赛经不起第二次大地震，先保住大多数人和赞助商。',
            flags: { bettingMode: 'soft' }, schedule: { id: 'betting_cover_leak', delay: 2 },
            watch: { key: 'betting_soft', text: '涉赌“个别现象”说法：仅处罚被带走球员，未深查MCN、经纪人与赞助商的资金链。', severity: 'mid' },
            effects: function (s) {
              return { mediaSelf: -3, fanTrust: -2, integrity: -1.5, risk: 4, players: -0.5, leagueHealth: -0.8, capital: 1 };
            },
            news: { source: 'pro', title: '足协通报涉赌案：3 名球员被处罚，强调“属个别现象”', summary: '足协通报称已对涉赌球员作出禁赛处罚，并强调“只是个别球员法制意识淡薄，与联赛和赞助商无关”。多家媒体追问资金链条中的MCN与赞助商为何未被提及。', tone: 'neg', tag: '联赛' },
            outcome: '通报发出后，涉事球员成了全部答案，联赛与赞助商暂时稳住了。可专项组内部有人私下嘀咕：资金明明是从“直播推广费”里出来的，只抓下游的鱼，不查上游的水，能查干净吗？'
          },
          {
            label: '先建立球员反赌注册与报备制度，低调调查行业资金', detail: '把制度补齐，行业那边慢慢查，别一下把联赛打散。',
            flags: { bettingMode: 'institutional' },
            effects: { integrity: 1, mediaOfficial: 1, mediaSelf: -1, leagueHealth: 0.5, capital: 1, local: 1, players: 0.5, risk: 1 },
            news: { source: 'official', title: '足协推出球员反赌注册与资金报备制度，行业资金调查“另行推进”', summary: '足协宣布所有职业球员须签署反赌承诺并报备第三方资金往来，同时表示“涉及企业与中介机构的线索将在核实后依法处理”。舆论对“另行推进”的表述褒贬不一。', tone: 'neu', tag: '联赛' },
            outcome: '球员反赌承诺书与资金报备制度很快落地，俱乐部也开始自查手机与账户。行业资金那条线被放进“另行调查”，既没断，也没立刻引爆；只是谁都知道，只要盘口还在，赌球链条就还会找下一个缺口。'
          }
        ]
      },
      {
        id: 'betting_cover_leak', title: '“个别现象”说法翻车：涉赌流水牵出企业与经纪人', source: '自媒体与财经调查', category: '联赛', glyph: '链', cooldown: 99, once: true, weight: 1,
        when: function (s) { return s.flags.bettingMode === 'soft'; },
        intro: '足协刚说“个别现象”，自媒体就放出第二份转账记录：涉事球员的“数据顾问费”来自一家与本地 MCN、夜店品牌有往来的体育营销公司，而这家公司又正是某联赛赞助商的执行方。\n\n资金以“直播推广”“活动执行”等名义层层转账，部分还被用于球员下注及“封口费”。更讽刺的是，这条资金链上的一家企业，还曾高调参加足协招商大会，与足协签过青训共建协议。舆论追问：足协到底是在查球员，还是在护着球员背后的人？',
        choices: [
          {
            label: '立即追加调查，公开所有资金往来并配合司法', detail: '既然捂不住，就把脓包彻底挤干净。',
            effects: function (s) {
              evShiftEnterprises(s, ['ecommerce', 'private', 'realestate'], -5, -4);
              return { integrity: 3, mediaSelf: 1.5, fanTrust: 1.5, mediaOfficial: 2, leagueHealth: 1, capital: -3, local: -1.5, funds: -1 };
            },
            news: { source: 'official', title: '足协追加调查涉赌资金链：MCN、经纪公司与赞助商被要求说明资金用途', summary: '在转账记录曝光后，足协宣布追加调查，要求相关MCN、经纪公司与联赛赞助商限期说明“直播推广费”“活动执行费”的资金去向，并已将材料移送公安。', tone: 'pos', tag: '联赛' },
            outcome: '追加调查令一出，几家MCN与体育营销公司连夜注销账号、转移办公地点，但银行流水不会说谎。涉案赞助商被暂停联赛权益，相关经纪人被吊销执照。舆论评价：这一回终于没把球员当唯一的替罪羊。'
          },
          {
            label: '把责任限定在球员与经纪人，暂停涉案赞助商合作但不再深挖', detail: '处理到这一层，给外界一个交代就够了。',
            effects: { mediaSelf: -2, fanTrust: -1.5, integrity: -1, capital: 1, commercial: -1, risk: 2, leagueHealth: -0.4 },
            news: { source: 'pro', title: '足协暂停一家赞助商合作，称“球员与经纪人负主要责任”', summary: '足协宣布暂停与涉案赞助商的合作，但强调问题“主要出在球员与经纪人环节”。赞助商发声明称“被个别员工蒙蔽”，舆论并不买账。', tone: 'neg', tag: '联赛' },
            outcome: '赞助商被暂停合作，球员与经纪人继续被追责，事情勉强压了下去。但那份转账记录里还有几家企业的名字没有出现在通报中——它们换了个马甲，继续出现在下赛季的场边广告牌上。'
          },
          {
            label: '启动球员反赌教育与举报奖励，给主动交代者从轻机会', detail: '与其运动式抓人，不如让链条从内部断掉。',
            effects: { mediaOfficial: 1, fanTrust: 1, integrity: 1, players: 1, leagueHealth: 0.4, risk: -1 },
            news: { source: 'official', title: '足协设立反赌举报奖励：主动交代球员可从轻处理，重点追查组织者', summary: '足协宣布设立反赌举报专线与奖励基金，对主动交代并指认组织者的球员从轻处理，对俱乐部、经纪人与赞助商中的组织者依法追责。', tone: 'pos', tag: '联赛' },
            outcome: '举报专线开通第一周，就收到了十几条线索：有球员交出中间人的聊天记录，也有俱乐部员工匿名提供“活动执行费”的明细。链条从内部开始松动——这比抓几个球员更让幕后的人害怕。'
          }
        ]
      }
    ];
    EXTRA_EVENTS.forEach(function (ev) {
      if (!D.EVENTS.some(function (x) { return x.id === ev.id; })) D.EVENTS.push(ev);
    });
  }

  /* ============================================================
   * 十、P0 扩展：俱乐部经营与转会、女足、裁判、治理法治、预防廉政、退役职业
   * ============================================================ */
  if (!D.POLICIES.some(function (p) { return p.id === 'governance_reform'; })) {
    D.POLICIES.push({
      id: 'governance_reform', domain: 'governance', glyph: '治', name: '足协治理现代化与管办分离',
      refs: ['《中国足球协会章程》', '社团法人治理', '职业联盟', '体育仲裁'],
      desc: '把足协从“一个人说了算”变成“制度说了算”：会员代表大会与执委会规范运行，管办分离、职业联盟独立运营，纪律与仲裁独立，社会监督有渠道。',
      levels: [
        { name: '会员代表大会与执委会规范', cost: 6, ap: 1, upkeep: 1, effects: { integrity: 0.9, mediaOfficial: 0.5, political: 0.3 }, factions: { grassroots: 1, edu: 1, local: -1, bureau: -1 } },
        { name: '管办分离与职业联盟', cost: 11, ap: 1, upkeep: 2, effects: { leagueHealth: 1.2, commercial: 1.0, fanTrust: 0.6, integrity: 0.3 }, factions: { capital: 1, media: 1, bureau: -2, local: -1 } },
        { name: '独立纪律仲裁与社会监督', cost: 15, ap: 1, upkeep: 2, effects: { integrity: 1.6, fanTrust: 0.8, mediaSelf: 0.8, risk: -2 }, factions: { media: 2, grassroots: 1, players: 1, bureau: -2 } }
      ]
    });
  }

  const P0_ACTIONS = {
    /* ---------- 俱乐部与转会 ---------- */
    club_license_audit: {
      id: 'club_license_audit', name: '俱乐部准入与欠薪清欠核查', ap: 1, cost: 1.2, section: 'clubs', glyph: '审',
      desc: '按准入标准逐家核查俱乐部欠薪、社保与债务，对欠薪俱乐部限期清欠、扣分或取消准入，保护球员与联赛信用。',
      effects: { leagueHealth: 0.8, integrity: 0.4, fanTrust: 0.5, players: 0.6 }, special: 'p0', maxPerQuarter: 1
    },
    club_finance_audit: {
      id: 'club_finance_audit', name: '财务公平、工资帽与奢侈税审查', ap: 1, cost: 1.0, section: 'clubs', glyph: '财',
      desc: '审查俱乐部收支与关联交易，执行工资帽与奢侈税，超出限额的投入按比例征收调节费进入青训与联赛基金。',
      effects: { leagueHealth: 0.9, integrity: 0.6, commercial: 0.4, mediaSelf: 0.3 }, special: 'p0', maxPerQuarter: 1
    },
    transfer_window_reform: {
      id: 'transfer_window_reform', name: '转会窗规范与合同备案', ap: 1, cost: 0.8, section: 'clubs', glyph: '窗',
      desc: '统一转会窗时间，要求合同、佣金与青训补偿通过注册系统备案，打击阴阳合同与未成年球员违规留洋。',
      effects: { leagueHealth: 0.5, integrity: 0.5, youthQuality: 0.2, mediaOfficial: 0.3 }, special: 'p0', maxPerQuarter: 1
    },
    training_compensation: {
      id: 'training_compensation', name: '青训补偿与联合机制落实', ap: 1, cost: 0.8, section: 'clubs', glyph: '补',
      desc: '把转会费中的青训补偿与联合机制补偿真正拨付给培养俱乐部与青训中心，让愿意培养孩子的机构得到回报。',
      effects: { youthQuality: 0.4, youthPop: 0.25, integrity: 0.3, grassroots: 0.5, edu: 0.4 }, special: 'p0', maxPerQuarter: 1
    },
    /* ---------- 女足发展 ---------- */
    women_league_support: {
      id: 'women_league_support', name: '女足联赛扶持与转播分成', ap: 1, cost: 1.0, section: 'women', glyph: '女',
      desc: '为女超、女甲提供转播分成、赛程保障与主场运营补贴，让女足俱乐部活下来、联赛踢完整。',
      effects: { womenStrength: 0.5, fanTrust: 0.4, mediaSelf: 0.4, commercial: 0.2, players: 0.4 }, special: 'p0', maxPerQuarter: 1
    },
    women_youth_centers: {
      id: 'women_youth_centers', name: '女足青训中心与校园女足', ap: 1, cost: 1.2, section: 'women', glyph: '苗',
      desc: '在重点城市与校园布点女足青训中心，建立 U13—U18 女足梯队与校园女足联赛，扩大女足选材面。',
      effects: { womenStrength: 0.5, campusCoverage: 0.5, youthPop: 0.25, balance: 0.4, edu: 0.4 }, special: 'p0', maxPerQuarter: 1
    },
    women_overseas: {
      id: 'women_overseas', name: '女足球员留洋计划', ap: 1, cost: 0.9, section: 'women', glyph: '洋',
      desc: '选送有潜力的女足球员前往欧洲、北美与亚洲高水平联赛，提供语言、经纪与生活保障。',
      reqPolicy: { women_football: 1 },
      effects: { womenStrength: 0.5, commercial: 0.25, mediaSelf: 0.4, mediaOfficial: 0.2 }, special: 'p0', maxPerQuarter: 1
    },
    women_club_standard: {
      id: 'women_club_standard', name: '女足俱乐部薪酬保障与准入', ap: 1, cost: 0.6, section: 'women', glyph: '标',
      desc: '要求女足俱乐部签订最低薪酬保障与劳动合同，清理欠薪，并将其纳入职业联赛准入体系。',
      reqPolicy: { women_football: 1 },
      effects: { womenStrength: 0.3, integrity: 0.3, fanTrust: 0.3, players: 0.5 }, special: 'p0', maxPerQuarter: 1
    },
    /* ---------- 法治与监督：治理结构 ---------- */
    member_congress: {
      id: 'member_congress', name: '召开会员代表大会', ap: 1, cost: 0.8, section: 'law', glyph: '会',
      desc: '按章程召开会员代表大会，让地方足协、俱乐部与会员单位对改革议程投票、提意见，提升足协合法性与社会信任。',
      effects: { political: 1.5, mediaOfficial: 0.4, mediaSelf: 0.3, local: 0.6, grassroots: 0.4 }, special: 'p0', maxPerQuarter: 1
    },
    league_company: {
      id: 'league_company', name: '推进职业联盟与中超公司治理', ap: 1, cost: 1.5, section: 'law', glyph: '盟',
      desc: '把联赛运营权交给俱乐部共同持股的职业联盟与中超公司，足协专注监管与国家队，减少行政干预。',
      reqPolicy: { governance_reform: 1 },
      effects: { commercial: 0.6, leagueHealth: 0.5, mediaOfficial: 0.3, capital: 0.6 }, special: 'p0', maxPerQuarter: 1
    },
    union_talks: {
      id: 'union_talks', name: '与球员工会开展集体协商', ap: 1, cost: 0.6, section: 'law', glyph: '工',
      desc: '支持球员成立球员工会，就欠薪保障、赛程、转会与退役安置进行集体协商，签订集体协议。',
      effects: { players: 1.2, fanTrust: 0.4, mediaSelf: 0.3, leagueHealth: 0.3 }, special: 'p0', maxPerQuarter: 1
    },
    independent_discipline: {
      id: 'independent_discipline', name: '建立独立纪律与仲裁委员会', ap: 1, cost: 1.0, section: 'law', glyph: '纪',
      desc: '设立由外部法律与体育专家组成的独立纪律委员会与仲裁委员会，实行听证、回避与申诉制度。',
      reqPolicy: { governance_reform: 1 },
      effects: { integrity: 0.8, fanTrust: 0.5, mediaSelf: 0.4, mediaOfficial: 0.3 }, special: 'p0', maxPerQuarter: 1
    },
    local_fa_reform: {
      id: 'local_fa_reform', name: '地方足协会员协会改革', ap: 1, cost: 1.2, section: 'law', glyph: '地',
      desc: '推动省市级足协与体育局脱钩、健全会员协会，把基层联赛、教练培训与场地运营真正落到地方；同时直接改善各地方足协关系与合作意愿。',
      effects: { grassroots: 0.8, local: 0.5, campusCoverage: 0.35, mediaOfficial: 0.3 }, special: 'p0', maxPerQuarter: 1
    },
    /* ---------- 法治与监督：裁判体系 ---------- */
    referee_pro: {
      id: 'referee_pro', name: '裁判职业合同与培训', ap: 1, cost: 1.2, section: 'law', glyph: '哨',
      desc: '与骨干裁判签订全职职业合同，开展体能与规则培训、国际交流，提高判罚稳定性与职业荣誉感。',
      effects: { integrity: 0.5, fanTrust: 0.5, leagueHealth: 0.4, mediaSelf: 0.3 }, special: 'p0', maxPerQuarter: 1
    },
    referee_var: {
      id: 'referee_var', name: 'VAR 全覆盖与公开评议', ap: 1, cost: 2.0, section: 'law', glyph: '视',
      desc: '在所有职业联赛场次部署 VAR，公开关键判罚录音与裁判评议报告，减少重大错漏判。',
      effects: { integrity: 0.4, fanTrust: 0.5, leagueHealth: 0.4, mediaOfficial: 0.2 }, special: 'p0', maxPerQuarter: 1
    },
    referee_review: {
      id: 'referee_review', name: '裁判评议与错漏判追责', ap: 1, cost: 0.6, section: 'law', glyph: '评',
      desc: '建立赛后裁判评议与错漏判问责机制，对重大失误暂停执法、公开说明，对涉嫌违纪违法的裁判移交调查。',
      effects: { integrity: 0.5, fanTrust: 0.4, mediaSelf: 0.3 }, special: 'p0', maxPerQuarter: 1
    },
    /* ---------- 法治与监督：预防型廉政 ---------- */
    integrity_declare: {
      id: 'integrity_declare', name: '利益冲突申报与亲属回避', ap: 1, cost: 0.3, section: 'law', glyph: '报',
      desc: '建立足协官员利益冲突申报、亲属经商办企业报告与回避制度，重大事项及时报告，把权力关进制度笼子。',
      effects: { integrity: 0.6, mediaOfficial: 0.3, fanTrust: 0.2 }, special: 'p0', maxPerQuarter: 1
    },
    integrity_gift: {
      id: 'integrity_gift', name: '礼品礼金登记与上交', ap: 1, cost: 0.2, section: 'law', glyph: '礼',
      desc: '建立礼品礼金登记、上交与保管制度，杜绝以“咨询费”“推广费”“过节费”名义的利益输送。',
      effects: { integrity: 0.4, mediaSelf: 0.2 }, special: 'p0', maxPerQuarter: 1
    },
    integrity_audit: {
      id: 'integrity_audit', name: '重大事项报告与审计公开', ap: 1, cost: 0.8, section: 'law', glyph: '审',
      desc: '定期公开足协与联赛公司账本、赞助合同与审计报告，接受媒体、球迷与社会监督。',
      effects: { integrity: 0.6, fanTrust: 0.4, mediaOfficial: 0.4 }, special: 'p0', maxPerQuarter: 1
    },
    integrity_whistle: {
      id: 'integrity_whistle', name: '举报核查与举报人保护', ap: 1, cost: 0.5, section: 'law', glyph: '举',
      desc: '设立独立举报渠道与举报人保护制度，对纪检、审计与媒体移送的线索限期核查、反馈。',
      effects: { integrity: 0.6, fanTrust: 0.3 }, special: 'p0', maxPerQuarter: 1
    },
    /* ---------- 退役球员转型 ---------- */
    alumni_support: {
      id: 'alumni_support', name: '退役球员转型帮扶计划', ap: 1, cost: 0.8, section: 'youth', glyph: '帮',
      desc: '为退役球员提供教练执照培训、足协与俱乐部实习、媒体与职业规划课程，引导他们走上教练、管理、青训与公益岗位，远离赌球与灰色行业。',
      effects: { players: 0.8, fanTrust: 0.5, mediaSelf: 0.4, youthQuality: 0.3 }, special: 'p0', maxPerQuarter: 1
    }
  };
  Object.keys(P0_ACTIONS).forEach(function (k) { if (!D.ACTIONS[k]) D.ACTIONS[k] = P0_ACTIONS[k]; });

  D.WOMEN_CLUBS = [
    { id: 'w_sh', name: '上海潮汐女足', city: '上海', strength: 74, health: 82, style: 'possession', budget: 0.62 },
    { id: 'w_bj', name: '北京御林女足', city: '北京', strength: 71, health: 80, style: 'press', budget: 0.56 },
    { id: 'w_cd', name: '成都锦城女足', city: '成都', strength: 68, health: 74, style: 'wings', budget: 0.46 },
    { id: 'w_wh', name: '武汉江城女足', city: '武汉', strength: 67, health: 70, style: 'vertical', budget: 0.42 },
    { id: 'w_gz', name: '广州南粤女足', city: '广州', strength: 65, health: 72, style: 'counter', budget: 0.46 },
    { id: 'w_jn', name: '济南泉城女足', city: '济南', strength: 64, health: 68, style: 'direct', budget: 0.36 },
    { id: 'w_cc', name: '长春北国女足', city: '长春', strength: 63, health: 64, style: 'catenaccio', budget: 0.32 },
    { id: 'w_dl', name: '大连海风女足', city: '大连', strength: 62, health: 62, style: 'wings', budget: 0.3 },
    { id: 'w_nj', name: '江苏金陵女足', city: '南京', strength: 61, health: 66, style: 'possession', budget: 0.34 },
    { id: 'w_hz', name: '浙江钱塘女足', city: '杭州', strength: 59, health: 64, style: 'total', budget: 0.3 },
    { id: 'w_sz', name: '深圳鹏城女足', city: '深圳', strength: 58, health: 60, style: 'press', budget: 0.3 },
    { id: 'w_xa', name: '西安长安女足', city: '西安', strength: 56, health: 60, style: 'counter', budget: 0.26 }
  ];

  D.RETIRE_CAREERS = {
    fa_official: { id: 'fa_official', name: '足协成员', glyph: '协', color: '#1F6B52', soft: '#E7F1EB', tone: 'pos', desc: '进入足协技术部、青训部、国家队管理部或纪律委员会，从球员视角参与治理。', impact: '提升足协治理能力与青训/国家队管理专业性；高自律名宿还能降低廉政风险' },
    head_coach: { id: 'head_coach', name: '主教练', glyph: '帅', color: '#255C8A', soft: '#E7EFF6', tone: 'pos', desc: '进入青训梯队或国字号教练市场，转型为职业主教练。', impact: '成为可任命的教练候选，主打其球员时代流派，适配度与成长潜力较高' },
    youth_coach: { id: 'youth_coach', name: '青训教练', glyph: '育', color: '#2F7D5B', soft: '#E7F1EB', tone: 'pos', desc: '扎根梯队、青训学院或校园足球，从基层教练做起。', impact: '进入青训教练市场，持续提升青训质量与教练水平' },
    influencer: { id: 'influencer', name: '足球网红 / 解说', glyph: '播', color: '#B4412B', soft: '#FBEAE6', tone: 'neu', desc: '转型自媒体解说、战术分析、青训探营或公益足球博主。', impact: '加入足球网红阵容，为联赛带来流量与商业价值，也可能提出尖锐批评' },
    mcn_ambassador: { id: 'mcn_ambassador', name: '网红 / 直播带货代言人', glyph: '带', color: '#B4512B', soft: '#FBEAE6', tone: 'warn', desc: '签约 MCN 与直播机构，参与带货、综艺与商业代言。', impact: '带来短期商业曝光，但过度娱乐化会消耗球迷信任与自律形象' },
    gambling_ambassador: { id: 'gambling_ambassador', name: '博彩平台代言人', glyph: '赌', color: '#9A3B2F', soft: '#F6E8E4', tone: 'neg', desc: '为境外博彩平台或地下盘口站台代言——看似来钱快，实则误入歧途、后患无穷。', impact: '持续损害清廉指数、官媒与球迷信任；合规收紧时可能被调查、叫停代言并追责' },
    enterprise_rep: { id: 'enterprise_rep', name: '企业代表', glyph: '企', color: '#9C5A1E', soft: '#F6EDE2', tone: 'neu', desc: '进入体育、地产、电商、科技或能源企业，担任体育投资/品牌顾问或企业代表。', impact: '加深企业与足协的联系与合作意愿，但也需防范利益冲突' },
    agency_rep: { id: 'agency_rep', name: '经纪人公司代表', glyph: '纪', color: '#5D478B', soft: '#EEEAF5', tone: 'neu', desc: '进入经纪公司，成为球员/教练代理人或高管；选择什么样的公司，决定带好还是带坏下一代球员。', impact: '影响经纪行业生态：正规公司带来规范，灰色中介可能把球员带偏' }
  };

  if (rb) {
    const addP0Rule = function (item) { if (!rb.items.some(function (x) { return x.title === item.title; })) rb.items.push(item); };
    addP0Rule({ title: '俱乐部经营、财务公平与准入清欠', text: '每家中超、中甲、中乙与中冠俱乐部都有独立账本：年度营收（联赛分成、转播分成、赞助、门票与地方支持）、工资总额、债务、股权结构与联赛准入状态。营收随联赛健康、商业价值、上座率、转播政策与城市品牌变化；工资随成绩竞争与引援压力变化。俱乐部收支缺口先由股东注资覆盖（国企/地产/外资覆盖比例较高，民企/会员制较低），剩余部分转为债务；债务过高或工资超过营收警戒线会出现欠薪、准入警告、扣分、取消资格甚至解散递补。政策「俱乐部治理与准入」各级分别对应欠薪清零、财务公平与工资帽、股权多元化；行动「俱乐部准入与欠薪清欠核查」「财务公平、工资帽与奢侈税审查」可直接清理欠薪、压降债务、征缴奢侈税与调节费进入青训与联赛基金。财务健康会反过来影响俱乐部健康度、联赛健康、清廉指数与球迷信任。', links: ['俱乐部名称中性化与限薪限投', '职业俱乐部梯队与青训补偿'] });
    addP0Rule({ title: '转会与合同市场', text: '职业球员与留洋球员拥有合同剩余阶段、年薪、市场价值与违约金。每个半年阶段的转会窗结算：合同到期球员先进入续约谈判，未续约者成为自由身；自由球员可在窗口内与俱乐部签约；俱乐部之间可完成国内转会并支付转会费；符合条件的球员可留洋，留洋球员在合同到期或出场不足时也可能回归国内联赛；年轻球员以租借方式到低级别联赛锻炼。足协可获得的青训补偿、联合机制补偿与转会调节费计入青训与联赛基金，用于反哺青训。「转会窗规范与合同备案」「青训补偿与联合机制落实」两项行动与政策「经纪人行业治理」会影响转会合规、阴阳合同风险与未成年球员留洋保护；未满 18 岁球员留洋若未完成备案与保护审查，会产生舆论与清廉处罚。', links: ['职业俱乐部梯队与青训补偿', '经纪人公司与球员代理行业', '留洋与海外互动（顶级 + 二级）'] });
    addP0Rule({ title: '女足联赛与女足青训', text: '女足不再只是一个“女足实力”数字：游戏内有 12 支女超俱乐部、女足球员池、女足国脚与海外留洋球员、女足青训中心与 8 名 U13—U17 女足苗子。女超联赛每半年进行单循环积分赛，年末产生冠军、金靴与赛季最佳；女足俱乐部拥有实力、健康度与预算，营收随女足政策、女足国家队成绩、商业价值与球迷信任变化。女足国家队实力由女超平均实力、顶尖女足球员能力、女足青训质量、青训中心数量、政策「女足振兴计划」与女足留洋人数共同驱动；如果长期不投入，女足实力会随世界女足整体进步而相对下滑，直接影响女足亚洲杯、世界杯与奥运预选赛成绩。行动包括联赛扶持、青训中心、女足留洋与女足俱乐部薪酬准入。', links: ['女足振兴计划', '留洋与海外青训'] });
    addP0Rule({ title: '裁判与技术官员体系', text: '游戏内设有 20 名裁判员，分别具有国际级、国家级、预备国家级等级，以及职业/兼职身份、判罚准确率、廉洁度、公信力、执法场次、错漏判与停赛状态。每半年根据裁判水平、职业化比例、VAR 覆盖率与执法负荷估算重大错漏判数量，并影响球迷信任、联赛健康与媒体口碑；争议判罚会进入评议与追责流程。政策「裁判职业化与赛风赛纪」与行动「裁判职业合同与培训」「VAR 全覆盖与公开评议」「裁判评议与错漏判追责」共同提高职业裁判比例、判罚准确率与公信力；收受俱乐部好处操纵裁判选派属于腐败行为，一旦查实将触发贪腐落马警示结局。', links: ['反赌扫黑与足球反腐', '裁判职业化与赛风赛纪'] });
    addP0Rule({ title: '治理法治、会员协会与集体协商', text: '足协不再只是主席一人决策：会员代表大会（合法性、席位、支持度）、执委会（独立性与监督）、职业联盟/中超公司（管办分离、独立运营与收入分配）、球员工会（成立、集体协议与谈判）、独立纪律委员会与仲裁委员会（独立性、效率、案件与申诉）、地方足协会员协会（活跃度、关系与改革进度）共同构成治理结构。政策「足协治理现代化与管办分离」与行动「召开会员代表大会」「推进职业联盟与中超公司治理」「与球员工会开展集体协商」「建立独立纪律与仲裁委员会」「地方足协会员协会改革」可提升治理能力、法治指数与制度制衡。治理能力达到 65 后，每季度基础行动点额外 +1，帮助足协在俱乐部、女足、裁判、青训、财务之间兼顾。', links: ['《中国足球协会章程》', '反赌扫黑与足球反腐'] });
    addP0Rule({ title: '预防型廉政与合规监督', text: '为防止“只展示好处的合作机会”弱化警示，游戏把廉政机制分成两层：一层是事前的预防型合规——利益冲突申报与亲属回避、礼品礼金登记与上交、重大事项报告与审计公开、举报核查与举报人保护；另一层是事后的调查与追责——廉政风险、纪检核查、离任审计与贪腐落马结局。公开合作与常规事件中，涉及权钱交易、权色交易、赌球博彩与权色围猎的选项会有明确提示；私人邮件则采用含蓄表述，邮件里只谈“如何帮助中国足球”，但回复会悄然影响关系、资源与廉政风险，需要玩家自行判断。合规制度越健全，腐败被发现的概率越高、旧账越早被审计翻出；合规指数还影响清廉指数、外资与正规企业投资意愿。', links: ['反赌扫黑与足球反腐', '足协贪腐、赌球博彩与权色钱权交易'] });
    addP0Rule({ title: '退役球员第二职业与转型', text: '球员退役不再只是进入“退役名宿”名单：系统会根据球员的能力、自律、粉丝热度、是否留洋、是否有经纪公司以及足协治理与转型帮扶情况，为其分配第二职业——足协成员（技术部、青训部、国家队管理、纪律委员会）、主教练（进入青训或国字号教练市场）、青训教练、足球网红/解说（加入足球网红阵容）、网红/直播带货代言人、博彩平台代言人（误入歧途，持续损害清廉与球迷信任，可能被调查叫停）、企业代表（加深与企业的关系）、经纪人公司代表（影响经纪行业生态）。行动「退役球员转型帮扶计划」可提高正向转型比例，并帮助已经误入博彩/灰色代言的退役球员转回青训、解说或企业岗位。', links: ['球员老化、下滑、退役与新老交替', '经纪人公司与球员代理行业'] });
    addP0Rule({ title: '地方足协：按球风分化的地方派系', text: '新增 12 家重点地方足协会员协会（上海、广东、山东、辽宁、湖北、浙江、江苏、四川、北京、陕西、新疆、延边等），按本地足球传统分为传控技术流、高位压迫流、身体冲击流、防守反击流、边路速度流、全攻全守流、垂直快攻流与链式防反流。每家地方足协有自己的关系（0—100）、地方影响力权重、政策偏好与青训方式：传控型地方足协偏好青训希望方策、技术路线与教练培养，身体冲击型偏好球探与精英青训，高位压迫型更看重青少年联赛与校园体育。地方青训也会偏向这些球风：新人梯队球员的流派分布受各地方足协影响力与关系影响，半年结算时各地方足协还会按自己的青训侧重为青训质量、青年队实力、青训人口等指标提供小幅加成。\n\n地方足协是改革的执行抓手，也是不能忽视的合作对象。所有政策的实施成功率与生效效果都会受地方足协平均关系影响：平均关系低于 46 时，地方执行“慢半拍”，成功率最多 -33%、政策效果最低按约 60% 结算，并可能出现“地方足协配合不足”的失败原因；关系高于 56 时，成功率与效果获得正向加成。青训与体教、县域社会足球政策的“地方落地权重”为 ×1.4—1.5，更依赖地方足协执行，关系不足时受罚和受益都更明显。地方足协的球风与政策匹配时，关系高或已建立“共建试点”的地方足协还会提供额外成功率与效果加成（每个试点约 +2% 成功率、+3% 效果，最多叠加 3 个）。若与某地球风匹配却忽视关系，该地方足协反而会消极执行。可通过青训/治理页行动「召开地方足协联席会议」「走访地方足协与青训基地」以及法治页「地方足协会员协会改革」改善关系，也可在地方足协页对关系 ≥50 的协会开展「共建试点」。关系长期走低会触发「地方足协联席会议」事件；地方足协关系也同步影响法治指数与会员协会活跃度。地方足协的球风不是一成不变：每 4 年一届的全运会足球赛是检验各地青训与球风最直接的舞台，表现不佳的地方足协会考虑更换战术体系风格，表现好的则延续并强化当前风格；全运会表现取决于青训基础、关系、球风、相关政策落实、专项拨款（「地方青训与全运会专项拨款」+10/次）与共建试点。', links: ['治理法治、会员协会与集体协商', '青训与教练培养体系', '政策改革'] });
    addP0Rule({ title: '中国足球战术体系风格与球员风格可塑性', text: '中国足球技术体系风格（技术路线）决定整体方向：影响青训大纲理念、青训新苗与地方足协的选材偏好，以及国家队的体系契合。国家队场上首发打法仍由主教练主导，但总体方向与主帅风格一致时会获得体系合力加成、不一致时损失部分合力；方向每季度可调整一次，由足协主席或国家队技术部确定。若你下课转任部门，代理主席与其他派系会按自己的足球理念调整总体方向（例如前地方足协主席偏边路、职业经理人偏垂直快攻、退役国脚偏高位压迫等），未必与你相同；你在青训/国家队部门仍可坚持分管领域的青训理念。\n\n球员风格是“舒适区”而不是硬限制：主风格舒适度 100%，踢其他体系也有基础舒适度（约 40%—70%，受可塑性影响），不会完全不会踢；在国家队与青训选材中，适配度与战力加成按全队舒适度加权计算，其他体系里表现良好甚至可能更好。23 岁前在不同于自己主风格的梯队、俱乐部或留洋体系中持续训练与比赛，会逐步提高对新体系的适应度（舒适度上升）；适应达到阈值后会改换主打风格，旧风格底子保留。23 岁以后仍可提升适应度，但通常不再改换主风格。', links: ['国家队与国字号', '青训与教练培养体系', '技术路线与青训大纲'] });
    addP0Rule({ title: '民间商业青训体系独立面板与地方足协关系机制', text: '青训页在「青训体系双轨」之后新增「民间商业青训体系：「追风少年足球」× 地方足协关系」独立面板（与职业青训体系、校园青训体系并列展示）：左侧卡片显示民间商业青训的发展阶段（0 民间自办、1 备案指导中、2 合作共建、3 体系融合）、职业球员/国家队考察/参与少儿/赛事商业收入等数据；右侧卡片显示「与地方足协的关系机制」。\n\n「民间商业青训 × 地方足协关系」为 0—100 的独立关系值（初始 45「谨慎观望」）：≥75 共融协作、55—64 协作交流、35—54 谨慎观望、<35 戒备抵触。关系 ≥65 时，青训与体教类政策成功率 +1.2%、效果 +1.5%（按地方落地权重放大）；关系 <35 时，青训与体教类政策成功率 -1.8%、效果 -2.0%（不影响联赛、经济、国家队等非青训政策）。该关系每阶段向目标值缓慢回归，目标受地方足协平均关系、是否合作或备案、近期对话沟通、职业球员输送与青训双轨衔接情况影响；跨入高/低档会记录历史与新闻。\n\n合作共建会按当前关系差异化扣减：关系 ≥60 时，民间青训-地方关系 -8、各地方足协关系 -3、合作观察期 2 阶段；关系 <60 时，民间青训-地方关系 -15、各地方足协关系 -5、观察期 4 阶段。新增行动「民间青训与地方足协对话会」（1 行动点、0.8 亿、每季度一次）：民间商业青训-地方足协关系 +8、各地方足协关系 +1.5，若处于合作观察期则缩短 1 个阶段；规范指引也会小幅提升该关系 +3。合作共建门槛仍为职业球员 ≥2 人；体系融合需要已合作 + 地方足协关系 ≥70 + 职业球员 ≥3 人。该关系也会同步显示在地方足协页面。', links: ['青训与教练培养体系', '社会青训观察', '地方足协：按球风分化的地方派系'] });
    addP0Rule({ title: '私人邮件：关系经营与含蓄的利益往来', text: '新增私人邮件系统（治理与派系页「私人邮件」面板、顶部「私人邮件」按钮均可打开）。邮件只谈“如何帮助中国足球”：追风少年会介绍国际青少年赛事资源、基层教练培训与青训公益支持；地方足协会私下汇报本地青训与全运会备战困难；派系元老希望私下交换看法；合作企业会汇报下一步支持计划。玩家可直接回复邮件，也可每季度主动给地方足协、追风老李或派系前辈写一封私人邮件以提升关系、信任与信心。\n\n邮件正文不会明示任何违规安排，但回复会悄然影响资源、关系与廉政风险：接受追风少年或企业的私下会面，可能获得青训公益支持与资源，同时廉政风险会悄悄上升；只谈公开合作则提升清廉与公信力；接受派系元老茶叙、回复地方足协邮件可提升派系关系、地方足协关系与信心。追风少年相关事件之后、全运会结束、地方足协关系偏低或每 4 个阶段，会自动收到新的私人邮件；私人邮件不会出现在公开新闻中。', links: ['社会青训观察', '地方足协：按球风分化的地方派系', '中国足球战术体系风格与球员风格可塑性'] });
    addP0Rule({ title: '基层民间青训机构：8 家与地方足协、俱乐部、学校协作的公益网点', text: '基层民间青训团体由 2 家扩展为 8 家：山娃青训日记、青苗公益青训、城乡校园青训联盟、岭南社区足球学堂、齐鲁公益青训驿站、北方基层教练互助社、西北少年足球之家、山城校园足球志愿团。每家机构都写明协作关系：对应地方足协、各级联赛俱乐部青训梯队与学校/县域校园足球网点，以及公益义务训练、地方足协+校园共建、俱乐部青训共建等模式。它们仍以默默为足球做贡献为主，以义务或低收费训练教孩子基本功、文化课与团队合作；每半年根据机构数量贡献青训人口、校园覆盖与青训质量，并定期记录培养/推荐苗子的基层动态；赛事曝光型社会青训与基层公益青训各有侧重，共同构成青少年足球的选材基础。', links: ['青训与教练培养体系', '社会青训观察'] });
    addP0Rule({ title: '青训体系双轨：职业青训体系与校园青训体系', text: '新增两项青训体系政策，作为两种都成立、可互补的发展方向：\n\n「职业青训体系（俱乐部学院制）」属于职业青训板块，借鉴英格兰 EPPP 青训学院 Category 1—3 分级（训练时长、教练配比、文化课保障）、西班牙俱乐部梯队（拉玛西亚式长期技术培养与技术总监）、德国精英青训中心与预备队/U21 联赛：Lv.1 俱乐部青训学院分级认证，Lv.2 俱乐部梯队技术总监与区域精英学院，Lv.3 预备队/U21 联赛与一线队晋升通道，侧重提升青训质量、教练水平、青年队实力与职业晋升上限。\n\n「校园青训体系（学训一体校园联赛制）」属于体育教育板块，借鉴日本全国高中足球锦标赛与 J 联赛梯队并行、韩国高中/大学联赛与 K 联赛选秀衔接：Lv.1 校园足球特色校与小学—高中校队联赛，Lv.2 学训一体、升学双通道与足球特色高中，Lv.3 校园—职业选秀与大学/高中联赛衔接，侧重青训人口、校园覆盖、学训融合与向职业梯队输送。\n\n青训页新增「青训体系双轨」面板，显示两条体系的等级、当前阶段与双轨衔接度（0 尚未贯通、1 初步衔接、2 双轨贯通、3 体系融合）。两条路线不是二选一：单走校园也能吸引更多青少年并每半年向职业梯队输送球员（每半年 1—3 人，随等级提升）；单走职业则提升精英训练质量与教练水平；两条都发展时产生互补加成，校园青训每半年会实际向官方青训梯队/观察名单输送年轻球员（并累积输送人数），职业教练与青训总监也会走进校园与基层民间青训机构交流学习。两项政策与其他职业青训/体育教育政策一样，需要满足青训教练数量质量、青训基地与体育场门槛。\n\n现实参照：英格兰 EPPP（Elite Player Performance Plan）青训学院分级、西班牙俱乐部梯队（cantera，如拉玛西亚）、德国 DFB 精英青训中心与俱乐部学院、日本全国高中足球锦标赛/高校足球与 J 联赛梯队双通道、韩国高中/大学联赛与 K 联赛优先选秀制度。', links: ['青训与教练培养体系', '政策改革', '地方足协：按球风分化的地方派系'] });
    addP0Rule({ title: '三类青训的关系：职业、校园与民间商业青训', text: '职业青训体系、校园青训体系与民间商业青训体系是三类不同但可互相补充的力量：职业青训体系抓精英训练与职业晋升上限；校园青训体系抓普及、学训一体与向职业梯队持续输送；民间商业青训体系以国际青少年足球邀请赛、赛事报名、夏令营与内容传播为主，给孩子比赛与展示平台，也走出过进入职业梯队的球员，但赛事曝光与商业活动会占用部分系统训练时间。三者不是互相替代关系：校园与职业双轨可以互补贯通；民间商业青训若能稳定向职业联赛与国家队输送球员（至少 2 名职业球员），足协可以与其合作共建；8 家基层民间青训机构则扎根地方足协、俱乐部梯队与学校网点，双方可以在未成年球员保护与训练规律前提下互相交流学习。', links: ['青训体系双轨：职业青训体系与校园青训体系', '民间商业青训体系独立面板与地方足协关系机制', '基层民间青训机构：8 家与地方足协、俱乐部、学校协作的公益网点'] });
    addP0Rule({ title: '青训资源数量参照、无上限建设与维护成本', text: '青训资源保障（教练 · 基地 · 体育场）的数量门槛参照欧洲与日韩青训体系规模按游戏口径缩放：Lv.1 为 15,000 名在册教练 / 8 座青训基地 / 10 处体育场与场地（起步：区县青训网点与校园基础）；Lv.2 为 30,000 / 16 / 24（参照日本 J1—J3 共 60 家俱乐部均设青训学院、韩国 K 联赛 U18 联赛与全国小学—高中联赛密度）；Lv.3 为 60,000 / 30 / 45（参照德国 339 个天才培养基地、58 个职业俱乐部青训中心与约 4.5 万块比赛场地，日本约 10.2 万名在册指导者）。教练质量门槛仍为 30 / 42 / 55。现实参照卡也显示在青训页「青训资源保障」面板中（德国、日本、韩国、西班牙/英格兰），游戏内数值为简化模型，不是现实数字。\n\n青训资源数量没有硬上限，越多越好：在册教练、基地与场地越充足，青训质量目标与梯队球员成长都会获得「富余资源加成」（相对 Lv.3 门槛计算，达到门槛为 1.0；超过门槛后仍越多越好，但边际收益递减：+0.02/阶段成长、+1.2 青训质量目标、+0.5 万青训人口目标，按资源强度加权）。\n\n但资源不是建好就不用维护：每阶段都要按数量支付维护费——在册青训教练每 2 万人约 1 亿（0.00005 亿/人）、青训基地 0.1 亿/座、体育场与场地 0.05 亿/处，全部计入「财务与预算 · 支出预算 · 青训与校园足球」（来源包括企业合作、社会设施、足球城，以及自建资源）。青训资源保障面板新增三个可反复执行的行动：「新建青训基地」（首座 1.5 亿，基地 +1，维护 +0.1 亿/阶段）、「新建 / 改造青训体育场」（首处 0.8 亿，场地 +1，维护 +0.05 亿/阶段）、「扩充青训教练队伍」（首批 0.8 亿，每批在册教练 +2,000 人，维护 +0.1 亿/阶段）；三项建设费都随自建数量每多一个 +10% 递增，数量无上限。半年结算时若足协账户为赤字，将触发维护欠费：自建基地与场地各失修 1 处、外聘教练减少至少 25%（或 1 批），并小幅拉低青训质量与教练水平，直到账户恢复盈余；这样用持续维护成本代替硬上限，避免无限建造。', links: ['青训细分：职业青训与体育教育，青训希望方策与青苗成长方策', '青训体系双轨：职业青训体系与校园青训体系', '政策改革细分与实施失败重试'] });
    addP0Rule({ title: '教练市场扩充与退役名宿参与机制', text: '教练市场明显扩容：青训梯队教练候选池由 24 人扩充到 40 人，覆盖学院派、退役国脚、女足名帅、外教（含日韩、德语区与西班牙青训教练）、留洋少帅、基层名帅与校园名帅，8 种战术流派都有充足人选；梯队教练市场同时展示的候选由 11 人扩大到 16 人，每半年刷新时被任命或离任的主帅会回到市场并补入新面孔。国字号教练市场也新增女足、国内中超与日韩海外主帅人选。\n\n退役球员的第二职业不再是“一条新闻就结束”，而是持续参与游戏：\n1) 主教练 / 青训教练：退役名宿进入青训梯队教练市场与国字号教练市场（国字号市场有「退役名宿」来源标签），可按“退役名宿教练”筛选并直接任命；他们的战术能力按球员时代能力、自律与声望生成，自带名宿威望。即使暂未被足协聘用，在岗/待命的退役名宿教练每年也会为教练水平与青训质量提供小幅加成。\n2) 足协成员：按自律与声望进入主席派或其他派系，计入法治页治理班底（每名最多提升治理能力 0.8，最多 8 人），每年提升清廉指数、青训质量与教练水平，并为主席派提供政治资本或为所属派系积累关系；国家队页「退役名宿、第二职业与新老交替」会按姓名、职位与派系列出当前活跃的足协派系成员。\n3) 经纪人公司代表：正规公司（星途、未来之星、校园之星等）的退役名宿经纪人会实际加入该公司并显示在经纪页；所在公司更容易签下年轻球员，旗下球员获得更好的成长与自律加成，行业合规度与信任也会小幅上升。灰色/娱乐导向公司的退役名宿经纪人则会让旗下球员风险更高、行业信任下降。\n4) 企业代表、足球网红/解说、违法失范路径保持原有影响：企业关系与投资意愿提升；网红加入动态阵容并发表言论；违法失范者持续损害清廉与球迷信任并可能被查处。', links: ['退役球员第二职业与转型', '教练市场与主教练主导战术', '经纪人公司与球员代理行业'] });
  }

  /* ============================================================
   * 十一、P1/P2 扩展：社会足球、区域财政、体教落地、国家队名单、杯赛亚冠、
   * 球迷文化/球场、反兴奋剂与保障、外部冲击与处罚工具箱
   * ============================================================ */
  const P1_ACTIONS = {
    /* ---------- 社会与球迷文化 ---------- */
    club_membership: {
      id: 'club_membership', name: '俱乐部会员制与社区股权', ap: 1, cost: 0.8, section: 'society', glyph: '会',
      desc: '推动职业俱乐部发展会员制、社区股权与球迷信托，让俱乐部真正扎根城市与社区，而不只是投资人的玩具。',
      effects: { fanTrust: 0.6, commercial: 0.3, leagueHealth: 0.35, local: 0.25 }, special: 'p1', maxPerQuarter: 1
    },
    ticket_integrity: {
      id: 'ticket_integrity', name: '票务实名制与反黄牛', ap: 1, cost: 0.5, section: 'society', glyph: '票',
      desc: '推行球票实名制、动态票价与官方转售平台，打击黄牛与假票，让真正的球迷买得起票、进得去场。',
      effects: { fanTrust: 0.5, commercial: 0.25, mediaSelf: 0.2 }, special: 'p1', maxPerQuarter: 1
    },
    stadium_safety: {
      id: 'stadium_safety', name: '看台安保与反歧视行动计划', ap: 1, cost: 0.8, section: 'society', glyph: '安',
      desc: '完善球场安保、客队看台隔离与反歧视机制，对暴力、种族歧视与辱骂行为实行黑名单与空场处罚。',
      effects: { fanTrust: 0.6, mediaSelf: 0.4, integrity: 0.2 }, special: 'p1', maxPerQuarter: 1
    },
    stadium_asset: {
      id: 'stadium_asset', name: '球场资产运营与社区共享', ap: 1, cost: 1.5, section: 'society', glyph: '场',
      desc: '推动专业球场多功能运营、校园与社区分时开放，把球场从“比赛日资产”变成城市公共空间。',
      effects: { commercial: 0.5, fanTrust: 0.4, local: 0.3 }, special: 'p1', maxPerQuarter: 1
    },
    /* ---------- 社会足球 ---------- */
    county_football: {
      id: 'county_football', name: '县域足球与乡村球场', ap: 1, cost: 1.0, section: 'society', glyph: '县',
      desc: '在县域和乡镇建设小型球场、组建草根球队与县区联赛，让足球走出大城市与专业体校。',
      effects: { youthPop: 0.4, grassroots: 0.8, campusCoverage: 0.3, local: 0.4 }, special: 'p1', maxPerQuarter: 1
    },
    community_league: {
      id: 'community_league', name: '城市社区与职工联赛', ap: 1, cost: 0.8, section: 'society', glyph: '社',
      desc: '支持社区、企业职工与行业系统自办联赛，降低参赛门槛，扩大经常参加足球运动的人口。',
      effects: { grassroots: 0.8, fanTrust: 0.4, youthPop: 0.2, players: 0.3 }, special: 'p1', maxPerQuarter: 1
    },
    five_a_side: {
      id: 'five_a_side', name: '五人制与沙滩足球推广', ap: 1, cost: 0.8, section: 'society', glyph: '五',
      desc: '建设五人制与沙滩足球场地、举办城市联赛，提升青少年脚下技术与全民参与度。',
      effects: { grassroots: 0.6, youthQuality: 0.3, commercial: 0.2, fanTrust: 0.25 }, special: 'p1', maxPerQuarter: 1
    },
    disabled_football: {
      id: 'disabled_football', name: '残障足球与公益足球', ap: 1, cost: 0.8, section: 'society', glyph: '爱',
      desc: '支持盲人足球、聋人足球、轮椅足球与乡村公益足球项目，让足球的公共价值被更多人看见。',
      effects: { fanTrust: 0.6, mediaSelf: 0.5, grassroots: 0.5, integrity: 0.2 }, special: 'p1', maxPerQuarter: 1
    },
    national_games: {
      id: 'national_games', name: '全运会与省运会足球改革', ap: 1, cost: 1.0, section: 'society', glyph: '运',
      desc: '调整全运会、省运会足球年龄组与地方体育局考核，鼓励人才输送与联合培养，遏制“为全运囤人、改年龄”。',
      effects: { youthQuality: 0.4, grassroots: 0.5, local: 0.4, edu: 0.3 }, special: 'p1', maxPerQuarter: 1
    },
    /* ---------- 反兴奋剂与球员保障 ---------- */
    antidoping_program: {
      id: 'antidoping_program', name: '反兴奋剂检测与行踪申报', ap: 1, cost: 0.8, section: 'society', glyph: '检',
      desc: '建立赛内赛外兴奋剂检查与球员行踪申报制度，委托中国反兴奋剂中心与第三方机构独立检测。',
      effects: { integrity: 0.5, fanTrust: 0.3, mediaOfficial: 0.2 }, special: 'p1', maxPerQuarter: 1
    },
    antidoping_edu: {
      id: 'antidoping_edu', name: '反兴奋剂教育与生物护照', ap: 1, cost: 0.6, section: 'society', glyph: '护',
      desc: '对球员、教练与队医开展反兴奋剂教育，建立运动员生物护照与用药豁免审核，减少误服与故意用药。',
      effects: { integrity: 0.4, youthQuality: 0.25, mediaSelf: 0.25 }, special: 'p1', maxPerQuarter: 1
    },
    player_welfare: {
      id: 'player_welfare', name: '球员心理健康、保险与退役保障', ap: 1, cost: 1.0, section: 'society', glyph: '暖',
      desc: '为职业球员提供心理健康支持、伤病保险、欠薪法律援助与退役转型保障，让球员敢于说“不”。',
      effects: { players: 0.8, fanTrust: 0.4, mediaSelf: 0.3, integrity: 0.2 }, special: 'p1', maxPerQuarter: 1
    },
    /* ---------- 区域均衡 ---------- */
    regional_fund: {
      id: 'regional_fund', name: '区域足球均衡发展基金', ap: 1, cost: 2.0, section: 'society', glyph: '衡',
      desc: '向中西部、东北等足球基础薄弱地区转移支付，改善场地、教练与青训条件，缩小区域差距。',
      effects: { grassroots: 0.8, youthPop: 0.35, balance: 0.4, local: 0.4 }, special: 'p1', maxPerQuarter: 1
    },
    /* ---------- 联赛与国家队（并入原有板块） ---------- */
    cup_az_support: {
      id: 'cup_az_support', name: '足协杯扩军与亚冠保障', ap: 1, cost: 1.2, section: 'league', glyph: '杯',
      desc: '足协杯向中冠、业余与校园球队开放，为亚冠参赛队提供赛程协调、奖金与后勤保障，提升洲际竞争力。',
      effects: { leagueHealth: 0.5, fanTrust: 0.35, commercial: 0.35, mediaSelf: 0.25, grassroots: 0.25 }, special: 'p1', maxPerQuarter: 1
    },
    national_calendar: {
      id: 'national_calendar', name: '国家队征召与俱乐部赛历协调', ap: 1, cost: 0.6, section: 'national', glyph: '召',
      desc: '与国际足联比赛窗口、俱乐部和海外联赛协调征召、放人补偿、伤病保险与归队时间，减少拒放与疲劳。',
      effects: { fanTrust: 0.3, mediaOfficial: 0.25, players: 0.4, commercial: 0.15 }, special: 'p1', maxPerQuarter: 1
    },
    /* ---------- 外部冲击与处罚 ---------- */
    crisis_response: {
      id: 'crisis_response', name: '联赛纾困与外部冲击应急方案', ap: 1, cost: 1.5, section: 'clubs', glyph: '纾',
      desc: '面对地产下行、公共卫生事件、经济放缓或国际摩擦，设立纾困基金、协调赛程与转播保底，并提前储备应急方案。',
      effects: { leagueHealth: 0.5, fanTrust: 0.35, commercial: 0.25, players: 0.35 }, special: 'p1', maxPerQuarter: 1
    },
    sanction_enforce: {
      id: 'sanction_enforce', name: '纪律处罚与赛风赛纪整治', ap: 1, cost: 0.8, section: 'law', glyph: '罚',
      desc: '对欠薪、财务违规、球迷暴力、歧视与腐败关联俱乐部实施扣分、空场、转会禁令、取消主场与取消准入等处罚。',
      effects: { integrity: 0.7, fanTrust: 0.5, mediaOfficial: 0.4, leagueHealth: 0.3 }, special: 'p1', maxPerQuarter: 1
    },
    /* ---------- 体教融合落地 ---------- */
    edu_channel: {
      id: 'edu_channel', name: '升学通道：中考/高考体育单招与高水平运动队', ap: 1, cost: 0.8, section: 'youth', glyph: '学',
      desc: '打通小学—初中—高中—大学足球特长生升学通道，完善中考体育足球项目、高考体育单招与高校高水平运动队招生。',
      effects: { balance: 0.5, youthPop: 0.35, campusCoverage: 0.4, edu: 0.4 }, special: 'p1', maxPerQuarter: 1
    },
    dual_registration: {
      id: 'dual_registration', name: '学籍与双重注册改革', ap: 1, cost: 0.6, section: 'youth', glyph: '籍',
      desc: '允许学生在校队与俱乐部青训梯队之间双重注册、学分互认，解决“踢球还是读书”的二选一难题。',
      effects: { youthQuality: 0.3, balance: 0.4, grassroots: 0.3, campusCoverage: 0.25 }, special: 'p1', maxPerQuarter: 1
    },
    pe_coach: {
      id: 'pe_coach', name: '基层教练编制与体育教师待遇', ap: 1, cost: 1.2, section: 'youth', glyph: '编',
      desc: '为基层足球教练与体育教师落实编制、职称与待遇，吸引退役球员与专业教练进入校园和县区青训。',
      effects: { coachQuality: 0.5, youthQuality: 0.35, campusCoverage: 0.3, edu: 0.35 }, special: 'p1', maxPerQuarter: 1
    },
    campus_insurance: {
      id: 'campus_insurance', name: '校园足球保险与运动康复', ap: 1, cost: 0.6, section: 'youth', glyph: '保',
      desc: '完善校园足球意外伤害保险、校医与运动康复体系，让家长和学校不再因怕受伤而阻止孩子踢球。',
      effects: { campusCoverage: 0.4, youthPop: 0.3, balance: 0.3, fanTrust: 0.3 }, special: 'p1', maxPerQuarter: 1
    },
    youth_protection: {
      id: 'youth_protection', name: '青少年保护与年龄审核', ap: 1, cost: 0.5, section: 'youth', glyph: '护',
      desc: '建立青少年球员注册年龄审核、骨龄抽检、监护人同意与受教育权保障，打击改年龄、黑经纪与未成年违规留洋。',
      effects: { integrity: 0.4, youthQuality: 0.25, mediaSelf: 0.3, edu: 0.2 }, special: 'p1', maxPerQuarter: 1
    }
  };
  Object.keys(P1_ACTIONS).forEach(function (k) { if (!D.ACTIONS[k]) D.ACTIONS[k] = P1_ACTIONS[k]; });

  if (rb) {
    const addP1Rule = function (item) { if (!rb.items.some(function (x) { return x.title === item.title; })) rb.items.push(item); };
    addP1Rule({ title: '国家队大名单、征召与球员数据', text: '国家队不再只是一个综合战力值：每个半年节点会根据能力、状态、体能、年龄、位置与是否受伤，从国内与留洋球员中选出 23 人大名单；球员拥有出场次数（caps）、国家队进球、赛季进球/助攻、红黄牌、体能与伤病阶段。国家队比赛窗口会累积国脚出场与进球；海外俱乐部或中超俱乐部可能因赛程冲突拒绝放人或提前召回，实施「国家队征召与俱乐部赛历协调」可显著降低冲突。球员在俱乐部赛季中会根据位置、能力、球队实力获得出场与进球数据，年末产生金靴、助攻王与赛季 MVP。', links: ['国字号与青年队战术风格', '球员老化、下滑、退役与新老交替'] });
    addP1Rule({ title: '足协杯、超级杯与亚冠精英/二级联赛', text: '赛季末自动模拟足协杯（64 队单场淘汰，中超、中甲、中乙、中冠同场竞技，低级别球队可爆冷）与超级杯（联赛冠军 vs 足协杯冠军）；足协杯冠军与联赛前列球队获得亚冠精英联赛、亚冠二级联赛参赛资格。亚冠按系数与东亚区排名决定名额，逐季模拟小组/联赛阶段与淘汰赛，成绩带来俱乐部奖金、商业价值、球迷信任与亚足联技术积分。行动「足协杯扩军与亚冠保障」可提升杯赛与洲际赛事竞争力。', links: ['国内职业联赛金字塔', '留洋与海外互动（顶级 + 二级）'] });
    addP1Rule({ title: '体教融合落地与青少年保护', text: '体教融合从指标落到具体制度：中考/高考体育单招与高校高水平运动队升学通道、学籍与俱乐部双重注册、基层教练编制与体育教师待遇、校园足球意外伤害保险与运动康复、青少年年龄审核/骨龄抽检/监护人同意/受教育权保障。对应行动会持续小幅提升青训人口、校园覆盖、教练水平、体教融合与清廉指数，并降低改年龄、黑经纪与未成年违规留洋风险。', links: ['校园足球与体教融合', '青训与教练培养体系'] });
    addP1Rule({ title: '球迷文化、会员制、票务安保与球场资产', text: '职业俱乐部与球迷的关系不再只靠成绩：俱乐部会员制与社区股权、票务实名制与反黄牛、看台安保与反歧视行动计划、球场资产运营与社区共享共同构成球迷文化与球场运营体系。每项制度建立后会在每个半年节点持续提升球迷信任、商业价值、联赛健康与媒体口碑；配合球场资产与会员制，俱乐部收入与城市公共空间价值也会提高。', links: ['球迷文化、球场与城市生活', '足球城：城市政绩工程'] });
    addP1Rule({ title: '反兴奋剂常态化与球员保障', text: '反兴奋剂不再只是一条事件文本：建立赛内赛外检查与行踪申报制度后，每半年会对职业球员进行抽检；反兴奋剂教育与运动员生物护照可降低误服与故意用药概率；若查出阳性，球员将被禁赛并引发舆论与清廉冲击。球员心理健康、伤病保险、欠薪法律援助与退役保障则会提升球员关系、状态与自律，降低伤病与场外风波。', links: ['球员自律、夜店酒吧与兴奋剂', '球员工会与集体协商'] });
    addP1Rule({ title: '社会足球、区域差异与地方财政', text: '社会足球板块包含县域足球与乡村球场、城市社区与职工联赛、五人制与沙滩足球、残障与公益足球、全运会/省运会改革，持续扩大足球人口与基层参与。全国分为华北、东北、华东、华中、华南、西南、西北七大区域，各有经济、足球传统、青训产出、球迷基础与地方债务差异：区域经济影响俱乐部营收与股东支持，地方债务约束城投与足球城投入，区域均衡基金可向欠发达地区转移支付。', links: ['社会足球与全民健身', '足球城：城市政绩工程'] });
    addP1Rule({ title: '外部冲击与纪律处罚工具箱', text: '房地产深度调整、公共卫生事件（空场）、经济放缓、国际环境摩擦、自然灾害等外部冲击会随机出现并持续 1—2 个阶段，影响俱乐部营收、企业投资意愿、留洋与城市项目；「联赛纾困与外部冲击应急方案」可提前储备并减弱冲击。纪律处罚工具箱可对欠薪、财务违规、看台暴力与腐败关联俱乐部实施扣分、转会禁令、空场/取消主场、取消准入等处罚；球迷与媒体会关注处罚是否公正，独立纪律与仲裁制度越完善，处罚公信力越高。', links: ['俱乐部经营、财务公平与准入清欠', '反赌扫黑与足球反腐'] });
  }

  /* ============================================================
   * 十一、现实化调整：行动成本、主帅薪酬与合同、前几任遗产、补充政策
   * ============================================================ */

  /* 11.1 行动成本现实化：会议、发布会、约谈、座谈、申报等以时间成本（行动点）为主，不再样样都要花大钱；
   *      培训、审计、基建、留洋与联赛扶持等才按现实口径列支（单位：亿元，0 = 不额外列支资金）。 */
  const ACTION_COST_REALISM = {
    edu_meeting: 0, coach_seminar: 0.05, coach_abroad: 0.15, character_class: 0.03,
    investor_roadshow: 0.15, enterprise_service: 0, budget_apply: 0,
    agent_registry: 0.03, agent_transparency: 0.05, agent_crackdown: 0.1, agent_awards: 0.03,
    press_conference: 0, audit_release: 0.05, discipline_talk: 0, fan_open_day: 0.02, club_dialogue: 0,
    city_community: 0.5, city_youth: 1.5, city_event: 1.0, city_invest: 0.5, city_promo: 0.3,
    club_license_audit: 0.08, club_finance_audit: 0.1, transfer_window_reform: 0.03, training_compensation: 0.03,
    women_league_support: 0.3, women_youth_centers: 0.5, women_overseas: 0.15, women_club_standard: 0.05,
    member_congress: 0, league_company: 0.05, union_talks: 0, independent_discipline: 0.05, local_fa_reform: 0.1,
    referee_pro: 0.2, referee_var: 0.5, referee_review: 0,
    integrity_declare: 0, integrity_gift: 0, integrity_audit: 0.05, integrity_whistle: 0.02,
    alumni_support: 0.2, club_membership: 0.05, ticket_integrity: 0.03, stadium_safety: 0.1, stadium_asset: 0.2,
    county_football: 0.5, community_league: 0.15, five_a_side: 0.1, disabled_football: 0.1, national_games: 0.05,
    antidoping_program: 0.2, antidoping_edu: 0.05, player_welfare: 0.1, regional_fund: 1.0,
    cup_az_support: 0.3, national_calendar: 0, crisis_response: 0.3, sanction_enforce: 0.03,
    edu_channel: 0.08, dual_registration: 0.03, pe_coach: 0.3, campus_insurance: 0.08, youth_protection: 0.03
  };
  Object.keys(ACTION_COST_REALISM).forEach(function (id) {
    if (D.ACTIONS && D.ACTIONS[id]) D.ACTIONS[id].cost = ACTION_COST_REALISM[id];
  });

  /* 11.2 主教练薪酬、签字补偿金现实化（单位：亿，wage 为每半年薪资）
   *      现实里国字号本土主帅年薪约一两百万元级，外教数百万欧元级；青训梯队教练更低；
   *      所有金额在界面按“万元 / 亿元”自适应显示。 */
  function _round2(v) { return Math.round(v * 100) / 100; }
  function _round3(v) { return Math.round(v * 1000) / 1000; }
  (D.COACH_CANDIDATES || []).forEach(function (c) {
    c.fee = Math.max(0.005, _round3((c.fee != null ? c.fee : 1) * 0.008));
    c.wage = Math.max(0.001, _round3((c.wage != null ? c.wage : 0.3) * 0.006));
  });
  Object.keys(D.COACH_BASE_PROFILES || {}).forEach(function (k) {
    const c = D.COACH_BASE_PROFILES[k];
    c.fee = Math.max(0.005, _round3((c.fee != null ? c.fee : 0.8) * 0.008));
    c.wage = Math.max(0.001, _round3((c.wage != null ? c.wage : 0.3) * 0.006));
  });
  Object.keys(D.NT_INITIAL_COACHES || {}).forEach(function (k) {
    const c = D.NT_INITIAL_COACHES[k];
    const wageFactor = k === 'senior' ? 0.012 : 0.008;
    c.fee = Math.max(0.01, _round2((c.fee != null ? c.fee : 2) * 0.03));
    c.wage = Math.max(0.004, _round3((c.wage != null ? c.wage : 0.7) * wageFactor));
    c.contractYears = 2;
  });
  (D.NATIONAL_COACH_CANDIDATES || []).forEach(function (c) {
    const wageFactor = c.marketSource === 'overseas' ? 0.025 : 0.015;
    c.fee = Math.max(0.01, _round2((c.fee != null ? c.fee : 4) * 0.03));
    c.wage = Math.max(0.005, _round3((c.wage != null ? c.wage : 1) * wageFactor));
    c.contractYears = 3;
  });

  /* 11.3 补充政策：赞助商体系、青训补偿与培养激励（回应现实里长期缺失/被忽视的制度） */
  if (!D.POLICIES.some(function (p) { return p.id === 'sponsor_system'; })) {
    D.POLICIES.push({
      id: 'sponsor_system', domain: 'economy', glyph: '赞', name: '国家队与联赛赞助商体系',
      refs: ['国家队赞助商权益', '联赛冠名与版权分账', '赞助合同公示', '青训反哺条款'],
      desc: '把赞助商从“提款机”变成长期伙伴：规范准入与权益保护、合同公开透明、约定青训与女足反哺比例，并支持本土品牌借足球走向海外。',
      levels: [
        { name: '赞助商准入与权益保障', cost: 6, ap: 1, upkeep: 1, income: 0.6, effects: { commercial: 0.9, integrity: 0.6 }, factions: { capital: 1, media: 1, bureau: 1 } },
        { name: '赞助合同透明与青训反哺', cost: 10, ap: 1, upkeep: 2, income: 0.9, effects: { commercial: 1.2, integrity: 0.8, fanTrust: 0.6, youthQuality: 0.4 }, factions: { capital: 1, media: 2, grassroots: 1 } },
        { name: '本土品牌出海与长期赞助', cost: 15, ap: 1, upkeep: 2, income: 1.4, effects: { commercial: 1.6, mediaOfficial: 0.6, fanTrust: 0.6, seniorStrength: 0.1 }, factions: { capital: 2, media: 1, bureau: 1 } }
      ]
    });
  }
  if (!D.POLICIES.some(function (p) { return p.id === 'youth_compensation'; })) {
    D.POLICIES.push({
      id: 'youth_compensation', domain: 'youth', glyph: '偿', name: '青训补偿与培养激励',
      refs: ['培训补偿与联合机制', '青训机构激励', '校园与职业梯队联合培养', '跨境转会青训补偿'],
      desc: '让踏实培养孩子的学校、青训中心与梯队真正拿到补偿和激励：培训补偿备案、青训机构与校园联合补偿、跨境转会联合机制与青训基金。',
      levels: [
        { name: '培训补偿备案与联合机制', cost: 5, ap: 1, upkeep: 1, effects: { youthQuality: 1.2, youthStrength: 0.5, youthPop: 0.4, integrity: 0.4 }, factions: { grassroots: 2, edu: 1, capital: -1 } },
        { name: '青训机构与校园联合补偿', cost: 9, ap: 1, upkeep: 1, effects: { youthQuality: 1.5, youthStrength: 0.7, campusCoverage: 1, balance: 1, youthPop: 0.4 }, factions: { grassroots: 2, edu: 1 } },
        { name: '跨境转会补偿与青训基金', cost: 13, ap: 1, upkeep: 2, effects: { youthQuality: 1.8, youthStrength: 0.8, seniorStrength: 0.2, commercial: 0.8, mediaSelf: 0.5 }, factions: { grassroots: 2, media: 1, capital: 1 } }
      ]
    });
  }

  /* 11.4 前任遗产：前几任足协主席留下的政策、战绩与体制惯性
   *      开局直接改写初始状态，并在上任后继续影响；对应新政策达到指定等级后视为“历史遗留化解”。 */
  const LEGACY_REFORMS = [
    {
      id: 'legacy_youth_campus', category: '青训', era: '前几任', glyph: '校',
      title: '校园足球特色校“重挂牌、轻训练”',
      desc: '前几任推动校园足球特色校快速扩面，数量上去了，但不少学校缺少专职教练与常态校际联赛，青训质量与选材面没有同步提升。',
      initial: { campusCoverage: 8, youthQuality: -1.5 },
      resolvePolicy: 'campus_football', resolveLevel: 2,
      resolveText: '校园足球扩面进入 Lv.2：特色校开始配上专职教练与校际联赛，挂牌学校逐步变成真正会踢球的学校。'
    },
    {
      id: 'legacy_u23_policy', category: '青训', era: '前任', glyph: '龄',
      title: 'U23 强制出场政策留下的年龄断层',
      desc: '前任以行政命令要求 U23 球员出场，短期让年轻人拿到比赛时间，也让部分俱乐部“应付式换人”，适龄球员年龄结构出现断层。',
      initial: { youthQuality: 1.5, leagueHealth: -1.5 },
      resolvePolicy: 'youth_league', resolveLevel: 1,
      resolveText: '全国青少年联赛一体化 Lv.1：年龄段不再靠行政命令拔苗助长，比赛时间与成长曲线回到规律。'
    },
    {
      id: 'legacy_youth_compensation', category: '青训', era: '前几任', glyph: '补',
      title: '青训补偿与联合机制长期未落实',
      desc: '青训补偿、联合机制补偿拖欠严重，基层青训机构与校园球队培养球员得不到回报，愿意踏实做青训的人越来越少。',
      initial: { youthQuality: -1, youthPop: -0.4, grassroots: -3 },
      resolvePolicy: 'youth_compensation', resolveLevel: 1,
      resolveText: '青训补偿与培养激励 Lv.1：培训补偿与联合机制开始备案落实，基层青训机构重新看到回报。'
    },
    {
      id: 'legacy_club_debt', category: '联赛', era: '前几任', glyph: '债',
      title: '金元退潮后的俱乐部债务与欠薪',
      desc: '金元时代留下的高薪合同、母公司断供与俱乐部债务尚未清理，联赛表面仍有热度，底层现金流却十分紧张。',
      initial: { leagueHealth: -3, commercial: 2 },
      resolvePolicy: 'club_governance', resolveLevel: 1,
      resolveText: '俱乐部治理与准入 Lv.1：准入与欠薪清零开始执行，金元遗留的债务窟窿逐步被清理。'
    },
    {
      id: 'legacy_neutral_name', category: '联赛', era: '前任', glyph: '名',
      title: '俱乐部中性名与限薪政策的后续影响',
      desc: '中性名与限薪政策压缩了泡沫，也挫伤了部分投资人冠名赞助的积极性；俱乐部品牌与地方绑定的商业价值仍在重建。',
      initial: { commercial: -2, capital: -2, fanTrust: 0.5 },
      resolvePolicy: 'sponsor_system', resolveLevel: 1,
      resolveText: '国家队与联赛赞助商体系 Lv.1：赞助商权益与准入规则重新明确，投资人的冠名与长期赞助信心回升。'
    },
    {
      id: 'legacy_technical', category: '技战术指导', era: '前几任', glyph: '术',
      title: '国字号技战术路线反复摇摆',
      desc: '前几任在传控、长传冲吊与防守反击之间来回切换，国字号与青训梯队没有统一技术大纲，教练培训也各教各的。',
      initial: { seniorStrength: -1.5, youthStrength: -1, coachQuality: -2 },
      resolvePolicy: 'technical_style', resolveLevel: 2,
      resolveText: '技术路线与青训大纲 Lv.2：外籍技术总监与国字号统一打法落地，从 U 系列到成年队的技战术语言开始一致。'
    },
    {
      id: 'legacy_sponsor', category: '赞助商', era: '前任', glyph: '约',
      title: '赞助商权益透支与合同遗留',
      desc: '前任留下的赞助合同存在权益兑付纠纷与关联交易不规范问题，部分赞助商仍在观望，愿意续约的长期伙伴变少。',
      initial: { commercial: -2, integrity: -1, funds: -8 },
      resolvePolicy: 'sponsor_system', resolveLevel: 2,
      resolveText: '国家队与联赛赞助商体系 Lv.2：赞助合同公开透明、权益兑付与青训反哺有章可循，遗留纠纷逐步化解。'
    },
    {
      id: 'legacy_nt_results', category: '国家队成绩', era: '前任', glyph: '绩',
      title: '上一任期国家队大赛成绩低迷',
      desc: '前任任内男足世预赛 18 强赛止步、亚洲杯小组未出线，女足与国奥也未拿到奥运资格；球迷信任、政治资本与赞助商信心都受到影响。',
      initial: { fanTrust: -4, political: -3 },
      resolvePolicy: 'national_team', resolveLevel: 2,
      resolveText: '国家队保障体系 Lv.2：高质量热身、旅欧保障与国字号后勤成型，新班子正用新的成绩单慢慢修复球迷信任。'
    }
  ];
  if (!D.LEGACY_REFORMS) D.LEGACY_REFORMS = LEGACY_REFORMS;

  /* 11.5 企业合作规则：同一企业可同时推进不同方向合作，不同企业也可就非独家方向分别签约；
   *     仅“冠名与赞助”等独家权益同一时间只允许 1 家企业签约。 */
  if (D.ENTERPRISE_DEAL_TYPES) {
    D.ENTERPRISE_DEAL_TYPES.forEach(function (dt) {
      if (dt.id === 'sponsor') {
        dt.exclusive = true;
        if (dt.desc.indexOf('独家权益') < 0) dt.desc += ' 本项为独家权益：同一时间仅限一家企业签约冠名赞助，其他方向可继续洽谈。';
      }
    });
  }

  /* 11.6 退役名宿更多出路：足协派系与违法失范路径 */
  if (D.RETIRE_CAREERS) {
    const _addCareer = function (id, def) { if (!D.RETIRE_CAREERS[id]) { D.RETIRE_CAREERS[id] = Object.assign({ id: id }, def); } };
    _addCareer('fixing_organizer', {
      name: '假球赌球组织者', glyph: '庄', color: '#8B1E1E', soft: '#F7E4E4', tone: 'neg',
      desc: '勾结境外博彩庄家、地下掮客、球员与裁判，赛前约定比分、黄牌与盘口，把足球变成赌局。',
      impact: '持续破坏联赛公平、清廉指数与球迷信任；案发后将被专案收网、终身禁足并移送司法'
    });
    _addCareer('corrupt_broker', {
      name: '腐败掮客', glyph: '掮', color: '#6B3F2A', soft: '#F3E8E1', tone: 'neg',
      desc: '以“顾问费”“中介费”名义撮合企业围猎足协与地方官员，干预审批、赞助与人事安排。',
      impact: '成为企业围猎权力的中间人，抬高腐败风险，侵蚀足协公信力；合规收紧后会被追责'
    });
    _addCareer('laundering_host', {
      name: '娱乐圈洗钱操盘手', glyph: '洗', color: '#8A3D70', soft: '#F5E7EF', tone: 'neg',
      desc: '借影视投资、综艺制作与直播公司走账，为灰色资金与地下钱庄提供洗钱通道。',
      impact: '短期带来娱乐资本与商业曝光，长期腐蚀清廉与行业信誉；税务与公安联合查处风险高'
    });
    _addCareer('vice_party_organizer', {
      name: '色情派对组织者', glyph: '夜', color: '#5D478B', soft: '#EEEAF5', tone: 'neg',
      desc: '以“高端派对”“商务局”名义组织网红陪侍与色情派对，把年轻球员与管理人员拖进夜生活泥潭。',
      impact: '带坏年轻球员、破坏球员自律与国家队纪律；曝光后重创足协与赞助商形象'
    });
    _addCareer('doping_supplier', {
      name: '违禁药物供应者', glyph: '药', color: '#9A3B2F', soft: '#F6E8E4', tone: 'neg',
      desc: '向球员与教练兜售兴奋剂、违禁药物甚至毒品，用“恢复快、查不出”的话术诱骗球员。',
      impact: '直接推高反兴奋剂阳性与球员禁赛，危害球员身心健康；禁毒与反兴奋剂行动会追查源头'
    });
  }

  /* 11.7 条件事件：退役名宿假球赌球案 / 娱乐派对与违禁药物案 */
  if (Array.isArray(D.EVENTS)) {
    const _badAlumniExists = function (s, paths) {
      return (s.retiredPlayers || []).some(function (p) { return p.career && paths.indexOf(p.career.path) >= 0 && !p.career.banned; });
    };
    const _badAlumniName = function (s, paths) {
      const p = (s.retiredPlayers || []).filter(function (x) { return x.career && paths.indexOf(x.career.path) >= 0 && !x.career.banned; })[0];
      return p ? p.name : '某退役名宿';
    };
    const _banBadAlumni = function (s, paths, label) {
      let n = 0;
      (s.retiredPlayers || []).forEach(function (p) {
        if (p.career && paths.indexOf(p.career.path) >= 0 && !p.career.banned) {
          p.career.banned = true; p.career.bannedTurn = s.turn; p.career.bannedReason = label || '被查处'; n++;
        }
      });
      return n;
    };
    if (!D.EVENTS.some(function (e) { return e.id === 'alumni_fixing_scandal'; })) {
      D.EVENTS.push({
        id: 'alumni_fixing_scandal', title: '昔日名宿沦为赌球庄家：假球链条浮出水面', source: '公安通报与深度调查', category: '联赛', glyph: '庄', cooldown: 99, once: true, weight: 2.2,
        when: function (s) { return s.turn >= 2 && _badAlumniExists(s, ['fixing_organizer', 'gambling_ambassador']); },
        intro: function (s) {
          const nm = _badAlumniName(s, ['fixing_organizer', 'gambling_ambassador']);
          return '公安机关在侦办跨境博彩案件时发现，前国脚、退役名宿' + nm + '长期充当境外庄家的“中间人”：通过饭局、赞助与“顾问费”拉拢现役球员、裁判与俱乐部工作人员，赛前约定比分与黄牌数，再通过多个壳账户分散下注。\n\n调查还发现，部分年轻球员被以“赢球奖金”“商业活动”名义带到私人会所，随后被掌握把柄、被迫配合打假球。俱乐部与赞助商人人自危，球迷在社交平台刷屏：“我们看的到底是比赛，还是剧本？”\n\n公安已掌握大量聊天记录与转账流水；足协纪律委员会与联赛公司都在等待你的态度。';
        },
        choices: [
          {
            label: '成立专案组，联合公安与足协纪律委员会彻查到底', detail: '假球赌球必须一查到底，绝不护短。',
            effects: function (s) {
              _banBadAlumni(s, ['fixing_organizer', 'gambling_ambassador'], '专案查处');
              return { integrity: 3.2, leagueHealth: 2, fanTrust: 2.6, mediaSelf: 1.5, mediaOfficial: 1.2, capital: -2, players: -1 };
            },
            news: function (s) { return { source: 'official', title: '足协联合公安成立专案组：退役名宿涉嫌组织假球赌球被查', summary: '专案组封存了涉事比赛录像、通讯记录与资金流水，多名球员、裁判与退役人员被带走协助调查。足协宣布对操纵比赛“零容忍”，并启动涉案俱乐部与球员的纪律程序。', tone: 'pos', tag: '联赛' }; },
            outcome: '专案组很快公布了第一批强制措施名单：那名退役名宿与两名中间人被依法采取刑事强制措施，涉案球员与裁判被禁足。联赛表面经历震荡，但球迷第一次觉得“这次真的有人管了”。'
          },
          {
            label: '低调处理：把影响控制在联赛内部，先保赛季平稳', detail: '联赛经不起又一次震荡，先稳住投资人。',
            effects: function (s) { return { capital: 1.5, local: 1, political: 1.5, integrity: -2.8, leagueHealth: -1.6, fanTrust: -2.2, mediaSelf: -2 }; },
            news: function (s) { return { source: 'pro', title: '假球疑云被“冷处理”引发质疑：关键证据未公开', summary: '足协仅发布简短声明称“个别人员正配合了解情况”，未公布调查进展。多家媒体质疑足协在替资本与俱乐部捂盖子，球迷在赛场打出“还我公平”的横幅。', tone: 'neg', tag: '联赛' }; },
            outcome: '热搜很快被别的新闻压下去，涉事退役名宿暂时消失在你的视野里。但地下盘口没有消失，反而把“足协不会真查”当成了新的信号，年轻球员身边的“中间人”越来越多。'
          },
          {
            label: '公开切割并配合调查：足协零容忍，但只追个人责任', detail: '个人违法个人担，足协要站住规矩。',
            effects: function (s) {
              _banBadAlumni(s, ['fixing_organizer'], '配合调查');
              return { integrity: 1.4, fanTrust: 1.2, mediaSelf: 0.6, leagueHealth: 0.5, political: -0.8 };
            },
            news: function (s) { return { source: 'official', title: '足协表态配合调查假球案：依法依规处理个人，不搞株连', summary: '足协宣布暂停涉事退役人员一切合作，配合公安调查，同时强调不搞扩大化、保障联赛正常进行。外界评价“态度有了，但还得看后续有没有真动作”。', tone: 'pos', tag: '联赛' }; },
            outcome: '你的切割让足协暂时从舆论风暴里抽身，涉事退役名宿被暂停合作并移交司法。但地下赌球盘口并未彻底清除，球迷仍在追问：还有没有下一个“中间人”？'
          }
        ]
      });
    }
    if (!D.EVENTS.some(function (e) { return e.id === 'alumni_vice_drug_scandal'; })) {
      D.EVENTS.push({
        id: 'alumni_vice_drug_scandal', title: '“私密派对”与违禁药物：退役名宿带坏年轻球员', source: '公安通报与娱乐调查', category: '青训', glyph: '药', cooldown: 99, once: true, weight: 2.0,
        when: function (s) { return s.turn >= 2 && _badAlumniExists(s, ['laundering_host', 'vice_party_organizer', 'doping_supplier']); },
        intro: function (s) {
          const nm = _badAlumniName(s, ['laundering_host', 'vice_party_organizer', 'doping_supplier']);
          return '一篇暗访报道把退役名宿' + nm + '推上风口浪尖：他借“网红派对”“高端商务局”名义，把年轻球员带进私人会所与夜店，安排网红与陪侍；又介绍“地下药贩”向球员提供违禁兴奋剂甚至毒品，并用“恢复快、查不出”的话术蛊惑球员。\n\n更严重的是，他背后的娱乐公司与直播机构还通过虚假影视投资、刷量合同为灰色资金走账，涉嫌洗钱。报道配上了派对视频、转账截图与球员在更衣室里精神恍惚的照片，舆论瞬间炸锅。\n\n禁毒、公安、税务与足协纪检都在等你的表态。';
        },
        choices: [
          {
            label: '联合公安、禁毒与税务专案彻查，斩断派对—药物—洗钱链条', detail: '这些人在带坏球员、毁掉联赛，必须连根拔起。',
            effects: function (s) {
              _banBadAlumni(s, ['laundering_host', 'vice_party_organizer', 'doping_supplier'], '联合专案查处');
              return { integrity: 3.5, youthQuality: 0.8, fanTrust: 2.5, mediaSelf: 1.5, players: 1, capital: -1.5 };
            },
            news: function (s) { return { source: 'official', title: '公安禁毒税务联合行动：退役名宿涉派对、违禁药物与洗钱被查', summary: '专案组突击检查涉事会所与娱乐公司，查获一批违禁药物、陪侍安排记录与虚假合同。涉案退役名宿及多名中间人被采取强制措施，接受调查的年轻球员进入保护与教育程序。', tone: 'pos', tag: '青训' }; },
            outcome: '会所被查封，娱乐公司的账本被搬走，涉案退役名宿戴上手铐的画面上了新闻。几名被带坏的年轻球员被送入教育帮扶程序，足协也启动了球员保护与反兴奋剂教育——代价很大，但底线终于守住了。'
          },
          {
            label: '冷处理：否认关联，把报道定性为“博眼球”', detail: '没有判决之前，先稳住局面。',
            effects: function (s) { return { political: 1, capital: 1, integrity: -3.2, fanTrust: -3, mediaSelf: -2.4, players: -1, youthQuality: -0.8 }; },
            news: function (s) { return { source: 'pro', title: '足协否认与派对风波有关：报道被指“博眼球”', summary: '足协称相关报道“严重失实”，但未解释为何多名年轻球员出现在派对现场与转账记录中。家长与青训机构公开表达担忧，赞助商开始重新评估合作。', tone: 'neg', tag: '青训' }; },
            outcome: '舆论没有平息，反而持续发酵。更多年轻球员承认曾被“前辈”带去派对、被劝“尝一口”；地下药贩与娱乐资本换了个马甲，继续在青训圈子里寻找下一个目标。'
          },
          {
            label: '先保护年轻球员：纪律教育+保护性停训，同时移交个别线索', detail: '先救孩子，再追坏人。',
            effects: function (s) { return { youthQuality: 1.1, players: 1.2, fanTrust: 1, integrity: 0.8, mediaSelf: 0.5, capital: -0.5 }; },
            news: function (s) { return { source: 'official', title: '足协启动年轻球员保护机制：反兴奋剂与法治教育进梯队，涉案线索移交公安', summary: '足协对涉事年轻球员采取保护性停训与心理辅导，同时将派对组织者与违禁药物渠道线索移交公安机关。青训机构被要求建立外出报备与反兴奋剂承诺制度。', tone: 'pos', tag: '青训' }; },
            outcome: '你没有立刻把所有脏水泼出去，而是先把被带坏的年轻球员拉回正轨。公安根据移交的线索继续追查，虽然部分链条尚未完全斩断，但更衣室和青训梯队里开始有人主动说“不”。'
          }
        ]
      });
    }
  }

  if (rb) {
    if (!rb.items.some(function (x) { return x.title === '现实成本、主帅合同与前任遗产'; })) {
      rb.items.push({
        title: '现实成本、主帅合同与前任遗产',
        text: '成本按现实口径重新校准：联席会议、新闻发布会、恳谈会、约谈、制度申报等以时间与行动点为主，不再动辄花费大笔资金；教练研修、青训营地、球场共建、联赛扶持、区域基金等才按现实项目列支（界面会按“万元／亿元”自适应显示）。所有主教练都有合同年限：国字号新任主帅签约 3 年、梯队主帅签约 2 年，合同期内可续约；到期未续约将自由身离任，无需支付违约金；成绩未达合同约定目标时，按绩效条款解约可减免或免除违约金，成绩达标时则按剩余合同赔付。新主席上任时会继承前几任留下的青训、联赛、技战术指导、赞助商与国家队成绩遗产，它们直接改写开局指标并在之后持续影响；推进对应新政策（校园足球、青少年联赛、青训补偿、俱乐部治理、赞助商体系、技术路线、国家队保障等）至指定等级，可逐项化解历史遗留。',
        links: ['政策改革与前任遗产', '国字号与梯队主教练任免', '财务与预算：收入与支出']
      });
    }
  }

  /* ============================================================
   * 十二、FM 式发展倾向与方向派系、政策细分（青训/体教/数据/球场/社会足球）、
   *      实施失败与重新部署、黄金一代上限、接班人复出竞选
   * ============================================================ */
  const DIRECTION_DEFS = [
    { id: 'bureau', faction: 'bureau', name: '铁腕纪律', title: '铁腕纪律派', short: '纪律', glyph: '纪', color: '#8A5A36', soft: '#F2E9DD', desc: '重纪律、反腐、行政效率与国家队保障；适合治理、廉政、国家队管理方向。', domains: ['governance'], sections: ['governance', 'law'], policyIds: ['anti_corruption', 'governance_reform', 'national_team'] },
    { id: 'edu', faction: 'edu', name: '体教融合', title: '体教融合派', short: '体教', glyph: '教', color: '#2F6F8F', soft: '#E4F0F5', desc: '重校园足球、升学通道与青少年文化教育；适合青训体教、校园体育与女足青训方向。', domains: ['youth'], sections: ['youth'], policyIds: ['campus_football', 'dual_track', 'school_sports', 'youth_protection', 'girls_youth', 'youth_wellbeing'] },
    { id: 'local', faction: 'local', name: '地方实干', title: '地方实干派', short: '地方', glyph: '城', color: '#9C5A1E', soft: '#F6EDE2', desc: '重城市足球、足球城、地方配套与县域社会足球；适合城市运营、社会足球与地方赛事方向。', domains: ['economy'], sections: ['city', 'society'], policyIds: ['key_cities', 'stadium_system', 'local_football'] },
    { id: 'capital', faction: 'capital', name: '市场经营', title: '市场经营派', short: '市场', glyph: '市', color: '#1F6B52', soft: '#E7F1EB', desc: '重商业开发、企业投资、俱乐部经营与转会市场；适合联赛、俱乐部财务、赞助与产业方向。', domains: ['league', 'economy'], sections: ['league', 'clubs', 'agents', 'enterprise', 'finance'], policyIds: ['tv_rights', 'foreign_stars', 'enterprise_invest', 'industry_sponsor', 'sponsor_system', 'transfer_system', 'club_governance', 'fan_culture', 'agent_governance', 'stadium_system'] },
    { id: 'grassroots', faction: 'grassroots', name: '青年治军', title: '青年治军派', short: '青年', glyph: '青', color: '#2F7D5B', soft: '#E7F3EC', desc: '严抓青训、梯队、基层教练与青年球员作风纪律；适合青训体系、球探选材、精英学院与青训补偿方向。', domains: ['youth'], sections: ['youth'], policyIds: ['youth_scouting', 'elite_youth_plan', 'youth_league', 'coach_pipeline', 'girls_youth', 'youth_compensation', 'youth_wellbeing', 'study_abroad'] },
    { id: 'media', faction: 'media', name: '演讲动员', title: '演讲动员派', short: '演讲', glyph: '讲', color: '#8A3D70', soft: '#F5E7EF', desc: '重演讲动员、媒体沟通、球迷文化与公共舆论；适合新闻发布会、球迷文化、社会动员与女足推广方向。', domains: ['governance'], sections: ['media', 'society', 'governance'], policyIds: ['fan_culture', 'local_football', 'girls_youth', 'anti_corruption'] },
    { id: 'players', faction: 'players', name: '战术革新', title: '战术革新派', short: '战术', glyph: '战', color: '#255C8A', soft: '#E7EFF6', desc: '重技战术、教练体系、数据科技与留洋；适合技术路线、国家队、数据科技、留洋与球员发展方向。', domains: ['national'], sections: ['national', 'overseas', 'clubs'], policyIds: ['technical_style', 'naturalization', 'national_team', 'data_tech', 'study_abroad', 'coach_pipeline'] }
  ];
  D.DIRECTIONS = DIRECTION_DEFS;
  D.DIRECTION_MAP = {};
  DIRECTION_DEFS.forEach(function (d) { D.DIRECTION_MAP[d.id] = d; });
  D.FACTION_DIRECTION_MAP = {};
  DIRECTION_DEFS.forEach(function (d) { D.FACTION_DIRECTION_MAP[d.faction] = d; });

  // 派系以发展方向重新命名（保持内部 id 不变，全部机制照常运作）
  const FACTION_DIRECTION_NAMES = {
    bureau: { name: '铁腕纪律派', short: '纪律', glyph: '纪', desc: '体育行政与纪检力量，强调纪律、程序、反腐与国家队保障；被绕过或触碰既得利益时会消极执行。' },
    edu: { name: '体教融合派', short: '体教', glyph: '教', desc: '教育系统与校园足球力量，掌握学籍、课时与升学，强调体教融合与青少年文化教育。' },
    local: { name: '地方实干派', short: '地方', glyph: '城', desc: '地方政府与地方足协力量，关注城市足球、足球城项目、地方配套与县域社会足球。' },
    capital: { name: '市场经营派', short: '市场', glyph: '市', desc: '俱乐部、投资人与商业资本，强调市场经营、赞助、转播与俱乐部财务可持续。' },
    grassroots: { name: '青年治军派', short: '青年', glyph: '青', desc: '基层青训、足校与青训教练群体，强调青训体系、梯队纪律、基层教练待遇与青年球员作风。' },
    media: { name: '演讲动员派', short: '演讲', glyph: '讲', desc: '媒体、自媒体与球迷公众，关注舆论监督、发布会表现、球迷文化与足球社会动员。' },
    players: { name: '战术革新派', short: '战术', glyph: '战', desc: '球员、教练与技战术研究人员，强调技术路线、数据科技、留洋与国家队战术现代化。' }
  };
  Object.keys(FACTION_DIRECTION_NAMES).forEach(function (k) { if (D.FACTIONS[k]) Object.assign(D.FACTIONS[k], FACTION_DIRECTION_NAMES[k]); });

  // 政策细分扩容：新增 9 项政策 × 3 级（共 27 级），重点细分青训与体教、数据科技、球场与社会足球
  const NEW_POLICIES = [
    {
      id: 'youth_scouting', domain: 'youth', glyph: '探', name: '球探网络与选材计划',
      refs: ['校园与地方球探网点', '全国青训数据平台', '跨区域与华裔选材通道'],
      desc: '不再坐在办公室等孩子上门：把球探派到校园、县域和基层赛场，建立全国青训数据库，打通跨区域与华裔选材通道，让有天赋的孩子不被漏掉。',
      levels: [
        { name: '校园与地方球探网点', cost: 4, ap: 1, upkeep: 1, effects: { youthPop: 0.4, youthQuality: 0.6, campusCoverage: 0.8, balance: 0.3 }, factions: { grassroots: 2, edu: 2, local: 1 } },
        { name: '全国青训球员数据库', cost: 8, ap: 1, upkeep: 1, effects: { youthQuality: 0.9, youthStrength: 0.4, coachQuality: 0.3, commercial: 0.3 }, factions: { grassroots: 2, edu: 1, media: 1, capital: 1 } },
        { name: '跨区域与华裔选材通道', cost: 12, ap: 1, upkeep: 2, effects: { youthQuality: 1.1, youthStrength: 0.6, seniorStrength: 0.2, mediaSelf: 0.4 }, factions: { grassroots: 2, edu: 1, media: 1, local: -1 } }
      ]
    },
    {
      id: 'elite_youth_plan', domain: 'youth', glyph: '精', name: '精英青训学院计划',
      refs: ['国家级精英青训中心', '大区精英学院与双导师制', '精英留洋直通车'],
      desc: '把资源集中到真正有天赋的少数人：国家级精英青训中心、大区精英学院双导师制、精英留洋直通车与回国保障，打造可持续的精英育成通道。',
      levels: [
        { name: '国家级精英青训中心', cost: 6, ap: 1, upkeep: 2, effects: { youthQuality: 1.2, youthStrength: 0.7, coachQuality: 0.4 }, factions: { grassroots: 2, local: 2, edu: 1, capital: -1 } },
        { name: '大区精英学院与双导师制', cost: 11, ap: 1, upkeep: 3, effects: { youthQuality: 1.4, youthStrength: 0.8, balance: 0.6, coachQuality: 0.5 }, factions: { grassroots: 2, edu: 2, local: 1, capital: -1 } },
        { name: '精英留洋直通车与回流保障', cost: 15, ap: 1, upkeep: 3, effects: { youthQuality: 1.5, youthStrength: 0.9, seniorStrength: 0.3, mediaSelf: 0.5, commercial: 0.5 }, factions: { grassroots: 2, media: 1, capital: 1, local: -1 } }
      ]
    },
    {
      id: 'school_sports', domain: 'youth', glyph: '师', name: '校园体育师资与场地计划',
      refs: ['体育教师专项编制', '校园球场与社区共享', '特色校质量评估'],
      desc: '校园足球最缺的不是口号，而是能上足球课的老师和能踢球的场地：专项编制、校园球场与社区分时共享、特色校从“挂牌”转向质量评估。',
      levels: [
        { name: '体育教师专项编制', cost: 4, ap: 1, upkeep: 2, effects: { campusCoverage: 1.5, coachQuality: 0.8, youthPop: 0.3, balance: 0.5 }, factions: { edu: 3, grassroots: 2, bureau: -1 } },
        { name: '校园球场与社区共享', cost: 7, ap: 1, upkeep: 2, effects: { campusCoverage: 1.8, youthPop: 0.5, balance: 0.6, local: 0.4 }, factions: { edu: 2, local: 2, grassroots: 1, capital: 1 } },
        { name: '校园足球特色校质量评估', cost: 10, ap: 1, upkeep: 2, effects: { campusCoverage: 1.5, youthQuality: 0.8, balance: 0.7, mediaSelf: 0.3 }, factions: { edu: 3, grassroots: 2, media: 1, local: -1 } }
      ]
    },
    {
      id: 'girls_youth', domain: 'youth', glyph: '玫', name: '女足青训与校园女足计划',
      refs: ['校园女足特色校与校队', '女足青训中心与 U13—U18 联赛', '女足精英留洋与职业衔接'],
      desc: '女足复兴不能只靠国家队集训：从校园女足校队、女足青训中心与 U13—U18 联赛抓起，再打通女足精英留洋与职业衔接。',
      levels: [
        { name: '校园女足特色校与校队', cost: 4, ap: 1, upkeep: 1, effects: { womenStrength: 0.5, campusCoverage: 0.8, youthPop: 0.3, balance: 0.4 }, factions: { edu: 2, grassroots: 2, media: 1 } },
        { name: '女足青训中心与 U13—U18 联赛', cost: 8, ap: 1, upkeep: 2, effects: { womenStrength: 0.9, youthQuality: 0.6, youthStrength: 0.5, coachQuality: 0.4 }, factions: { grassroots: 2, edu: 2, local: 1 } },
        { name: '女足精英留洋与职业衔接', cost: 12, ap: 1, upkeep: 2, effects: { womenStrength: 1.0, commercial: 0.4, mediaSelf: 0.5, seniorStrength: 0.1 }, factions: { grassroots: 2, media: 2, capital: 1, edu: 1 } }
      ]
    },
    {
      id: 'youth_wellbeing', domain: 'youth', glyph: '护', name: '青少年心理、伤病与保护计划',
      refs: ['心理辅导与伤病保险', '运动医学与康复中心', '未成年球员保护制度'],
      desc: '天才不是消耗品：为青训球员提供心理辅导、伤病保险、运动医学与康复，建立未成年球员保护与监护人制度，避免“伤仲永”和黑经纪侵害。',
      levels: [
        { name: '梯队心理辅导与伤病保险', cost: 3, ap: 1, upkeep: 1, effects: { youthQuality: 0.5, youthPop: 0.3, fanTrust: 0.3, balance: 0.4 }, factions: { edu: 2, grassroots: 2, media: 1 } },
        { name: '运动医学与康复中心', cost: 7, ap: 1, upkeep: 2, effects: { youthQuality: 0.8, youthStrength: 0.5, coachQuality: 0.3, players: 0.4 }, factions: { grassroots: 2, edu: 1, players: 2, capital: -1 } },
        { name: '未成年球员保护与监护人制度', cost: 10, ap: 1, upkeep: 2, effects: { integrity: 0.7, youthQuality: 0.6, mediaSelf: 0.5, balance: 0.5 }, factions: { edu: 2, grassroots: 1, media: 2, capital: -1 } }
      ]
    },
    {
      id: 'transfer_system', domain: 'league', glyph: '转', name: '转会窗与合同治理',
      refs: ['转会窗与合同备案', '青训补偿与联合机制', '转会调节费与财务监管'],
      desc: '把转会从灰色地带拉回规则：合同与佣金备案、青训补偿与联合机制、转会调节费与俱乐部财务监管，让培养者受益、让阴阳合同无处藏身。',
      levels: [
        { name: '转会窗与合同备案', cost: 4, ap: 1, upkeep: 1, effects: { leagueHealth: 0.6, integrity: 0.5, youthQuality: 0.2 }, factions: { grassroots: 2, players: 1, bureau: 1, capital: -1 } },
        { name: '青训补偿与联合机制', cost: 8, ap: 1, upkeep: 1, effects: { youthQuality: 0.8, youthPop: 0.3, integrity: 0.4, leagueHealth: 0.4 }, factions: { grassroots: 2, edu: 1, capital: -1 } },
        { name: '转会调节费与财务监管', cost: 12, ap: 1, upkeep: 2, effects: { leagueHealth: 0.9, integrity: 0.7, commercial: 0.4, fanTrust: 0.4 }, factions: { grassroots: 1, media: 1, players: 1, capital: -2 } }
      ]
    },
    {
      id: 'data_tech', domain: 'national', glyph: '数', name: '数据科技与运动科学',
      refs: ['联赛数据采集与 VAR 升级', '俱乐部数据共享与国家数据库', '运动医学与 AI 辅助选材'],
      desc: '现代足球是数据与运动科学的竞争：统一数据采集、俱乐部数据共享、国家数据库、运动医学与 AI 辅助选材，让选人、训练与伤病管理不再靠经验拍脑袋。',
      levels: [
        { name: '联赛数据采集与 VAR 升级', cost: 4, ap: 1, upkeep: 1, effects: { leagueHealth: 0.6, integrity: 0.4, commercial: 0.2, coachQuality: 0.2 }, factions: { players: 2, media: 1, bureau: 1 } },
        { name: '俱乐部数据共享与国家数据库', cost: 8, ap: 1, upkeep: 2, effects: { coachQuality: 0.6, youthQuality: 0.5, seniorStrength: 0.4, leagueHealth: 0.4 }, factions: { players: 2, capital: 1, media: 1, grassroots: 1 } },
        { name: '运动医学与 AI 辅助选材', cost: 12, ap: 1, upkeep: 2, effects: { seniorStrength: 0.7, youthQuality: 0.7, coachQuality: 0.6, youthStrength: 0.4 }, factions: { players: 2, media: 2, capital: 1, grassroots: 1 } }
      ]
    },
    {
      id: 'stadium_system', domain: 'economy', glyph: '场', name: '球场建设与运营体系',
      refs: ['专业球场与训练基地', '球场社区开放与多功能运营', '球场资产证券化与城市体育综合体'],
      desc: '球场不只是比赛日的水泥盒子：专业球场与训练基地、社区分时开放、多功能运营与城市体育综合体，让球场成为城市资产而非财政包袱。',
      levels: [
        { name: '专业球场与训练基地', cost: 6, ap: 1, upkeep: 2, effects: { commercial: 0.7, leagueHealth: 0.5, local: 0.4, fanTrust: 0.4 }, factions: { local: 2, capital: 2, media: 1, bureau: -1 } },
        { name: '球场社区开放与多功能运营', cost: 10, ap: 1, upkeep: 2, effects: { commercial: 0.8, fanTrust: 0.6, local: 0.6, youthPop: 0.3 }, factions: { local: 2, capital: 1, grassroots: 1, media: 1 } },
        { name: '球场资产证券化与城市体育综合体', cost: 15, ap: 1, upkeep: 3, effects: { commercial: 1.0, local: 0.8, fanTrust: 0.5, leagueHealth: 0.5 }, factions: { local: 2, capital: 2, media: 1, grassroots: -1 } }
      ]
    },
    {
      id: 'local_football', domain: 'economy', glyph: '县', name: '县域与社会足球计划',
      refs: ['县域足球与乡村球场', '城市社区与职工联赛', '五人制/沙滩/残障与全民足球节'],
      desc: '国家队的塔尖靠职业联赛，足球人口的塔基靠县域、社区、职工、五人制与沙滩足球：把球场建到县城，把联赛办到社区，把足球还给普通人。',
      levels: [
        { name: '县域足球与乡村球场', cost: 4, ap: 1, upkeep: 1, effects: { youthPop: 0.5, campusCoverage: 0.5, balance: 0.4, local: 0.4 }, factions: { local: 2, grassroots: 2, edu: 1 } },
        { name: '城市社区与职工联赛', cost: 7, ap: 1, upkeep: 1, effects: { youthPop: 0.5, fanTrust: 0.5, balance: 0.4, local: 0.4 }, factions: { local: 2, grassroots: 2, media: 1, capital: 1 } },
        { name: '五人制/沙滩/残障与全民足球节', cost: 10, ap: 1, upkeep: 2, effects: { youthQuality: 0.6, fanTrust: 0.7, mediaSelf: 0.5, commercial: 0.4 }, factions: { local: 2, media: 2, grassroots: 1, edu: 1 } }
      ]
    }
  ];
  NEW_POLICIES.forEach(function (p) { if (!D.POLICIES.some(function (x) { return x.id === p.id; })) D.POLICIES.push(p); });

  /* ============================================================
   * 12. 足球网红扩展：亲足协解说 / 退役球员自媒体 + 青训赛事流量生态 + 好的民间青训团体
   *   a) 亲足协派：退役球员与解说员，在虚构平台做解说/自媒体，
   *      无论谁主政都坚定支持中国足协与国字号；
   *   b) 社会青训赛事机构：「追风少年足球」——组织孩子参加各国 U 系列青少年
   *      杯赛与国际青少年邀请赛，通过赛事报名、夏令营、内容传播与赞助运营；
   *      给孩子比赛与展示平台，同时赛事曝光与商业活动会占用部分系统训练时间；
   *      少数顶尖天赋仍可能进入职业梯队；
   *   c) 基层民间青训机构：山娃青训日记、青苗公益青训等，与地方足协、
   *      各级联赛俱乐部青训梯队及学校青训网点协作，默默为职业梯队与校园足球输送苗子。
   * ============================================================ */
  const EXTRA_INFLUENCERS = [
    { id: 'inf_haige', name: '解说老海', short: '老海', platform: '鲸视体育', followers: 365, type: '足球解说', glyph: '海', color: '#1F6B52', soft: '#E7F1EB', stance: 'pro_fa', desc: '退役球员转型专业解说，在「鲸视体育」解说国家队与联赛。立场稳重，始终支持足协推进改革：具体业务可以讨论，但不拆台、不传谣，强调稳定与耐心。' },
    { id: 'inf_linyu', name: '林指导说球', short: '林指导', platform: '云看台', followers: 286, type: '退役球员解说', glyph: '林', color: '#255C8A', soft: '#E7EFF6', stance: 'pro_fa', desc: '退役后做短视频战术解说与青训观察，和足协青训部门保持沟通，常替基层教练与足协改革解释政策，被球迷称为“官方友好的技术流”。' },
    { id: 'inf_zhoulao', name: '周老师侃球', short: '周老师', platform: '鲸视体育', followers: 312, type: '资深解说', glyph: '周', color: '#5D478B', soft: '#EEEAF5', stance: 'pro_fa', desc: '资深足球解说员，长期跟队报道国家队；无论足协由谁主政，都坚持“支持中国足协、支持国家队”的口风，在解说与直播里为改革稳定鼓与呼。' },
    { id: 'inf_zhuifeng', name: '追风老李', short: '追风老李', platform: '云看台', followers: 620, type: '青训赛事网红', glyph: '追', color: '#C06A1E', soft: '#FBEFE0', stance: 'hype', desc: '「追风少年足球」创始人。组织 U9—U12 孩子参加各国 U 系列青少年杯赛与国际青少年足球邀请赛，通过赛事报名、夏令营、内容传播与赞助运营；给孩子提供比赛和展示平台的同时，赛事曝光与商业活动也会占用部分系统训练时间；少数天赋突出的球员仍可能进入职业梯队。' },
    { id: 'inf_shanwa', name: '山娃青训日记', short: '山娃', platform: '云看台', followers: 86, type: '民间青训', glyph: '山', color: '#2F7D5B', soft: '#E7F1EB', stance: 'grassroots', desc: '扎根山区与县城的公益青训团队：以义务教练与少量赞助开展低龄训练，侧重基本功、文化课与团队合作，为基层孩子保留持续踢球的平台，并向职业梯队与校园足球推荐苗子。' },
    { id: 'inf_qingmiao', name: '青苗公益青训', short: '青苗', platform: '微光视频', followers: 72, type: '民间青训', glyph: '苗', color: '#3A7D5C', soft: '#E7F1EB', stance: 'grassroots', desc: '由退役基层教练发起的社区公益青训：低收费、重基本功与文化课，定期向职业俱乐部梯队推荐孩子，对青训人口与校园覆盖形成长期补充。' }
  ];
  if (D.INFLUENCERS) {
    EXTRA_INFLUENCERS.forEach(function (x) {
      if (!D.INFLUENCERS.some(function (y) { return y.id === x.id; })) D.INFLUENCERS.push(x);
    });
  }

  if (!D.YOUTH_HYPE) {
    D.YOUTH_HYPE = {
      brand: '追风少年足球', owner: '追风老李', company: '追风少年体育文化公司', influencerId: 'inf_zhuifeng',
      partnerSectors: ['ecommerce', 'private', 'tech'], partnerLimit: 3,
      init: { heat: 48, influence: 18, vanity: 16, trophies: 0, commercial: 0, kids: 32, proPlayers: 0 }
    };
  }
  if (!D.GRASSROOTS_YOUTH) {
    D.GRASSROOTS_YOUTH = {
      groups: [
        { id: 'shanwa', name: '山娃青训日记', platform: '云看台', influencerId: 'inf_shanwa', glyph: '山', region: '西南山区与县城', focus: '校园足球、公益青训、职业梯队推荐', model: '公益义务训练', localFaId: 'sc', clubName: '成都锦城', schoolName: '西南山区校园足球布点校', desc: '扎根山区与县城的公益青训团队：义务教练与少量社会捐赠支撑日常训练，重基本功、文化课与团队合作，为基层孩子保留持续踢球的平台，并向成都锦城等职业梯队与校园足球推荐苗子。' },
        { id: 'qingmiao', name: '青苗公益青训', platform: '微光视频', influencerId: 'inf_qingmiao', glyph: '苗', region: '城市社区与县域', focus: '社区公益、基本功训练、职业梯队推荐', model: '社区公益低收费', localFaId: 'hb', clubName: '武汉江城', schoolName: '社区与县域小学校园足球', desc: '由退役基层教练发起的社区公益青训：低收费、重基本功与文化课，与地方足协、武汉江城青训梯队和周边小学保持长期合作，定期向职业俱乐部梯队推荐孩子。' },
        { id: 'chengxiang', name: '城乡校园青训联盟', platform: '微光视频', glyph: '乡', region: '长三角县域与乡镇', focus: '校园足球、县区青训中心、教练支教', model: '地方足协 + 校园共建', localFaId: 'js', clubName: '江苏金陵', schoolName: '长三角县域校园足球联盟', desc: '由县域校园足球布点校、地方足协与江苏金陵青训梯队共同搭起的公益网络：退役教练定期下乡支教，把训练课、器材和比赛机会带进乡镇学校，也为俱乐部梯队保留基层选材通道。' },
        { id: 'lingnan', name: '岭南社区足球学堂', platform: '云看台', glyph: '岭', region: '珠三角社区与城中村', focus: '社区公益、技术基本功、校园联赛', model: '社区 + 俱乐部青训共建', localFaId: 'gd', clubName: '广州南粤', schoolName: '珠三角社区校园足球网络', desc: '依托社区球场与周边学校坚持低收费训练，与广东地方足协、广州南粤青训梯队合作举办公益周末联赛，重视脚下基本功与文化课，让城市社区的孩子也能持续踢球。' },
        { id: 'qilu', name: '齐鲁公益青训驿站', platform: '微光视频', glyph: '鲁', region: '山东县域与乡镇', focus: '基层教练互助、校园足球、梯队推荐', model: '地方足协 + 俱乐部梯队', localFaId: 'sd', clubName: '山东齐鲁', schoolName: '山东校园足球特色校联盟', desc: '由基层教练自发组织、地方足协提供场地协调的公益青训驿站：农闲与周末开课，重身体对抗中的基本功与团队纪律，与山东齐鲁、青岛海岬等俱乐部青训梯队保持球员推荐联系。' },
        { id: 'beifang', name: '北方基层教练互助社', platform: '云看台', glyph: '北', region: '东北与华北县市', focus: '基层教练培训、室内与雪地训练、梯队推荐', model: '地方足协 + 校园布点', localFaId: 'ln', clubName: '大连星湾', schoolName: '东北校园足球布点校', desc: '一群基层教练在东北与华北县市自发形成的互助网络：共享训练教案与室内场地，冬季坚持雪地体能和基本功训练，与大连星湾、长春北国青训梯队及当地校园足球布点校长期合作。' },
        { id: 'xibei', name: '西北少年足球之家', platform: '微光视频', glyph: '西', region: '西北县域与社区', focus: '公益训练、校园足球、基层教练培养', model: '地方足协 + 校园公益', localFaId: 'sx', clubName: '陕西长安', schoolName: '西北县域校园足球联盟', desc: '在西北县域坚持义务训练的草根团体：教练多为本地体育老师与返乡球员，地方足协提供少量器材与赛事名额，陕西长安等俱乐部会定期来看苗子；孩子们不追求奖杯，先把基本功和学业站稳。' },
        { id: 'bayu', name: '山城校园足球志愿团', platform: '微光视频', glyph: '渝', region: '成渝县域与山区', focus: '校园足球、公益训练营、女足启蒙', model: '校园 + 地方足协公益', localFaId: 'sc', clubName: '重庆山城', schoolName: '成渝校园足球联盟', desc: '由高校体育生与退役女足队员发起的志愿团队：利用周末与假期到成渝周边县域学校上公益足球课，兼顾女足启蒙与基础技术训练，与地方足协、重庆山城青训梯队和校园足球联盟保持联系。' }
      ],
      init: { offered: 0, kids: 120, coaches: 28, trust: 62 }
    };
  }

  /* ============================================================
   * 12.5 地方足协会员协会：按球风分化的地方派系
   *  传控、身体冲击、高位压迫等八种球风，各自的地方政策偏好与青训方式也不同。
   * ============================================================ */
  if (!D.LOCAL_FA_STYLES) {
    D.LOCAL_FA_STYLES = {
      possession: {
        label: '传控技术流',
        youthMethod: '技术打底：U9—U13 重球感、短传配合、位置轮换与小场地比赛，鼓励后场组织与耐心传导',
        policyFocus: ['low_age_tech', 'technical_style', 'coach_pipeline', 'dual_track', 'campus_football', 'pro_academy_system'],
        metricBias: { youthQuality: 0.035, coachQuality: 0.02 }
      },
      press: {
        label: '高位压迫流',
        youthMethod: '高压跑动：U11—U17 重体能、反抢、整体移动与高强度对抗，训练节奏快、要求全场压迫',
        policyFocus: ['youth_league', 'school_sports', 'elite_youth_plan', 'keep_kids_path', 'campus_football', 'campus_league_system'],
        metricBias: { youthStrength: 0.03, youthQuality: 0.025, coachQuality: 0.015 }
      },
      direct: {
        label: '身体冲击流',
        youthMethod: '身体与冲击：重对抗、头球、定位球、支点中锋与长传二点球，选材看重身高与力量',
        policyFocus: ['youth_scouting', 'elite_youth_plan', 'youth_league', 'coach_pipeline', 'club_governance', 'pro_academy_system'],
        metricBias: { youthStrength: 0.035, youthPop: 0.02 }
      },
      counter: {
        label: '防守反击流',
        youthMethod: '低位防反：重防线紧凑、盯人保护、速度型前锋与由守转攻，强调纪律与效率',
        policyFocus: ['youth_league', 'youth_scouting', 'youth_compensation', 'club_governance', 'youth_wellbeing', 'campus_league_system'],
        metricBias: { youthStrength: 0.03, youthQuality: 0.02 }
      },
      wings: {
        label: '边路速度流',
        youthMethod: '边路与速度：重边锋、边后卫套上、传中与边路二打一，选材偏好速度与一对一能力',
        policyFocus: ['youth_league', 'youth_scouting', 'elite_youth_plan', 'girls_youth', 'low_age_tech', 'campus_league_system'],
        metricBias: { youthPop: 0.03, youthQuality: 0.02 }
      },
      total: {
        label: '全攻全守流',
        youthMethod: '全攻全守：重多位置轮换、全能性与战术智商，鼓励孩子在不同位置理解比赛',
        policyFocus: ['technical_style', 'low_age_tech', 'dual_track', 'coach_pipeline', 'youth_league', 'campus_league_system'],
        metricBias: { youthQuality: 0.035, youthStrength: 0.02, balance: 0.015 }
      },
      vertical: {
        label: '垂直快攻流',
        youthMethod: '垂直快攻：重夺回球权后的纵向直插、快速传切与前场默契，训练强调转换速度',
        policyFocus: ['youth_league', 'elite_youth_plan', 'youth_scouting', 'keep_kids_path', 'technical_style', 'pro_academy_system'],
        metricBias: { youthStrength: 0.03, youthQuality: 0.02 }
      },
      catenaccio: {
        label: '链式防反流',
        youthMethod: '链式防守：重防线纪律、盯人保护、门将与中卫培养，强调零失球与阵型完整',
        policyFocus: ['coach_pipeline', 'youth_wellbeing', 'club_governance', 'youth_compensation', 'school_sports', 'pro_academy_system'],
        metricBias: { youthQuality: 0.03, youthPop: 0.015 }
      }
    };
  }
  if (!D.LOCAL_FAS) {
    D.LOCAL_FAS = [
      { id: 'sh', name: '上海足协', short: '沪', region: '华东', style: 'possession', styleLabel: '海派传控', weight: 3, initialRelation: 50, baseRelation: 42, desc: '重视脚下技术与位置配合的地方足协，城市联赛与青训推崇传控体系，对技术流、低龄培养与教练培养政策响应积极。' },
      { id: 'gd', name: '广东足协', short: '粤', region: '华南', style: 'wings', styleLabel: '南派边路', weight: 3, initialRelation: 48, baseRelation: 41, desc: '南派技术速度传统深厚，重视边路突破、传中与一对一能力，地方青训偏好速度型边锋与边后卫。' },
      { id: 'sd', name: '山东足协', short: '鲁', region: '华北', style: 'direct', styleLabel: '身体冲击', weight: 3, initialRelation: 46, baseRelation: 40, desc: '崇尚身体对抗与长传冲吊，重视头球、定位球与支点中锋，青训选材看重身高、力量与意志品质。' },
      { id: 'ln', name: '辽宁足协', short: '辽', region: '东北', style: 'press', styleLabel: '高位压迫', weight: 3, initialRelation: 46, baseRelation: 40, desc: '东北足球传统硬朗，强调跑动、拼抢与全场压迫，地方梯队训练强度大、对抗节奏快。' },
      { id: 'hb', name: '湖北足协', short: '鄂', region: '华中', style: 'counter', styleLabel: '防守反击', weight: 2, initialRelation: 46, baseRelation: 40, desc: '重视防守纪律与快速反击，地方青训偏好速度型前锋和紧凑防线，主打高效转换。' },
      { id: 'zj', name: '浙江足协', short: '浙', region: '华东', style: 'vertical', styleLabel: '垂直快攻', weight: 2, initialRelation: 46, baseRelation: 40, desc: '近年地方青训强调快速传切与纵向推进，重视转换速度与前场默契，愿意尝试新的训练方法。' },
      { id: 'js', name: '江苏足协', short: '苏', region: '华东', style: 'possession', styleLabel: '体系传控', weight: 2, initialRelation: 48, baseRelation: 41, desc: '地方青训体系完整，重视传控、位置轮换与教练培养，对校园与精英青训衔接政策配合度较高。' },
      { id: 'sc', name: '四川足协', short: '川', region: '西南', style: 'total', styleLabel: '全攻全守', weight: 2, initialRelation: 45, baseRelation: 39, desc: '地方足球氛围活跃，推崇全攻全守与多位置轮换，青训鼓励孩子全面发展、灵活换位。' },
      { id: 'bj', name: '北京足协', short: '京', region: '华北', style: 'press', styleLabel: '高压跑动', weight: 2, initialRelation: 47, baseRelation: 41, desc: '资源集中、赛事平台多，重视高位压迫与整体跑动，对精英青训和青少年联赛政策有较强诉求。' },
      { id: 'sx', name: '陕西足协', short: '陕', region: '西北', style: 'catenaccio', styleLabel: '链式防守', weight: 2, initialRelation: 44, baseRelation: 38, desc: '地方足球以防守纪律见长，重视中卫、门将与整体阵型保护，青训强调执行力与团队防守。' },
      { id: 'xj', name: '新疆足协', short: '疆', region: '西北', style: 'direct', styleLabel: '身体冲击', weight: 1, initialRelation: 44, baseRelation: 38, desc: '球员身体条件出众、冲击力强，地方青训重视对抗与跑动，希望获得更多全国赛事与教练资源。' },
      { id: 'yb', name: '延边足协', short: '延', region: '东北', style: 'press', styleLabel: '跑动压迫', weight: 1, initialRelation: 45, baseRelation: 39, desc: '基层足球传统扎实，以跑动、纪律与整体压迫见长，青训选材注重态度、体能与团队执行。' }
    ];
  }

  if (D.ACTIONS) {
    D.ACTIONS.youth_hype_local_dialogue = {
      id: 'youth_hype_local_dialogue', name: '民间青训与地方足协对话会', ap: 1, cost: 0.8, section: 'youth', glyph: '谈',
      desc: '由足协牵头，邀请地方足协会员协会与「追风少年足球」等民间商业青训机构面对面沟通：围绕青训选材、赛事安排、未成年球员保护与人才输送交流意见，建立常态化沟通机制。可改善民间商业青训与地方足协的关系，缩短合作观察期，并小幅提升各地方足协关系。',
      effects: { local: 0.6, grassroots: 0.4, youthQuality: 0.2, mediaSelf: 0.15, balance: 0.2 }, special: 'youth_hype', maxPerQuarter: 1
    };
    D.ACTIONS.youth_hype_cooperate = {
      id: 'youth_hype_cooperate', name: '与民间商业青训合作共建', ap: 1, cost: 1.2, section: 'youth', glyph: '合',
      desc: '在追风少年稳定向职业联赛输送球员后，官方青训与其建立合作共建：提供教练培训、文化教育与选材通道，承认其商业赛事与青训营的补充作用。这不是对民间商业青训的简单否定，但地方足协对青训主导权与人才归属有所顾虑，短期内关系会趋于谨慎与观望。',
      effects: { youthQuality: 0.2, commercial: 0.15, mediaSelf: 0.1, local: -0.8 }, special: 'youth_hype', maxPerQuarter: 1
    };
    // 地方足协专属行动：沟通与走访，关系是各项改革落地的润滑剂
    D.ACTIONS.local_fa_consult = {
      id: 'local_fa_consult', name: '召开地方足协联席会议', ap: 1, cost: 0.6, section: 'local', glyph: '联',
      desc: '把各地方足协请到足协开会，听取各地球风、青训与赛事诉求，协调政策落地中的场地、注册与审批问题；直接改善地方足协关系。',
      effects: { political: 0.5, local: 0.8, mediaOfficial: 0.25, mediaSelf: 0.2 }, special: 'local_fa', maxPerQuarter: 1
    };
    D.ACTIONS.local_fa_tour = {
      id: 'local_fa_tour', name: '走访地方足协与青训基地', ap: 1, cost: 0.9, section: 'local', glyph: '访',
      desc: '到重点地方足协与基层青训基地调研，现场了解各地球风、教练与场地困难，向基层释放足协重视地方合作的信号。',
      effects: { local: 0.6, grassroots: 0.6, youthQuality: 0.25, campusCoverage: 0.35 }, special: 'local_fa', maxPerQuarter: 1
    };
    D.ACTIONS.local_fa_grant = {
      id: 'local_fa_grant', name: '地方青训与全运会专项拨款', ap: 1, cost: 1.5, section: 'local', glyph: '拨',
      desc: '向各地方足协下拨青训与全运会备战专项经费，支持本地梯队、教练团队与赛事组织；拨款力度会直接计入下届全运会足球赛表现，并改善地方足协关系。',
      effects: { local: 0.6, grassroots: 0.4, youthQuality: 0.2, campusCoverage: 0.25 }, special: 'local_fa', maxPerQuarter: 1
    };
    // 兼容旧字段：无论是否已存在，都把文案更新为「青训赛事与传播规范指引」，不再提少儿直播带货
    D.ACTIONS.youth_hype_regulate = {
      id: 'youth_hype_regulate', name: '青训赛事与传播规范指引', ap: 1, cost: 0.5, section: 'youth', glyph: '规', special: 'youth_hype',
      desc: '与「追风少年足球」等青训赛事及内容机构开展沟通：赛事、收费与商业活动备案，规范未成年人曝光与国际青少年赛事安排，保障文化课与系统训练时间；同时支持基层民间青训机构发展。',
      effects: { youthQuality: 0.5, integrity: 0.8, mediaOfficial: 0.6, grassroots: 1.5, edu: 1, mediaSelf: -0.3, capital: -0.5 },
      news: { source: 'official', title: '足协发布青训赛事与传播规范指引：赛事收费、未成年人曝光与国际青少年赛事纳入备案', summary: '足协要求相关机构提交赛事、收费与商业活动清单，规范未成年人曝光与国际青少年赛事安排，保障文化课与系统训练时间；同时鼓励山娃青训日记、青苗公益青训等基层民间青训机构发展。', tone: 'pos', tag: '青训' }
    };
    /* ---------- 青训资源建设（无硬上限，越多越好；每阶段按数量付维护费） ---------- */
    D.ACTIONS.youth_build_base = {
      id: 'youth_build_base', name: '新建青训基地', ap: 1, cost: 0, section: 'youth', glyph: '基',
      desc: '建设一座新的青训基地（可反复建设、没有硬上限）：青训基地 +1，每阶段新增维护费 0.1 亿。建设费随自建数量递增（首座 1.5 亿，每多建一座 +10%）；数量越多青训资源富余加成越高，但后续每阶段都要持续维护，建得越多支出越高。',
      effects: {}, special: 'youth_resource', maxPerQuarter: 1
    };
    D.ACTIONS.youth_build_stadium = {
      id: 'youth_build_stadium', name: '新建 / 改造青训体育场', ap: 1, cost: 0, section: 'youth', glyph: '场',
      desc: '新建或改造一处青训体育场/训练场地（可反复建设、没有硬上限）：体育场/场地 +1，每阶段新增维护费 0.05 亿。建设费随自建数量递增（首处 0.8 亿，每多建一处 +10%）；草皮、灯光、水电与维修都会持续计入支出。',
      effects: {}, special: 'youth_resource', maxPerQuarter: 1
    };
    D.ACTIONS.youth_expand_coaches = {
      id: 'youth_expand_coaches', name: '扩充青训教练队伍', ap: 1, cost: 0, section: 'youth', glyph: '教',
      desc: '面向退役球员、体育教师与社会教练招聘并培训一批青训教练（可反复招聘、没有硬上限）：在册青训教练 +2,000 人，每阶段新增维护费约 0.1 亿。招聘培训费随自聘批次递增（首批 0.8 亿，每多一批 +10%）；在册教练越多，每阶段维护费越高。',
      effects: {}, special: 'youth_resource', maxPerQuarter: 1
    };
  }

  const _yhClamp = function (v) { return Math.max(0, Math.min(100, Math.round(v * 10) / 10)); };
  const _yhEnsure = function (s) {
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
    if (!Array.isArray(yh.partners)) yh.partners = [];
    if (!Array.isArray(yh.history)) yh.history = [];
    if (typeof yh.regulatedUntil !== 'number') yh.regulatedUntil = -1;
    if (typeof yh.lowAgeBacked !== 'boolean') yh.lowAgeBacked = false;
    if (typeof yh.endorsed !== 'boolean') yh.endorsed = false;
    if (typeof yh.lastPartnerTurn !== 'number') yh.lastPartnerTurn = -99;
    if (typeof yh.lastAllianceTurn !== 'number') yh.lastAllianceTurn = -99;
    return yh;
  };
  const _yhPartnerNames = function (s) {
    const yh = _yhEnsure(s);
    return (yh.partners || []).map(function (id) {
      const e = (D.ENTERPRISES || []).filter(function (x) { return x.id === id; })[0];
      return e ? e.name : id;
    });
  };
  const _yhTunePartners = function (s, relDelta, willDelta) {
    const yh = _yhEnsure(s);
    if (!s.enterprises || !s.enterprises.items) return;
    (yh.partners || []).forEach(function (id) {
      const it = s.enterprises.items[id];
      if (!it) return;
      if (relDelta) it.relation = _yhClamp((it.relation || 50) + relDelta);
      if (willDelta) it.willing = Math.max(8, Math.min(96, (it.willing || 50) + willDelta));
    });
  };

  // 事件一：追风少年想要“官方背书”，附带商业合作与放宽监管的诉求
  if (!D.EVENTS.some(function (e) { return e.id === 'youth_hype_endorse'; })) {
    D.EVENTS.push({
      id: 'youth_hype_endorse', title: '「追风少年足球」申请成为青少年足球发展合作伙伴', source: '青少年足球与青训圈', category: '青训', glyph: '追', cooldown: 6, weight: 1.9,
      when: function (s) {
        const yh = s.youthHype;
        if (!yh || yh.endorsed) return false;
        if ((s.turn || 0) < 2) return false;
        if ((s.turn || 0) < (yh.regulatedUntil || -1)) return false;
        return (yh.heat || 0) >= 42;
      },
      intro: function (s) {
        const names = _yhPartnerNames(s);
        return '「追风少年足球」近年来组织 U9—U12 孩子参加各国 U 系列青少年杯赛与国际青少年足球邀请赛，也办了不少面向基层孩子的公益训练营与夏令营。创始人「追风老李」表示，希望把这些年积累的国际交流渠道、赛事组织经验与青训内容资源拿出来，和中国足协一起把青少年足球做扎实。\n\n' + (names.length ? '与其长期合作的' + names.join('、') + '等企业也愿意提供支持。' : '几家关注青少年体育的企业也表达了合作意愿。') + '现在，对方正式申请成为「青少年足球发展合作伙伴」，希望足协在赛事指导、教练交流与青少年国际交流上给予支持，也愿意为国字号梯队提供海外拉练与比赛资源。\n\n对方同时提出：希望青训赛事的组织方式能更有弹性一些，给社会力量更多参与国际交流与举办比赛的空间。';
      },
      choices: [
        {
          label: '授予「青少年足球发展合作伙伴」称号，共同推动青少年国际交流', detail: '把社会力量组织国际比赛与公益青训的积极性用起来。',
          effects: function (s) {
            const yh = _yhEnsure(s);
            yh.endorsed = true; yh.heat = _yhClamp(yh.heat + 8); yh.influence = _yhClamp(yh.influence + 12); yh.vanity = _yhClamp(yh.vanity + 8);
            _yhTunePartners(s, 3, 2);
            return { funds: 1.5, commercial: 1.1, fanTrust: 0.5, mediaSelf: 0.4, capital: 1.5, media: 1, youthQuality: -0.6 };
          },
          news: function (s) { return { source: 'pro', title: '足协与「追风少年足球」签署青少年足球发展合作框架', summary: '双方将在国际青少年邀请赛、基层教练交流与青训公益项目上开展合作。追风少年将为足协青训项目提供公益支持与海外交流资源，足协也将对其赛事与青训工作给予指导。', tone: 'pos', tag: '青训' }; },
          outcome: '合作协议落地后，追风少年组织的国际青少年赛事与交流活动多了起来，足协的青训项目也多了一份社会支持；如何在比赛机会、内容传播与系统训练之间保持平衡，仍需长期观察。少数天赋突出的孩子，依然可能凭借扎实底子进入职业梯队。'
        },
        {
          label: '纳入备案指导，支持其规范开展青训与赛事', detail: '社会力量可以支持，但青少年赛事要规范透明。',
          effects: function (s) {
            const yh = _yhEnsure(s);
            yh.regulatedUntil = (s.turn || 0) + 4; yh.heat = _yhClamp(yh.heat - 5); yh.influence = _yhClamp(yh.influence - 6); yh.vanity = _yhClamp(yh.vanity - 4);
            return { integrity: 1.1, youthQuality: 0.6, grassroots: 2, edu: 1.5, mediaSelf: -0.5, capital: -0.8, media: -0.5 };
          },
          news: function (s) { return { source: 'official', title: '足协将「追风少年足球」纳入青训赛事备案指导', summary: '足协要求相关机构提交赛事、收费与商业活动备案材料，规范未成年球员保护与赛事组织，同时支持其开展面向基层的公益训练营与国际交流。', tone: 'pos', tag: '青训' }; },
          outcome: '追风老李在视频里表达了些许不解，但也表示愿意配合准备备案材料。训练场上，系统训练与文化课的时间重新被重视起来；家长们也开始更理性地看待各类国际青少年邀请赛。'
        },
        {
          label: '暂不表态，保持观察', detail: '先看看对方的后续动作，不急着给名分。',
          effects: function (s) { const yh = _yhEnsure(s); yh.heat = _yhClamp(yh.heat + 2); yh.influence = _yhClamp(yh.influence + 3); return { mediaSelf: 0.15, commercial: 0.15 }; },
          news: function (s) { return { source: 'self', title: '足协暂未回应「追风少年」合作申请，青训圈看法不一', summary: '支持者认为应鼓励社会力量办赛，也有人希望先观察其青训与赛事规范情况。追风少年继续开展赛事、公益训练营与内容传播。', tone: 'neu', tag: '青训' }; },
          outcome: '没有明确答复，追风少年继续办赛、做公益训练营与内容传播，并继续寻找与足协对话的机会。'
        }
      ]
    });
  }

  // 事件二：追风少年联合利益相关企业，向足协改革施压
  if (!D.EVENTS.some(function (e) { return e.id === 'youth_hype_alliance'; })) {
    D.EVENTS.push({
      id: 'youth_hype_alliance', title: '追风少年与合作企业提出青训赛事发展建议', source: '青少年足球与产业观察', category: '青训', glyph: '盟', cooldown: 6, weight: 1.8,
      when: function (s) {
        const yh = s.youthHype;
        if (!yh) return false;
        if ((s.turn || 0) < 3) return false;
        if (yh.lowAgeBacked) return false;
        if (!Array.isArray(yh.partners) || !yh.partners.length) return false;
        return (yh.heat || 0) >= 46;
      },
      intro: function (s) {
        const names = _yhPartnerNames(s);
        return (names.length ? names.join('、') : '多家关注青少年体育的企业') + '和「追风少年足球」联合举办了一场青少年足球发展交流会：展示近年来参加各国 U 系列青少年杯赛与国际青少年邀请赛的经历，并宣布将继续投入青少年赛事、青训装备与基层教练培训。\n\n会上，企业代表和「追风老李」提出，希望足协在青少年赛事组织、教练交流与商业合作上给予更多指导和支持，简化不必要的流程，让社会力量更有积极性；他们表示愿意配合足协的整体规划，也希望能有更畅通的沟通渠道。\n\n执委会里有人赞成借助社会资源，也有人提醒：青少年赛事最终要服务于孩子的成长，训练、文化课与赛事安排需要统筹好。';
      },
      choices: [
        {
          label: '支持社会力量参与青训赛事，设立服务与沟通窗口', detail: '企业愿意投青训是好事，先把服务和沟通做起来。',
          effects: function (s) {
            const yh = _yhEnsure(s);
            yh.influence = _yhClamp(yh.influence + 8); yh.heat = _yhClamp(yh.heat + 4); yh.vanity = _yhClamp(yh.vanity + 5); yh.lastAllianceTurn = s.turn || 0;
            _yhTunePartners(s, 4, 3);
            return { funds: 1.2, commercial: 1.0, fanTrust: 0.4, capital: 1.5, local: 0.5, youthQuality: -0.8, integrity: -0.4 };
          },
          news: function (s) { return { source: 'pro', title: '足协设立社会力量青训赛事服务窗口：支持社会机构参与青少年足球', summary: '服务窗口将为社会机构参与青少年国际交流与赛事组织提供备案指导、场地协调与沟通服务，鼓励企业投入少儿赛事与基层教练培训。追风少年与合作企业表示将配合足协规划推动项目落地。', tone: 'pos', tag: '青训' }; },
          outcome: '合作项目陆续启动，社会力量的积极性明显提高；不过如何在赛事数量、内容曝光与孩子的系统训练之间找到平衡，仍需基层教练和家长共同把关。'
        },
        {
          label: '坚持规范备案与未成年人保护，公开赛事与商业活动指引', detail: '支持社会力量办赛，但青少年赛事必须有边界。',
          effects: function (s) {
            const yh = _yhEnsure(s);
            yh.regulatedUntil = (s.turn || 0) + 4; yh.influence = _yhClamp(yh.influence - 7); yh.heat = _yhClamp(yh.heat - 4); yh.vanity = _yhClamp(yh.vanity - 3); yh.lastAllianceTurn = s.turn || 0;
            _yhTunePartners(s, -3, -2);
            return { integrity: 1.2, youthQuality: 0.8, grassroots: 2, edu: 1.5, capital: -1.5, mediaSelf: -0.5 };
          },
          news: function (s) { return { source: 'official', title: '足协明确青训赛事备案与未成年人保护要求', summary: '足协发布青训赛事、收费与商业活动指引：青少年赛事须公开透明、备案审查，保障未成年球员的训练、学业与身心健康；同时支持社会力量在规范框架内参与青少年足球。', tone: 'neu', tag: '青训' }; },
          outcome: '部分合作企业开始观望，追风老李也在视频里表达不满。但基层教练和家长普遍认可规范的方向：孩子们可以参加比赛，但更需要稳定的训练、文化课与成长空间。'
        },
        {
          label: '只谈训练与赛事合作，训练归训练、商业归商业', detail: '可以合作，但孩子的训练和比赛要分开。',
          effects: function (s) {
            const yh = _yhEnsure(s);
            yh.influence = _yhClamp(yh.influence + 2); yh.vanity = _yhClamp(yh.vanity + 2); yh.lastAllianceTurn = s.turn || 0;
            _yhTunePartners(s, 1, 0);
            return { commercial: 0.5, mediaSelf: 0.2, integrity: 0.3, youthQuality: 0.2, capital: 0.5 };
          },
          news: function (s) { return { source: 'pro', title: '足协与青训机构达成“训练与商业分离”共识', summary: '双方约定：商业活动不得占用文化课与系统训练时间，青少年赛事须保障未成年球员权益；追风少年与合作企业表示将按共识调整赛事与活动安排。', tone: 'neu', tag: '青训' }; },
          outcome: '双方签下了共识文本，边界还需要长期执行与监督。追风少年开始减少赛事期间的商业安排，把更多时间留给孩子的基本功和文化课。'
        }
      ]
    });
  }

  // 事件三：自媒体把孩子吹成“神童”之后——虚荣、自律与心态风波
  if (!D.EVENTS.some(function (e) { return e.id === 'youth_hype_scandal'; })) {
    D.EVENTS.push({
      id: 'youth_hype_scandal', title: '追风少年小球员受到关注：如何平衡比赛、曝光与系统训练？', source: '家长与青训教练反馈', category: '青训', glyph: '衡', cooldown: 6, weight: 1.7,
      when: function (s) {
        const yh = s.youthHype;
        if (!yh) return false;
        if ((s.turn || 0) < 2) return false;
        if ((yh.vanity || 0) < 40) return false;
        return (yh.trophies || 0) >= 2 || yh.endorsed || (yh.heat || 0) >= 60;
      },
      intro: function (s) {
        const yh = _yhEnsure(s);
        return '一组关于追风少年几名 U10—U12 孩子的视频在家长群和社交平台上传开：视频剪辑了孩子们参加国际青少年邀请赛的片段与奖杯，也有一些账号把孩子称为“未来之星”，引来大量关注。\n\n随之而来的，是家长和教练对训练节奏的讨论：有孩子开始更在意粉丝数和称号，觉得基础训练枯燥；也有教练担心，过多的比赛与曝光会影响文化课和基本功积累。不过，也有教练指出，其中一两个天赋突出的孩子底子很好，只要引导得当，未来仍可能进入职业梯队。目前追风少年累计已获得 ' + (yh.trophies || 0) + ' 座国际青少年赛事奖杯，赛事与商业收入约 ' + (Math.round((yh.commercial || 0) * 10) / 10) + ' 亿元。\n\n大家都在看足协会怎么引导。';
      },
      choices: [
        {
          label: '加强未成年球员保护，安排心理与基础训练辅导', detail: '先保护孩子，比赛与关注都要服务于成长。',
          effects: function (s) {
            const yh = _yhEnsure(s);
            yh.regulatedUntil = (s.turn || 0) + 4; yh.vanity = _yhClamp(yh.vanity - 8); yh.influence = _yhClamp(yh.influence - 4); yh.heat = _yhClamp(yh.heat - 3);
            return { youthQuality: 0.6, integrity: 0.5, mediaSelf: 0.4, fanTrust: 0.4, commercial: -0.4, edu: 1 };
          },
          news: function (s) { return { source: 'official', title: '足协发布未成年球员保护提示：合理安排赛事、学习与训练', summary: '足协要求青训机构合理安排青少年赛事、学习与训练，为受到关注的少儿球员提供心理与基础训练辅导，并提醒家长理性看待国际青少年邀请赛与网络关注。', tone: 'pos', tag: '青训' }; },
          outcome: '相关机构调整了训练与活动安排，孩子们逐渐把重心放回课堂和基础训练。追风老李表示会配合改进；也有家长开始更理性地看待国际青少年邀请赛与网络关注。少数天赋突出的孩子，仍可能靠扎实训练进入职业梯队。'
        },
        {
          label: '鼓励继续参与赛事与交流，同时提醒平衡训练与曝光', detail: '比赛机会难得，但要守住训练与学业的底线。',
          effects: function (s) { const yh = _yhEnsure(s); yh.vanity = _yhClamp(yh.vanity + 8); yh.heat = _yhClamp(yh.heat + 6); yh.commercial = Math.round(((yh.commercial || 0) + 0.5) * 10) / 10; return { commercial: 0.7, mediaSelf: 0.3, fanTrust: -0.4, youthQuality: -0.6 }; },
          news: function (s) { return { source: 'self', title: '足协肯定追风少年为孩子提供国际比赛机会，提醒平衡训练与曝光', summary: '足协表示支持社会力量为孩子提供国际青少年赛事与交流机会，同时提醒相关机构合理安排训练、文化课与内容传播，保障少儿球员健康成长。', tone: 'neu', tag: '青训' }; },
          outcome: '追风少年继续参加国际青少年赛事，也增加了基础训练与文化课安排；如何在展示机会和系统训练之间保持平衡，仍是这支年轻团队要长期面对的课题。'
        },
        {
          label: '低调关注，让机构与家长自行沟通', detail: '不急着公开表态，先看后续调整。',
          effects: function (s) { const yh = _yhEnsure(s); yh.vanity = _yhClamp(yh.vanity + 3); return { mediaSelf: -0.4, fanTrust: -0.3 }; },
          news: function (s) { return { source: 'self', title: '足协暂未就追风少年小球员受关注一事表态，讨论仍在继续', summary: '有家长希望足协出台更明确的未成年球员保护指引，也有人认为应尊重机构与家庭的沟通空间。相关讨论在青训圈持续。', tone: 'neu', tag: '青训' }; },
          outcome: '风波很快被新的赛事消息盖过，但比赛、曝光与训练如何平衡，依然是许多青训机构和家长绕不开的问题。'
        }
      ]
    });
  }

  /* 地方足协事件：关系走低时，各地足协会在联席会上集中提出资源与话语权诉求 */
  const _lfState = function (s) {
    if (!s.localFAs) s.localFAs = { items: {}, history: [], lastAttentionTurn: -99, lastReport: null };
    if (!s.localFAs.items) s.localFAs.items = {};
    (D.LOCAL_FAS || []).forEach(function (def) {
      let it = s.localFAs.items[def.id];
      if (!it) it = s.localFAs.items[def.id] = { relation: def.initialRelation, pilot: false, lastPilotTurn: -99 };
      if (typeof it.relation !== 'number') it.relation = def.initialRelation;
      if (typeof it.pilot !== 'boolean') it.pilot = false;
    });
    return s.localFAs;
  };
  const _lfAdjustAll = function (s, delta, lowestDelta) {
    const lf = _lfState(s);
    const ids = Object.keys(lf.items);
    let minRel = 101, minId = null;
    ids.forEach(function (id) { if (lf.items[id].relation < minRel) { minRel = lf.items[id].relation; minId = id; } });
    ids.forEach(function (id) { lf.items[id].relation = Math.max(0, Math.min(100, Math.round((lf.items[id].relation + delta) * 10) / 10)); });
    if (minId && lowestDelta) lf.items[minId].relation = Math.max(0, Math.min(100, Math.round((lf.items[minId].relation + lowestDelta) * 10) / 10));
  };
  if (!D.EVENTS.some(function (e) { return e.id === 'local_fa_demand'; })) {
    D.EVENTS.push({
      id: 'local_fa_demand', title: '地方足协联席会议：要场地、要经费、要话语权', source: '地方足协与会员协会', category: '治理', glyph: '地', cooldown: 5, weight: 1.9,
      when: function (s) {
        if ((s.turn || 0) < 2) return false;
        const lf = _lfState(s);
        const vals = Object.keys(lf.items).map(function (k) { return lf.items[k].relation; });
        if (!vals.length) return false;
        const avg = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
        return avg < 43 || vals.some(function (v) { return v < 34; });
      },
      intro: function (s) {
        const lf = _lfState(s);
        const lowNames = (D.LOCAL_FAS || []).filter(function (def) { return lf.items[def.id] && lf.items[def.id].relation < 45; }).slice(0, 4).map(function (def) { return def.name; });
        return '足协召集地方足协联席会议，会场气氛并不轻松。' + (lowNames.length ? lowNames.join('、') : '多家地方足协') + '的负责人轮番发言：有的说青训基地周末排不上、场地被挤占，有的说基层教练编制和待遇迟迟落不了地，还有的抱怨赛事审批与政策制定都在上面，“我们只是签字背锅”。\n\n不同球风的地方足协关注点也不一样：传控流的地方足协希望低龄培养与技术路线更稳定；身体冲击流的地方足协希望选材别只看脚下、要给对抗型孩子机会；高位压迫流的地方足协则催着增加青少年比赛与跑动训练。大家没有明说，但话里话外都透着同一个意思：如果足协总是绕过地方直接发文件，地方在执行时也只能“慢半拍”。';
      },
      choices: [
        {
          label: '召开联席会议并下放部分青训、赛事权限，给地方更多支持', detail: '把地方足协当成改革伙伴，而不是传声筒。',
          effects: function (s) {
            _lfAdjustAll(s, 4, 6);
            return { funds: -0.6, local: 1.4, political: 0.3, grassroots: 0.6, mediaOfficial: 0.2, youthQuality: 0.2 };
          },
          news: function (s) { return { source: 'official', title: '足协召开地方足协联席会议：下放部分青训与赛事权限', summary: '会议决定把部分青少年赛事组织、教练培训与社区足球事务交给地方足协承办，并设立地方诉求反馈渠道；各地足协表示愿意配合把政策落到县区与校园。', tone: 'pos', tag: '治理' }; },
          outcome: '会后，各地足协的负责人在群里陆续回话：场地协调、赛程编排和教练培训开始有人主动对接。地方还是那些地方，但足协发下去的文件，终于不再只是“已读”。'
        },
        {
          label: '依托球风相近的地方足协开展改革试点，给予资金与政策倾斜', detail: '让理念接近的地方先走一步，用试点带动其他地方。',
          effects: function (s) {
            const lf = _lfState(s);
            const sorted = Object.keys(lf.items).sort(function (a, b) { return lf.items[b].relation - lf.items[a].relation; });
            sorted.slice(0, 2).forEach(function (id) { lf.items[id].pilot = true; lf.items[id].relation = Math.min(100, Math.round((lf.items[id].relation + 6) * 10) / 10); });
            sorted.slice(2).forEach(function (id) { lf.items[id].relation = Math.min(100, Math.round((lf.items[id].relation + 1) * 10) / 10); });
            return { funds: -0.8, local: 1.0, youthQuality: 0.25, mediaOfficial: 0.15, political: 0.1 };
          },
          news: function (s) {
            const lf = _lfState(s);
            const names = (D.LOCAL_FAS || []).filter(function (def) { return lf.items[def.id] && lf.items[def.id].pilot; }).map(function (def) { return def.name; });
            return { source: 'official', title: '足协启动地方足协改革试点：' + (names.join('、') || '首批地方足协') + '获资金与政策倾斜', summary: '首批试点地方足协将结合本地球风开展青训与赛事改革，足协给予专项资金与政策支持；试点地区的做法将为其他会员协会提供参考。', tone: 'pos', tag: '治理' };
          },
          outcome: '试点名单公布后，入选的地方足协立刻开始排课、约赛、请教练。其他没有入选的地方嘴上不说，私下也来打听下一批什么时候开放——资源在哪里，注意力就在哪里。'
        },
        {
          label: '先集中力量抓国家队与顶层改革，地方诉求暂缓回应', detail: '足协精力有限，先把顶层设计做好。',
          effects: function (s) { _lfAdjustAll(s, -2, -4); return { political: 0.5, mediaOfficial: 0.2, seniorStrength: 0.1 }; },
          news: function (s) { return { source: 'pro', title: '地方足协联席会议无果而终：多地协会抱怨“只见文件不见人”', summary: '会议未就场地、经费与权限下放形成具体方案，部分地方足协负责人表示“回去只能按老办法慢慢来”，外界担忧改革在基层落地打折扣。', tone: 'neg', tag: '治理' }; },
          outcome: '会散了，文件照发。只是接下来的日子里，一些地方的场地协调、青少年赛事与青训输送开始变慢——文件上的“各会员协会配合执行”，在基层变成了一句不太好用的客套话。'
        }
      ]
    });
  }

  /* ============================================================
   * 13. 国家队征召与俱乐部放人平衡（保国家队 ↔ 保联赛俱乐部/海外）
   *  5 档可随时调整；与国家队、技术路线、联赛治理、转会、留洋、
   *  青少年联赛政策联动，由玩家自己找合适的“度”。
   * ============================================================ */
  if (!D.NATIONAL_RELEASE_TILTS) {
    D.NATIONAL_RELEASE_TILTS = [
      { value: -2, label: '强保联赛俱乐部（含海外）', short: '联赛优先·强', side: 'club', brief: '国家队只利用国际窗口短聚，U 系列尽量不抽调俱乐部与海外梯队主力', desc: '联赛、俱乐部与留洋球员的赛季完整性优先：国家队只在国际比赛窗口短时间集中，U 系列尽量不抽调俱乐部与海外梯队主力。国家队集训与默契会受影响，但俱乐部与海外球队的赛程、球员成长更稳定。' },
      { value: -1, label: '略偏联赛与俱乐部', short: '略偏联赛', side: 'club', brief: '只征召核心球员、缩短集训，俱乐部有更大协商空间', desc: '原则上不打断俱乐部与海外球队节奏，只在大赛窗口征召核心球员；国家队集训时间偏短，拒放与提前召回的情况更多，但联赛与留洋球员负担较轻。' },
      { value: 0, label: '均衡协商', short: '均衡', side: 'balance', brief: '按国际比赛窗口征召，俱乐部有合理拒绝与协商空间', desc: '按国际比赛窗口征召，俱乐部有合理拒绝与协商空间；国家队与俱乐部各让一步，既保持基本集训，也尽量不打断联赛与留洋节奏。' },
      { value: 1, label: '略偏国家队（含 U 系列）', short: '略偏国家队', side: 'national', brief: '国家队与 U 系列优先集训，俱乐部需较多配合', desc: '国家队与 U 系列优先获得集训与放人支持，俱乐部需配合放人；国家队备战更充分、战力更强，但联赛、俱乐部与海外球员会承担一定疲劳和磨合成本。' },
      { value: 2, label: '强保国家队（含 U 系列）', short: '国家队优先·强', side: 'national', brief: '大赛前长期集训、俱乐部必须放人，U 系列也优先抽调最佳', desc: '大赛前长期集训、俱乐部必须放人，U 系列也优先抽调最佳球员；国家队备战最充分、战绩上限更高，但联赛、俱乐部与海外球队承压最大，需要高等级联赛、留洋与国家队保障政策来缓冲。' }
    ];
  }

  /* ============================================================
   * 14. 青训政策细分：职业青训 / 体育教育
   *  结合英格兰、西班牙、法国、阿根廷/巴西的低龄培养经验，新增
   *  「青训希望方策」「青苗成长方策」两项政策，并把原有
   *  青训与体教政策拆入两个板块。
   * ============================================================ */
  if (D.DOMAINS && !D.DOMAINS.pro_youth) {
    D.DOMAINS.pro_youth = { id: 'pro_youth', name: '职业青训', glyph: '训', color: '#A8651E', soft: '#F5EADF', desc: '俱乐部梯队、教练培养、低龄技术、精英学院、青少年联赛与留洋出口——把天赋练成职业球员。' };
    D.DOMAINS.sports_edu = { id: 'sports_edu', name: '体育教育', glyph: '教', color: '#2F6F8F', soft: '#E4F0F5', desc: '校园足球、师资场地、女足青训、心理保护与12岁不断档——把足球放回操场，把基数留在体系里。' };
  }
  if (D.POLICIES) {
    const PRO_YOUTH_IDS = ['dual_track', 'coach_pipeline', 'study_abroad', 'youth_league', 'youth_compensation', 'youth_scouting', 'elite_youth_plan', 'low_age_tech'];
    const SPORTS_EDU_IDS = ['campus_football', 'school_sports', 'youth_wellbeing', 'girls_youth', 'keep_kids_path'];
    D.POLICIES.forEach(function (p) {
      if (PRO_YOUTH_IDS.indexOf(p.id) >= 0) p.domain = 'pro_youth';
      else if (SPORTS_EDU_IDS.indexOf(p.id) >= 0) p.domain = 'sports_edu';
    });
    const EXTRA_YOUTH_POLICIES = [
      {
        id: 'low_age_tech', domain: 'pro_youth', glyph: '望', name: '青训希望方策',
        refs: ['英格兰 EPPP：U11 以下不排比分', '西班牙：U13 前不固定位置、小场地与抢圈', '法国：80% 训练在对抗与比赛情境中', '阿根廷/巴西：街头创造力与鼓励尝试'],
        desc: '面向 U9—U15 的低龄培养方策：U11 以下淡化排名与比分榜，U13 前进行位置轮换，以小场地、七人制、抢圈与对抗情境训练为主，鼓励球员尝试并积累球感、观察与决策能力，为后续 11 人制和职业发展打基础。',
        levels: [
          { name: 'U11 以下取消排名与比分榜', cost: 6, ap: 1, upkeep: 1, effects: { youthQuality: 1.4, youthPop: 0.6, coachQuality: 0.5, balance: 0.6, mediaSelf: 0.4 }, factions: { grassroots: 2, edu: 2, media: 1 }, refs: ['淡化低龄比分', '小场地与球感'] },
          { name: 'U13 前不固定位置 + 小场地/七人制', cost: 10, ap: 1, upkeep: 1, effects: { youthQuality: 1.8, youthStrength: 0.8, coachQuality: 0.6, youthPop: 0.4 }, factions: { grassroots: 2, edu: 2, players: 1 }, refs: ['位置轮转', '小场地/七人制', '14—15 岁再接触 11 人制'] },
          { name: '对抗情境训练与创造力保护', cost: 15, ap: 1, upkeep: 2, effects: { youthQuality: 2.0, youthStrength: 1.1, seniorStrength: 0.1, coachQuality: 0.5, mediaSelf: 0.5 }, factions: { grassroots: 2, edu: 1, media: 1, players: 1 }, refs: ['80% 训练在对抗与比赛情境', '失误不处罚', '街头/小场地联赛'] }
        ]
      },
      {
        id: 'pro_academy_system', domain: 'pro_youth', glyph: '院', name: '职业青训体系（俱乐部学院制）',
        refs: ['英格兰 EPPP：青训学院 Category 1—3 分级与训练时长', '西班牙：拉玛西亚式俱乐部梯队与长期技术培养', '德国：DFB 精英青训中心与俱乐部学院协作', '法国/意大利：预备队/U21 联赛与年轻球员晋升通道'],
        desc: '以职业俱乐部青训学院为主体：借鉴英格兰 EPPP 青训学院分级、西班牙俱乐部梯队与德国精英青训中心，从学院分级认证、训练时长与教练配比、文化课保障，到预备队/U21 联赛与一线队晋升通道，把有天赋的球员系统练成职业球员。职业青训体系与校园青训体系不是二选一，二者可以互补贯通，也会与基层民间青训机构交流学习。',
        levels: [
          { name: '俱乐部青训学院分级认证（EPPP 式）', cost: 8, ap: 1, upkeep: 1, effects: { youthQuality: 1.5, coachQuality: 0.7, youthStrength: 0.6, commercial: 0.3 }, factions: { players: 1, capital: 2, local: 1 }, refs: ['Category 1—3 学院分级', '训练时长与教练配比', '文化课与受教育权保障'] },
          { name: '俱乐部梯队技术总监与区域精英学院', cost: 12, ap: 1, upkeep: 2, effects: { youthQuality: 1.8, youthStrength: 0.9, coachQuality: 0.8, youthPop: 0.3, balance: 0.2 }, factions: { players: 2, capital: 1, local: 1, media: 1 }, refs: ['青训总监与技术大纲统一', '大区精英学院与俱乐部联动', '德国式精英青训中心'] },
          { name: '预备队/U21 联赛与一线队晋升通道', cost: 16, ap: 1, upkeep: 2, effects: { youthQuality: 1.6, youthStrength: 1.2, seniorStrength: 0.2, leagueHealth: 0.4, commercial: 0.3 }, factions: { players: 2, capital: 1, media: 1, local: 1 }, refs: ['U21/预备队联赛', '年轻球员出场保障', '租借、回购与晋升奖励'] }
        ]
      },
      {
        id: 'campus_league_system', domain: 'sports_edu', glyph: '校', name: '校园青训体系（学训一体校园联赛制）',
        refs: ['日本：全国高中足球锦标赛与 J 联赛梯队并行', '韩国：高中/大学联赛与 K 联赛选秀衔接', '日本 J 联赛 U-21 与高校足球人才通道', '中国：县域校园联赛与足球特色高中'],
        desc: '以校园为主体、面向全体青少年：借鉴日本全国高中足球锦标赛、韩国高中/大学联赛与职业选秀衔接，建立小学—初中—高中—大学校队联赛与学训一体保障，让踢球的孩子有比赛、有升学、有同伴，也为职业俱乐部与国家队源源不断输送球员。校园青训体系与职业青训体系不是二选一，二者可以互补贯通，并与基层民间青训机构交流学习。',
        levels: [
          { name: '校园足球特色校与小学—高中校队联赛', cost: 6, ap: 1, upkeep: 1, effects: { youthPop: 1.4, campusCoverage: 1.6, fanTrust: 0.4, balance: 1.0, youthQuality: 0.6 }, factions: { edu: 2, local: 1, grassroots: 1, media: 1 }, refs: ['县区—省市—全国校园联赛', '校园足球特色校', '日式高中锦标赛雏形'] },
          { name: '学训一体、升学双通道与足球特色高中', cost: 10, ap: 1, upkeep: 1, effects: { youthPop: 1.5, campusCoverage: 1.6, youthQuality: 1.1, balance: 1.3, coachQuality: 0.5 }, factions: { edu: 2, local: 2, grassroots: 2 }, refs: ['文化课与训练平衡', '足球特长生升学通道', '韩国高中/大学联赛学训模式'] },
          { name: '校园—职业选秀与大学/高中联赛衔接', cost: 14, ap: 1, upkeep: 2, effects: { youthPop: 1.4, youthQuality: 1.4, youthStrength: 0.9, balance: 1.0, leagueHealth: 0.3, seniorStrength: 0.1 }, factions: { edu: 2, local: 2, grassroots: 2, players: 1 }, refs: ['高中/大学联赛向职业选秀输送', '校园球员进入俱乐部梯队试训', '日本高中—J 联赛双通道'] }
        ]
      },
      {
        id: 'keep_kids_path', domain: 'sports_edu', glyph: '苗', name: '青苗成长方策',
        refs: ['小升初足球衔接与社区俱乐部', '初中校队与周末校际联赛', '县区青训中心与特色高中衔接', '扩大选材基数与 12 岁后衔接'],
        desc: '面向 12 岁以后仍想继续踢球的孩子：把小升初、初中校队、周末联赛、社区俱乐部与县区青训中心衔接起来，让孩子有球踢、有比赛、有同伴、有升学与职业通道，扩大青训选材基数。',
        levels: [
          { name: '小学—初中校队与社区俱乐部衔接', cost: 5, ap: 1, upkeep: 1, effects: { youthPop: 1.0, campusCoverage: 1.5, balance: 1.0, youthQuality: 0.5 }, factions: { edu: 2, local: 1, grassroots: 1 }, refs: ['小升初衔接', '社区俱乐部'] },
          { name: 'U13—U15 周末联赛与学籍双重注册', cost: 9, ap: 1, upkeep: 1, effects: { youthPop: 1.3, campusCoverage: 1.8, youthQuality: 0.9, youthStrength: 0.5, balance: 1.2 }, factions: { edu: 2, local: 1, grassroots: 2 }, refs: ['周末校际/社区联赛', '学籍与双重注册'] },
          { name: '县区青训中心 + 足球特色高中/大学衔接', cost: 13, ap: 1, upkeep: 2, effects: { youthPop: 1.5, campusCoverage: 1.6, youthQuality: 1.1, youthStrength: 0.7, balance: 1.2, mediaSelf: 0.4 }, factions: { edu: 2, local: 2, grassroots: 2, media: 1 }, refs: ['县区青训中心', '足球特色高中/大学衔接'] }
        ]
      }
    ];
    EXTRA_YOUTH_POLICIES.forEach(function (p) { if (!D.POLICIES.some(function (x) { return x.id === p.id; })) D.POLICIES.push(p); });
  }

  if (rb) {
    const addDirRule = function (item) { if (!rb.items.some(function (x) { return x.title === item.title; })) rb.items.push(item); };
    addDirRule({ title: '主席姓名、发展倾向与方向派系', text: '开局可填写自己的姓名，并从 7 个发展方向中选择主要倾向与次要倾向：铁腕纪律（纪）、体教融合（教）、地方实干（城）、市场经营（市）、青年治军（青）、演讲动员（讲）、战术革新（战）。派系不再以抽象的体制部门命名，而是以发展方向命名；你的主要倾向会让对应派系开局关系 +8、次要倾向 +4，并提高该方向政策实施成功率（主倾向 +12%、次倾向 +6%）。每个方向对应一组政策与行动板块，可在落地页与政策页随时查看你的倾向与契合提示。', links: ['政策改革细分与实施失败重试', '派系温度与治理沟通'] });
    addDirRule({ title: '政策改革细分与实施失败重试', text: '政策改革已细分扩展到 36 项政策、108 个台阶，覆盖职业青训、体育教育、职业联赛、治理、经济城市、国家队等板块；新增球探网络、精英青训学院、校园体育师资、女足青训、青少年心理与保护、转会合同治理、数据科技、球场运营、县域社会足球，以及青训希望方策、青苗成长方策、职业青训体系、校园青训体系等专项。每一级政策都是一份需要“部署实施”的命名计划：点击实施会消耗行动点，并可能因派系阻挠、舆论质疑、市场遇冷、行政协调不畅或预算程序受阻而失败；政策不存在“必定落地”的保底。失败时仍消耗行动点并损耗约 30% 前期经费，但会积累推进动能（下次成功率 +12%，最高 +42%）；同一政策会切换下一套备选计划名称，玩家需重新点击继续部署，直到成功落地。舆情监督三项（官方媒体评价、自媒体口碑、球迷信任）同时达到 75 以上时，政策实施成功率额外 +12%。开展职业青训与体育教育类政策还需要满足对应等级的教练数量、教练质量、青训基地与体育场门槛（详见青训页「青训资源保障」）。', links: ['政策改革', '派系温度与治理沟通'] });
    addDirRule({ title: '青训黄金一代上限与选材规律', text: '青训水平再高，也不可能连续不断地产出黄金一代。系统对极高天赋球员设置了硬上限与“黄金一代冷却”：潜力 88+ 的黄金一代级苗子需要至少 6 年（12 个阶段）冷却，且同期在训通常最多 1 人；潜力 85+ 的极高天赋在训最多 4 人，82+ 也设有数量上限。超过上限的新苗会被自动压到 84—86 以下。青训人口与质量决定的是“成才概率与基数”，而不是无限刷出超巨；黄金一代出现后需要多年等待下一批。', links: ['青训与教练培养体系', '球探网络与选材计划'] });
    addDirRule({ title: '接班人失败与出山复出竞选', text: '把主席位置交给接班人后，接班人可能不按你预设的方向管理（大幅撤销或下调你的政策），或因腐败问题落马，或因成绩与治理不佳被执委会解职。一旦接班人失败，你在结局界面可以选择“重新出山 · 参加足协主席补选”：重新选择 2 项竞选承诺（至少 1 项成绩承诺），与临时看守班子竞争；胜选则开启新的任期、继续完成未竟改革，失败可以调整承诺再次尝试，也可以选择退出足坛接受历史评价。', links: ['接班人培养与交棒', '竞选承诺与蛰伏期'] });
    addDirRule({ title: '国家队征召与俱乐部放人平衡', text: '国家队名单里出现“俱乐部拒放/召回”时，不只是名单少几个人：它会影响下一期国家队与 U 系列的战力修正，并直接拉低球迷信任与官媒评价；强保国家队会让联赛、俱乐部、海外球队和国脚体能承压，强保联赛俱乐部则让俱乐部与留洋球员成长更稳定、但国家队战力下降。你可以在国家队页的「国家队征召与俱乐部放人：平衡调节」里随时在 5 档之间调整（从强保联赛俱乐部/含海外，到均衡协商，再到强保国家队/含 U 系列），没有一刀切标准答案。国家队保障体系、技术路线与青训大纲、俱乐部治理/转播/转会治理、留洋与海外青训、全国青少年联赛等政策等级会缓冲或放大对应效果；请结合当前阵容、联赛与留洋情况自己找合适的度。', links: ['国家队与 U 系列', '政策改革', '留洋与海外联赛'] });
    addDirRule({ title: '青训细分：职业青训与体育教育，青训希望方策与青苗成长方策', text: '青训与体教已拆成「职业青训」和「体育教育」两个政策板块：职业青训管俱乐部梯队、教练培养、低龄培养方向、精英学院、青少年联赛、补偿与留洋；体育教育管校园足球、师资场地、女足青训、心理保护与“12 岁后衔接”。结合英格兰（U11 以下不排比分）、西班牙（统一技术语言、U13 前不固定位置/小场地与抢圈）、法国（80% 训练在对抗与比赛情境中）、阿根廷/巴西（街头创造力、鼓励尝试）的经验，新增「青训希望方策」Lv.1—3：从淡化低龄比分、位置轮转到对抗情境与创造力培养，逐级提升 U9—U15 球员的球感、决策与成长收益。另一个新政策「青苗成长方策」Lv.1—3 把小升初、初中校队、周末联赛、学籍双重注册与县区青训中心衔接起来，为 12 岁后仍想踢球的孩子保留球队、比赛与成长平台，扩大选材基数。青训页新增「青训资源保障」与「青训希望方策」面板，实时显示五项原则是否落地、低龄培养成熟度，以及教练数量/质量、青训基地、体育场是否达到各级政策门槛：教练来自「青训教练培养体系」，基地与体育场来自「企业与投资」或「社会与区域」。青训希望方策与青苗成长方策按正常成功率推进（舆情监督三项均 ≥75 时成功率 +12%），不会必定成功；推进时「追风少年足球」及关联企业、部分赞助商会表达关切并展开游说，期间两项政策效果与低龄成长加成按约 55% 生效，但不会阻断政策实施。只要国家队（含 U 系列、国奥）近 8 个阶段取得四强/亮眼战绩或两次良好战绩，追风少年就会公开支持青训改革，效果恢复 100%。', links: ['青训与教练培养体系', '政策改革', '校园足球扩面'] });
    addDirRule({ title: '社会青训观察：亲足协解说、追风少年与基层民间青训团体', text: '足球自媒体与青训机构可以分成三类：一类是退役球员、解说员转型的“亲足协”解说（如鲸视体育的解说老海、周老师侃球，云看台的林指导说球），无论足协由谁主政，他们都支持中国足协与国字号，为改革持续发声并小幅提升官媒评价；第二类是以「追风少年足球」为代表的赛事曝光型社会青训机构：通过组织 U9—U12 孩子参加国际青少年足球邀请赛、赛事报名、夏令营与短视频内容运营，给孩子提供比赛机会与展示平台，也走出过少数进入职业梯队的球员；同时赛事成绩与曝光导向会占用部分系统训练时间，对训练节奏、心态与基本功积累带来影响，并通过合作企业网络就青训赛事与商业开发向足协表达意见，对青训政策推进形成影响。你可以在青训页发布规范指引、给予合作认定或保持常规运营，也会遇到“合作认定 / 企业联盟建议 / 赛事曝光风波”等事件。第三类是山娃青训日记、青苗公益青训、城乡校园青训联盟、岭南社区足球学堂、齐鲁公益青训驿站、北方基层教练互助社、西北少年足球之家、山城校园足球志愿团等 8 家基层民间青训机构：与地方足协、各级联赛俱乐部青训梯队及学校校园足球网点长期协作，以义务或低收费训练为主，教孩子基本功、文化课与团队合作，为基层孩子保留持续踢球的平台，定期向职业梯队与校园足球推荐苗子，对青训人口、校园覆盖与青训质量形成长期补充。', links: ['青训与教练培养体系', '足球网红与意见领袖'] });
  }

  global.CFR_DATA = D;
  if (typeof module !== 'undefined' && module.exports) module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
