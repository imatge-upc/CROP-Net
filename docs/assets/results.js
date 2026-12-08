// Ablation charts of the project page. Values: mean ± std over the 11 test trees (%), at IoU 0.25 and
// 0.5, from the tables and figures of the revised paper.
const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const IOUS = ['0.25', '0.5'];
const METRICS = [['ap', 'AP'], ['ar', 'AR'], ['f1', 'F1']];
// Axis range and tick step at each IoU: the two dot plots share theirs, and the spatial chart, whose values
// fall much lower with large cuboids, has its own.
const AXES = {
  dots: { '0.25': [75, 100, 5], '0.5': [40, 90, 10] },
  spatial: { '0.25': [60, 100, 10], '0.5': [10, 90, 10] },
};

// AP, AR and F1 as [mean, std], at IoU 0.25 and then at IoU 0.5.
const scores = ([ap, ar, f1]) => ({ ap, ar, f1 });
const byIou = (low, high) => ({ '0.25': scores(low), '0.5': scores(high) });
const CROPNET = byIou([[88.62, 3.02], [94.94, 1.99], [84.75, 3.64]], [[62.90, 13.97], [72.12, 9.43], [69.54, 9.52]]);

const FUSION = [
  { name: 'Sum (TR3D)', ...byIou([[87.98, 4.33], [94.74, 2.65], [84.62, 4.62]], [[58.58, 10.47], [68.06, 6.82], [67.61, 7.19]]) },
  { name: 'Concat', ...byIou([[87.75, 4.26], [93.47, 2.29], [84.27, 4.57]], [[57.84, 13.40], [68.50, 8.63], [67.25, 10.01]]) },
  { name: 'Gated', ...byIou([[88.76, 3.68], [96.26, 1.33], [85.06, 4.26]], [[60.30, 12.76], [69.63, 7.18], [68.90, 8.88]]) },
  { name: 'Cross-Attention', ...byIou([[88.15, 3.91], [94.96, 1.80], [84.88, 4.40]], [[57.24, 13.16], [68.49, 9.46], [66.55, 9.36]]) },
  { name: 'MultiHead (ours)', ...CROPNET, ours: true },
];
const HEADS = [
  { name: 'H = 1', ...byIou([[88.36, 3.79], [95.50, 1.65], [84.78, 4.41]], [[61.69, 11.86], [70.18, 7.56], [69.28, 8.78]]) },
  { name: 'H = 2', ...byIou([[88.89, 3.89], [95.53, 1.98], [85.26, 4.40]], [[61.50, 12.95], [72.44, 8.90], [68.40, 8.85]]) },
  { name: 'H = 4 (ours)', ...CROPNET, ours: true },
  { name: 'H = 8', ...byIou([[88.63, 4.17], [95.27, 2.03], [85.49, 4.74]], [[60.43, 10.76], [70.09, 5.94], [69.06, 7.45]]) },
];
const SIZES = ['0.3 m', '0.5 m', '1.0 m', '1.5 m', '2.0 m'];
const SPATIAL = [
  { name: '1 mm voxels', color: 'var(--series-1)', points: [
    byIou([[88.15, 5.34], [96.44, 2.48], [83.89, 5.10]], [[61.05, 11.45], [71.06, 8.22], [68.18, 8.10]]),
    CROPNET,
    null, null, null] },
  { name: '3 mm voxels', color: 'var(--series-2)', points: [
    byIou([[82.53, 5.15], [96.36, 2.67], [79.82, 4.76]], [[47.33, 8.94], [66.07, 5.43], [58.57, 6.41]]),
    byIou([[81.47, 5.75], [95.07, 2.60], [78.89, 4.56]], [[42.34, 10.45], [59.94, 10.54], [56.74, 7.25]]),
    byIou([[76.60, 7.80], [90.53, 3.00], [74.95, 5.16]], [[35.29, 10.13], [49.29, 7.20], [50.62, 8.28]]),
    byIou([[66.00, 10.80], [78.17, 6.11], [67.15, 8.17]], [[19.07, 7.25], [38.68, 9.02], [33.42, 7.88]]),
    byIou([[63.88, 7.94], [76.48, 5.54], [66.55, 5.19]], [[20.89, 6.61], [40.29, 4.83], [35.48, 6.58]])] },
];
// Geometry only (XYZ) and geometry and colour (XYZ + RGB), with the gain that the paper reports: it is
// computed before rounding, so it can differ by 0.01 from the difference of the two rounded means.
const COLOUR = {
  '0.25': { f1: [69.00, 84.75, 15.74], ap: [72.59, 88.62, 16.02], ar: [90.59, 94.94, 4.35] },
  '0.5': { f1: [55.87, 69.54, 13.67], ap: [49.32, 62.90, 13.58], ar: [62.30, 72.12, 9.82] },
};

let metric = 'ap', iou = '0.25';
const metricName = (key) => METRICS.find(([k]) => k === key)[1];
const metricLabel = (key = metric) => `${metricName(key)}@${iou}`;

function el(name, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.append(node);
  return node;
}
function label(parent, x, y, content, attrs = {}) {
  const t = el('text', { x, y, fill: 'var(--ink-2)', 'font-size': 13, 'dominant-baseline': 'middle', ...attrs }, parent);
  t.textContent = content;
  return t;
}
// Width of a label in the page font, to lay the charts out at their real pixel size.
const measure = document.createElement('canvas').getContext('2d');
function textWidth(content, weight = 400, size = 13) {
  measure.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  return measure.measureText(content).width;
}

// One tooltip for the whole page.
const tooltip = document.createElement('div');
tooltip.className = 'tooltip';
document.body.append(tooltip);
function showTooltip(event, rows) {
  tooltip.replaceChildren();
  for (const { value, name, color } of rows) {
    const row = document.createElement('div');
    row.className = 'tt-row';
    if (color) { const key = document.createElement('span'); key.className = 'tt-key'; key.style.borderColor = color; row.append(key); }
    const b = document.createElement('b'); b.textContent = value;
    const s = document.createElement('span'); s.textContent = name;
    row.append(b, s);
    tooltip.append(row);
  }
  tooltip.style.display = 'block';
  const { innerWidth } = window;
  const x = Math.min(event.clientX + 14, innerWidth - tooltip.offsetWidth - 8);
  tooltip.style.left = `${x}px`;
  tooltip.style.top = `${event.clientY + 14}px`;
}
const hideTooltip = () => { tooltip.style.display = 'none'; };

function tableView(rows, header, open = false) {
  const details = document.createElement('details');
  details.open = open;
  const summary = document.createElement('summary');
  summary.textContent = 'Table';
  const table = document.createElement('table');
  const tr = document.createElement('tr');
  for (const h of header) { const th = document.createElement('th'); th.textContent = h; tr.append(th); }
  table.append(tr);
  for (const r of rows) {
    const row = document.createElement('tr');
    for (const c of r) { const td = document.createElement('td'); td.textContent = c; row.append(td); }
    table.append(row);
  }
  details.append(summary, table);
  return details;
}

const fmt = ([m, s]) => `${m.toFixed(2)} ± ${s.toFixed(2)}`;

// Dot plot with ± std whiskers; the row of CROP-Net in the accent, the rest in gray.
function dotPlot(container, rows) {
  const width = Math.max(280, container.clientWidth);
  const left = Math.max(...rows.map((r) => textWidth(r.name, r.ours ? 700 : 400))) + 16;
  const right = width - 14, rowH = 40, top = 22;
  const plotBottom = top + rows.length * rowH, height = plotBottom + 50;
  const [lo, hi, step] = AXES.dots[iou];
  const x = (v) => left + ((v - lo) / (hi - lo)) * (right - left);
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': `${metricLabel()} by configuration` });
  for (let v = lo; v <= hi; v += step) {
    el('line', { x1: x(v), x2: x(v), y1: top - 4, y2: plotBottom + 4, stroke: 'var(--grid)', 'stroke-width': 1 }, svg);
    label(svg, x(v), plotBottom + 18, String(v), { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12 });
  }
  label(svg, (left + right) / 2, plotBottom + 40, `${metricLabel()} (%)`, { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12 });
  rows.forEach((r, i) => {
    const y = top + i * rowH + rowH / 2;
    const [mean, std] = r[iou][metric];
    const color = r.ours ? 'var(--accent)' : 'var(--deemph)';
    label(svg, 0, y, r.name, { fill: r.ours ? 'var(--ink)' : 'var(--ink-2)', 'font-weight': r.ours ? 700 : 400 });
    el('line', { x1: x(Math.max(mean - std, lo)), x2: x(Math.min(mean + std, hi)), y1: y, y2: y,
      stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
    el('circle', { cx: x(mean), cy: y, r: 5.5, fill: color, stroke: 'var(--surface)', 'stroke-width': 2 }, svg);
    if (r.ours) label(svg, x(mean), y - 15, mean.toFixed(2), { 'text-anchor': 'middle', fill: 'var(--ink)', 'font-weight': 700 });
    const hit = el('rect', { x: 0, y: y - rowH / 2, width, height: rowH, fill: 'transparent', tabindex: 0 }, svg);
    const tip = (e) => showTooltip(e, [{ value: fmt(r[iou][metric]), name: `${metricLabel()} · ${r.name}` }]);
    hit.addEventListener('pointermove', tip);
    hit.addEventListener('pointerleave', hideTooltip);
    hit.addEventListener('focus', () => { const b = hit.getBoundingClientRect(); tip({ clientX: b.left + left, clientY: b.top }); });
    hit.addEventListener('blur', hideTooltip);
  });
  const open = Boolean(container.querySelector('details')?.open);
  container.replaceChildren(svg, tableView(rows.map((r) => [r.name, ...METRICS.map(([k]) => fmt(r[iou][k]))]),
    ['', ...METRICS.map(([k]) => metricLabel(k))], open));
}

// Line chart of the spatial ablation: one series per voxel size over the cuboid size.
function spatialChart(container) {
  const width = Math.max(280, container.clientWidth), narrow = width < 560;
  const left = 56, right = width - 10, top = narrow ? 56 : 36, bottom = narrow ? 230 : 250, height = bottom + 52;
  const pad = narrow ? 24 : 60;
  const x = (i) => left + pad + (i / (SIZES.length - 1)) * (right - left - 2 * pad);
  const [lo, hi, step] = AXES.spatial[iou];
  const y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': `${metricLabel()} by cuboid size and voxel size` });

  // Legend.
  SPATIAL.forEach((s, i) => {
    const lx = left + i * 150;
    el('line', { x1: lx, x2: lx + 22, y1: 10, y2: 10, stroke: s.color, 'stroke-width': 2.5 }, svg);
    label(svg, lx + 30, 10, s.name, { fill: 'var(--ink)' });
  });
  for (let v = lo; v <= hi; v += step) {
    el('line', { x1: left, x2: right, y1: y(v), y2: y(v), stroke: 'var(--grid)', 'stroke-width': 1 }, svg);
    label(svg, left - 8, y(v), String(v), { 'text-anchor': 'end', fill: 'var(--muted)', 'font-size': 12 });
  }
  SIZES.forEach((s, i) => label(svg, x(i), bottom + 20, s, { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12 }));
  label(svg, (left + right) / 2, bottom + 40, 'Cuboid size', { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12 });
  label(svg, 0, 0, `${metricLabel()} (%)`, { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12,
    transform: `translate(14 ${(top + bottom) / 2}) rotate(-90)` });

  for (const s of SPATIAL) {
    const pts = s.points.map((p, i) => (p ? [x(i), y(p[iou][metric][0])] : null)).filter(Boolean);
    el('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: s.color,
      'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    for (const [px, py] of pts) el('circle', { cx: px, cy: py, r: 5, fill: s.color, stroke: 'var(--surface)', 'stroke-width': 2 }, svg);
  }
  // Out of memory in training with 1 mm voxels: a note over the missing cuboid sizes, or under the legend
  // when narrow.
  const oom = SIZES.map((_, i) => i).filter((i) => !SPATIAL[0].points[i]);
  const note = { fill: 'var(--muted)', 'font-size': 12 };
  const sizes = oom.map((i) => SIZES[i].replace(' m', ''));
  const list = sizes.length > 1 ? `${sizes.slice(0, -1).join(', ')} and ${sizes[sizes.length - 1]} m` : `${sizes[0]} m`;
  if (oom.length && narrow) {
    label(svg, right, 34, `1 mm: out of memory at ${list}`, { ...note, 'text-anchor': 'end' });
  } else if (oom.length) {
    label(svg, (x(oom[0]) + x(oom[oom.length - 1])) / 2, top + 6, '1 mm voxels: out of memory in training',
      { ...note, 'text-anchor': 'middle' });
  }
  // The selected configuration.
  const sel = SPATIAL[0].points[1][iou][metric][0];
  label(svg, x(1), y(sel) - 18, `selected: ${sel.toFixed(2)}`, { 'text-anchor': 'middle', fill: 'var(--ink)', 'font-weight': 700 });

  // Crosshair and tooltip.
  const cross = el('line', { y1: top, y2: bottom, stroke: 'var(--axis)', 'stroke-width': 1, visibility: 'hidden' }, svg);
  const hit = el('rect', { x: left, y: top, width: right - left, height: bottom - top, fill: 'transparent', tabindex: 0 }, svg);
  const at = (i, e) => {
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    showTooltip(e, SPATIAL.map((s) => ({
      value: s.points[i] ? fmt(s.points[i][iou][metric]) : 'out of memory in training',
      name: `${s.name} · ${SIZES[i]}`, color: s.color })));
  };
  hit.addEventListener('pointermove', (e) => {
    const b = svg.getBoundingClientRect();
    const sx = ((e.clientX - b.left) / b.width) * width;
    let best = 0;
    SIZES.forEach((_, i) => { if (Math.abs(x(i) - sx) < Math.abs(x(best) - sx)) best = i; });
    at(best, e);
  });
  hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); hideTooltip(); });
  hit.addEventListener('blur', () => { cross.setAttribute('visibility', 'hidden'); hideTooltip(); });

  const rows = [];
  SPATIAL.forEach((s) => s.points.forEach((p, i) => rows.push([SIZES[i], s.name.replace(' voxels', ''),
    ...METRICS.map(([k]) => (p ? fmt(p[iou][k]) : 'OOM'))])));
  const open = Boolean(container.querySelector('details')?.open);
  container.replaceChildren(svg, tableView(rows, ['Cuboid', 'Voxel', ...METRICS.map(([k]) => metricLabel(k))], open));
}

// What colour adds, at the selected IoU.
function colourTiles(container) {
  container.replaceChildren(...['f1', 'ap', 'ar'].map((k) => {
    const [xyz, rgb, gain] = COLOUR[iou][k];
    const tile = document.createElement('div');
    tile.className = 'tile';
    const value = document.createElement('div');
    value.className = 'tile-value';
    value.textContent = `+${gain.toFixed(2)}`;
    const text = document.createElement('div');
    text.className = 'tile-label';
    text.textContent = `${metricLabel(k)} points (${xyz.toFixed(2)} → ${rgb.toFixed(2)})`;
    tile.append(value, text);
    return tile;
  }));
}

function render() {
  dotPlot($('chart-fusion'), FUSION);
  dotPlot($('chart-heads'), HEADS);
  spatialChart($('chart-spatial'));
  colourTiles($('colour-tiles'));
}

function picker(container, options, current, pick) {
  for (const [key, name] of options) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(key === current));
    b.textContent = name;
    b.addEventListener('click', () => {
      pick(key);
      for (const other of container.children) other.setAttribute('aria-checked', String(other === b));
      render();
    });
    container.append(b);
  }
}
picker($('iou-picker'), IOUS.map((v) => [v, `IoU ${v}`]), iou, (v) => { iou = v; });
picker($('metric-picker'), METRICS, metric, (k) => { metric = k; });
render();

// The charts are drawn at the width they are shown at, so redraw them when it changes.
let drawnWidth = $('chart-spatial').clientWidth;
new ResizeObserver(() => {
  const w = $('chart-spatial').clientWidth;
  if (w !== drawnWidth) { drawnWidth = w; render(); }
}).observe(document.querySelector('.charts'));
