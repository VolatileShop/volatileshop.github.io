(()=>{
  const trigger=document.getElementById('installApp');
  const standalone=matchMedia('(display-mode: standalone)');
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const mobile=ios||/Android|Mobile/i.test(navigator.userAgent)||navigator.userAgentData?.mobile;
  const modal=document.createElement('dialog');
  modal.id='appSetup';modal.setAttribute('aria-labelledby','appHeading');
  modal.innerHTML=`<button aria-label="Kapat">×</button><img src="/assets/app/icon-192.png" alt="" width="80" height="80">
    <small>VOLATILESHOP</small><h2 id="appHeading">Mağazan bir dokunuş uzağında</h2>
    <p>Ücretsiz kur. Oyunları kendi penceresinde keşfet ve güncellemeleri otomatik al.</p>
    <ol></ol><button hidden>Uygulamayı yükle</button><p>Mağaza için internet gerekir. İlk açılışta tekrar giriş yapman gerekebilir.</p>`;
  document.body.append(modal);
  const [close,install]=modal.querySelectorAll('button'),steps=modal.querySelector('ol');
  if(!mobile){
    const qr=document.createElement('div');
    qr.className='phoneQR';
    qr.innerHTML='<img src="/assets/app/mobile-qr.png" alt="Telefonda VolatileShop kurulumunu açan QR kodu"><strong>Telefonunla okut</strong><p>Kameranı QR koduna tut ve bağlantıyı aç.</p>';
    steps.before(qr);
    install.textContent='Bu bilgisayara yükle';
  }
  let prompt,installed=false;
  function sync(){
    trigger.hidden=installed||standalone.matches||!!navigator.standalone||!window.isSecureContext;
    install.hidden=!prompt;
    steps.hidden=!!prompt;
    const lines=ios?['Siteyi Safari’de açıp Paylaş simgesine dokun.','Ana Ekrana Ekle’yi seç. Sunuluyorsa Web Uygulaması Olarak Aç’ı etkinleştir.','Ekle’ye dokun.']:
      /Android/.test(navigator.userAgent)?['Chrome’da sağ üstteki ⋮ menüsünü aç.','Ana ekrana ekle → Yükle seçeneğini kullan.']:
      ['Chrome veya Edge’de adres çubuğundaki yükleme simgesini ya da tarayıcı menüsünü aç.','Uygulama olarak yükle seçeneğini seç. Mac’te Safari’nin Dosya → Dock’a Ekle seçeneğini de kullanabilirsin.'];
    steps.replaceChildren(...lines.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;sync();});
  window.addEventListener('appinstalled',()=>{installed=true;prompt=null;modal.close();sync();});
  standalone.addEventListener?.('change',sync);
  trigger.onclick=()=>{
    if(mobile&&prompt)requestInstall();
    else modal.showModal();
  };
  close.onclick=()=>modal.close();
  async function requestInstall(){
    const event=prompt;
    if(!event)return;
    prompt=null;
    try{
      await event.prompt();
      if((await event.userChoice).outcome==='accepted')modal.close();
    }catch{if(!modal.open)modal.showModal();}
    sync();
  }
  install.onclick=requestInstall;
  sync();
  if(mobile&&!trigger.hidden&&new URLSearchParams(location.search).get('install')==='1'){
    modal.showModal();
    const url=new URL(location.href);url.searchParams.delete('install');
    history.replaceState(history.state,'',url);
  }
  if(!('serviceWorker' in navigator)||!window.isSecureContext)return;
  const banner=document.createElement('aside');
  banner.id='appUpdate';banner.hidden=true;banner.setAttribute('role','status');
  banner.innerHTML='<strong>Yeni sürüm hazır</strong><p></p><div><button>Şimdi güncelle</button><button>Daha sonra</button></div>';
  document.body.append(banner);
  const [apply,later]=banner.querySelectorAll('button');
  const busy=()=>!!document.querySelector('dialog[open],#requestModal:not(.hidden),#adminModal:not(.hidden)');
  const current=document.querySelector('.releaseMeta b')?.textContent.trim();
  let ignored='',latest='',checking=false,lastCheck=0;
  function show(){
    banner.hidden=!latest||latest===ignored||busy()||!navigator.onLine;
  }
  apply.onclick=()=>{if(!busy()&&navigator.onLine)location.reload();};
  later.onclick=()=>{ignored=latest;show();};
  const observer=new MutationObserver(show);
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  for(const el of document.querySelectorAll('#requestModal,#adminModal'))observer.observe(el,{attributes:true,attributeFilter:['class']});
  function newer(version){
    if(!/^v\d+\.\d+\.\d+$/.test(version)||!current)return false;
    const old=current.slice(1).split('.').map(Number);
    for(const [i,n] of version.slice(1).split('.').map(Number).entries())if(n!==old[i])return n>old[i];
    return false;
  }
  async function check(force=false){
    if(checking||document.hidden||!navigator.onLine||(!force&&Date.now()-lastCheck<60000))return;
    checking=true;lastCheck=Date.now();
    try{
      const response=await fetch('/index.html',{cache:'no-store',credentials:'omit',redirect:'error'});
      if(!response.ok)return;
      const html=await response.text();
      const version=html.match(/class="releaseMeta">\s*<b>(v[\d.]+)<\/b>/)?.[1];
      if(!newer(version)||version===latest)return;
      // Warm only same-origin public entry files. Never execute a new build in an open session.
      const urls=Array.from(html.matchAll(/(?:src|href)="(\.?(?:\/js|\/css)\/[\w.-]+\.(?:css|js)\?v=\d+)"/g),m=>m[1]);
      await Promise.allSettled(urls.map(url=>fetch(url,{cache:'reload',credentials:'omit',redirect:'error',signal:AbortSignal.timeout?.(12000)})));
      latest=version;
      banner.querySelector('p').textContent='VolatileShop '+version+' yayımlandı. İstersen sonraki açılışta güncelle.';
      show();
    }catch{}finally{checking=false;}
  }
  navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{});
  document.addEventListener('visibilitychange',()=>check());
  window.addEventListener('online',()=>{show();check(true);});
  window.addEventListener('offline',show);
  window.addEventListener('pageshow',e=>{if(e.persisted)check(true);});
  setInterval(()=>check(),300000);
})();
