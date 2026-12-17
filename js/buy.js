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
  <div id="buyOptions"></div>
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
  const items=offers(game);
  if(!items.length)return toast('Bu oyunun İtemSatış ilanı henüz hazır değil.','info');
  const panel=box.querySelector('#buyOptions');
  panel.replaceChildren();
  const select=document.createElement('select');
  if(items.length>1){
    const label=document.createElement('label');
    label.textContent='İlan seçimi';
    select.required=true;
    select.add(new Option('İlanını seç…',''));
    items.forEach((item,i)=>select.add(new Option(item.name,String(i))));
    label.append(select);
    panel.append(label);
  }else{
    const title=document.createElement('strong');
    title.textContent=items[0].name;
    panel.append(title);
  }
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
    const choice=items.length===1?items[0]:items[select.value];
    if(!choice)return;
    const url=choice.url;
    const unchanged=()=>offers(current()).some(x=>x.index===choice.index&&x.name===choice.name&&x.url===url)&&current()?.name===game.name&&current()?.category===game.category&&account===service.auth?.currentUser;
    if(!unchanged()){message.textContent='İlan veya oturum değişti. Pencereyi kapatıp yeniden dene.';return;}
    if(!navigator.onLine){message.textContent='İnternet bağlantını kontrol et.';return;}
    sending=true;select.disabled=submit.disabled=true;field.readOnly=true;
    message.textContent='Yönlendirme kaydediliyor…';
    try{
      await service.recordVisit(game,username,url,choice);
      if(!box.open)return;
      if(!unchanged()){message.textContent='İlan değişti. Güncel ilanı tekrar aç.';return;}
      box.close();
      location.assign(url);
    }catch{message.textContent='Kayıt yapılamadı. Bağlantını kontrol edip yeniden dene.';}
    finally{sending=false;select.disabled=submit.disabled=false;field.readOnly=false;}
  };
  box.showModal();(items.length>1?select:field).focus();
}

export function offers(game){
  if(game?.listings)return Object.entries(game.listings)
    .map(([index,item])=>({index,name:item?.name,url:listing(item?.url)}))
    .filter(item=>item.url && typeof item.name==='string' && item.name.trim());
  const url=listing(game?.listingUrl);
  return url?[{name:'İtemSatış ilanı',url}]:[];
}

const rows=document.getElementById('linksEditor');
function addRow(item={}){
  const row=document.createElement('div');
  row.innerHTML=`<label>İlan adı<input maxlength="60" placeholder="Örn. Deluxe Edition"></label>
    <div id="buyOptions"></div>
  <label>İtemSatış bağlantısı<input type="url" maxlength="1200" placeholder="https://www.itemsatis.com/…" autocomplete="off"></label>
    <button type="button">Kaldır</button>`;
  const [name,url]=row.querySelectorAll('input');
  name.value=item.name||'';
  url.value=item.url||'';
  row.querySelector('button').onclick=()=>row.remove();
  rows.append(row);
  return name;
}
document.getElementById('addListing').onclick=()=>addRow().focus();
export function editOffers(game){
  rows.replaceChildren();
  const items=offers(game);
  if(items.length)items.forEach(addRow);
  else addRow();
}
export function readOffers(){
  const result=[];
  for(const row of rows.children){
    const [label,link]=row.querySelectorAll('input');
    const name=label.value.trim(),url=listing(link.value.trim());
    if(!name&&!link.value.trim())continue;
    if(!name || result.some(x=>x.name.toLocaleLowerCase('tr')===name.toLocaleLowerCase('tr'))){
      label.focus();throw Error('Her ilan için farklı bir ad yazın.');
    }
    if(!url){link.focus();throw Error('Geçerli bir İtemSatış ilan bağlantısı girin.');}
    result.push({name,url});
  }
  return result;
}
