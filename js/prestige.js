export const tiers=[
  [1,'Bronz','Kıvılcım','#ffad74'],[5,'Gümüş','Sis','#dbeaff'],
  [10,'Altın','Güneş kuşu','#ffda64'],[20,'Platin','Kutup muhafızı','#5afad5'],
  [35,'Elmas','Buz ejderi','#56cfff'],[50,'Efsane','Anka','#ed90ff']
];
export function prestige(owned){
  const count=owned.reduce((n,g)=>n+g.copies,0),xp=count*100,level=1+Math.floor(xp/250);
  const index=tiers.filter(([min])=>level>=min).length-1;
  return {count,xp,level,index,tier:tiers[index],next:tiers[index+1]};
}
export function rewards({tier,next,xp,index}){
  const cost=next?(next[0]-1)*250-xp:0;
  return `<section class="rankPanel" data-tier="${index}">
    <div><b>◆ ${tier[1]}</b><button type="button" data-card>Oyuncu kartım ↗</button></div>
    <div class="rankRoad">${tiers.map(([min,name],i)=>`<span class="${i<=index?'lit':''}" ${i===index?'aria-current="step"':''}><i>◆</i>${name}<small>Sv. ${min}</small></span>`).join('')}</div>
    <strong>${next?next[1]+' rütbesi ve '+next[2]+' avatarına '+cost+' XP kaldı':'Tüm rütbe ödüllerini açtın!'}</strong>
    ${next?`<progress aria-label="Sonraki rütbe" value="${xp-(tier[0]-1)*250}" max="${(next[0]-tier[0])*250}"></progress>`:''}
  </section>`;
}
let last=0;
export function track(uid,stats){
  if(!uid){
    last=0;
    document.querySelectorAll('.prestigeDialog').forEach(d=>d.close());
    return;
  }
  const storage='vs.level.'+uid;
  try{last=last||Number(localStorage.getItem(storage));localStorage.setItem(storage,String(stats.level));}catch{}
  const celebrate=last&&stats.level>last;
  last=stats.level;
  if(!celebrate)return;
  const box=document.createElement('dialog');
  box.className='prestigeDialog rankUp';box.dataset.tier=stats.index;
  box.setAttribute('aria-label','Seviye atladın');
  box.innerHTML=`<div>✦</div><strong>Seviye atladın!</strong><h2>Seviye ${last}</h2><p>${stats.tier[1]} · ${stats.xp} XP</p><button>Tamam</button>`;
  document.body.append(box);
  box.querySelector('button').onclick=()=>box.close();
  box.showModal();
  const timer=setTimeout(()=>box.close(),4200);
  box.onclose=()=>{clearTimeout(timer);box.remove();};
}
export async function playerCard(owned,portrait){
  const {tier,xp,level}=prestige(owned);
  const box=document.createElement('dialog');
  box.className='prestigeDialog shareCard';
  box.setAttribute('aria-label','Oyuncu kartım');
  box.innerHTML='<canvas width="1200" height="630"></canvas><p>Yalnızca burada görünen kart paylaşılır.</p><button disabled>PNG indir</button> <button hidden>Paylaş</button> <button>Kapat</button>';
  const [download,share,close]=box.querySelectorAll('button');
  const canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d');
  let url;
  close.onclick=()=>box.close();
  box.onclose=()=>{if(url)URL.revokeObjectURL(url);box.remove();};
  document.body.append(box);box.showModal();
  const glow=ctx.createRadialGradient(930,300,10,930,300,840);
  glow.addColorStop(0,tier[3]);glow.addColorStop(.46,'#27244b');glow.addColorStop(1,'#090e22');
  ctx.fillStyle=glow;ctx.fillRect(0,0,1200,630);
  ctx.strokeStyle='#ffffff21';ctx.lineWidth=2;
  for(let i=0;i<14;i++){ctx.beginPath();ctx.arc(920,315,220+i*19,0,Math.PI*2);ctx.stroke();}
  function text(value,size,y,color='#ffffff'){
    ctx.fillStyle=color;ctx.font='bold '+size+'px sans-serif';ctx.fillText(value,75,y,655);
  }
  text('VolatileShop',46,100);text('O Y U N C U   K A R T I',23,160,tier[3]);
  text(tier[1],108,330,tier[3]);text('Seviye '+level+'   /   '+xp+' XP',44,410);
  text(owned.length+' oyun    •    volatileshop.github.io',30,556,'#ccd7ff');
  const img=new Image();img.src=portrait;
  ctx.save();ctx.beginPath();ctx.arc(920,315,202,0,Math.PI*2);ctx.strokeStyle=tier[3];ctx.lineWidth=14;ctx.stroke();ctx.clip();
  try{await img.decode();ctx.drawImage(img,718,113,404,404);}catch{ctx.fillStyle='#151931';ctx.fillRect(710,100,430,430);ctx.fillStyle=tier[3];ctx.font='bold 132px sans-serif';ctx.fillText('VS',820,365);}
  ctx.restore();
  canvas.toBlob(blob=>{
    if(!box.open||!blob)return;
    const name='VolatileShop-'+tier[1]+'.png';
    url=URL.createObjectURL(blob);download.disabled=false;
    download.onclick=()=>{const a=document.createElement('a');a.href=url;a.download=name;a.click();};
    const files=[new File([blob],name,{type:'image/png'})];
    if(navigator.canShare?.({files})){
      share.hidden=false;
      share.onclick=()=>navigator.share({files}).catch(e=>{if(e.name!=='AbortError')box.querySelector('p').textContent='Paylaşım açılamadı. Kartı indirerek paylaşabilirsin.';});
    }
  });
}
