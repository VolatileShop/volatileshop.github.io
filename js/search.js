import {metadata,loaded} from './details.js?v=51';

const fold=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const themes=[
 ['Futbol',/\b(fc \d\d|fifa|football|soccer|efootball|futbol)\b/],
 ['Korku',/\b(korku|horror|silent hill|resident evil|outlast|dead space)\b/],
 ['Yarış',/\b(racing|yaris|forza|gran turismo|need for speed)\b/],
 ['Aksiyon',/\b(action|aksiyon|god of war|spider man)\b/],
 ['Macera',/\b(adventure|macera|uncharted)\b/],
 ['Açık dünya',/\b(open world|acik dunya|gta|grand theft auto|cyberpunk|elden ring)\b/],
 ['Dövüş',/\b(fighting|dovus|ufc|mortal kombat|tekken)\b/],
 ['Spor',/\b(sports?|spor|fc \d\d|fifa|ufc|nba)\b/],
 ['Rol yapma',/\b(rpg|role playing|rol yapma|elden ring)\b/],
 ['Strateji',/\b(strategy|strateji)\b/],
 ['Simülasyon',/\b(simulation|simulasyon)\b/],
 ['Bulmaca',/\b(puzzle|bulmaca)\b/],
 ['Hayatta kalma',/\b(survival|hayatta kalma)\b/],
 ['Platform',/\b(platformer|platform)\b/],
 ['Nişancı',/\b(shooter|fps|tps|nisanci|call of duty)\b/]
];
// Match one insertion, omission, replacement or adjacent transposition.
function near(a,b){
  if(a.length<4||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false;
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
  return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
const platformNames=new Map([['GEN','Diğer'],['MOBI','Mobil'],['Unknown','Belirtilmedi'],['consoles','Konsol']]);
function describe(game){
  const meta=metadata(game),name=fold(game.name),platforms=game.platforms?[...new Set(game.platforms.map(p=>platformNames.get(p)||p))]:game.variants.map(v=>v.category);
  const genre=fold([game.genre,meta.genre].join(' '));
  const tags=themes.filter(([,re])=>re.test(name+' '+genre)).map(([label])=>label);
  const aliases=[];
  if(platforms.some(p=>p.startsWith('Xbox')))aliases.push('Xbox');
  if(platforms.includes('Steam'))aliases.push('PC');
  if(platforms.some(p=>/^PS[N45]$/.test(p)))aliases.push('PlayStation');
  if(name.includes('call of duty'))aliases.push('cod');
  if(name.startsWith('gta '))aliases.push('grand theft auto');
  if(name.includes('grand theft auto'))aliases.push('gta');
  const words=fold([name,genre,...tags,...platforms,...aliases,meta.dev].join(' ')).split(' ');
  return {game,name,platforms,tags,aliases,words};
}
function score(row,q){
  if(!q)return 1;
  if(row.name===q)return 100;
  if(row.name.startsWith(q))return 90;
  if(row.name.includes(q))return 80;
  if(row.name.replaceAll(' ','').includes(q.replaceAll(' ','')))return 75;
  let rank=65;
  for(const term of q.split(' ')){
    if(row.words.some(w=>w.startsWith(term)))continue;
    if(!row.words.some(w=>near(term,w)))return 0;
    rank=25;
  }
  return rank;
}
export const matchesSearch=(game,query)=>!query||score(describe(game),fold(query))>0;

const key='vs.search.v1';
function historyRows(){
  try{return JSON.parse(localStorage.getItem(key)||'[]').filter(r=>typeof r?.name==='string'&&r.name.length<=150&&Number.isSafeInteger(r.count)).slice(0,30);}
  catch{return [];}
}
function remember(name){
  const rows=historyRows(),count=(rows.find(r=>r.name===name)?.count||0)+1;
  try{localStorage.setItem(key,JSON.stringify([{name,count},...rows.filter(r=>r.name!==name)].slice(0,30)));}catch{}
}
function node(tag,text,cls){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  if(tag==='button')el.type='button';
  return el;
}
export function initSearch(input,games,calendar,openGame,image){
  const host=input.parentElement,box=node('section',null,'vsFind');
  box.hidden=true;box.id='vsFind';
  box.setAttribute('aria-label','Oyun arama sonuçları');
  box.innerHTML=`<header><b>Oyun keşfet</b><button type="button" aria-label="Aramayı kapat">×</button></header>
    <div class="vfControls"><select aria-label="Platform"></select><select aria-label="Oyun türü"></select></div>
    <div class="vfHistory"></div><div class="vfCount" role="status"></div><div class="vfResults"></div>`;
  host.append(box);
  input.setAttribute('aria-controls',box.id);
  input.setAttribute('aria-expanded','false');
  const [platform,genre]=box.querySelectorAll('select');
  const results=box.querySelector('.vfResults'),history=box.querySelector('.vfHistory');
  let catalog=[];
  function close(){
    box.hidden=true;input.setAttribute('aria-expanded','false');
    platform.value=genre.value='';
  }
  function dismiss(){input.focus({preventScroll:true});close();}
  box.querySelector('button').onclick=dismiss;
  function select(row,btn){
    remember(row.game.name);
    const origin=btn.getBoundingClientRect();
    input.focus({preventScroll:true});
    close();
    const anchor={getBoundingClientRect:()=>origin};
    if(row.soon)calendar.calendarDetails(row.game.id,anchor,'Tümü');
    else openGame(row.game.id,anchor);
  }
  function chips(title,names){
    if(!names.length)return;
    history.append(node('small',title));
    for(const name of names){
      const chip=node('button',name);
      chip.onclick=()=>{input.value=name;input.focus();input.dispatchEvent(new Event('input'));};
      history.append(chip);
    }
  }
  function draw(){
    if(box.hidden)return;
    const q=fold(input.value);
    box.scrollTop=0;
    history.replaceChildren();results.replaceChildren();
    if(!q&&!platform.value&&!genre.value){
      const rows=historyRows();
      if(rows.length){
        const clear=node('button','Temizle','vfClear');
        clear.onclick=()=>{try{localStorage.removeItem(key);}catch{}draw();};
        history.append(clear);
        chips('Son aramalar',rows.slice(0,4).map(r=>r.name));
        chips('Bu cihazda sık arananlar',rows.filter(r=>r.count>1).sort((a,b)=>b.count-a.count).slice(0,4).map(r=>r.name));
      }
      const popular=catalog.filter(r=>r.soon&&Number.isFinite(r.game.rank)).sort((a,b)=>a.game.rank-b.game.rank);
      chips('Popüler oyunlar · Yakında',popular.slice(0,4).map(r=>r.game.name));
      chips('Tür keşfet',['Futbol','Korku','Açık dünya','Yarış'].filter(x=>catalog.some(r=>r.tags.includes(x))));
      box.querySelector('.vfCount').textContent='';
      return;
    }
    const hits=catalog.filter(r=>(!platform.value||r.platforms.includes(platform.value)||r.aliases.includes(platform.value))&&(!genre.value||r.tags.includes(genre.value)))
      .map(r=>({r,n:score(r,q)})).filter(x=>x.n).sort((a,b)=>b.n-a.n);
    box.querySelector('.vfCount').textContent=hits.length?hits.length+' sonuç':'Eşleşme bulunamadı. Filtreleri veya yazımı değiştir.';
    for(const soon of [false,true]){
      const group=hits.filter(x=>x.r.soon===soon);
      const section=node('section');
      section.append(node('h3',(soon?'Yakında':'Mağaza')+' · '+group.length));
      if(!group.length)section.append(node('p','Sonuç yok'));
      let start=0;
      function batch(){
        for(const {r,n} of group.slice(start,start+5)){
          const btn=node('button',null,'vfGame'),art=node('img'),copy=node('span');
          art.alt='';art.loading='lazy';art.referrerPolicy='no-referrer';
          art.onerror=()=>{art.onerror=null;art.src='./assets/logo.jpg';};
          art.src=image(soon?r.game.image:r.game.imageUrl)||'./assets/logo.jpg';
          copy.append(node('b',r.game.name),node('small',(n===25?'Yakın eşleşme · ':'')+r.platforms.join(' · ')));
          btn.append(art,copy);btn.onclick=()=>select(r,btn);section.append(btn);
        }
        start+=5;
        if(start<group.length){
          const more=node('button','Daha fazla göster','vfMore');
          more.onclick=()=>{more.remove();batch();section.querySelectorAll('.vfGame')[start-5].focus();};
          section.append(more);
        }
      }
      batch();results.append(section);
    }
  }
  function options(el,title,values){
    const old=el.value;
    el.replaceChildren(new Option(title,''));
    for(const label of [...new Set(values)].sort((a,b)=>a.localeCompare(b,'tr')))el.add(new Option(label,label));
    el.value=old;if(el.selectedIndex<0)el.selectedIndex=0;
  }
  function refresh(){
    if(box.hidden)return;
    catalog=[...games().map(g=>({...describe(g),soon:false})),...calendar.upcoming().map(g=>({...describe(g),soon:true}))];
    options(platform,'Platform',catalog.flatMap(r=>[...r.platforms,...r.aliases.filter(x=>['Xbox','PC','PlayStation'].includes(x))]));
    options(genre,'Oyun türü',catalog.flatMap(r=>r.tags));
    draw();
  }
  function fit(){
    if(box.hidden)return;
    box.style.width=Math.min(690,innerWidth-host.getBoundingClientRect().left-12)+'px';
    if(innerWidth<640)box.style.width='100%';
    const top=document.querySelector('body > header')?.offsetHeight||0;
    if(input.getBoundingClientRect().top>top+80||input.getBoundingClientRect().top<top)
      window.scrollBy({top:input.getBoundingClientRect().top-top-12,behavior:'instant'});
    const viewport=window.visualViewport;
    const bottom=viewport?viewport.height+viewport.offsetTop:innerHeight;
    box.style.maxHeight=Math.max(148,bottom-input.getBoundingClientRect().bottom-20)+'px';
  }
  function open(){
    if(!box.hidden)return;
    box.hidden=false;input.setAttribute('aria-expanded','true');
    refresh();fit();
  }
  input.onfocus=input.onclick=open;
  input.addEventListener('input',()=>{
    if(document.activeElement!==input&&box.hidden)return;
    open();draw();
  });
  platform.onchange=genre.onchange=draw;
  window.visualViewport?.addEventListener('resize',fit);
  window.addEventListener('resize',fit);
  for(const event of ['calendar-update','catalogmedia','store-update'])document.addEventListener(event,refresh);
  loaded.then(refresh);
  document.addEventListener('pointerdown',e=>{if(!host.contains(e.target))close();});
  document.addEventListener('focusin',e=>{if(!host.contains(e.target))close();});
  host.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'&&!box.hidden){e.preventDefault();e.stopPropagation();dismiss();return;}
    if(e.target===input&&['ArrowDown','Enter'].includes(e.key)){open();draw();}
    if(box.hidden)return;
    const buttons=[...box.querySelectorAll('.vfGame,.vfHistory button:not(.vfClear)')];
    if(e.target===input&&e.key==='Enter'&&buttons[0]?.classList.contains('vfGame')){
      e.preventDefault();buttons[0].click();return;
    }
    if(!['ArrowDown','ArrowUp'].includes(e.key)||!buttons.length)return;
    const i=buttons.indexOf(e.target);
    if(i<0&&e.target!==input)return;
    e.preventDefault();
    if(e.key==='ArrowUp'&&i===0)input.focus();
    else buttons[(i<0?e.key==='ArrowDown'?0:buttons.length-1:i+(e.key==='ArrowDown'?1:-1))%buttons.length].focus();
  });
}
