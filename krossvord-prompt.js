/*
 * Krossvord uchun AI so'rovi (prompt) yasovchi.
 * Ishlatish: CrossPrompt.mount(host) yoki CrossPrompt.build({topic,cls,count,level,kir})
 * AI javobi "javob - savol" qatorlari bo'lib, krossvord.html o'qiy oladi.
 */
(function () {
  'use strict';
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html) e.innerHTML = html; return e; }
  var FIELD = 'padding:10px;border-radius:8px;border:1px solid rgba(127,127,127,.45);background:rgba(127,127,127,.14);color:inherit;font:inherit;font-size:13px;';

  function build(o) {
    var topic = (o.topic || '').trim() || '(mavzuni shu yerga yozing)';
    var cls = (o.cls || '').trim();
    var n = Math.max(5, Math.min(30, parseInt(o.count) || 12));
    var lvl = o.level || "o'rta";
    return 'Menga "' + topic + '" mavzusida' + (cls ? ' ' + cls + ' o\'quvchilari uchun' : '') + ' krossvord uchun ' + n + ' ta savol-javob tuz. Qiyinlik darajasi: ' + lvl + '.\n\n' +
      "QOIDALAR (qat'iy rioya qil):\n" +
      '1. Har bir qatorga bitta savol-javob, aynan shu formatda: javob - savol\n' +
      "2. JAVOB faqat bitta so'z bo'lsin (bo'shliq, defis va raqamsiz), 3 dan 12 harfgacha.\n" +
      "3. Javoblar bir-birini takrorlamasin; turli harflarga boy, o'zaro kesishadigan so'zlarni tanla (A, I, R, N, O, T, S kabi harflar ko'p bo'lsin).\n" +
      "4. SAVOL qisqa va aniq bo'lsin (bitta gap), javobning o'zini savolda ishlatma.\n" +
      "5. Faqat ishonchli, tekshirilgan faktlarni yoz. Aniq bilmagan ma'lumotni kiritma.\n" +
      '6. ' + (o.kir ? "Hammasini o'zbek tilida, kirill yozuvida yoz." : "Hammasini o'zbek tilida, lotin yozuvida yoz. O' va G' harflarini oddiy tutuq belgisi (') bilan yoz.") + '\n' +
      "7. Javobda faqat ro'yxatning o'zi bo'lsin: raqamlash, sarlavha, izoh, markdown, jadval va qo'shimcha matn yozma.\n\n" +
      "Namuna ko'rinish:\nSamarqand - Amir Temur davlatining poytaxti\nRegiston - Samarqanddagi uch madrasali mashhur maydon";
  }

  function mount(host) {
    if (!host || host.__cp) return; host.__cp = true;
    var wrap = el('div', 'margin-top:10px;');
    wrap.appendChild(el('div', 'font-weight:700;font-size:14px;', "🤖 AI bilan krossvord savollari (tayyor so'rov)"));
    wrap.appendChild(el('div', 'font-size:12px;margin:4px 0 8px;line-height:1.5;', "Mavzuni yozing, so'rovni nusxalab ChatGPT, Gemini yoki Claude'ga qo'ying. AI bergan «javob - savol» ro'yxatini pastdagi maydonga qo'yasiz."));
    var row = el('div', 'display:flex;gap:8px;flex-wrap:wrap;');
    var topic = el('input', FIELD + 'flex:2;min-width:180px;'); topic.type = 'text'; topic.placeholder = 'Mavzu, masalan: Amir Temur davri';
    var cls = el('input', FIELD + 'flex:1;min-width:100px;'); cls.type = 'text'; cls.placeholder = 'Sinf: 7-sinf';
    var count = el('input', FIELD + 'width:80px;'); count.type = 'number'; count.min = 5; count.max = 30; count.value = 12; count.title = "So'zlar soni";
    var level = el('select', FIELD); level.innerHTML = '<option value="oson">Oson</option><option value="o\'rta" selected>O\'rta</option><option value="qiyin">Qiyin</option>';
    var lang = el('select', FIELD); lang.innerHTML = '<option value="lotin">Lotin</option><option value="kirill">Kirill</option>';
    [topic, cls, count, level, lang].forEach(function (x) { row.appendChild(x); });
    wrap.appendChild(row);
    var out = el('textarea', FIELD + 'width:100%;height:130px;margin-top:8px;font-size:12px;'); out.readOnly = true;
    wrap.appendChild(out);
    var btn = el('button', 'margin-top:6px;border:none;background:transparent;color:inherit;text-decoration:underline;cursor:pointer;font-size:13px;font-weight:700;', "📋 So'rovni nusxalash");
    btn.type = 'button'; wrap.appendChild(btn);
    function upd() { out.value = build({ topic: topic.value, cls: cls.value, count: count.value, level: level.value, kir: lang.value === 'kirill' }); }
    [topic, cls, count, level, lang].forEach(function (x) { x.addEventListener('input', upd); x.addEventListener('change', upd); });
    upd();
    btn.addEventListener('click', function () {
      function done() { btn.textContent = '✓ Nusxalandi'; setTimeout(function () { btn.textContent = "📋 So'rovni nusxalash"; }, 1800); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value).then(done, function () { out.select(); document.execCommand('copy'); done(); });
      else { out.select(); document.execCommand('copy'); done(); }
    });
    host.appendChild(wrap);
  }
  window.CrossPrompt = { mount: mount, build: build };
})();
