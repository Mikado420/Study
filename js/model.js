/* 単語・カード・学習記録のデータと計算 */
var Model = (function () {
  var KEY = 'vocab174';
  var DAY_MS = 86400000;
  function today() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY_MS); }
  function dayToDate(n) { var d = new Date(n * DAY_MS); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
  function dateToDay(y, m, d) { return Math.floor(Date.UTC(y, m, d) / DAY_MS); }

  /* ---- 単語 ---- */
  var WORDS = [];
  G.forEach(function (g, gi) {
    g[1].forEach(function (e, i) {
      WORDS.push({ no: e[0], w: e[1], pr: e[2], def: e[3], ex: e[4] ? e[4].split('\n') : [], page: gi + 2, ph: g[0][i] || null, info: I[e[0]] || [[]] });
    });
  });
  var BY_NO = {}; WORDS.forEach(function (w) { BY_NO[w.no] = w; });

  /* ---- カード（問題） ---- */
  var KIND = { mean: '意味', spell: '綴り', noun: '名詞形', adj: '形容詞形', ant: '反意語', syn: '同じ意味の語', pron: '発音・アクセント', gram: '語法', conj: '接続詞', qa: 'Q&A' };
  var CARDS = [], CARD = {};
  function add(c) { CARDS.push(c); CARD[c.id] = c; }
  WORDS.forEach(function (w) {
    add({ id: w.no + ':mean', no: w.no, kind: 'mean', type: 'e2j' });
    add({ id: w.no + ':spell', no: w.no, kind: 'spell', type: 'j2e' });
    var lines = w.ex, find = function (re) { return lines.filter(function (l) { return re.test(l); }); };
    var tags = (w.info[0] || []), k = 0;
    tags.forEach(function (t) {
      var base = t.replace(/\(.*\)$/, ''), extra = (t.match(/\((.*)\)/) || [])[1], ans = [], q = '', kind = '';
      if (base === '名?') { ans = find(/^◇.*\{名\}/); kind = 'noun'; q = 'の名詞形は？'; }
      else if (base === '形?') { ans = find(/^◇.*\{形\}/); kind = 'adj'; q = 'の形容詞形は？'; }
      else if (base === '反?') { ans = find(/^⇔/); kind = 'ant'; q = 'の反意語は？'; }
      else if (base === '同?' || base === '同熟?') { ans = find(/^①?=/); kind = 'syn'; q = base === '同熟?' ? 'と同じ意味の熟語は？' : 'と同じ意味の語は？'; }
      else if (base === '発音?' || base === 'アク?') {
        ans = find(/^(\{動\})?\[/); if (!ans.length && w.pr) ans = [w.pr];
        kind = 'pron'; q = base === '発音?' ? 'の発音は？' : 'のアクセントの位置は？';
      }
      else if (base === '語法') { ans = find(/^◆/); if (!ans.length) ans = find(/^★/); kind = 'gram'; q = 'の大事な語法・構文は？'; }
      else if (base === '接続詞にすると?') { ans = find(/provided|providing/); kind = 'conj'; q = 'を接続詞にすると？'; }
      if (!kind || !ans.length) return;
      if (extra) q += '（' + extra + '）';
      add({ id: w.no + ':u' + (k++), no: w.no, kind: kind, type: 'usage', q: q, ans: ans });
    });
    if (w.info[1]) add({ id: w.no + ':qa', no: w.no, kind: 'qa', type: 'usage', q: w.info[1], a: w.info[2] });
  });

  /* ---- 保存 ---- */
  var S;
  function blank() {
    return { v: 1, cards: {}, log: [], days: {}, introduced: {}, snaps: {}, settings: { exam: null, newPerDay: 0, retention: 0.9, spell: true, usage: true },
      streak: { cur: 0, best: 0, last: null, tickets: 0 }, overcome: [] };
  }
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
    if (!S || S.v !== 1) S = blank();
    var b = blank(); for (var k in b) if (!(k in S)) S[k] = b[k];
    for (var k2 in b.settings) if (!(k2 in S.settings)) S.settings[k2] = b.settings[k2];
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  load();

  /* ---- 単語の段階（記憶の強さ） ---- */
  var STAGES = ['種', '芽', '葉', 'つぼみ', '花'];
  function stage(no) {
    var c = S.cards[no + ':mean'];
    if (!c || !c.s) return 0;
    if (c.s < 1) return 1; if (c.s < 7) return 2; if (c.s < 21) return 3; return 4;
  }
  function stats() {
    var cnt = [0, 0, 0, 0, 0], pts = 0;
    WORDS.forEach(function (w) { var s = stage(w.no); cnt[s]++; pts += s; });
    return { cnt: cnt, fl: cnt[4], pts: pts, introduced: WORDS.length - cnt[0] };
  }
  // 葉の数：はじめは少ない点数で葉が開き、だんだん間隔が広がる（全語が花で24枚）
  var MAX_LEAVES = 24, TH = [0];
  for (var k = 1; k <= MAX_LEAVES; k++) TH.push(Math.max(TH[k - 1] + 2, Math.round(WORDS.length * 4 * Math.pow(k / MAX_LEAVES, 1.6))));
  function leaves(pts) { var n = 0; while (n < MAX_LEAVES && pts >= TH[n + 1]) n++; return n; }
  function leafProgress(pts) { var n = leaves(pts); if (n >= MAX_LEAVES) return 1; return (pts - TH[n]) / (TH[n + 1] - TH[n]); }

  /* ---- 1日の新しい単語の数 ---- */
  function newPerDay() {
    var st = S.settings;
    if (st.newPerDay > 0) return st.newPerDay;
    var rest = stats().cnt[0];
    if (!st.exam) return 10;
    var daysLeft = st.exam - today() - 21;
    if (daysLeft <= 0) return Math.min(30, Math.max(5, rest));
    return Math.min(30, Math.max(5, Math.ceil(rest / daysLeft)));
  }
  function introducedOn(day) { var n = 0; for (var k in S.introduced) if (S.introduced[k] === day) n++; return n; }

  /* ---- 今日の出題 ---- */
  var SIDE_PER_DAY = 20;
  function unlocked(c) {
    if (c.type === 'e2j') return true;
    if (c.type === 'j2e' && !S.settings.spell) return false;
    if (c.type === 'usage' && !S.settings.usage) return false;
    var m = S.cards[c.no + ':mean'];
    return !!(m && m.s >= 3 && m.first < today());
  }
  function todayPlan() {
    var t = today(), due = [], newWords = [], side = [];
    CARDS.forEach(function (c) {
      var st = S.cards[c.id];
      if (st && st.s) { if (st.due <= t && st.seen !== t && unlocked(c)) due.push(c); }
    });
    due.sort(function (a, b) {
      var sa = S.cards[a.id], sb = S.cards[b.id];
      return FSRS.retrievability(t - sa.last, sa.s) - FSRS.retrievability(t - sb.last, sb.s);
    });
    var quota = Math.max(0, newPerDay() + ((S.bonus || {})[t] || 0) - introducedOn(t));
    for (var i = 0; i < WORDS.length && newWords.length < quota; i++) {
      if (!(WORDS[i].no in S.introduced)) newWords.push(CARD[WORDS[i].no + ':mean']);
    }
    var startedSide = 0;
    CARDS.forEach(function (c) { var st = S.cards[c.id]; if (c.type !== 'e2j' && st && st.first === t) startedSide++; });
    var sq = Math.max(0, SIDE_PER_DAY - startedSide);
    for (var j = 0; j < CARDS.length && side.length < sq; j++) {
      var c = CARDS[j]; if (c.type !== 'e2j' && !S.cards[c.id] && unlocked(c)) side.push(c);
    }
    return { due: due, newWords: newWords, side: side, total: due.length + newWords.length + side.length };
  }
  function avgMs() {
    var l = S.log.slice(-200).map(function (x) { return x[3]; }).filter(function (x) { return x > 0 && x < 120000; });
    if (!l.length) return 9000;
    return l.reduce(function (a, b) { return a + b; }, 0) / l.length;
  }
  function buildQueue() {
    var p = todayPlan(), q = [], extra = p.newWords.concat(p.side), di = 0, ei = 0;
    while (di < p.due.length || ei < extra.length) {
      for (var k = 0; k < 3 && di < p.due.length; k++) q.push(p.due[di++]);
      if (ei < extra.length) q.push(extra[ei++]);
    }
    return q.map(function (c) { return c.id; });
  }

  /* ---- 答えた時 ---- */
  function answer(id, g, ms) {
    var t = today(), c = CARD[id], st = S.cards[id], first = !st || st.seen !== t, ev = null;
    if (first) {
      var ns = FSRS.review(st && st.s ? st : null, g, t);
      ns.first = st && st.first != null ? st.first : t;
      ns.miss = (st && st.miss || 0) + (g === 1 ? 1 : 0);
      ns.okRun = g === 3 ? (st && st.okRun || 0) + 1 : 0;
      var due = t + FSRS.interval(ns.s, S.settings.retention);
      if (S.settings.exam && t < S.settings.exam - 1 && due > S.settings.exam - 1) due = S.settings.exam - 1;
      ns.due = due; ns.seen = t;
      if (ns.miss >= 3 && ns.okRun === 3) { ev = c.no; S.overcome.push([t, c.no]); }
      S.cards[id] = ns;
      if (c.type === 'e2j' && !(c.no in S.introduced)) S.introduced[c.no] = t;
    }
    S.log.push([t, id, g, Math.round(ms || 0), first ? 1 : 0]);
    if (S.log.length > 20000) S.log = S.log.slice(-15000);
    S.days[t] = (S.days[t] || 0) + 1;
    touchStreak(t);
    S.snaps[t] = stats().fl;
    save();
    return ev;
  }
  function touchStreak(t) {
    var s = S.streak;
    if (s.last === t) return;
    if (s.last === t - 1) s.cur++;
    else if (s.last === t - 2 && s.tickets > 0) { s.tickets--; s.cur++; }
    else s.cur = 1;
    s.last = t;
    if (s.cur > s.best) s.best = s.cur;
    if (s.cur % 7 === 0) s.tickets = Math.min(2, s.tickets + 1);
  }
  function streakNow() {
    var s = S.streak, t = today();
    if (s.last === t || s.last === t - 1) return s.cur;
    if (s.last === t - 2 && s.tickets > 0) return s.cur;
    return 0;
  }

  /* ---- 記録用の集計 ---- */
  function prediction() {
    var st = stats(), npd = newPerDay();
    if (st.fl === WORDS.length) return today();
    var introDays = Math.ceil(st.cnt[0] / npd);
    return today() + introDays + 35;
  }
  function monthAgoFl() {
    var t = today(), best = null;
    for (var k in S.snaps) { var d = +k; if (d <= t - 30 && (best === null || d > best)) best = d; }
    return best === null ? null : S.snaps[best];
  }
  function mistakes() {
    var m = {};
    for (var id in S.cards) { var no = +id.split(':')[0]; m[no] = (m[no] || 0) + (S.cards[id].miss || 0); }
    return Object.keys(m).filter(function (k) { return m[k] > 0; }).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 5).map(function (k) { return [BY_NO[k], m[k]]; });
  }
  function kindAccuracy() {
    var t = today(), a = {};
    S.log.forEach(function (x) {
      if (!x[4] || x[0] < t - 30) return; var c = CARD[x[1]]; if (!c) return;
      var k = a[c.kind] || (a[c.kind] = [0, 0]); k[1]++; if (x[2] === 3) k[0]++;
    });
    return Object.keys(a).filter(function (k) { return a[k][1] >= 3; }).map(function (k) { return [k, Math.round(a[k][0] / a[k][1] * 100), a[k][1]]; })
      .sort(function (x, y) { return x[1] - y[1]; });
  }
  function badges() {
    var st = stats(), s = S.streak;
    return [
      ['7日連続', s.best >= 7], ['30日連続', s.best >= 30], ['50語定着', st.fl >= 50], ['100語定着', st.fl >= 100],
      ['全語1周', st.introduced >= WORDS.length], ['174語定着', st.fl >= WORDS.length]
    ];
  }

  return {
    WORDS: WORDS, BY_NO: BY_NO, CARDS: CARDS, CARD: CARD, KIND: KIND, STAGES: STAGES,
    get S() { return S; }, save: save, load: load, blank: blank, reset: function () { S = blank(); save(); },
    importData: function (obj) { if (!obj || obj.v !== 1 || !obj.cards) throw new Error('形式が違います'); localStorage.setItem(KEY, JSON.stringify(obj)); load(); },
    today: today, dayToDate: dayToDate, dateToDay: dateToDay,
    stage: stage, stats: stats, leaves: leaves, leafProgress: leafProgress, MAX_LEAVES: MAX_LEAVES,
    addBonus: function (n) { var t = today(), prev = (S.bonus || {})[t] || 0; S.bonus = {}; S.bonus[t] = prev + n; save(); },
    newPerDay: newPerDay, todayPlan: todayPlan, buildQueue: buildQueue, avgMs: avgMs, answer: answer,
    streakNow: streakNow, prediction: prediction, monthAgoFl: monthAgoFl, mistakes: mistakes, kindAccuracy: kindAccuracy, badges: badges
  };
})();
