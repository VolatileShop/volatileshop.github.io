let mine={},published=[],unsubscribe,owner,view;
const labels={pending:'Onay bekliyor',approved:'Yayımlandı',rejected:'Yayımlanmadı'};
const id=s=>document.getElementById(s);
const node=(type,text)=>{const el=document.createElement(type);el.textContent=text;return el;};
const valid=r=>Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=5&&typeof r.text==='string';
const unsafe=text=>/[@\r\n]|\d{5}|https?:|www\.|(?:\d\D*){7}|\bVS-/i.test(text);

export function watchMine(user,sdk,db,refresh){
  owner=user;mine={};id('reviewBox')?.close();
  if(!user)return;
  return sdk.onValue(sdk.ref(db,'reviews/'+user.uid),s=>{
    if(owner!==user)return;
    mine=s.val()||{};refresh();
  });
}
export function reviewLabel(order,esc){
  return mine[order]?'<small>★ '+labels[mine[order].state]+'</small>':
    '<button type="button" data-review="'+esc(order)+'">☆ Değerlendir</button>';
}
export function writeReview(order,user,sdk,db){
  if(!user?.emailVerified||order?.status!=='completed'||order.ownerUid!==user.uid||mine[order.id])return;
  const box=document.createElement('dialog');
  box.id='reviewBox';box.setAttribute('aria-labelledby','reviewTitle');
  box.innerHTML='<form><button type="button" aria-label="Kapat">×</button><small>✓ Doğrulanmış alışveriş</small><h2 id="reviewTitle"></h2><fieldset><legend>Oyuna kaç yıldız verirsin?</legend></fieldset><label>Yorumun (isteğe bağlı)<textarea maxlength="400" rows="4" placeholder="Oyun deneyimini paylaş…"></textarea></label><p>Onaydan sonra puanın ve yorumun herkese açık olacak. Kişisel bilgi, bağlantı veya kod yazma. Her sipariş için bir kez gönderebilirsin.</p><output role="status"></output><button type="submit">Değerlendirmeyi gönder</button></form>';
  document.body.append(box);
  box.onclose=()=>box.remove();
  box.querySelector('h2').textContent=order.gameName;
  const form=box.querySelector('form'),stars=form.querySelector('fieldset'),status=form.querySelector('output');
  for(let n=1;n<=5;n++){
    const label=node('label','');
    label.innerHTML='<input type="radio" required name="score" value="'+n+'" aria-label="'+n+' yıldız"><span aria-hidden="true">★</span>';
    stars.append(label);
  }
  form.querySelector('button').onclick=()=>box.close();
  form.onsubmit=async e=>{
    e.preventDefault();
    const text=form.querySelector('textarea').value.trim();
    if(unsafe(text)){status.textContent='Bağlantı, iletişim bilgisi, satır sonu veya kod içermeyen bir yorum yaz.';return;}
    const send=form.querySelector('[type=submit]');
    if(send.disabled||owner!==user)return;
    send.disabled=true;
    try{
      await sdk.set(sdk.ref(db,'reviews/'+user.uid+'/'+order.id),{
        stars:Number(form.elements.score.value),text,gameId:order.gameId,state:'pending',createdAt:sdk.serverTimestamp()
      });
      box.close();
    }catch{send.disabled=false;status.textContent='Gönderilemedi. Sipariş durumunu ve bağlantını kontrol et.';}
  };
  box.showModal();
}

export function receive(data){
  published=Object.values(data||{}).filter(valid).sort((a,b)=>b.at-a.at);
  if(id('reviewList'))details(view);
}
const forGame=g=>published.filter(r=>g.variants.some(v=>v.id===r.gameId));
export function rating(g){
  const rows=forGame(g);
  if(!rows.length)return '';
  const avg=(rows.reduce((sum,r)=>sum+r.stars,0)/rows.length).toFixed(1).replace('.',',');
  return '<span class="reviewScore">★ '+avg+' / 5 · '+rows.length+' değerlendirme</span>';
}
export function details(game){
  view=game;
  const body=document.querySelector('#gameDetails .gdBody');
  if(!body)return;
  const rows=forGame(game),list=id('reviewList')||document.createElement('section');
  list.id='reviewList';
  list.innerHTML='<h3>Oyuncu değerlendirmeleri</h3>'+rating(game);
  if(!rows.length)list.append(node('p','Henüz değerlendirme yok.'));
  list.append(node('p','Tamamlanan siparişini Hesabım → Siparişler bölümünden değerlendirebilirsin.'));
  let shown=0;
  const more=node('button','Daha fazla göster');
  function page(){
    more.remove();
    for(const r of rows.slice(shown,shown+5)){
      const item=node('article','');
      item.append(node('b','★'.repeat(r.stars)+'☆'.repeat(5-r.stars)),node('small','✓ Doğrulanmış alışveriş'),node('p',r.text));
      list.append(item);
    }
    shown+=5;if(shown<rows.length)list.append(more);
  }
  more.onclick=page;page();body.insertBefore(list,body.querySelector('.gdOthers')?.previousElementSibling || null);
}

export function manage(service,user,catalog,toast){
  unsubscribe?.();unsubscribe=null;
  const panel=id('adminReviews');
  panel.replaceChildren();
  if(!service.isLive||!user)return;
  if(!user.emailVerified){panel.textContent='Yorum yönetimi için doğrulanmış yönetici hesabı gerekli.';return;}
  const {sdk,db}=service;
  unsubscribe=sdk.onValue(sdk.ref(db,'reviews'),snap=>{
    const rows=Object.entries(snap.val()||{}).flatMap(([uid,orders])=>
      Object.entries(orders).map(([order,r])=>({uid,order,r}))).filter(x=>valid(x.r));
    rows.sort((a,b)=>Number(b.r.state==='pending')-Number(a.r.state==='pending')||b.r.createdAt-a.r.createdAt);
    panel.textContent=rows.length?'Yayımlamadan önce kişisel bilgi, kod ve bağlantıları kontrol et.':'Henüz değerlendirme yok.';
    for(const {uid,order,r} of rows){
      const game=catalog().find(g=>g.variants.some(v=>v.id===r.gameId));
      const item=node('article','');
      item.append(node('strong',game?.name||'Katalogdan kaldırıldı'),node('b','★'.repeat(r.stars)),node('small',labels[r.state]),node('p',r.text||'Yalnızca puan'));
      for(const state of ['approved','rejected']){
        const approve=state==='approved';
        if(state===r.state||approve&&(!game||unsafe(r.text)))continue;
        const button=node('button',approve?'Yayımla':r.state==='approved'?'Yayından kaldır':'Reddet');
        button.onclick=async()=>{
          item.inert=true;
          try{
            const ref=p=>sdk.ref(db,p);
            const req=(await sdk.get(ref('requests/'+order))).val();
            if(approve&&(req?.ownerUid!==uid||req.status!=='completed'||req.gameId!==r.gameId))throw Error();
            const pid=r.publicId||sdk.push(ref('settings/reviews')).key;
            const path='reviews/'+uid+'/'+order;
            const patch={[path+'/state']:state,[path+'/publicId']:pid};
            patch['settings/reviews/'+pid]=approve?{gameId:r.gameId,text:r.text,stars:r.stars,at:sdk.serverTimestamp()}:null;
            await sdk.update(sdk.ref(db),patch);
            toast(approve?'Değerlendirme yayımlandı.':'Değerlendirme gizlendi.','success');
          }catch{item.inert=false;toast('İşlem tamamlanamadı. Siparişi ve yetkini kontrol et.','error');}
        };
        item.append(button);
      }
      panel.append(item);
    }
  },()=>{panel.textContent='Değerlendirmeler yüklenemedi.';});
}
