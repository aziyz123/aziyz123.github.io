/**
 * Fayl Uzatish — Telegram bot ko'prigi (Cloudflare Worker).
 *
 * Oqim:
 *  0) Bot xonasi: botga fayl yuborilsa (yoki /xona) bot o'zi KOD beradi; doskada saytda «Telegramdan» bo'limiga kod kiritiladi.
 *  1) Sayt xona ochganda 8 belgili KOD yaratadi va  https://t.me/<bot>?start=<KOD>  havolasini (QR) ko'rsatadi.
 *  2) Foydalanuvchi botni ochadi → /start <KOD>  → bot shu chatni KOD ga bog'laydi.
 *  3) Foydalanuvchi botga fayl (slayd, PDF, rasm) yuboradi → bot uni KOD ning "inbox"iga yozadi.
 *  4) Sayt GET /api/inbox/<KOD> ni so'raydi va yangi fayllarni ko'rsatadi; yuklab olish: GET /dl/<KOD>/<id>
 *     (fayl Telegram serveridan oqim bilan olinadi, Workerda saqlanmaydi).
 *
 * Maxfiy qiymatlar (kodga yozilmaydi):  BOT_TOKEN, WEBHOOK_SECRET   — `wrangler secret put`
 * KV namespace:                          FAYL_KV
 * Oddiy o'zgaruvchi:                     ALLOWED_ORIGIN  (masalan https://aziyz123.github.io)
 */

const CODE_RE = /^[A-HJ-NP-Z2-9]{8}$/; // 0,1,O,I ishlatilmaydi
const MAX_BYTES = 20 * 1024 * 1024;    // Telegram Bot API getFile chegarasi
const TTL = 24 * 3600;                 // bog'lanish va fayllar ro'yxati 24 soat saqlanadi
const MAX_ITEMS = 20;

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 ta belgi, saytdagi bilan bir xil
const enc = new TextEncoder();
function newCode() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => ALPHA[x % 32]).join('');
}

function corsHeaders(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  const h = { 'Vary': 'Origin' };
  if (allowed.includes('*')) h['Access-Control-Allow-Origin'] = '*';
  else if (origin && allowed.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  h['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
  h['Access-Control-Allow-Headers'] = 'Content-Type';
  h['Access-Control-Max-Age'] = '86400';
  return h;
}
function json(data, status, extra) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {})
  });
}
function rid() {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => (x % 36).toString(36)).join('');
}
function safeName(n) {
  return String(n || 'fayl').replace(/[\r\n"\\/<>:|?*\u0000-\u001f]/g, '_').slice(0, 160) || 'fayl';
}
function timingSafeEqual(a, b) {
  const x = enc.encode(a), y = enc.encode(b);
  if (x.length !== y.length) return false;
  let r = 0;
  for (let i = 0; i < x.length; i++) r |= x[i] ^ y[i];
  return r === 0;
}

async function tg(env, method, body) {
  const r = await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  });
  return r.json().catch(() => ({ ok: false }));
}
const say = (env, chat, text) => tg(env, 'sendMessage', { chat_id: chat, text, disable_web_page_preview: true });
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const SITE = 'https://aziyz123.github.io/fayl-uzatish.html';
const sayH = (env, chat, html, kb) => tg(env, 'sendMessage', Object.assign({ chat_id: chat, text: html, parse_mode: 'HTML', disable_web_page_preview: true }, kb ? { reply_markup: kb } : {}));
const roomKb = () => ({ inline_keyboard: [[{ text: '🌐 Saytni ochish', url: SITE }], [{ text: '🔑 Kodim', callback_data: 'room' }, { text: '🆕 Yangi kod', callback_data: 'new' }]] });

const HELP =
  "👋 <b>Salom! Men Fayl Uzatish botiman.</b>\n\n" +
  "<b>📥 Telefondan → smart doskaga</b>\n" +
  "1️⃣ Menga fayl yuboring (PPTX, PDF, rasm…)\n" +
  "2️⃣ Men sizga 8 belgili <b>KOD</b> beraman\n" +
  "3️⃣ Doskada sayt → <i>Fayl Uzatish</i> → <i>✈️ Telegramdan</i> → kodni kiriting\n\n" +
  "<b>💻 Kompyuterdan ulash</b>\n" +
  "Saytda «Xona ochish» → QR ni skanerlang yoki sayt kodini shu yerga yozing.\n\n" +
  "📎 Fayl hajmi 20 MB gacha · ⏳ Fayllar 24 soat saqlanadi\n" +
  "<b>🧰 Qo'shimcha</b>\n/jadval SINF — har kuni 07:00 da dars jadvali\n/bilim 123456 — Bilim Kechasi pulti\n\n" +
  "Buyruqlar: /xona — kodim · /yangi — yangi kod · /id — ID";

function roomMsg(code, created) {
  return (created ? "🆕 <b>Yangi xona ochildi</b>" : "🔑 <b>Xonangiz</b>") + "\n\n" +
    "KOD:  <code>" + code + "</code>\n<i>(ustiga bossangiz nusxalanadi)</i>\n\n" +
    "📤 Endi fayllarni shu yerga yuboring.\n" +
    "🖥 Doskada: sayt → Fayl Uzatish → <b>✈️ Telegramdan</b> → kodni kiriting.\n" +
    "⏳ Kod 24 soat amal qiladi.";
}
// chatga xona (kod) beradi; force=true bo'lsa har doim yangisini yaratadi
async function ensureRoom(env, chat, force) {
  if (!force) {
    const ex = await env.FAYL_KV.get('chat:' + chat);
    if (ex) return { code: ex, created: false };
  }
  const code = newCode();
  await env.FAYL_KV.put('chat:' + chat, code, { expirationTtl: TTL });
  return { code, created: true };
}

async function getInbox(env, code) {
  const raw = await env.FAYL_KV.get('inbox:' + code);
  if (!raw) return [];
  try { return JSON.parse(raw); } catch (e) { return []; }
}

async function onUpdate(env, upd) {
  if (upd.callback_query) { await onCallback(env, upd.callback_query); return; }
  const m = upd.message || upd.edited_message;
  if (!m || !m.chat || m.chat.type !== 'private') return; // faqat shaxsiy chat
  const chat = m.chat.id;
  if (await extraFlow(env, m, chat)) return;

  // --- matn: /start <KOD>, KOD, yordam ---
  if (typeof m.text === 'string') {
    const t = m.text.trim();
    const mm = t.match(/^\/start(?:@\w+)?(?:\s+(\S+))?$/i);
    let code = null;
    if (/^\/id(?:@\w+)?$/i.test(t)) { await say(env, chat, 'Sizning Telegram ID: ' + (m.from ? m.from.id : chat)); return; }
    if (/^\/test2?(?:@\w+)?$/i.test(t)) {
      if (!env.OWNER_ID || String(m.from && m.from.id) !== String(env.OWNER_ID)) { await say(env, chat, "Bu buyruq faqat kanal egasi uchun."); return; }
      await say(env, chat, '⏳ Post tayyorlanmoqda…');
      const res = await runPosting(env, /2/.test(t) ? 'births' : 'events');
      if (res === 'auto') await say(env, chat, 'Avtomatik rejim: post kanalga yuborildi.');
      return;
    }
    if (/^\/(xona|kod)(?:@\w+)?$/i.test(t)) { const r = await ensureRoom(env, chat, false); await sayH(env, chat, roomMsg(r.code, r.created), roomKb()); return; }
    if (/^\/(yangi|new)(?:@\w+)?$/i.test(t)) { const r = await ensureRoom(env, chat, true); await sayH(env, chat, roomMsg(r.code, true), roomKb()); return; }
    if (mm && !mm[1]) { const r = await ensureRoom(env, chat, false); await sayH(env, chat, HELP + "\n\n━━━━━━━━━━\n" + roomMsg(r.code, r.created), roomKb()); return; }
    if (mm && mm[1]) code = mm[1].toUpperCase();
    else if (!mm && CODE_RE.test(t.toUpperCase())) code = t.toUpperCase();
    if (code) {
      if (!CODE_RE.test(code)) { await say(env, chat, "❌ Kod noto'g'ri. Saytdagi 8 belgili kodni tekshiring."); return; }
      await env.FAYL_KV.put('chat:' + chat, code, { expirationTtl: TTL });
      await sayH(env, chat, "✅ <b>Sayt bilan ulandi</b> (kod: <code>" + code + "</code>).\nEndi slayd yoki boshqa faylni shu yerga yuboring.");
      return;
    }
    await sayH(env, chat, HELP, roomKb());
    return;
  }

  // --- fayl / rasm ---
  let file = null;
  if (m.document) {
    file = { file_id: m.document.file_id, name: m.document.file_name || 'fayl', size: m.document.file_size || 0, mime: m.document.mime_type || 'application/octet-stream' };
  } else if (Array.isArray(m.photo) && m.photo.length) {
    const p = m.photo[m.photo.length - 1];
    file = { file_id: p.file_id, name: 'rasm-' + Date.now() + '.jpg', size: p.file_size || 0, mime: 'image/jpeg' };
  }
  if (!file) { await say(env, chat, "Faqat fayl yoki rasm yuboring (hujjat sifatida)."); return; }

  let code = await env.FAYL_KV.get('chat:' + chat);
  let created = false;
  if (!code) { const r = await ensureRoom(env, chat, false); code = r.code; created = true; }
  if (file.size > MAX_BYTES) { await say(env, chat, "❌ Fayl 20 MB dan katta. Kichikroq fayl yuboring yoki saytdagi «Telefon» rejimidan foydalaning."); return; }

  const items = await getInbox(env, code);
  const item = { id: rid(), name: safeName(file.name), size: file.size, mime: file.mime, file_id: file.file_id, ts: Date.now() };
  items.push(item);
  await env.FAYL_KV.put('inbox:' + code, JSON.stringify(items.slice(-MAX_ITEMS)), { expirationTtl: TTL });
  await sayH(env, chat, "✅ <b>" + esc(item.name) + "</b> yuborildi\n🔑 KOD: <code>" + code + "</code>" + (created ? "\n\n🖥 Doskada: sayt → Fayl Uzatish → <b>✈️ Telegramdan</b> → shu kodni kiriting (24 soat amal qiladi)." : ""), roomKb());
}

async function webhook(req, env, ctx) {
  const sec = req.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
  if (!env.WEBHOOK_SECRET || !timingSafeEqual(sec, env.WEBHOOK_SECRET)) return new Response('forbidden', { status: 403 });
  let upd;
  try { upd = await req.json(); } catch (e) { return new Response('bad request', { status: 400 }); }
  // Telegram qayta yubormasligi uchun doim 200 qaytaramiz
  ctx.waitUntil(onUpdate(env, upd).catch((e) => console.log('update error', e && e.message)));
  return new Response('ok');
}

async function inbox(req, env, code) {
  const cors = corsHeaders(req, env);
  if (!CODE_RE.test(code)) return json({ error: 'bad-code' }, 400, cors);
  const after = Number(new URL(req.url).searchParams.get('after')) || 0;
  const items = (await getInbox(env, code)).filter((x) => x.ts > after)
    .map((x) => ({ id: x.id, name: x.name, size: x.size, mime: x.mime, ts: x.ts }));
  return json({ items }, 200, cors);
}

async function download(req, env, code, id) {
  const cors = corsHeaders(req, env);
  if (!CODE_RE.test(code) || !/^[a-z0-9]{6}$/.test(id)) return new Response('not found', { status: 404, headers: cors });
  const item = (await getInbox(env, code)).find((x) => x.id === id);
  if (!item) return new Response('not found', { status: 404, headers: cors });
  const info = await tg(env, 'getFile', { file_id: item.file_id });
  if (!info.ok || !info.result || !info.result.file_path) return new Response('telegram error', { status: 502, headers: cors });
  const up = await fetch('https://api.telegram.org/file/bot' + env.BOT_TOKEN + '/' + info.result.file_path);
  if (!up.ok) return new Response('telegram error', { status: 502, headers: cors });
  const h = new Headers(cors);
  h.set('Content-Type', item.mime || 'application/octet-stream');
  const len = up.headers.get('Content-Length');
  if (len) h.set('Content-Length', len);
  h.set('Content-Disposition', "inline; filename*=UTF-8''" + encodeURIComponent(item.name));
  h.set('Cache-Control', 'private, max-age=3600');
  h.set('X-Content-Type-Options', 'nosniff');
  return new Response(up.body, { status: 200, headers: h });
}

// Bir martalik sozlash: brauzerda  https://<worker>/setup?key=<WEBHOOK_SECRET>  ochiladi.
async function setup(req, env) {
  const url = new URL(req.url);
  if (!env.WEBHOOK_SECRET || !timingSafeEqual(url.searchParams.get('key') || '', env.WEBHOOK_SECRET)) return new Response('forbidden', { status: 403 });
  const hook = url.origin + '/telegram/webhook';
  const r = await tg(env, 'setWebhook', { url: hook, secret_token: env.WEBHOOK_SECRET, allowed_updates: ['message', 'edited_message', 'callback_query'] });
  const me = await tg(env, 'getMe', {});
  const prof = {
    commands: await tg(env, 'setMyCommands', { commands: [
      { command: 'start', description: 'Boshlash va kod olish' }, { command: 'xona', description: 'Mening kodim' },
      { command: 'yangi', description: 'Yangi kod ochish' }, { command: 'jadval', description: 'Dars jadvali eslatmasi' }, { command: 'bilim', description: 'Bilim Kechasi pulti' }, { command: 'id', description: 'Telegram ID' }] }),
    description: await tg(env, 'setMyDescription', { description: "Fayl Uzatish boti 📤\n\nTelefondagi slayd, PDF va rasmni smart doskaga yoki kompyuterga bir zumda yuboring.\n\n1) Faylni menga yuboring\n2) Bot bergan KODni saytga kiriting\n\nBoshlash uchun «Start» ni bosing." }),
    short: await tg(env, 'setMyShortDescription', { short_description: 'Telefondan smart doskaga fayl yuborish: faylni yuboring, kodni saytga kiriting.' }),
    menu: await tg(env, 'setChatMenuButton', { menu_button: { type: 'commands' } })
  };
  return json({ webhook: hook, setWebhook: r, bot: me && me.result && me.result.username, profile: Object.fromEntries(Object.entries(prof).map(([k, v]) => [k, v && v.ok])) });
}


// ===================== Kanalga avtomatik "Tarixda bugun" postlari =====================
// Muhit: CHANNEL (masalan @byaziyz), OWNER_ID (sizning Telegram ID), POST_MODE ('review' yoki 'auto'), AI (Workers AI binding)
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const AI_MODEL = '@cf/zai-org/glm-4.7-flash';
const WIKI = 'https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/';
const RELEVANT = /uzbek|samarkand|bukhara|tashkent|khiva|kokand|fergana|timur|tamerlane|central asia|silk road|turkestan|transoxiana|khwarazm|khorezm|chagatai|genghis|mongol|babur|ulugh|avicenna|khwarizmi|biruni|farabi|bukhari|termez|shahrisabz|amu darya|syr darya|aral|turkic/i;

function tashkentNow() { return new Date(Date.now() + 5 * 3600 * 1000); }

const withTimeout = (p, ms, label) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(label + ' ' + Math.round(ms / 1000) + ' soniyada javob bermadi')), ms))]);

async function fetchOnThisDay(kind, mm, dd) {
  const r = await fetch(WIKI + kind + '/' + mm + '/' + dd, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'FaylUzatishBot/1.0 (https://aziyz123.github.io)', 'Accept': 'application/json' } });
  if (!r.ok) throw new Error('wiki ' + r.status);
  const j = await r.json();
  const arr = Array.isArray(j[kind]) ? j[kind] : [];
  return arr.map((e) => {
    const pg = (e.pages || [])[0] || {};
    const url = pg.content_urls && pg.content_urls.desktop && pg.content_urls.desktop.page;
    return { text: String(e.text || ''), year: e.year, title: pg.title || '', extract: pg.extract || '', url: url || '' };
  }).filter((e) => e.text && e.year);
}
const itemKey = (kind, it) => kind + ':' + it.year + ':' + it.text.slice(0, 40);

async function getUsed(env) { try { return JSON.parse((await env.FAYL_KV.get('used')) || '[]'); } catch (e) { return []; } }
async function addUsed(env, key) {
  const u = await getUsed(env);
  if (!u.includes(key)) u.push(key);
  await env.FAYL_KV.put('used', JSON.stringify(u.slice(-400)));
}
function pickItem(list, used, avoid) {
  const fresh = list.filter((e) => !used.includes(e.key) && !(avoid || []).includes(e.key));
  const pool = fresh.length ? fresh : list;
  const rel = pool.filter((e) => RELEVANT.test(e.text + ' ' + e.title));
  const arr = rel.length ? rel : pool;
  return arr[Math.floor(Math.random() * arr.length)];
}

// reasoning'ni o'chirib (tezroq), vaqt chegarasi bilan; parametr qabul qilinmasa — oddiy chaqiruv
async function aiRun(env, messages, max, temp, ms) {
  const base = { messages, max_tokens: max, temperature: temp };
  try { return await withTimeout(env.AI.run(AI_MODEL, Object.assign({ chat_template_kwargs: { enable_thinking: false } }, base)), ms, 'AI'); }
  catch (e) { if (/soniyada/.test(e.message) || ms < 12000) throw e; return withTimeout(env.AI.run(AI_MODEL, base), Math.max(ms - 8000, 6000), 'AI'); }
}
async function aiWrite(env, kind, it, d, ms) {
  const when = d.day + '-' + MONTHS[d.month - 1];
  const sys = "Sen tarix kanali muharririsan. Faqat o'zbek tilida (lotin yozuvi), sodda va ravon, xatosiz yoz. FAQAT berilgan ma'lumotga tayan: o'zingdan sana, ism, raqam yoki fakt QO'SHMA. Ma'lumotda bo'lmagan narsani yozma.";
  const task = kind === 'births'
    ? "Quyidagi shaxs haqida qisqa post yoz (350–600 belgi). Birinchi gap: u qachon tug'ilgan va kim."
    : "Quyidagi tarixiy voqea haqida qisqa post yoz (350–600 belgi). Birinchi gap: qaysi yilda nima bo'lgan.";
  const user = task + "\nSana: " + when + "\nYil: " + it.year + "\nMa'lumot (inglizcha): " + it.text + (it.extract ? "\nQo'shimcha (Vikipediya): " + it.extract.slice(0, 600) : '') +
    "\n\nQoidalar: 1–2 ta mos emoji; sarlavha va hashtag yozma; ro'yxat tuzma; oxirida savol yoki qiziq xulosa qo'shma. Faqat post matnini qaytar.";
  const r = await aiRun(env, [{ role: 'system', content: sys }, { role: 'user', content: user }], 1200, 0.4, ms);
  let t = (r && (r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || (r.result && r.result.response))) || '';
  t = String(t).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  return t;
}
function validPost(t, it) {
  if (!t || t.length < 120 || t.length > 1400) return false;
  if (!t.includes(String(it.year))) return false;               // yil matnda bo'lishi shart
  if (/[\u4e00-\u9fff\u0400-\u04ff]/.test(t)) return false;      // xitoycha / kirill belgilari chiqsa rad
  return true;
}
function compose(kind, it, d, body) {
  const head = (kind === 'births' ? '🎂 Tarixda bugun: tavallud — ' : '📜 Tarixda bugun — ') + d.day + '-' + MONTHS[d.month - 1];
  const src = it.url ? '\n\n🔗 <a href="' + esc(it.url) + '">Manba: Vikipediya</a>' : '';
  return '<b>' + esc(head) + '</b>\n\n' + esc(body) + src + '\n\n#tarix #tarixdabugun';
}
// bitta post tayyorlaydi (AI + tekshiruv); muvaffaqiyatsiz bo'lsa null
async function buildPost(env, kind, avoid, diag) {
  diag = diag || [];
  const n = tashkentNow();
  const d = { month: n.getUTCMonth() + 1, day: n.getUTCDate() };
  const mm = String(d.month).padStart(2, '0'), dd = String(d.day).padStart(2, '0');
  let raw; try { raw = await fetchOnThisDay(kind, mm, dd); } catch (e) { diag.push('Vikipediya: ' + (e && e.message)); return null; }
  const list = raw.map((e) => Object.assign(e, { key: itemKey(kind, e) }));
  if (!list.length) { diag.push("Vikipediya bo'sh ro'yxat qaytardi"); return null; }
  if (!env.AI) { diag.push("AI binding topilmadi (Settings → Bindings → Workers AI, nomi: AI)"); return null; }
  const used = await getUsed(env);
  let tries = avoid ? avoid.slice() : [];
  const t0 = Date.now(), BUDGET = 25000;
  for (let i = 0; i < 3; i++) {
    const left = BUDGET - (Date.now() - t0);
    if (left < 7000) { diag.push('Vaqt chegarasi tugadi (30 soniyalik limit)'); break; }
    const it = pickItem(list, used, tries);
    if (!it) break;
    tries.push(it.key);
    let body = '';
    try { body = await aiWrite(env, kind, it, d, left - 1000); } catch (e) { console.log('ai error', e && e.message); diag.push('AI xato: ' + (e && e.message)); }
    if (validPost(body, it)) return { html: compose(kind, it, d, body), key: it.key, kind, tries };
    if (body) diag.push('AI matni rad etildi (uzunlik ' + body.length + ', yil ' + it.year + (body.includes(String(it.year)) ? ' bor' : ' YO\'Q') + '): ' + body.slice(0, 160));
  }
  return null;
}
async function sendHtml(env, chat, html, extra) {
  return tg(env, 'sendMessage', Object.assign({ chat_id: chat, text: html, parse_mode: 'HTML', disable_web_page_preview: false }, extra || {}));
}
async function offerToOwner(env, post) {
  const id = rid();
  await env.FAYL_KV.put('pend:' + id, JSON.stringify(post), { expirationTtl: 3 * 24 * 3600 });
  const kb = { inline_keyboard: [[{ text: '✅ Kanalga chiqarish', callback_data: 'ok:' + id }], [{ text: '🔄 Boshqasini yoz', callback_data: 're:' + id }, { text: '❌ Rad etish', callback_data: 'no:' + id }]] };
  await sendHtml(env, env.OWNER_ID, post.html, { reply_markup: kb });
}
async function runPosting(env, kind) {
  if (!env.CHANNEL || !env.OWNER_ID) return 'CHANNEL yoki OWNER_ID sozlanmagan';
  let post = null; const diag = [];
  try { post = await buildPost(env, kind, null, diag); } catch (e) { console.log('build error', e && e.message); diag.push('Kutilmagan xato: ' + (e && e.message)); }
  if (!post) { await say(env, env.OWNER_ID, '⚠️ Bugungi post tayyorlanmadi.\nSabab: ' + (diag.join('\n') || 'noma\'lum').slice(0, 1500)); return 'tayyorlanmadi'; }
  if ((env.POST_MODE || 'review') === 'auto') {
    const r = await sendHtml(env, env.CHANNEL, post.html);
    if (r && r.ok) await addUsed(env, post.key); else await say(env, env.OWNER_ID, '⚠️ Kanalga yuborilmadi: ' + ((r && r.description) || 'xato') + "\nBot kanalda admin ekanini tekshiring.");
    return 'auto';
  }
  await offerToOwner(env, post);
  return 'review';
}
async function onCallback(env, cq) {
  if (cq.data === 'room' || cq.data === 'new') {
    const chat = cq.message && cq.message.chat && cq.message.chat.id;
    await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id });
    if (chat) { const r = await ensureRoom(env, chat, cq.data === 'new'); await sayH(env, chat, roomMsg(r.code, r.created), roomKb()); }
    return;
  }
  if (String(cq.data || '').startsWith('bk:')) { await bkCallback(env, cq); return; }
  const from = cq.from && String(cq.from.id);
  if (!env.OWNER_ID || from !== String(env.OWNER_ID)) { await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Ruxsat yo\'q' }); return; }
  const [act, id] = String(cq.data || '').split(':');
  const raw = id && await env.FAYL_KV.get('pend:' + id);
  const msg = cq.message || {};
  if (!raw) { await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Eskirgan' }); return; }
  const post = JSON.parse(raw);
  const done = (t) => tg(env, 'editMessageReplyMarkup', { chat_id: msg.chat && msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: [[{ text: t, callback_data: 'x' }]] } });
  if (act === 'ok') {
    const r = await publishPost(env, post);
    if (r && r.ok) { if (post.key) await addUsed(env, post.key); await env.FAYL_KV.delete('pend:' + id); await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Kanalga chiqdi ✅' }); await done('✅ Chiqarildi'); }
    else await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Xato: ' + ((r && r.description) || '?'), show_alert: true });
  } else if (act === 'no') {
    await env.FAYL_KV.delete('pend:' + id); await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Rad etildi' }); await done('❌ Rad etildi');
  } else if (act === 'ai') {
    await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'AI yozmoqda…' });
    const plain = post.html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    let nt = null; try { nt = await aiPolish(env, plain); } catch (e) {}
    if (!nt) { await say(env, msg.chat.id, '⚠️ AI yaxshilay olmadi. Asl matnni chiqarishingiz yoki /post bilan qayta yuborishingiz mumkin.'); return; }
    await env.FAYL_KV.delete('pend:' + id); await done('✨ Yaxshilandi');
    await offerManual(env, msg.chat.id, { html: esc(nt), photo: post.photo || null, kind: 'manual' });
  } else if (act === 're') {
    await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text: 'Yangisi yozilmoqda…' });
    let np = null; try { np = await buildPost(env, post.kind, post.tries); } catch (e) {}
    await env.FAYL_KV.delete('pend:' + id); await done('🔄 Almashtirildi');
    if (np) await offerToOwner(env, np); else await say(env, env.OWNER_ID, '⚠️ Boshqa post tayyorlanmadi.');
  }
}

// ===================== Boshqaruv: qo'lda post, Bilim Kechasi, jadval, buyurtma =====================
// Qo'shimcha muhit (ixtiyoriy): FIREBASE_URL (standart: osonvakerak-default-rtdb)
const FB_DEFAULT = 'https://osonvakerak-default-rtdb.firebaseio.com';
const isOwner = (env, m) => !!env.OWNER_ID && String(m.from && m.from.id) === String(env.OWNER_ID);
const todayKey = () => tashkentNow().toISOString().slice(0, 10);

async function fbGet(env, path) {
  const r = await fetch((env.FIREBASE_URL || FB_DEFAULT) + '/' + path + '.json');
  if (!r.ok) throw new Error('Firebase ' + r.status);
  return r.json();
}
async function fbPost(env, path, data) {
  const r = await fetch((env.FIREBASE_URL || FB_DEFAULT) + '/' + path + '.json', { method: 'POST', body: JSON.stringify(data) });
  if (!r.ok) throw new Error('Firebase ' + r.status);
  return r.json();
}

// ---------- 1) Kanalga qo'lda post ----------
async function aiPolish(env, text) {
  const sys = "Sen kanal muharririsan. Matnni o'zbek tilida (lotin yozuvi) ravon, xatosiz va jozibador qilib qayta yoz. Ma'noni o'zgartirma, o'zingdan sana, ism yoki fakt QO'SHMA. Faqat tayyor matnni qaytar.";
  const r = await aiRun(env, [{ role: 'system', content: sys }, { role: 'user', content: text }], 1200, 0.3, 22000);
  let t = (r && (r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || (r.result && r.result.response))) || '';
  t = String(t).replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!t || t.length > 3500 || /[\u4e00-\u9fff\u0400-\u04ff]/.test(t)) return null;
  return t;
}
async function offerManual(env, chat, post) {
  const id = rid();
  await env.FAYL_KV.put('pend:' + id, JSON.stringify(post), { expirationTtl: 3 * 24 * 3600 });
  const kb = { inline_keyboard: [[{ text: '✅ Kanalga chiqarish', callback_data: 'ok:' + id }], [{ text: '✨ AI bilan yaxshila', callback_data: 'ai:' + id }, { text: '❌ Rad etish', callback_data: 'no:' + id }]] };
  const head = '👀 <b>Ko\'rib chiqing</b> (kanalga hali chiqmagan):\n\n';
  if (post.photo) await tg(env, 'sendPhoto', { chat_id: chat, photo: post.photo, caption: (head + post.html).slice(0, 1024), parse_mode: 'HTML', reply_markup: kb });
  else await sayH(env, chat, head + post.html, kb);
}
async function publishPost(env, post) {
  if (post.photo) {
    if (post.html.length <= 1024) return tg(env, 'sendPhoto', { chat_id: env.CHANNEL, photo: post.photo, caption: post.html, parse_mode: 'HTML' });
    const r = await tg(env, 'sendPhoto', { chat_id: env.CHANNEL, photo: post.photo });
    if (!(r && r.ok)) return r;
  }
  return sendHtml(env, env.CHANNEL, post.html);
}

// ---------- 2) Bilim Kechasi pulti ----------
const BK_RE = /^\d{6}$/;
function bkRender(s) {
  if (!s) return { text: '⏳ Taxta holati hali kelmadi.', kb: [] };
  let t = '🎮 <b>Bilim Kechasi</b> — ' + esc(s.rt || '') + '\n';
  (s.teams || []).forEach((x, i) => { t += (i === s.turn ? '▶️ ' : '▫️ ') + esc(x.n) + ': <b>' + x.s + '</b>\n'; });
  const kb = [];
  if (s.end) {
    t += '\n🏁 Raund tugadi' + (s.end.w ? ' — g\'olib: <b>' + esc(s.end.w) + '</b>' : '');
    kb.push([{ text: s.end.last ? '🏆 Yakunlash' : '➡️ Keyingi raund', callback_data: s.end.last ? 'bk:finish' : 'bk:next' }]);
  } else if (s.card && s.card.t === 'q') {
    const c = s.card;
    t += '\n❓ ' + esc(c.q) + '\n';
    if (c.mc) c.o.forEach((o, i) => { t += 'ABCD'[i] + ') ' + esc(o) + (c.rev && i === c.c ? ' ✅' : '') + '\n'; });
    if (c.rev) { if (!c.mc && c.a) t += '\n💡 Javob: <b>' + esc(c.a) + '</b>'; kb.push([{ text: '✅ To\'g\'ri', callback_data: 'bk:correct' }, { text: '❌ Noto\'g\'ri', callback_data: 'bk:wrong' }]); }
    else kb.push([{ text: '👁 Javobni ko\'rsat', callback_data: 'bk:reveal' }, { text: '⏭ O\'tkazish', callback_data: 'bk:skip' }]);
  } else if (s.card && s.card.t === 's') {
    t += '\n🎁 <b>' + esc(s.card.title) + '</b>\n' + esc(s.card.desc);
    if (s.card.targets && s.card.targets.length) kb.push(s.card.targets.map((n, i) => ({ text: n, callback_data: 'bk:steal:' + i })));
    else if (s.card.ack) kb.push([{ text: '👍 Tushunarli', callback_data: 'bk:ack' }]);
  } else {
    t += '\nKatak tanlang:';
    const open = (s.tiles || []).filter((x) => !x.u).map((x) => ({ text: String(x.n), callback_data: 'bk:pick:' + x.n }));
    for (let i = 0; i < open.length; i += 6) kb.push(open.slice(i, i + 6));
  }
  kb.push([{ text: '🔄 Yangilash', callback_data: 'bk:r' }]);
  return { text: t.slice(0, 3900), kb };
}
async function bkState(env, code) {
  const v = await fbGet(env, 'rooms/' + code + '/remote/state');
  if (!v || !v.j) return null;
  try { return JSON.parse(v.j); } catch (e) { return null; }
}
async function bkShow(env, chat, msgId) {
  const code = await env.FAYL_KV.get('bk:' + chat);
  if (!code) { await say(env, chat, "Avval taxta kodini yuboring: /bilim 123456"); return; }
  let s; try { s = await bkState(env, code); } catch (e) { await say(env, chat, '⚠️ Firebase javob bermadi (' + e.message + "). Ma'lumotlar bazasi qoidalari ruxsat bermayotgan bo'lishi mumkin."); return; }
  const v = bkRender(s);
  const body = { chat_id: chat, text: v.text, parse_mode: 'HTML', reply_markup: { inline_keyboard: v.kb } };
  if (msgId) await tg(env, 'editMessageText', Object.assign(body, { message_id: msgId })); else await tg(env, 'sendMessage', body);
}
const BK_CMDS = new Set(['reveal', 'correct', 'wrong', 'skip', 'ack', 'next', 'finish']);
async function bkCallback(env, cq) {
  const chat = cq.message && cq.message.chat && cq.message.chat.id, msgId = cq.message && cq.message.message_id;
  const [, act, arg] = String(cq.data).split(':');
  await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id });
  if (!chat) return;
  if (act !== 'r') {
    const code = await env.FAYL_KV.get('bk:' + chat);
    if (!code) { await say(env, chat, 'Avval: /bilim 123456'); return; }
    const cmd = { c: act, t: Date.now() };
    if (act === 'pick') { cmd.n = +arg; } else if (act === 'steal') { cmd.i = +arg; } else if (!BK_CMDS.has(act)) return;
    try { await fbPost(env, 'rooms/' + code + '/remote/cmd', cmd); } catch (e) { await say(env, chat, '⚠️ Buyruq yuborilmadi: ' + e.message); return; }
    await new Promise((r) => setTimeout(r, 1500)); // taxta holatni qayta yuborishi uchun
  }
  await bkShow(env, chat, msgId);
}

// ---------- 3) Dars jadvali eslatmasi ----------
const CLASS_RE = /^[A-Za-z0-9_-]{2,40}$/;
function jadvalText(code, date, days) {
  const items = Object.values(days || {}).filter((x) => x && typeof x === 'object').sort((a, b) => (+a.periodNum || 0) - (+b.periodNum || 0));
  if (!items.length) return null;
  let t = '📅 <b>' + esc(code) + ' — ' + date + '</b>\n';
  items.forEach((x) => {
    t += '\n<b>' + esc(x.periodNum || '•') + '-dars</b> · ' + esc(x.subject || '');
    if (x.topic) t += '\n   📘 ' + esc(x.topic);
    if (x.info) t += '\n   📝 ' + esc(x.info);
    if (x.link && /^https?:\/\//i.test(x.link)) t += '\n   🔗 ' + esc(x.link);
  });
  return t.slice(0, 3900);
}
async function jadvalSend(env, chat, code, silentIfEmpty) {
  const date = todayKey();
  let days; try { days = await fbGet(env, 'schedules/' + code + '/days/' + date); } catch (e) { if (!silentIfEmpty) await say(env, chat, '⚠️ Firebase javob bermadi (' + e.message + ').'); return; }
  const t = jadvalText(code, date, days);
  if (t) await sayH(env, chat, t); else if (!silentIfEmpty) await say(env, chat, 'Bugun (' + date + ") uchun «" + code + "» sinfida dars yozilmagan.");
}
async function runReminders(env) {
  let cursor; const keys = [];
  do { const l = await env.FAYL_KV.list({ prefix: 'sched:', cursor }); l.keys.forEach((k) => keys.push(k.name)); cursor = l.list_complete ? null : l.cursor; } while (cursor);
  for (const k of keys.slice(0, 100)) { const code = await env.FAYL_KV.get(k); if (code) await jadvalSend(env, k.slice(6), code, true); }
}

// ---------- 4) Mavzu buyurtmasi ----------
async function getOrders(env) { try { return JSON.parse((await env.FAYL_KV.get('orders')) || '[]'); } catch (e) { return []; } }

// buyruqlarni qayta ishlaydi; true qaytarsa — update tugadi
async function extraFlow(env, m, chat) {
  const owner = isOwner(env, m);
  const t = typeof m.text === 'string' ? m.text.trim() : '';
  const cmd = (re) => t.match(re);
  // --- hamma uchun ---
  let x;
  if ((x = cmd(/^\/bilim(?:@\w+)?(?:\s+(\d{6}))?$/i))) {
    if (x[1]) await env.FAYL_KV.put('bk:' + chat, x[1], { expirationTtl: 12 * 3600 });
    await bkShow(env, chat); return true;
  }
  if (/^\/bilim(?:@\w+)?\s+\S+/i.test(t)) { await say(env, chat, "Taxta kodi 6 ta raqam. Masalan: /bilim 123456"); return true; }
  if ((x = cmd(/^\/jadval(?:@\w+)?(?:\s+(\S+))?$/i))) {
    let code = x[1];
    if (code && !CLASS_RE.test(code)) { await say(env, chat, "Sinf kodi noto'g'ri."); return true; }
    if (code) { await env.FAYL_KV.put('sched:' + chat, code); await sayH(env, chat, "✅ Har kuni ertalab soat 07:00 da <b>" + esc(code) + "</b> sinfining jadvali shu yerga keladi. O'chirish: /jadvalstop"); }
    else code = await env.FAYL_KV.get('sched:' + chat);
    if (!code) { await say(env, chat, "Sinf kodini yozing: /jadval SINFKODI"); return true; }
    await jadvalSend(env, chat, code, false); return true;
  }
  if (/^\/jadvalstop(?:@\w+)?$/i.test(t)) { await env.FAYL_KV.delete('sched:' + chat); await say(env, chat, "Eslatma o'chirildi."); return true; }
  // --- faqat egasi uchun ---
  if (!owner) {
    if (/^\/(post|kanal|mavzu|mavzular|mavzutoza)(?:@\w+)?(\s|$)/i.test(t)) { await say(env, chat, 'Bu buyruq faqat bot egasi uchun.'); return true; }
    return false;
  }
  if (/^\/kanal(?:@\w+)?$/i.test(t)) {
    let o = 'CHANNEL qiymati: <code>' + esc(env.CHANNEL || "(yo'q)") + '</code>\nOWNER_ID: <code>' + esc(env.OWNER_ID || "(yo'q)") + '</code>\n\n';
    if (!env.CHANNEL) { await sayH(env, chat, o + "❌ CHANNEL o'zgaruvchisi qo'shilmagan yoki deploy qilinmagan."); return true; }
    const c = await tg(env, 'getChat', { chat_id: env.CHANNEL });
    if (!c.ok) { await sayH(env, chat, o + '❌ Kanal topilmadi: <i>' + esc(c.description || '?') + "</i>\nSabab: nom noto'g'ri yozilgan yoki bot kanalga qo'shilmagan."); return true; }
    o += '✅ Kanal topildi: <b>' + esc(c.result.title || '') + '</b> (' + esc(c.result.type) + ', id ' + c.result.id + ')\n';
    const me = await tg(env, 'getMe', {});
    const mem = await tg(env, 'getChatMember', { chat_id: env.CHANNEL, user_id: me.result && me.result.id });
    if (!mem.ok) o += '❌ Bot a\'zoligini aniqlab bo\'lmadi: <i>' + esc(mem.description || '?') + '</i>';
    else {
      const r = mem.result;
      o += 'Botning holati: <b>' + esc(r.status) + '</b>\n';
      if (r.status !== 'administrator' && r.status !== 'creator') o += "❌ Bot admin emas. Kanal → Administrators → botni qo'shing.";
      else if (r.can_post_messages === false) o += "❌ «Post messages» ruxsati o'chiq.";
      else o += "✅ Post yuborish huquqi bor. Hammasi joyida.";
    }
    await sayH(env, chat, o); return true;
  }
  if ((x = cmd(/^\/mavzu(?:@\w+)?\s+([\s\S]+)$/i))) {
    const o = await getOrders(env); o.push({ text: x[1].slice(0, 500), ts: Date.now() });
    await env.FAYL_KV.put('orders', JSON.stringify(o.slice(-50)));
    await say(env, chat, '📝 Buyurtma saqlandi (' + o.length + ' ta). Ro\'yxat: /mavzular'); return true;
  }
  if (/^\/mavzular(?:@\w+)?$/i.test(t)) {
    const o = await getOrders(env);
    await sayH(env, chat, o.length ? '📚 <b>Mavzu buyurtmalari</b>\n\n' + o.map((e, i) => (i + 1) + '. ' + esc(e.text)).join('\n') + '\n\nBu ro\'yxatni Claudega yuboring — slayd, test va krossvord tayyorlanadi. Tozalash: /mavzutoza' : "Buyurtma yo'q. Yozing: /mavzu Mavzu nomi"); return true;
  }
  if (/^\/mavzutoza(?:@\w+)?$/i.test(t)) { await env.FAYL_KV.delete('orders'); await say(env, chat, 'Ro\'yxat tozalandi.'); return true; }
  if ((x = cmd(/^\/post(?:@\w+)?(?:\s+([\s\S]+))?$/i))) {
    if (!env.CHANNEL) { await say(env, chat, 'CHANNEL sozlanmagan.'); return true; }
    if (x[1]) { await offerManual(env, chat, { html: esc(x[1]), kind: 'manual' }); return true; }
    await env.FAYL_KV.put('st:' + chat, 'post', { expirationTtl: 600 });
    await say(env, chat, "✍️ Post matnini (yoki rasm + izoh) yuboring. Bekor qilish: /bekor"); return true;
  }
  if (/^\/bekor(?:@\w+)?$/i.test(t)) { await env.FAYL_KV.delete('st:' + chat); await say(env, chat, 'Bekor qilindi.'); return true; }
  if (!t.startsWith('/') && (await env.FAYL_KV.get('st:' + chat)) === 'post') {
    const text = t || (m.caption || '').trim();
    const photo = Array.isArray(m.photo) && m.photo.length ? m.photo[m.photo.length - 1].file_id : null;
    if (!text && !photo) return false;
    await env.FAYL_KV.delete('st:' + chat);
    await offerManual(env, chat, { html: esc(text), photo, kind: 'manual' }); return true;
  }
  return false;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req, env) });
    try {
      if (p === '/telegram/webhook' && req.method === 'POST') return await webhook(req, env, ctx);
      if (p === '/setup' && req.method === 'GET') return await setup(req, env);
      let m;
      if (req.method === 'GET' && (m = p.match(/^\/api\/inbox\/([^/]+)$/))) return await inbox(req, env, m[1].toUpperCase());
      if (req.method === 'GET' && (m = p.match(/^\/dl\/([^/]+)\/([^/]+)$/))) return await download(req, env, m[1].toUpperCase(), m[2]);
      if (p === '/') return new Response('Fayl Uzatish Telegram ko\'prigi ishlayapti.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    } catch (e) {
      return json({ error: 'server' }, 500, corsHeaders(req, env));
    }
    return new Response('not found', { status: 404 });
  },
  // Cron: har soat ishga tushadi (masalan "0 * * * *"); ish UTC soatiga qarab tanlanadi:
  // 02 (Toshkent 07:00) — jadval eslatmasi; 04 (09:00) — voqea posti; 16 (21:00) — tavallud posti
  async scheduled(event, env, ctx) {
    const h = new Date(event.scheduledTime || Date.now()).getUTCHours();
    if (h === 2) ctx.waitUntil(runReminders(env).catch((e) => console.log('rem error', e && e.message)));
    else if (h === 4) ctx.waitUntil(runPosting(env, 'events').catch((e) => console.log('cron error', e && e.message)));
    else if (h === 16) ctx.waitUntil(runPosting(env, 'births').catch((e) => console.log('cron error', e && e.message)));
  }
};
