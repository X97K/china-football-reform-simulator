/* 中国足球改革模拟器 · UI 基础组件与图表 */
(function (global) {
  'use strict';
  const D = global.CFR_DATA, E = global.CFR_ENGINE;

  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    policy: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    youth: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5M22 10v6"/>',
    league: '<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>',
    national: '<path d="M5 21V4M5 4h13l-2.5 4.5L18 13H5"/>',
    city: '<path d="M3 21h18M5 21V8l6-3v16M11 21V10l8-3v14"/><path d="M8 11h.01M8 15h.01M15 12h.01M15 16h.01"/>',
    media: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9h4"/><path d="M10 6h8M10 10h8M10 14h5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.4L3 16M3 21v-5h5"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    play: '<path d="m7 4 13 8-13 8V4z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    star: '<path d="m12 3 2.7 5.9 6.3.7-4.7 4.3 1.3 6.1L12 17l-5.6 3 1.3-6.1L3 9.6l6.3-.7z"/>',
    trend: '<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z"/>',
    mapPin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M8.5 8.5 12 12.5l3.5-4M12 12.5V17M9 13.5h6"/>',
    flag: '<path d="M5 21V4M5 4h13l-2.5 4.5L18 13H5"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    quote: '<path d="M3 21c3 0 7-1 7-8V5H3v7h4c0 4-1 6-4 7zM14 21c3 0 7-1 7-8V5h-7v7h4c0 4-1 6-4 7z"/>',
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    building: '<path d="M4 21h16M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3"/>',
    scale: '<path d="M12 3v18M5 7h14M7 7l-3 6a3 3 0 0 0 6 0L7 7zM17 7l-3 6a3 3 0 0 0 6 0l-3-6zM8 21h8"/>'
  };
  function icon(name, size, extra) {
    const s = size || 18;
    return '<svg class="ico ' + (extra || '') + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.info) + '</svg>';
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(v, digits) {
    if (v == null || isNaN(v)) return '—';
    const d = digits == null ? 0 : digits;
    return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function clampPct(v) { return clamp(v, 0, 100); }

  function effectChips(tokens, opts) {
    if (!tokens || !tokens.length) return '';
    tokens = tokens.filter(function (t) { return String(t && (t.label || '') + (t.full || '')).indexOf('廉政风险') < 0; });
    if (!tokens.length) return '';
    const limit = opts && opts.limit ? opts.limit : tokens.length;
    const shown = tokens.slice(0, limit);
    let html = '<span class="fx-chips">';
    shown.forEach(function (t) {
      html += '<span class="fx-chip ' + (t.css || (t.good ? 'pos' : 'neg')) + '" title="' + esc(t.full || t.label) + '">' + esc(t.label) + ' ' + esc(t.text) + '</span>';
    });
    if (tokens.length > limit) html += '<span class="fx-chip more">+' + (tokens.length - limit) + '</span>';
    html += '</span>';
    return html;
  }
  function fxFromEffects(eff, opts) { return effectChips(E.effectTokens(eff), opts); }

  function sparkline(values, color) {
    const vals = (values && values.length ? values : [0]);
    const w = 112, h = 34;
    let min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (max - min < 1e-9) { max = min + 1; }
    const pts = vals.map(function (v, i) {
      const x = vals.length === 1 ? w / 2 : 3 + (i / (vals.length - 1)) * (w - 6);
      const y = h - 4 - ((v - min) / (max - min)) * (h - 9);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    });
    let d = 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L');
    const area = d + ' L ' + (pts[pts.length - 1][0]) + ' ' + h + ' L ' + pts[0][0] + ' ' + h + ' Z';
    const last = pts[pts.length - 1];
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + area + '" fill="' + color + '" opacity=".12"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.5" fill="' + color + '"/></svg>';
  }

  function lineChart(history, series) {
    const W = 720, H = 272, padL = 36, padR = 18, padT = 16, padB = 34;
    const iw = W - padL - padR, ih = H - padT - padB;
    const n = Math.max(1, history.length);
    const x = function (i) { return padL + (n === 1 ? iw / 2 : (i / (n - 1)) * iw); };
    const y = function (v) { return padT + ih - (clamp(v, 0, 100) / 100) * ih; };
    let s = '<svg class="line-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="改革指标趋势">';
    [0, 25, 50, 75, 100].forEach(function (g) {
      const gy = y(g);
      s += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="#DED7C9" stroke-width="1" stroke-dasharray="' + (g === 0 ? '0' : '3 5') + '"/>';
      s += '<text x="' + (padL - 8) + '" y="' + (gy + 4) + '" text-anchor="end" class="chart-axis">' + g + '</text>';
    });
    const step = n > 9 ? 2 : 1;
    history.forEach(function (h, i) {
      if (i % step === 0 || i === n - 1) {
        s += '<text x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle" class="chart-axis">' + esc(h.label) + '</text>';
      }
    });
    series.forEach(function (se) {
      const pts = history.map(function (h, i) { return { x: x(i), y: y(h.metrics[se.key]), v: h.metrics[se.key], label: h.label }; });
      if (!pts.length) return;
      const d = 'M' + pts.map(function (p) { return p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join(' L');
      s += '<path d="' + d + '" fill="none" stroke="' + se.color + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
      pts.forEach(function (p) {
        s += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (p === pts[pts.length - 1] ? 4 : 2.6) + '" fill="#FBF9F3" stroke="' + se.color + '" stroke-width="2"><title>' + esc(se.name + ' · ' + p.label + '：' + (Math.round(p.v * 10) / 10)) + '</title></circle>';
      });
    });
    s += '</svg>';
    return s;
  }
  function legend(series) {
    return '<div class="chart-legend">' + series.map(function (se) { return '<span><i style="background:' + se.color + '"></i>' + esc(se.name) + '</span>'; }).join('') + '</div>';
  }

  const RADAR_AXES = [
    { key: 'youth', name: '青训根基' }, { key: 'national', name: '国家队' }, { key: 'leagueGov', name: '联赛治理' },
    { key: 'eduBalance', name: '体教融合' }, { key: 'city', name: '足球城' }, { key: 'media', name: '媒体民意' }
  ];
  function radarChart(dims) {
    const cx = 180, cy = 154, R = 94;
    const n = RADAR_AXES.length;
    const pt = function (i, r) { const a = -Math.PI / 2 + i * Math.PI * 2 / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    let s = '<svg class="radar-chart" viewBox="0 0 360 304" role="img" aria-label="六维改革评估">';
    [0.25, 0.5, 0.75, 1].forEach(function (k) {
      const pts = RADAR_AXES.map(function (_, i) { const p = pt(i, R * k); return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
      s += '<polygon points="' + pts + '" fill="' + (k === 1 ? '#F6F2E8' : 'none') + '" stroke="#D8D1C2" stroke-width="1"/>';
    });
    RADAR_AXES.forEach(function (ax, i) {
      const p = pt(i, R);
      s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="#D8D1C2" stroke-width="1"/>';
    });
    const dataPts = RADAR_AXES.map(function (ax, i) {
      const v = clamp(dims[ax.key] || 0, 0, 100);
      return pt(i, R * v / 100);
    });
    const poly = dataPts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    s += '<polygon points="' + poly + '" fill="rgba(31,107,82,.20)" stroke="#1F6B52" stroke-width="2.2" stroke-linejoin="round"/>';
    RADAR_AXES.forEach(function (ax, i) {
      const v = clamp(dims[ax.key] || 0, 0, 100);
      const p = dataPts[i];
      s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.4" fill="#FBF9F3" stroke="#B08A3E" stroke-width="2"><title>' + esc(ax.name + '：' + v) + '</title></circle>';
      const lx = cx + Math.cos(-Math.PI / 2 + i * Math.PI * 2 / n) * (R + 30);
      const ly = cy + Math.sin(-Math.PI / 2 + i * Math.PI * 2 / n) * (R + 26);
      let anchor = 'middle';
      if (Math.cos(-Math.PI / 2 + i * Math.PI * 2 / n) > 0.3) anchor = 'start';
      else if (Math.cos(-Math.PI / 2 + i * Math.PI * 2 / n) < -0.3) anchor = 'end';
      s += '<text x="' + lx.toFixed(1) + '" y="' + (ly - 2).toFixed(1) + '" text-anchor="' + anchor + '" class="radar-name">' + esc(ax.name) + '</text>';
      s += '<text x="' + lx.toFixed(1) + '" y="' + (ly + 14).toFixed(1) + '" text-anchor="' + anchor + '" class="radar-val">' + Math.round(v) + '</text>';
    });
    s += '</svg>';
    return s;
  }

  function gradeClass(grade) {
    return grade === 'S' ? 'g-s' : grade === 'A' ? 'g-a' : grade === 'B' ? 'g-b' : grade === 'C' ? 'g-c' : grade === 'D' ? 'g-d' : 'g-e';
  }
  function phaseName(phase) {
    return ['未立项', '规划选址', '建设施工', '开园运营', '成熟足球之城'][phase] || '未立项';
  }
  function barTone(v) {
    if (v >= 75) return 'great'; if (v >= 55) return 'good'; if (v >= 40) return 'mid';
    if (v >= 28) return 'low'; return 'bad';
  }
  function riskTone(v) {
    if (v >= 75) return 'danger'; if (v >= 60) return 'warn'; if (v >= 40) return 'caution'; return 'safe';
  }
  function factionStatus(v) {
    if (v >= 70) return { text: '盟友', tone: 'great' };
    if (v >= 55) return { text: '合作', tone: 'good' };
    if (v >= 40) return { text: '观望', tone: 'mid' };
    if (v >= 28) return { text: '不满', tone: 'low' };
    return { text: '危机', tone: 'bad' };
  }
  function teamInfo(team) {
    return {
      senior: { name: '男足国家队', short: '男足', glyph: '国' },
      women: { name: '女足国家队', short: '女足', glyph: '女' },
      u23: { name: 'U23 国奥', short: 'U23', glyph: '23' },
      u20: { name: 'U20 国青', short: 'U20', glyph: '20' },
      u19: { name: 'U19 青年队', short: 'U19', glyph: '19' },
      u17: { name: 'U17 国少', short: 'U17', glyph: '17' },
      u15: { name: 'U15 国少', short: 'U15', glyph: '15' },
      u22: { name: 'U22 国家队', short: 'U22', glyph: '22' },
      youth: { name: '青训赛事', short: '青训', glyph: '青' }
    }[team] || { name: team, short: team, glyph: '队' };
  }
  function newsChannel(source) {
    return D.MEDIA_CHANNELS[source] || D.MEDIA_CHANNELS.pro;
  }
  function resultTone(tier) {
    return tier >= 4 ? 'glory' : tier === 3 ? 'good' : tier === 2 ? 'mid' : 'bad';
  }
  function timeLabel(turn, quarter) {
    const p = E.periodInfo(turn, quarter || 0);
    return p.short;
  }

  global.CFR_UI = {
    ICONS: ICONS, icon: icon, esc: esc, num: num, clamp: clamp, clampPct: clampPct,
    effectChips: effectChips, fxFromEffects: fxFromEffects,
    sparkline: sparkline, lineChart: lineChart, legend: legend, radarChart: radarChart,
    gradeClass: gradeClass, phaseName: phaseName, barTone: barTone, riskTone: riskTone,
    factionStatus: factionStatus, teamInfo: teamInfo, newsChannel: newsChannel, resultTone: resultTone,
    timeLabel: timeLabel, RADAR_AXES: RADAR_AXES
  };
})(window);
