# -*- coding: utf-8 -*-
"""Что скоро выйдет: python3 tools/soon.py <catalog.json> <soon.json>. Только стандартная библиотека.
Сериалы — расписание TVmaze (все будущие серии одним файлом), аниме — Shikimori и точное время с AniList, фильмы — списки ожидаемых в Википедии и даты из Wikidata, трейлеры и жанры к ним — Cinemeta.
Каждый источник сам по себе: упал один — его строки остаются из прошлого файла, остальные обновляются. Запускают server.py и GitHub Actions."""
import calendar, collections, datetime as dt, json, os, re, sys, threading, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import sharp

UA = {'User-Agent': 'movie-picker/1.0', 'Accept': 'application/json'}
AHEAD, BACK, DONE = 400, 14, 45  # на сколько дней смотрим вперёд, сколько держим уже вышедшее и сколько — сезоны, которые вышли целиком
GEN = [('Комедия', r'comed|sitcom|parody|satir|комеди|пародия'), ('Драма', r'drama|драма'), ('Боевик', r'action|martial|экшен|боевые|самура'), ('Триллер', r'thriller|suspense|espionage|триллер|психологич'), ('Детектив', r'myster|detective|whodunit|police|детектив|тайна'), ('Криминал', r'crime|gangster|heist|mafia'), ('Фантастика', r'science.fiction|sci-?fi|cyberpunk|dystop|фантастик|космос|меха'),
       ('Фэнтези', r'fantasy|supernatural|fairy|magic|фэнтези|сверхъест|мифолог|магия'), ('Приключения', r'adventure|приключ'), ('Ужасы', r'horror|slasher|zombie|vampire|ужас|вампир|хоррор'), ('Мелодрама', r'roman|melodram|романтик|любовн'), ('История', r'histor|period|biograph|costume|историч'), ('Военное', r'\bwar\b|military|военн'), ('Спорт', r'sport|boxing|спорт'),
       ('Медицина', r'medical|hospital|медицин'), ('Школа', r'teen|high school|школа'), ('Музыка', r'music|музык|идолы'), ('Семейное', r'family|children|детское'), ('Супергерои', r'superhero'), ('Исекай', r'ис[еэ]кай|реинкарнация'), ('Повседневность', r'повседневн|slice of life')]
EU = set('FR DE IT ES SE NO DK FI NL BE AT CH PL CZ PT IE GR HU IS RO RS HR BG SK SI EE LV LT LU UA'.split())
LANG = {'English': 'US', 'Korean': 'KR', 'Russian': 'RU', 'Japanese': 'JP', 'Chinese': 'CN', 'Mandarin Chinese': 'CN'}
genres = lambda src: [n for n, r in GEN if re.search(r, ' | '.join(src).lower())]
land = lambda c: 'RU' if c in ('RU', 'SU', 'BY') else 'CN' if c in ('CN', 'HK', 'TW') else 'EU' if c in EU else c if c in ('KR', 'JP', 'US', 'GB') else 'XX'
plain = lambda s: re.sub(r'\s+', ' ', re.sub(r'\[spoiler[^\]]*\].*?\[/spoiler\]|\[/?[a-z*][^\]]*\]|<[^>]+>|\[\[|\]\]', ' ', s or '', flags=re.S)).replace(' ,', ',').replace(' .', '.').strip()
https = lambda u: u if (u or '').startswith('https://') else ''
low = lambda s: re.sub(r'[^a-zа-я0-9]+', ' ', (s or '').lower().replace('ё', 'е')).strip()


def tidy(s):  # ударения, разметка и пустышки вроде «Второй сезон такого-то»
    s = re.sub(r'\{\{.*?\}\}', '', (s or '').replace('\u0301', '')); s = re.sub(r'\s*\((?:англ|кор|яп|фр|исп|нем|кит|рус)[^)]*\)', '', re.sub(r'\s+', ' ', s)); s = re.sub(r'\s+([,.!?;:])', r'\1', s).strip()
    s = ' '.join(q for q in re.split(r'(?<=[.!?…])\s+', s) if not re.search(r'(?:^|\s)(?:с|и|в|на|от|к|о|за|у|по),', q, re.I))  # имя потерялось вместе со ссылкой
    return '' if len(s) < 110 and re.match(r'(?:Перв|Втор|Трет|Четв[её]рт|Пят|Шест|Седьм|Восьм|Девят|Десят|\d|Продолжени|Сиквел|Приквел|Полнометражн|Финальн|Нов|Последн|Заключительн)\S*\s.*(?:сезон|част|фильм|аниме|адаптаци|продолжени|манг|арк)', s, re.I) else s


def cut(s, n=300):
    if len(s) <= n: return s
    e = [m.end() for m in re.finditer(r'[.!?…]["»)]?(?=\s)', s) if 60 < m.end() <= n]
    return s[:e[-1]] if e else s[:s.rfind(' ', 0, n)].rstrip(' ,;:—') + '…'


def get(url, body=None, wait=40, tries=3):
    for n in range(tries):
        try:
            h = {**UA, **({'Content-Type': 'application/json'} if body else {})}
            with urllib.request.urlopen(urllib.request.Request(url, json.dumps(body).encode() if body else None, h), timeout=wait) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or n == tries - 1: raise
            rest = int(e.headers.get('Retry-After') or 0) if (e.headers.get('Retry-After') or '0').isdigit() else 0
            if rest > 60: raise  # просят подождать долго — не давим, придём в следующий раз
            time.sleep(rest or 3 * (n + 1))
        except (urllib.error.URLError, TimeoutError, OSError):
            if n == tries - 1: raise
            time.sleep(2 * (n + 1))


def wiki(host, **q):  # maxlag: когда у Википедии перегрузка, уступаем один раз и идём дальше — мы только читаем
    for lag in ({'maxlag': 5}, {}):
        r = get('https://%s/w/api.php?' % host + urllib.parse.urlencode({'format': 'json', **lag, **q}))
        if (r.get('error') or {}).get('code') != 'maxlag': break
        time.sleep(1.5)
    if r.get('error'): raise OSError(r['error'].get('code'))
    return r


def alive(u):  # картинка на месте? 404 — нет, а если сервер просто молчит, верим, что есть
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={**UA, 'Accept': '*/*', 'Range': 'bytes=0-200'}), timeout=12) as r: return r.status in (200, 206)
    except urllib.error.HTTPError as e: return e.code not in (400, 403, 404, 410)
    except Exception: return True


def sharper(L):  # у TVmaze обычная картинка 210 точек, на хорошем экране это мыло: берём постер по номеру IMDb или оригинал, если он не тяжёлый
    def one(x):
        if 'medium_portrait' not in (x.get('img') or ''): return
        u = sharp.HUB % sharp.code(x) if x.get('tt') else ''
        if u and sharp.head(u): x['img'] = u
        elif 1 < (sharp.head(x.get('big') or x['img']) or 0) < sharp.HEAVY: x['img'] = x.get('big') or x['img']
    with ThreadPoolExecutor(6) as ex: list(ex.map(one, L))
    return L


def posters(L):  # у невышедшего постер появляется не везде сразу: Cinemeta, картинки TVmaze, последним — кадр оттуда же; ничего нет — страница пишет название крупно
    def one(x):
        hub = lambda k, n: 'https://live.metahub.space/%s/%s/tt%s/img' % (k, n, x['tt'])
        if x.get('img') and 'metahub' not in x['img']: return
        x['img'] = x['big'] = ''
        if x.get('tt') and alive(hub('poster', 'small')): x['img'], x['big'] = hub('poster', 'medium'), hub('poster', 'large'); return
        if x['src'] == 'tv':
            try: P = sorted((i for i in get('https://api.tvmaze.com/shows/%s/images' % x['id'][1:], wait=15) if i.get('type') in ('poster', 'background')), key=lambda i: (i['type'] != 'poster', not i.get('main')))
            except Exception: P = []
            if P: r = P[0]['resolutions']; x['img'] = https((r.get('medium') or r['original'])['url']); x['big'] = https(r['original']['url']); return
        if x.get('tt') and alive(hub('background', 'medium')): x['img'] = x['big'] = hub('background', 'medium')
    with ThreadPoolExecutor(6) as ex: list(ex.map(one, L))
    return L


def category(host, name):  # статьи категории → номера Wikidata
    out, more = [], {}
    while True:
        r = wiki(host, action='query', generator='categorymembers', gcmtitle=name, gcmlimit=500, gcmtype='page', prop='pageprops', ppprop='wikibase_item', **more)
        out += [p['pageprops']['wikibase_item'] for p in r.get('query', {}).get('pages', {}).values() if p.get('pageprops', {}).get('wikibase_item')]
        if 'continue' not in r: return out
        more = r['continue']


def entities(ids, props):
    out = {}; ids = list(dict.fromkeys(ids))
    with ThreadPoolExecutor(3) as ex:
        for r in ex.map(lambda part: wiki('www.wikidata.org', action='wbgetentities', ids='|'.join(part), props=props, languages='ru|en|mul'), [ids[i:i + 50] for i in range(0, len(ids), 50)]): out.update(r.get('entities', {}))
    return out


def claim(e, p):  # значения свойства; отменённые правки пропускаем
    return [(c['mainsnak']['datavalue']['value'], c) for c in e.get('claims', {}).get(p, []) if c['rank'] != 'deprecated' and c['mainsnak'].get('datavalue')]
qids = lambda e, p: [v['id'] for v, _ in claim(e, p) if isinstance(v, dict) and v.get('id')]
label = lambda e, l: ((e.get('labels') or {}).get(l) or l == 'en' and (e.get('labels') or {}).get('mul') or {}).get('value') or ''  # одинаковое на всех языках Wikidata держит в mul
article = lambda e: ((e.get('sitelinks') or {}).get('ruwiki') or {}).get('title') or ''


class Soon:
    def __init__(self, cat, today):
        self.cat, self.today, self.end = cat, today, today + dt.timedelta(days=AHEAD); self.by = {x['id']: x for x in cat}; self.tt = {}
        for x in cat:
            if x.get('tt'): self.tt.setdefault(x['tt'], x)
        self.names = {}
        for x in cat:
            if x['k'] == 'series' or x.get('toon') and not x['film']:
                for n in {low(x.get('o')), low(x['t'])} - {''}: self.names.setdefault((n, x.get('y')), x)

    def item(self, i, k, t, d, dp=11, **kw):  # dp: 11 — день, 10 — месяц, 9 — год, 0 — даты нет
        return {'id': i, 'k': k, 't': t.strip(), 'd': d, 'dp': dp, **{a: b for a, b in kw.items() if b not in (None, '', [], 0, False)}}

    # ——— сериалы и мультсериалы
    def tv(self):
        shows = {}
        for e in get('https://api.tvmaze.com/schedule/full', wait=90):
            if e.get('airdate') and str(self.today) <= e['airdate'] <= str(self.end) and e.get('type') != 'insignificant_special':
                shows.setdefault(e['_embedded']['show']['id'], (e['_embedded']['show'], []))[1].append((e['airdate'], e['season'] or 0, e['number'] or 0, e.get('airstamp') or ''))
        out = []; fresh = []
        for n, (s, eps) in shows.items():
            eps.sort(); d, season, num, stamp = eps[0]; im = (s['externals'].get('imdb') or '')[2:]; year = int((s.get('premiered') or d)[:4])
            x = self.by.get('s%d' % n) or self.tt.get(im) or self.names.get((low(s['name']), year)); src = [*s['genres'], s['type']]; ch = s.get('network') or s.get('webChannel') or {}
            if 'Anime' in src and not x: continue  # аниме полнее у Shikimori
            first = season == 1 and num == 1; code = (ch.get('country') or {}).get('code') or ''; img = s.get('image') or {}
            c = 'CN' if LANG.get(s.get('language')) == 'CN' else 'KR' if s.get('language') == 'Korean' else land(code or LANG.get(s.get('language'), ''))
            same = [e for e in eps if e[0] == d]; daily = len(eps) > 3 and sum((dt.date.fromisoformat(b[0]) - dt.date.fromisoformat(a[0])).days <= 3 for a, b in zip(eps, eps[1:])) > len(eps) * .6
            base = dict(o=s['name'], c=c, n=season, e=num, all=len(same), src='tv', url=https(s['url']), tt=im, img=https(img.get('medium')), big=https(img.get('original')), hype=s.get('weight') or 0, net=ch.get('name'), wd=0)
            if x:
                k = x['k']; later = next((e for e in eps if e[2] == 1 and e[1] > season), None)
                out.append(self.item('t%d' % n, k, x['t'], d, of=x['id'], new=first, day=daily, **{**base, 'tt': x.get('tt') or im}))
                if later and num != 1: out[-1]['nx'] = [later[1], later[0]]
            elif first and s['type'] in ('Scripted', 'Animation') and s.get('language') and c != 'XX':
                toon = s['type'] == 'Animation'; g = genres(s['genres'])
                fresh.append(self.item('t%d' % n, 'series', s['name'], d, new=1, g=g, toon=toon, kor=c == 'KR' and not toon, y=int(d[:4]), min=s.get('averageRuntime') or s.get('runtime') or 45, en=cut(plain(s.get('summary')), 400), **base))
        fresh.sort(key=lambda x: -x.get('hype', 0)); fresh = [x for x in fresh if x.get('hype', 0) >= 55][:140]
        try: self.rus(fresh, [x for x in fresh if x.get('tt')])
        except Exception as e: print('русские названия сериалов:', type(e).__name__, file=sys.stderr)
        posters([x for x in out + fresh if not x.get('img')]); return sharper(out + fresh)

    def rus(self, all_, L):  # русские названия и описания: Wikidata и русская Википедия
        if not L: return
        by = {'tt' + x['tt']: x for x in L}; ids = []
        for part in [list(by)[i:i + 14] for i in range(0, len(by), 14)]:
            ids += [q['title'] for q in wiki('www.wikidata.org', action='query', list='search', srlimit=50, srsearch='haswbstatement:' + '|'.join('P345=' + i for i in part))['query']['search']]
        for e in entities(ids, 'labels|sitelinks|claims').values():
            x = next((by[v] for v, _ in claim(e, 'P345') if v in by), None)
            if not x: continue
            if re.search('[а-яё]', label(e, 'ru'), re.I): x['t'] = re.sub(r' \((?:теле|мульт)?(?:сериал|фильм)[^)]*\)$', '', label(e, 'ru'))
            if article(e): x['rw'] = article(e)
        self.story([x for x in L if x.get('rw')])

    def story(self, L):
        by = {x['rw']: x for x in L}
        for part in [list(by)[i:i + 20] for i in range(0, len(by), 20)]:
            q = get('https://ru.wikipedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'extracts', 'exintro': 1, 'explaintext': 1, 'exlimit': 20, 'redirects': 1, 'titles': '|'.join(part)}))['query']
            back = {r['to']: r['from'] for k in ('redirects', 'normalized') for r in q.get(k, [])}
            for g in q.get('pages', {}).values():
                x = by.get(g['title']) or by.get(back.get(g['title'], ''))
                if x and g.get('extract'): x['p'] = cut(tidy(g['extract']), 420)

    # ——— аниме
    def anime(self):
        F = 'id name russian kind status airedOn{year month day date} releasedOn{date} episodes episodesAired nextEpisodeAt score duration genres{russian} poster{main2xUrl originalUrl} franchise related{relationKind anime{id}} description fandubbers videos{url kind name}'
        page = lambda st, n: get('https://shikimori.io/api/graphql', {'query': '{animes(status:"%s",order:popularity,limit:50,page:%d,kind:"tv,movie,ona,tv_special,ova"){%s}}' % (st, n, F)})['data']['animes']
        with ThreadPoolExecutor(3) as ex: got = [a for r in ex.map(lambda q: page(*q), [('anons', n) for n in range(1, 7)] + [('ongoing', n) for n in range(1, 5)] + [('latest', n) for n in range(1, 4)]) for a in r]
        got = list({a['id']: a for a in got}.values()); exact = {}
        try:
            nums = [a['id'] for a in got]
            for part in [nums[n:n + 50] for n in range(0, len(nums), 50)]:
                for m in get('https://graphql.anilist.co', {'query': '{Page(page:1,perPage:50){media(type:ANIME,idMal_in:[%s]){idMal popularity countryOfOrigin coverImage{large extraLarge} nextAiringEpisode{airingAt episode}}}}' % ','.join(part)})['data']['Page']['media']: exact[str(m['idMal'])] = m
        except Exception as e: print('AniList:', type(e).__name__, file=sys.stderr)
        fr = sorted({a['franchise'] for a in got if a.get('franchise')}); fam = {}
        for part in [fr[i:i + 12] for i in range(0, len(fr), 12)]:
            r = get('https://shikimori.io/api/graphql', {'query': '{%s}' % ' '.join('f%d:animes(franchise:%s,limit:50){id}' % (i, json.dumps(f)) for i, f in enumerate(part))})['data']
            for i, f in enumerate(part): fam[f] = ['a' + a['id'] for a in r['f%d' % i]]
        out = []; pop = sorted((m.get('popularity') or 0 for m in exact.values()), reverse=True)
        for a in got:
            i, me = a['id'], self.by.get('a' + a['id']); m = exact.get(i) or {}; na = m.get('nextAiringEpisode') or {}; at = a.get('nextEpisodeAt'); on = a['aired' + 'On'] or {}
            kin = [self.by[q] for q in ['a%s' % r['anime']['id'] for r in a['related'] if r['anime'] and r['relationKind'] in ('prequel', 'parent_story', 'full_story')] + fam.get(a.get('franchise') or '', []) if q in self.by and q != 'a' + i]
            kin.sort(key=lambda x: -x.get('pop', 0)); stamp = na.get('airingAt'); ep = na.get('episode') or (a['episodesAired'] or 0) + 1
            if a['kind'] != 'movie' and 0 < (a['duration'] or 0) < 8 and not me: continue  # мини-серии и пародийные вставки
            over = a['status'] == 'released'; end = (a.get('releasedOn') or {}).get('date') or ''
            if over:  # сезон закончился: продолжение своего уже можно смотреть целиком
                if not str(self.today - dt.timedelta(days=DONE)) <= end <= str(self.today) or (a['episodes'] or 0) < 2 or not (me or kin): continue
                d, dp = end, 11
            elif stamp: d, dp = dt.datetime.fromtimestamp(stamp, dt.timezone.utc).date().isoformat(), 11
            elif a['status'] == 'ongoing' and at: d, dp = at[:10], 11
            elif a['status'] == 'ongoing': continue
            elif on.get('day') and on.get('date'): d, dp = on['date'], 11
            elif on.get('month') and on.get('year'): d, dp = '%d-%02d-%02d' % (on['year'], on['month'], calendar.monthrange(on['year'], on['month'])[1]), 10
            elif on.get('year'): d, dp = '%d-12-31' % on['year'], 9
            else: d, dp = '', 0
            if d and not over and not str(self.today) <= d <= str(self.end + dt.timedelta(days=200 if dp < 11 else 0)): continue
            of = (me or (kin[0] if kin else None) or {}).get('id')
            if not d and not of: continue  # без даты держим только продолжения
            hype = 100 * (1 - next((n for n, p in enumerate(pop) if p <= (m.get('popularity') or 0)), len(pop)) / max(1, len(pop))) if m else 20
            yt = [re.search(r'(?:youtu\.be/|v=|embed/)([\w-]{11})', v['url'] or '') for v in a['videos'] if v['kind'] == 'pv']; yt = [q[1] for q in yt if q]
            sn = re.search(r'(\d+)(?:nd|rd|th|st) Season|Season (\d+)', a['name']) or re.search(r'(?<!Часть)(?<!Фильм)\s(\d{1,2})(?:\. Часть \d+)?$', a['russian'] or ''); g = genres([q['russian'] for q in a['genres']])
            out.append(self.item('a' + i, 'anime', a['russian'] or a['name'], d, dp, o=a['name'], film=a['kind'] == 'movie', of=of, kin=[x['id'] for x in kin[:12]], done=over, new=ep == 1 and not over, e=ep if a['kind'] != 'movie' and not over else 0, n=int(next(q for q in sn.groups() if q)) if sn and a['kind'] != 'movie' else 0, y=int(d[:4]) if d else 0, src='anime', g=g, c=land(m.get('countryOfOrigin') or (me or {}).get('c') or 'JP'),
                                 min=a['duration'] or (100 if a['kind'] == 'movie' else 24), all=a['episodes'], p=cut(tidy(plain(a['description'])), 420), url='https://shikimori.io/animes/' + i, img=https((a['poster'] or {}).get('main2xUrl')) or https((m.get('coverImage') or {}).get('large')), big=https((a['poster'] or {}).get('originalUrl')) or https((m.get('coverImage') or {}).get('extraLarge')), hype=round(hype), tr=yt[0] if yt else '', tt=(me or {}).get('tt'), dub=bool(a['fandubbers'])))
        return out

    # ——— фильмы и полнометражные мультфильмы
    def films(self):
        y = self.today.year; ids = []
        for host, name in [('en.wikipedia.org', 'Category:Upcoming films'), *[('en.wikipedia.org', 'Category:%d films' % n) for n in ([y, y + 1] if self.today.month < 7 else [y + 1])], *[('ru.wikipedia.org', 'Категория:Фильмы %d года' % n) for n in (y, y + 1)]]: ids += category(host, name)
        E = entities(ids, 'labels|sitelinks|claims'); F = {}
        for q, e in E.items():
            im = next((v for v, _ in claim(e, 'P345') if isinstance(v, str) and re.fullmatch(r'tt\d+', v)), ''); n = sum(k.endswith('wiki') for k in e.get('sitelinks') or {})
            if im and n >= 2: F[q] = {'im': im, 'n': n, 'ru': label(e, 'ru'), 'en': label(e, 'en'), 'w': article(e), 'e': e, 'cc': qids(e, 'P495'), 'dates': [(v['time'][1:11], v['precision'], ((c.get('qualifiers') or {}).get('P291') or [{}])[0].get('datavalue', {}).get('value', {}).get('id', '')) for v, c in claim(e, 'P577')]}
        L, X = [], {}
        for q, x in F.items():
            ds = sorted(d for d in x['dates'] if d[1] >= 10); ru = [d for d in ds if d[2] == 'Q159' and d[1] == 11]
            if not ds:
                if x['dates'] or not qids(x['e'], 'P155') + qids(x['e'], 'P179'): continue
                ds = [('', 0, '')]  # анонсированное продолжение без даты
            d = ru[0] if ru else next((d for d in ds if d[1] == 11), ds[0])  # российская дата, нет — первая в мире
            if d[1] == 10: y, m = int(d[0][:4]), int(d[0][5:7]); d = ('%d-%02d-%02d' % (y, m, calendar.monthrange(y, m)[1]), 10, '')
            if d[0] and not str(self.today) <= d[0] <= str(self.end): continue  # где-то уже вышел, а русской даты нет — это не премьера
            x['d'] = d; X[q] = x
        # прошлые части: «следует за» и все, кто в той же серии; заодно имена режиссёров и главных ролей
        G = entities([i for x in X.values() for i in qids(x['e'], 'P179')], 'claims'); parts = {i: qids(g, 'P527') for i, g in G.items()}
        man = {q: (qids(x['e'], 'P57')[:2], qids(x['e'], 'P161')[:5]) for q, x in X.items()}; N = entities([i for a, b in man.values() for i in a + b], 'labels'); name = lambda i: label(N.get(i, {}), 'ru') or label(N.get(i, {}), 'en')
        CC = {i: next((v for v, _ in claim(e, 'P297')), '') for i, e in entities([i for x in X.values() for i in x['cc'][:1]], 'claims').items()}
        for q, x in X.items():
            d, ru = x['d'], x['d'][2] == 'Q159'; im = x['im'][2:]; me = self.by.get('f' + q) or self.tt.get(im); kin = []
            for i in qids(x['e'], 'P155') + [i for g in qids(x['e'], 'P179') for i in parts.get(g, [])]:
                k = self.by.get('f' + i) or self.by.get('w' + i); kin += [k] if k and k is not me and k not in kin else []
            t = x.get('ru') or (me or {}).get('t') or x.get('en')
            if not t or not d[0] and not kin: continue
            L.append(self.item('f' + q, 'film', re.sub(r' \((?:мульт)?фильм[^)]*\)$', '', t), d[0], d[1], o=x.get('en'), film=1, new=1, y=int(d[0][:4] or 0), of=(me or (kin[0] if kin else None) or {}).get('id'), kin=[k['id'] for k in kin[:14]], c=land(CC.get((x['cc'] or [''])[0], '')), tt=im, src='film', hype=min(100, int(x['n']) * 3), where='ru' if ru else '', rw=x['w'], by=[n for n in map(name, man[q][0]) if n], cast=[n for n in map(name, man[q][1]) if n]))
        def meta(x):
            try: return x, get('https://v3-cinemeta.strem.io/meta/movie/tt%s.json' % x['tt'], wait=20, tries=2).get('meta') or {}
            except Exception: return x, {}
        with ThreadPoolExecutor(8) as ex:
            for x, m in ex.map(meta, L):
                g = m.get('genres') or m.get('genre') or []; tr = [v.get('source') for v in m.get('trailers') or [] if re.fullmatch(r'[\w-]{11}', v.get('source') or '')]
                x['g'] = genres(g); x['toon'] = 1 if 'Animation' in g else 0; x['min'] = int((re.match(r'\d+', str(m.get('runtime') or '')) or [110])[0]) or 110; x['doc'] = 1 if 'Documentary' in g else 0
                if tr: x['tr'] = tr[0]
                if m.get('description') and len(m['description']) > 60: x['en'] = cut(plain(m['description']), 400)
                x['img'] = 'https://live.metahub.space/poster/medium/tt%s/img' % x['tt']; x['big'] = 'https://live.metahub.space/poster/large/tt%s/img' % x['tt']
                rel = (m.get('released') or '')[:10]  # Cinemeta знает, что фильм давно вышел, — не верим будущей дате без русской
                if rel and rel < str(self.today - dt.timedelta(days=45)) and not x.get('where'): x['d'] = 'x'
        L = [x for x in L if x['d'] != 'x' and not x['doc']]
        try: self.story([x for x in L if x.get('rw')])
        except Exception as e: print('описания фильмов:', type(e).__name__, file=sys.stderr)
        return sharper(posters(L))


def build(cat, old, now=None, only=()):
    now = now or dt.datetime.now(dt.timezone.utc); today = now.date(); S = Soon(cat, today); res, ok, bad = {}, dict(old.get('ok') or {}), []
    def run(k, f):
        t = time.time()
        try: r = f(); print('%s: %d за %.0f с' % (k, len(r), time.time() - t), file=sys.stderr); res[k] = r if len(r) >= 15 else None
        except Exception as e: res[k] = None; print(k, type(e).__name__, e, file=sys.stderr)
    ts = [threading.Thread(target=run, args=a) for a in (('tv', S.tv), ('anime', S.anime), ('film', S.films)) if not only or a[0] in only]; [t.start() for t in ts]; [t.join() for t in ts]
    prev = [x for x in old.get('items', [])]; items = []
    for k in ('tv', 'anime', 'film'):
        was = [x for x in prev if x['src'] == k]; r = res.get(k)
        if only and k not in only: items += was; continue
        if not r or len(r) < len([x for x in was if x['d'] >= str(today)]) * .5: bad.append(k); items += [x for x in was if not x['d'] or x['d'] >= str(today - dt.timedelta(days=BACK))]; continue
        ok[k] = now.isoformat(timespec='seconds'); ids = {x['id'] for x in r}; items += r
        for x in was:  # вчерашнее не бросаем: две недели видно, что уже вышло
            if x['dp'] == 11 and not x.get('done') and str(today - dt.timedelta(days=BACK)) <= x['d'] < str(today):
                if x['id'] not in ids: items.append(x)
                else: n = next(q for q in r if q['id'] == x['id']); n['was'] = [x.get('n', 0), x.get('e', 0), x['d']]
    # один и тот же сезон аниме приходит из двух мест: точнее Shikimori, но если даты там нет — берём TVmaze
    A = collections.defaultdict(list)
    for x in items:
        if x['k'] == 'anime' and x.get('of'): A[x['of']].append(x)
    drop = set()
    for L in A.values():
        S_, T = [x for x in L if x['src'] == 'anime' and not x.get('film') and not x.get('done')], [x for x in L if x['src'] == 'tv']
        for t in T:
            if any(s['d'] and abs((dt.date.fromisoformat(s['d']) - dt.date.fromisoformat(t['d'])).days) <= (45 if s['dp'] < 11 else 8) for s in S_): drop.add(id(t))
            else:
                for s in S_:
                    if not s['d'] and t.get('n', 0) > 1: s.update(d=t['d'], dp=11); drop.add(id(t)); break
    items = [{k: v for k, v in x.items() if v not in ('', 0, None, [], False) or k in ('d', 'dp')} for x in items if id(x) not in drop]; items.sort(key=lambda x: (x['d'] or '9', -x.get('hype', 0)))
    return {'at': now.isoformat(timespec='seconds'), 'ok': ok, 'bad': bad, 'items': items}


def main(cat, out, only=()):  # сначала быстрое (сериалы и аниме, секунды), потом фильмы (минуты): список на странице оживает сразу
    J = lambda p, d: json.load(open(p, encoding='utf8')) if os.path.exists(p) else d
    c, bad, r = J(cat, []), [], None; steps = [tuple(only)] if only else [('tv', 'anime'), ('film',)]
    for step in steps:
        n = build(c, J(out, {}), only=step); bad += n['bad']
        if set(n['bad']) == set(step): continue  # никто не ответил — прошлый файл остаётся как был
        r = n; t = out + '.tmp%d' % os.getpid()
        with open(t, 'w', encoding='utf8') as f: json.dump(r, f, ensure_ascii=False, separators=(',', ':'))
        os.replace(t, out)
    if not r: raise SystemExit('ни один источник не ответил, оставляю прошлый файл')
    r['bad'] = bad; return r


if __name__ == '__main__':
    t = time.time(); r = main(sys.argv[1], sys.argv[2], sys.argv[3:]); n = collections.Counter(x['src'] for x in r['items'])
    print('премьер %d (%s), не ответили: %s, %.0f с' % (len(r['items']), ', '.join('%s %d' % a for a in n.items()), ', '.join(r['bad']) or 'все ответили', time.time() - t))
