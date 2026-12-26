// Results of the project page. Every number comes from data/results.json, which tools/export_page_results.py writes
// from the CSV files of the repository: means and standard deviations over the 11 test trees, in %.
const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const IOUS = ['0.25', '0.5'];
const METRICS = ['AP', 'AR', 'F1'];
// Axis range and tick step at each IoU: the two dot plots share theirs, and the spatial chart, whose values
// fall much lower with large cuboids, has its own.
const AXES = {
  dots: { '0.25': [75, 100, 5], '0.5': [40, 100, 10] },
  spatial: { '0.25': [50, 100, 10], '0.5': [10, 90, 10] },
};

const { scores, color_gain: COLOR_GAIN, partition: PARTITION, cost: COST } =
  await fetch('data/results.json').then((r) => r.json());
const rowsOf = (models) => models.filter(([m]) => scores[m])
  .map(([m, name]) => ({ name, ...scores[m], ours: m === 'cropnet' }));

const DETECTORS = rowsOf([['votenet', 'VoteNet'], ['fcaf3d', 'FCAF3D'], ['tr3d', 'TR3D'], ['cropnet', 'CROP-Net']]);
const FUSION = rowsOf([['tr3d', 'Sum (TR3D)'], ['fusion_concat', 'Concat'], ['fusion_gated', 'Gated'],
  ['fusion_cross_attention', 'Cross-Attention'], ['cropnet', 'MultiHead (ours)']]);
const HEADS = rowsOf([['heads_1', 'H = 1'], ['heads_2', 'H = 2'], ['cropnet', 'H = 4 (ours)'], ['heads_8', 'H = 8']]);
const SIZES = [...new Set(PARTITION.map((c) => c.cuboid))].sort((a, b) => a - b);
const sizeLabel = (i) => `${SIZES[i].toFixed(1)} m`;
const SPATIAL = [1, 3].map((voxel, k) => ({
  name: `${voxel} mm voxels`, color: `var(--series-${k + 1})`,
  points: SIZES.map((side) => scores[PARTITION.find((c) => c.cuboid === side && c.voxel === voxel)?.model] ?? null),
}));
// Batches of 16 cuboids of 1.5 and 2.0 m at 1 mm do not fit in 48 GB of GPU memory.
const outOfMemory = (voxel, side) => voxel === 0 && side >= 1.5;
const missing = (voxel, i) => (outOfMemory(voxel, SIZES[i]) ? 'out of memory in training' : 'not available yet');

let metric = 'AP', iou = '0.25';
const metricLabel = (key = metric) => `${key}@${iou}`;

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
  const { innerWidth, innerHeight } = window;
  const x = Math.min(event.clientX + 14, innerWidth - tooltip.offsetWidth - 8);
  const below = event.clientY + 14;
  const fits = below + tooltip.offsetHeight <= innerHeight - 8;
  tooltip.style.left = `${x}px`;
  tooltip.style.top = `${fits ? below : event.clientY - 14 - tooltip.offsetHeight}px`;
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
  container.replaceChildren(svg, tableView(rows.map((r) => [r.name, ...METRICS.map((k) => fmt(r[iou][k]))]),
    ['', ...METRICS.map((k) => metricLabel(k))], open));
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
  SIZES.forEach((_, i) => label(svg, x(i), bottom + 20, sizeLabel(i), { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12 }));
  label(svg, (left + right) / 2, bottom + 40, 'Cuboid size', { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12 });
  label(svg, 0, 0, `${metricLabel()} (%)`, { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12,
    transform: `translate(14 ${(top + bottom) / 2}) rotate(-90)` });

  for (const s of SPATIAL) {
    const pts = s.points.map((p, i) => (p ? [x(i), y(p[iou][metric][0])] : null)).filter(Boolean);
    el('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: s.color,
      'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    for (const [px, py] of pts) el('circle', { cx: px, cy: py, r: 5, fill: s.color, stroke: 'var(--surface)', 'stroke-width': 2 }, svg);
  }
  // Out of memory in training with 1 mm voxels: a note over those cuboid sizes, or under the legend when narrow.
  const oom = SIZES.map((_, i) => i).filter((i) => outOfMemory(0, SIZES[i]));
  const note = { fill: 'var(--muted)', 'font-size': 12 };
  if (narrow) {
    label(svg, right, 34, `1 mm: out of memory at ${oom.map((i) => sizeLabel(i)).join(' and ')}`,
      { ...note, 'text-anchor': 'end' });
  } else {
    label(svg, (x(oom[0]) + x(oom[oom.length - 1])) / 2, 10, '1 mm voxels: out of memory in training',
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
    showTooltip(e, SPATIAL.map((s, v) => ({
      value: s.points[i] ? fmt(s.points[i][iou][metric]) : missing(v, i),
      name: `${s.name} · ${sizeLabel(i)}`, color: s.color })));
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
  SPATIAL.forEach((s, v) => s.points.forEach((p, i) => rows.push([sizeLabel(i), s.name.replace(' voxels', ''),
    ...METRICS.map((k) => (p ? fmt(p[iou][k]) : outOfMemory(v, SIZES[i]) ? 'OOM' : '–'))])));
  const open = Boolean(container.querySelector('details')?.open);
  container.replaceChildren(svg, tableView(rows, ['Cuboid', 'Voxel', ...METRICS.map((k) => metricLabel(k))], open));
}

// What color adds, at the selected IoU. The gain is computed before rounding, so it can differ by 0.01 from the
// difference of the two rounded means.
function colorTiles(container) {
  container.replaceChildren(...['F1', 'AP', 'AR'].map((k) => {
    const gain = COLOR_GAIN[iou][k];
    const tile = document.createElement('div');
    tile.className = 'tile';
    const value = document.createElement('div');
    value.className = 'tile-value';
    value.textContent = signed(gain);
    const text = document.createElement('div');
    text.className = 'tile-label';
    text.textContent = `${metricLabel(k)} points (${scores.geometry_only[iou][k][0].toFixed(2)} → ` +
      `${scores.cropnet[iou][k][0].toFixed(2)})`;
    tile.append(value, text);
    return tile;
  }));
}
const signed = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)}`;

// The table of the detectors, at both IoUs; the highest mean of each column in bold.
function detectorTable(body) {
  for (const level of IOUS) {
    const group = document.createElement('tr');
    group.className = 'group';
    group.innerHTML = `<th colspan="4" scope="colgroup">IoU ${level}</th>`;
    body.append(group);
    const best = METRICS.map((k) => Math.max(...DETECTORS.map((r) => r[level][k][0])));
    for (const r of DETECTORS) {
      const row = document.createElement('tr');
      if (r.ours) row.className = 'ours';
      const name = document.createElement('td');
      name.textContent = r.name;
      row.append(name, ...METRICS.map((k, i) => {
        const [mean, std] = r[level][k];
        const cell = document.createElement('td');
        const value = document.createElement(mean === best[i] ? 'b' : 'span');
        value.textContent = mean.toFixed(2);
        const sd = document.createElement('span');
        sd.className = 'sd';
        sd.textContent = ` ± ${std.toFixed(2)}`;
        cell.append(value, sd);
        return cell;
      }));
      body.append(row);
    }
  }
}

// Numbers inside the text: data-score="model IoU metric", data-gain="IoU metric" or data-cost="key".
function fillNumbers() {
  for (const node of document.querySelectorAll('[data-score]')) {
    const [model, level, k] = node.dataset.score.split(' ');
    node.textContent = scores[model][level][k][0].toFixed(2);
  }
  for (const node of document.querySelectorAll('[data-gain]')) {
    const [level, k] = node.dataset.gain.split(' ');
    node.textContent = signed(COLOR_GAIN[level][k]);
  }
  for (const node of document.querySelectorAll('[data-cost]')) {
    const value = COST[node.dataset.cost];
    node.textContent = node.dataset.cost === 'seconds' ? String(Math.round(value)) : value.toFixed(1);
  }
}

function render() {
  dotPlot($('chart-fusion'), FUSION);
  dotPlot($('chart-heads'), HEADS);
  spatialChart($('chart-spatial'));
  colorTiles($('color-tiles'));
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
picker($('metric-picker'), METRICS.map((k) => [k, k]), metric, (k) => { metric = k; });
fillNumbers();
detectorTable($('detectors'));
render();

// The charts are drawn at the width they are shown at, so redraw them when it changes.
let drawnWidth = $('chart-spatial').clientWidth;
new ResizeObserver(() => {
  const w = $('chart-spatial').clientWidth;
  if (w !== drawnWidth) { drawnWidth = w; render(); }
}).observe(document.querySelector('.charts'));
