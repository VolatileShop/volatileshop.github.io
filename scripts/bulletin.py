"""Paid catalog only. Keep publisher titles and direct Steam links, never article HTML."""
import json,re,time
from pathlib import Path

def bulletin(media,fetch,limit=32):
    now=int(time.time())
    excluded=re.compile(r'\b(free|giveaway|demo|playtest|beta|f2p|ücretsiz|bedava|discount|sale|weekend)\b',re.I)
    old=json.loads(Path('data/game-media.json').read_text()).get('bulletin',[])
    rows={r['url']:r for r in old if r['name'] in media and now-r['time']<90*86400}
    releases=json.loads(Path('data/releases.json').read_text())['games']
    names=list(json.loads(Path('data/details.json').read_text()))
    names+=[g['name'] for g in sorted(releases,key=lambda r:r.get('rank',999999))]
    checked=0
    for name in dict.fromkeys(names):
        g=media.get(name,{})
        app=g.get('steam')
        if not app or g.get('free') or excluded.search(name):continue
        if checked>=limit:break
        checked+=1
        try:
            if 'free' not in g:
                entry=json.loads(fetch(f'https://store.steampowered.com/api/appdetails?appids={app}&l=turkish&cc=us'))[str(app)]['data']
                if 'is_free' not in entry:continue
                g['free']=bool(entry['is_free'])
            if g['free']:continue
            time.sleep(.25)
            url=f'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid={app}&count=6&maxlength=1200&feeds=steam_community_announcements'
            for n in json.loads(fetch(url))['appnews']['newsitems']:
                title=n['title'].strip()
                if not title or excluded.search(title+' '+n.get('contents','')) or not n['gid'].isdigit():continue
                if not 0<=now-n['date']<90*86400:continue
                kind=next((k for pattern,k in [('trailer|teaser|gameplay','Fragman'),('delay|postpon','Erteleme'),('patch|update|hotfix','Güncelleme'),('release date|launch|reveal|announc','Duyuru')] if re.search(pattern,title,re.I)),'Haber')
                link=f"https://store.steampowered.com/news/app/{app}/view/{n['gid']}"
                rows[link]=dict(name=name,title=title[:180],kind=kind,url=link,time=n['date'])
        except Exception as e:
            print('News unavailable',app,type(e).__name__)
    return sorted((r for r in rows.values() if media[r['name']].get('free') is False),key=lambda r:-r['time'])[:100]
