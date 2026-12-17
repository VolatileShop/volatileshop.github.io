import {metadata,loaded} from './details.js?v=54';
import {upcoming,calendarDetails} from './calendar.js?v=54';
import {info} from './quiz.js?v=54';
import {rating} from './reviews.js?v=54';

const node=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]/gu,'');
const date=s=>/^\d{4}-\d\d(-\d\d)?$/.test(s)?String(s).split('-').reverse().join('.'):s;
function release(g,m){
  const dates=Object.entries(g.dates||{}).filter(([,v])=>v);
  if(dates.length)return dates.map(([p,v])=>p+' · '+date(v)).join('\n');
  return date(g.date||g.month||g.year)||(m.steamDate?'Steam · '+m.steamDate:'');
}
function fields({game:g,soon,calendar}){
  const m=metadata(g),pc=m.pc||{};
  const devices=soon?g.platforms:g.variants.map(v=>v.category);
  const modes=info(g,m.modes?.length?'Steam':'').players;
  const score=node('div');
  if(!soon)score.innerHTML=rating(g);
  return {
    'Platformlar':[...new Set(devices)].sort().join(' · '),
    'Tür':m.genre,'Geliştirici':m.dev,
    'Çıkış tarihi':release(calendar||g,m),
    'Türkçe · Steam':typeof m.tr==='boolean'?(m.tr?'Destekleniyor':'Listelenmiyor'):'',
    'Oyuncu modu':!soon?'Çevrim içi özellikler yok':modes.filter(x=>x!=='tr').map(x=>x==='solo'?'Tek oyunculu':x==='coop'?'Eşli oyun':'Çok oyunculu').join(' · ')+(m.modes?.length?' (Steam)':''),
    'Mağaza puanı':score.textContent||(soon?'Henüz satışta değil':'Henüz puan yok'),
    ...Object.fromEntries(['İşletim sistemi','İşlemci','Bellek','Ekran kartı','Depolama'].map(k=>[k,pc[k]]))
  };
}
export function initCompare(games,openGame,clean,onCalendar){
  const start=document.getElementById('compareStart'),box=node('dialog');
  box.id='compareBox';box.setAttribute('aria-labelledby','compareTitle');
  box.innerHTML='<header><div><small>VOLATILESHOP　/　KARŞILAŞTIR</small><h2 id="compareTitle">Oyunları seç</h2></div><button aria-label="Kapat">×</button></header><div class="cmpTools"><button>Mağaza</button><button>Yakında</button><input type="search" aria-label="Karşılaştırmak için oyun ara" placeholder="Oyun ara…"></div><section class="cmpBody"></section><footer><div aria-live="polite"></div><button class="cmpGo"></button></footer>';
  document.body.append(box);
  const [close,store,up,go]=box.querySelectorAll('button');
  const tools=box.querySelector('.cmpTools'),search=box.querySelector('input'),body=box.querySelector('section');
  const summary=box.querySelector('footer div'),title=box.querySelector('h2');
  let selected=[],soon=false,results=false,items=[],more=30;
  function refresh(){
    const future=upcoming(),dates=new Map(future.map(g=>[norm(g.name),g]));
    items=[...games().map(game=>({game,soon:false,calendar:dates.get(norm(game.name))})),
      ...future.map(game=>({game,soon:true}))];
    const current=new Map(items.map(i=>[i.soon+':'+(i.game.groupId||i.game.id),i]));
    selected=selected.map(i=>current.get(i.soon+':'+(i.game.groupId||i.game.id))).filter(Boolean);
    if(selected.length<2)results=false;
    render();
  }
  function cover(g){
    const img=node('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
    img.onerror=()=>{img.onerror=null;img.src='./assets/hero-bg.jpg';};
    img.src=clean(g.imageUrl||g.image)||'./assets/hero-bg.jpg';
    return img;
  }
  function choose(item){
    if(selected.includes(item))selected=selected.filter(i=>i!==item);
    else if(selected.length<3)selected.push(item);
    render();
  }
  function picker(){
    const q=norm(search.value);
    const matches=items.filter(i=>i.soon===soon&&norm(i.game.name).includes(q));
    const grid=node('div');grid.className='cmpGrid';
    for(const item of matches.slice(0,more)){
      const b=node('button'),active=selected.includes(item);
      b.disabled=!active&&(selected.length===3||selected.some(i=>norm(i.game.name)===norm(item.game.name)));
      b.setAttribute('aria-pressed',active);
      b.append(cover(item.game),node('strong',item.game.name),node('b',active?'✓':'+'));
      b.onclick=()=>{choose(item);body.querySelectorAll('.cmpGrid button')[matches.indexOf(item)]?.focus({preventScroll:true});};
      grid.append(b);
    }
    body.append(grid);
    if(!matches.length)body.append(node('p','Bu bölümde eşleşen oyun bulunamadı.'));
    if(matches.length>more){
      const next=node('button','Daha fazla göster');next.onclick=()=>{more+=30;render();};body.append(next);
    }
  }
  function table(){
    const table=node('table'),head=table.createTHead().insertRow(),rows=table.createTBody();
    const data=selected.map(fields);
    for(const item of selected){
      const th=node('th'),b=node('button');
      th.scope='col';b.append(cover(item.game),node('strong',item.game.name+' ↗'));
      b.onclick=()=>{box.close();if(item.soon)calendarDetails(item.game.id,start,'Tümü');else openGame(item.game.id,start);};
      th.append(b);head.append(th);
    }
    for(const label of Object.keys(data[0])){
      const values=data.map(d=>d[label]||'');
      const different=new Set(values.filter(v=>v&&!String(v).startsWith('Henüz '))).size>1;
      const h=node('th',label==='İşletim sistemi'?'Minimum PC gereksinimleri · '+label:label);
      h.colSpan=data.length;
      if(different)h.append(node('small','◆ Farklı'));
      rows.insertRow().append(h);
      const row=rows.insertRow();
      for(const value of values){
        const td=row.insertCell();td.textContent=value||'Bilinmiyor';
        td.className=value?(different?'cmpDiff':''):'cmpUnknown';
      }
    }
    body.append(table);
  }
  function render(){
    const top=body.scrollTop;
    body.replaceChildren();summary.replaceChildren();
    tools.hidden=results;
    title.textContent=results?'Oyun karşılaştırması':'Oyunları seç';
    store.setAttribute('aria-pressed',!soon);up.setAttribute('aria-pressed',soon);
    go.disabled=selected.length<2;
    go.textContent=results?'Seçimi değiştir':'Karşılaştır ('+selected.length+'/3)';
    if(results){summary.textContent='Detaylar için kapağa dokun.';table();}
    else{
      if(!selected.length)summary.textContent='İki veya üç oyun seç.';
      for(const item of selected){
        const b=node('button','× '+item.game.name);
        b.setAttribute('aria-label',item.game.name+' seçimini kaldır');b.onclick=()=>choose(item);summary.append(b);
      }
      picker();
    }
    body.scrollTop=top;
  }
  function reset(){body.scrollTop=0;more=30;render();}
  start.onclick=async()=>{await loaded;soon=onCalendar();results=false;search.value='';more=30;refresh();box.showModal();body.scrollTop=0;};
  close.onclick=()=>box.close();
  [store,up].forEach((b,i)=>b.onclick=()=>{soon=!!i;search.value='';reset();});
  search.oninput=reset;
  go.onclick=()=>{results=!results;reset();};
  for(const event of ['calendar-update','catalogmedia','trend-orders'])document.addEventListener(event,()=>{if(box.open)refresh();});
}
