/* FSRS-5（Free Spaced Repetition Scheduler）の計算
   評価は「忘れた＝1」「覚えてた＝3」の2つだけを使う */
var FSRS = (function () {
  var w = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
           1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  var DECAY = -0.5, FACTOR = 19 / 81;
  var clampD = function (d) { return Math.min(10, Math.max(1, d)); };
  var initD = function (g) { return clampD(w[4] - Math.exp(w[5] * (g - 1)) + 1); };

  // t 日後に思い出せる確率
  function retrievability(elapsed, s) {
    return Math.pow(1 + FACTOR * elapsed / s, DECAY);
  }
  // 目標の記憶率まで下がるまでの日数
  function interval(s, retention) {
    var i = s / FACTOR * (Math.pow(retention, 1 / DECAY) - 1);
    return Math.max(1, Math.round(i));
  }
  // state: {s, d, last}（なし＝初めて）。g: 1 or 3。today: 日の番号
  function review(state, g, today) {
    if (!state || !state.s) {
      return { s: w[g - 1], d: initD(g), last: today, reps: 1, lapses: g === 1 ? 1 : 0 };
    }
    var elapsed = Math.max(0, today - state.last);
    var d = state.d, s = state.s, ns;
    if (elapsed === 0) {
      // 同じ日のうちの復習（短期）
      ns = s * Math.exp(w[17] * (g - 3 + w[18]));
    } else {
      var r = retrievability(elapsed, s);
      if (g === 1) {
        ns = Math.min(s, w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r)));
      } else {
        ns = s * (Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) + 1);
      }
    }
    var dd = -w[6] * (g - 3);
    var nd = clampD(w[7] * initD(4) + (1 - w[7]) * (d + dd * (10 - d) / 9));
    return { s: Math.max(0.1, ns), d: nd, last: today, reps: (state.reps || 0) + 1, lapses: (state.lapses || 0) + (g === 1 ? 1 : 0) };
  }
  return { review: review, interval: interval, retrievability: retrievability };
})();
