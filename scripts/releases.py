from covers import queue, check, consoles
"""Collect factual release metadata. No store descriptions, user data or API keys."""
import datetime as dt, hashlib, json, re, time, urllib.request, urllib.parse
from pathlib import Path
from zoneinfo import ZoneInfo
from bs4 import BeautifulSoup
from feed_http import open_source, read_text

now = dt.datetime.now(ZoneInfo('Europe/Istanbul'))
today = now.date()
file = Path('data/releases.json')
previous = json.loads(file.read_text()) if file.exists() else {}
old = previous.get('games', [])
platforms = dict(WIN='PC', OSX='Mac', MAC='Mac', LIN='Linux', NS='Switch', NS2='Switch 2',
                 PS5='PS5', PS4='PS4', XBO='Xbox One', DROID='Android', IOS='iOS')
platforms['XBX/S'] = 'Xbox Series'
genres = dict(action='Aksiyon', adventure='Macera', platformer='Platform', puzzle='Bulmaca',
              racing='Yarış', sports='Spor', strategy='Strateji', survival='Hayatta kalma',
              horror='Korku', shooter='Nişancı', fighting='Dövüş', simulation='Simülasyon',
              rhythm='Ritim', stealth='Gizlilik', sandbox='Açık dünya', tactical='Taktik')
genres.update({'visual novel':'Görsel roman','role-playing':'Rol yapma','real-time':'Gerçek zamanlı'})

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent':'VolatileShopCalendar/1.0 (https://github.com/VolatileShop/volatileshop.github.io)'})
    with open_source(req,timeout=10) as resp:
        return read_text(resp)

def key(name):
    return re.sub(r'[\W_]+','',name.casefold().replace('™','').replace('®',''))

def rows(table):
    carry = {}
    for row in table.select('tr'):
        line = {i:v for i,(v,n) in carry.items()}
        carry = {i:(v,n-1) for i,(v,n) in carry.items() if n>1}
        i=0
        for c in row.find_all(['td','th'],recursive=False):
            while i in line: i+=1
            for _ in range(int(c.get('colspan',1))):
                line[i]=c
                if int(c.get('rowspan',1))>1: carry[i]=(c,int(c['rowspan'])-1)
                i+=1
        yield [line[i] for i in sorted(line)]

def text(cell):
    return re.sub(r'\s+',' ',cell.get_text(' ',strip=True)).strip()

def records(year):
    url=f'https://en.wikipedia.org/wiki/List_of_video_games_released_in_{year}'
    soup=BeautifulSoup(fetch(url),'html.parser')
    for table in soup.select('table.wikitable'):
        it=rows(table)
        head=[text(c) for c in next(it,[])]
        if not {'Title','Platform(s)','Genre(s)'}.issubset(head): continue
        if not any('date' in h.lower() for h in head[:2]): continue
        for cells in it:
            if len(cells)<6: continue
            row=dict(zip(head,cells))
            if 'Genre(s)' not in row: continue
            name=re.sub(r' \[ [a-z]+ \]','',text(row['Title'])).replace(' :',':')
            if not key(name) or re.search(r'\((JP|NA|EU|AS|KR|AU)\)',name): continue
            name=re.sub(r'\s*\(WW\)','',name)
            plat=[platforms.get(p.strip().upper(),p.strip()) for p in text(row['Platform(s)']).replace('PS5 XBX/S','PS5, XBX/S').split(',')]
            genre=text(row['Genre(s)'])
            for a,b in genres.items(): genre=re.sub(r'\b'+a+r'\b',b,genre,flags=re.I)
            date=text(cells[1 if head[0]=='Title' else 0])
            day=month=''
            for fmt in ('%B %d','%B'):
                try: d=dt.datetime.strptime(f'{year} {date}','%Y '+fmt).date()
                except ValueError: continue
                if fmt=='%B': month=d.isoformat()[:7]
                else: day=d.isoformat()
                break
            if day and day<=str(today) or month and month<str(today)[:7]: continue
            ref=cells[-1].select_one('a[href*="cite_note"]')
            source=urllib.parse.urljoin(url,ref['href']) if ref else url
            if not source.startswith(url): source=url
            dev=text(row['Developer(s)']) if 'Developer(s)' in row else ''
            yield dict(name=name,year=year,date=day,month=month,platforms=plat,genre=genre,dev=dev[:95],source=source)

games={}
for year in (today.year,today.year+1):
    records_year=list(records(year))
    if not records_year and (year!=today.year or today.month!=12): raise ValueError('Missing release table')
    for item in records_year:
        k=key(item['name'])
        if k not in games:
            item['id']=hashlib.sha256(k.encode()).hexdigest()[:16]
            item['dates']={}
            games[k]=item
        game=games[k]
        for p in item['platforms']:
            if p not in game['dates']: game['dates'][p]=item['date'] or item['month'] or str(year)
        game['platforms']=list(game['dates'])
if len(games)<max(30,len(old)*0.55): raise ValueError('Incomplete source, keeping previous snapshot')
for item in old:
    g=games.get(key(item['name']))
    if g:
        for field in ('steam','art','trailer','artPage','attempt','lookup','checked','consoleTry','misses'):
            if field in item: g[field]=item[field]
for start in range(0,600,100):
    try:
        url=f'https://store.steampowered.com/search/results/?query&start={start}&count=100&filter=popularwishlist&infinite=1&cc=us&l=english'
        html=json.loads(fetch(url))['results_html']
        for i,row in enumerate(BeautifulSoup(html,'html.parser').select('a.search_result_row')):
            g=games.get(key(text(row.select_one('.title'))))
            app=row.get('data-ds-appid','')
            if g and 'PC' in g['platforms'] and app.isdigit() :
                g.update(steam=int(app),rank=start+i+1)
        time.sleep(1)
    except Exception as e: print('Wishlist unavailable',type(e).__name__)
ordered=sorted(games.values(),key=lambda g:(g['date'] or '9999',g.get('rank',100000),g['name']))
stamp=int(now.timestamp())
# Preserve first appearance across refreshes, including brief source omissions.
seen=previous.get('recent',{})
seen.update({g['id']:g.get('firstSeen',0) for g in old})
for g in ordered:
    first=seen.setdefault(g['id'],stamp if old else 0)
    if first: g['firstSeen']=first
current={g['id'] for g in ordered}
recent={k:v for k,v in seen.items() if k not in current}

for g in queue([g for g in ordered if 'PC' in g['platforms'] and not g.get('steam')],'lookup',35,stamp):
    try:
        time.sleep(1)
        results=json.loads(fetch('https://store.steampowered.com/api/storesearch/?term='+urllib.parse.quote(g['name'],safe='')+'&l=english&cc=us'))
        for result in results['items']:
            if result['type']=='app' and key(result['name'])==key(g['name']):
                g['steam']=int(result['id'])
                break
    except Exception: pass
file.parent.mkdir(exist_ok=True)
priority=sorted(ordered,key=lambda g:g.get('rank',99999))
for g in queue([g for g in priority if g.get('art')],'checked',45,stamp):
    result=check(g['art'])
    if result:
        g.pop('misses',None)
    elif result is False:
        g['misses']=g.get('misses',0)+1
        if g['misses']>=2:
            for field in ('art','artPage','misses'): g.pop(field,None)
for g in queue([g for g in priority if g.get('steam') and not g.get('art')],'attempt',40,stamp):
    try:
        time.sleep(1)
        app=str(g['steam'])
        details=json.loads(fetch(f'https://store.steampowered.com/api/appdetails?appids={app}&l=english&cc=us'))[app]['data']
        if key(details['name'])!=key(g['name']): continue
        if check(details['header_image']):
            g['art']=details['header_image']
        if details.get('movies'): g['trailer']=True
    except Exception: pass
for g in queue([g for g in ordered if not g.get('art') and set(g['platforms']) & {'PS5','PS4','Switch','Switch 2'}],'consoleTry',30,stamp):
    consoles(g,fetch,key)
print(len(ordered),sum('steam' in g for g in ordered),sum(bool(g['date']) for g in ordered))
file.write_text(json.dumps(dict(updated=now.isoformat(),games=ordered,recent=recent),ensure_ascii=False,indent=1)+'\n')
