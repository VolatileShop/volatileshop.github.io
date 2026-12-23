import {memberScope} from './member.js?v=63';
import {risingIds} from './trends.js?v=63';
const server='https://volatile-live.volatileshop.workers.dev';
const call=async(path,data={})=>{
 const r=await fetch(server+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error();return r.json();
};
let stats,refresh;
const uuid=()=>crypto.randomUUID();
function visitor(){
 try{return localStorage.vsLiveId|| (localStorage.vsLiveId=uuid())}catch{return uuid()}
}
export function connect(games){
 if(location.hostname!=='volatileshop.github.io')return;
 let last=0;
 async function beat(game){
  if(document.hidden||(!game&&Date.now()-last<45000))return;
  last=Date.now();
  try{stats=await call('/beat',{id:visitor(),game});}catch{stats=null}
  refresh?.();
 }
 beat();setInterval(()=>beat(),60000);
 document.addEventListener('visibilitychange',()=>beat());
 document.addEventListener('club-log',e=>{
  if(e.detail.type==='view'&&games().some(g=>g.id===e.detail.game.id))beat(e.detail.game.id);
 });
}
export function pulse(body,{el,btn,tile,games}){
 const host=el('div');body.append(host);
 refresh=()=>{
  if(!host.isConnected){refresh=null;return}
  const hero=el('div',null,'sHero');
  hero.append(el('small','VOLATILE LIVE　/　SON 2 DAKİKA'),el('h3',stats?stats.online+' etkin tarayıcı':'Canlı sayım bekleniyor'));
  host.replaceChildren(hero,el('h3','Son 24 saatte incelenenler'));
  let n=0;
  for(const row of stats?.games||[]){
   const g=games().find(g=>g.id===row.game);if(!g)continue;
   n++;host.append(tile(g,row.n+' tarayıcı'+(row.recent?' · Son 5 dk içinde '+row.recent:'')));
  }
  if(!n)host.append(el('p','Henüz gösterilecek veri yok.'));
  const rising=risingIds();
  if(rising.length)host.append(el('h3','Haftalık siparişlerde yükselenler'));
  for(const g of games().filter(g=>rising.includes(g.groupId||g.id)))host.append(tile(g,'↗ Yükselişte'));
  host.append(el('p','Yaklaşık sayım. Aynı tarayıcının bir oyuna tekrar bakması tek kayıt sayılır. Etkinlik için rastgele tarayıcı kimliği ve incelenen oyun kullanılır.'));
 };refresh();
}
export function pushOptions(body,{el,btn,toggle},names){
 const msg=el('p'),types=new Set(),choices={sale:'Takip ettiklerim satışa açıldığında',trailer:'Yeni fragmanlar',date:'Çıkış tarihi değişiklikleri',season:'Yeni sezonlar',new:'Yeni ilanlar'};
 body.append(el('h3','Cihaz bildirimleri'));
 if(!('PushManager'in window&&'serviceWorker'in navigator&&'Notification'in window)){
  body.append(el('p','Bildirimler için desteklenen bir tarayıcı kullan. iPhone’da önce Safari’den ana ekrana ekle.'));return;
 }
 let saved;
 try{saved=JSON.parse(localStorage.vsPush4||'null')}catch{}
 const owner=memberScope();
 for(const [id,label] of Object.entries(choices)){
  if((saved?.owner===owner?saved.types:['sale','date']).includes(id))types.add(id);
  body.append(toggle(label,types.has(id),on=>on?types.add(id):types.delete(id)));
 }
 const apply=btn(saved?'Tercihleri güncelle':'Bildirimleri aç',async()=>{
  if(!types.size){msg.textContent='En az bir başlık seç.';return}
  apply.disabled=true;
  try{
   if(await Notification.requestPermission()!=='granted'){msg.textContent='Tarayıcı izni verilmedi.';return}
   const {key}=await call('/key');
   const reg=await navigator.serviceWorker.getRegistration();if(!reg)throw Error();
   const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
   if(owner!==memberScope())return;
   const id=saved?.id||uuid(),list=[...new Set(names())].slice(0,50);
   await call('/on',{id,sub,names:list,types:[...types]});
   saved={id,owner,types:[...types]};localStorage.vsPush4=JSON.stringify(saved);
   msg.textContent='Kaydedildi · '+list.length+' oyun. Bu cihazdaki bildirimler açık.';off.hidden=false;
  }catch{msg.textContent='Kaydedilemedi. Bağlantıyı ve tarayıcı iznini kontrol et.'}finally{apply.disabled=false}
 });
 const off=btn('Bu cihazda kapat',async()=>{
  try{
   const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager.getSubscription();
   if(sub)await sub.unsubscribe();
   if(saved)await call('/off',{id:saved.id});
   localStorage.removeItem('vsPush4');saved=null;off.hidden=true;msg.textContent='Bildirimler kapatıldı.';
  }catch{msg.textContent='Kapatma tamamlanamadı. Tekrar dene.'}
 });off.hidden=!saved;
 body.append(el('p','Açtığında bu tarayıcının aboneliği, seçili başlıklar ve en fazla 50 favori veya takip edilen oyun adı kaydedilir. Liste değişirse tercihlerini güncelle. Oturum kapalıyken de bu cihazda görünür. 180 gün sonra yenile.'),apply,off,msg);
}
export function leaderboard(host,d,{el,btn,save}){
 const result=el('div');
 const choice=btn('Lig yükleniyor…',()=>update(!d.ranked));
 host.append(el('h3','Sezon ligi'),el('p','İsteğe bağlı, anonim cihaz puanları. Sıralama bağımsız olarak doğrulanmaz.'),choice,result);
 async function update(join){
  choice.disabled=true;
  try{
   if(!d.tag){d.tag=uuid();save()}
   const {board}=await call('/pass',{id:d.tag,score:d.xp,month:d.month,join});
   if(join!==undefined){d.ranked=join;save()}
   result.replaceChildren(...board.map((r,i)=>el('p',(i+1)+'　'+(r.mine?'Sen':'Oyuncu '+r.badge)+'　·　'+r.score+' XP')));
   if(!board.length)result.append(el('p','Henüz katılım yok.'));
  }catch{result.textContent='Lig şu anda çevrimdışı.'}
  choice.textContent=d.ranked?'Ligden ayrıl':'Anonim katıl';choice.disabled=false;
 }
 update(d.ranked||undefined);
}
export function eventFans(hero,g,btn){
 const b=btn('Bekleyenler yükleniyor…',()=>load(!mine));let mine;
 hero.append(b);
 async function load(join){
  b.disabled=true;
  try{
   const r=await call('/wait',{id:visitor(),game:g.id,join});
   mine=!!r.mine;b.textContent=r.n+' bekleyen　·　'+(mine?'Listeden çık':'Ben de bekliyorum');b.disabled=false;
  }catch{b.remove()}
 }
 load();
}
