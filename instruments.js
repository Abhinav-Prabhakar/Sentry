// Visual components shared by the portfolio views. Domain data stays in workspace.js.
const Instruments = (() => {
  const n = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join('');
  let serial = 0;
  const polar = (degree, r) => [
    Math.sin((degree * Math.PI) / 180) * r,
    -Math.cos((degree * Math.PI) / 180) * r,
  ];
  function ticks(radius, count, span = 360, start = 0) {
    return n(
      count,
      (i) =>
        `<path d="M${polar(start + (span * i) / count, radius)}L${polar(start + (span * i) / count, radius - (i % 5 ? 4 : 9))}" stroke="#9ba6ab" stroke-width=".9" opacity=".7"/>`,
    );
  }
  // A segmented dial with a fine engraved outer scale.
  function dial(parts, center, caption) {
    const sum = d3.sum(parts, (p) => p.value);
    const slices = d3
      .pie()
      .value((p) => p.value)
      .sort(null)(parts.filter((p) => p.value));
    const ring = d3.arc().innerRadius(71).outerRadius(89).padAngle(0.03).cornerRadius(4);
    return `<svg class="instrument" viewBox="-112 -112 224 224" role="img" aria-label="${center} ${caption}">
 ${ticks(106, 120)}<circle r="80" fill="none" stroke="#f4f5f5" stroke-width="18"/>
 ${slices.map((s) => `<path fill="${s.data.color}" d="${ring(s)}"><title>${s.data.label} · ${s.value}</title></path>`).join('')}
 <circle r="60" fill="#fff" stroke="#edf0f0" class="porcelain"/>
 <text text-anchor="middle" y="6" font-size="33" letter-spacing="-1.6">${sum ? center : '0'}</text>
 <text text-anchor="middle" y="26" fill="#717575" font-size="12">${caption}</text></svg>`;
  }
  function meter(value) {
    const arc = d3.arc().innerRadius(78).outerRadius(93).cornerRadius(2);
    return `<svg viewBox="-116 -112 232 132" class="meter" aria-hidden="true">${ticks(105, 80, 180, -90)}
 ${n(50, (i) => `<path d="${arc({ startAngle: -Math.PI / 2 + (i * Math.PI) / 50, endAngle: -Math.PI / 2 + ((i + 0.72) * Math.PI) / 50 })}" fill="${i * 2 < value ? d3.interpolateRgb('#ffbf85', '#df244e')(i / 49) : '#edf0f0'}"/>`)}
 <g transform="rotate(${value * 1.8 - 90})"><path fill="#252525" d="M-4 0 L0 -72 L4 0Z"/><circle r="8" fill="#252525"/><circle r="3" fill="white"/></g>
 <text x="-85" y="16" text-anchor="middle" font-size="11" fill="#777">0</text><text x="85" y="16" text-anchor="middle" font-size="11" fill="#777">100</text></svg>`;
  }
  // Align each series by date. Missing leading observations remain blank.
  function plot(rows, lines, max = 100, columns = false) {
    const id = 'plot' + serial++,
      w = 660,
      h = 206;
    const x = d3
      .scaleLinear()
      .domain([0, rows.length - 1])
      .range([42, w - 14]);
    const y = d3
      .scaleLinear()
      .domain([0, max || 1])
      .range([h, 14]);
    const grid = Array.from(new Set(d3.range(5).map((i) => Math.round(((max || 1) * i) / 4))))
      .map(
        (v) =>
          `<text x="26" text-anchor="end" y="${y(v) + 4}">${v}</text><path d="M40 ${y(v)}H650" stroke="#e9ecec" stroke-dasharray="3 4"/>`,
      )
      .join('');
    const traces = lines
      .map(({ values, color }, j) => {
        const p = values.map((v, i) => [x(rows.length - values.length + i), y(v)]);
        if (!p.length) return '';
        const [lastX, lastY] = p.at(-1);
        return `<defs><linearGradient id="${id}-${j}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity="${lines.length > 1 ? 0.16 : 0.29}"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>
 <path fill="url(#${id}-${j})" d="${d3
   .area()
   .x((d) => d[0])
   .y0(h)
   .y1((d) => d[1])
   .curve(d3.curveMonotoneX)(p)}"/>
 ${columns ? p.map(([x, y]) => `<path stroke="${color}" stroke-width="${Math.min(8, 320 / p.length)}" opacity=".36" d="M${x} ${h}V${y}"/>`).join('') : ''}
 <path d="${d3.line().curve(d3.curveMonotoneX)(p)}" fill="none" stroke="${color}" stroke-width="2.5"/>
 <circle cx="${lastX}" cy="${lastY}" r="8" fill="${color}" opacity=".17"/><circle cx="${lastX}" cy="${lastY}" r="4.5" fill="${color}" stroke="white" stroke-width="2"/>`;
      })
      .join('');
    const labels = Array.from(new Set(d3.range(6).map((i) => Math.round(((rows.length - 1) * i) / 5))))
      .map(
        (i) =>
          `<text x="${Math.min(w - 26, x(i))}" text-anchor="middle" y="232">${d3.utcFormat('%b %-d')(new Date(rows[i].date))}</text>`,
      )
      .join('');
    const hits = n(rows.length, (i) => {
      const desc = lines
        .map((l) => l.label + ' ' + (l.values[i - rows.length + l.values.length] ?? '—'))
        .join('  ·  ');
      return `<rect class="hit" data-do="reading/${i}" data-label="${rows[i].date}  ·  ${desc}" x="${x(i) - 300 / rows.length}" y="0" width="${610 / rows.length}" height="${h}" />`;
    });
    return `<div class="plot"><svg viewBox="0 0 660 242" role="img" aria-label="${lines.map((l) => l.label).join(', ')} from ${rows[0].date} through ${rows.at(-1).date}">${grid}${labels}${traces}${hits}</svg><div class="readout"></div></div>`;
  }
  // A panoramic landscape for the printed report, with relief lines following each ridge.
  function panorama() {
    const id = 'sky' + serial++;
    const ridges = n(7, (j) => {
      const points = d3.range(0, 1002, 2).map((x) => {
        const noise =
          Math.sin(x * 0.113 + j) * 2 + Math.sin(x * 0.58 + 3 * j) * 1.6 + Math.sin(x * 1.47 + j) * 0.9;
        const y =
          147 +
          j * 24 -
          54 * Math.exp(-(((x - 765) / 120) ** 2)) +
          22 * Math.sin(x * 0.015 + j * 1.9) +
          13 * Math.cos(x * 0.033 + j) +
          6 * Math.sin(x * 0.063) +
          noise;
        return [x, y];
      });
      const path = d3.line()(points);
      return `<path d="${path}V330H0Z" fill="${['#ffd696', '#f5b475', '#ed9270', '#d67569', '#af5862', '#823e55', '#542d48'][j]}"/>${n(10, (k) => `<path d="${path}" transform="translate(0 ${k * 3})" stroke="#fff" opacity="${k === 0 ? 0.68 : 0.2}" stroke-width=".7" fill="none"/>`)}`;
    });
    return `<svg class="panorama" viewBox="0 0 1000 300" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs>
 <linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#fffafa"/><stop offset=".6" stop-color="#ffdfb7"/></linearGradient>
 <pattern id="${id}dots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" opacity=".16" fill="#7e3129"/></pattern></defs>
 <path fill="url(#${id})" d="M0 0H1000V300H0Z"/>${n(6, (i) => `<circle cx="722" cy="103" r="${66 + i * 14}" fill="none" stroke="#f4bb8d" opacity=".6" stroke-dasharray="1 4"/>`)}
 <circle cx="722" cy="103" r="58" fill="#ff7658"/>${ridges}
 <path fill="url(#${id}dots)" d="M0 0H1000V300H0Z"/><path d="M530 75q9 -4 16 3q2 -7 13 -10m-2 24q6 -4 13 1q2 -6 8 -7m-86 8q6 -3 10 1q2 -5 8 -6" fill="none" stroke="#713d38" stroke-width="2"/></svg>`;
  }
  // Orthographic projection of the bundled world atlas. Draw only the visible hemisphere.
  let world;
  function globe(canvas, assets, center, colors) {
    if (!canvas) return;
    world ??= topojson.feature(WORLD_TOPOLOGY, WORLD_TOPOLOGY.objects.countries);
    const c = canvas.getContext('2d'),
      r = 140;
    canvas.width = 720;
    canvas.height = 660;
    c.scale(2, 2);
    c.translate(180, 165);
    const projection = d3.geoOrthographic().scale(r).translate([0, 0]).rotate([-center[0], -center[1]]);
    const path = d3.geoPath(projection, c);
    function circle(x, y, r, fill) {
      c.beginPath();
      c.arc(x, y, r, 0, 2 * Math.PI);
      c.fillStyle = fill;
      c.fill();
    }
    const ocean = c.createRadialGradient(-40, -60, 5, 0, 0, r);
    ocean.addColorStop(0, '#fff');
    ocean.addColorStop(0.8, '#deeff3');
    ocean.addColorStop(0.98, '#abd2e0');
    ocean.addColorStop(1, '#f2ffff');
    c.shadowColor = '#3d8a9c50';
    c.shadowBlur = 33;
    c.shadowOffsetY = 18;
    circle(0, 0, r, ocean);
    c.shadowColor = 'transparent';
    c.beginPath();
    path(d3.geoGraticule().step([15, 15])());
    c.lineWidth = 0.65;
    c.strokeStyle = '#ffffff';
    c.stroke();
    const land = c.createLinearGradient(-100, -130, 90, 130);
    land.addColorStop(0, '#bddf89');
    land.addColorStop(0.5, '#77c49b');
    land.addColorStop(1, '#298988');
    c.beginPath();
    path(world);
    c.fillStyle = land;
    c.fill();
    c.strokeStyle = '#fff9';
    c.lineWidth = 0.45;
    c.stroke();
    c.save();
    c.clip();
    for (let y = -140; y < 140; y += 3) for (let x = -140; x < 140; x += 3) circle(x, y, 0.82, '#215d5044');
    c.restore();
    const shade = c.createRadialGradient(-35, -35, 80, 0, 0, 141);
    shade.addColorStop(0, '#ffffff00');
    shade.addColorStop(0.9, '#467d9133');
    shade.addColorStop(1, '#ffffffaa');
    circle(0, 0, r, shade);
    for (const g of d3.group(assets, (a) => a.lon + ',' + a.lat).values()) {
      const point = [g[0].lon, g[0].lat];
      if (d3.geoDistance(center, point) > Math.PI / 2) continue;
      const [x, y] = projection(point),
        color = colors[Portfolio.level(Portfolio.average(g))];
      circle(x, y, 10, color + '45');
      circle(x, y, 5.6, '#fff');
      circle(x, y, 3.8, color);
    }
    c.setLineDash([2, 4]);
    c.strokeStyle = '#abc7c8';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(0, 0, 154, 0, Math.PI * 2);
    c.stroke();
  }
  return { globe, plot, meter, dial, panorama };
})();
