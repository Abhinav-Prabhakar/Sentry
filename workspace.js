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
        el.click();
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
          `<div class="chip"><i style="background:${c}"></i>${l}<s>${items.filter((a) => level(score(a)) === l).length}</s></div>`,
      )
      .join('');
    $('.ins1').textContent =
      rows.length > 1
        ? `Risk score ${rows[0].mean} → ${v} over ${rows.length} days`
        : 'First portfolio reading';
    $('.ins2').textContent = 'Line · mean score    /    Bars · % high or critical';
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
    redrawCharts();
  }
  function assetRow(a) {
    const l = level(score(a)),
      c = colors[l];
    return action(
      'asset/' + a.id,
      `<span class="ic" style="color:${c};background:${c}15">${icon(icons[a.type])}</span><span class="rtext"><span class="rt">${esc(a.name)}</span><span class="rs">${esc(a.region)} · ${types[a.type]}</span></span><span class="tag" style="color:color-mix(in srgb,${c},black 28%);background:${c}15">${l}</span><span class="ago">${score(a)} / 100 ↗</span>`,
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
  function assetsView() {
    let list = items.filter((a) => !highOnly || score(a) >= 65);
    if (sort === 'Name') list.sort((a, b) => a.name.localeCompare(b.name));
    return (
      header(
        'Asset portfolio',
        items.length + ' assets · ' + regions.length + ' regions',
        action('add', '＋ Add asset', 'solid'),
      ) +
      tiles() +
      panel(
        highOnly ? 'High & critical' : 'Asset register',
        (highOnly ? action('all', 'Show all') : '') +
          (paginate(list, assetRow) || empty('No assets in this range.')),
        segments(['Risk', 'Name'], sort, 'sort'),
      )
    );
  }
  function alertView() {
    const list = alerts.filter((a) => a.ack === (tab === 'Reviewed'));
    const pct = alerts.length
      ? Math.round((100 * alerts.filter((a) => a.ack).length) / alerts.length)
      : 100;
    return (
      header('Alert inbox', 'Scores of ' + db.threshold + ' or higher', action('settings', 'Threshold ↗')) +
      `<div class="split"><div>` +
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
        `<div class="dial" style="--p:${pct}%"><span>${pct}%</span></div><p>${alerts.filter((a) => a.ack).length} of ${alerts.length} reviewed</p>${Object.entries(
          types,
        )
          .map(([t, label]) =>
            bar(label, alerts.filter((a) => a.type === t && !a.ack).length, alerts.length),
          )
          .join('')}`,
        '<small>Open by risk</small>',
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
  function insights() {
    const leaders = items
      .map((a) => {
        const values = series([a], +f.days, db.threshold).map((r) => r.mean);
        return { a, values, d: score(a) - values[0] };
      })
      .filter((x) => x.values.length > 1)
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    return (
      header(
        'Risk intelligence',
        'Mean scores · Last ' + f.days + ' days',
        action('reports', 'Reports ↗', 'solid'),
      ) +
      calendar() +
      '<div class="split">' +
      panel(
        'Largest changes',
        leaders
          .slice(0, 8)
          .map(({ a, values, d }) =>
            action(
              'asset/' + a.id,
              `<span>${esc(a.name)}</span>${spark(values, d < 0 ? '#22a35a' : '#df3555')}<b>${d > 0 ? '+' : ''}${d} pts</b>`,
              'movement',
            ),
          )
          .join('') || empty('Waiting for more history.'),
      ) +
      panel('Regional scores', regions.map(([r, g], i) => regionRow(r, g, i)).join('')) +
      '</div>'
    );
  }
  function reports() {
    return (
      header(
        'Portfolio report',
        day() + ' · ' + (db.demo ? 'Demo data' : 'Local data'),
        action('csv', 'CSV ↓') + action('print', 'Print / PDF', 'solid'),
      ) +
      `<div class="split"><div>` +
      panel(
        'Risk score',
        `<div class="reportscore">${average(items)}<small>/100</small>${spark(rows.map((r) => r.mean))}</div><p>${rows[0].date} — ${day()} · ${items.length} assets · ${alerts.filter((a) => !a.ack).length} open alerts</p>`,
      ) +
      '</div>' +
      panel(
        'Exposure',
        Object.keys(colors)
          .map((l) => bar(l, items.filter((a) => level(score(a)) === l).length, items.length))
          .join(''),
      ) +
      '</div>' +
      panel(
        'Asset summary',
        items
          .map(
            (a) =>
              `<div class="reportrow"><b>${esc(a.name)}</b><span>${esc(a.region)}</span><span>${types[a.type]}</span><span>${score(a)} · ${level(score(a))}</span><span>${status(a)}</span></div>`,
          )
          .join(''),
      )
    );
  }
  function dataView() {
    return (
      header('Portfolio data', 'Stored in this browser', action('backup', 'Backup ↓', 'solid')) +
      '<div class="split">' +
      panel(
        db.demo ? 'Demo portfolio' : 'My portfolio',
        `<div class="reportscore">${db.assets.length}<small>assets</small>${Art.archive()}</div><p>${db.demo ? 'Includes simulated readings. Start empty to use your own portfolio.' : 'Back up your data before clearing browser storage.'}</p><div class="tools">${action('add', 'Add asset')}${action('clear', 'Start empty')}${action('demo', 'Restore demo')}</div>`,
      ) +
      panel(
        'Import portfolio',
        `<p>Choose a CSV register or a Sentry JSON backup. Review the asset count before replacing this portfolio.</p><input type="file" id="upload" aria-label="Import portfolio" accept=".csv,.json,text/csv,application/json"><p id="error" role="alert"></p><div class="tools">${action('template', 'CSV template ↓')}${action('format', 'JSON format ↗')}</div>`,
      ) +
      '</div>'
    );
  }
  function preview(limit) {
    const scores = db.assets.map(score);
    return `<div class="chead"><output>${limit}</output><small>${scores.filter((v) => v >= limit).length} of ${scores.length} assets flagged</small></div>${Art.histogram(scores, limit)}`;
  }
  function settings() {
    return (
      header('Settings', 'Local preferences', action('data', 'Portfolio data ↗', 'solid')) +
      '<div class="split">' +
      panel(
        'Alert threshold',
        `<form id="prefs"><div id="preview">${preview(db.threshold)}</div><input aria-label="Alert threshold" type="range" min="1" max="100" value="${db.threshold}"><p>Assets at or above this score appear in your inbox.</p><label class="check"><input type="checkbox" ${document.body.classList.contains('still') ? 'checked' : ''}> Reduce motion</label><button class="solid">Save changes</button></form>`,
      ) +
      panel(
        'Score guide',
        `<p>Portfolio scores are equal-weight averages of the latest asset readings. The date filter sets the history window.</p>${['Low · 0–34', 'Moderate · 35–64', 'High · 65–84', 'Critical · 85–100'].map((l, i) => `<p class="key"><i style="background:${Object.values(colors)[i]}"></i>${l}</p>`).join('')}`,
      ) +
      '</div>'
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
    document.title = names[view] + ' · Sentry';
    all('.nav a').forEach((a) => {
      const on = a.dataset.view === view;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const admin = ['data', 'settings'].includes(view);
    $('.filters').innerHTML = filters()
      .map(([k, title, list]) => select(k, title, list, f[k], 'dd'))
      .join('');
    $('.filters').hidden = admin;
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
  }
  $('.main').insertAdjacentHTML('afterbegin', '<p id="warning" role="alert"></p>');
  $('.topbar').insertAdjacentHTML('beforeend', '<div class="context"></div>');
  function dialog(title, body) {
    modal.innerHTML = `<div class="chead"><h2 id="modal-title">${esc(title)}</h2>${action('dismiss', '×', 'dismiss')}</div>${body}`;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  const status = (a) => (score(a) < db.threshold ? 'Below threshold' : a.ack ? 'Reviewed' : 'Open');
  function detail(a) {
    const values = series([a], +f.days, db.threshold).map((r) => r.mean);
    dialog(
      a.name,
      `<div class="emptyart">${landscape(a.type)}</div><p>${esc(a.region)} · ${types[a.type]} · #${a.id}</p><div class="reportscore">${score(a)}<small>${level(score(a))}</small>${spark(values)}</div>
 <p>${a.history.at(-1)[0]} · ${status(a)}</p><div class="tools">${action('edit/' + a.id, 'Edit asset', 'solid')}${score(a) >= db.threshold ? action('ack/' + a.id, a.ack ? 'Reopen' : '✓ Review') : ''}${action('locate/' + a.id, 'Locate ↗')}</div>
 <details><summary>Reading history · ${a.history.length}</summary>${a.history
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
      `<form id="editor">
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
        $('.panel').scrollIntoView({ block: 'start' });
        break;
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
