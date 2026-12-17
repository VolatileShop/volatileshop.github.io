// Keep the rotation stable so archived votes always map to the same titles.
const pool=['GTA 6','Silent Hill Town Fall','Control Resonant','Gears of War E-Day','Uncharted Legacy of Thieves Collection','Mortal Kombat 11 Ultimate Edition','Call of Duty Modern Warfare 4','Phantom Blade Zero Deluxe Edition','UFC 6','Rayman Legends Retold','FC 27'];
function pair(day){
  const i=day%pool.length;
  return [pool[i],pool[(i+1+Math.floor(day/pool.length)%5)%pool.length]];
}
export function community({db,mode,day,node,button,box,say,image,art,track,wishes}){
  const sdk=db.sdk,ref=path=>sdk.ref(db.db,path),stops=[];
  const now=day(),user=db.auth?.currentUser;
  let alive=true;
  function verify(){
    if(!user?.emailVerified||user!==db.auth.currentUser){say('Devam etmek için doğrulanmış hesabınla giriş yap.');return false;}
    return true;
  }
  function live(path,fn){
    if(db.isLive)stops.push(sdk.onValue(ref(path),s=>{if(alive)fn(s.val());},()=>say('Sonuçlar yüklenemedi.')));
  }
  async function vote(id,side){
    if(!verify())return;
    try{
      await sdk.update(ref('ballots/'+id),{['private/'+user.uid]:side,['totals/'+side]:sdk.increment(1)});
      if(alive)say('Tercihin kaydedildi. Teşekkürler!');
      return true;
    }catch{if(alive)say('Oy kaydedilemedi. Daha önce oy vermiş olabilirsin.');}
  }
  if(mode===2){
    const id='d'+now,names=pair(now),arena=node('div',null,'clArena'),summary=node('p');
    box.append(node('small','İSTANBUL · HER GECE 00.00’DA YENİLENİR'),arena,summary);
    const cards=names.map((name,i)=>{
      const b=button('',()=>vote(id,i?'b':'a'));
      b.append(image(art(name)),node('b',name),node('strong','Oy ver'),node('progress'));
      arena.append(b);return b;
    });
    function scores(t){
      const a=t?.a||0,b=t?.b||0,total=a+b;
      cards.forEach((card,i)=>{
        const n=i?b:a;
        card.querySelector('strong').textContent=total?'%'+Math.round(100*n/total)+' · '+n+' oy':'Oy ver';
        card.querySelector('progress').value=n/(total||1);
      });
      summary.textContent=total?total+' oy · '+(a===b?'Berabere':names[a>b?0:1]+' önde'):'İlk oyu sen ver.';
    }
    scores();live('ballots/'+id+'/totals',scores);
    if(user?.emailVerified)live('ballots/'+id+'/private/'+user.uid,v=>cards.forEach((c,i)=>{c.disabled=!!v;c.classList.toggle('clChosen',v===(i?'b':'a'));}));
    const more=button('Geçmiş ve şampiyonlar',async()=>{
      more.disabled=true;
      try{
        const results=await Promise.all(Array.from({length:30},async(_,i)=>{
          const d=now-i-1;
          const counts=db.isLive?(await sdk.get(ref('ballots/d'+d+'/totals'))).val():null;
          return {d,counts};
        }));
        if(!alive)return;
        const history=node('div');
        for(const days of [7,30]){
          const totals=new Map();
          for(const {d,counts} of results.slice(0,days)){
            if(!counts)continue;
            pair(d).forEach((name,i)=>totals.set(name,(totals.get(name)||0)+(counts[i?'b':'a']||0)));
          }
          const best=Math.max(0,...totals.values());
          history.append(node('h4','Son '+days+' gün · '+(best?[...totals].filter(x=>x[1]===best).map(x=>x[0]).join(' / ')+' · '+best+' oy':'Henüz sonuç yok')));
        }
        for(const {d,counts} of results){
          if(!counts)continue;
          const [left,right]=pair(d),a=counts.a||0,b=counts.b||0;
          history.append(node('p',new Date(d*86400000).toLocaleDateString('tr',{timeZone:'UTC'})+' · '+left+' '+a+' — '+b+' '+right+' · '+(a===b?'Berabere':'Kazanan '+(a>b?left:right))));
        }
        more.replaceWith(history);
      }catch{more.disabled=false;say('Geçmiş yüklenemedi.');}
    });box.append(more);
  }else{
    const form=node('form',null,'clRow'),input=node('input');
    input.placeholder='İstediğin oyunun adı';input.required=true;input.maxLength=90;input.minLength=2;
    const send=node('button','İstek gönder','clPrimary');
    form.append(input,send);
    box.append(node('p','Günde bir oyun önerebilirsin. Sadece oyun adını yaz. Onaylanan adlar herkese görünür.'),form,node('h3','En çok istenenler'));
    form.onsubmit=async e=>{
      e.preventDefault();
      const name=input.value.trim();
      if(!verify())return;
      if(name.length<2||/https?:|@|[<>]/i.test(name))return say('Sadece oyun adını yaz.');
      if(Object.values(wishes).some(w=>w.name.toLowerCase()===name.toLowerCase()))return say('Bu oyun zaten listede.');
      send.disabled=true;
      try{
        await sdk.set(ref('suggestions/'+day()+'/'+user.uid),name);
        if(alive&&user===db.auth.currentUser){input.value='';if(!track({name},true))say('İstek incelemeye gönderildi.');else say('İstek incelemeye gönderildi. İlan takibi açık.');}
      }catch{if(alive)say('İstek kaydedilemedi. Günlük sınır dolmuş olabilir.');}
      finally{send.disabled=false;}
    };
    const list=node('div',null,'clWishes');box.append(list);
    for(const [id,w] of Object.entries(wishes)){
      if(w.status==='hidden')continue;
      const row=node('section',null,'clItem'),count=node('small','0 oy');
      const btn=button('Destekle',async()=>{if(await vote(id,'yes')&&alive&&user===db.auth.currentUser)track(w,true);});
      row.append(node('b',w.name),count,btn);list.append(row);
      live('ballots/'+id+'/totals',t=>{const n=t?.yes||0;row.style.order=-n;count.textContent=n+' oy';});
      if(w.status!=='open'){btn.textContent='Kapandı';btn.disabled=true;}
      else if(user?.emailVerified)live('ballots/'+id+'/private/'+user.uid,v=>{btn.disabled=!!v;btn.textContent=v?'Destekledin ✓':'Destekle';});
    }
    if(!list.children.length)list.append(node('p','Henüz oylamaya açılan bir oyun yok.'));
  }
  return ()=>{alive=false;stops.forEach(fn=>fn());};
}

export function moderate(db,box,node,button){
  box.replaceChildren();
  if(!db?.isLive){box.textContent='Yönetim için canlı bağlantı gerekiyor.';return ()=>{};}
  const s=db.sdk,ref=p=>s.ref(db.db,p);
  let wishes={},suggestions={};
  function render(){
    box.replaceChildren(node('h3','İnceleme bekleyen oyunlar'));
    function action(text,changes){
      return button(text,async e=>{
        e.currentTarget.disabled=true;
        try{await s.update(ref('/'),changes);}catch{render();box.prepend(node('p','Kaydedilemedi.'));}
      });
    }
    for(const [day,entries] of Object.entries(suggestions))for(const [uid,name] of Object.entries(entries)){
      if(name==='--')continue;
      const row=node('section',null,'clItem'),path='suggestions/'+day+'/'+uid;
      row.append(node('b',name));
      if(!Object.values(wishes).some(w=>w.name.toLowerCase()===name.toLowerCase())){
        const id=s.push(ref('settings/wishes')).key;
        row.append(action('Oylamaya aç',{[path]:'--',['settings/wishes/'+id]:{name,status:'open'}}));
      }
      row.append(action('Reddet',{[path]:'--'}));box.append(row);
    }
    if(box.children.length===1)box.append(node('p','Yeni istek yok.'));
    box.append(node('h3','Yayınlanan istekler'));
    for(const [id,w] of Object.entries(wishes)){
      const row=node('section',null,'clItem'),path='settings/wishes/'+id+'/status';
      row.append(node('b',w.name),action(w.status==='open'?'Oylamayı kapat':'Tekrar aç',{[path]:w.status==='open'?'closed':'open'}));
      if(w.status!=='hidden')row.append(action('Gizle',{[path]:'hidden'}));
      box.append(row);
    }
  }
  const off=[s.onValue(ref('settings/wishes'),v=>{wishes=v.val()||{};render();}),s.onValue(ref('suggestions'),v=>{suggestions=v.val()||{};render();})];
  return ()=>{off.forEach(f=>f());box.replaceChildren();};
}
