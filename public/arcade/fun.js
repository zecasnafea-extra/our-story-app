/* Duo Arcade v2 extras, loaded by every game page: confetti, sounds (mute button), emoji reactions, tab alerts. */
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  var COLORS = ['#3f7cf2', '#ec6fa5', '#f0c14b', '#5db386', '#d9573b'];

  try { var fl = location.pathname.split('/').pop(); if (fl && fl !== 'lobby.html') localStorage.setItem('duo.last', fl); } catch (e) {}
  /* confetti */
  function burst(n) {
    if (calm) return;
    var c = document.createElement('canvas'), x = c.getContext('2d'), w, h;
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
    c.width = w = innerWidth; c.height = h = innerHeight; document.body.appendChild(c);
    var ps = [];
    for (var i = 0; i < n; i++) ps.push({ x: w / 2 + (Math.random() - .5) * 120, y: h * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 13 - 3, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: COLORS[i % COLORS.length] });
    var t0 = performance.now();
    (function tick(t) {
      var k = t - t0; x.clearRect(0, 0, w, h);
      ps.forEach(function (p) { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, 1 - k / 2200); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); x.restore(); });
      if (k < 2200) requestAnimationFrame(tick); else c.remove();
    })(t0);
  }

  /* sounds: tiny WebAudio blips, no files */
  var AC = null, muted = ls('duo.mute') === '1';
  function tone(f, d, t0, type, vol) {
    if (muted) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + (t0 || 0);
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .06, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + .02);
    } catch (e) {}
  }
  var SFX = {
    tick: function () { tone(520, .06, 0, 'triangle', .04); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, .22, i * .11, 'triangle', .07); }); },
    lose: function () { [330, 262, 208].forEach(function (f, i) { tone(f, .26, i * .15, 'sine', .06); }); },
    tie: function () { tone(440, .2, 0, 'triangle'); tone(440, .2, .18, 'triangle'); },
    good: function () { tone(660, .1, 0, 'triangle', .06); tone(880, .16, .09, 'triangle', .06); },
    bad: function () { tone(220, .22, 0, 'sawtooth', .035); },
    pop: function () { tone(880, .08, 0, 'sine', .05); tone(1175, .1, .07, 'sine', .04); }
  };
  window.DuoSfx = SFX;
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button,.btn,a.game,.k,[data-act]')) SFX.tick(); }, true);

  /* floating controls */
  var dock = document.createElement('div');
  dock.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:40;display:flex;gap:8px;align-items:flex-end;flex-direction:column';
  var css = document.createElement('style');
  css.textContent = '.dq{width:40px;height:40px;border-radius:50%;border:2px solid var(--ink,#1d1a16);background:var(--card,#fff);box-shadow:0 3px 0 var(--ink,#1d1a16);cursor:pointer;font:700 16px var(--ui,sans-serif);display:grid;place-items:center;padding:0;color:var(--ink,#1d1a16)}.dq:active{transform:translateY(2px);box-shadow:0 1px 0 var(--ink,#1d1a16)}.dq .emo{width:20px;height:20px}'
    + '.dre{position:absolute;right:0;bottom:48px;display:none;gap:6px;padding:8px;background:var(--card,#fff);border:2px solid var(--ink,#1d1a16);border-radius:16px;box-shadow:0 3px 0 var(--ink,#1d1a16)}.dre.on{display:flex}.dre button{border:0;background:none;cursor:pointer;padding:2px;font-size:22px;line-height:1}.dre button:hover{transform:scale(1.25)}'
    + '.fly{position:fixed;bottom:70px;font-size:44px;z-index:70;pointer-events:none;animation:flyup 2.4s ease-out forwards}.fly .emo{width:52px;height:52px}.fly small{display:block;font:800 12px var(--ui,sans-serif);text-align:center;color:var(--ink,#1d1a16)}'
    + '@keyframes flyup{0%{transform:translateY(0) scale(.4);opacity:0}12%{transform:translateY(-30px) scale(1.15);opacity:1}100%{transform:translateY(-300px) scale(1);opacity:0}}'
    + '@media (prefers-reduced-motion:reduce){.fly{animation-duration:.01s}}';
  document.head.appendChild(css);
  function emo(s) { return window.Emo ? Emo.html(s) : s; }

  var sb = document.createElement('button'); sb.className = 'dq'; sb.type = 'button';
  function paintSound() { sb.innerHTML = emo(muted ? '\uD83D\uDD07' : '\uD83D\uDD0A'); sb.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); }
  sb.onclick = function () { muted = !muted; ls('duo.mute', muted ? '1' : '0'); paintSound(); if (!muted) SFX.pop(); };
  var EMOJIS = ['\uD83D\uDE02', '\uD83D\uDC4F', '\uD83D\uDE2E', '\uD83D\uDD25', '\uD83D\uDE2D', '\uD83D\uDE0E'];
  var rb = document.createElement('button'); rb.className = 'dq'; rb.type = 'button'; rb.setAttribute('aria-label', 'Send a reaction');
  var pop = document.createElement('div'); pop.className = 'dre';
  var wrap = document.createElement('div'); wrap.style.position = 'relative'; wrap.appendChild(pop); wrap.appendChild(rb);

  /* reactions: each player writes react/<pid> = {e, n}; the other polls it and floats the emoji when n changes */
  var D = window.Duo, online = D && D.connected && D.connected(), seen = {}, first = true, nn = 0;
  if (online) {
    rb.innerHTML = emo('\uD83D\uDE00'); dock.appendChild(wrap);
    EMOJIS.forEach(function (e) { var b = document.createElement('button'); b.type = 'button'; b.innerHTML = emo(e); b.setAttribute('aria-label', 'React ' + e); b.onclick = function () { pop.classList.remove('on'); nn++; D.put('/react/' + D.pid, { e: e, n: Date.now() + '' + nn }).catch(function () {}); fly(e, 'you'); }; pop.appendChild(b); });
    rb.onclick = function () { pop.classList.toggle('on'); };
    var poll = function () {
      if (document.hidden) return;
      D.get('/react').then(function (all) {
        all = all || {};
        Object.keys(all).forEach(function (id) {
          if (id === D.pid || !all[id]) return;
          if (!first && seen[id] !== all[id].n) { fly(all[id].e, ''); SFX.pop(); }
          seen[id] = all[id].n;
        });
        first = false;
      }).catch(function () {});
    };
    poll(); setInterval(poll, 2500);
  }
  dock.appendChild(sb); paintSound(); document.body.appendChild(dock);
  function fly(e, who) {
    var d = document.createElement('div'); d.className = 'fly'; d.style.left = (calm ? 50 : 20 + Math.random() * 60) + '%';
    d.innerHTML = emo(e); document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600);
  }

  /* tab alert: when the page is hidden and the board changes, flash the title */
  var base = document.title, flash = null, pend = 0;
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { clearInterval(flash); flash = null; document.title = base; pend = 0; } });
  function ping() {
    if (!document.hidden || flash) return; pend = 1; var on = false;
    flash = setInterval(function () { on = !on; document.title = on ? '\u2022 Your move \u2022' : base; }, 1000);
    SFX.pop();
  }

  /* banners and board changes */
  var seen2 = '', stage = document.getElementById('stage'), lastSig = '';
  new MutationObserver(function () {
    var b = document.querySelector('.banner'), key = b ? b.className + b.textContent : '';
    if (key && key !== seen2) {
      if (/win/.test(b.className)) { SFX.win(); burst(/^Correct/.test(b.textContent) ? 36 : 110); }
      else if (/lose/.test(b.className)) SFX.lose(); else if (/tie/.test(b.className)) SFX.tie();
    }
    seen2 = key;
    if (stage) { var s = stage.textContent.length + ':' + stage.innerHTML.length; if (s !== lastSig) { if (lastSig) ping(); lastSig = s; } }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
