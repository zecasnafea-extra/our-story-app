/* Arc: a tiny shared engine for two-player games (used by the newer games).
   Arc.run({ gid, title, intro, settings:[{key,label,opts:[[v,label]],def}], start(setup), label(m,id), score(m,id),
             view(m,X) -> {sig, html, after, noLeave}, click(act,el,m,X), submit(formId,m,X,ev), input(ev,m,X) }) */
(function () {
  function run(cfg) {
    var $ = function (s) { return document.querySelector(s); };
    var ME = Duo.pid, S, mid = null, lastSig = '', awarded = {}, setup = {};
    (cfg.settings || []).forEach(function (s) { setup[s.key] = s.def; });
    $('#back').href = Duo.backLink();
    function esc(t) { return Duo.esc(String(t === undefined || t === null ? '' : t)); }
    var X = {
      ME: ME, esc: esc, setup: setup,
      has: function (v) { return v !== undefined && v !== null; },
      pl: function (m) { return String(m.players).split(','); },
      oppOf: function (m) { return String(m.players).split(',').filter(function (x) { return x !== ME; })[0]; },
      nm: function (m, id) { return (m.names && m.names[id]) || 'Player'; },
      S: function () { return S; },
      rerender: function () { lastSig = ''; render(); },
      set: function (parts, v) { return S.setIn(parts, v); },
      patch: function (o) { return S.patch(o); },
      /* per-round data: m[key]['r<round>'][pid] */
      g: function (m, key, r, id) { var a = m[key] && m[key]['r' + r]; var v = a ? a[id] : undefined; return v === null ? undefined : v; },
      lines: function (v) { return v ? String(v).split('\n').filter(Boolean) : []; },
      hash: function (s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
      rng: function (seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
      shuffle: function (arr, rnd) { var a = arr.slice(), i, j, x; for (i = a.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x; } return a; },
      roundOf: function (m, id) { var N = Number(m.rounds), r; for (r = 1; r <= N; r++) if (!X.has(X.g(m, 'nx', r, id))) return r; return N + 1; },
      nextRound: function (m) { return S.setIn(['nx', 'r' + X.roundOf(m, ME), ME], 1); },
      draft: {},
      color: function (id) { return Duo.colorOf(id) === 'pink' ? '#ff7eb6' : '#4d96ff'; },
      /* finished-match block: banner, score, play again. Awards the win once. */
      finish: function (m, a, b, note) {
        var oi = X.oppOf(m);
        if (a > b && !awarded[m.id]) { awarded[m.id] = true; Duo.award(cfg.gid + '_' + m.id, cfg.gid).catch(function () { awarded[m.id] = false; }); }
        return '<div class="banner ' + (a > b ? 'win' : a < b ? 'lose' : 'tie') + '">' + (a > b ? 'You win!' : a < b ? esc(X.nm(m, oi)) + ' wins!' : 'A tie!') + '</div>' +
          (cfg.score ? '<div class="big">' + esc(Duo.cfg.name) + ' ' + a + ' - ' + b + ' ' + esc(X.nm(m, oi)) + '</div>' : '') + (note ? '<p class="muted" style="text-align:center">' + note + '</p>' : '') +
          '<div class="row" style="justify-content:center"><button class="btn" data-act="again" type="button"' + (S.opp() ? '' : ' disabled') + '>Play again</button><button class="btn alt" data-act="leave" type="button">Close</button></div>';
      }
    };
    function seg(key, opts) { return '<div class="seg" style="margin-top:6px">' + opts.map(function (x) { return '<button type="button" data-set="' + key + '" data-v="' + x[0] + '" aria-pressed="' + (String(setup[key]) === String(x[0])) + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
    function bar() {
      var m = S.M, act = S.active(), o = S.opp(), h = '';
      function pill(id, name, sub, sc) { return '<div class="pill ' + Duo.colorOf(id) + '"><div class="av">' + esc((name || '?').charAt(0).toUpperCase()) + '</div><div style="min-width:0"><b>' + esc(name) + '</b><small>' + esc(sub) + '</small></div>' + (sc !== undefined ? '<div class="sc">' + sc + '</div>' : '') + '</div>'; }
      if (act) {
        var oi = X.oppOf(m);
        h += pill(ME, Duo.cfg.name + ' (you)', cfg.label ? cfg.label(m, ME, X) : '', cfg.score ? cfg.score(m, ME, X) : undefined);
        h += pill(oi, X.nm(m, oi), cfg.label ? cfg.label(m, oi, X) : '', cfg.score ? cfg.score(m, oi, X) : undefined);
      } else {
        h += pill(ME, Duo.cfg.name + ' (you)', 'ready');
        if (o) h += pill(o.id, o.name, 'here now'); else h += '<div class="pill off"><div class="av">?</div><div><b>Waiting</b><small>open the game on their PC</small></div></div>';
      }
      $('#bar').innerHTML = h;
      var net = $('#net'); net.className = 'net ' + (S.err ? 'bad' : 'on'); net.lastChild.textContent = S.err ? 'reconnecting' : 'online';
    }
    function render() {
      bar();
      var st = $('#stage'), m = S.M;
      if (!Duo.connected()) { st.innerHTML = '<div class="panel"><h2>Not connected</h2><p>Open the lobby and enter your database link and room code first.</p><a class="btn" href="' + esc(Duo.backLink()) + '">Open lobby</a></div>'; return; }
      if (!S.active()) {
        var o = S.opp(); lastSig = '';
        st.innerHTML = '<div class="panel"><h2>' + esc(cfg.title) + '</h2><p>' + cfg.intro + '</p>' +
          (cfg.settings || []).map(function (s) { return '<div><b style="font-size:14px">' + esc(s.label) + '</b>' + seg(s.key, s.opts) + '</div>'; }).join('') +
          '<div class="row"><button class="btn" data-act="start" type="button"' + (o ? '' : ' disabled') + '>' + (o ? 'Start with ' + esc(o.name) : 'Waiting for the other player') + '</button>' + (S.joinable() ? '<button class="btn mint" data-act="join" type="button">Join running match</button>' : '') + '</div></div>';
        return;
      }
      if (m.id !== mid) { mid = m.id; if (cfg.onNew) cfg.onNew(m, X); }
      var v = cfg.view(m, X), sig = m.id + '|' + v.sig;
      if (sig === lastSig) return; lastSig = sig;
      st.innerHTML = '<div class="panel">' + v.html + (v.noLeave ? '' : '<div class="row" style="justify-content:center"><button class="btn alt sm" data-act="leave" type="button">Leave match</button></div>') + '</div>';
      if (v.after) v.after(m);
    }
    function start() {
      var o = S.opp(); if (!o) return; var names = {}; names[ME] = Duo.cfg.name; names[o.id] = o.name;
      var base = { id: Duo.uid(), players: ME + ',' + o.id, names: names }, extra = cfg.start ? cfg.start(setup, X) : {};
      Object.keys(extra).forEach(function (k) { base[k] = extra[k]; });
      mid = null; lastSig = '';
      S.start(base).catch(function () { alert('Could not start. Check the connection.'); });
    }
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act],[data-set]'); if (!t) return;
      if (t.dataset.set) { var k = t.dataset.set, v = t.dataset.v, def = (cfg.settings || []).filter(function (s) { return s.key === k; })[0]; setup[k] = typeof def.def === 'number' ? Number(v) : v; lastSig = ''; return render(); }
      var a = t.dataset.act;
      if (a === 'start' || a === 'again') return start();
      if (a === 'join') { lastSig = ''; return S.join(); }
      if (!S.active()) return;
      if (a === 'leave') { if (!confirm('Leave this match? Your friend will see it as left.')) return; lastSig = ''; mid = null; if (cfg.onLeave) cfg.onLeave(); return S.leave(); }
      if (cfg.click) cfg.click(a, t, S.M, X);
    });
    document.addEventListener('submit', function (e) { if (!S || !S.active() || !cfg.submit) return; e.preventDefault(); cfg.submit(e.target.id, S.M, X, e); });
    document.addEventListener('input', function (e) { if (S && S.active() && cfg.input) cfg.input(e, S.M, X); });
    S = Duo.session(cfg.gid, function () { if (!S) return; render(); });
    render();
  }
  window.Arc = { run: run };
})();
