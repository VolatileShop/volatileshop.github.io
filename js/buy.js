// Accept canonical ItemSatış listing URLs only. Drop tracking parameters.
export function listing(raw){
  if(typeof raw!=='string'||raw.length>1200||!/^https:\/\/(?:www\.)?itemsatis\.com\//i.test(raw)||/[\\\s]/.test(raw))return '';
  try{
    const url=new URL(raw);
    if(!['www.itemsatis.com','itemsatis.com'].includes(url.hostname)||url.port||url.username||url.password)return '';
    const path=decodeURIComponent(url.pathname);
    if(!/^\/(?:[\p{L}\p{N}_-]+\/)+[\p{L}\p{N}_.-]*\d+(?:\.html)?\/?$/u.test(path)||/%(?:2f|5c)/i.test(url.pathname))return '';
    url.search='';url.hash='';
    return url.href;
  }catch{return '';}
}
const box=document.createElement('dialog');
box.id='buyBox';
box.setAttribute('aria-labelledby','buyTitle');
box.innerHTML=`<form autocomplete="off">
  <button type="button" aria-label="Kapat">×</button>
  <small>VOLATILESHOP　/　İTEMSATIŞ</small>
  <h2 id="buyTitle">Satın Al</h2>
  <div class="buyGame"><img alt="" referrerpolicy="no-referrer"><div><b></b><span></span></div></div>
  <label>İtemSatış kullanıcı adın<input required maxlength="40" autocapitalize="off" spellcheck="false" placeholder="Kullanıcı adını yaz" autocomplete="off"></label>
  <p>Kullanıcı adın ve oyun seçimin satış kontrolü için mağazaya kaydedilir. Ödemeyi yalnızca İtemSatış’ta yap. Şifre veya giriş kodu paylaşma.</p>
  <output role="alert"></output>
  <button type="submit">İtemSatış ilanına git　↗</button>
  <small>www.itemsatis.com</small>
</form>`;
document.body.append(box);
const form=box.querySelector('form'),field=form.querySelector('input'),message=form.querySelector('output');
const submit=form.querySelector('[type=submit]');
form.querySelector('button').onclick=()=>box.close();
let sending=false;
box.onclose=()=>{field.value='';form.onsubmit=null;};
export function checkout(game,current,service,toast){
  if(sending)return toast('Yönlendirme kaydediliyor.','info');
  const url=listing(game?.listingUrl);
  if(!url)return toast('Bu oyunun İtemSatış ilanı henüz hazır değil.','info');
  const img=box.querySelector('img');
  img.onerror=()=>{img.onerror=null;img.src='./assets/logo.jpg';};
  img.src=/^https:\/\//.test(game.imageUrl)?game.imageUrl:'./assets/logo.jpg';
  box.querySelector('b').textContent=game.name;
  box.querySelector('span').textContent=game.category;
  message.textContent='';field.value='';
  const account=service.auth?.currentUser;
  form.onsubmit=async e=>{
    e.preventDefault();
    if(sending)return;
    const username=field.value.trim();
    if(!/^[a-zA-Z0-9ÇĞİÖŞÜçğıöşü_.-]{2,40}$/.test(username)){
      message.textContent='2–40 karakterlik kullanıcı adını yaz. Boşluk veya e-posta adresi kullanma.';return;
    }
    const unchanged=()=>current()?.listingUrl===url&&current()?.name===game.name&&current()?.category===game.category&&account===service.auth?.currentUser;
    if(!unchanged()){message.textContent='İlan veya oturum değişti. Pencereyi kapatıp yeniden dene.';return;}
    if(!navigator.onLine){message.textContent='İnternet bağlantını kontrol et.';return;}
    sending=true;submit.disabled=true;field.readOnly=true;
    message.textContent='Yönlendirme kaydediliyor…';
    try{
      await service.recordVisit(game,username,url);
      if(!box.open)return;
      if(!unchanged()){message.textContent='İlan değişti. Güncel ilanı tekrar aç.';return;}
      box.close();
      location.assign(url);
    }catch{message.textContent='Kayıt yapılamadı. Bağlantını kontrol edip yeniden dene.';}
    finally{sending=false;submit.disabled=false;field.readOnly=false;}
  };
  box.showModal();field.focus();
}
