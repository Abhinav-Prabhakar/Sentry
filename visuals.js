// Small landscape prints for the four hazards. All paths use the same horizon.
const Art = (() => {
  const palettes = {
    wildfire: ['#fff8e9', '#ffc154', '#f28136', '#a6382c'],
    heat: ['#fff6ea', '#ff9971', '#f1545b', '#9d254d'],
    flood: ['#edf9fa', '#68dede', '#09a9c1', '#165082'],
    water: ['#edfbf4', '#78d9ac', '#29ad95', '#166356'],
  };
  let serial = 0;
  // Individual foregrounds keep the subject recognizable in a tiny crop.
  function foreground(type, ink) {
    const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
    if (type === 'wildfire') {
      return repeat(52, (i) => {
        const x = i * 9,
          h =
            13 +
            28 * (0.5 + 0.5 * Math.sin(i * 7.31)) * (0.66 + 0.34 * Math.cos(x * 0.038)) +
            (i % 13 === 0 ? 18 : 0);
        return `<g transform="translate(${x},146) scale(${h / 50})" fill="${ink}" opacity=".88"><path d="M-1 0v-9h-11l6-9h-4l6-10h-3l5-10h-2l4-13 5 13H2l6 10H5l6 10H7l6 9H2V0Z"/></g>`;
      });
    }
    if (type === 'flood') {
      return (
        `<path fill="${ink}" opacity=".75" d="M0 112Q100 99 195 112T440 107V140H0Z"/>` +
        repeat(
          48,
          (i) =>
            `<path d="M${(i * 71) % 438} ${114 + ((i * 13.3) % 26)}h${5 + (i % 17)}" stroke="#ccf9ff" opacity="${0.14 + 0.08 * (i % 6)}" stroke-linecap="round"/>`,
        ) +
        `<g fill="${ink}"><path d="M80 109h205v3H80zM117 77h4v42h-4zM235 77h4v42h-4z"/><path d="M77 107Q100 98 119 81Q180 124 237 81Q261 102 288 107" stroke="${ink}" fill="none" stroke-width="2"/>${repeat(18, (i) => `<path d="M${125 + i * 6.2} 110v-${29 - 21 * Math.sin(((i + 1) * Math.PI) / 19)}" stroke="${ink}" stroke-width=".9"/>`)}</g>`
      );
    }
    if (type === 'water') {
      return (
        `<path d="M232 85C110 93 275 98 194 106S105 120 234 140H344C145 111 218 123 234 105S140 93 232 85Z" fill="#cefff3" opacity=".85"/>
      <path d="M215 95Q277 102 203 111T289 140" fill="none" stroke="white" stroke-width="1.3"/>` +
        repeat(
          3,
          (i) =>
            `<g fill="${ink}" transform="translate(${[88, 118, 360][i]},${[123, 125, 112][i]}) scale(${[1, 0.6, 0.82][i]})"><path d="M-2 0l1-13-10-10 12 7 9-8-8 12 1 12ZM-26-22Q-24-29-10-28Q-6-35 9-30Q19-32 25-23Q20-20 10-22Q2-18-8-22Z"/></g>`,
        )
      );
    }
    return `<g stroke="#fff4df" stroke-width="1.7" opacity=".77">${repeat(8, (i) => `<path d="M270 ${65 + i * 4}h80"/>`)}</g>
    <path fill="${ink}" opacity=".78" d="M0 124L40 111 85 103 107 84 111 72 132 72 138 84 142 84 145 69 150 69 154 96 183 111 222 127 0 150Z"/><path fill="#ff906d" d="M107 84l4-12h8l-1 20-18 12zM142 84l3-15h3l1 19z"/>
    <path d="M0 116Q87 104 179 126T440 114V140H0Z" fill="${ink}"/>`;
  }
  function landscape(type) {
    const [sky, sun, mid, dark] = palettes[type],
      id = 'print' + serial++;
    const water = type === 'flood',
      forest = type === 'wildfire';
    const seed = Object.keys(palettes).indexOf(type);
    let art = `<svg aria-hidden="true" class="landscape" viewBox="0 0 440 140" preserveAspectRatio="xMidYMax slice">
 <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${sun}"/></linearGradient>
 <pattern id="${id}p" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="${dark}" opacity=".23"/></pattern></defs>
 <path fill="url(#${id})" d="M0 0h440v140H0z"/>
 <circle cx="311" cy="63" r="48" fill="white" opacity=".27"/><circle cx="311" cy="63" r="36" fill="${type === 'heat' ? mid : '#fffdf1'}"/>
 <path fill="none" stroke="${dark}" stroke-linecap="round" d="M195 36q6 -2 10 3q3 -6 10 -6m10 12q4 -1 7 2q2 -4 7 -4m-76 4q4 -1 7 2q2 -4 7 -4"/>`;
    for (let j = 0; j < 6; j++) {
      const height = (x) =>
        78 +
        j * 11 +
        Math.sin(x / 49 + seed + j * 1.3) * (water ? 6 : 16) +
        Math.sin(x / 23 + j) * 5 +
        (forest ? Math.cos(x * 4) * 2 : 0);
      const pts = d3.range(0, 441, 2).map((x) => [x, height(x)]);
      const path = d3.line()(pts);
      art += `<path d="${path}V150H0Z" fill="${j < 3 ? mid : dark}" opacity="${0.32 + 0.09 * j}"/>`;
      if (forest && j === 3)
        for (let x = 0; x < 440; x += 4) {
          const y = height(x),
            h = 8 + Math.sin(x) * 3 + Math.cos(x / 20) * 4;
          art += `<path d="M${x} ${y + 2}l3 -${h} 3 ${h}Z" fill="${dark}" opacity=".6"/>`;
        }
      for (let k = 0; k < 3; k++)
        art += `<path d="${path}" transform="translate(0 ${k * 3})" stroke="white" opacity=".38" stroke-width=".7" fill="none"/>`;
    }
    return art + foreground(type, dark) + `<path fill="url(#${id}p)" d="M0 0h440v140H0z"/></svg>`;
  }
  function spark(values, color = '#e0334f') {
    const x = d3
        .scaleLinear()
        .domain([0, values.length - 1])
        .range([2, 158]),
      y = d3.scaleLinear().domain(d3.extent(values)).range([39, 6]);
    const path = d3
      .line()
      .x((_, i) => x(i))
      .y(y)
      .curve(d3.curveMonotoneX)(values);
    return `<svg aria-hidden="true" viewBox="0 0 164 48" class="trace" style="color:${color}"><path d="${path}V47H${x(0)}Z" fill="currentColor" opacity=".09"/><path d="${path}" stroke="currentColor" fill="none" stroke-width="2"/><circle cx="${x(values.length - 1)}" cy="${y(values.at(-1))}" r="4" fill="currentColor"/></svg>`;
  }
  // Translucent layers trace the same ridgeline at different elevations.
  function archive() {
    const sheets = ['#20a894', '#19bdcb', '#e5a425', '#ef6571'];
    return `<svg class="archive" aria-hidden="true" viewBox="0 0 210 156">
 <defs><path id="sheet" d="M16 52 Q6 47 17 42 L94 8 Q104 4 115 8 L194 42 Q205 47 194 52 L115 87 Q104 92 94 87Z"/>
 <linearGradient id="glass" x2=".3" y2="1"><stop stop-color="white" stop-opacity=".85"/><stop offset="1" stop-color="white" stop-opacity=".05"/></linearGradient></defs>
 ${sheets
   .map(
     (
       color,
       i,
     ) => `<g transform="translate(0 ${58 - 18 * i})"><use href="#sheet" fill="${color}" opacity=".9"/><use href="#sheet" fill="url(#glass)" stroke="white" stroke-width="1.5"/>
 ${d3
   .range(8)
   .map(
     (k) =>
       `<path transform="translate(${5 * k} ${-2 * k})" d="M43 57Q73 75 88 52 T139 60" fill="none" stroke="white" opacity=".68"/>`,
   )
   .join('')}
 <circle cx="106" cy="47" r="4" fill="white"/></g>`,
   )
   .join('')}</svg>`;
  }
  function histogram(scores, threshold) {
    const bins = d3.range(50).map((i) => scores.filter((v) => Math.min(49, Math.floor(v / 2)) === i));
    const max = d3.max(bins, (b) => b.length) || 1;
    return `<div class="histogram" style="--limit:${threshold}%">${bins.map((bin, i) => `<i style="height:${4 + (96 * bin.length) / max}%;background:${bin.some((v) => v >= threshold) ? '#e23955' : '#dcdfe1'}" title="${i * 2}–${i === 49 ? 100 : i * 2 + 1} · ${bin.length} assets"></i>`).join('')}</div>`;
  }
  return { landscape, spark, archive, histogram };
})();
