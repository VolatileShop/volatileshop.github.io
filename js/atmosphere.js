const layer=document.getElementById('atmosphere');
const toggle=document.getElementById('atmosphereToggle');
const picture=document.getElementById('siteBackgroundImg');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const small=matchMedia('(max-width: 760px), (pointer: coarse)');
const storage='vs.atmosphere';
let preference, signature, frame, x=0, y=0;
let theme={scene:'orbit'};
try { preference=localStorage.getItem(storage); } catch {}
const enabled=()=>preference ? preference==='on' : !motion.matches && !navigator.connection?.saveData;

function resetDepth(){
  cancelAnimationFrame(frame);
  frame=0;
  layer.style.removeProperty('--dx');
  layer.style.removeProperty('--dy');
  picture.style.removeProperty('translate');
  picture.style.removeProperty('scale');
}
function draw(){
  resetDepth();
  const active=enabled();
  toggle.hidden=false;
  toggle.setAttribute('aria-pressed',String(active));
  toggle.title=active?'Atmosfer efektlerini kapat':'Atmosfer efektlerini aç';
  layer.hidden=!active;
  layer.replaceChildren();
  if(!active)return;
  const scene=theme.scene;
  const [primary,secondary]=window.shopIntro.types[scene];
  const custom=Number.isInteger(theme.hue)&&theme.hue>=0&&theme.hue<360;
  layer.dataset.scene=scene;
  layer.style.setProperty('--a',custom?'hsl('+theme.hue+',95%,64%)':primary);
  layer.style.setProperty('--b',custom?'hsl('+((theme.hue+48)%360)+',92%,73%)':secondary);
  if(motion.matches)return;
  const amount=Math.round((small.matches?17:46)*Math.min(1.6,Math.max(.5,Number(theme.power)||1)));
  const group=document.createDocumentFragment();
  for(let depth=1;depth<=2;depth++){
    const field=document.createElement('div');
    field.style.setProperty('--depth',depth);
    for(let i=depth-1;i<amount;i+=2){
      const dot=document.createElement('i');
      const side=i%3===0?Math.random()*100:i%3===1?Math.random()*19:81+Math.random()*19;
      dot.style.left=side+'%';
      dot.style.top=Math.random()*100+'%';
      dot.style.setProperty('--size',(1+Math.random()*depth*1.7)+'px');
      dot.style.setProperty('--drift',(Math.random()-.5)*130+'px');
      dot.style.animationDelay=-Math.random()*25+'s';
      dot.style.animationDuration=((scene==='race'?1.8:scene==='orbit'?5:9)*(1+Math.random()))+'s';
      field.append(dot);
    }
    group.append(field);
  }
  layer.append(group);
}
export function setAtmosphere(background){
  if(!window.shopIntro?.types)return;
  const opts=background?.intro||{};
  const scene=Object.hasOwn(window.shopIntro.types,opts.scene)?opts.scene:
    window.shopIntro.detect(background?.imageUrl)||'orbit';
  const id=JSON.stringify([scene,opts.hue,opts.power,background?.imageUrl]);
  if(signature===id)return;
  signature=id;
  theme={...opts,scene};
  draw();
}
toggle.onclick=()=>{
  preference=enabled()?'off':'on';
  try{localStorage.setItem(storage,preference);}catch{}
  draw();
};
window.addEventListener('pointermove',event=>{
  if(layer.hidden||small.matches||motion.matches||event.pointerType!=='mouse'||document.hidden)return;
  x=event.clientX/innerWidth-.5;
  y=event.clientY/innerHeight-.5;
  if(frame)return;
  frame=requestAnimationFrame(()=>{
    frame=0;
    layer.style.setProperty('--dx',x*23+'px');
    layer.style.setProperty('--dy',y*18+'px');
    picture.style.scale='1.025';
    picture.style.translate=(-x*12)+'px '+(-y*9)+'px';
  });
},{passive:true});
document.documentElement.addEventListener('pointerleave',resetDepth);
window.addEventListener('blur',resetDepth);
document.addEventListener('visibilitychange',()=>{layer.classList.toggle('sleeping',document.hidden);});
for(const query of [motion,small])query.addEventListener('change',draw);
