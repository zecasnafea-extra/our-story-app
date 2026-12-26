/* Duo Arcade quiz engine: two players answer the same multiple-choice questions at the same time.
   Used by mathquiz.html and trivia.html. Needs shared.js and theme.css. */
(function (w) {
  var css = '.cat{justify-self:center;font:700 15px var(--head);background:var(--sun);border:3px solid var(--line);border-radius:99px;padding:4px 16px;box-shadow:var(--pop)}' +
    '.time{height:16px;border:3px solid var(--line);border-radius:99px;background:#fff;overflow:hidden}.time i{display:block;height:100%;width:100%;background:var(--mint);transition:width .25s linear,background .25s}.time i.low{background:var(--coral)}' +
    '.qtext{font:700 clamp(24px,6.5vw,34px)/1.25 var(--head);text-align:center;padding:6px 0}' +
    '.qopts{display:grid;gap:10px}.qopt{min-height:54px;padding:8px 16px;border:3px solid var(--line);border-radius:16px;background:#fff;box-shadow:var(--pop);font:700 18px var(--head);text-align:left;display:flex;align-items:center;gap:12px;transition:transform .1s,box-shadow .1s}' +
    '.qopt:active:not(:disabled){transform:translateY(3px);box-shadow:0 1px 0 var(--line)}.qopt .l{width:30px;height:30px;border-radius:50%;border:3px solid var(--line);display:grid;place-items:center;font-size:14px;background:var(--cream);flex:none}' +
    '.qopt.sel{background:var(--sun)}.qopt.right{background:var(--mint)}.qopt.wrong{background:#ffd0d0}.qopt:disabled{cursor:default}.qopt .tags{margin-left:auto;display:flex;gap:6px}' +
    '.qopt .tg{font:800 12px var(--ui);padding:2px 9px;border-radius:99px;border:2px solid var(--line)}.qopt .tg.blue{background:var(--blue);color:#fff}.qopt .tg.pink{background:var(--pink)}' +
    '.rc{display:grid;grid-template-columns:1fr auto auto;gap:10px;align-items:center;padding:8px 12px;border:3px solid var(--line);border-radius:14px;background:var(--cream);font-weight:800}.rc small{display:block;color:var(--muted);font-weight:700}.rc .p{font:700 18px var(--head);min-width:34px;text-align:center}.rc .p.blue{color:#1c5fd1}.rc .p.pink{color:#c2186a}.recap{display:grid;gap:6px}' +
    '.tip{text-align:center;font-weight:800;font-size:14px;color:var(--muted);min-height:20px}.tip.hot{color:#137a45}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function enc(qs) { return qs.map(function (q) { return [q.q].concat(q.o, [q.a, q.cat || '']).join('\t'); }).join('\n'); }
  function dec(s) { return String(s).split('\n').map(function (l) { var p = l.split('\t'); return { q: p[0], o: p.slice(1, 5), a: Number(p[5]), cat: p[6] || '' }; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }

  w.QuizGame = function (cfg) {
    var $ = function (s) { return document.querySelector(s); };
    var ME = Duo.pid, GID = cfg.gid, TOTAL = cfg.total || 10, LETTERS = 'ABCD';
    var S, awarded = {}, curId = null, k = 0, t0 = 0, timer = null, revealT = null, revealK = -1, qs = [], qsId = null, set = {};
    cfg.settings.forEach(function (s) { set[s.key] = s.def; });
    $('#back').href = Duo.backLink();
    function esc(t) { return Duo.esc(t); }
    function toast(t) { var e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, 1800); }
    function pl(m) { return String(m.players).split(','); }
    function oppId(m) { return pl(m).filter(function (x) { return x !== ME; })[0]; }
    function nm(m, id) { return (m.names && m.names[id]) || 'Player'; }
    function res(m, i) { return (m.res && m.res[i]) || {}; }
    function questions(m) { if (qsId !== m.id) { qs = dec(m.qs); qsId = m.id; } return qs; }
    function totals(m) { var t = {}; pl(m).forEach(function (id) { t[id] = 0; }); for (var i = 0; i < m.total; i++) { var r = res(m, i); pl(m).forEach(function (id) { if (r[id]) t[id] += r[id].pts || 0; }); } return t; }

    function startMatch() {
      var o = S.opp(); if (!o) return;
      var names = {}; names[ME] = Duo.cfg.name; names[o.id] = o.name;
      var list = cfg.makeQuestions(set, TOTAL);
      curId = null;
      S.start({ id: Duo.uid(), players: ME + ',' + o.id, total: list.length, limit: cfg.limit(set), phase: 'run', names: names, qs: enc(list), label: cfg.label ? cfg.label(set) : '' }).catch(function () { toast('Could not start. Check the connection.'); });
    }
    function syncRound() {
      var m = S.M; if (!S.active() || m.id === curId) return;
      curId = m.id; revealK = -1; clearTimeout(revealT);
      k = 0; while (k < m.total && res(m, k)[ME] && res(m, k)[oppId(m)]) k++;
      if (k < m.total && !res(m, k)[ME]) beginRound();
    }
    function beginRound() { t0 = Date.now(); clearInterval(timer); timer = setInterval(tick, 250); }
    function tick() {
      var m = S.M; if (!S.active() || k >= m.total || res(m, k)[ME]) { clearInterval(timer); return; }
      var left = Math.max(0, m.limit * 1000 - (Date.now() - t0)), bar = $('#tbar');
      if (bar) { bar.style.width = (left / (m.limit * 10)) + '%'; bar.className = left < m.limit * 300 ? 'low' : ''; var tx = $('#tsec'); if (tx) tx.textContent = Math.ceil(left / 1000) + 's'; }
      if (left <= 0) { clearInterval(timer); report(-1, m.limit * 1000); }
    }
    function report(pick, ms) {
      var m = S.M, q = questions(m)[k], ok = pick === q.a, pts = ok ? Math.max(10, 10 + Math.round(10 * (1 - ms / (m.limit * 1000)))) : 0;
      S.setIn(['res', String(k), ME], { pts: pts, ms: ms, ok: ok ? 1 : 0, pick: pick }).catch(function () { toast('Connection hiccup. Retrying...'); });
    }
    function bar() {
      var m = S.M, act = S.active(), o = S.opp(), t = act ? totals(m) : null, h = '';
      function pill(id, name, sub, sc) { return '<div class="pill ' + Duo.colorOf(id) + '"><div class="av">' + esc((name || '?').charAt(0).toUpperCase()) + '</div><div style="min-width:0"><b>' + esc(name) + '</b><small>' + sub + '</small></div>' + (sc == null ? '' : '<div class="sc">' + sc + '</div>') + '</div>'; }
      h += pill(ME, Duo.cfg.name + ' (you)', act ? 'question ' + Math.min(k + 1, m.total) + ' of ' + m.total : 'ready', act ? t[ME] : null);
      if (act) { var oi = oppId(m); h += pill(oi, nm(m, oi), k < m.total && res(m, k)[oi] ? 'answered' : 'thinking...', t[oi]); }
      else if (o) h += pill(o.id, o.name, 'here now', null);
      else h += '<div class="pill off"><div class="av">?</div><div><b>Waiting</b><small>open the game on their PC</small></div></div>';
      $('#bar').innerHTML = h;
      var net = $('#net'); net.className = 'net ' + (S.err ? 'bad' : 'on'); net.lastChild.textContent = S.err ? 'reconnecting' : 'online';
    }
    function render() {
      bar();
      var stg = $('#stage'), m = S.M;
      if (!Duo.connected()) { stg.innerHTML = '<div class="panel"><h2>Not connected</h2><p>Open the lobby and enter your database link and room code first.</p><a class="btn" href="' + esc(Duo.backLink()) + '">Open lobby</a></div>'; return; }
      if (!S.active()) { stg.innerHTML = startHTML(); return; }
      syncRound();
      if (k >= m.total) { stg.innerHTML = finalHTML(m); return; }
      var r = res(m, k), oi = oppId(m);
      if (r[ME] && r[oi]) { stg.innerHTML = revealHTML(m, r); scheduleNext(m); return; }
      if (r[ME]) { stg.innerHTML = '<div class="panel">' + head(m) + '<div class="banner ' + (r[ME].ok ? 'win' : 'lose') + '">' + (r[ME].pick < 0 ? 'Time is up!' : (r[ME].ok ? 'Correct! +' + r[ME].pts : 'Not quite.')) + '</div><p class="big" style="font-size:20px">Waiting for ' + esc(nm(m, oi)) + '...</p></div>'; return; }
      stg.innerHTML = playHTML(m, r[oi]);
      tick();
    }
    function head(m) { var q = questions(m)[k]; return '<div class="cat">' + esc(q.cat || cfg.title) + '</div>'; }
    function startHTML() {
      var o = S.opp(), h = '<div class="panel"><h2>' + esc(cfg.title) + '</h2><p>' + cfg.intro + '</p>';
      cfg.settings.forEach(function (s) {
        h += '<div><b style="font-size:14px">' + esc(s.label) + '</b><div class="seg" style="margin-top:6px;flex-wrap:wrap">' + s.options.map(function (op) { return '<button type="button" data-set="' + s.key + '" data-val="' + esc(op[0]) + '" aria-pressed="' + (String(set[s.key]) === String(op[0])) + '">' + esc(op[1]) + '</button>'; }).join('') + '</div></div>';
      });
      return h + '<div class="row"><button class="btn" data-act="start" type="button"' + (o ? '' : ' disabled') + '>' + (o ? 'Start with ' + esc(o.name) : 'Waiting for the other player') + '</button>' + (S.joinable() ? '<button class="btn mint" data-act="join" type="button">Join running match</button>' : '') + '</div></div>';
    }
    function playHTML(m, oppDone) {
      var q = questions(m)[k], h = '<div class="panel">' + head(m);
      h += '<div class="time" aria-hidden="true"><i id="tbar"></i></div><div class="tip" id="tsec" style="font-size:18px">' + m.limit + 's</div>';
      h += '<div class="qtext">' + esc(q.q) + '</div><div class="qopts">' + q.o.map(function (o, i) { return '<button class="qopt" data-pick="' + i + '" type="button"><span class="l">' + LETTERS[i] + '</span><span>' + esc(o) + '</span></button>'; }).join('') + '</div>';
      h += '<div class="tip' + (oppDone ? ' hot' : '') + '">' + (oppDone ? esc(nm(m, oppId(m))) + ' already answered!' : '') + '</div></div>';
      return h;
    }
    function revealHTML(m, r) {
      var q = questions(m)[k], oi = oppId(m);
      function line(id) { var x = r[id]; return '<div class="rc"><div>' + esc(id === ME ? 'You' : nm(m, id)) + '<small>' + (x.pick < 0 ? 'no answer' : (x.ok ? 'correct in ' : 'wrong, ') + (x.ms / 1000).toFixed(1) + 's') + '</small></div><div></div><div class="p ' + Duo.colorOf(id) + '">+' + x.pts + '</div></div>'; }
      var h = '<div class="panel">' + head(m) + '<div class="qtext">' + esc(q.q) + '</div><div class="qopts">';
      q.o.forEach(function (o, i) {
        var tags = (r[ME].pick === i ? '<span class="tg ' + Duo.colorOf(ME) + '">You</span>' : '') + (r[oi].pick === i ? '<span class="tg ' + Duo.colorOf(oi) + '">' + esc(nm(m, oi)) + '</span>' : '');
        h += '<div class="qopt ' + (i === q.a ? 'right' : (r[ME].pick === i || r[oi].pick === i ? 'wrong' : '')) + '"><span class="l">' + LETTERS[i] + '</span><span>' + esc(o) + '</span><span class="tags">' + tags + '</span></div>';
      });
      return h + '</div><div class="recap">' + line(ME) + line(oi) + '</div><p class="muted" style="text-align:center">' + (k + 1 < m.total ? 'Next question coming up...' : 'Final scores coming up...') + '</p></div>';
    }
    function scheduleNext(m) {
      if (revealK === k) return; revealK = k; clearTimeout(revealT);
      revealT = setTimeout(function () { k++; if (k < m.total) beginRound(); render(); }, 3600);
    }
    function finalHTML(m) {
      var t = totals(m), oi = oppId(m), a = t[ME], b = t[oi], cls = a === b ? 'tie' : (a > b ? 'win' : 'lose');
      var txt = a === b ? 'It is a tie!' : (a > b ? 'You win!' : esc(nm(m, oi)) + ' wins this one.');
      if (a > b && !awarded[m.id]) { awarded[m.id] = true; Duo.award(GID + '_' + m.id, GID).catch(function () { awarded[m.id] = false; }); }
      var q = questions(m), rows = '';
      for (var i = 0; i < m.total; i++) { var r = res(m, i); rows += '<div class="rc"><div>' + esc(q[i].q) + '<small>' + esc(q[i].o[q[i].a]) + '</small></div><div class="p ' + Duo.colorOf(ME) + '">' + ((r[ME] || {}).pts || 0) + '</div><div class="p ' + Duo.colorOf(oi) + '">' + ((r[oi] || {}).pts || 0) + '</div></div>'; }
      return '<div class="panel"><h2>Final result</h2><div class="banner ' + cls + '">' + txt + '</div><div class="big">' + a + ' &ndash; ' + b + '</div><div class="recap">' + rows + '</div><div class="row" style="justify-content:center"><button class="btn" data-act="start" type="button"' + (S.opp() ? '' : ' disabled') + '>Play again</button><button class="btn alt" data-act="leave" type="button">Close</button></div></div>';
    }

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act],[data-pick],[data-set]'); if (!t) return;
      var m = S.M;
      if (t.dataset.set) { set[t.dataset.set] = t.dataset.val; return render(); }
      if (t.dataset.pick !== undefined) {
        if (!S.active() || m.phase !== 'run' || k >= m.total || res(m, k)[ME]) return;
        clearInterval(timer); return report(Number(t.dataset.pick), Date.now() - t0);
      }
      var a = t.dataset.act;
      if (a === 'start') { curId = null; startMatch(); } else if (a === 'join') S.join(); else if (a === 'leave') { if (confirm('Leave this match? Your friend will see it as left.')) S.leave(); }
    });
    document.addEventListener('keydown', function (e) {
      if (!S.active() || S.M.phase !== 'run' || k >= S.M.total || res(S.M, k)[ME]) return;
      var i = 'abcd1234'.indexOf(e.key.toLowerCase()); if (i < 0) return;
      clearInterval(timer); report(i % 4, Date.now() - t0);
    });
    S = Duo.session(GID, function () { if (!S) return; render(); });
    render();
  };
  w.QuizGame.shuffle = shuffle;
})(window);
