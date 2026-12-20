import w from './worker.js';
import assert from 'node:assert/strict';
const store=new Map();
const KV={async get(k){return store.has(k)?store.get(k):null},async put(k,v){store.set(k,v)},async delete(k){store.delete(k)},
 async list({prefix}){const keys=[...store.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name}));return {keys,list_complete:true}}};
const calls=[];const fbPosts=[];
const today=new Date(Date.now()+5*3600*1000).toISOString().slice(0,10);
const STATE={rt:'1-raund',turn:1,teams:[{n:'A<b>',s:10},{n:'B',s:20}],tiles:[{n:1,u:1,k:'q'},{n:2,u:0,k:'q'},{n:3,u:0,k:'s'}],pts:10};
let state=STATE;
globalThis.fetch=async(url,opt)=>{url=String(url);
 if(url.includes('firebaseio')){
  if(opt&&opt.method==='POST'){fbPosts.push({url,body:JSON.parse(opt.body)});return new Response('{"name":"-x"}')}
  if(url.includes('/remote/state.json'))return new Response(JSON.stringify(state?{j:JSON.stringify(state),t:1}:null));
  if(url.includes('schedules/5A/days/'+today))return new Response(JSON.stringify({a:{periodNum:2,subject:'Fizika',topic:'Kuch <1>'},b:{periodNum:1,subject:'Tarix',info:'Daftar',link:'https://x.uz'}}));
  if(url.includes('schedules/EMPTY'))return new Response('null');
  return new Response('null');}
 const m=url.match(/\/(\w+)$/);calls.push({method:m&&m[1],body:opt&&opt.body?JSON.parse(opt.body):null});
 return new Response(JSON.stringify({ok:true,result:true}));};
const AI={async run(m,req){return {response:'✨ Yaxshilangan matn: Samarqand 1370-yilda poytaxt bo\'ldi.'}}};
const env={BOT_TOKEN:'T',WEBHOOK_SECRET:'s',ALLOWED_ORIGIN:'x',FAYL_KV:KV,AI,CHANNEL:'@byaziyz',OWNER_ID:'111'};
const pend=[];const ctx={waitUntil:p=>pend.push(p)};
const hook=async b=>{await w.fetch(new Request('https://w.dev/telegram/webhook',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'s','Content-Type':'application/json'},body:JSON.stringify(b)}),env,ctx);await Promise.all(pend.splice(0))};
const msg=(id,text,extra)=>hook({message:Object.assign({chat:{id,type:'private'},from:{id},text},extra||{})});
const last=m=>calls.filter(c=>c.method===m).at(-1);
// --- Bilim Kechasi
await msg(5,'/bilim 123456');
let c=last('sendMessage');assert.match(c.body.text,/A&lt;b&gt;: <b>10<\/b>/);assert.match(c.body.text,/▶️ B: <b>20/);
const flat=c.body.reply_markup.inline_keyboard.flat().map(b=>b.callback_data);
assert.deepEqual(flat,['bk:pick:2','bk:pick:3','bk:r']);
const cq=(id,data,msgId=9)=>hook({callback_query:{id:'q',from:{id},data,message:{chat:{id},message_id:msgId}}});
let id=5;
state=Object.assign({},STATE,{card:{t:'q',q:'Poytaxt?',mc:true,o:['A1','B1'],c:1,a:'',rev:false}});
await cq(5,'bk:pick:2');
assert.equal(fbPosts.at(-1).url.includes('rooms/123456/remote/cmd.json'),true);
assert.equal(fbPosts.at(-1).body.c,'pick');assert.equal(fbPosts.at(-1).body.n,2);assert.ok(Date.now()-fbPosts.at(-1).body.t<5000);
c=last('editMessageText');assert.match(c.body.text,/Poytaxt\?/);assert.deepEqual(c.body.reply_markup.inline_keyboard[0].map(b=>b.callback_data),['bk:reveal','bk:skip']);
state.card.rev=true;await cq(5,'bk:reveal');assert.equal(fbPosts.at(-1).body.c,'reveal');
c=last('editMessageText');assert.match(c.body.text,/B1 ✅/);assert.deepEqual(c.body.reply_markup.inline_keyboard[0].map(b=>b.callback_data),['bk:correct','bk:wrong']);
const n=fbPosts.length;await cq(5,'bk:hack');assert.equal(fbPosts.length,n,'noma\'lum buyruq yuborilmasligi kerak');
await msg(6,'/bilim abc');assert.match(last('sendMessage').body.text,/6 ta raqam/);
await msg(7,'/bilim');assert.match(last('sendMessage').body.text,/Avval/);
// --- Jadval
await msg(5,'/jadval 5A');
const sm=calls.filter(x=>x.method==='sendMessage').slice(-2);
assert.match(sm[0].body.text,/07:00/);assert.ok(sm[1].body.text.indexOf('1-dars')<sm[1].body.text.indexOf('2-dars'));assert.match(sm[1].body.text,/Kuch &lt;1&gt;/);assert.match(sm[1].body.text,/https:\/\/x\.uz/);
assert.equal(store.get('sched:5'),'5A');
calls.length=0;await w.scheduled({scheduledTime:Date.UTC(2026,11,20,2,0)},env,ctx);await Promise.all(pend.splice(0));
assert.ok(last('sendMessage')&&last('sendMessage').body.chat_id==='5'&&/5A/.test(last('sendMessage').body.text),'cron eslatma');
await msg(8,'/jadval EMPTY');assert.match(last('sendMessage').body.text,/dars yozilmagan/);
await msg(5,'/jadvalstop');assert.equal(store.has('sched:5'),false);
// --- Buyurtma
await msg(5,'/mavzu Amir Temur');assert.match(last('sendMessage').body.text,/faqat bot egasi/);
await msg(111,'/mavzu Buyuk ipak yo\'li <test>');await msg(111,'/mavzu Xorazmiylar');
await msg(111,'/mavzular');c=last('sendMessage');assert.match(c.body.text,/1\. Buyuk ipak yo'li &lt;test&gt;/);assert.match(c.body.text,/2\. Xorazmiylar/);
await msg(111,'/mavzutoza');assert.equal(store.has('orders'),false);
// --- Qo'lda post
calls.length=0;
await msg(5,'/post salom');assert.match(last('sendMessage').body.text,/faqat bot egasi/);
await msg(111,'/post');assert.match(last('sendMessage').body.text,/Post matnini/);
await msg(111,'Samarqand <b>poytaxt</b> bo\'ldi');
c=last('sendMessage');assert.match(c.body.text,/Samarqand &lt;b&gt;poytaxt/);
const btn=c.body.reply_markup.inline_keyboard.flat().map(b=>b.callback_data);assert.equal(btn.length,3);
assert.ok(!calls.some(x=>x.body&&x.body.chat_id==='@byaziyz'),'kanalga hali chiqmasligi kerak');
const aiBtn=btn.find(x=>x.startsWith('ai:')),okBtn=btn.find(x=>x.startsWith('ok:'));
await hook({callback_query:{id:'q',from:{id:111},data:aiBtn,message:{chat:{id:111},message_id:3}}});
c=last('sendMessage');assert.match(c.body.text,/Yaxshilangan matn/);
const ok2=c.body.reply_markup.inline_keyboard.flat().find(b=>b.callback_data.startsWith('ok:')).callback_data;
await hook({callback_query:{id:'q',from:{id:111},data:ok2,message:{chat:{id:111},message_id:4}}});
c=calls.filter(x=>x.body&&x.body.chat_id==='@byaziyz').at(-1);assert.match(c.body.text,/Yaxshilangan/);assert.ok(!/Ko'rib chiqing/.test(c.body.text));
// rasm
await msg(111,'/post');
await hook({message:{chat:{id:111,type:'private'},from:{id:111},photo:[{file_id:'p1'},{file_id:'p2'}],caption:'Rasm izohi'}});
c=last('sendPhoto');assert.equal(c.body.photo,'p2');
const ok3=c.body.reply_markup.inline_keyboard.flat().find(b=>b.callback_data.startsWith('ok:')).callback_data;
await hook({callback_query:{id:'q',from:{id:111},data:ok3,message:{chat:{id:111},message_id:5}}});
c=calls.filter(x=>x.method==='sendPhoto'&&x.body.chat_id==='@byaziyz').at(-1);assert.equal(c.body.caption,'Rasm izohi');
// egasi oddiy fayl yuborsa xona oqimi buzilmaydi
await hook({message:{chat:{id:111,type:'private'},from:{id:111},document:{file_id:'d',file_name:'a.pdf',file_size:10}}});
assert.match(last('sendMessage').body.text,/yuborildi/);
console.log('extra.test: hammasi o\'tdi');
// /kanal
{const orig=globalThis.fetch;let mode='ok';
globalThis.fetch=async(url,opt)=>{url=String(url);const m=url.match(/\/(\w+)$/);
 if(m&&m[1]==='getChat')return new Response(JSON.stringify(mode==='nochat'?{ok:false,description:'Bad Request: chat not found'}:{ok:true,result:{id:-100,title:'Kanalim',type:'channel'}}));
 if(m&&m[1]==='getMe')return new Response(JSON.stringify({ok:true,result:{id:77}}));
 if(m&&m[1]==='getChatMember')return new Response(JSON.stringify({ok:true,result:mode==='member'?{status:'member'}:{status:'administrator',can_post_messages:true}}));
 return orig(url,opt)};
await msg(111,'/kanal');assert.match(last('sendMessage').body.text,/Hammasi joyida/);
mode='member';await msg(111,'/kanal');assert.match(last('sendMessage').body.text,/Bot admin emas/);
mode='nochat';await msg(111,'/kanal');assert.match(last('sendMessage').body.text,/chat not found/);
await msg(5,'/kanal');assert.match(last('sendMessage').body.text,/faqat bot egasi/);
globalThis.fetch=orig;console.log('kanal test ok');}
