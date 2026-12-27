// Small landscape prints for the four hazards. All paths use the same horizon.
const Art = (() => {
  const palettes = {
    wildfire: ['#fff8e9', '#ffc154', '#f28136', '#a6382c'],
    heat: ['#fff6ea', '#ff9971', '#f1545b', '#9d254d'],
    flood: ['#edf9fa', '#68dede', '#09a9c1', '#165082'],
    water: ['#edfbf4', '#78d9ac', '#29ad95', '#166356'],
  };
  let serial = 0;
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
    return art + `<path fill="url(#${id}p)" d="M0 0h440v140H0z"/></svg>`;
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
