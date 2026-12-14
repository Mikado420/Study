/* 画面（ホーム・復習・まとめ・記録・図鑑・設定） */
(function () {
  var M = Model, view = document.getElementById('view');
  var flowersFor = function (fl) { return Math.floor(fl / 30); };
  function wordOf(no) { return M.BY_NO[no]; }
  function go(h) { if (location.hash === '#' + h) route(); else location.hash = h; }
  function fmtDate(day) { var d = M.dayToDate(day); return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }

  /* ---------- ホーム ---------- */
  function home() {
    var st = M.stats(), plan = M.todayPlan(), S = M.S, t = M.today();
    var leaves = M.leaves(st.pts), prog = M.leafProgress(st.pts);
    var mins = Math.max(1, Math.round(plan.total * M.avgMs() / 60000));
    var exam = S.settings.exam ? '<span class="small muted">試験まで <b class="num" style="font-size:18px;color:var(--ink)">' + Math.max(0, S.settings.exam - t) + '</b>日</span>' : '<span></span>';
    var doneToday = plan.total === 0 && S.days[t] > 0;
    var bottom;
    if (plan.total > 0) {
      bottom = '<div class="today"><span>今日の復習 <b>' + plan.due.length + '</b>枚・新しい単語 <b>' + plan.newWords.length + '</b>' + (plan.side.length ? '・語法など <b>' + plan.side.length + '</b>' : '') + '</span><span>約' + mins + '分</span></div>' +
        '<button class="btn" id="start">始める</button>';
    } else {
      bottom = '<button class="btn done" disabled>✓ 今日は完了</button>' +
        (st.cnt[0] > 0 ? '<button class="link" id="more" style="align-self:center">新しい単語をあと5語進める</button>' : '');
    }
    view.innerHTML = '<div class="wrap">' +
      '<div class="top">' + exam + '<div class="links"><a href="book.html">紙面</a><a href="#records">記録</a><a href="#settings">設定</a></div></div>' +
      '<div class="box plantbox">' + plantSVG(leaves, { flowers: flowersFor(st.fl), scale: 1.2 }) +
      '<div style="display:flex;align-items:baseline;gap:6px"><span class="big">' + st.fl + '</span><span class="muted">/ ' + M.WORDS.length + '語 定着</span></div>' +
      (leaves < 24 ? '<div class="nextleaf"><span>次の葉まで</span><span class="bar"><i style="width:' + Math.round(prog * 100) + '%"></i></span></div>' : '<div class="nextleaf">葉がすべて開きました</div>') +
      '</div>' +
      '<div class="chips"><span>連続 <b>' + M.streakNow() + '</b>日</span><span style="color:var(--line)">|</span><span>おやすみ券 <b style="color:#c06d12">' + S.streak.tickets + '</b>枚</span></div>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' + bottom + '</div>' +
      '</div>';
    var b = document.getElementById('start'); if (b) b.onclick = function () { go('review'); };
    var m = document.getElementById('more'); if (m) m.onclick = function () { M.addBonus(5); go('review'); };
  }

  /* ---------- 復習 ---------- */
  var sess = null;
  function startSession() {
    var st = M.stats();
    sess = { q: M.buildQueue(), i: 0, flipped: false, t0: 0, before: st, leavesBefore: M.leaves(st.pts), firsts: 0, oks: 0, events: [], typed: null };
  }
  function review() {
    if (!sess || sess.i >= sess.q.length) startSession();
    if (!sess.q.length) { go('home'); return; }
    renderCard();
  }
  function blankPhrase(en) {
    return en.replace(/⟦(.*?)⟧/g, function (m, w) { return '⟪BLANK' + w + '⟫'; });
  }
  function expected(c) {
    var w = wordOf(c.no), en = w.ph ? w.ph[0] : '', m = en.match(/⟦(.*?)⟧/g) || [];
    var a = m.map(function (x) { return x.slice(1, -1); });
    return { list: a.concat([w.w]), main: a.join(' ') || w.w };
  }
  function front(c) {
    var w = wordOf(c.no), meta = 'No.' + w.no + '・' + M.KIND[c.kind];
    if (c.type === 'e2j') {
      return '<span class="meta">' + meta + '</span><span class="hw">' + esc(w.w) + '</span>' + (w.pr ? '<span class="pr">' + esc(w.pr) + '</span>' : '') +
        (w.ph ? '<span class="phen">' + esc(plain(w.ph[0])) + '</span>' : '') + '<span class="hint">意味を頭の中で言ってからタップ</span>';
    }
    if (c.type === 'j2e') {
      var en = w.ph ? w.ph[0] : '⟦' + w.w + '⟧';
      var html = fmt(blankPhrase(en), null).replace(/<span class="r u">BLANK(.*?)<\/span>/g, function (m, x) { return '<span class="blank">' + esc(x.charAt(0)) + '</span>'; });
      return '<span class="meta">' + meta + '</span>' + (w.ph ? '<span class="phja">' + fmt(w.ph[1], null) + '</span>' : '') +
        '<span class="phen" style="font-size:22px;color:var(--ink)">' + html + '</span>' +
        '<div class="typein" onclick="event.stopPropagation()"><input id="type" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="英語を入力（任意）" aria-label="英語を入力"><button id="check">答え合わせ</button></div>' +
        '<span class="hint">入力しなくても、思い浮かべてからタップでOK</span>';
    }
    return '<span class="meta">' + meta + '</span>' + (c.kind === 'qa' ? '<span class="q" style="color:var(--blue)">Q. ' + latin(c.q, 'cn') + '</span>' :
      '<span class="hw" style="font-size:36px">' + esc(w.w) + '</span><span class="q">' + esc(w.w) + ' ' + esc(c.q) + '</span>') + '<span class="hint">答えを思い浮かべてからタップ</span>';
  }
  function back(c) {
    var w = wordOf(c.no);
    var head = '<div class="ans-head"><span class="w">' + esc(w.w) + '</span>' + (w.pr ? '<span class="p">' + esc(w.pr) + '</span>' : '') + '<span class="tiny">No.' + w.no + '・p.' + w.page + '</span></div>';
    var ph = w.ph ? '<div class="phrase"><span class="en">' + fmt(w.ph[0], null) + '</span><span class="ja">' + fmt(w.ph[1], null) + '</span></div>' : '';
    var more = w.ex.length ? '<details><summary>くわしく</summary><div class="ex" style="margin-top:6px">' + w.ex.map(exLine).join('') + '</div></details>' : '';
    if (c.type === 'e2j' || c.type === 'j2e') {
      var j = '';
      if (c.type === 'j2e' && sess.typed !== null) {
        j = sess.typed.ok ? '<div class="judge ok">正解！ ' + esc(sess.typed.v) + '</div>' : '<div class="judge ng">入力：' + esc(sess.typed.v || '（なし）') + ' → 正しくは ' + esc(sess.typed.exp) + '</div>';
      }
      return j + head + '<div class="def">' + fmt(w.def, 'se') + '</div>' + ph + more;
    }
    if (c.kind === 'qa') return head + '<div class="qa">Q. ' + latin(c.q, 'cn') + '</div><div class="def" style="font-size:16px">A. ' + latin(c.a, 'cn') + '</div>' + ph;
    return head + '<div class="q" style="font-weight:700">' + esc(w.w) + ' ' + esc(c.q) + '</div><div class="ex">' + c.ans.map(exLine).join('') + '</div><div class="def" style="font-size:14.5px">' + fmt(w.def, 'se') + '</div>';
  }
  function renderCard() {
    var c = M.CARD[sess.q[sess.i]], rest = sess.q.length - sess.i, total = sess.q.length;
    var k = c.type === 'e2j' ? 0 : c.type === 'j2e' ? 1 : 2;
    view.innerHTML = '<div class="wrap">' +
      '<div class="top"><a href="#home">‹ ホーム</a><span class="small muted">残り ' + rest + '</span></div>' +
      '<div class="prog"><i style="width:' + Math.round(sess.i / total * 100) + '%"></i></div>' +
      '<div class="kinds" aria-hidden="true">' + ['英→日', '日→英', '語法'].map(function (x, i) { return '<span class="' + (i === k ? 'on' : '') + '">' + x + '</span>'; }).join('') + '</div>' +
      '<div class="stage">' + (sess.flipped ? '<div class="card back">' + back(c) + '</div>' : '<div class="card" id="flip" role="button" tabindex="0">' + front(c) + '</div>') + '</div>' +
      '<div class="row2"><button class="btn bad" id="ng"' + (sess.flipped ? '' : ' disabled') + '>忘れた</button><button class="btn" id="ok"' + (sess.flipped ? '' : ' disabled') + '>覚えてた</button></div>' +
      '</div>';
    if (!sess.flipped) {
      sess.t0 = sess.t0 || Date.now();
      var fl = document.getElementById('flip');
      fl.onclick = flip;
      var inp = document.getElementById('type');
      if (inp) {
        var doCheck = function () {
          var v = inp.value.trim(), ex = expected(c), norm = function (s) { return s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim(); };
          var ok = v !== '' && ex.list.some(function (a) { return norm(a) === norm(v); });
          sess.typed = { v: v, ok: ok, exp: ex.main };
          flip();
        };
        document.getElementById('check').onclick = doCheck;
        inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); doCheck(); } };
      }
    } else {
      document.getElementById('ng').onclick = function () { grade(1); };
      document.getElementById('ok').onclick = function () { grade(3); };
      if (sess.typed) document.getElementById(sess.typed.ok ? 'ok' : 'ng').classList.add('suggest');
    }
  }
  function flip() { sess.flipped = true; renderCard(); }
  function grade(g) {
    var id = sess.q[sess.i], wasFirst = !M.S.cards[id] || M.S.cards[id].seen !== M.today();
    var ev = M.answer(id, g, Date.now() - sess.t0);
    if (wasFirst) { sess.firsts++; if (g === 3) sess.oks++; }
    if (ev) sess.events.push(ev);
    if (g === 1) { var pos = Math.min(sess.q.length, sess.i + 5); sess.q.splice(pos, 0, id); }
    sess.i++; sess.flipped = false; sess.t0 = 0; sess.typed = null;
    if (sess.i >= sess.q.length) { go('done'); return; }
    renderCard();
  }

  /* ---------- まとめ ---------- */
  function done() {
    if (!sess) { go('home'); return; }
    var st = M.stats(), lv = M.leaves(st.pts), nl = lv - sess.leavesBefore;
    view.innerHTML = '<div class="wrap">' +
      '<h1 class="title" style="text-align:center;margin-top:10px">今日もおつかれさま</h1>' +
      '<div class="box plantbox" style="flex:none">' + plantSVG(lv, { newFrom: sess.leavesBefore, flowers: flowersFor(st.fl), sparkle: nl > 0, scale: 0.85 }) +
      '<b style="color:var(--green)">' + (nl > 0 ? '新しい葉が' + nl + '枚開きました' : '植物が少しずつ育っています') + '</b>' +
      (lv < 24 ? '<div class="nextleaf" style="font-weight:400;color:var(--mu)"><span>次の葉まで</span><span class="bar"><i style="width:' + Math.round(M.leafProgress(st.pts) * 100) + '%"></i></span></div>' : '') + '</div>' +
      '<div class="sec"><div class="kv"><span>答えたカード</span><b>' + sess.firsts + '</b></div>' +
      '<div class="kv"><span>新しく定着</span><b style="color:var(--blue)">+' + Math.max(0, st.fl - sess.before.fl) + '語</b></div>' +
      '<div class="kv"><span>連続</span><b>' + M.streakNow() + '日</b></div></div>' +
      sess.events.map(function (no) { return '<div class="toast"><span class="w">' + esc(wordOf(no).w) + '</span> を克服しました（3回続けて正解）</div>'; }).join('') +
      '<button class="btn" id="home" style="margin-top:auto">ホームへ</button></div>';
    document.getElementById('home').onclick = function () { sess = null; go('home'); };
  }

  /* ---------- 記録 ---------- */
  function records() {
    var st = M.stats(), S = M.S, t = M.today();
    var pred = M.prediction(), exam = S.settings.exam;
    var look = '<span style="font-size:15px">このペースなら <b class="num" style="font-size:24px;color:var(--blue)">' + fmtDate(pred) + '</b> ごろ全部定着（目安）</span>' +
      (exam ? (pred <= exam ? '<span class="pill ok">試験に間に合いそうです</span>' : '<span class="pill ng">1日の新しい単語を増やすと間に合います</span>') : '<span class="tiny">設定で試験日を入れると、間に合うかを判定します</span>');
    var stages = M.STAGES.map(function (n, i) { return '<div>' + stageIcon(i) + '<b>' + st.cnt[i] + '</b><span>' + n + '</span></div>'; }).join('');
    var ma = M.monthAgoFl();
    var month = ma === null ? '<span class="small muted">30日分の記録がたまると、1か月前と比べられます</span>' :
      '<span style="font-size:15px">先月より <b class="num" style="font-size:28px;color:var(--blue)">' + (st.fl - ma >= 0 ? '+' : '') + (st.fl - ma) + '</b> 語 定着</span>';
    var now = M.dayToDate(t), y = now.getFullYear(), mo = now.getMonth(), first = M.dateToDay(y, mo, 1), dim = new Date(y, mo + 1, 0).getDate();
    var startDow = new Date(y, mo, 1).getDay(), cells = '';
    for (var i = 0; i < startDow; i++) cells += '<span class="x"></span>';
    for (var d = 0; d < dim; d++) {
      var n = S.days[first + d] || 0, lv = n === 0 ? '' : n < 20 ? 'l1' : n < 50 ? 'l2' : 'l3';
      cells += '<span class="' + lv + (first + d === t ? ' today' : '') + '">' + (d + 1) + '</span>';
    }
    var mis = M.mistakes();
    var misHtml = mis.length ? mis.map(function (x) { return '<div class="kv"><span style="font:17px var(--se)">' + esc(x[0].w) + '</span><span class="small muted">' + x[1] + '回ミス</span></div>'; }).join('') : '<span class="small muted">まだありません</span>';
    var acc = M.kindAccuracy();
    var accHtml = acc.length ? acc.map(function (x, i) { return '<div class="acc"><span>' + M.KIND[x[0]] + '</span><span class="bar"><i class="' + (i === 0 && acc.length > 1 ? 'weak' : '') + '" style="width:' + x[1] + '%"></i></span><span style="text-align:right">' + x[1] + '%</span></div>'; }).join('') + '<span class="tiny">最近30日・最初に答えた時の正解率</span>' : '<span class="small muted">もう少し解くと表示されます</span>';
    var bd = M.badges().map(function (b) {
      return '<div><svg width="40" height="44" viewBox="0 0 46 50" aria-hidden="true"><path d="M23 2 L43 13 V37 L23 48 L3 37 V13 Z" fill="' + (b[1] ? 'var(--blue)' : 'var(--line)') + '"/></svg>' + b[0] + '</div>';
    }).join('');
    view.innerHTML = '<div class="wrap">' +
      '<div class="top"><a href="#home">‹ ホーム</a></div><h1 class="title" style="color:var(--ink)">記録</h1>' +
      '<section class="sec"><h2>見通し</h2>' + look + '</section>' +
      '<section class="sec"><h2>記憶の強さ</h2><div class="stages">' + stages + '</div><span class="tiny">何日空けても思い出せるかで、種→芽→葉→つぼみ→花と育ちます（花＝定着・21日以上）</span></section>' +
      '<section class="sec"><h2>先月との比べ</h2>' + month + '</section>' +
      '<section class="sec"><h2>' + (mo + 1) + '月</h2><div class="cal">' + cells + '</div><span class="tiny">色が濃いほど多く復習した日・オレンジの枠が今日</span></section>' +
      '<section class="sec"><h2>よく間違える単語</h2>' + misHtml + '</section>' +
      '<section class="sec"><h2>問題の種類ごとの正解率</h2>' + accHtml + '</section>' +
      '<section class="sec"><h2>バッジ</h2><div class="badges">' + bd + '</div></section>' +
      '<a class="sec" href="#zukan" style="flex-direction:row;justify-content:space-between;text-decoration:none;color:var(--ink);font-weight:700"><span>覚えた単語の図鑑</span><span style="color:var(--blue)">' + st.fl + ' / ' + M.WORDS.length + ' ›</span></a>' +
      '</div>';
  }

  /* ---------- 図鑑 ---------- */
  function entryHTML(w) {
    var x = I[w.no] || [[]];
    return '<div class="ans-head"><span class="w">' + esc(w.w) + '</span>' + (w.pr ? '<span class="p">' + esc(w.pr) + '</span>' : '') + '<span class="tiny">No.' + w.no + '・p.' + w.page + '</span></div>' +
      (w.ph ? '<div class="phrase"><span class="en">' + fmt(w.ph[0], null) + '</span><span class="ja">' + fmt(w.ph[1], null) + '</span></div>' : '') +
      '<div class="def">' + fmt(w.def, 'se') + '</div>' + (w.ex.length ? '<div class="ex">' + w.ex.map(exLine).join('') + '</div>' : '') +
      (x[1] ? '<div class="qa">Q. ' + latin(x[1], 'cn') + '</div><div class="qa" style="color:var(--ink)">A. ' + latin(x[2], 'cn') + '</div>' : '');
  }
  function zukan() {
    var items = M.WORDS.map(function (w) {
      var s = M.stage(w.no);
      return s === 0 ? '<button disabled><span class="w">？？？</span><span class="n">No.' + w.no + '</span></button>' :
        '<button data-no="' + w.no + '">' + stageIcon(s) + '<span class="w">' + esc(w.w) + '</span><span class="n">No.' + w.no + '・' + M.STAGES[s] + '</span></button>';
    }).join('');
    view.innerHTML = '<div class="wrap"><div class="top"><a href="#records">‹ 記録</a></div><h1 class="title" style="color:var(--ink)">図鑑</h1>' +
      '<span class="small muted">学習した単語が集まります。タップでくわしく見られます。</span><div class="zk">' + items + '</div></div>';
    view.querySelectorAll('.zk button[data-no]').forEach(function (b) { b.onclick = function () { openModal(entryHTML(wordOf(+b.dataset.no))); }; });
  }
  function openModal(html) {
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '<button class="btn ghost" id="close">閉じる</button></div>';
    document.body.appendChild(m);
    var close = function () { m.remove(); };
    m.onclick = function (e) { if (e.target === m) close(); };
    m.querySelector('#close').onclick = close;
  }

  /* ---------- 設定 ---------- */
  function settings() {
    var S = M.S, st = S.settings, exam = '';
    if (st.exam) { var d = M.dayToDate(st.exam); exam = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    var opts = function (list, cur) { return list.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join(''); };
    view.innerHTML = '<div class="wrap"><div class="top"><a href="#home">‹ ホーム</a></div><h1 class="title" style="color:var(--ink)">設定</h1>' +
      '<section class="sec"><label class="field">試験日<input type="date" id="exam" value="' + exam + '"></label>' +
      '<label class="field">1日の新しい単語<select id="npd">' + opts([[0, '自動（いまは' + M.newPerDay() + '語）'], [5, '5語'], [10, '10語'], [15, '15語'], [20, '20語'], [30, '30語']], st.newPerDay) + '</select></label>' +
      '<label class="field">目標の記憶率<select id="ret">' + opts([[0.85, '85%（復習少なめ）'], [0.9, '90%（おすすめ）'], [0.95, '95%（復習多め）']], st.retention) + '</select></label>' +
      '<span class="tiny">自動のときは、試験の3週間前までに全部の単語を一度学習できる数にします</span></section>' +
      '<section class="sec"><h2>出題する問題</h2><span class="check"><input type="checkbox" checked disabled>英→日（意味）</span>' +
      '<label class="check"><input type="checkbox" id="spell"' + (st.spell ? ' checked' : '') + '>日→英（綴り）</label>' +
      '<label class="check"><input type="checkbox" id="usage"' + (st.usage ? ' checked' : '') + '>語法・派生語・Q&A</label>' +
      '<span class="tiny">日→英と語法は、意味を覚えた翌日以降に出題されます</span></section>' +
      '<section class="sec"><h2>記録の引っ越し</h2><span class="small muted">記録はこの端末のブラウザの中だけに保存されます。別の端末に移すときは、書き出したファイルを読み込みます。</span>' +
      '<button class="btn ghost" id="exp">記録を書き出す</button><label class="btn ghost" style="cursor:pointer">記録を読み込む<input type="file" id="imp" accept="application/json,.json" hidden></label><span id="msg" class="small"></span></section>' +
      '<section class="sec"><h2>リセット</h2><button class="btn bad" id="reset">記録をすべて消す</button></section></div>';
    var $ = function (id) { return document.getElementById(id); };
    $('exam').onchange = function () { var v = this.value; if (!v) st.exam = null; else { var p = v.split('-'); st.exam = M.dateToDay(+p[0], +p[1] - 1, +p[2]); } M.save(); settings(); };
    $('npd').onchange = function () { st.newPerDay = +this.value; M.save(); };
    $('ret').onchange = function () { st.retention = +this.value; M.save(); };
    $('spell').onchange = function () { st.spell = this.checked; M.save(); };
    $('usage').onchange = function () { st.usage = this.checked; M.save(); };
    $('exp').onclick = function () {
      var blob = new Blob([JSON.stringify(M.S)], { type: 'application/json' }), a = document.createElement('a');
      var d = M.dayToDate(M.today());
      a.href = URL.createObjectURL(blob); a.download = 'vocab-record-' + d.getFullYear() + (d.getMonth() + 1) + d.getDate() + '.json';
      document.body.appendChild(a); a.click(); a.remove(); $('msg').textContent = '書き出しました';
    };
    $('imp').onchange = function () {
      var f = this.files[0]; if (!f) return;
      f.text().then(function (txt) { try { M.importData(JSON.parse(txt)); $('msg').textContent = '読み込みました'; } catch (e) { $('msg').textContent = '読み込めませんでした：' + e.message; } });
    };
    var armed = false;
    $('reset').onclick = function () {
      if (!armed) { armed = true; this.textContent = 'もう一度押すと消えます'; return; }
      M.reset(); sess = null; go('home');
    };
  }

  /* ---------- 画面の切り替え ---------- */
  function route() {
    var h = (location.hash || '#home').slice(1);
    if (h !== 'review' && h !== 'done' && sess && sess.i < sess.q.length) { /* 途中でホームに戻った時は次回続きから */ }
    ({ home: home, review: review, done: done, records: records, zukan: zukan, settings: settings }[h] || home)();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', function (e) {
    if ((location.hash || '').slice(1) !== 'review' || !sess || /^(INPUT|BUTTON|SUMMARY|A)$/.test(e.target.tagName)) return;
    if (!sess.flipped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); }
    else if (sess.flipped && (e.key === '1' || e.key === 'ArrowLeft')) grade(1);
    else if (sess.flipped && (e.key === '2' || e.key === 'ArrowRight')) grade(3);
  });
  route();
})();
