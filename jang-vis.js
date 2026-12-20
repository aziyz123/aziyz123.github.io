/* Jang xaritasi — ko'rinish yaxshilanishi (1-bosqich):
   qo'shin siluetlari, qulagan askarlar, kamon yoylari, chang, to'lqinli bayroq,
   daryo yaltirashi, bulut soyalari, relyef chiziqlari, pergament uslubi, yengil rejim.
   Asosiy kod (jang-xaritasi.html) bilan faqat kichik ilgaklar orqali bog'lanadi. */
(function(){
  'use strict';
  var JV = window.JV = { lite: false, style: 'nat' };
  var origDot = window.drawDot, origTerrain = window.drawTerrain;
  if(typeof origDot !== 'function' || typeof origTerrain !== 'function') return;

  // ---------- rang yordamchilari ----------
  var tc = document.createElement('canvas').getContext('2d');
  function norm(c){ try{ tc.fillStyle = '#000'; tc.fillStyle = c; var s = tc.fillStyle; if(s.charAt(0) === '#') return s; var m = s.match(/(\d+)[, ]+(\d+)[, ]+(\d+)/); if(m) return '#' + [m[1], m[2], m[3]].map(function(x){ return ('0' + (+x).toString(16)).slice(-2); }).join(''); }catch(e){} return '#888888'; }
  function rgb(h){ h = norm(h); return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function shade(c, k){ var a = rgb(c); return 'rgb(' + a.map(function(v){ return Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); }).join(',') + ')'; }

  // ---------- siluet chizish (64x64, o'ngga qaragan) ----------
  var OUT = 'rgba(25,16,6,.85)', SKIN = '#e2b88e', STEEL = '#aab0b8', WOOD = '#6b4a24';
  function rr(g, x, y, w, h, r){ g.beginPath(); if(g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function shadow(g, w){ g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(32, 58, w, 4, 0, 0, 6.3); g.fill(); }
  function line(g, x1, y1, x2, y2, col, w){ g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function head(g, x, y, r, helm, plume){
    g.fillStyle = SKIN; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.lineWidth = 1.6; g.strokeStyle = OUT; g.stroke();
    if(helm){ g.fillStyle = helm; g.beginPath(); g.arc(x, y - .5, r + .8, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); }
    if(plume){ g.fillStyle = plume; g.beginPath(); g.moveTo(x - 1, y - r - .5); g.lineTo(x + 1, y - r - 7); g.lineTo(x + 3, y - r); g.closePath(); g.fill(); }
  }
  function body(g, c, x, y, w, h){ rr(g, x, y, w, h, 3.5); var gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, shade(c, .22)); gr.addColorStop(1, shade(c, -.28)); g.fillStyle = gr; g.fill(); g.lineWidth = 1.6; g.strokeStyle = OUT; g.stroke(); }
  function legs(g){ g.fillStyle = '#2b2118'; g.fillRect(26, 44, 5, 13); g.fillRect(34, 44, 5, 13); }

  var DRAW = {
    piyoda: function(g, c){
      shadow(g, 13); legs(g);
      line(g, 22, 54, 46, 6, WOOD, 2.4); g.fillStyle = STEEL; g.beginPath(); g.moveTo(46, 6); g.lineTo(43, 12); g.lineTo(49, 11); g.closePath(); g.fill();
      body(g, c, 24, 24, 16, 22); head(g, 32, 17, 6.2, '#8e939b', c);
      g.fillStyle = shade(c, .35); g.beginPath(); g.arc(41, 35, 9, 0, 6.3); g.fill(); g.lineWidth = 1.8; g.strokeStyle = OUT; g.stroke();
      g.fillStyle = '#d6c27a'; g.beginPath(); g.arc(41, 35, 2.6, 0, 6.3); g.fill();
    },
    kamonchi: function(g, c){
      shadow(g, 13); legs(g);
      g.fillStyle = '#5a3b1c'; g.fillRect(21, 26, 5, 14);
      body(g, c, 24, 24, 16, 22); head(g, 32, 17, 6.2, shade(c, -.35));
      g.strokeStyle = WOOD; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(42, 14); g.quadraticCurveTo(54, 33, 42, 52); g.stroke();
      line(g, 42, 14, 42, 52, 'rgba(240,235,220,.9)', 1);
      line(g, 30, 33, 46, 33, '#3a2a14', 1.8);
    },
    miltiqchi: function(g, c){
      shadow(g, 13); legs(g);
      body(g, c, 24, 24, 16, 22);
      line(g, 25, 26, 39, 44, 'rgba(255,255,255,.9)', 2); line(g, 39, 26, 25, 44, 'rgba(255,255,255,.9)', 2);
      head(g, 32, 17, 6, null); g.fillStyle = '#23232b'; g.fillRect(27.5, 4, 9, 9); g.fillStyle = shade(c, .3); g.fillRect(27.5, 4, 9, 2.5); g.strokeStyle = OUT; g.lineWidth = 1.4; g.strokeRect(27.5, 4, 9, 9);
      line(g, 22, 48, 52, 20, '#4a3217', 2.8); line(g, 52, 20, 56, 15, STEEL, 1.8);
    },
    otliq: function(g, c){
      shadow(g, 20);
      g.strokeStyle = '#3d2814'; g.lineWidth = 3; g.lineCap = 'round';
      [[16, 44, 14, 57], [22, 45, 22, 57], [38, 45, 40, 57], [44, 44, 47, 56]].forEach(function(l){ g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); });
      g.strokeStyle = '#2a1a0c'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(10, 36); g.quadraticCurveTo(3, 44, 6, 54); g.stroke();
      g.fillStyle = '#80552e'; g.beginPath(); g.ellipse(30, 40, 18, 9, 0, 0, 6.3); g.fill(); g.lineWidth = 1.6; g.strokeStyle = OUT; g.stroke();
      g.beginPath(); g.moveTo(42, 36); g.lineTo(52, 22); g.lineTo(58, 28); g.lineTo(48, 42); g.closePath(); g.fillStyle = '#80552e'; g.fill(); g.stroke();
      g.beginPath(); g.ellipse(56, 28, 6, 4, .6, 0, 6.3); g.fill(); g.stroke();
      g.fillStyle = shade(c, -.1); rr(g, 20, 31, 18, 8, 3); g.fill(); g.stroke();
      body(g, c, 24, 16, 11, 19); head(g, 29.5, 10, 5.4, '#8e939b', c);
      line(g, 20, 40, 60, 6, WOOD, 2); g.fillStyle = STEEL; g.beginPath(); g.moveTo(60, 6); g.lineTo(55, 8); g.lineTo(58, 12); g.closePath(); g.fill();
    },
    top: function(g, c){
      shadow(g, 20);
      g.save(); g.translate(26, 38); g.rotate(-.2); rr(g, 0, -5, 34, 9, 3); g.fillStyle = '#2b2d33'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = OUT; g.stroke(); g.fillStyle = '#4a4d55'; g.fillRect(31, -6.5, 5, 12); g.restore();
      g.fillStyle = '#5a3b1c'; g.fillRect(14, 40, 24, 6); g.fillStyle = c; g.fillRect(14, 40, 24, 2.5);
      g.fillStyle = '#6b4a24'; g.beginPath(); g.arc(24, 50, 9.5, 0, 6.3); g.fill(); g.lineWidth = 2; g.strokeStyle = OUT; g.stroke();
      g.strokeStyle = '#2a1a0c'; g.lineWidth = 1.5; for(var i = 0; i < 4; i++){ var a = i * Math.PI / 4; g.beginPath(); g.moveTo(24 - Math.cos(a) * 9, 50 - Math.sin(a) * 9); g.lineTo(24 + Math.cos(a) * 9, 50 + Math.sin(a) * 9); g.stroke(); }
      g.fillStyle = '#d6c27a'; g.beginPath(); g.arc(24, 50, 2, 0, 6.3); g.fill();
    },
    fil: function(g, c){
      shadow(g, 25);
      g.fillStyle = '#8b8378'; g.strokeStyle = OUT; g.lineWidth = 1.8;
      [[14, 46], [22, 48], [36, 48], [44, 46]].forEach(function(l){ rr(g, l[0], l[1], 7, 12, 3); g.fill(); g.stroke(); });
      g.beginPath(); g.ellipse(30, 36, 23, 15, 0, 0, 6.3); g.fill(); g.stroke();
      g.beginPath(); g.arc(50, 30, 9, 0, 6.3); g.fill(); g.stroke();
      g.lineWidth = 6; g.strokeStyle = '#8b8378'; g.lineCap = 'round'; g.beginPath(); g.moveTo(56, 34); g.quadraticCurveTo(62, 44, 55, 54); g.stroke();
      g.lineWidth = 1.5; g.strokeStyle = OUT; g.beginPath(); g.moveTo(59, 36); g.quadraticCurveTo(64, 44, 57, 53); g.stroke();
      g.fillStyle = '#7a7268'; g.beginPath(); g.ellipse(45, 32, 5, 8, .3, 0, 6.3); g.fill();
      line(g, 54, 36, 62, 41, '#f4efe0', 2.4);
      g.fillStyle = c; rr(g, 17, 14, 26, 14, 3); g.fill(); g.lineWidth = 1.8; g.strokeStyle = OUT; g.stroke();
      g.fillStyle = shade(c, -.3); g.beginPath(); g.moveTo(15, 15); g.lineTo(30, 6); g.lineTo(45, 15); g.closePath(); g.fill(); g.stroke();
      head(g, 30, 22, 3.6, null);
      line(g, 17, 14, 17, 2, '#3a2c10', 1.6); g.fillStyle = shade(c, .25); g.beginPath(); g.moveTo(17, 2); g.lineTo(8, 5); g.lineTo(17, 8); g.closePath(); g.fill();
    },
    fallen: function(g, c){
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(32, 40, 15, 4.5, 0, 0, 6.3); g.fill();
      g.fillStyle = shade(c, -.35); g.beginPath(); g.ellipse(31, 38, 11, 4.2, -.08, 0, 6.3); g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(25,16,6,.7)'; g.stroke();
      g.fillStyle = '#b9926f'; g.beginPath(); g.arc(43, 37, 3.4, 0, 6.3); g.fill(); g.stroke();
      line(g, 14, 44, 34, 34, 'rgba(60,40,18,.8)', 1.6);
    }
  };
  var SC = { piyoda: 4.1, kamonchi: 4.1, miltiqchi: 4.1, otliq: 5.6, top: 6.2, fil: 11.5, fallen: 3.4 };
  var cache = {};
  function sprite(kind, col){
    var key = kind + '|' + col; if(cache[key]) return cache[key];
    var fn = DRAW[kind] || DRAW.piyoda;
    var cv2 = document.createElement('canvas'); cv2.width = cv2.height = 64; var g = cv2.getContext('2d');
    try{ fn(g, norm(col)); }catch(e){ return null; }
    return cache[key] = cv2;
  }
  JV.sprite = sprite;

  window.drawDot = function(kind, x, y, r, col, ang){
    if(JV.lite) return origDot(kind, x, y, r, col, ang);
    var sp = sprite(kind, col); if(!sp) return origDot(kind, x, y, r, col, ang);
    var S = r * (SC[kind] || 4.1), flip = Math.cos(ang == null ? -1.57 : ang) < -.05;
    if(flip){ ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(sp, -S / 2, y - S * .9, S, S); ctx.restore(); }
    else ctx.drawImage(sp, x - S / 2, y - S * .9, S, S);
  };

  // ---------- ilgaklar (render ichidan chaqiriladi) ----------
  // qulagan askar: joyida qoladi (guruh ketsa ham)
  JV.dead = function(g, d, st, v, tm, col){
    if(JV.lite || g.kind === 'top' || g.kind === 'fil') return;
    if(d.dwx == null){ d.dwx = st.x + d.ox; d.dwy = st.y + d.oy; d.dcol = col; }
    var x = d.dwx * v.s + v.ox, y = d.dwy * v.s + v.oy;
    if(x < -30 || x > cv.width + 30 || y < -30 || y > cv.height + 30) return;
    var r = Math.max(1.5, v.s * .5), sp = sprite('fallen', d.dcol); if(!sp) return;
    var S = r * SC.fallen; ctx.globalAlpha = .75; ctx.drawImage(sp, x - S / 2, y - S * .6, S, S); ctx.globalAlpha = 1;
  };
  JV.alive = function(d){ if(d.dwx != null) d.dwx = null; };

  // chang: harakatdagi qo'shin ortidan
  JV.dust = function(g, st, ma, v, tm){
    if(JV.lite) return;
    var cav = g.kind === 'otliq', n = cav ? 9 : 5, dx = Math.cos(ma), dy = Math.sin(ma);
    var cx = st.x * v.s + v.ox, cy = st.y * v.s + v.oy;
    var ext = Math.max.apply(null, g.dots.map(function(q){ return Math.abs(q.ox * dx + q.oy * dy); })) + 1;
    ctx.save();
    for(var i = 0; i < n; i++){
      var q = ((tm * (cav ? .75 : .45) + i / n) % 1), side = (Math.sin(i * 12.9) * 6);
      var px = cx - dx * (ext + q * (cav ? 9 : 5)) * v.s - dy * side * v.s * .5, py = cy - dy * (ext + q * (cav ? 9 : 5)) * v.s + dx * side * v.s * .5 - q * v.s * 1.2;
      var rad = v.s * ((cav ? 1.4 : 1) + q * (cav ? 3.4 : 2.2));
      var gr = ctx.createRadialGradient(px, py, 0, px, py, rad); gr.addColorStop(0, 'rgba(206,180,130,' + ((cav ? .34 : .22) * (1 - q)) + ')'); gr.addColorStop(1, 'rgba(206,180,130,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py, rad, 0, 6.3); ctx.fill();
    }
    ctx.restore();
  };

  // mato kabi to'lqinlanuvchi bayroq
  JV.flag = function(bx, by, hh, col, tm, ph, v){
    ctx.save();
    ctx.strokeStyle = '#3a2c10'; ctx.lineWidth = Math.max(1, v.s * .18); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - hh); ctx.stroke();
    ctx.fillStyle = '#F3D98A'; ctx.beginPath(); ctx.arc(bx, by - hh, Math.max(1, v.s * .2), 0, 6.3); ctx.fill();
    var w = hh * 1.05, h = hh * .55, n = 8, top = [], bot = [];
    for(var i = 0; i <= n; i++){ var k = i / n, wave = Math.sin(tm * 5 - i * .75 + ph) * h * .16 * k; top.push([bx + w * k * (1 - .04 * Math.abs(Math.sin(tm * 3 + ph))), by - hh + h * .05 * k + wave]); bot.push([top[i][0], top[i][1] + h * (1 - .22 * k)]); }
    ctx.beginPath(); top.forEach(function(p, i){ i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); for(var j = n; j >= 0; j--) ctx.lineTo(bot[j][0], bot[j][1]); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    for(var s = 0; s < n; s++){ var sh = Math.cos(tm * 5 - s * .75 + ph); ctx.fillStyle = sh > 0 ? 'rgba(255,255,255,' + (.14 * sh) + ')' : 'rgba(0,0,0,' + (-.2 * sh) + ')'; ctx.beginPath(); ctx.moveTo(top[s][0], top[s][1]); ctx.lineTo(top[s + 1][0], top[s + 1][1]); ctx.lineTo(bot[s + 1][0], bot[s + 1][1]); ctx.lineTo(bot[s][0], bot[s][1]); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = '#F3D98A'; ctx.lineWidth = Math.max(1, v.s * .1); ctx.beginPath(); top.forEach(function(p, i){ i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); for(var j2 = n; j2 >= 0; j2--) ctx.lineTo(bot[j2][0], bot[j2][1]); ctx.closePath(); ctx.stroke();
    ctx.restore();
  };

  // kamonchilar: o'q yomg'iri (yoy bo'ylab uchadi)
  JV.arrows = function(tm, v, gn, k, r){
    if(JV.lite || k < 0 || k >= model.stages.length) return;
    model.order.forEach(function(id){
      var g = model.groups[id]; if(g.kind !== 'kamonchi') return;
      var st = gn[id]; if(!st || st.alive < .05) return;
      var ne = nearestEnemy(id, gn); if(!ne || ne.d > 40) return;
      FX.volley = true;
      var cyc = 2.6, ang = Math.atan2(ne.st.y - st.y, ne.st.x - st.x), L = r * 2.6, cosA = Math.cos(ang), sinA = Math.sin(ang);
      ctx.save(); ctx.lineCap = 'round';
      g.dots.forEach(function(d){
        if(d.rn >= st.alive || d.rn > .4) return;
        var ph = (((tm + d.rn * .9) % cyc) + cyc) % cyc, fl = .95;
        if(ph > fl) return;
        var q = ph / fl;
        var bx = (st.x + d.ox) * v.s + v.ox, by = (st.y + d.oy) * v.s + v.oy;
        var tx = (ne.st.x + d.ox * .9 + (d.ph - 3.14) * .3) * v.s + v.ox, ty = (ne.st.y + d.oy * .9) * v.s + v.oy;
        var arc = Math.min(v.s * 9, Math.hypot(tx - bx, ty - by) * .35);
        function P(u){ return [bx + (tx - bx) * u, by + (ty - by) * u - Math.sin(Math.PI * u) * arc]; }
        var p = P(q), p0 = P(Math.max(0, q - .06));
        var dx = p[0] - p0[0], dy = p[1] - p0[1], m = Math.hypot(dx, dy) || 1;
        ctx.strokeStyle = 'rgba(40,26,12,.95)'; ctx.lineWidth = Math.max(1, r * .28); ctx.beginPath(); ctx.moveTo(p[0] - dx / m * L, p[1] - dy / m * L); ctx.lineTo(p[0], p[1]); ctx.stroke();
        ctx.fillStyle = '#e8e3d2'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(.8, r * .22), 0, 6.3); ctx.fill();
      });
      ctx.restore();
    });
  };

  // ---------- xarita: zamin relyefi (asosiy fon chizilgach, narsalardan oldin) ----------
  function rn(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t2 = Math.imul(seed ^ seed >>> 15, 1 | seed); t2 = t2 + Math.imul(t2 ^ t2 >>> 7, 61 | t2) ^ t2; return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296; }; }
  JV.ground = function(v){
    if(JV.lite) return;
    var W = cv.width, H = cv.height, terr = (model.sc.terrain || '').toLowerCase();
    var green = /o'rmon|daryo|tekislik/.test(terr), r = rn(31);
    ctx.save();
    for(var i = 0; i < 26; i++){
      var wx = r() * 110 - 5, wy = r() * 110 - 5, rad = (9 + r() * 18) * v.s, x = wx * v.s + v.ox, y = wy * v.s + v.oy, kind = r();
      if(x < -rad || x > W + rad || y < -rad || y > H + rad) continue;
      var col = kind < .4 ? (green ? '88,110,48' : '150,120,60') : kind < .75 ? '225,205,140' : '95,75,38';
      var gr = ctx.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(' + col + ',.17)'); gr.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x, y, rad, rad * .7, 0, 0, 6.3); ctx.fill();
    }
    // balandlik chiziqlari (tepalik va tog' atrofida)
    (model.sc.features || []).forEach(function(f){
      if(f.type !== 'hill' && f.type !== 'mountain') return;
      var x = f.x * v.s + v.ox, y = f.y * v.s + v.oy, R = (f.r || 10) * v.s;
      ctx.strokeStyle = 'rgba(95,70,30,.22)'; ctx.lineWidth = Math.max(1, v.s * .1);
      for(var j = 1; j <= 4; j++){ ctx.beginPath(); ctx.ellipse(x, y + R * .15, R * (.5 + j * .3), R * (.35 + j * .2), 0, 0, 6.3); ctx.stroke(); }
      ctx.fillStyle = 'rgba(40,25,5,.10)'; ctx.beginPath(); ctx.ellipse(x + R * .35, y + R * .3, R * 1.1, R * .55, .2, 0, 6.3); ctx.fill();
    });
    ctx.restore();
  };

  // ---------- paper donasi ----------
  var paper = null;
  function paperPat(){
    if(paper) return paper;
    var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d'), r = rn(9);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    for(var i = 0; i < 2600; i++){ g.fillStyle = 'rgba(' + (r() > .5 ? '120,85,40' : '255,255,255') + ',' + (.05 + r() * .12) + ')'; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
    for(var j = 0; j < 40; j++){ var x = r() * 256, y = r() * 256, rad = 12 + r() * 36, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(120,80,30,.10)'); gr.addColorStop(1, 'rgba(120,80,30,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    return paper = ctx.createPattern(c, 'repeat');
  }

  // ---------- drawTerrain o'rami: atmosfera ----------
  window.drawTerrain = function(v){
    origTerrain(v);
    if(JV.lite) return;
    var W = cv.width, H = cv.height, now = performance.now() / 1000;
    // daryo yaltirashi
    (model.sc.features || []).forEach(function(f){
      if(f.type !== 'river' || !f.pts) return;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      [[0, 'rgba(255,255,255,.38)', .22, 3.2, 2.2], [-.5, 'rgba(255,255,255,.22)', .16, 2.2, 3.4], [.55, 'rgba(20,50,90,.22)', .16, 2.6, 2.8]].forEach(function(s){
        ctx.strokeStyle = s[1]; ctx.lineWidth = s[2] * v.s; ctx.setLineDash([v.s * s[3], v.s * (s[3] + 2.4)]); ctx.lineDashOffset = -now * v.s * s[4];
        ctx.beginPath(); f.pts.forEach(function(p, i){ var x = p[0] * v.s + v.ox, y = (p[1] + s[0]) * v.s + v.oy; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
      });
      ctx.restore();
    });
    // bulut soyalari (dunyo koordinatasida suriladi — kamera bilan parallaks)
    ctx.save();
    for(var i = 0; i < 4; i++){
      var wx = ((i * 41 + now * 1.6) % 150) - 25, wy = (i * 29 + 12) % 100, x = wx * v.s + v.ox, y = wy * v.s + v.oy, rad = (20 + i * 5) * v.s;
      var gr = ctx.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(10,12,25,.16)'); gr.addColorStop(1, 'rgba(10,12,25,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x, y, rad * 1.3, rad * .8, .3, 0, 6.3); ctx.fill();
    }
    ctx.restore();
    // iliq yorug'lik (yuqori chapdan)
    var lg = ctx.createLinearGradient(0, 0, W, H); lg.addColorStop(0, 'rgba(255,224,150,.10)'); lg.addColorStop(.55, 'rgba(255,224,150,0)'); lg.addColorStop(1, 'rgba(15,25,60,.13)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
    // pergament
    if(JV.style === 'parch'){
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(236,205,150)'; ctx.fillRect(0, 0, W, H);
      try{ ctx.globalAlpha = .55; ctx.fillStyle = paperPat(); ctx.fillRect(0, 0, W, H); }catch(e){}
      ctx.restore();
      var eg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .72); eg.addColorStop(0, 'rgba(90,50,10,0)'); eg.addColorStop(1, 'rgba(90,50,10,.5)');
      ctx.fillStyle = eg; ctx.fillRect(0, 0, W, H);
    }
    // uchib yuruvchi chang zarralari
    ctx.save();
    for(var k = 0; k < 28; k++){
      var px = ((k * 97.3 + now * (8 + k % 5)) % (W + 40)) - 20, py = (k * 53.7 - now * (6 + k % 4) * 2 + H * 4) % H;
      ctx.fillStyle = 'rgba(255,238,190,' + (.10 + (k % 4) * .04) + ')'; ctx.beginPath(); ctx.arc(px, py, .9 + (k % 3) * .6, 0, 6.3); ctx.fill();
    }
    ctx.restore();
  };

  // ---------- boshqaruv tugmalari ----------
  function redraw(){ try{ if(typeof render === 'function' && typeof t !== 'undefined' && model) render(t); }catch(e){} }
  function store(k, val){ try{ localStorage.setItem(k, val); }catch(e){} }
  function load(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function init(){
    var st = document.getElementById('mapStyle'), lt = document.getElementById('liteOn');
    var s0 = load('jangStyle'), l0 = load('jangLite');
    var weak = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2);
    JV.style = s0 === 'parch' ? 'parch' : 'nat';
    JV.lite = l0 != null ? l0 === '1' : !!weak;
    if(st){ st.value = JV.style; st.onchange = function(){ JV.style = st.value; store('jangStyle', JV.style); redraw(); }; }
    if(lt){ lt.checked = JV.lite; lt.onchange = function(){ JV.lite = lt.checked; store('jangLite', JV.lite ? '1' : '0'); redraw(); }; }
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
