import {metadata,loaded} from './details.js?v=46';
import {preferences} from './member.js?v=46';

const root=document.querySelector('#discover'), rail=document.querySelector('#pickRail');
const tabs=[...root.querySelectorAll('.pickTabs button')];
const [prev,next]=root.querySelectorAll('.pickNav button');
const clear=root.querySelector('#pickClear');
const key=g=>g.groupId||g.id;
let catalog=[],openGame,image,scope,recent=[],mode=0;
const storage=()=>'vs.recent.1.'+scope;
function save(ids){
  recent=ids;
  try{localStorage.setItem(storage(),JSON.stringify(ids));}catch{}
}
export function remember(game){
  if(scope!==preferences().scope)return;
  save([key(game),...recent.filter(id=>id!==key(game))].slice(0,12));
  document.querySelector('#gameDetails').addEventListener('close',render,{once:true});
}
export function discover(games,open,clean){
  catalog=games;openGame=open;image=clean;
  const account=preferences().scope;
  if(scope!==account){
    scope=account;recent=[];mode=0;rail.replaceChildren();
    try{
      const ids=JSON.parse(localStorage.getItem(storage()));
      if(Array.isArray(ids))recent=[...new Set(ids.filter(x=>typeof x==='string'))].slice(0,12);
    }catch{}
  }
  render();
}
function recommendations(games,{saved,owned}){
  const items=games.map(g=>{
    const genre=String(metadata(g).genre||'');
    const tags=genre.toLowerCase().split(/[,/|·&]+/).map(t=>t.trim()).filter(Boolean);
    if(/aksiyon|action/.test(genre.toLowerCase()))tags.push('aksiyon');
    if(/açık dünya|open world/i.test(genre))tags.push('açık dünya');
    const favorite=g.variants.some(v=>saved.has(v.id));
    const library=owned.has(g.name.trim().toLowerCase());
    const index=recent.indexOf(key(g));
    const weight=(favorite?5:0)+(library?4:0)+(index<0?0:3/(1+index*.3));
    return {g,genre,tags,library,favorite,weight,platforms:g.variants.map(v=>v.category)};
  });
  const seeds=items.filter(i=>i.weight);
  return items.filter(i=>!i.library).map(item=>{
    let score=0,best=0,reason=item.genre||item.platforms.join(' · ');
    for(const s of seeds){
      if(s===item)continue;
      const similar=item.tags.some(t=>s.tags.includes(t));
      const platform=item.platforms.find(p=>s.platforms.includes(p));
      const match=s.weight*((similar?6:0)+(platform?1:0));
      score+=match;
      if(match>best){
        best=match;
        const source=s.favorite?'Favorin':s.library?'Kütüphanenden':'İnceledin';
        reason=similar?source+' · '+s.g.name:platform+' · Aynı platform';
      }
    }
    if(item.favorite)reason='♥ Favorilerinde';
    return {g:item.g,reason,score,seen:recent.includes(key(item.g))||item.favorite};
  }).sort((a,b)=>Number(a.seen)-Number(b.seen)||b.score-a.score).slice(0,12);
}
function render(){
  root.hidden=!catalog.length;
  if(root.hidden)return;
  const byId=new Map(catalog.map(g=>[key(g),g]));
  const viewed=recent.map(id=>byId.get(id)).filter(Boolean);
  const list=mode?viewed.map(g=>({g,reason:g.variants.map(v=>v.category).join(' · ')})):recommendations(catalog,preferences());
  clear.hidden=!mode||!recent.length;
  tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(i===mode)));
  const cards=list.map(({g,reason})=>{
    const card=document.createElement('button');
    card.className='pickCard';
    card.innerHTML='<img alt="" loading="lazy" referrerpolicy="no-referrer"><strong></strong><small></small>';
    const img=card.firstChild;
    img.onerror=()=>{img.onerror=null;img.src='./assets/hero-bg.jpg';};
    img.src=image(g.imageUrl)||'./assets/hero-bg.jpg';
    card.children[1].textContent=g.name;
    card.lastChild.textContent=reason;
    card.title=g.name+' · '+reason;
    card.onclick=()=>openGame(g.id,card);
    return card;
  });
  rail.replaceChildren(...cards);
  if(!cards.length)rail.textContent=mode?"Mağazada detayını açtığın oyunlar burada görünecek.":"Mağazadaki tüm oyunlar kütüphanende.";
  requestAnimationFrame(nav);
}
function nav(){
  prev.disabled=rail.scrollLeft<2;
  next.disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2;
  prev.parentElement.hidden=prev.disabled&&next.disabled;
}
tabs.forEach((t,i)=>t.onclick=()=>{
  mode=i;render();rail.scrollLeft=0;
});
clear.onclick=()=>{save([]);mode=0;render();tabs[0].focus();};
[prev,next].forEach((b,i)=>b.onclick=()=>rail.scrollBy({left:(i?1:-1)*rail.clientWidth*.85}));
rail.onscroll=nav;
new ResizeObserver(nav).observe(rail);
loaded.then(render);
