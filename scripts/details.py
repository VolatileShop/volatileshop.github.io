"""Update public game metadata only. Curated details stay in details.json."""
import json, re, time, urllib.request, urllib.parse
from pathlib import Path
from bs4 import BeautifulSoup
from feed_http import open_source, read_text
from covers import consoles
from bulletin import bulletin

root='https://volatileshop-app-default-rtdb.firebaseio.com/'
target=Path('data/game-media.json')
last=0

def fetch(url):
    global last
    if 'steampowered.com/' in url:
        time.sleep(max(0,last+1.65-time.monotonic()))
        last=time.monotonic()
    req=urllib.request.Request(url,headers={'User-Agent':'VolatileShopCalendar/1.1 (https://volatileshop.github.io/)'})
    with open_source(req,timeout=10) as r:
        return read_text(r)

def key(s):
    return re.sub(r'[\W_]+','',s.lower().replace('™','').replace('®',''))

def turkish_support(app):
    page=BeautifulSoup(fetch(f'https://store.steampowered.com/app/{app}/?l=english'),'html.parser')
    for row in page.select('table.game_language_options tr'):
        cells=row.select('td')
        if len(cells)==4 and cells[0].get_text(strip=True) in ('Turkish','Türkçe'):
            return [label for cell,label in zip(cells[1:],['Arayüz','Seslendirme','Altyazı'])
                    if '✔' in cell.get_text()]

def steam(name,app,curated):
    if not app:
        rows=json.loads(fetch('https://store.steampowered.com/api/storesearch/?term='+urllib.parse.quote(name,safe='')+'&l=english&cc=us'))['items']
        ids={x['id'] for x in rows if x['type']=='app' and key(x['name'])==key(name)}
        if len(ids)!=1:return {}
        app=ids.pop()
    app=int(app)
    d=json.loads(fetch(f'https://store.steampowered.com/api/appdetails?appids={app}&l=turkish&cc=us'))[str(app)]['data']
    if (not curated and key(d['name'])!=key(name)) or d.get('type')!='game':return {}
    item=dict(steam=app,source=f'https://store.steampowered.com/app/{app}/',platform='PC')
    if "is_free" in d:item["free"]=bool(d["is_free"])
    pc=d.get('pc_requirements')
    if isinstance(pc,dict):
        for keypc in ('minimum','recommended'):
            if pc.get(keypc):item[keypc]=BeautifulSoup(pc[keypc],'html.parser').get_text(' ',strip=True)[:1200]
    if d.get('supported_languages'):item['languages']=BeautifulSoup(d['supported_languages'],'html.parser').get_text(' ',strip=True)[:750]
    release=d.get('release_date') or {}
    if release.get('date'):item['steamDate']=release['date'][:80]
    if d.get('developers'):item['dev']=', '.join(d['developers'][:2])
    categories={c.get('id') for c in d.get('categories',[])}
    item['modes']=[mode for mode,ids in [('solo',{2}),('multi',{1,9,36,37,38,39,47,48,49}),('coop',{9,38,39,48})] if categories & ids]
    if d.get('genres'):item['genre']=' · '.join(g['description'] for g in d['genres'][:2])
    if d.get('supported_languages'):item['tr']=bool(re.search('Türkçe|Turkish',d['supported_languages'],re.I))
    if item.get('tr'):
        try:
            support=turkish_support(app)
            if support:item['turkishSupport']=support
        except Exception as exc:
            print('Language table unavailable',app,type(exc).__name__)
    shots=[s['path_full'] for s in d.get('screenshots',[]) if re.match(r'https://[a-z0-9.-]+\.steamstatic\.com/',s.get('path_full',''))]
    if shots:item['shots']=shots[:12]
    movies=[x for x in d.get('movies',[]) if re.match(r'https://video\.akamai\.steamstatic\.com/',x.get('hls_h264',''))]
    if movies:
        item['trailerIds']=sorted({str(x['id']) for x in movies if str(x.get('id','')).isdigit()})
    for movie in movies:
        if re.search('gameplay|oynanış',movie['name'],re.I):item['gameplay']=movie['hls_h264'];break
    if movies:item['video']=next((x for x in movies if 'launch' in x['name'].lower()),movies[0])['hls_h264']
    desc=BeautifulSoup(d.get('short_description',''),'html.parser').get_text(' ',strip=True)
    if re.search('[ğışİĞŞ]',desc):item['description']=desc[:480]
    req=d.get('pc_requirements') or {}
    pc={}
    for li in BeautifulSoup(req.get('minimum',''),'html.parser').select('li'):
        label,_,value=li.get_text(' ',strip=True).partition(':')
        label=label.strip().lower()
        for out,opts in [('İşletim sistemi',['os','işletim sistemi','i̇şletim sistemi']),('İşlemci',['processor','işlemci','i̇şlemci']),('Bellek',['memory','bellek']),('Ekran kartı',['graphics','ekran kartı']),('Depolama',['storage','depolama'])]:
            if label in opts and value.strip():pc[out]=value.strip()[:250]
    if pc:item['pc']=pc
    return item

def console(row,page):
    if not page:
        consoles(row,fetch,key)
        page=row.get('artPage')
    if not page or not page.startswith(('https://www.playstation.com/en-us/games/','https://www.nintendo.com/us/store/products/')):return {}
    item=dict(source=page,platform='Nintendo' if 'nintendo.com' in page else 'PlayStation')
    s=fetch(page)
    if item['platform']=='Nintendo':
        shots=re.findall(r'"@type":"ImageObject","name":"[^"]+ gallery item [1-9]\d*","description":"[^"]*","contentUrl":"(https://assets.nintendo.com/image/upload/[^"]+)"',s)
        if shots:item['shots']=list(dict.fromkeys(shots))[:6]
        return item
    shots=re.findall('"role":"SCREENSHOT","type":"IMAGE","url":"(https://image.api.playstation.com/[^"]+)',s)
    movie=re.search('"type":"VIDEO","url":"(https://vulcan.dl.playstation.net/[^"]+mp4)',s)
    if shots:item['shots']=list(dict.fromkeys(shots))[:6]
    if movie:item['video']=movie[1]
    return item

def main():
    old=json.loads(target.read_text())['games'] if target.exists() else {}
    curated=json.loads(Path('data/details.json').read_text())
    rows={}
    for path in ('games','settings/calendar/manual'):
        records=json.loads(fetch(root+path+'.json')) or {}
        for g in records.values():
            name=g['name']
            platforms=g.get('platforms') or (['PS5','PS4'] if g.get('category')=='PSN' else [g.get('category','PC')])
            rows.setdefault(name,dict(name=name,platforms=[]))['platforms'].extend(platforms)
    store=set(rows)
    for g in sorted(json.loads(Path('data/releases.json').read_text())['games'],key=lambda g:g.get('rank',99999)):
        rows[g['name']]=g
    results={n:old[n] for n in rows if n in old}
    failures=0
    for name,g in rows.items():
        prev=old.get(name,{})
        fixed=curated.get(name,{}).get('source','')
        match=re.search(r'/app/(\d+)',fixed)
        app=match[1] if match else g.get('steam') or prev.get('steam')
        page=g.get('artPage') or (fixed if not match else None)
        try:
            item={}
            if app or (name in store and not page):
                item=steam(name,app,bool(match))
            if not item and (page or name in store):
                item=console(g,page)
            if item:
                results[name]={**(prev if prev.get('source')==item['source'] else {}),**item}
        except Exception as err:
            failures+=1
            print(type(err).__name__,str(err)[:65])
    print('Games, enriched, errors:',len(rows),len(results),failures)
    if not results:raise ValueError('No data')
    target.write_text(json.dumps(dict(updated=int(time.time()),games=results,bulletin=bulletin(results,fetch)),ensure_ascii=False))

if __name__=='__main__':main()
