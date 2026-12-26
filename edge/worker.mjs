import {DurableObject} from 'cloudflare:workers';
import {buildPushPayload} from '@block65/webcrypto-web-push';
const origins=new Set(['https://volatileshop.online','https://volatileshop.github.io']);
const origin='https://volatileshop.online';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Access-Control-Max-Age':'86400','Cache-Control':'no-store'};
const room=env=>env.ROOM.getByName('store');
export default {
 async fetch(req,env){
  if(!origins.has(req.headers.get('Origin')))return new Response('VolatileShop',{status:403,headers:{...headers,'Access-Control-Allow-Origin':req.headers.get('Origin')}});
  if(req.method==='OPTIONS')return new Response(null,{headers});
  if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json'||!(Number(req.headers.get('Content-Length'))>0&&Number(req.headers.get('Content-Length'))<=13000))return new Response(null,{status:400,headers});
  try{
   const path=new URL(req.url).pathname;
   if(!['/beat','/wait','/key','/pass','/on','/off','/notify'].includes(path))return new Response(null,{status:404,headers});
   const key=req.headers.get('CF-Connecting-IP');
   if(!key)return new Response(null,{status:400,headers});
   const subscription=path==='/on'||path==='/off';
   if(!(await env.API_LIMIT.limit({key})).success ||
      (subscription && !(await env.SUB_LIMIT.limit({key})).success)){
     return new Response(null,{status:429,headers:{...headers,'Retry-After':'60'}});
   }
   const data=await req.json();
   const result=await room(env).request(path,data);
   return Response.json(result,{headers,status:result?200:400});
  }catch{return new Response(null,{status:503,headers})}
 },
 scheduled(_,env,ctx){ctx.waitUntil(room(env).refresh())}
};
const b64=a=>btoa(String.fromCharCode(...a)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const id=v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v);
const esc=v=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const validPush=s=>{
 try{
  const u=new URL(s.endpoint);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
   /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/.test(u.hostname)
   &&s.endpoint.length<1800&&/^[\w-]{87}$/.test(s.keys.p256dh)&&/^[\w-]{22}$/.test(s.keys.auth);
 }catch{return false}
};
export class Room extends DurableObject{
 constructor(ctx,env){
  super(ctx,env);this.sql=ctx.storage.sql;this.env=env;
  this.sql.exec('CREATE TABLE IF NOT EXISTS active(id TEXT PRIMARY KEY, t INTEGER)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS views(id TEXT,game TEXT,t INTEGER,PRIMARY KEY(id,game))');
  this.sql.exec('CREATE TABLE IF NOT EXISTS subs(id TEXT PRIMARY KEY,sub TEXT,t INTEGER)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS season(id TEXT PRIMARY KEY, badge TEXT, score INTEGER, month TEXT)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS waiting(id TEXT,game TEXT,t INTEGER,PRIMARY KEY(id,game))');
  this.sql.exec('CREATE TABLE IF NOT EXISTS notifylog(t INTEGER)');
  ctx.blockConcurrencyWhile(async()=>{
   this.vapid=await ctx.storage.get('keys');
   if(!this.vapid){
    const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
    this.vapid={subject:origin+'/',publicKey:b64(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey))),privateKey:(await crypto.subtle.exportKey('jwk',pair.privateKey)).d};
    await ctx.storage.put('keys',this.vapid);
   }
  });
 }
 async request(path,b){
  const now=Date.now(),q=(sql,...args)=>this.sql.exec(sql,...args);
  if(path==='/key')return {key:this.vapid.publicKey};
  if(path==='/notify')return this.notify(b);
  if(!id(b.id))return null;
  const month=new Date(now+10800000).toISOString().slice(0,7);
  if(path==='/pass'){
   if(b.join===false)q('DELETE FROM season WHERE id=?',b.id);
   if(b.join===true&&Number.isInteger(b.score)&&b.score>=0&&b.score<=4500&&b.month===month){
    q('INSERT OR REPLACE INTO season VALUES (?,?,?,?)',b.id,crypto.randomUUID().slice(0,6),b.score,month);
   }
   return {board:q('SELECT badge,score,id=? mine FROM season WHERE month=? ORDER BY score DESC LIMIT 10',b.id,month).toArray()};
  }
  if(path==='/wait'&&typeof b.game==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(b.game)){
   if(b.join===true)q('INSERT OR REPLACE INTO waiting VALUES (?,?,?)',b.id,b.game,now);
   if(b.join===false)q('DELETE FROM waiting WHERE id=? AND game=?',b.id,b.game);
   return q('SELECT count(*) n,coalesce(max(id=?),0) mine FROM waiting WHERE game=?',b.id,b.game).one();
  }
  if(path==='/beat'){
   q('INSERT OR REPLACE INTO active VALUES (?,?)',b.id,now);
   if(typeof b.game==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(b.game))q('INSERT OR REPLACE INTO views VALUES (?,?,?)',b.id,b.game,now);
   return {online:q('SELECT count(*) n FROM active WHERE t>?',now-120000).one().n,
    games:q('SELECT game,count(*) n,sum(t>?) recent FROM views WHERE t>? GROUP BY game ORDER BY n DESC LIMIT 25',now-300000,now-86400000).toArray()};
  }
  if(path==='/off'){q('DELETE FROM subs WHERE id=?',b.id);return {ok:true}}
  if(path!=='/on'||!validPush(b.sub)||!Array.isArray(b.names)||!Array.isArray(b.types))return null;
  const names=b.names.filter(n=>typeof n==='string'&&n.length<=150).slice(0,50);
  const types=b.types.filter(t=>['date','sale','trailer','season','new'].includes(t));
  q('INSERT OR REPLACE INTO subs VALUES (?,?,?)',b.id,JSON.stringify({sub:b.sub,names,types}),now);
  return {ok:true};
 }
 // Yeni talep / kod bildirimini Telegram'a iletir. Token worker sirlarinda tutulur.
 async notify(b){
  const now=Date.now(),q=(sql,...a)=>this.sql.exec(sql,...a);
  if(q('SELECT count(*) n FROM notifylog WHERE t>?',now-600000).one().n>=12)return {ok:false,limit:true};
  const s=v=>typeof v==='string'?v.trim().slice(0,200):'';
  const kind=b.kind,game=s(b.game),user=s(b.user);
  if(!game||!user)return null;
  let text;
  if(kind==='request'){
   const cat=s(b.cat).slice(0,40),code=s(b.key),status=b.status==='awaiting_code'?'Kod / gönderim yöntemi bekleniyor':'Onay bekliyor';
   if(!cat||!/^[A-Za-z0-9_-]{4,64}$/.test(code))return null;
   text=`🛎️ <b>Yeni Talep</b>\n🎮 Oyun: <b>${esc(game)}</b> (${esc(cat)})\n👤 İtemSatış: <b>${esc(user)}</b>\n🔑 Key: <code>${esc(code)}</code>\n📦 Durum: ${status}`;
  }else if(kind==='code'||kind==='method'){
   const v=s(b.value);
   if(v.length<2)return null;
   const label=kind==='method'?'Gönderim Yöntemi':'6 Haneli PSN Kodu';
   text=`${kind==='method'?'📨':'📩'} <b>${label} Geldi</b>\n👤 <b>${esc(user)}</b> — ${esc(game)}\n${kind==='method'?'📨':'📩'} ${label}: <b>${esc(v)}</b>`;
  }else return null;
  q('INSERT INTO notifylog VALUES (?)',now);
  const token=this.env?.TG_TOKEN,chat=this.env?.TG_CHAT;
  if(!token||!chat)return {ok:false};
  try{
   const r=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({chat_id:chat,text,parse_mode:'HTML',disable_web_page_preview:true})});
   return {ok:r.ok};
  }catch{return {ok:false}}
 }
 async refresh(){
  const now=Date.now(),q=(s,...a)=>this.sql.exec(s,...a);
  q('DELETE FROM season WHERE month<>?',new Date(now+10800000).toISOString().slice(0,7));
  q('DELETE FROM waiting WHERE t<?',now-365*86400000);
  q('DELETE FROM active WHERE t<?',now-120000);q('DELETE FROM views WHERE t<?',now-86400000);
  q('DELETE FROM subs WHERE t<?',now-180*86400000);
  q('DELETE FROM notifylog WHERE t<?',now-3600000);
  async function read(url){const r=await fetch(url);if(!r.ok)throw Error('source');return r.json()}
  const [catalog,releases,media]=await Promise.all(['https://volatileshop-app-default-rtdb.firebaseio.com/games.json',origin+'/data/releases.json',origin+'/data/game-media.json'].map(read));
  if(!catalog||!releases.games?.length||!media.games)throw Error('snapshot');
  const snapshot={month:new Date(now+10800000).toISOString().slice(0,7),sale:[],date:{},trailer:{}};
  for(const g of Object.values(catalog))if(g.listingUrl||Object.values(g.listings||{}).some(l=>l.url))snapshot.sale.push(g.name);
  for(const g of releases.games)if(g.date)snapshot.date[g.name]=g.date;
  for(const [name,g] of Object.entries(media.games))if(g.trailerIds?.length)snapshot.trailer[name]=g.trailerIds.join(',');
  const last=await this.ctx.storage.get('last');
  await this.ctx.storage.put('last',snapshot);
  if(!last)return;
  const fresh=snapshot.sale.filter(n=>!last.sale.includes(n));
  for(const {id,sub} of q('SELECT id,sub FROM subs').toArray()){
   const {names,types,sub:s}=JSON.parse(sub);
   const changes=[];
   for(const n of names){
    if(types.includes('sale')&&fresh.includes(n))changes.push(n+' satışta');
    if(types.includes('date')&&snapshot.date[n]&&last.date[n]!==snapshot.date[n])changes.push(n+' · '+snapshot.date[n]);
    if(types.includes('trailer')&&snapshot.trailer[n]&&last.trailer[n]!==snapshot.trailer[n])changes.push(n+' · Yeni fragman');
   }
   if(types.includes('season')&&last.month!==snapshot.month)changes.push('Yeni Volatile Pass sezonu başladı');
   if(types.includes('new')&&fresh.some(n=>!names.includes(n)))changes.push('Mağazada yeni oyunlar var');
   if(!changes.length)continue;
   try{
    const payload=await buildPushPayload({data:changes.join(' • ').slice(0,190),options:{ttl:21600}},s,this.vapid);
    const r=await fetch(s.endpoint,{...payload,redirect:'error'});
    if([404,410].includes(r.status))q('DELETE FROM subs WHERE id=?',id);
   }catch{}
  }
 }
}
