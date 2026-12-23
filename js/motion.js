const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const effects=new Set();
const isLite=()=>reduced.matches||document.documentElement.classList.contains('lite4');
function animate(node,frames,options,temporary=false){
  if(isLite()||!node.animate){if(temporary)node.remove();return;}
  const animation=node.animate(frames,options);
  effects.add(animation);
  animation.onfinish=animation.oncancel=()=>{
    effects.delete(animation);
    if(temporary)node.remove();
  };
}
reduced.addEventListener('change',()=>{if(reduced.matches)for(const fx of effects)fx.cancel();});
function overlay(target,style){
  const node=document.createElement('div');
  node.setAttribute('aria-hidden','true');
  node.className='vsEffect';
  Object.assign(node.style,style);
  (target.closest('dialog[open]')||document.body).append(node);
  return node;
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button:not(:disabled)');
  if(!btn||isLite()||!e.isTrusted||btn.closest('#adminModal')||btn.matches('.gdOpen'))return;
  const r=btn.getBoundingClientRect();
  const x=e.detail?e.clientX-r.left:r.width/2,y=e.detail?e.clientY-r.top:r.height/2;
  const wave=overlay(btn,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',
    borderRadius:getComputedStyle(btn).borderRadius,background:'linear-gradient(120deg,#c9fcff77,#fff5)'});
  const circle=size=>'circle('+size+'px at '+x+'px '+y+'px)';
  animate(wave,[{clipPath:circle(0),opacity:.95},{clipPath:circle(Math.hypot(r.width,r.height)),opacity:0}],
    {duration:420,easing:'ease-out'},true);
},true);

export function burst(target,heart=false){
  if(isLite()||!target?.getClientRects().length)return;
  const r=target.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  const count=heart?8:Math.min(32,Math.round(innerWidth/16));
  const colors=heart?['#ff69a4','#ffb6d4','#ef448a']:['#a688ff','#32eaba','#85eaff','#ffcf71','#ff83b8'];
  for(let i=0;i<count;i++){
    const a=Math.PI*(i+.5)/count,dx=Math.cos(a)*(heart?55:Math.min(innerWidth*.43,214))*(.6+Math.random()*.4);
    const dy=Math.sin(a)*(heart?55:95)*(.7+Math.random()*.45)+15;
    const color=colors[i%colors.length];
    const bit=overlay(target,{left:cx+'px',top:cy+'px',color});
    if(heart)bit.textContent='♥';
    else Object.assign(bit.style,{width:'6px',height:'11px',borderRadius:'2px',background:color});
    const spin=heart?25:360;
    animate(bit,[
      {transform:'translate(-50%,-50%) scale(.35)',opacity:0},
      {transform:`translate(${dx*.73}px,${-dy}px) rotate(${spin}deg)`,opacity:1,offset:.4},
      {transform:`translate(${dx}px,${heart?-dy-12:100-dy*.4}px) rotate(${spin*2}deg) scale(.65)`,opacity:0}
    ],{duration:(heart?520:890)+Math.random()*190,easing:'ease-out'},true);
  }
}
export function transitionGrid(node){
  if(!node||isLite())return;
  animate(node,[{opacity:.35,translate:'0 7px'},{opacity:1,translate:'0 0'}],{duration:245,easing:'ease-out'});
}

const seen=new Set();
const reveal=new IntersectionObserver(entries=>{
  let offset=0;
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const card=entry.target;
    reveal.unobserve(card);
    const id=card.dataset.gameId||card.querySelector('[data-details]')?.dataset.details;
    if(!id||seen.has(id))continue;
    seen.add(id);
    animate(card,[{opacity:.15,translate:'0 15px'},{opacity:1,translate:'0 0'}],
      {duration:340,delay:Math.min(offset++,4)*38,easing:'cubic-bezier(.16,.78,.32,1)',fill:'backwards'});
  }
},{rootMargin:'0px 0px 15px'});
export function observeCards(grid){
  if(!grid)return;
  for(const card of grid.children)reveal.observe(card);
  if(grid.dataset.watched)return;
  grid.dataset.watched='true';
  new MutationObserver(records=>{
    for(const record of records){
      for(const card of record.removedNodes)if(card.nodeType===1)reveal.unobserve(card);
      for(const card of record.addedNodes)if(card.nodeType===1)reveal.observe(card);
    }
  }).observe(grid,{childList:true});
}
