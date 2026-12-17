import {rank} from './rank.js?v=38';
import {upcoming,calendarDetails,total} from './calendar.js?v=54';

const labels={
  weekly:['Haftanın popülerleri','Son 7 günde verilen ve tamamlanan siparişler'],
  orders:['En çok sipariş edilenler','Tüm zamanların tamamlanan siparişleri'],
  favorites:['Favoriler','Favorilerine ekleyen farklı üye sayısına göre'],
  waiting:['En çok beklenenler','Beklediklerim listesine ekleyen farklı üye sayısına göre'],
  rising:['Yükselişte','Önceki 7 güne göre tamamlanan sipariş sayısındaki artış']
};
const root=document.querySelector('#trends'),tabs=document.querySelector('#trendTabs');
const rail=document.querySelector('#trendRail'),note=document.querySelector('#trendNote');
const nav=root.querySelector('.trendNav');
let snapshot={},active,chosen,visible,games,openGame,clean;
export function receiveTrends(value){snapshot=value||{};}
export function displayTrends(show,catalog,open,image){
  visible=show;games=catalog;openGame=open;clean=image;
  draw();
}
const key=g=>g.groupId||g.id;
for(const [id,[title]] of Object.entries(labels)){
  const b=document.createElement('button');
  b.textContent=title;b.dataset.rank=id;
  b.onclick=()=>{chosen=id;draw();rail.scrollLeft=0;};
  tabs.append(b);
}
[...nav.children].forEach((b,i)=>b.onclick=()=>rail.scrollBy({left:(i?1:-1)*rail.clientWidth*.85}));
function arrows(){
  nav.firstChild.disabled=rail.scrollLeft<2;
  nav.lastChild.disabled=rail.scrollWidth-rail.clientWidth-rail.scrollLeft<2;
}
rail.onscroll=arrows;
new ResizeObserver(arrows).observe(rail);
function draw(){
  root.hidden=!visible;
  if(!visible)return;
  const store=new Map(games().map(g=>[key(g),g]));
  const soon=new Map(snapshot.waiting?.length?upcoming().map(g=>[g.id,g]):[]);
  const list=id=>(Array.isArray(snapshot[id])?snapshot[id]:[]).map(k=>(id==='waiting'?soon:store).get(k)).filter(Boolean);
  const first=Object.keys(labels).find(id=>list(id).length);
  active=chosen||first||'weekly';
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.rank===active));
  const rows=list(active);
  const date=snapshot.updated?new Date(snapshot.updated).toLocaleString('tr-TR',{dateStyle:'short',timeStyle:'short'}):'';
  note.textContent=labels[active][1]+(date?'  ·  Son güncelleme '+date:'');
  rail.replaceChildren();
  if(!rows.length)rail.textContent='Bu listede sıralama için henüz yeterli veri yok.';
  rows.forEach((g,i)=>{
    const b=document.createElement('button');
    b.innerHTML='<b></b><img loading="lazy" alt="" referrerpolicy="no-referrer"><strong></strong>';
    b.firstChild.textContent=i+1;
    const img=b.children[1];
    img.onerror=()=>{img.onerror=null;img.src='./assets/hero-bg.jpg';};
    img.src=clean(g.imageUrl||g.image)||'./assets/hero-bg.jpg';
    b.lastChild.textContent=g.name;b.title=g.name;
    b.onclick=()=>active==='waiting'?calendarDetails(g.id,b,'Tümü'):openGame(g.id,b);
    rail.append(b);
  });
  nav.hidden=rows.length<2;
  requestAnimationFrame(arrows);
}
document.addEventListener('calendar-update',draw);

// Only the signed-in administrator computes rankings. Public data contains IDs only.
export function startTrends(service,state,catalog){
  const {sdk,db}=service;
  let timer,stopped=false,last='',lastTime=0;
  const lists={};
  function schedule(){clearTimeout(timer);timer=setTimeout(publish,800);}
  function publish(){
    if(stopped||!state.adminUser||!state.requestsInitialized||!catalog().length)return;
    const now=Date.now()+(service.offset||0);
    const data=rank(catalog(),state.requests,lists.favorites,lists.watchlist,upcoming(),now);
    if(!lists.favorites)delete data.favorites;
    if(!lists.watchlist||total()==='…')delete data.waiting;
    const signature=JSON.stringify(data);
    if(signature===last&&now-lastTime<3600000)return;
    last=signature;lastTime=now;
    const patch={updated:sdk.serverTimestamp()};
    for(const [name,ids] of Object.entries(data))patch[name]=ids.length?ids:null;
    sdk.update(sdk.ref(db,'settings/trends'),patch).catch(()=>{last='';console.warn('Trendler güncellenemedi.');});
  }
  const off=['favorites','watchlist'].map(name=>sdk.onValue(sdk.ref(db,name),s=>{
    lists[name]=s.val()||{};schedule();
  },()=>{delete lists[name];console.warn('Trend listesi okunamadı.');}));
  const interval=setInterval(schedule,900000);
  const events=['trend-orders','calendar-update'];
  events.forEach(e=>document.addEventListener(e,schedule));
  return ()=>{stopped=true;clearInterval(interval);clearTimeout(timer);off.forEach(f=>f());events.forEach(e=>document.removeEventListener(e,schedule));};
}
export function risingIds(){return Array.isArray(snapshot.rising)?snapshot.rising:[]}
