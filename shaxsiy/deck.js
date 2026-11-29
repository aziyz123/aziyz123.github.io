(function(){
  var S = [].slice.call(document.querySelectorAll('.s')), i = 0, bar = document.querySelector('.bar'), num = document.querySelector('.ui .n');
  S.forEach(function(s){ [].slice.call(s.querySelectorAll('[data-a]')).forEach(function(e, k){ e.style.setProperty('--i', k); }); });
  function go(n){ n = Math.max(0, Math.min(S.length - 1, n)); S.forEach(function(s, k){ s.classList.toggle('on', k === n); s.classList.toggle('prev', k < n); }); i = n; bar.style.width = ((n + 1) / S.length * 100) + '%'; num.textContent = (n + 1) + ' / ' + S.length; try{ history.replaceState(null, '', '#' + (n + 1)); }catch(_){} }
  document.addEventListener('keydown', function(e){ if(/ArrowRight|PageDown|\s|Enter/.test(e.key) || e.key === ' ') { go(i + 1); e.preventDefault(); } else if(/ArrowLeft|PageUp|Backspace/.test(e.key)) go(i - 1); else if(e.key === 'Home') go(0); else if(e.key === 'End') go(S.length - 1); else if(e.key === 'f') fs(); });
  var x0 = null; document.addEventListener('touchstart', function(e){ x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function(e){ if(x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if(Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); });
  document.querySelector('.deck').addEventListener('click', function(e){ if(e.target.closest('a,button')) return; go(i + (e.clientX > window.innerWidth * .35 ? 1 : -1)); });
  function fs(){ var d = document.documentElement; try{ if(document.fullscreenElement) document.exitFullscreen(); else (d.requestFullscreen || d.webkitRequestFullscreen).call(d); }catch(_){} }
  document.getElementById('pv').onclick = function(e){ e.stopPropagation(); go(i - 1); }; document.getElementById('nx').onclick = function(e){ e.stopPropagation(); go(i + 1); }; document.getElementById('fs').onclick = function(e){ e.stopPropagation(); fs(); };
  go(Math.max(0, (parseInt(location.hash.slice(1)) || 1) - 1));
})();
