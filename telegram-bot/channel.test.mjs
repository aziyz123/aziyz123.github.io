import w from './worker.js';
import assert from 'node:assert/strict';
const store=new Map();
const KV={async get(k){return store.has(k)?store.get(k):null},async put(k,v){store.set(k,v)},async delete(k){store.delete(k)}};
const calls=[];
const WIKI={events:[
 {text:'Samarkand was captured by Timur.',year:1370,pages:[{title:'Timur',extract:'Timur was a Turco-Mongol conqueror.',content_urls:{desktop:{page:'https://en.wikipedia.org/wiki/Timur'}}}]},
 {text:'Something unrelated happened.',year:1900,pages:[{title:'X',content_urls:{desktop:{page:'https://en.wikipedia.org/wiki/X'}}}]}],
 births:[{text:'Muhammad ibn Musa al-Khwarizmi born.',year:780,pages:[{title:'Al-Khwarizmi',content_urls:{desktop:{page:'https://en.wikipedia.org/wiki/Al-Khwarizmi'}}}]}]};
let aiMode='good';
globalThis.fetch=async(url,opt)=>{url=String(url);
  if(url.includes('onthisday')){const kind=url.includes('/births/')?'births':'events';return new Response(JSON.stringify({[kind]:WIKI[kind]}))}
  const m=url.match(/bot\w*:?\w*\/(\w+)$/)||url.match(/\/(\w+)$/);
  calls.push({method:m&&m[1],body:opt&&opt.body?JSON.parse(opt.body):null});
  return new Response(JSON.stringify({ok:true,result:true}));};
const AI={async run(model,req){
  const yr=/Yil: (\d+)/.exec(req.messages[1].content)[1];
  if(aiMode==='bad')return {response:'qisqa'};
  return {response:'🏰 '+yr+'-yilda muhim voqea yuz berdi. Bu voqea tarixda katta iz qoldirgan va keyingi asrlarda ham eslab kelingan. Tarixchilar uni turlicha baholaydilar, ammo ahamiyati shubhasiz katta bo\'lgan. '.repeat(2)};}};
const env={BOT_TOKEN:'T',WEBHOOK_SECRET:'s',ALLOWED_ORIGIN:'x',FAYL_KV:KV,AI,CHANNEL:'@byaziyz',OWNER_ID:'111'};
const pend=[];const ctx={waitUntil:p=>pend.push(p)};
const hook=async(b)=>{await w.fetch(new Request('https://w.dev/telegram/webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'s','Content-Type':'application/json'},body:JSON.stringify(b)}),env,ctx);await Promise.all(pend.splice(0))};
const sends=()=>calls.filter(c=>c.method==='sendMessage');
// /id
await hook({message:{chat:{id:5,type:'private'},from:{id:5},text:'/id'}});assert.match(sends().at(-1).body.text,/ID: 5/);
// /test boshqa odam
await hook({message:{chat:{id:5,type:'private'},from:{id:5},text:'/test'}});assert.match(sends().at(-1).body.text,/faqat kanal egasi/);
// /test egasi: review
calls.length=0;
await hook({message:{chat:{id:111,type:'private'},from:{id:111},text:'/test'}});
const offer=sends().find(c=>c.body.reply_markup);assert.ok(offer,'taklif yuborilmadi');
assert.equal(offer.body.chat_id,'111');
assert.ok(offer.body.text.includes('Timur'),'dolzarb voqea tanlanmadi');
assert.ok(offer.body.text.includes('Manba: Vikipediya')&&offer.body.text.includes('1370'));
console.log(offer.body.text.slice(0,160).replace(/\n/g,' | '));
// kanalga hali chiqmagan
assert.ok(!sends().some(c=>c.body.chat_id==='@byaziyz'));
// tasdiqlash
const cb=offer.body.reply_markup.inline_keyboard[0][0].callback_data;
await hook({callback_query:{id:'q1',from:{id:111},data:cb,message:{chat:{id:111},message_id:7}}});
assert.ok(sends().some(c=>c.body.chat_id==='@byaziyz'),'kanalga chiqmadi');
assert.ok(JSON.parse(store.get('used')).length===1);
// begona tugma bosadi
await hook({message:{chat:{id:111,type:'private'},from:{id:111},text:'/test'}});
const o2=sends().filter(c=>c.body.reply_markup).at(-1);
const before=sends().length;
await hook({callback_query:{id:'q2',from:{id:999},data:o2.body.reply_markup.inline_keyboard[0][0].callback_data,message:{chat:{id:111},message_id:8}}});
assert.equal(sends().length,before,'begona kanalga chiqara oldi');
// ikkinchi post boshqa voqea (ishlatilgani chetlanadi)
assert.ok(o2.body.text.includes('1900'),'takror tanlandi');
// qayta yozish
await hook({callback_query:{id:'q3',from:{id:111},data:'re:'+o2.body.reply_markup.inline_keyboard[1][0].callback_data.split(':')[1],message:{chat:{id:111},message_id:8}}});
// AI yomon -> egasiga ogohlantirish, kanalga hech narsa
aiMode='bad';calls.length=0;
await hook({message:{chat:{id:111,type:'private'},from:{id:111},text:'/test2'}});
assert.match(sends().at(-1).body.text,/tayyorlanmadi/);assert.ok(!sends().some(c=>c.body.chat_id==='@byaziyz'));
// auto rejim + cron
aiMode='good';env.POST_MODE='auto';calls.length=0;
await w.scheduled({scheduledTime:Date.UTC(2026,11,20,16,0)},env,ctx);await Promise.all(pend.splice(0));
const ch=sends().find(c=>c.body.chat_id==='@byaziyz');assert.ok(ch&&ch.body.text.includes('tavallud'));
console.log('CHANNEL TESTS PASSED');
