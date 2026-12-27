(() => {
  const $ = (s) => document.querySelector(s),
    all = (s) => [...document.querySelectorAll(s)];
  const { types, level, day, score, average, demo, validate, series, charts } = Portfolio;
  const { landscape, spark } = Art;
  const names = {
    overview: 'Overview',
    map: 'World map',
    assets: 'Assets',
    alerts: 'Alerts',
    insights: 'Intelligence',
    reports: 'Reports',
    data: 'Portfolio data',
    settings: 'Settings',
  };
  const colors = { Low: '#1fac60', Moderate: '#14a9b7', High: '#e8344e', Critical: '#f6761f' };
  const icons = { wildfire: 'fire', heat: 'heat', water: 'drop', flood: 'alert-tri' };
  const esc = (s) =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${k}"/></svg>`;
  const action = (cmd, label, cls = 'soft') => `<button class="${cls}" data-do="${cmd}">${label}</button>`;
  const key = 'sentry.portfolio.v1',
    modal = $('dialog'),
    work = $('#workspace');
  let db,
    warning = '',
    timer;
  try {
    const raw = localStorage.getItem(key);
    db = raw ? validate(JSON.parse(raw)) : demo();
    if (!raw) localStorage.setItem(key, JSON.stringify(db));
  } catch {
    db = demo();
    warning =
      'Storage unavailable or invalid. Using demo data in memory. Download a backup before leaving.';
  }
  function toast(msg) {
    clearTimeout(timer);
    $('#toast').textContent = msg;
    timer = setTimeout(() => ($('#toast').textContent = ''), 3200);
  }
  function save(msg) {
    if (!warning)
      try {
        localStorage.setItem(key, JSON.stringify(db));
      } catch {
        warning = 'Storage full or unavailable. Download a backup before leaving.';
      }
    modal.close();
    render();
    toast(warning || msg);
  }
  const defaults = () => ({ region: '', id: '', type: '', days: '90', query: '' });
  let page = 0,
    pageKey = '';
  let f = defaults(),
    view,
    items,
    rows,
    regions,
    alerts,
    groups,
    tab = 'Open',
    sort = 'Risk',
    highOnly = false,
    site = null;
  const filters = () => [
    [
      'region',
      'All Regions',
      Array.from(new Set(db.assets.map((a) => a.region)))
        .sort()
        .map((v) => [v, v]),
    ],
    ['id', 'All Assets', db.assets.map((a) => [a.id, a.name]).sort((a, b) => a[1].localeCompare(b[1]))],
    ['type', 'All Risks', Object.entries(types)],
    ['days', '', [7, 30, 90, 180].map((n) => [String(n), n + ' days'])],
  ];
  function select(k, title, list, val, cls = '') {
    return `<select class="${cls}" name="${k}" aria-label="${esc(title || 'Trend period')}">${(title ? [['', title], ...list] : list).map(([id, v]) => `<option value="${esc(id)}" ${val === id ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
  }
  function reset() {
    f = defaults();
    $('.search input').value = '';
    highOnly = false;
    site = null;
  }
  function go(id) {
    if (view === id) render();
    else location.hash = id;
  }
  all('.nav a').forEach((a, i) => {
    const k = Object.keys(names)[i];
    a.href = '#' + k;
    a.dataset.view = k;
    a.setAttribute('aria-label', names[k]);
  });
  function clickable(el, cmd, label) {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', label);
    el.dataset.do = cmd;
    el.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }
    };
  }
  clickable($('.avatar'), 'settings', 'Settings');
  all('.kcard').forEach((el, i) =>
    clickable(el, ['insights', 'high', 'open', 'assets'][i], el.querySelector('h3').textContent),
  );
  $('.regions a').href = '#assets';
  $('.intel a').href = '#insights';
  $('.tregions a').href = '#insights';
  $('.bell').dataset.do = 'open';
  $('.circbtn').dataset.do = 'insights';
  $('.expcard h3').innerHTML = 'Risk Exposure <small> · share by day</small>';
  $('.mapcard h3').innerHTML = '<a href="#map">Environmental Risk Map ↗</a>';
  $('.world').prepend($('.mapctl').cloneNode(true));
  const maps = [
    new GeoMap($('#geo-overview'), 'overview', { interactive: true }),
    new GeoMap($('#geo-world'), 'world', { interactive: true }),
    new GeoMap($('#geo-mini'), 'mini'),
  ];
  function layerKey() {
    const density = maps[1].density;
    $('#geo-world').classList.toggle('density', !!density);
    all('.layer-bar button').forEach((b) => {
      const on = b.dataset.do === 'layer/' + (density ? 'density' : 'sites');
      b.classList.toggle('chosen', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $('.layer-key').innerHTML = density
      ? '<span>Sparse</span><i class="density-scale"></i><span>Dense</span>'
      : Object.entries(colors)
          .map(([l, c]) => action('level/' + l, `<i style="background:${c}"></i>${l}`, 'chip'))
          .join('');
    $('#view-map .subtitle').textContent = density
      ? 'Relative concentration of assets in this view.'
      : 'Select a site to inspect its assets and risk score.';
  }
  function updateMaps() {
    groups = Array.from(d3.group(items, (a) => [a.lat, a.lon].join(',')).values());
    MAP_CONFIG.markers = groups.map((g, index) => ({
      index,
      n: g.length,
      lat: g[0].lat,
      lon: g[0].lon,
      label: g[0].name + ' · ' + g.length + ' assets',
      color: colors[level(average(g))],
    }));
    for (const m of maps.slice(0, 2)) {
      const points = MAP_CONFIG.markers;
      if (
        !db.demo ||
        points.length === 1 ||
        points.some((p) => p.lon < -80 || p.lon > 155 || p.lat < 2 || p.lat > 65)
      ) {
        const key = JSON.stringify(points.map(({ lat, lon }) => [lat, lon]));
        if (m.fitKey !== key) {
          m.fitKey = key;
          m.fitPoints = points;
          m.reset();
        }
      } else if (m.fitKey) {
        m.fitKey = null;
        m.fitPoints = null;
        m.reset();
      }
      m.schedule();
    }
    const g = groups[site];
    $('#site').hidden = !g;
    if (!g) return;
    const first = g[0],
      v = average(g);
    const world = maps[1],
      w = world.el.clientWidth;
    const [px] = world.projection(w, world.el.clientHeight)([first.lon, first.lat]);
    $('#site').classList.toggle('left-side', px > w * 0.58);
    $('.pname').textContent = g.length === 1 ? first.name : first.region;
    $('.pscore b').textContent = v;
    $('.pcols').innerHTML =
      `<div class="pcol"><span><i class="pd r"></i>${level(v)}</span><em>Risk level</em></div><div class="pcol"><span>${g.length}</span><em>Assets</em></div>${action('group', 'View assets ↗')}`;
    MAP_CONFIG.views.mini.pulse = first;
    MAP_CONFIG.views.mini.lon = [first.lon - 90, first.lon + 90];
    MAP_CONFIG.views.mini.lat = first.lat;
    maps[2].schedule();
  }
  function updateOverview() {
    charts(rows);
    const n = items.length,
      v = average(items),
      high = items.filter((a) => score(a) >= 65).length,
      open = alerts.filter((a) => !a.ack);
    const diff = v - rows[0].mean,
      change = (diff > 0 ? '+' : '') + diff + ' pts';
    $('.score b').textContent = v;
    $('.red15').textContent = level(v) + ' Risk';
    $('.delta').textContent = rows.length > 1 ? change + ' in ' + rows.length + ' days' : 'First reading';
    const kpis = [
      [Math.round((high * 100) / n) + '%', high + ' assets', 'Score ≥ 65'],
      [open.length, open.filter((a) => score(a) >= 85).length + ' critical', 'Open now'],
      [n, regions.length + ' regions', 'Monitored'],
    ];
    all('.kpi').forEach((el, i) =>
      ['.pct', '.kv', '.km'].forEach((s, j) => (el.querySelector(s).textContent = kpis[i][j])),
    );
    $('.legend-map').innerHTML = Object.entries(colors)
      .map(
        ([l, c]) =>
          `<button data-do="level/${l}" class="chip"><i style="background:${c}"></i>${l}<s>${items.filter((a) => level(score(a)) === l).length}</s></button>`,
      )
      .join('');
    $('.ins1').textContent =
      rows.length > 1
        ? `Risk score ${rows[0].mean} → ${v} over ${rows.length} days`
        : 'First portfolio reading';
    $('.ins2').textContent = 'Line · mean score    /    Bars · % high or critical';
    $('.legend-exp').innerHTML = Object.entries(colors)
      .map(([l, c]) => action('level/' + l, `<i style="background:${c}"></i>${l}`, 'chip'))
      .join('');
    $('.rows').innerHTML = items
      .slice(0, 4)
      .map((a) => `<li>${assetRow(a)}</li>`)
      .join('');
    $('.insub').textContent =
      regions[0][0] + ' has the highest average score at ' + average(regions[0][1]) + '/100.';
    $('.intel-stats').innerHTML = [
      ['shield', high + ' / ' + n, 'High or critical'],
      ['alert', types[items[0].type], 'Highest-scoring asset'],
    ]
      .map(
        ([ic, num, label], i) =>
          `<div class="istat"><div class="bigic" style="background:${i ? '#fde8e8' : '#e3f4ea'};color:${i ? 'var(--red)' : 'var(--green)'}">${icon(ic)}</div><div><div class="big ${i ? 'r' : 'g'}">${num}</div><div class="bigl">${label}</div></div></div>`,
      )
      .join('');
    $('.tnum').textContent = n;
    $('#dist').setAttribute('aria-label', 'Mean risk scores over time for each risk type');
    $('#dots').setAttribute('aria-label', high + ' of ' + n + ' assets currently high or critical');
    const bars = [];
    Object.keys(types).forEach((t, i) => {
      const group = items.filter((a) => a.type === t);
      all('.stat span')[i].innerHTML =
        icon(icons[t]) + Math.round((group.length * 100) / n) + '% (' + group.length + ')';
      all('.stat em')[i].textContent = types[t];
      const history = series(group, +f.days, db.threshold);
      const samples = Math.min(24, history.length);
      for (let j = 0; j < samples; j++) {
        const row = history[Math.round(((history.length - 1) * j) / Math.max(1, samples - 1))];
        bars.push({ type: t, range: row.date, count: row.mean });
      }
      if (samples) bars.push({ count: 0 });
    });
    DASHBOARD_DATA.distribution.bars = bars;
    $('.trows').innerHTML = regions
      .slice(0, 5)
      .map(([r, g], i) => `<li>${regionRow(r, g, i)}</li>`)
      .join('');
    $('.foots').innerHTML =
      `<div class="foot"><i></i>Mean score<b>${v}/100</b></div><div class="foot">High or critical<b>${Math.round((high * 100) / n)}%</b></div>`;
    all('.pill').forEach((b) => (b.textContent = f.days + ' days ⌄'));
    updateMaps();
    layerKey();
    redrawCharts();
  }
  function traceValues(a) {
    const since = day(1 - Number(f.days));
    let start = a.history.findIndex((p) => p[0] >= since);
    if (start < 0) return [score(a)];
    if (start > 0 && a.history[start][0] !== since) start--;
    return a.history.slice(start).map((p) => p[1]);
  }
  function assetRow(a) {
    const l = level(score(a)),
      c = colors[l];
    return action(
      'asset/' + a.id,
      `<span class="ic" style="color:${c};background:${c}15">${icon(icons[a.type])}</span><span class="rtext"><span class="rt">${esc(a.name)}</span><span class="rs">${esc(a.region)} · ${types[a.type]}</span></span>${spark(traceValues(a), tones[a.type])}<span class="tag" style="color:color-mix(in srgb,${c},black 28%);background:${c}15">${l}</span><span class="ago">${score(a)} / 100 ↗</span>`,
      'row',
    );
  }
  function regionRow(r, g, i) {
    const v = average(g);
    return action(
      'region/' + i,
      `<span>${esc(r)}</span><b class="${v >= 65 ? 'hi' : 'mo'}">${level(v)}</b><em>${v}<small>/100</small></em>`,
      'tr',
    );
  }
  function header(title, sub, buttons = '') {
    return `<div class="pagehead"><div><h1 class="title">${title}</h1><p class="subtitle">${sub}</p></div><div class="actions">${buttons}</div></div>`;
  }
  const empty = (label) => `<div class="blank">${label}</div>`;
  const panel = (title, content, extra = '') =>
    `<article class="card panel"><div class="chead"><h2 class="ct">${title}</h2>${extra}</div>${content}</article>`;
  const segments = (list, chosen, cmd) =>
    `<div class="segments">${list.map((v) => action(cmd + '/' + v, v, v === chosen ? 'chosen' : '')).join('')}</div>`;
  function tiles() {
    return (
      '<div class="tiles">' +
      Object.entries(types)
        .map(([t, label]) => {
          const g = db.assets.filter((a) => a.type === t && matches(a));
          return action(
            'type/' + t,
            `<span class="chead">${label}<span>↗</span></span><strong>${g.length}</strong><small>${g.length ? 'Mean score ' + average(g) : 'No assets'}</small>${landscape(t)}`,
            'card tile' + (f.type === t ? ' selected' : ''),
          );
        })
        .join('') +
      '</div>'
    );
  }
  function paginate(list, draw) {
    const size = 8;
    const key = JSON.stringify([view, f, tab, sort, highOnly]);
    if (pageKey !== key) {
      page = 0;
      pageKey = key;
    }
    page = Math.min(page, Math.max(0, Math.ceil(list.length / size) - 1));
    const start = page * size;
    return (
      list
        .slice(start, start + size)
        .map(draw)
        .join('') +
      (list.length <= size
        ? ''
        : `<div class="pager"><span>${start + 1}–${Math.min(start + size, list.length)} of ${list.length}</span><button data-do="prev" aria-label="Previous page" ${page ? '' : 'disabled'}>←</button><button data-do="next" aria-label="Next page" ${start + size >= list.length ? 'disabled' : ''}>→</button></div>`)
    );
  }
  const tones = { wildfire: '#f3a319', flood: '#0eabc3', water: '#21a269', heat: '#e83557' };
  function seriesKey(label, color, number) {
    return `<span class="series-key"><i style="background:${color}"></i>${label}<b>${number}</b></span>`;
  }
  function breakdown(records, byLevel = false) {
    const parts = Object.entries(byLevel ? colors : tones).map(([k, color]) => ({
      color,
      label: byLevel ? k : types[k],
      value: records.filter((a) => (byLevel ? level(score(a)) === k : a.type === k)).length,
    }));
    return `<div class="wheel">${Instruments.dial(parts, records.length, byLevel ? 'assets' : 'open alerts')}<div>${parts.map((p) => seriesKey(p.label, p.color, p.value)).join('')}</div></div>`;
  }
  function rank(r, g, i) {
    const v = average(g);
    return action(
      'region/' + i,
      `<span>${esc(r)}</span><i style="--length:${v}%;--tone:${colors[level(v)]}"></i><b>${v}</b>`,
      'rank',
    );
  }
  function footprint(records) {
    const sites = d3.group(records, (a) => a.lat + ',' + a.lon);
    return panel(
      'Site coverage',
      `<button class="planet" data-do="${view === 'data' ? 'whole-map' : 'map'}" aria-label="Explore locations on map"><canvas id="globe"></canvas></button>
 <div class="orbit-stats">${[
   [sites.size, 'Sites'],
   [new Set(records.map((a) => a.region)).size, 'Regions'],
   [records.length, 'Assets'],
 ]
   .map(([v, k]) => `<span><b>${v}</b>${k}</span>`)
   .join('')}</div>`,
      action(view === 'data' ? 'whole-map' : 'map', 'World map ↗', 'link'),
    );
  }
  function drawGlobe() {
    const canvas = $('#globe');
    if (!canvas) return;
    const records = view === 'data' ? db.assets : items;
    const center = records.length
      ? d3.geoCentroid({ type: 'MultiPoint', coordinates: records.map((a) => [a.lon, a.lat]) })
      : [20, 20];
    Instruments.globe(canvas, records, center.every(Number.isFinite) ? center : [20, 20], colors);
  }
  function assetsView() {
    const list = items.filter((a) => !highOnly || score(a) >= 65);
    if (sort === 'Name') list.sort((a, b) => a.name.localeCompare(b.name));
    return (
      header(
        'Asset portfolio',
        items.length + ' assets · ' + regions.length + ' regions',
        action('add', '＋ Add asset', 'solid'),
      ) +
      tiles() +
      '<div class="duo"><div>' +
      panel(
        highOnly ? 'High & critical' : 'Asset register',
        (highOnly ? action('all', 'Show all') : '') +
          (paginate(list, assetRow) || empty('No assets in this range.')),
        segments(['Risk', 'Name'], sort, 'sort'),
      ) +
      '</div><div>' +
      footprint(items) +
      panel(
        'Regional risk',
        regions
          .slice(0, 5)
          .map(([r, g], i) => rank(r, g, i))
          .join(''),
        action('insights', 'See all ↗', 'link'),
      ) +
      '</div></div>'
    );
  }
  function alertView() {
    const list = alerts.filter((a) => a.ack === (tab === 'Reviewed')),
      open = alerts.filter((a) => !a.ack),
      reviewed = alerts.length - open.length;
    const pct = alerts.length ? Math.round((100 * reviewed) / alerts.length) : 0;
    const primary = open[0];
    const trend = rows.map((r) => r.alerts);
    const stamp = primary
      ? action(
          'asset/' + primary.id,
          `<span class="chead">Highest open score <span>↗</span></span><strong>${score(primary)}</strong><small>${esc(primary.name)}</small>${landscape(primary.type)}`,
          'card tile feature',
        )
      : `<article class="card feature clear"><div>Inbox clear</div>${landscape('water')}</article>`;
    return (
      header(
        'Alert inbox',
        'Threshold · ' + db.threshold + '/100',
        action('settings', 'Adjust threshold ↗'),
      ) +
      '<div class="alert-lead">' +
      panel(
        'At or above threshold',
        Instruments.plot(
          rows,
          [{ label: 'Assets', values: trend, color: '#e73958' }],
          Math.max(1, d3.max(trend)),
          true,
        ),
        seriesKey('Now', '#e73958', alerts.length),
      ) +
      panel('Open by risk', breakdown(open)) +
      stamp +
      '</div>' +
      '<div class="duo"><div>' +
      panel(
        tab + ' · ' + list.length,
        paginate(
          list,
          (a) =>
            `<div class="alertline">${assetRow(a)}${action('ack/' + a.id, a.ack ? 'Reopen' : '✓ Review')}</div>`,
        ) || empty('No ' + tab.toLowerCase() + ' alerts.'),
        segments(['Open', 'Reviewed'], tab, 'tab'),
      ) +
      '</div><div>' +
      panel(
        'Review progress',
        `<div class="review"><div class="review-stat"><b>${pct}%</b><small>${reviewed} of ${alerts.length} reviewed</small></div><div class="beads">${alerts
          .slice()
          .sort((a, b) => Number(b.ack) - Number(a.ack))
          .slice(0, 120)
          .map(
            (a) =>
              `<button aria-label="${esc(a.name)} · ${status(a)}" title="${esc(a.name)} · ${status(a)}" data-do="asset/${a.id}" style="--bead:${a.ack ? '#24a667' : colors[level(score(a))]}">${a.ack ? '✓' : ''}</button>`,
          )
          .join('')}</div>${alerts.length > 120 ? '<small>First 120 assets</small>' : ''}</div>`,
      ) +
      panel(
        'Open by region',
        regions
          .map(([r, g], i) => ({ r, i, n: g.filter((a) => !a.ack && score(a) >= db.threshold).length }))
          .filter((x) => x.n)
          .sort((a, b) => b.n - a.n)
          .map(({ r, n, i }) =>
            action(
              'region/' + i,
              `<span>${esc(r)}</span><i style="--length:${(100 * n) / open.length}%;--tone:#e83557"></i><b>${n}</b>`,
              'rank',
            ),
          )
          .join('') || empty('All caught up.'),
      ) +
      '</div></div>'
    );
  }
  function bar(label, v, total = 100) {
    return `<div class="bar"><span>${esc(label)}</span><i><b style="width:${(100 * v) / (total || 1)}%"></b></i>${v}</div>`;
  }
  function calendar() {
    const cells = rows
      .map(
        (r, i) =>
          `<button aria-label="${r.date}, score ${r.mean}" data-do="reading/${i}" title="${r.date} · ${r.mean}/100" style="--tone:${colors[level(r.mean)]};--strength:${0.38 + 0.006 * r.mean}"></button>`,
      )
      .join('');
    return panel(
      'Daily risk scores',
      `<div class="calendar" style="--cols:${Math.ceil(rows.length / Math.min(7, Math.ceil(rows.length / 24)))}">${cells}</div><div class="scale"><span>${rows[0].date}</span><span>${day()}</span></div>`,
      Object.entries(colors)
        .map(([l, c]) => `<span class="chip"><i style="background:${c}"></i>${l}</span>`)
        .join(''),
    );
  }
  function hazardLines() {
    return Object.entries(types)
      .map(([k, label]) => ({
        label,
        color: tones[k],
        values: series(
          items.filter((a) => a.type === k),
          +f.days,
          db.threshold,
        ).map((r) => r.mean),
      }))
      .filter((l) => l.values.length);
  }
  function insights() {
    const leaders = items
      .map((a) => {
        const values = series([a], +f.days, db.threshold).map((r) => r.mean);
        return { a, values, d: score(a) - values[0] };
      })
      .filter((x) => x.values.length > 1)
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    const lines = hazardLines(),
      top = leaders[0];
    return (
      header(
        'Risk intelligence',
        'Mean scores · Last ' + f.days + ' days',
        action('reports', 'Reports ↗', 'solid'),
      ) +
      '<div class="duo">' +
      panel(
        'Hazard trends',
        Instruments.plot(rows, lines) +
          '<div class="series-legend">' +
          lines.map((l) => seriesKey(l.label, l.color, l.values.at(-1))).join('') +
          '</div>',
        action('days-menu', f.days + ' days ⌄', 'pill'),
      ) +
      panel(
        'Largest shift',
        `<div class="shift"><img src="assets/insight-orb.png" alt=""><div>${top ? `<strong>${top.d > 0 ? '+' : ''}${top.d}<small> pts</small></strong><div>${esc(top.a.name)}</div>${spark(top.values, tones[top.a.type])}${action('asset/' + top.a.id, 'Inspect asset ↗', 'link')}` : 'Waiting for history'}</div></div>`,
      ) +
      '</div>' +
      '<div class="duo"><div>' +
      calendar() +
      panel(
        'Asset changes',
        leaders
          .slice(0, 6)
          .map(({ a, values, d }) =>
            action(
              'asset/' + a.id,
              `<span>${esc(a.name)}</span>${spark(values, tones[a.type])}<b>${d > 0 ? '+' : ''}${d} pts</b>`,
              'movement',
            ),
          )
          .join('') || empty('Waiting for more history.'),
      ) +
      '</div><div>' +
      panel('Regional scores', regions.map(([r, g], i) => rank(r, g, i)).join('')) +
      panel('Risk distribution', breakdown(items, true)) +
      '</div></div>'
    );
  }
  function reports() {
    const days = rows.map((r) => r.mean),
      diff = days.at(-1) - days[0];
    return (
      header(
        'Portfolio report',
        rows[0].date + ' — ' + day() + ' · ' + (db.demo ? 'Demo data' : 'Local data'),
        action('csv', 'CSV ↓') + action('print', 'Print / PDF', 'solid'),
      ) +
      `<article class="card cover">${Instruments.panorama()}<div><h2 class="ct">Portfolio risk score</h2><strong>${average(items)}<small> / 100</small></strong><span>${diff > 0 ? '+' : ''}${diff} pts · ${rows.length} days</span><div class="cover-stats">${[
        [items.length, 'Assets'],
        [regions.length, 'Regions'],
        [alerts.filter((a) => !a.ack).length, 'Open alerts'],
      ]
        .map(([v, l]) => `<span><b>${v}</b>${l}</span>`)
        .join('')}</div></div></article>` +
      '<div class="report-panels">' +
      panel(
        'Portfolio trend',
        Instruments.plot(rows, [{ label: 'Mean', color: '#e73556', values: days }], 100, true),
        seriesKey('Peak', '#e73556', Math.max(...days)),
      ) +
      panel('Exposure', breakdown(items, true)) +
      panel(
        'Top regions',
        regions
          .slice(0, 5)
          .map(([r, g], i) => rank(r, g, i))
          .join(''),
      ) +
      '</div>' +
      panel(
        'Asset summary',
        items
          .map(
            (a) =>
              `<div class="reportrow"><b>${esc(a.name)}</b><span>${esc(a.region)}</span><span class="hazard" style="--tone:${tones[a.type]}">${icon(icons[a.type])}${types[a.type]}</span>${spark(traceValues(a), tones[a.type])}<span>${score(a)} · ${level(score(a))}</span><span>${status(a)}</span></div>`,
          )
          .join(''),
      )
    );
  }
  function activity() {
    const counts = new Map(),
      flagged = new Map();
    for (const a of db.assets)
      for (const [date, value] of a.history) {
        counts.set(date, (counts.get(date) || 0) + 1);
        if (value >= db.threshold) flagged.set(date, (flagged.get(date) || 0) + 1);
      }
    const days = d3.range(-111, 1).map(day);
    const peak = d3.max(days, (d) => flagged.get(d) || 0),
      max = peak || 1;
    return panel(
      'Flagged readings',
      `<div class="activity-peak"><strong>${peak}</strong> daily peak <span>Threshold · ${db.threshold}</span></div><div class="activity">${days.map((d) => `<button data-do="activity/${d}" aria-label="${d} · ${flagged.get(d) || 0} of ${counts.get(d) || 0} flagged" title="${d} · ${flagged.get(d) || 0} of ${counts.get(d) || 0} flagged" style="--amount:${(100 * (flagged.get(d) || 0)) / max}%"></button>`).join('')}</div><div class="scale"><span>${days[0]}</span><span>Today</span></div>`,
      `<small>${d3.sum(days, (d) => flagged.get(d) || 0).toLocaleString()} in 16 weeks</small>`,
    );
  }
  function dataView() {
    return (
      header('Portfolio data', 'Stored in this browser', action('backup', 'Backup ↓', 'solid')) +
      '<div class="duo data-layout"><div>' +
      panel(
        db.demo ? 'Demo portfolio' : 'My portfolio',
        `<div class="archive-hero"><div><strong>${db.assets.length}</strong> assets<small>${d3.sum(db.assets, (a) => a.history.length).toLocaleString()} readings</small></div>${Art.archive()}</div><div class="tools">${action('add', '＋ Add asset')}${action('clear', 'Start empty')}${action('demo', 'Restore demo')}</div>`,
      ) +
      activity() +
      '</div><div>' +
      panel(
        'Import portfolio',
        `<label class="upload"><input type="file" id="upload" aria-label="Import portfolio" accept=".csv,.json,text/csv,application/json"><svg viewBox="0 0 120 80" aria-hidden="true"><g transform="rotate(-15 60 50)"><rect x="28" y="7" width="46" height="59" rx="7" fill="#ffc4ba"/><path d="M37 22h27m-27 8h20" stroke="#fff" stroke-width="3"/></g><g transform="rotate(12 60 50)"><rect x="47" y="6" width="46" height="59" rx="7" fill="#60cbbc"/><path d="M56 20h26m-26 8h20" stroke="#fff" stroke-width="3"/></g><path d="M19 36Q19 31 25 31H95Q101 31 101 36L96 68Q95 73 90 73H30Q25 73 24 68Z" fill="#ffffffdb" stroke="#d5e5e7"/><path d="M60 62V43M51 52l9-9 9 9" fill="none" stroke="#233c40" stroke-width="2.5" stroke-linecap="round"/></svg>Drop a file or browse<small>CSV register or JSON backup</small></label><div id="error" role="alert"></div><div class="tools">${action('template', 'CSV template ↓')}${action('format', 'JSON format ↗')}</div>`,
      ) +
      footprint(db.assets) +
      '</div></div>'
    );
  }
  function preview(limit) {
    const scores = db.assets.map(score);
    return `<div class="limit"><div><output>${limit}</output><small>/ 100</small><div>${scores.filter((v) => v >= limit).length} of ${scores.length} flagged</div></div>${Instruments.meter(limit)}</div>${Art.histogram(scores, limit)}`;
  }
  function guide() {
    return Object.entries(colors)
      .map(([name, c], i) => {
        const scores = db.assets.map(score).filter((v) => level(v) === name);
        const count = scores.length;
        const lo = [0, 35, 65, 85][i],
          hi = [34, 64, 84, 100][i];
        const bins = d3
          .range(12)
          .map((k) => scores.filter((v) => Math.floor(((v - lo) * 12) / (hi - lo + 1)) === k).length);
        const max = d3.max(bins) || 1;
        const interval = ['0–34', '35–64', '65–84', '85–100'][i];
        return `<div class="grade"><span class="grade-art" style="--tone:${c}">${bins.map((n) => `<i style="height:${6 + (92 * n) / max}%;opacity:${n ? 1 : 0.24}"></i>`).join('')}</span><b>${name}</b><span>${interval}</span><small>${count} assets</small></div>`;
      })
      .join('');
  }
  function settings() {
    return (
      header('Settings', 'Local preferences', action('data', 'Portfolio data ↗', 'solid')) +
      '<form id="prefs"><div class="duo"><div>' +
      panel(
        'Alert threshold',
        `<div id="preview">${preview(db.threshold)}</div><input aria-label="Alert threshold" type="range" min="1" max="100" value="${db.threshold}"><div class="scale"><span>1</span><span>100</span></div><p>Flag assets at or above this score.</p><button class="solid">Save changes</button>`,
      ) +
      '</div><div>' +
      panel('Score guide', guide()) +
      panel(
        'Motion',
        `<label class="motion"><input type="checkbox" ${document.body.classList.contains('still') ? 'checked' : ''}><span>Reduce motion</span><i></i><div class="motion-art">${landscape('water')}</div></label>`,
      ) +
      '</div></div></form>'
    );
  }
  try {
    document.body.classList.toggle('still', localStorage.getItem('sentry.motion') === 'off');
  } catch {}
  function matches(a) {
    const q = f.query.trim().toLowerCase();
    return (
      (!f.region || a.region === f.region) &&
      (!f.id || a.id === f.id) &&
      [a.name, a.region, a.id, types[a.type]].some((v) => v.toLowerCase().includes(q))
    );
  }
  function render() {
    view = Object.hasOwn(names, location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
    work.dataset.page = view;
    document.title = names[view] + ' · Sentry';
    all('.nav a').forEach((a) => {
      const on = a.dataset.view === view;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const admin = ['data', 'settings'].includes(view);
    if (admin) $('.filter-toggle').setAttribute('aria-expanded', 'false');
    $('.filters').innerHTML = filters()
      .map(([k, title, list]) => select(k, title, list, f[k], 'dd'))
      .join('');
    $('.filters').hidden = admin;
    $('.filter-toggle').hidden = admin;
    $('.filter-toggle').classList.toggle('scoped', Boolean(f.region || f.type || f.id || f.days !== '90'));
    items = db.assets
      .filter((a) => matches(a) && (!f.type || a.type === f.type))
      .sort((a, b) => score(b) - score(a));
    alerts = items.filter((a) => score(a) >= db.threshold);
    $('.bell i').hidden = !alerts.some((a) => !a.ack);
    regions = Array.from(d3.group(items, (a) => a.region)).sort((a, b) => average(b[1]) - average(a[1]));
    rows = series(items, +f.days, db.threshold);
    const none = !items.length && !admin;
    const base = !none && ['overview', 'map'].includes(view);
    all('.view').forEach((el) => el.classList.toggle('on', base ? el.dataset.view === view : el === work));
    const filtered = f.query || f.type || f.id || f.region;
    $('#warning').textContent = warning;
    $('.context').innerHTML = !admin
      ? (db.demo ? action('data', 'Demo data', 'demo') : '') +
        (filtered ? action('reset', 'Clear filters ×', 'reset') : '')
      : '';
    if (base) {
      $('.view.on .subtitle').textContent =
        view === 'overview'
          ? 'Environmental exposure across ' +
            items.length +
            (items.length === 1 ? ' asset' : ' assets') +
            ' in ' +
            regions.length +
            (regions.length === 1 ? ' region.' : ' regions.')
          : 'Select a pin to inspect a location. Numbers show asset counts.';
      updateOverview();
    } else if (none) {
      work.innerHTML =
        header(names[view], '') +
        panel(
          db.assets.length ? 'No matching assets' : 'Your portfolio is empty',
          `<div class="emptyart">${landscape('water')}</div><div class="tools">${db.assets.length ? action('reset', 'Clear filters', 'solid') : action('add', 'Add asset', 'solid') + action('data', 'Portfolio data')}</div>`,
        );
    } else
      work.innerHTML = {
        assets: assetsView,
        alerts: alertView,
        insights,
        reports,
        data: dataView,
        settings,
      }[view]();
    if (!base && !none) drawGlobe();
  }
  $('.main').insertAdjacentHTML('afterbegin', '<p id="warning" role="alert"></p>');
  $('.topbar').insertAdjacentHTML('beforeend', '<div class="context"></div>');
  all('.logo').forEach((el) => clickable(el, 'home', 'Sentry home'));
  all('.nav a').forEach((a) =>
    a.insertAdjacentHTML(
      'beforeend',
      `<span class="nav-caption">${{ overview: 'Home', map: 'Map', insights: 'Insights' }[a.dataset.view] || names[a.dataset.view]}</span>`,
    ),
  );
  work.addEventListener('pointermove', (e) => {
    const mark = e.target.closest('.hit');
    if (!mark) return;
    const box = mark.closest('.plot'),
      tip = box.querySelector('.readout');
    tip.textContent = mark.dataset.label;
    tip.style.left =
      Math.max(
        0,
        Math.min(
          box.clientWidth - tip.offsetWidth,
          e.clientX - box.getBoundingClientRect().left - tip.offsetWidth / 2,
        ),
      ) + 'px';
  });
  function dialog(title, body) {
    $('.chart-tip')?.classList.remove('on');
    modal.innerHTML = `<div class="chead"><h2 id="modal-title">${esc(title)}</h2>${action('dismiss', '×', 'dismiss')}</div>${body}`;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  const status = (a) => (score(a) < db.threshold ? 'Below threshold' : a.ack ? 'Reviewed' : 'Open');
  function detail(a) {
    const values = series([a], +f.days, db.threshold).map((r) => r.mean);
    dialog(
      a.name,
      `<div class="asset-art">${landscape(a.type)}<strong>${score(a)}<small> / 100</small></strong></div><div class="detail-meta"><span class="hazard" style="--tone:${tones[a.type]}">${icon(icons[a.type])}${types[a.type]}</span><span>${esc(a.region)}</span><b style="color:${colors[level(score(a))]}">${level(score(a))}</b></div>
 <div class="detail-trend"><span>${values.length} days<small>${a.history.at(-1)[0]} · ${status(a)}</small></span>${spark(values, tones[a.type])}</div><div class="tools">${action('edit/' + a.id, 'Edit asset', 'solid')}${score(a) >= db.threshold ? action('ack/' + a.id, a.ack ? 'Reopen' : '✓ Review') : ''}${action('locate/' + a.id, 'Locate ↗')}</div>
 <details><summary>Reading history · ${a.history.length}</summary><p>#${a.id} · ${a.lat}°, ${a.lon}°</p>${a.history
   .slice()
   .reverse()
   .map(([date, v]) => bar(date, v))
   .join('')}</details>`,
    );
  }
  function editor(a) {
    const field = (name, title, value = '', attrs = '') =>
      `<label>${title}<input required name="${name}" value="${esc(value)}" maxlength="60" ${attrs}></label>`;
    dialog(
      a ? 'Edit asset' : 'Add asset',
      `<div id="edit-art">${landscape(a?.type || 'wildfire')}</div><form id="editor">
 ${field('name', 'Asset name', a?.name, 'pattern=".*\\S.*"')}${field('region', 'Region', a?.region, 'pattern=".*\\S.*"')}
 <div class="pair">${field('lat', 'Latitude', a?.lat, 'type="number" step="any" min="-90" max="90"')}${field('lon', 'Longitude', a?.lon, 'type="number" step="any" min="-180" max="180"')}</div>
 <div class="pair"><label>Risk type${select('type', '', Object.entries(types), a?.type)}</label>${field('score', 'Score today', a ? score(a) : '', 'type="number" min="0" max="100"')}</div>
 <p>One score per UTC day. Saving replaces today’s reading.</p>
 <div class="tools"><button class="solid">Save asset</button></div></form>${a ? action('delete/' + a.id, 'Remove asset', 'danger') : ''}`,
    );
    $('#editor').onsubmit = (e) => {
      e.preventDefault();
      if (!a && db.assets.length >= 2000)
        return dialog('Portfolio limit', '<p>This portfolio already contains 2,000 assets.</p>');
      const d = Object.fromEntries(new FormData(e.target)),
        v = Number(d.score);
      const asset = {
        id:
          a?.id || Array.from(crypto.getRandomValues(new Uint32Array(3)), (x) => x.toString(36)).join('-'),
        name: d.name.trim(),
        region: d.region.trim(),
        lat: +d.lat,
        lon: +d.lon,
        type: d.type,
        history: [...(a?.history || []).filter((r) => r[0] !== day()), [day(), v]],
        ack: !!(a?.ack && score(a) === v && a.type === d.type),
      };
      if (a) Object.assign(a, asset);
      else db.assets.push(asset);
      reset();
      save('Asset saved');
      if (!a) go('assets');
    };
  }
  function confirmReplace(next) {
    dialog(
      'Replace portfolio?',
      `<p>This replaces all ${db.assets.length} assets and the alert threshold with ${next.assets.length} ${next.demo ? 'demo ' : ''}assets.</p><div class="tools">${action('backup', 'Backup ↓')}<button class="solid" id="confirm">Replace portfolio</button></div>`,
    );
    $('#confirm').onclick = () => {
      db = next;
      reset();
      save('Portfolio replaced');
      go('assets');
    };
  }
  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = 'Sentry-' + day() + '-' + name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  function csv() {
    const safe = (v) => (typeof v === 'string' && /^\s*[=+@-]/.test(v) ? "'" + v : v);
    const data = items.map((a) =>
      [
        a.id,
        a.name,
        a.region,
        a.lat,
        a.lon,
        types[a.type],
        score(a),
        level(score(a)),
        a.history.at(-1)[0],
        status(a),
        db.demo ? 'Demo' : 'Local',
      ].map(safe),
    );
    download(
      'assets.csv',
      '\ufeff' +
        d3.csvFormatRows([
          [
            'ID',
            'Asset',
            'Region',
            'Latitude',
            'Longitude',
            'Risk',
            'Score',
            'Level',
            'Date',
            'Alert',
            'Portfolio',
          ],
          ...data,
        ]),
      'text/csv',
    );
  }
  async function share() {
    const summary = `Sentry · ${db.demo ? 'Demo · ' : ''}${day()}\n${items.length} assets · ${regions.length} regions\nRisk score ${average(items)}/100 · ${alerts.filter((a) => !a.ack).length} open alerts`;
    try {
      if (navigator.share) return await navigator.share({ text: summary });
      await navigator.clipboard.writeText(summary);
      toast('Summary copied');
    } catch (e) {
      if (e.name !== 'AbortError') {
        dialog('Copy summary', '<textarea readonly></textarea>');
        $('textarea').value = summary;
        $('textarea').select();
      }
    }
  }
  function showGroup(g) {
    dialog('Location assets', g.map(assetRow).join(''));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button,[data-do]');
    if (!b) return;
    if (b.dataset.zoom) {
      const m = maps[view === 'map' ? 1 : 0],
        z = b.dataset.zoom;
      if (z === 'reset') m.reset();
      else m.setZoom(m.zoom * (z === 'in' ? 1.5 : 1 / 1.5));
      return;
    }
    if (b.dataset.pin !== undefined) {
      site = +b.dataset.pin;
      if (view === 'overview' || innerWidth <= 1100) {
        $('#site').hidden = true;
        showGroup(groups[site]);
        site = null;
      } else updateMaps();
      return;
    }
    if (b.matches('.close')) {
      site = null;
      $('#site').hidden = true;
      return;
    }
    if (b.matches('.share')) return share();
    if (b.matches('.export')) return csv();
    if (b.matches('.pill'))
      return dialog(
        'Trend period',
        `<div class="tools">${filters()[3][2]
          .map(([d, label]) => action('days/' + d, label, d === f.days ? 'solid' : 'soft'))
          .join('')}</div>`,
      );
    const [cmd, id] = (b.dataset.do || '').split('/');
    const a = db.assets.find((a) => a.id === id);
    if (Object.hasOwn(names, cmd)) {
      highOnly = false;
      go(cmd);
      return;
    }
    switch (cmd) {
      case 'prev':
      case 'next':
        page += cmd === 'next' ? 1 : -1;
        render();
        ($('.pager')?.closest('.panel') || $('.panel')).scrollIntoView({ block: 'start' });
        break;
      case 'filters': {
        const expanded = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', String(expanded));
        break;
      }
      case 'home':
        reset();
        go('overview');
        break;
      case 'whole-map':
        reset();
        go('map');
        break;
      case 'layer':
        maps[1].density = id === 'density';
        site = null;
        $('#site').hidden = true;
        layerKey();
        maps[1].schedule();
        break;
      case 'activity': {
        const readings = db.assets
          .flatMap((a) => {
            const entry = a.history.find(([date]) => date === id);
            return entry ? [{ name: a.name, value: entry[1] }] : [];
          })
          .sort((a, b) => b.value - a.value);
        dialog(
          id,
          `<p>${readings.filter((a) => a.value >= db.threshold).length} flagged · ${readings.length} readings</p>` +
            readings.map((a) => bar(a.name, a.value)).join(''),
        );
        break;
      }
      case 'level': {
        const subset = items.filter((a) => level(score(a)) === id);
        dialog(
          id + ' risk · ' + subset.length,
          subset.map(assetRow).join('') || empty('No assets at this level.'),
        );
        break;
      }
      case 'reading': {
        const r = rows[id];
        dialog(
          r.date,
          `<div class="reportscore">${r.mean}<small>Mean score</small></div><p>${r.count} monitored · ${r.alerts} at or above threshold</p>${Object.keys(
            colors,
          )
            .map((l) => bar(l, r.values.filter((v) => level(v) === l).length, r.count))
            .join('')}`,
        );
        break;
      }
      case 'asset':
        detail(a);
        break;
      case 'dismiss':
        modal.close();
        break;
      case 'add':
        editor();
        break;
      case 'edit':
        editor(a);
        break;
      case 'delete':
        dialog(
          'Remove ' + a.name + '?',
          `<p>This also deletes its reading history.</p>${action('remove/' + id, 'Remove asset', 'solid')}`,
        );
        break;
      case 'remove':
        db.assets = db.assets.filter((x) => x !== a);
        reset();
        save('Asset removed');
        break;
      case 'ack':
        a.ack = !a.ack;
        save(a.ack ? 'Alert reviewed' : 'Alert reopened');
        break;
      case 'group':
        showGroup(groups[site]);
        break;
      case 'locate':
        modal.close();
        reset();
        f.id = a.id;
        site = 0;
        maps[1].reset();
        go('map');
        break;
      case 'type':
        f.type = f.type === id ? '' : id;
        site = null;
        highOnly = false;
        go('assets');
        break;
      case 'region':
        f.region = regions[id][0];
        site = null;
        highOnly = false;
        go('assets');
        break;
      case 'high':
        highOnly = true;
        go('assets');
        break;
      case 'all':
        highOnly = false;
        render();
        break;
      case 'open':
        tab = 'Open';
        go('alerts');
        break;
      case 'tab':
        tab = id;
        render();
        break;
      case 'sort':
        sort = id;
        render();
        break;
      case 'days':
        f.days = id;
        modal.close();
        render();
        break;
      case 'reset':
        reset();
        render();
        break;
      case 'print':
        window.print();
        break;
      case 'csv':
        csv();
        break;
      case 'backup':
        download('portfolio.json', JSON.stringify(db), 'application/json');
        break;
      case 'demo':
        confirmReplace(demo());
        break;
      case 'clear':
        confirmReplace({ assets: [], threshold: db.threshold, demo: false });
        break;
      case 'template':
        download(
          'template.csv',
          'ID,Asset,Region,Latitude,Longitude,Risk,Score,Date\nA1,Station,Europe,50,14,heat,62,' + day(),
          'text/csv',
        );
        break;
      case 'format':
        dialog(
          'Sentry JSON',
          `<p>Use unique IDs and increasing UTC dates. Scores are whole numbers from 0 to 100. Risk types are flood, heat, wildfire and water.</p><pre>${JSON.stringify({ demo: false, threshold: 75, assets: [{ id: 'A1', name: 'Station', region: 'Europe', lat: 50, lon: 14, type: 'heat', history: [[day(), 62]] }] }, null, 2)}</pre>`,
        );
        break;
    }
  });
  document.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.matches('#editor select')) $('#edit-art').innerHTML = landscape(el.value);
    if (el.closest('.filters')) {
      f[el.name] = el.value;
      site = null;
      highOnly = false;
      render();
      $('.filters [name="' + el.name + '"]').focus();
    } else if (el.id === 'upload' && el.files[0]) {
      const file = el.files[0];
      try {
        if (file.size > 50000000) throw Error('Choose a file under 50 MB.');
        const contents = await file.text();
        const data = /\.csv$/i.test(file.name)
          ? Portfolio.parseCsv(contents, db.threshold)
          : validate(JSON.parse(contents));
        if (el.isConnected) confirmReplace(data);
      } catch (err) {
        if (el.isConnected)
          $('#error').textContent = err instanceof SyntaxError ? 'Invalid JSON file.' : err.message;
      }
      el.value = '';
    }
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'prefs') return;
    e.preventDefault();
    db.threshold = Number($('#prefs input').value);
    const still = $('#prefs [type=checkbox]').checked;
    document.body.classList.toggle('still', still);
    try {
      localStorage.setItem('sentry.motion', still ? 'off' : 'on');
    } catch {}
    save('Settings saved');
  });
  document.addEventListener('input', (e) => {
    if (e.target.type === 'range') $('#preview').innerHTML = preview(+e.target.value);
    if (e.target.type === 'search') {
      f.query = e.target.value;
      site = null;
      highOnly = false;
      if (['data', 'settings'].includes(view)) go('assets');
      else render();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !modal.open && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
      e.preventDefault();
      $('.search input').focus();
    }
    if (e.key === 'Escape' && !modal.open) {
      if ($('.filter-toggle').getAttribute('aria-expanded') === 'true') {
        $('.filter-toggle').setAttribute('aria-expanded', 'false');
        $('.filter-toggle').focus();
      }
      site = null;
      $('#site').hidden = true;
    }
  });
  addEventListener('hashchange', () => {
    modal.close();
    render();
    scrollTo(0, 0);
  });
  render();
})();
