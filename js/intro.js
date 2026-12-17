(() => {
  const types = {
    coast:['#ff559d','#ffcb78','Tropik gün batımı'],
    frost:['#68b9ff','#b5fff8','Kuzey ışıkları'],
    city:['#ab5aff','#48eaff','Neon şehir'],
    race:['#ff4a36','#ffbc59','Hız tüneli'],
    pitch:['#29db93','#c2ff70','Stadyum'],
    mist:['#db324c','#ff8662','Kızıl sis'],
    orbit:['#9977ff','#43dfff','Yörünge']
  };
  const patterns = {
    coast:/4a35c9a8490c69fe89af|gta|grandtheftauto|tropical|miami/,
    frost:/godofwar|ragnarok|skyrim|witcher|snow|horizonzero|frost/,
    race:/forza|granturismo|needforspeed|racing|formula1/,
    pitch:/fifa|fc2\d|football|soccer|nba2k/,
    mist:/residentevil|silenthill|horror|deadspace|lastofus/,
    city:/cyberpunk|spiderman|watchdogs|batman|neon/,
    orbit:/starfield|starwars|space|destiny/
  };
  function detect(name) {
    const key=String(name).toLowerCase().replace(/[^a-z0-9]/g,'');
    return Object.keys(patterns).find(t=>patterns[t].test(key));
  }
  // Cluster a thumbnail locally. No pixels leave the administrator's browser.
  async function palette(url) {
    const img=new Image();
    img.crossOrigin='anonymous';
    img.src=url;
    await img.decode();
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.drawImage(img,0,0,40,32);
    const bytes=ctx.getImageData(0,0,40,32).data;
    const pixels=[];
    for(let i=0;i<bytes.length;i+=4) if(bytes[i+3]>150) pixels.push([...bytes.slice(i,i+3)]);
    if(!pixels.length) return {};
    let centers=[20,75,135,200,245].map(v=>[v,v,v]);
    let sums;
    for(let step=0;step<7;step++){
      sums=centers.map(()=>[0,0,0,0]);
      for(const p of pixels){
        let best=Infinity,k=0;
        centers.forEach(([r,g,b],j)=>{
          const d=(r-p[0])**2+(g-p[1])**2+(b-p[2])**2;
          if(d<best){best=d;k=j;}
        });
        p.forEach((v,j)=>sums[k][j]+=v);
        sums[k][3]++;
      }
      centers=centers.map((c,i)=>sums[i][3]?c.map((_,j)=>sums[i][j]/sums[i][3]):c);
    }
    const scores=centers.map(c=>Math.max(...c)-Math.min(...c));
    const weights=scores.map((v,i)=>v*Math.sqrt(sums[i][3]));
    const i=weights.indexOf(Math.max(...weights));
    if(scores[i]<17) return {scene:'frost'};
    const [r,g,b]=centers[i],max=Math.max(r,g,b);
    const hue=Math.round(360+60*(max===r?(g-b)/scores[i]:max===g?2+(b-r)/scores[i]:4+(r-g)/scores[i]))%360;
    const scene=hue<14||hue>342?'mist':hue<64?'coast':hue<160?'pitch':hue<212?'frost':hue<268?'orbit':'city';
    return {scene,hue};
  }
  async function analyze(url,name,mode) {
    if(mode!=='auto') return {scene:mode};
    const scene=detect(name)||detect(url);
    if(scene) return {scene};
    return Promise.race([palette(url).catch(()=>({scene:'orbit'})),new Promise(resolve=>setTimeout(()=>resolve({scene:'orbit'}),2500))]);
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let stop=()=>{};
  function play(bg,preview=false){
    stop();
    const opts=bg?.intro || {};
    if((opts.enabled===false&&!preview)||(!preview&&motion.matches)) return;
    const scene=Object.hasOwn(types,opts.scene)?opts.scene:detect(bg?.imageUrl)||'orbit';
    let [a,b]=types[scene];
    if(Number.isInteger(opts.hue)&&opts.hue>=0&&opts.hue<360){
      a='hsl('+opts.hue+',92%,63%)'; b='hsl('+((opts.hue+48)%360)+',94%,74%)';
    }
    const duration=Math.min(3000,Math.max(1200,Number(opts.duration)||2200));
    const root=document.createElement('div');
    root.className='vsIntro';
    root.dataset.scene=scene;
    root.style.setProperty('--accent',a);
    root.style.setProperty('--light',b);
    root.style.setProperty('--time',duration+'ms');
    root.innerHTML='<canvas aria-hidden="true"></canvas><div class="vsMark"><img alt="" src="./assets/logo.jpg"><strong>Volatile<span>Shop</span></strong><i></i><p>Uygun fiyata yüksek oyun deneyimi</p></div><button type="button">Atla &nbsp; ›</button>';
    document.body.append(root);
    let frame,timer;
    function key(e){if(['Escape','Tab','Enter',' '].includes(e.key)) close();}
    function close(){
      cancelAnimationFrame(frame); clearTimeout(timer);root.remove();
      document.removeEventListener('keydown',key,true);
    }
    stop=close;
    root.onclick=close;
    document.addEventListener('keydown',key,true);
    timer=setTimeout(close,duration);
    const canvas=root.firstChild;
    const c=canvas.getContext('2d');
    if(!c)return;
    const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,1.5,1800/Math.max(w,h));
    canvas.width=w*d;canvas.height=h*d;c.scale(d,d);
    const mid=w/2,Y=h*.72,R=Math.min(w*.31,h*.245);
    const count=Math.floor((w<650?45:96)*(Number(opts.power)||1));
    const stars=Array.from({length:count},()=>[Math.random(),Math.random(),Math.random()]);
    const path=(x,y,u,v,color,width=1)=>{
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
    };
    function palm(x,y,size,flip,t){
      c.save();c.translate(x,y);c.scale(size*flip,size);c.fillStyle='#090819';
      c.beginPath();c.moveTo(-.17,1);c.quadraticCurveTo(-.14,.32,0,0);c.quadraticCurveTo(-.09,.34,-.11,1);c.fill();
      c.rotate(.028*Math.sin(t*4));
      for(let j=0;j<9;j++){
        c.save();c.rotate(-2.29+j*.55);
        const len=.38+.12*Math.sin(j*7);
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.1,-len*.7,.02,-len);
        for(let k=12;k>0;k--){
          const f=k/13;
          c.lineTo(-.055*Math.sin(f*Math.PI)+.02*f,-len*f);
          c.lineTo(.017,-len*f+.006);
        }
        c.fill();c.restore();
      }
      c.restore();
    }
    const start=performance.now();
    function render(now){
      const t=motion.matches ? .65:Math.min(1,(now-start)/duration);
      c.fillStyle='#060615';c.fillRect(0,0,w,h);
      const glow=c.createRadialGradient(mid,Y,0,mid,Y,Math.max(w*.68,h*.65));
      glow.addColorStop(0,a);glow.addColorStop(.48,'#221038');glow.addColorStop(1,'#060615');
      c.globalAlpha=.76;c.fillStyle=glow;c.fillRect(0,0,w,h);c.globalAlpha=1;
      if(scene==='coast'||scene==='city'){
        const y=Y-R*(.46+.42*(1-(1-t)**4));
        const sun=c.createLinearGradient(0,y-R,0,y+R);
        sun.addColorStop(0,b);sun.addColorStop(1,a);
        c.save();c.beginPath();c.arc(mid,y,R,0,7);c.clip();c.fillStyle=sun;
        for(let j=0;j<30;j++)c.fillRect(mid-R,y-R+j*R/15,2*R,R/15*Math.min(1.1,1.55-j*.043));
        c.restore();
        c.fillStyle='#090819';c.fillRect(0,Y,w,h);
        for(let j=0;j<64;j++){
          const x=j*w/64,ht=h*(.03+.24*Math.abs(Math.sin(j*23))*Math.abs(x-mid)/mid);
          c.fillStyle='#0e0b25';c.fillRect(x,Y-ht,w/64+1,ht);
          for(let k=5;k<ht;k+=8)if(Math.sin(k+j)>0)path(x+2,Y-k,x+w/80,Y-k,j%2?a:b,.75);
        }
        if(scene==='coast'){
          for(let j=0;j<70;j++){
            const x=mid+Math.sin(j*89+t*2)*R*.9;
            c.globalAlpha=.55*(1-j/70);path(x-R*.27,Y+j*h*.004,x+R*.27,Y+j*h*.004,j%3?a:b,1.4);
          }
          c.globalAlpha=1;
          palm(w*.08,h*.35,h*.55,1,t);palm(w*.91,h*.29,h*.62,-1,t);
        }
      }
      if(['race','pitch','city'].includes(scene)){
        for(let j=-12;j<=12;j++)path(mid+j*w*.017,Y,mid+j*w*.17,h,j%2?a:b,1);
        for(let j=0;j<10;j++){const y=Y+((j+t*5)%10/10)**3*h*.28;path(0,y,w,y,a);}
        if(scene==='pitch')for(const x of [.1,.9]){
          c.fillStyle='#ffffff26';c.beginPath();c.moveTo(w*x,h*.2);c.lineTo(mid-w*.3,Y);c.lineTo(mid+w*.3,Y);c.fill();
          for(let j=-3;j<=3;j++)path(w*x+j*7,h*.2,w*x+j*7,h*.2+9,'white',4);
        }
      }
      if(scene==='frost'||scene==='mist'){
        for(let j=0;j<4;j++){
          c.fillStyle=['#312751','#201a3b','#111027','#070716'][j];c.beginPath();c.moveTo(0,h);
          for(let k=0;k<=80;k++)c.lineTo(w*k/80,h*(.7+j*.08-Math.abs(k-40)*.006+.08*Math.sin(k*.45+j*3)+.025*Math.cos(k*7)));
          c.lineTo(w,h);c.fill();
        }
      }
      if(scene==='orbit'||scene==='frost'||scene==='mist'){
        for(let j=0;j<7;j++){
          c.beginPath();c.ellipse(mid,h*.5,R*(1.4+j*.27),R*.88,.22*Math.sin(t*3+j*.5),0,7);
          c.globalAlpha=.25;c.strokeStyle=j%2?a:b;c.lineWidth=scene==='orbit'?1:8+j*3;c.stroke();
        }
      }
      for(const [x,y,z] of stars){
        c.globalAlpha=.25+z*.64;
        if(scene==='race'){
          const r=((x+t*1.5)%1)**2,dx=Math.cos(y*6.28)*w,dy=Math.sin(y*6.28)*h;
          path(mid+dx*r,h*.5+dy*r,mid+dx*r*1.34,h*.5+dy*r*1.34,z>.5?a:b,2);
        }else{
          c.fillStyle=z>.7?b:'#fff';c.beginPath();c.arc(x*w,((1+y+t*(scene==='frost'?1:-1)*.25*z)%1)*h,.5+z*1.3,0,7);c.fill();
        }
      }
      c.globalAlpha=1;
      if(t<1&&!motion.matches)frame=requestAnimationFrame(render);
    }
    render(start);
  }
  window.shopIntro={play,analyze,types,detect,palette};
  if(motion.matches)return;
  let cached;
  try{cached=JSON.parse(localStorage.getItem('volatileshop_cached_bg_v1'));}catch{}
  let shown=false;
  const fallback=setTimeout(()=>{shown=true;if(cached) play(cached);},cached?600:1300);
  fetch('https://volatileshop-app-default-rtdb.firebaseio.com/settings/background.json',{credentials:'same-origin'})
    .then(r=>r.ok?r.json():Promise.reject()).then(bg=>{
      if(!shown){clearTimeout(fallback);play(bg);}
    }).catch(()=>{});
})();
