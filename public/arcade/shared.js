/* Duo Arcade shared code: room connection, who is online, wins.
   Every game and the lobby load this file. Keep it next to them in the same folder. */
(function (w) {
  'use strict';
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function rnd(n) { return Math.random().toString(36).slice(2, 2 + n); }

  var q = new URLSearchParams(location.search);
  var saved = lsGet('duo.cfg') || lsGet('uw.sync') || {};
  var cfg = {
    url: (q.get('u') || saved.url || '').trim().replace(/\/+$/, ''),
    room: (q.get('r') || saved.room || '').trim(),
    name: (q.get('n') || saved.name || '').trim().slice(0, 16),
    color: (q.get('c') || saved.color || 'blue') === 'pink' ? 'pink' : 'blue'
  };
  var pid = q.get('p') || lsGet('duo.pid') || lsGet('uw.pid') || rnd(8);
  if (!cfg.name) cfg.name = 'Player' + (100 + Math.floor(Math.random() * 900));

  var Duo = { cfg: cfg, pid: pid };
  function persist() { lsSet('duo.cfg', cfg); lsSet('uw.sync', cfg); lsSet('duo.pid', pid); lsSet('uw.pid', pid); }
  persist();

  Duo.connected = function () { return !!(cfg.url && cfg.room); };
  Duo.save = function (p) {
    if (p.url != null) cfg.url = String(p.url).trim().replace(/\/+$/, '');
    if (p.room != null) cfg.room = String(p.room).trim();
    if (p.name != null) cfg.name = String(p.name).trim().slice(0, 16) || cfg.name;
    if (p.color != null) cfg.color = p.color === 'pink' ? 'pink' : 'blue';
    persist();
  };
  Duo.base = function () {
    if (!Duo.connected()) return '';
    return cfg.url + '/rooms/' + encodeURIComponent(cfg.room.replace(/[.#$\[\]\/]/g, '-'));
  };
  /* A link to another page of the folder that carries the connection with it. */
  Duo.link = function (file) {
    var p = new URLSearchParams({ u: cfg.url, r: cfg.room, n: cfg.name, p: pid, c: cfg.color });
    return file + '?' + p.toString();
  };
  /* Embedded mode (inside the Our Story app): the parent page sends a Firebase login token with
     postMessage({type:'duo-auth', token}) and every database call carries it as ?auth=<token>.
     Outside an iframe nothing changes. The page asks for a token with {type:'duo-need-auth'}. */
  var token = '', waiting = [], embedded = false;
  try { embedded = w.parent !== w; } catch (e) {}
  function askAuth(expired) { try { w.parent.postMessage({ type: 'duo-need-auth', expired: !!expired }, location.origin); } catch (e) {} }
  w.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'duo-auth') return;
    token = String(e.data.token || ''); waiting.splice(0).forEach(function (f) { f(); });
  });
  function ready(expired) {
    if (!embedded || (token && !expired)) return Promise.resolve();
    return new Promise(function (res) { waiting.push(res); askAuth(expired); setTimeout(res, 6000); });
  }
  function authQ() { return token ? '?auth=' + encodeURIComponent(token) : ''; }
  Duo.embedded = embedded;
  /* Wordle makes its own database calls: in embedded mode they get the token too. */
  if (embedded && w.fetch) {
    var fetch0 = w.fetch.bind(w);
    w.fetch = function (u, o) {
      if (typeof u === 'string' && cfg.url && u.indexOf(cfg.url) === 0 && u.indexOf('auth=') < 0) {
        return ready().then(function () { return fetch0(token ? u + (u.indexOf('?') >= 0 ? '&' : '?') + 'auth=' + encodeURIComponent(token) : u, o); });
      }
      return fetch0(u, o);
    };
  }
  function call(method, path, body, retried) {
    if (!Duo.connected()) return Promise.reject(new Error('not connected'));
    var opt = { method: method };
    if (body !== undefined) opt.body = JSON.stringify(body);
    return ready().then(function () {
      return fetch(Duo.base() + path + '.json' + authQ(), opt);
    }).then(function (r) {
      if ((r.status === 401 || r.status === 403) && embedded && !retried) { token = ''; return ready(true).then(function () { return call(method, path, body, true); }); }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  Duo.get = function (path) { return call('GET', path); };
  Duo.put = function (path, data) { return call('PUT', path, data); };
  Duo.patch = function (path, data) { return call('PATCH', path, data); };
  Duo.del = function (path) { return call('DELETE', path); };
  Duo.esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };

  /* Presence: every few seconds say where I am and read who else is here.
     Freshness is judged by whether a player's stamp keeps changing, never by comparing two PC clocks. */
  var seen = {}, pres = null, game = 'lobby';
  Duo.startPresence = function (where, cb) {
    game = where;
    if (pres) clearInterval(pres);
    function tick() {
      if (!Duo.connected()) { cb && cb([], null); return; }
      var now = Date.now();
      Duo.put('/lobby/' + pid, { name: cfg.name, game: game, color: cfg.color, ts: now })
        .then(function () { return Duo.get('/lobby'); })
        .then(function (d) {
          d = d || {};
          var t = Date.now(), list = [];
          Object.keys(d).forEach(function (id) {
            var p = d[id]; if (!p || id === pid) return;
            var s = seen[id];
            if (!s || s.ts !== p.ts) seen[id] = s = { ts: p.ts, at: t };
            if (t - s.at < 30000) list.push({ id: id, name: String(p.name || 'Player').slice(0, 16), game: p.game || 'lobby', color: p.color === 'pink' ? 'pink' : 'blue' });
          });
          cb && cb(list, null);
        })
        .catch(function (e) { cb && cb([], e); });
    }
    tick();
    pres = setInterval(tick, 4000);
  };
  Duo.leave = function () { if (Duo.connected()) { try { fetch(Duo.base() + '/lobby/' + pid + '.json' + authQ(), { method: 'DELETE', keepalive: true }); } catch (e) {} } };
  w.addEventListener('pagehide', Duo.leave);

  /* Wins: one counter per player. */
  Duo.addWin = function (gameId) {
    return Duo.get('/scores/' + pid).then(function (s) {
      s = s || {};
      var by = s.by || {}; if (gameId) by[gameId] = (by[gameId] || 0) + 1;
      return Duo.put('/scores/' + pid, { name: cfg.name, wins: (s.wins || 0) + 1, by: by });
    });
  };
  /* Colors: blue or pink. If both pick the same, the player with the smaller id keeps it, so both PCs agree. */
  Duo.assignColors = function (players) {
    var used = {};
    players.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }).forEach(function (p) {
      var c = p.color === 'pink' ? 'pink' : 'blue';
      if (used[c]) c = c === 'blue' ? 'pink' : 'blue';
      used[c] = 1; p.color = c;
    });
    return players;
  };
  Duo.scores = function () { return Duo.get('/scores').then(function (d) { return d || {}; }); };

  /* ---- helpers for two-player games ---- */
  Duo.uid = function () { return rnd(5) + Date.now().toString(36); };
  Duo.backLink = function () { return Duo.link('lobby.html'); };
  /* Poll a path; call cb only when the data changed. cb may return false to say "not now, try again". */
  Duo.watch = function (path, cb, ms) {
    var last = null, stopped = false;
    (function tick() {
      if (stopped) return;
      Duo.get(path).then(function (d) {
        var j = JSON.stringify(d);
        if (j !== last && cb(d) !== false) last = j;
      }).catch(function () {}).then(function () { if (!stopped) setTimeout(tick, ms || 1200); });
    })();
    return { stop: function () { stopped = true; } };
  };
  /* Give one win, once, to whoever calls first with this key. */
  Duo.award = function (key, gameId) {
    return Duo.get('/awards/' + key).then(function (x) {
      if (x) return false;
      return Duo.put('/awards/' + key, pid).then(function () { return Duo.addWin(gameId); }).then(function () { return true; });
    });
  };
  /* A match shared by two players. State lives at /games/<gid>/m. */
  Duo.session = function (gid, onChange) {
    var S = { M: null, peers: [], curId: null, initial: undefined, err: null, busyUntil: 0 };
    var path = '/games/' + gid + '/m';
    function mine(m) { return !!(m && String(m.players || '').split(',').indexOf(pid) > -1); }
    S.opp = function () { return S.peers.filter(function (p) { return p.game === gid; })[0] || null; };
    S.active = function () { return !!(S.M && S.curId === S.M.id && mine(S.M)); };
    S.joinable = function () { return !!(S.M && mine(S.M) && S.curId !== S.M.id && S.M.phase !== 'done'); };
    S.join = function () { S.curId = S.M.id; onChange('match'); };
    S.leave = function () { S.curId = null; S.initial = S.M ? S.M.id : null; onChange('match'); };
    function busy(p) { S.busyUntil = Date.now() + 1500; return p.then(function (r) { S.busyUntil = Date.now() + 700; return r; }, function (e) { S.busyUntil = 0; throw e; }); }
    S.start = function (m0) {
      S.M = m0; S.curId = m0.id; onChange('match');
      return busy(Duo.put(path, m0));
    };
    S.patch = function (p) {
      Object.keys(p).forEach(function (k) { S.M[k] = p[k]; });
      onChange('match');
      return busy(Duo.patch(path, p));
    };
    S.setIn = function (parts, value) {
      var o = S.M; for (var i = 0; i < parts.length - 1; i++) { o[parts[i]] = o[parts[i]] || {}; o = o[parts[i]]; }
      o[parts[parts.length - 1]] = value;
      onChange('match');
      return busy(Duo.put(path + '/' + parts.join('/'), value));
    };
    Duo.watch(path, function (d) {
      if (Date.now() < S.busyUntil) return false;
      if (S.initial === undefined) S.initial = d ? d.id : null;
      else if (d && d.id !== S.initial && S.curId !== d.id && mine(d)) S.curId = d.id;
      S.M = d; onChange('match');
    }, 1200);
    Duo.startPresence(gid, function (list, err) {
      S.peers = list; S.err = err;
      var all = Duo.assignColors([{ id: pid, color: cfg.color }].concat(list.map(function (p) { return { id: p.id, color: p.color }; })));
      Duo.colorMap = {}; all.forEach(function (p) { Duo.colorMap[p.id] = p.color; });
      onChange('presence');
    });
    return S;
  };
  Duo.colorOf = function (id) { return (Duo.colorMap && Duo.colorMap[id]) || (id === pid ? cfg.color : 'pink'); };

  w.Duo = Duo;
})(window);
