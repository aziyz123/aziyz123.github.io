/* Jang xaritasi — "Dron rejimi": yuqoridan, minglab mayda askarlar, HUD (REC, fazalar, jonli sanoq).
   Klassik skript: model, ctx, cv, drawTerrain, JV global nomlardan foydalanadi. */
(function(){
  var JA = window.JA = { on: false };
  var TAU = 6.2832;
  var MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,"Liberation Mono",monospace';
  var NUM = '"Archivo Narrow","Archivo","Arial Narrow",Arial,sans-serif';
  function load(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function store(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }
  function hx(c){ var m = /^#([0-9a-f]{3}|[0-9a-f]{6})/i.exec(c || ''); if(!m) return [200, 60, 50]; var s = m[1]; if(s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; return [parseInt(s.substr(0, 2), 16), parseInt(s.substr(2, 2), 16), parseInt(s.substr(4, 2), 16)]; }
  function rgb(a, f){ return 'rgb(' + Math.max(0, Math.min(255, Math.round(a[0] * f))) + ',' + Math.max(0, Math.min(255, Math.round(a[1] * f))) + ',' + Math.max(0, Math.min(255, Math.round(a[2] * f))) + ')'; }
  function h1(i){ i = Math.imul(i ^ (i >>> 15), 2246822519); i = Math.imul(i ^ (i >>> 13), 3266489917); return ((i ^ (i >>> 16)) >>> 0) / 4294967296; }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function ease(x){ return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

  var grain = null;
  function grainPattern(){
    if(grain) return grain;
    var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d');
    for(var i = 0; i < 2600; i++){ var x = h1(i * 3 + 1) * 256, y = h1(i * 3 + 2) * 256, l = 2 + h1(i * 3 + 3) * 6, a = h1(i * 7) * Math.PI; g.strokeStyle = h1(i * 11) > .5 ? 'rgba(255,230,160,.10)' : 'rgba(70,45,10,.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    return grain = ctx.createPattern(c, 'repeat');
  }

  /* ---- sanoq: tomonlar bo'yicha piyoda / otliq ---- */
  function counts(gn){
    var r = [{ inf: 0, cav: 0, tot0: 0 }, { inf: 0, cav: 0, tot0: 0 }];
    model.order.forEach(function(id){
      var g = model.groups[id], st = gn[id]; if(!st) return;
      var cav = g.kind === 'otliq';
      r[g.side0].tot0 += g.count;
      var n = g.count * Math.max(0, Math.min(1, st.alive));
      r[st.side][cav ? 'cav' : 'inf'] += n;
    });
    return r;
  }
  function fmt(n){ n = Math.round(n); var s = String(n), o = ''; while(s.length > 3){ o = ',' + s.slice(-3) + o; s = s.slice(0, -3); } return s + o; }

  /* ---- askarlar ---- */
  function drawTroops(tm, k, gn, v){
    var sc = model.sc, sts = model.stages, sa = k >= 0 && k < sts.length;
    var cell = 1.25;
    model.order.forEach(function(id){
      var g = model.groups[id], st = gn[id]; if(!st) return;
      var base = hx(sc.sides[st.side].color), cav = g.kind === 'otliq', big = g.kind === 'fil' || g.kind === 'top';
      var moving = sa && sts[k].to[id] && (sts[k].to[id].x !== sts[k].from[id].x || sts[k].to[id].y !== sts[k].from[id].y);
      var fighting = sa && st.alive < .99 && sts[k].to[id].alive < sts[k].from[id].alive;
      var n = cav ? 4 : (big ? 3 : 6), step = cell * .92 / n, sz = Math.max(1.2, step * v.s * 1.05 * (big ? 1.5 : 1));
      var shades = [rgb(base, .82), rgb(base, .62), rgb(base, 1.0)];
      var sd = id.length * 131 + (id.charCodeAt(0) | 0) * 17;
      // yiqilganlar (to'planib qoladi)
      ctx.fillStyle = 'rgba(38,22,10,.55)';
      g.dots.forEach(function(d, di){
        if(d.rn < st.alive) return;
        var x = d.lx !== undefined ? d.lx : st.x + d.ox, y = d.ly !== undefined ? d.ly : st.y + d.oy;
        for(var q = 0; q < 5; q++){ var hh = sd + di * 29 + q; ctx.fillRect((x + (h1(hh) - .5) * cell * 1.3) * v.s + v.ox, (y + (h1(hh + 77) - .5) * cell * 1.3) * v.s + v.oy, sz * .9, sz * .9); }
      });
      for(var pass = 0; pass < 3; pass++){
        ctx.fillStyle = shades[pass];
        g.dots.forEach(function(d, di){
          if(d.rn >= st.alive) return;
          var cx = st.x + d.ox, cy = st.y + d.oy; d.lx = cx; d.ly = cy;
          for(var a = 0; a < n; a++) for(var b = 0; b < n; b++){
            var idx = a * n + b; if(idx % 3 !== pass) continue;
            var hh = sd + di * 61 + idx, px = (a - (n - 1) / 2) * step, py = (b - (n - 1) / 2) * step;
            if(fighting){
              var r1 = h1(hh + 5), ph = h1(hh + 9) * TAU, sp = 5 + h1(hh + 13) * 5, amp = .55 + h1(hh + 21) * .9;
              px += Math.cos(tm * sp + ph) * amp * .55 + (h1(hh + 31) - .5) * cell * 1.1; py += Math.sin(tm * sp * .9 + ph) * amp * .55 + (h1(hh + 41) - .5) * cell * 1.1;
            } else if(moving){ py += Math.sin(tm * 7 + d.ph + a) * step * .25; }
            ctx.fillRect((cx + px) * v.s + v.ox - sz / 2, (cy + py) * v.s + v.oy - sz / 2, sz, sz);
          }
        });
      }
      // otliq: harakatda chang izi
      if(moving && cav){
        var t = sts[k].to[id], f = sts[k].from[id], ang = Math.atan2(t.y - f.y, t.x - f.x);
        ctx.fillStyle = 'rgba(232,205,150,.10)';
        g.dots.forEach(function(d, di){ if(d.rn >= st.alive || di % 2) return; var q = (tm * .9 + d.ph) % 1; ctx.beginPath(); ctx.arc((st.x + d.ox - Math.cos(ang) * q * 3) * v.s + v.ox, (st.y + d.oy - Math.sin(ang) * q * 3) * v.s + v.oy, v.s * (.7 + q * 1.2), 0, TAU); ctx.fill(); });
      }
    });
  }

  /* ---- HUD ---- */
  function bracket(x, y, s, dx, dy){ ctx.beginPath(); ctx.moveTo(x, y + dy * s); ctx.lineTo(x, y); ctx.lineTo(x + dx * s, y); ctx.stroke(); }
  function tag(txt, x, y, ex, ey, u){
    ctx.font = '600 ' + 11.5 * u + 'px ' + MONO; var w = ctx.measureText(txt).width + 14 * u, h = 20 * u;
    ctx.strokeStyle = 'rgba(110,235,205,.9)'; ctx.lineWidth = 1.3 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = 'rgba(8,16,16,.78)'; ctx.fillRect(ex, ey - h / 2, w, h); ctx.fillStyle = '#7ef0d4'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, ex + 7 * u, ey + .5 * u);
    ctx.strokeStyle = 'rgba(110,235,205,.9)'; var s = 7 * u; bracket(x - s, y - s, 4 * u, 1, 1); bracket(x + s, y - s, 4 * u, -1, 1); bracket(x - s, y + s, 4 * u, 1, -1); bracket(x + s, y + s, 4 * u, -1, -1);
  }
  function wrapText(t, maxW, maxLines){
    var words = String(t || '').split(/\s+/), lines = [], line = '';
    words.forEach(function(w){ var tt = line ? line + ' ' + w : w; if(ctx.measureText(tt).width > maxW && line){ lines.push(line); line = w; } else line = tt; });
    if(line) lines.push(line);
    if(lines.length > maxLines){ lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s,.;:]+\S*$/, '') + '…'; }
    return lines;
  }
  function hud(tm, k, gn, v, cam){
    var W = cv.width, H = cv.height, sc = model.sc, sts = model.stages, u = Math.min(W / 540, H / 960), m = 30 * u;
    var gt = ctx.createLinearGradient(0, 0, 0, H * .34); gt.addColorStop(0, 'rgba(14,10,6,.96)'); gt.addColorStop(.72, 'rgba(14,10,6,.82)'); gt.addColorStop(1, 'rgba(14,10,6,0)'); ctx.fillStyle = gt; ctx.fillRect(0, 0, W, H * .34);
    var gb = ctx.createLinearGradient(0, H * .70, 0, H); gb.addColorStop(0, 'rgba(14,10,6,0)'); gb.addColorStop(.3, 'rgba(14,10,6,.82)'); gb.addColorStop(1, 'rgba(14,10,6,.97)'); ctx.fillStyle = gb; ctx.fillRect(0, H * .70, W, H * .30);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    // REC + vaqt
    var simT = Math.max(0, tm) * 17, hh = Math.floor(simT / 3600), mm = Math.floor(simT / 60) % 60, ss = Math.floor(simT) % 60;
    var blink = Math.floor(tm * 1.6) % 2 === 0;
    ctx.fillStyle = blink ? '#ff4a3d' : 'rgba(255,74,61,.35)'; ctx.beginPath(); ctx.arc(m + 4 * u, 40 * u, 4.5 * u, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8dcc4'; ctx.font = '500 13 * 1px ' + MONO; ctx.font = '500 ' + 13 * u + 'px ' + MONO; ctx.fillText('REC   ' + pad(hh) + ':' + pad(mm) + ':' + pad(ss), m + 16 * u, 44.5 * u);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(232,220,196,.6)'; ctx.fillText('AERIAL RECON', W - m, 44.5 * u);
    // sarlavha
    var tt = (sc.title || '').toUpperCase(); ctx.textAlign = 'left'; var fs = 44 * u; ctx.font = '700 ' + fs + 'px ' + NUM; var yr = String(sc.year || '').toUpperCase(); ctx.font = '500 ' + 22 * u + 'px ' + NUM; var yw = ctx.measureText(yr).width;
    ctx.font = '700 ' + fs + 'px ' + NUM; while(ctx.measureText(tt).width > W - m * 2 - yw - 16 * u && fs > 16 * u){ fs -= 2 * u; ctx.font = '700 ' + fs + 'px ' + NUM; }
    ctx.fillStyle = '#f4ecd8'; ctx.fillText(tt, m, 92 * u); ctx.textAlign = 'right'; ctx.font = '500 ' + 22 * u + 'px ' + NUM; ctx.fillStyle = '#d9cdb0'; ctx.fillText(yr, W - m, 92 * u);
    ctx.fillStyle = 'rgba(232,220,196,.35)'; ctx.fillRect(m, 106 * u, W - m * 2, 1.2 * u);
    // tomonlar
    var c = counts(gn), colW = (W - m * 2) / 2;
    for(var si = 0; si < 2; si++){
      var x0 = m + si * colW, col = sc.sides[si].color, nm = String(sc.sides[si].name || '').replace(/\s*\(.*\)\s*/, '').toUpperCase(), tot = c[si].inf + c[si].cav;
      ctx.fillStyle = col; ctx.fillRect(x0, 124 * u, 4 * u, 16 * u);
      ctx.textAlign = 'left'; ctx.fillStyle = '#e8dcc4'; ctx.font = '500 ' + 17 * u + 'px ' + NUM; var nn = nm; while(ctx.measureText(nn).width > colW - 24 * u && nn.length > 3) nn = nn.slice(0, -2); ctx.fillText(nn + (nn !== nm ? '…' : ''), x0 + 12 * u, 138 * u);
      ctx.fillStyle = '#fff6e0'; ctx.font = '700 ' + 46 * u + 'px ' + NUM; ctx.fillText(fmt(tot), x0, 184 * u);
      ctx.fillStyle = 'rgba(232,220,196,.65)'; ctx.font = '500 ' + 11.5 * u + 'px ' + MONO; ctx.fillText('INF ' + fmt(c[si].inf), x0, 205 * u); ctx.fillText('CAV ' + fmt(c[si].cav), x0 + colW * .48, 205 * u);
      var bw = colW - 20 * u, fr = c[si].tot0 ? Math.min(1, tot / c[si].tot0) : 0;
      ctx.fillStyle = 'rgba(232,220,196,.16)'; ctx.fillRect(x0, 214 * u, bw, 3 * u); ctx.fillStyle = col; ctx.fillRect(x0, 214 * u, bw * fr, 3 * u);
    }
    ctx.fillStyle = 'rgba(232,220,196,.5)'; ctx.font = '500 ' + 10.5 * u + 'px ' + MONO; ctx.textAlign = 'left'; ctx.fillText('IN FORMATION  /  SIM.', m, 238 * u); ctx.textAlign = 'right'; ctx.fillText('FIELD FORCES', W - m, 238 * u);
    // ramka burchaklari
    var fy0 = 262 * u, fy1 = H - 248 * u, fm = 18 * u; ctx.strokeStyle = 'rgba(232,220,196,.7)'; ctx.lineWidth = 1.6 * u;
    if(fy1 - fy0 > 120 * u){ bracket(fm, fy0, 20 * u, 1, 1); bracket(W - fm, fy0, 20 * u, -1, 1); bracket(fm, fy1, 20 * u, 1, -1); bracket(W - fm, fy1, 20 * u, -1, -1); }
    // teglar: sarkarda + harakatdagi otliqlar
    var shown = 0;
    model.order.forEach(function(id){
      var g = model.groups[id], st = gn[id]; if(!st || st.alive < .08 || shown >= 4) return;
      var mv = k >= 0 && k < sts.length && sts[k].to[id] && (sts[k].to[id].x !== sts[k].from[id].x || sts[k].to[id].y !== sts[k].from[id].y);
      if(!(g.commander || (mv && g.kind === 'otliq'))) return;
      var px = st.x * v.s + v.ox, py = (st.y - 3) * v.s + v.oy; if(px < fm || px > W - fm || py < fy0 || py > fy1) return;
      var left = px > W * .55, label = (g.commander ? String(sc.sides[st.side].commander || g.name).split(',')[0] : g.name).replace(/\s*\(.*\)\s*/, '').toUpperCase(); if(label.length > 22) label = label.slice(0, 21) + '…';
      ctx.font = '600 ' + 11.5 * u + 'px ' + MONO; var w = ctx.measureText(label).width + 14 * u;
      tag(label, px, py, left ? px - 34 * u - w : px + 34 * u, py - 30 * u, u); shown++;
    });
    // pastki qism
    var total = sts.length, ph = k < 0 ? 0 : Math.min(k, total - 1), done = k >= total;
    var altBase = 1000 + Math.round(900 / Math.max(.6, cam[2] || 1));
    ctx.textAlign = 'left'; ctx.fillStyle = '#e9b44c'; ctx.font = '500 ' + 13 * u + 'px ' + MONO; ctx.fillText('PHASE   ' + pad(Math.min(total, ph + 1)) + ' / ' + pad(total), m, H - 212 * u);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(232,220,196,.65)'; ctx.fillText('ALT  ' + altBase + ' M', W - m, H - 212 * u);
    ctx.textAlign = 'left'; ctx.font = '600 ' + 25 * u + 'px ' + NUM; ctx.fillStyle = '#f4ecd8';
    var txt = done ? 'G\u2018ALABA' : (k < 0 ? 'QO\u2018SHINLAR SAFLANMOQDA' : (sts[k].text || '')); var lines = wrapText(txt, W - m * 2, 3);
    lines.forEach(function(l, i){ ctx.fillText(l, m, H - 178 * u + i * 30 * u); });
    // segmentli progress
    var segW = (W - m * 2 - (total - 1) * 6 * u) / total, py2 = H - 70 * u;
    for(var i = 0; i < total; i++){ var fr2 = done || i < k ? 1 : (i === k ? Math.min(1, (tm - sts[k].t0) / (sts[k].t1 - sts[k].t0)) : 0); ctx.fillStyle = 'rgba(232,220,196,.2)'; ctx.fillRect(m + i * (segW + 6 * u), py2, segW, 3 * u); ctx.fillStyle = '#e9b44c'; ctx.fillRect(m + i * (segW + 6 * u), py2, segW * fr2, 3 * u); }
    ctx.fillStyle = 'rgba(232,220,196,.5)'; ctx.font = '500 ' + 10.5 * u + 'px ' + MONO; ctx.textAlign = 'left'; ctx.fillText('BATTLE RECONSTRUCTION', m, H - 40 * u); ctx.textAlign = 'right'; ctx.fillText('CAM  01', W - m, H - 40 * u);
  }

  function outro(tm, k, gn){
    var sts = model.stages; if(k < sts.length) return;
    var W = cv.width, H = cv.height, u = Math.min(W / 540, H / 960), q = Math.min(1, (tm - model.outro.t0) / 1.6), sc = model.sc;
    ctx.fillStyle = 'rgba(10,7,4,' + .55 * ease(q) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = ease(q); ctx.textAlign = 'center'; ctx.fillStyle = '#e9b44c'; ctx.font = '500 ' + 15 * u + 'px ' + MONO; ctx.fillText('NATIJA', W / 2, H * .44);
    ctx.fillStyle = '#f4ecd8'; ctx.font = '700 ' + 34 * u + 'px ' + NUM; ctx.fillText(String(sc.title || '').toUpperCase(), W / 2, H * .44 + 44 * u);
    ctx.font = '500 ' + 17 * u + 'px ' + NUM; ctx.fillStyle = '#e0d4b8'; wrapText(sc.result || '', W - 90 * u, 5).forEach(function(l, i){ ctx.fillText(l, W / 2, H * .44 + 82 * u + i * 24 * u); });
    ctx.globalAlpha = 1;
  }

  JA.draw = function(tm, k, cam, gn, v){
    var W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    drawTerrain(v);
    // issiq, qurigan dala ohangi + donalar
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(214,176,112)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.fillStyle = 'rgba(150,105,40,.16)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = grainPattern(); ctx.fillRect(0, 0, W, H); ctx.restore();
    // strelkalar (yupqa, oq-iliq)
    var sts = model.stages;
    if(k >= 0 && k < sts.length && sts[k].arrows){
      var s = sts[k], p = (tm - s.t0) / (s.t1 - s.t0);
      if(p < .7) s.moves.forEach(function(mv){ var a = s.from[mv.g]; if(!a) return; ctx.save(); ctx.strokeStyle = 'rgba(255,244,214,.55)'; ctx.lineWidth = Math.max(1, v.s * .22); ctx.setLineDash([v.s * 1.2, v.s * 1.1]); ctx.lineDashOffset = -tm * 16; ctx.beginPath(); ctx.moveTo(a.x * v.s + v.ox, a.y * v.s + v.oy); ctx.lineTo(mv.to[0] * v.s + v.ox, mv.to[1] * v.s + v.oy); ctx.stroke(); ctx.restore(); });
    }
    drawTroops(tm, k, gn, v);
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    outro(tm, k, gn);
    hud(tm, k, gn, v, cam);
  };

  /* ---- yoqish tugmasi ---- */
  function init(){
    var el = document.getElementById('aerOn'); if(!el) return;
    function redraw(){ if(typeof render === 'function' && typeof t !== 'undefined'){ try{ render(t); }catch(e){} } }
    JA.on = load('jangAer') === '1'; el.checked = JA.on;
    el.onchange = function(){
      JA.on = el.checked; store('jangAer', JA.on ? '1' : '0');
      if(JA.on){ var d3 = document.getElementById('d3On'); if(d3 && d3.checked){ d3.checked = false; d3.dispatchEvent(new Event('change')); } }
      redraw();
    };
    var d3 = document.getElementById('d3On');
    if(d3) d3.addEventListener('change', function(){ if(d3.checked && JA.on){ JA.on = false; el.checked = false; store('jangAer', '0'); } });
    redraw();
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
