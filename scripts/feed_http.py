"""HTTPS source policy shared by feed builders, including redirect targets."""
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

HOSTS = {
    'en.wikipedia.org', 'store.steampowered.com', 'api.steampowered.com',
    'www.playstation.com', 'www.nintendo.com', 'image.api.playstation.com',
    'gmedia.playstation.com', 'assets.nintendo.com',
    'volatileshop-app-default-rtdb.firebaseio.com',
}

def validate(url):
    u = urlsplit(url)
    host = u.hostname or ''
    if (u.scheme != 'https' or u.username is not None or u.port not in (None, 443)
            or (host not in HOSTS and not host.endswith('.steamstatic.com'))):
        raise OSError('Unsupported feed origin')

class CheckedRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        validate(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)

_opener = build_opener(CheckedRedirect)

def open_source(req, timeout):
    validate(req.full_url)
    return _opener.open(req, timeout=timeout)

def read_text(response):
    limit = 24 * 1024 * 1024
    data = response.read(limit + 1)
    if len(data) > limit:
        raise OSError('Feed response too large')
    return data.decode()
