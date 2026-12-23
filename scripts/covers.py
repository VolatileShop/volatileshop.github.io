"""Rotating cover checks for the release feed."""
import io, re, time, urllib.parse, urllib.request
from PIL import Image
from bs4 import BeautifulSoup
from feed_http import open_source

def queue(rows, field, count, stamp):
    for game in sorted(rows, key=lambda g:g.get(field,0))[:count]:
        game[field]=stamp
        yield game

def check(url):
    # Keep transient outages distinct from a confirmed missing file.
    if not re.fullmatch(r'https://(?:[a-z0-9.-]+\.steamstatic\.com|image\.api\.playstation\.com|gmedia\.playstation\.com|assets\.nintendo\.com)/[^\s]+',url):
        return False
    try:
        req=urllib.request.Request(url,headers={'User-Agent':'VolatileShopCalendar/1.1 (https://volatileshop.github.io/)'})
        with open_source(req,timeout=9) as response:
            data=response.read(10000001)
    except urllib.error.HTTPError as err:
        return False if err.code in (404,410) else None
    except OSError:
        return None
    if len(data)>10000000: return False
    try:
        with Image.open(io.BytesIO(data)) as im:
            if im.width<200 or im.height<90 or im.width*im.height>20000000: return False
            im.load()
            return True
    except Exception:
        return False

def consoles(game,fetch,key):
    slug=re.sub('[^a-z0-9]+','-',re.sub("[’'™®]",'',game['name'].lower())).strip('-')
    if not slug: return
    pages=[]
    if set(game['platforms']) & {'PS4','PS5'}:
        pages.append('https://www.playstation.com/en-us/games/'+slug+'/')
    for platform in ('Switch 2','Switch'):
        if platform in game['platforms']:
            pages.append('https://www.nintendo.com/us/store/products/'+slug+'-'+platform.lower().replace(' ','-')+'/')
    for page in pages:
        try:
            time.sleep(.6)
            head=BeautifulSoup(fetch(page).split('</head>',1)[0],'html.parser')
            title=head.select_one('meta[property="og:title"]')['content']
            title=re.split(r'\s+(?:[–—|-]\s*|for\s+)(?=PS[45]|PlayStation|Nintendo)',title)[0]
            if key(title)!=key(game['name']): continue
            image=head.select_one('meta[property="og:image"]')['content']
            if check(image):
                game.update(art=image,artPage=page)
                return
        except (OSError,ValueError,TypeError,KeyError):
            continue
