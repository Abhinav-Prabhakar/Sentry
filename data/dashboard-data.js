// Chart objects retain their identity so D3 mounts can refresh in place.
window.DASHBOARD_DATA = {
  kpis: [
    ['#f3b52a', '#fde3b8', 'high or critical'],
    ['#e2385a', '#fbc7d1', 'above threshold'],
    ['#17b9c6', '#bdeef0', 'monitored'],
  ].map(([color, fill, label]) => ({ color, fill, label })),
  portfolioScore: { max: 100 },
  portfolioTrend: {},
  riskTrend: {},
  distribution: {},
};

const Portfolio = (() => {
  const types = { wildfire: 'Wildfire', flood: 'Flood', water: 'Water stress', heat: 'Extreme heat' };
  const level = (s) => (s >= 85 ? 'Critical' : s >= 65 ? 'High' : s >= 35 ? 'Moderate' : 'Low');
  const day = (offset = 0) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  const score = (a) => a.history.at(-1)[1];
  const average = (items) => Math.round(d3.mean(items, score) || 0);
  function demo() {
    const sites = [
      ['Prague', 'Europe', 50, 14, 'heat', 76],
      ['Krasnoyarsk', 'North Asia', 56, 93, 'wildfire', 64],
      ['Harbin', 'East Asia', 46, 127, 'heat', 42],
      ['Riyadh', 'Middle East', 24.7, 46.7, 'heat', 83],
      ['Cairo', 'North Africa', 30, 31, 'water', 85],
      ['Chengdu', 'East Asia', 30.6, 104, 'flood', 93],
      ['Lisbon', 'Europe', 38.7, -9, 'wildfire', 37],
      ['Bangkok', 'Southeast Asia', 13.7, 100.5, 'flood', 88],
      ['Accra', 'West Africa', 5.6, -0.2, 'water', 55],
      ['Mumbai', 'South Asia', 19, 72, 'flood', 78],
    ];
    const assets = sites.flatMap(([city, region, lat, lon, type, end], i) =>
      ['Operations', 'Terminal', 'Depot', 'Station'].map((unit, j) => {
        const target = end + [0, -12, 4, -6][j],
          id = i * 4 + j;
        function curve(t) {
          return (
            9 * Math.sin(t * 0.089 + i * 0.27) +
            5 * Math.cos(t * 0.18 + j) +
            3 * Math.sin(t * 0.7 + i) +
            2 * Math.sin(t * 1.7 + j)
          );
        }
        const history = Array.from({ length: 180 }, (_, n) => {
          const t = n - 179;
          return [day(t), Math.max(0, Math.min(100, Math.round(target + curve(t) - curve(0) + t * 0.095)))];
        });
        return {
          name: city + ' ' + unit,
          region,
          lat,
          lon,
          type,
          history,
          id: String(id + 2841),
          ack: false,
        };
      }),
    );
    return { assets, demo: true, threshold: 75 };
  }
  function validate(data) {
    const ids = new Set();
    if (
      !Array.isArray(data?.assets) ||
      data.assets.length > 2000 ||
      typeof data.demo !== 'boolean' ||
      !Number.isInteger(data.threshold) ||
      data.threshold < 1 ||
      data.threshold > 100
    )
      throw Error('Expected a Sentry backup with assets and a threshold from 1 to 100.');
    const assets = data.assets.map((a, i) => {
      const fail = () => {
        throw Error('Invalid asset or dated score in row ' + (i + 1) + '.');
      };
      if (
        !a ||
        !['name', 'region', 'id'].every(
          (k) => typeof a[k] === 'string' && a[k].trim() && a[k].length <= 60,
        ) ||
        !/^[-a-zA-Z0-9_]+$/.test(a.id) ||
        ids.has(a.id) ||
        !Object.hasOwn(types, a.type) ||
        typeof a.type !== 'string' ||
        !Number.isFinite(a.lat) ||
        Math.abs(a.lat) > 90 ||
        !Number.isFinite(a.lon) ||
        Math.abs(a.lon) > 180 ||
        !Array.isArray(a.history) ||
        !a.history.length
      )
        fail();
      ids.add(a.id);
      let last = '';
      for (const pair of a.history) {
        if (!Array.isArray(pair) || pair.length !== 2) fail();
        const [date, v] = pair;
        if (
          typeof date !== 'string' ||
          !/^\d{4}-\d\d-\d\d$/.test(date) ||
          date <= last ||
          date > day() ||
          !Number.isFinite(Date.parse(date)) ||
          new Date(date).toISOString().slice(0, 10) !== date ||
          !Number.isInteger(v) ||
          v < 0 ||
          v > 100
        )
          fail();
        last = date;
      }
      const { name, region, id, type, lat, lon, history } = a;
      return { name, region, id, type, lat, lon, history, ack: a.ack === true };
    });
    return { assets, demo: data.demo, threshold: data.threshold };
  }
  // Latest known score per UTC day. Never backfill before an asset's first reading.
  function series(items, days, threshold) {
    const cursors = items.map(() => -1);
    return d3
      .range(1 - days, 1)
      .map((t) => {
        const date = day(t),
          values = [];
        items.forEach(({ history }, i) => {
          while (history[cursors[i] + 1]?.[0] <= date) cursors[i]++;
          if (cursors[i] >= 0) values.push(history[cursors[i]][1]);
        });
        const high = values.filter((v) => v >= 65).length;
        return {
          date,
          values,
          high,
          count: values.length,
          alerts: values.filter((v) => v >= threshold).length,
          mean: Math.round(d3.mean(values) || 0),
        };
      })
      .filter((r) => r.count);
  }
  function charts(rows) {
    const D = window.DASHBOARD_DATA;
    const dates = rows.map((r) => r.date),
      scores = rows.map((r) => r.mean),
      peak = Math.max(0, d3.maxIndex(scores)),
      mid = Math.floor(rows.length / 2);
    D.portfolioScore.value = scores.at(-1) || 0;
    D.kpis.forEach((k, i) => (k.values = rows.map((r) => r[['high', 'alerts', 'count'][i]])));
    D.exposure = d3.range(Math.min(28, rows.length)).map((i) => {
      const row = rows[Math.round((i * (rows.length - 1)) / Math.max(1, Math.min(27, rows.length - 1)))];
      const sorted = row.values.slice().sort((a, b) => b - a);
      const levels = d3
        .range(22)
        .map((n) => level(sorted[Math.floor((n * sorted.length) / 22)]).toLowerCase());
      return { week: row.date, assets: 22, levels, high: row.high, total: row.count };
    });
    const trend = {
      dates,
      score: scores,
      volume: rows.map((r) => (100 * r.high) / r.count),
      yDomain: [0, 100],
      highlight: [dates[Math.floor(mid * 0.55)], dates[Math.floor(mid * 1.45)]],
      annotation: {
        date: dates[peak],
        label: 'Peak',
        value: scores[peak],
        sub: 'On',
        subValue: dates[peak]?.slice(5),
      },
    };
    Object.assign(D.portfolioTrend, trend);
    Object.assign(D.riskTrend, trend, { yTicks: [0, 25, 50, 75, 100] });
  }
  // CSV can contain multiple dated scores for one asset, in any order.
  function parseCsv(text, threshold) {
    const records = d3.csvParse(text.replace(/^\uFEFF/, ''));
    const fields = ['ID', 'Asset', 'Region', 'Latitude', 'Longitude', 'Risk', 'Score', 'Date'];
    if (!records.length || !fields.every((k) => records.columns.includes(k)))
      throw Error('Check the column names against the CSV template.');
    const byId = new Map();
    for (const [i, r] of records.entries()) {
      if (!fields.every((k) => r[k]?.trim())) throw Error('Missing value on CSV row ' + (i + 2) + '.');
      const type = Object.keys(types).find((t) =>
        [t, types[t].toLowerCase()].includes(r.Risk.trim().toLowerCase()),
      );
      const id = r.ID.trim(),
        attrs = {
          name: r.Asset.trim(),
          region: r.Region.trim(),
          lat: Number(r.Latitude),
          lon: Number(r.Longitude),
          type,
        };
      const old = byId.get(id);
      if (old && Object.keys(attrs).some((k) => old[k] !== attrs[k]))
        throw Error('Conflicting details for asset ' + id + '.');
      const a = old || { ...attrs, id, history: [], ack: r.Alert === 'Reviewed' };
      a.history.push([r.Date.trim(), Number(r.Score)]);
      byId.set(id, a);
    }
    const assets = Array.from(byId.values());
    assets.forEach((a) => a.history.sort(([a], [b]) => a.localeCompare(b)));
    return validate({ assets, threshold, demo: records.some((r) => r.Portfolio === 'Demo') });
  }
  return { types, level, day, score, average, demo, validate, series, charts, parseCsv };
})();
