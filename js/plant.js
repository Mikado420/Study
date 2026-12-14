/* 育つ植物の絵（葉の数・花の数から描く） */
function plantSVG(nLeaves, opt) {
  opt = opt || {};
  var newFrom = opt.newFrom == null ? nLeaves : opt.newFrom, flowers = opt.flowers || 0, scale = opt.scale || 1;
  var W = 300, H = 360;
  var P = [[150, 292], [132, 220], [170, 140], [148, 46]];
  function bez(t) {
    var c = [(1 - t) * (1 - t) * (1 - t), 3 * t * (1 - t) * (1 - t), 3 * t * t * (1 - t), t * t * t];
    return [0, 1].map(function (k) { return c[0] * P[0][k] + c[1] * P[1][k] + c[2] * P[2][k] + c[3] * P[3][k]; });
  }
  var shown = Math.min(nLeaves, 24);
  var top = 0.15 + 0.85 * Math.min(1, shown / 18);
  var minY = Math.min(170, Math.round(bez(top)[1] - 40));
  var s = '<svg width="' + Math.round(W * scale) + '" height="' + Math.round((H - minY) * scale) + '" viewBox="0 ' + minY + ' ' + W + ' ' + (H - minY) + '" role="img" aria-label="葉が' + nLeaves + '枚の植物">';
  s += '<ellipse cx="150" cy="346" rx="96" ry="8" fill="var(--shadow)"/>';
  var d = '';
  for (var i = 0; i <= 40; i++) { var p = bez(top * i / 40); d += (i ? ' L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
  s += '<path d="' + d + '" fill="none" stroke="#4f7f5b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
  var nodes = [];
  for (var j = 0; j < shown; j++) {
    var t = 0.08 + (top - 0.12) * (j / Math.max(1, shown - 1));
    var q = bez(t), side = j % 2 === 0 ? 1 : -1;
    var out = side > 0 ? -30 : -150, sz = 0.95 + 0.35 * (1 - j / Math.max(1, shown));
    var isNew = j >= newFrom;
    nodes.push(q);
    var tr = 'translate(' + q[0].toFixed(1) + ' ' + q[1].toFixed(1) + ') rotate(' + out + ') scale(' + sz.toFixed(2) + ')';
    s += '<path class="' + (isNew ? 'leaf new' : 'leaf') + '" d="M0 0 C10 -9 26 -9 36 0 C26 9 10 9 0 0 Z" fill="' + (isNew ? '#86c48f' : '#5f9e6e') + '" transform="' + tr + '"/>';
    s += '<path d="M2 0 H30" stroke="#4f7f5b" stroke-width="1" opacity=".35" transform="' + tr + '"/>';
  }
  var tp = bez(top);
  function flower(x, y, r) {
    var f = '';
    for (var k = 0; k < 5; k++) f += '<circle cx="' + (x + r * Math.cos(k * Math.PI * 2 / 5)).toFixed(1) + '" cy="' + (y + r * Math.sin(k * Math.PI * 2 / 5)).toFixed(1) + '" r="' + (r * 0.9).toFixed(1) + '" fill="#f2a7a0"/>';
    return f + '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r * 0.6).toFixed(1) + '" fill="#f5c16c"/>';
  }
  if (flowers > 0) s += flower(tp[0], tp[1] - 4, 8);
  else s += '<ellipse cx="' + tp[0].toFixed(1) + '" cy="' + (tp[1] - 6).toFixed(1) + '" rx="6" ry="8" fill="#f0b8a8"/>';
  for (var f = 1; f < flowers && f * 4 < nodes.length; f++) {
    var n = nodes[nodes.length - 1 - f * 4];
    s += flower(n[0] + (f % 2 ? 30 : -30), n[1] - 8, 6);
  }
  if (opt.sparkle) {
    s += '<g stroke="#f08a24" stroke-width="3" stroke-linecap="round" class="spark">';
    [[210, 60, 10, -8], [214, 84, 13, 0], [96, 64, -10, -8], [92, 88, -13, 0]].forEach(function (a) { s += '<path d="M' + a[0] + ' ' + a[1] + ' l' + a[2] + ' ' + a[3] + '"/>'; });
    s += '</g>';
  }
  s += '<path d="M104 300 H196 L184 344 H116 Z" fill="#c98f6b"/><rect x="98" y="290" width="104" height="16" rx="5" fill="#b67c59"/>';
  return s + '</svg>';
}
/* 記憶の強さ5段階の小さなアイコン */
function stageIcon(stage) {
  var s = '<svg width="34" height="38" viewBox="0 0 40 44" aria-hidden="true"><ellipse cx="20" cy="40" rx="12" ry="3" fill="#d9cbbd"/>';
  if (stage === 0) s += '<ellipse cx="20" cy="36" rx="5" ry="4" fill="#b67c59"/>';
  if (stage >= 1) s += '<path d="M20 40 V26" stroke="#4f7f5b" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="14" cy="28" rx="6" ry="3" fill="#7fb38b" transform="rotate(-30 14 28)"/>';
  if (stage >= 2) s += '<path d="M20 26 V14" stroke="#4f7f5b" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="26" cy="20" rx="7" ry="3.5" fill="#5f9e6e" transform="rotate(30 26 20)"/>';
  if (stage === 3) s += '<ellipse cx="20" cy="11" rx="4" ry="5" fill="#f0b8a8"/>';
  if (stage === 4) { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (a) { s += '<circle cx="' + (20 + 5 * a[0]) + '" cy="' + (10 + 5 * a[1]) + '" r="4.5" fill="#f2a7a0"/>'; }); s += '<circle cx="20" cy="10" r="3.5" fill="#f5c16c"/>'; }
  return s + '</svg>';
}
