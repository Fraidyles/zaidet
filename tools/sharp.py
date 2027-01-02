# -*- coding: utf-8 -*-
"""Чёткие постеры: data/sharp.json {номер тайтла: [картинка, крупная]}. Запуск: python3 tools/sharp.py, после пополнения базы — ещё раз, берёт только новое.
Плитке на хорошем экране нужно точек 450–500 в ширину. У Shikimori обычная картинка 225 точек, у TVmaze 210, у Википедии бывает и 200.
Аниме: вариант «2x» (450 точек), а если оригинал мельче и Shikimori его просто растянул — обложка AniList (460 точек). Сериалы и мутные картинки из Википедии: постер по номеру IMDb (500 точек), нет его — оригинал TVmaze, если не тяжёлый. Ничего нет — остаётся как было."""
import json, os, re, struct, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda f, d=None: json.load(open(f'{R}/data/{f}', encoding='utf8')) if os.path.exists(f'{R}/data/{f}') else d
UA = {'User-Agent': 'movie-picker/1.0'}; HUB = 'https://images.metahub.space/poster/medium/tt%s/img'; SHIKI = 'https://shikimori.io/uploads/poster/animes/%s/'; HEAVY = 450_000
code = lambda x: str(x.get('tt') or '').replace('tt', '')


def head(u):
    """Вес картинки. 0 — её нет, None — сервер не ответил."""
    for k in range(3):
        try: return int(urllib.request.urlopen(urllib.request.Request(u, method='HEAD', headers=UA), timeout=12).headers.get('Content-Length') or 1)
        except urllib.error.HTTPError as e:
            if e.code in (400, 403, 404): return 0
        except Exception: pass
        time.sleep(.5 + k)


def put(f, v):
    t = f'{R}/data/{f}.new'; json.dump(v, open(t, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); os.replace(t, f'{R}/data/{f}')


def apply(L, S=None):
    """Подставить чёткие картинки в список тайтлов. Сколько поменялось."""
    S = J('sharp.json', {}) if S is None else S; n = 0
    for x in L:
        v = S.get(x['id'])
        if not v or not v[0] or (x.get('img'), x.get('big') or '') == (v[0], v[1]): continue
        x['img'] = v[0]; n += 1
        if v[1]: x['big'] = v[1]
        else: x.pop('big', None)
    return n


def size(b):
    """Ширина картинки по началу файла JPEG или PNG."""
    if b[:4] == b'\x89PNG': return struct.unpack('>I', b[16:20])[0]
    k = 2
    while k + 9 < len(b) and b[k] == 255:
        if b[k + 1] in (0xC0, 0xC1, 0xC2): return struct.unpack('>H', b[k + 7:k + 9])[0]
        k += 2 + struct.unpack('>H', b[k + 2:k + 4])[0]
    return 0


def width(u):
    for n in (4095, 65535):
        try: w = size(urllib.request.urlopen(urllib.request.Request(u, headers={**UA, 'Range': 'bytes=0-%d' % n}), timeout=15).read(n + 1))
        except Exception: w = 0
        if w: return w
    return 0


def anilist(L):
    """Обложки AniList: {номер: адрес}. Пускает 30 запросов в минуту."""
    out = {}
    for i in range(0, len(L), 50):
        t = time.time(); q = '{Page(perPage:50){media(idMal_in:[%s],type:ANIME){idMal coverImage{extraLarge}}}}' % ','.join(x[1:] for x in L[i:i + 50])
        for k in range(3):
            try: d = json.loads(urllib.request.urlopen(urllib.request.Request('https://graphql.anilist.co', data=json.dumps({'query': q}).encode(), headers={**UA, 'Content-Type': 'application/json', 'Accept': 'application/json'}), timeout=20).read())['data']['Page']['media']; break
            except Exception as e: d = []; time.sleep(30 if getattr(e, 'code', None) == 429 else 3)
        out.update({'a%d' % a['idMal']: (a['coverImage'] or {}).get('extraLarge') or '' for a in d}); time.sleep(max(0, 2.3 - time.time() + t))
    return out


def anime(L, S):
    for i in range(0, len(L), 50):
        t = time.time(); q = '{animes(ids:"%s",limit:50){id poster{main2xUrl originalUrl}}}' % ','.join(x['id'][1:] for x in L[i:i + 50])
        try: d = json.loads(urllib.request.urlopen(urllib.request.Request('https://shikimori.io/api/graphql', data=json.dumps({'query': q}).encode(), headers={**UA, 'Content-Type': 'application/json'}), timeout=30).read())['data']['animes']
        except Exception as e: print('Shikimori', e); time.sleep(5); continue
        for a in d:
            if a['poster']: S['a' + a['id']] = [SHIKI % a['id'] + re.sub(r'.*/', '', a['poster'][k]) for k in ('main2xUrl', 'originalUrl')]
        time.sleep(max(0, .75 - time.time() + t))
    M = [x['id'] for x in L if x['id'] in S and x.get('dub') not in ('maybe', 'no')]
    with ThreadPoolExecutor(12) as P: W = dict(zip(M, P.map(lambda i: width(S[i][1]), M)))
    M = [i for i in M if 0 < W[i] < 400]; A = anilist(M)
    for i in M:
        if A.get(i): S[i] = [A[i], '']
    for x in L:  # нет на Shikimori: картинка AniList, берём крупную
        if x['id'] not in S and 'anilist' in x['img'] and x.get('big'): S[x['id']] = [x['big'], '']


def rest(L, S):
    def one(x):
        tv = 'tvmaze' in x['img']; big = x.get('big') or ''
        if tv and code(x) and x.get('dub') in ('maybe', 'no'): S[x['id']] = [HUB % code(x), big]; return  # без озвучки таких 14 тысяч, постера нет у одного из ста: не проверяем, страница сама возьмёт запасной
        m = head(HUB % code(x)) if code(x) else 0
        if m is None: return
        o = head(big) if tv and big and not m else 0
        if o is None: return
        S[x['id']] = [HUB % code(x), big if tv else ''] if m else [big, ''] if 1 < o < HEAVY else ['', '']
    with ThreadPoolExecutor(20) as P: list(P.map(one, L))


if __name__ == '__main__':
    C, S, t = J('catalog.json', []), J('sharp.json', {}), time.time(); W = {**J('ruwiki-film.json', {}), **J('ruwiki-series.json', {})}
    wide = lambda x: (W.get(x['id']) or {}).get('w') or 0 if (W.get(x['id']) or {}).get('img') == x['img'] else 0  # ширину картинки из Википедии знаем не всегда: не знаем — считаем мелкой
    small = lambda x: 'tvmaze' in x['img'] or 'wikimedia' in x['img'] and code(x) and wide(x) < 400
    new = [x for x in C if x.get('img') and x['id'] not in S]; A = [x for x in new if re.fullmatch(r'a\d+', x['id'])]; B = sorted([x for x in new if x['id'][0] != 'a' and small(x)], key=lambda x: -(x.get('pop') or 0))
    print('аниме', len(A), 'остальных', len(B), flush=True); anime(A, S); put('sharp.json', S)
    for i in range(0, len(B), 2000): rest(B[i:i + 2000], S); put('sharp.json', S); print(i + len(B[i:i + 2000]), round(time.time() - t), 'с', flush=True)
    n = apply(C, S); put('catalog.json', C); print('заменено', n, '| без чёткого', sum(not v[0] for v in S.values()), '| не ответили', sum(x['id'] not in S for x in A + B), round(time.time() - t), 'с')
