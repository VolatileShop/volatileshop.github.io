const day=86400000;
const today=()=>Math.floor(Date.now()/day);
const panel=document.getElementById('insights');
const output=panel.querySelector('article');
const range=panel.querySelector('select');
let views=null,unsubscribe,source,failed=false;
const recent=new Map();
export function recordView(service,game){
  if(!service.isLive||navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
  const now=Date.now();
  if(now-(recent.get(game.id)||0)<60000)return;
  recent.set(game.id,now);
  const sdk=service.sdk;
  sdk.set(sdk.ref(service.db,'views/'+Math.floor((now+(service.offset||0))/day)+'/'+game.id),sdk.increment(1)).catch(()=>recent.delete(game.id));
}
function node(tag,text,cls){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!=null)el.textContent=text;
  return el;
}
function add(map,key,n=1){map.set(key,(map.get(key)||0)+n);}
function ranking(title,map){
  const box=node('section');
  box.append(node('h4',title));
  if(!map.size)box.append(node('small','Bu dönemde henüz kayıt yok.'));
  const rows=[...map].sort((a,b)=>b[1]-a[1]);
  for(const [label,value] of rows.slice(0,10)){
    const row=node('div',null,'vsMetric');
    row.append(node('span',label),node('b',value));
    row.style.setProperty('--fill',100*value/rows[0][1]+'%');
    box.append(row);
  }
  return box;
}
function paint(){
  if(!source||panel.hidden)return;
  const {state,groups}=source;
  if(!state.adminUser)return;
  const count=Number(range.value),last=today(),first=last-count+1;
  const days=Array.from({length:count},(_,i)=>({date:first+i,hits:0,sold:0}));
  const names=new Map(),interest=new Map(),offers=new Map(),sales=new Map(),clicks=new Map();
  for(const g of groups())for(const v of g.variants)names.set(v.id,g.name);
  let total=0,confirmed=0,seen=0;
  for(const d of days){
    for(const [id,n] of Object.entries(views?.[d.date]||{})){
      add(interest,names.get(id)||'Kaldırılmış oyunlar',n);seen+=n;
    }
  }
  for(const r of state.requests){
    const bucket=days[Math.floor(r.createdAt/day)-first];
    if(!bucket||r.source!=='itemsatis')continue;
    const title=names.get(r.gameId)||r.gameName;
    total++;bucket.hits++;
    add(clicks,title);
    add(offers,title+' · '+(r.listingName||r.listingUrl?.split('/').pop()||'İlan'));
    if(r.status==='completed'){confirmed++;bucket.sold++;add(sales,title);}
  }
  const cards=node('div',null,'vsKPIs');
  for(const [label,value] of [['Detay açılışı',views?seen:'—'],['Yönlendirme',total],['Onaylı satış',confirmed],['Bekleyen',total-confirmed],['Dönüşüm',total?'%'+(100*confirmed/total).toLocaleString('tr',{maximumFractionDigits:1}):'—']]){
    const card=node('section');card.append(node('small',label),node('b',value));cards.append(card);
  }
  const chart=node('section');
  chart.append(node('h4','Günlük performans'),node('small','Mor · Yönlendirme     /     Turkuaz · Onaylı satış'));
  const bars=node('div',null,'vsBars'),peak=Math.max(...days.map(d=>d.hits),1);
  const summary=node('p');
  for(const d of days){
    const button=node('button');
    button.type='button';
    const date=new Date(d.date*day).toLocaleDateString('tr',{day:'numeric',month:'long',timeZone:'UTC'});
    button.title=date+' · '+d.hits+' yönlendirme · '+d.sold+' satış';
    button.setAttribute('aria-label',button.title);
    button.onclick=button.onfocus=button.onmouseenter=()=>summary.textContent=button.title;
    for(const n of [d.hits,d.sold]){
      const bar=node('i');bar.style.height=100*n/peak+'%';button.append(bar);
    }
    bars.append(button);
  }
  summary.textContent=bars.lastChild.title;
  chart.append(bars,summary);
  const lists=node('div',null,'vsRanks');
  lists.append(ranking('En çok incelenen oyunlar',interest),ranking('En çok yönlendirilen oyunlar',clicks),ranking('İlan tercihleri',offers),ranking('En çok satılan oyunlar',sales));
  output.replaceChildren(cards,chart,lists);
  if(failed)output.prepend(node('p','Görüntüleme sayaçları alınamadı.'));
  if(!state.requestsInitialized)output.prepend(node('p','Satış kayıtları bekleniyor…'));
}
export function stopInsights(){
  unsubscribe?.();unsubscribe=source=views=null;failed=false;
  output.replaceChildren();panel.hidden=true;
}
export function showInsights(service,state,groups){
  stopInsights();
  if(!state.adminUser)return;
  panel.hidden=false;source={state,groups};
  if(service.isLive){
    const s=service.sdk;
    unsubscribe=s.onValue(s.query(s.ref(service.db,'views'),s.orderByKey(),s.limitToLast(30)),snap=>{
      views=snap.val()||{};paint();
    },()=>{failed=true;paint();});
  }else views={};
  paint();
}
range.onchange=paint;
for(const event of ['trend-orders','store-update'])document.addEventListener(event,paint);
