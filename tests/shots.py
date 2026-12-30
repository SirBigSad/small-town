# Screenshots of every screen in a freshly founded town. Run from the repo: python3 tests/shots.py
# The cloud build runs it on every push at two phone sizes (see .github/workflows/build.yml):
#   SHOTS_SIZE=360x640 SHOTS_PORT=8768 SHOTS_DIR=tests/shots-small python3 tests/shots.py
import subprocess, sys, time, os
from playwright.sync_api import sync_playwright

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = [int(x) for x in os.environ.get('SHOTS_SIZE', '390x844').split('x')]
PORT = os.environ.get('SHOTS_PORT', '8767')
out = os.path.join(root, os.environ.get('SHOTS_DIR', os.path.join('tests', 'shots'))); os.makedirs(out, exist_ok=True)
for f in os.listdir(out): os.remove(os.path.join(out, f))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORT, '--bind', '127.0.0.1'], cwd=os.path.join(root, 'src'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
errors = []
ACT = "([a, b]) => { const el = document.createElement('button'); el.dataset.act = a; if (b != null) el.dataset.arg = b; el.style.display = 'none'; document.body.appendChild(el); el.click(); el.remove(); }"
try:
    with sync_playwright() as p:
        br = p.chromium.launch()
        pg = br.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errors.append(m.text))
        pg.add_init_script("window.Native = { planned: null, schedule: (j) => { window.Native.planned = j; }, askNotif: () => {}, haptic: () => {}, bars: () => {} };")
        pg.goto('http://127.0.0.1:%s/index.html' % PORT); pg.wait_for_timeout(500)
        n = [0]
        wide = []
        def shot(name, full=False):
            pg.wait_for_timeout(450); n[0] += 1
            # nothing may spill sideways: a screen wider than the phone scrolls left and right under the thumb
            if pg.evaluate("() => { const s = document.querySelector('#screen'); return !!s && s.scrollWidth > s.clientWidth + 2; }"): wide.append(name)
            pg.screenshot(path=f'{out}/{n[0]:02d}-{name}.png')
            if full:
                h = pg.evaluate("document.querySelector('#screen').scrollHeight")
                if h > 900:
                    pg.set_viewport_size({'width': W, 'height': min(h, 3200)}); pg.wait_for_timeout(250)
                    pg.screenshot(path=f'{out}/{n[0]:02d}-{name}-long.png'); pg.set_viewport_size({'width': W, 'height': H})
        def act(a, b=None): pg.evaluate(ACT, [a, b]); pg.wait_for_timeout(120)
        shot('welcome')
        pg.click('[data-act="startnew"]'); pg.wait_for_timeout(300); shot('welcome-name')
        pg.click('[data-act="found"]'); pg.wait_for_timeout(250); shot('welcome-name-said')
        pg.wait_for_timeout(2600); shot('founding')
        pg.wait_for_function("window.ST && ST.APP && ST.APP.V.screen === 'hello' && !ST.APP.V.busy", timeout=120000)
        # Stage 2: the hello and Meet the town, through the real buttons
        shot('hello')
        act('meet', 'top'); shot('deck-top')
        act('meet', 'all'); shot('deck-first')
        pg.evaluate("() => { ST.APP.V.deck.idx = 23; ST.APP.S.decks[ST.APP.firstKey()].seen = [[0, 23]]; }"); act('deck', 'next'); shot('deck-goal')
        act('deck', 'follow'); shot('deck-followed')
        k = pg.evaluate("() => { const sl = ST.W.secretList(ST.APP.now()), cs = ST.UI.deckState(ST.APP).cards; return cs.findIndex((c, i) => i > 25 && sl.some((s) => s.id === c.id)); }")
        if k > 0:
            pg.evaluate("(k) => { ST.APP.V.deck.idx = k; ST.APP.redraw(); }", k); shot('deck-secret')
            pg.click('#screen .pcard[data-d="0"] .secret.sealed'); shot('deck-unlocked')
        act('jumpsheet'); shot('deck-jump'); act('closesheet')
        act('deck', 'end'); pg.wait_for_timeout(1500); shot('deck-end')
        if pg.is_visible('#sheet .sbody'): act('closesheet')
        # Roger's recent lines (Y78) start empty, so the pictures are the same each run.
        pg.evaluate("() => { ST.T.follow = []; ST.APP.S.said = []; ST.W.cache.clear(); }")
        act('wheel', 'town')
        t0 = time.time(); shot('town', True)
        # real taps, the way a thumb does it: every tab, Catch up from Today, a person from the list, and back
        for k in ['people', 'map', 'paper', 'more', 'town']:
            pg.tap('#tabbar [data-act="wheel"][data-arg="%s"]' % k); pg.wait_for_timeout(350)
            got = pg.evaluate("ST.APP.V.screen")
            if got != k: errors.append('tapping the %s tab opened %s' % (k, got))
            if 'Something went wrong' in pg.inner_text('#screen'): errors.append('tapping %s: broken screen' % k)
        act('wheel', 'catch'); pg.wait_for_timeout(350)
        if pg.evaluate("ST.APP.V.screen") != 'catch': errors.append('Catch up did not open')
        if 'Something went wrong' in pg.inner_text('#screen'): errors.append('Catch up: broken screen')
        pg.tap('#tabbar [data-act="wheel"][data-arg="people"]') if pg.is_visible('#tabbar') else act('wheel', 'people')
        pg.wait_for_timeout(350)
        pg.tap('#screen [data-act="person"] >> nth=0'); pg.wait_for_timeout(350)
        if pg.evaluate("ST.APP.V.screen") != 'person': errors.append('tapping a person did not open them')
        shot('tapped-person')
        pg.tap('#tabbar [data-act="wheel"][data-arg="town"]') if pg.is_visible('#tabbar') else pg.evaluate(ACT, ['wheel', 'town'])
        pg.wait_for_timeout(300)
        ids = pg.evaluate("""() => { const T = ST.T, now = ST.APP.now(), P = ST.P, live = T.live.map(P);
          const adult = live.filter((p) => ST.age(p, T.day) > 30 && p.sp >= 0 && p.kids.length && Object.keys(p.r).length > 8).sort((a, b) => (b.mem || []).length - (a.mem || []).length)[0];
          const secret = live.find((p) => ST.knows(p).some((k) => k.own)) || adult;
          const ev = T.E.filter((e) => e.m >= 3 && ST.chain(e).length >= 3 && ST.effects(e).length).pop() || T.E.filter((e) => ST.chain(e).length >= 2).pop();
          const snap = ST.snapshot(now); const busy = Object.keys(snap.at).filter((k) => +k >= 0 && snap.at[k].length >= 3 && T.L[k].biz).sort((a, b) => snap.at[b].length - snap.at[a].length)[0];
          const k = (x) => { const l = T.L.find((y) => y.k === x); return l ? l.i : null; }; const dead = T.P.filter((p) => p.d && p.bur && p.kids.length).pop();
          return { adult: adult.id, secret: secret.id, ev: ev.i, busy: busy, mill: T.millId, hall: k('hall'), school: k('school'), cem: k('cemetery'), diner: k('diner'), home: T.H[adult.hh].pl, hh: adult.hh, ln: adult.bn, dead: dead.id, year: T.stats[30].y, vote: (T.E.filter((e) => e.k === 'vote').pop() || {}).i }; }""")
        pg.evaluate("() => { ST.T.follow = ST.T.live.slice(5, 8); }")
        act('speed'); shot('speed-sheet'); act('closesheet')
        act('wheel', 'catch'); act('range', 'month'); shot('catch', True)
        act('wheel', 'people'); shot('people'); act('ps', 'mood'); act('pf', 'old'); shot('people-elders')
        pg.fill('#pq', 'an'); shot('people-typed')
        # an animal's page (S13-B): its three tabs, and Today with one followed
        dog = pg.evaluate("() => { const L = ST.T.A.filter((a) => !a.d && a.hh >= 0 && a.k === 'dog'); return (L.find((a) => a.tt.length) || L[0]).i; }")
        act('animal', dog); shot('animal-now', True); act('tab', 'life'); shot('animal-life', True); act('tab', 'fam'); shot('animal-family')
        # a house: what the street sees, and inside it (S15-C)
        house = pg.evaluate("() => { const L = ST.T.L.filter((l) => l.k === 'home' && l.hh.length), d = ST.APP.now().day; return L.sort((a, b) => (ST.street(b, d).length + ST.T.H[b.hh[0]].m.length / 3) - (ST.street(a, d).length + ST.T.H[a.hh[0]].m.length / 3) || a.i - b.i)[0].i; }")
        act('place', house); shot('house'); act('inside', house); shot('house-inside', True)
        # the walk on the Map at its busiest hour, the diner's own cats and a cat with two homes (S13-C)
        cat = pg.evaluate("() => { const L = ST.T.A.filter((a) => !a.d && a.hh >= 0 && a.h2 >= 0); return L.length ? L[0].i : null; }")
        if cat is not None: act('animal', cat); shot('animal-two-homes', True)
        pg.evaluate("() => { const n = {}; ST.T.live.forEach((i) => { const e = ST.X.rtHas(ST.P(i), 'dog'); if (e) n[e[2]] = (n[e[2]] || 0) + 1; }); window.__wh = +Object.keys(n).sort((a, b) => n[b] - n[a])[0]; }")
        act('wheel', 'map'); pg.evaluate("() => { const V = ST.APP.V, l = ST.T.L.find((x) => x.k === 'park'), d = ST.APP.now().day; V.scrub = { day: d, hour: window.__wh }; V.mapAt = l.i; ST.APP.redraw(); const w = document.querySelector('#mapwrap'); if (w) { w.scrollLeft = l.x - 120; w.scrollTop = l.y - 200; } }"); shot('map-walk')
        act('wheel', 'town'); act('place', pg.evaluate("ST.firstLot('diner').i")); pg.evaluate("() => { const e = [...document.querySelectorAll('#screen .lbl')].find((x) => /Cats out back/.test(x.textContent)); if (e) e.scrollIntoView(); }"); shot('diner-cats')
        act('person', ids['adult']); shot('person-now', True)
        act('follow', ids['adult']); shot('alerts-offer'); act('alertson')
        for t in ['life', 'ties', 'mind', 'fam']: act('tab', t); shot('person-' + t, True)
        act('tab', 'ties'); pg.click('#screen .list [data-act="tie"] >> nth=0'); shot('tie-story'); act('closesheet')
        feud = pg.evaluate("() => { const p = ST.T.live.map(ST.P).find((x) => Object.keys(x.r).some((k) => x.r[k][4])); return p ? p.id + ':' + Object.keys(p.r).find((k) => p.r[k][4]) : null; }")
        if feud: act('tie', feud); shot('tie-feud'); act('closesheet')
        act('person', ids['secret']); act('tab', 'mind'); shot('person-secret', True)
        act('person', ids['dead']); shot('person-dead')
        # the day hour by hour (S1.5-C): yesterday on the strip, the whole day, and the Map from a pin on today's strip
        act('person', ids['adult']); act('dpick', str(ids['adult']) + ':1'); pg.evaluate("document.querySelector('.dstrip') && document.querySelector('.dstrip').scrollIntoView()"); shot('d1-strip-yesterday')
        act('dayof', str(ids['adult']) + ':' + str(pg.evaluate("ST.T.day") - 1)); shot('d1-whole-day', True)
        act('person', ids['adult']); act('dpick', str(ids['adult']) + ':0')
        pin = pg.evaluate("() => { const b = document.querySelector('#screen [data-act=\"daymap\"]'); return b ? b.dataset.arg : null; }")
        if pin:
            act('daymap', pin); pg.wait_for_timeout(300)
            if pg.evaluate("ST.APP.V.screen") != 'map': errors.append('the day strip pin did not open the map')
            shot('d1-map-at-hour')
        # little things and a life in numbers (S1.5-D) on the Story tab
        act('person', ids['adult']); act('tab', 'life'); pg.evaluate("document.querySelector('.lifenums') && document.querySelector('.lifenums').scrollIntoView()"); shot('d12-story-numbers')
        if not pg.evaluate("!!document.querySelector('.lifenums') && !!document.querySelector('.little')"): errors.append('the Story tab has no life in numbers or no little things')
        act('hh', ids['hh']); shot('household', True)
        act('go', 'recap'); shot('recap', True)
        act('wheel', 'map'); shot('map'); pg.click('[data-act="place"][data-arg="%s"]' % ids['busy'], force=True) if ids['busy'] is not None else None; shot('map-preview'); act('closesheet'); act('mf', 'trouble'); shot('map-trouble'); act('mz'); shot('map-whole'); act('mz'); act('mf', 'all')
        for k in ['busy', 'mill', 'hall', 'school', 'cem', 'home']:
            if ids[k] is not None: act('place', ids[k]); shot('place-' + k, True)
        # a shop's tabs, its tape of yesterday, and following it (S14-C)
        din = pg.evaluate("ST.firstLot('diner').i"); act('place', din)
        for t in ['books', 'shelves', 'regs', 'staff', 'story']: act('tab', t); shot('shop-' + t, True)
        act('tab', 'day'); act('spick', str(din) + ':2'); pg.evaluate("() => { const e = [...document.querySelectorAll('#screen .lbl')].find((x) => /The till/.test(x.textContent)); if (e) e.scrollIntoView(); }"); shot('shop-till')
        # what was said at the counter, and the rules of the bar (S19-C)
        cn = None
        for d in ['2', '1', '3']: # (a day it was open)
            if not cn: act('spick', str(din) + ':' + d); cn = pg.evaluate("() => { const b = document.querySelector('[data-act=\"counter\"]'); return b && b.dataset.arg; }")
        if cn: act('counter', cn); shot('shop-counter'); act('closesheet')
        else: errors.append('no line of the till tape opens the counter')
        bar = pg.evaluate("(() => { const l = ST.firstLot('bar'); return l ? l.i : null; })()")
        if bar is not None: act('place', bar); act('tab', 'day'); shot('bar-rules', True); act('place', din); act('tab', 'day')
        act('fplace', din); act('wheel', 'town'); pg.evaluate("() => { const e = [...document.querySelectorAll('#screen .lbl')].find((x) => /Your shops/.test(x.textContent)); if (e) e.scrollIntoView({ block: 'center' }); else throw new Error('no Your shops on Today'); }"); shot('today-shops')
        act('go', 'catch'); act('range', 'week'); k = pg.evaluate("() => ST.UI.catchItems(ST.APP).items.findIndex((x) => x.kind === 'shop')"); pg.evaluate("(k) => { ST.APP.V.ccard = k; ST.APP.redraw(); }", k); shot('catch-shop')
        if k < 0: errors.append('no Catch up card for a followed shop')
        act('back'); act('place', din); act('fplace', din)
        if ids['busy'] is not None:
            act('place', ids['busy']); act('listenpl', ids['busy']); shot('talk'); act('talknext', 'same'); shot('talk-2'); act('talknext', 'other'); shot('talk-3')
            # S12-A: two people picked by hand, and a talk on record with what it changed
            act('place', ids['busy']); act('pickon', ids['busy']); pg.evaluate("document.querySelector('[data-act=\"pick2\"]') && document.querySelector('[data-act=\"pick2\"]').scrollIntoView({ block: 'center' })"); shot('pick-two')
            tk = pg.evaluate("() => { const ok = ST.T.tk || []; const r = ok.filter((x) => x[5] === 'news' && x[4] >= 0).pop() || ok.filter((x) => x[5] !== 'small').pop() || ok.pop(); return r ? ST.Z.tkKey(r) : null; }")
            if tk is None: errors.append('no talk on record after the first day')
            else: act('talkrec', tk); shot('talk-record')
        act('wheel', 'paper'); shot('paper', True); act('pr', 'year'); shot('paper-year'); act('pr', 'all'); shot('paper-archive')
        act('year', ids['year']); shot('year', True)
        # S1.2-A: a census card in Past years (scrolled to it) and the whole count
        cy = pg.evaluate("() => { const c = (ST.T.cen || []).filter((r) => !r.none && !r.part); return c.length ? c[c.length - 1].y : null; }")
        if cy is not None:
            act('wheel', 'paper'); act('pr', 'all'); pg.evaluate("() => { const e = document.querySelector('.census'); if (e) e.scrollIntoView(); }"); pg.wait_for_timeout(150); shot('census-card')
            act('census', cy); shot('census', True)
            # S11-D: Towns like ours, for the count with the most to say, and with the rest unfolded
            ly = pg.evaluate("() => { ST.W.use(ST.APP); return (ST.T.cen || []).map((r) => [r.y, ST.W.likeNamed(r.y).length * 10 + ST.W.likeUs(r.y).filter((x) => x.sig).length]).sort((a, b) => b[1] - a[1])[0][0]; }")
            act('likeus', ly); shot('likeus', True); pg.evaluate("() => { const e = document.querySelector('[data-act=unseal]'); if (e) e.click(); }"); pg.wait_for_timeout(150); shot('likeus-open', True)
        # S10-D: who came and went, the strip under Town at a glance and last year's page
        act('wheel', 'more'); pg.evaluate("() => { const e = document.querySelector('.mstrip'); if (e) e.scrollIntoView(); }"); pg.wait_for_timeout(150); shot('moves-strip')
        act('moves', pg.evaluate("() => ST.year(ST.T.day) - 1")); shot('moves', True)
        act('event', ids['ev']); shot('event', True)
        if ids['vote']: act('event', ids['vote']); shot('event-vote')
        # S16 and S17: how people tell it (four faces to a version wrap), an argument step by step, a list, a sickness, two not speaking, a toast gone wrong
        new = pg.evaluate("""() => { const T = ST.T, W = ST.W, last = (f) => { for (let i = T.E.length - 1; i >= 0; i--) if (ST.visible(T.E[i], ST.APP.now()) && f(T.E[i])) return T.E[i].i; return null; }, who = (f) => { const i = T.live.find((x) => ST.age(T.P[x], T.day) >= 18 && f(T.P[x])); return i == null ? null : i; };
          return { ev: [['versions', last((e) => { const v = W.versions(e); return v && v.vs[0].ids.length > 3; })], ['deer', last((e) => e.k === 'crash' && e.x.deer && W.versions(e))], ['ladder', last((e) => e.k === 'argue' && e.x.st >= 4 && e.x.ob >= 0)], ['toast', last((e) => e.k === 'wedding' && e.x.tt)], ['told', last((e) => e.k === 'toldat')], ['ledger', last((e) => e.k === 'predcheck')]],
            who: [['list', who((p) => W.list(p).length > 1) || who((p) => W.list(p).length)], ['sick', who((p) => W.sick(p))], ['notspeaking', who((p) => p.ns && ST.here(T.P[p.ns[0]]))], ['unsaid', who((p) => p.un)]], said: who((p) => ST.saidBy(p).length > 2),
            tie: (() => { for (const i of T.live) { const p = T.P[i]; for (const k in p.r) if (p.r[k][0] < -30 && T.P[+k] && !T.P[+k].d) return p.id + ':' + k; } return null; })() }; }""")
        for nm, i in new['ev']:
            if i is not None: act('event', i); shot('s17-' + nm, True)
        for nm, i in new['who']:
            if i is not None: act('person', i); act('tab', 'now'); shot('s17-' + nm, True)
        # The supper table, a speech at a funeral and a toast, and the "Not well" card (nobody down with anything that day: one lent for the picture and given back).
        sp = pg.evaluate("""() => { const T = ST.T, now = ST.APP.now(), d = ST.UI.supperDay(now); let best = null, bn = -1;
          T.H.forEach((h) => { if (h.gone || h.m.length < 3) return; const s = ST.Z.supper(T, h, d); if (!s || s.none || s.seats.length < 2) return; const n = s.lines.length + s.quiet.length * 4 + (s.away.length ? 2 : 0) + (s.chair ? 2 : 0); if (n > bn) { bn = n; best = h.i + ':' + d; } });
          const last = (k) => { for (let i = T.E.length - 1; i >= 0; i--) { const e = T.E[i]; if (e.k === k && ST.visible(e, now) && ST.Z.speech(T, e)) return e.i; } return null; }; return { sup: best, fun: last('funeral'), wed: last('wedding'), spoke: last('spoke') }; }""")
        if sp['sup']: act('hh', sp['sup'].split(':')[0]); act('supper', sp['sup']); shot('s17-supper'); pg.evaluate("() => { const e = document.querySelector('#sheet .secret-card, .sheet .secret-card'); if (e) e.scrollIntoView({ block: 'end' }); }"); shot('s17-supper-quiet'); act('closesheet')
        else: errors.append('no supper table to look at')
        for nm in ['fun', 'wed', 'spoke']:
            if sp[nm] is not None: act('event', sp[nm]); act('speech', sp[nm]); shot('s17-speech-' + nm); act('closesheet')
        ill = pg.evaluate("""() => { const T = ST.T, live = T.live.map((i) => T.P[i]); let p = live.find((x) => ST.W.sick(x)); if (p) return p.id; const e = T.E[T.E.length - 1], mk = (x, by) => { x.cg0 = x.cg; x.cg = ['flu', T.day - 2, by, 1, e.i, T.day - 1, T.day + 4, 'home']; };
          const h = T.H.find((x) => !x.gone && x.m.length > 1 && x.m.every((i) => T.P[i].cg === null)); if (!h) return null; mk(T.P[h.m[0]], -1); mk(T.P[h.m[1]], h.m[0]); return h.m[1]; }""")
        if ill is not None: act('person', ill); act('tab', 'now'); pg.evaluate("() => { const e = document.querySelector('.sickcard'); if (e) e.scrollIntoView({ block: 'center' }); }"); shot('s16-not-well')
        if pg.evaluate("!document.querySelector('.sickcard')"): errors.append('no Not well card to look at')
        pg.evaluate("() => { ST.T.live.forEach((i) => { const p = ST.T.P[i]; if (p.cg0 !== undefined) { p.cg = p.cg0; delete p.cg0; } }); }")
        if new['said'] is not None: act('person', new['said']); act('tab', 'ties'); shot('s17-said', True)
        if new['tie']: act('person', new['tie'].split(':')[0]); act('tie', new['tie']); shot('s17-tie'); act('closesheet')
        act('wheel', 'town')
        act('go', 'search'); pg.fill('#sq', 'flood'); shot('search'); pg.fill('#sq', 'mill 19'); shot('search-2')
        act('wheel', 'more'); shot('more', True)
        for s in ['records', 'biz', 'families']: act('go', s); shot(s, True)
        act('family', ids['ln']); shot('family', True)
        # the deeper layers
        x = pg.evaluate("""() => { const T = ST.T, P = ST.P, live = T.live.map(P), now = ST.APP.now();
          const pick = (f) => { const p = live.find(f); return p ? p.id : null; };
          const gk = (k) => { const g = T.G.find((g) => !g.gone && g.k === k); return g ? g.i : null; };
          const cs = T.cases.filter((c) => c.jury).pop() || T.cases[T.cases.length - 1];
          const k = (y) => { const l = T.L.find((z) => z.k === y); return l ? l.i : null; };
          return { skilled: pick((p) => p.hb && Object.keys(p.hb).length >= 2 && (p.hc || []).length && (p.g || []).length), kid: pick((p) => p.st === 'student' && ST.age(p, T.day) > 9 && p.gp != null),
            will: pick((p) => p.will && p.will.c.length) || pick((p) => p.will), prom: (T.W.filter((w) => w.k !== 'vote' && !P(w.a).d && !P(w.a).aw).pop() || {}).a, debt: (T.D.filter((d) => !P(d.a).d && !P(d.a).aw).pop() || {}).a,
            hh: (T.H.find((h) => !h.gone && h.truck && (h.hl || []).length && T.L[h.pl] && T.L[h.pl].k === 'home') || {}).i, vfd: gk('vfd'), coffee: gk('coffee'), league: gk('league'), cs: cs ? cs.i : null,
            police: k('police'), hall: k('hall'), school: k('school'), grocery: k('grocery'), nick: pick((p) => p.nk) }; }""")
        print('deeper ids', x)
        for key in ['skilled', 'kid', 'nick']:
            if x[key] is not None: act('person', x[key]); shot('deep-person-' + key, True)
        for key in ['will', 'prom', 'debt']:
            if x[key] is not None: act('person', x[key]); act('tab', 'mind'); shot('deep-mind-' + key, True)
        if x['skilled'] is not None: act('diary', x['skilled']); shot('deep-diary', True)
        if x['kid'] is not None: act('diary', x['kid']); shot('deep-diary-kid', True)
        if x['hh'] is not None: act('hh', x['hh']); shot('deep-household', True)
        for key in ['police', 'hall', 'school', 'grocery']:
            if x[key] is not None: act('place', x[key]); act('place2', x[key]); shot('deep-place-' + key, True)
        act('go', 'groups'); shot('deep-groups', True)
        for key in ['vfd', 'coffee', 'league']:
            if x[key] is not None: act('group', x[key]); shot('deep-group-' + key, True)
        if x['cs'] is not None: act('case', x['cs']); shot('deep-case', True)
        act('go', 'legends'); shot('deep-legends', True); act('go', 'sayings'); shot('deep-sayings', True); act('go', 'animals'); shot('deep-animals', True)
        act('go', 'milford'); shot('deep-milford', True)
        act('wheel', 'map'); act('mz'); shot('deep-map-wide'); act('mz')
        act('go', 'settings'); act('reset'); shot('reset-sheet'); act('closesheet')
        act('go', 'towns'); shot('towns', True); act('go', 'code'); shot('code'); act('back')
        # the guide: every chapter draws, and every "try it" button lands on a real screen
        pg.evaluate("() => { ST.APP.S.tour = 0; }"); act('wheel', 'town'); shot('town-tour-card')
        act('tour', 'yes'); shot('guide', True)
        ng = pg.evaluate("ST.GUIDE.length"); tried = 0
        for i in range(ng):
            act('guide2', i); pg.wait_for_timeout(60)
            if i in (0, 1, 6, 7, 12, 14, 23, 24): shot('guide-%02d' % (i + 1), True)
            if 'Something went wrong' in pg.inner_text('#screen'): errors.append('guide chapter %d failed to draw' % i)
            nb = pg.evaluate("document.querySelectorAll('#screen > .wide').length")
            for b in range(nb):
                pg.evaluate("(b) => document.querySelectorAll('#screen > .wide')[b].click()", b); pg.wait_for_timeout(120)
                st = pg.evaluate("() => ({ s: ST.APP.V.screen, sheet: !!document.querySelector('.sheet.open, #sheet.open, .sheetwrap.open'), txt: document.querySelector('#screen').innerText.slice(0, 60) })")
                tried += 1
                if 'Something went wrong' in st['txt']: errors.append('guide %d button %d: broken screen' % (i, b))
                if st['s'] == 'guide': act('closesheet')
                else:
                    act('go', 'guide'); act('guide2', i); pg.wait_for_timeout(60)
        print('guide chapters', ng, 'try-it buttons pressed', tried)
        over = pg.evaluate("() => { const out = []; ST.GUIDE.forEach((c, i) => { ST.APP.V.screen = 'guide'; ST.APP.V.arg = i; document.querySelector('[data-act=closesheet]'); }); return out; }")
        # Emerald night: Today paused, the Time sheet, less motion, a person's three tabs, search
        pg.evaluate("() => { ST.APP.S.paused = true; }"); act('wheel', 'people'); act('wheel', 'town'); pg.wait_for_timeout(500); shot('today-paused')
        act('timesheet'); pg.wait_for_timeout(300); shot('time-sheet'); act('closesheet'); pg.evaluate("() => { ST.APP.S.paused = false; }")
        act('calmset'); act('wheel', 'people'); act('wheel', 'town'); shot('today-calm'); act('calmset')
        for t in ['now', 'ties', 'mind']:
            act('person', ids['adult']); act('tab', t); pg.wait_for_timeout(300); shot('person-' + t, True); act('back')
        # Stage 3A: a long life on the Story tab, bad blood on the People tab, a widow's family, homes with hooks, People by day group
        y = pg.evaluate("""() => { const live = ST.T.live.map(ST.P), now = ST.APP.now();
          const long = live.find((p) => ST.lifeOf(p, now).length > 14) || live[0], bb = live.find((p) => ST.W.grudges(p).length) || live[0];
          const wd = live.find((p) => ST.W.spouses(p).late.length && p.sp < 0) || live[0]; return { long: long.id, bb: bb.id, wd: wd.id }; }""")
        act('person', y['long']); act('tab', 'life'); pg.wait_for_timeout(300); shot('3a-story', True)
        act('person', y['bb']); act('tab', 'ties'); pg.wait_for_timeout(300); shot('3a-badblood', True)
        # the Bad blood section itself is far down a long People tab: scroll to it so it is in the picture
        pg.evaluate("() => { const b = document.querySelector('#screen [data-act=\"go\"][data-arg=\"badblood\"]'); if (b) b.scrollIntoView({ block: 'end' }); }"); shot('3a-badblood-section')
        act('person', y['wd']); pg.wait_for_timeout(300); shot('3a-widow-now'); act('tab', 'ties'); shot('3a-widow-family', True)
        act('wheel', 'people'); act('pseg', 'families'); pg.wait_for_timeout(300); shot('3a-homes'); act('pseg', 'people')
        # an empty search box first, or the mill chip shows "0 found" for a name typed earlier
        pg.evaluate("() => { ST.APP.V.pq = null; }"); act('pf', 'g:mill'); pg.wait_for_timeout(300); shot('3a-people-mill'); act('pf', 'all')
        # Stage 3B: a death's story page (who it touches, what came of it), the Ledger's year, Past years as decades
        z = pg.evaluate("""() => { const T = ST.T, P = ST.P, now = ST.APP.now();
          const d = T.E.filter((e) => e.k === 'death' && P(e.w[0]) && P(e.w[0]).dEv === e.i && ST.visible(e, now) && P(e.w[0]).wid0 != null && P(P(e.w[0]).wid0) && !P(P(e.w[0]).wid0).d).pop() || T.E.filter((e) => e.k === 'death').pop();
          const c = T.E.filter((e) => e.m >= 3 && ST.chain(e).length >= 3 && ST.visible(e, now)).pop() || d; return { d: d.i, c: c.i }; }""")
        act('event', z['d']); pg.wait_for_timeout(300); shot('3b-death', True)
        act('event', z['c']); pg.wait_for_timeout(300); shot('3b-chain', True)
        act('wheel', 'paper'); act('nseg', 'ledger'); act('pr', 'year'); pg.wait_for_timeout(300); shot('3b-ledger-year', True)
        act('pr', 'all'); pg.wait_for_timeout(300); shot('3b-decades', True); act('pr', 'week')
        # Stage 3C: Town at a glance, Only you know (sealed, one opened, the favorite children), Bad blood
        act('wheel', 'more'); pg.wait_for_timeout(300); shot('3c-town-glance')
        act('go', 'secrets'); pg.wait_for_timeout(300); shot('3c-secrets', True)
        k = pg.evaluate("() => { const b = document.querySelector('#screen [data-act=\"unseal\"]'); return b ? b.dataset.arg : null; }")
        if k: act('unseal', k); pg.wait_for_timeout(500); shot('3c-secret-open')
        act('schip', 'favs'); pg.wait_for_timeout(300); shot('3c-secrets-favs'); act('schip', 'all')
        act('wheel', 'more'); act('go', 'badblood'); pg.wait_for_timeout(300); shot('3c-badblood', True)
        act('wheel', 'more'); act('glance', 'retired'); pg.wait_for_timeout(300); shot('3c-glance-retired'); act('pf', 'all')
        act('go', 'search'); pg.wait_for_timeout(200)
        pg.fill('#sq', 'ward') if pg.is_visible('#sq') else None; pg.wait_for_timeout(500); shot('search-ward'); act('back')
        # S0.5-A: the tester's tools. A held row's flag sheet, Testing with two flags, a flag's page, a problem, the crash card.
        act('wheel', 'people'); pg.wait_for_timeout(200)
        pg.evaluate("() => ST.APP.TOOLS.flagFor(document.querySelector('#screen .row[data-act=\"person\"]'))"); act('flagpick', 'sense'); shot('y1-flag-sheet')
        if pg.is_visible('#flagnote'): pg.fill('#flagnote', 'She is far too young to run the store.')
        act('flagsave'); act('wheel', 'town'); act('flag'); act('flagpick', 'often'); act('flagsave')
        pg.evaluate("() => { ST.APP.note(new Error('A test problem for the pictures'), 'the button ccard', null, true); ST.APP.t0 = Date.now() + 1000; ST.APP.S.crashSeen = 0; }")
        act('wheel', 'people'); act('wheel', 'town'); shot('y1-crash-card'); act('crashok')
        act('wheel', 'more'); act('go', 'settings'); act('go', 'testing'); shot('y1-testing', True)
        fid = pg.evaluate("() => ST.APP.TOOLS.flags()[1].id"); act('tflag', fid); shot('y1-flag-page', True); act('back')
        pid = pg.evaluate("() => ST.APP.TOOLS.diary()[0].id"); act('tprob', pid); shot('y1-problem', True); act('back'); act('back')
        # S0.5-B: the health check's twin row, with an answer kept (a different town, for the picture).
        pg.evaluate("() => ST.APP.TOOLS.store.put('twin', [{ build: String(ST.APP.BUILD), at: Date.now(), ok: false, agree: 20, differ: 40, years: 3 }])")
        act('go', 'health'); shot('y1-health-twin', True); act('back')
        # S0.6-A: the laws of the town on the health check: run it and open Bodies, then one law broken (a fake answer) with
        # its person, and the repairs this phone made.
        pg.evaluate("() => ST.APP.TOOLS.store.put('repairs', { nickname: [2, String(ST.APP.BUILD)], secretout: [1, String(ST.APP.BUILD)] })")
        act('go', 'health'); act('hcgo'); pg.wait_for_function("() => ST.APP.V.hc && !ST.APP.V.hc.busy", timeout=180000)
        act('lawg', 'b'); shot('y2-health-laws', True)
        # S0.7-A: the Money group, where the ledger's two laws say Checked on the computer.
        act('lawg', 'm'); shot('y3-health-money', True); act('lawg', 'b')
        pg.evaluate("() => { const V = ST.APP.V, L = JSON.parse(JSON.stringify(V.hc.laws)), id = ST.T.live[3]; L.ok = L.ok.filter((x) => x !== 'b-grown-student'); L.broken.push({ id: 'b-grown-student', group: 'b', words: ST.LAWS.byId('b-grown-student').words, who: [[id]], what: [ST.full(ST.P(id)) + ' is ' + ST.age(ST.P(id), ST.T.day) + ' and still in school'], n: 1 }); V.hc.laws = L; ST.APP.draw(false); }")
        shot('y2-health-broken', True); act('lawg', 'b'); act('back')
        # S0.5-C: the tester's clipboard. Tester on, a few answers (one Wrong with a note), the page and the Settings row.
        pg.evaluate("() => { ST.APP.S.tester = true; const T = ST.APP.TOOLS; T.setStep('buzz', 'ok'); T.setStep('calm', 'skip'); T.setStep('lefty', 'wrong', 'The toast stayed on the right.'); T.setStep(T.allSteps()[0].id, 'ok'); }")
        act('go', 'tester'); shot('y1-tester', True); act('back')
        # S1.3-C: Testing's This phone pages, with a speed log and a planning log made up for the pictures, and the slow tip on Today.
        pg.evaluate("() => { const T = ST.APP.TOOLS, now = Date.now(), sp = []; for (let i = 0; i < 40; i++) sp.push({ at: now - (40 - i) * 60000, speed: i < 25 ? 43200 : 10080, msDay: i < 25 ? 180 + (i % 7) * 20 : 60 + (i % 5) * 8, lag: i < 25 && i % 3 === 0 ? 0.3 : 0.05 }); T.store.put('speed', sp); T.store.put('plans', [{ at: now - 3600000, n: 4, p: 1, f: 12, ms: 900, days: 90, of: 90, cut: 0 }, { at: now - 600000, n: 2, p: 1, f: 6, ms: 2010, days: 31, of: 90, cut: 1 }]); }")
        act('go', 'testing'); shot('y5-testing', True); act('go', 'tclosed'); shot('y5-closed', True); act('back'); act('go', 'tspeed'); shot('y5-speed', True); act('back'); act('back')
        sp0 = pg.evaluate("() => ST.APP.S.paused ? -1 : ST.APP.S.speed"); act('setspeed', 43200)
        pg.evaluate("() => { ST.APP.S.slowTip = 1; ST.APP.S.slowAt = 43200; }"); act('wheel', 'town'); shot('y5-slow-tip'); act('slowok')
        if sp0 > 0: act('setspeed', sp0)
        act('wheel', 'more')
        # S20 and S21: a car's page and one on blocks, a thing, a piece of paper, the kitchen table on a short month, an estate sale,
        # Out in the woods, a garden, a herd, late paychecks and who does what.
        ids = pg.evaluate("""() => { const T = ST.T, W = ST.W, o = {}, last = (k) => { const e = T.E.filter((x) => x.k === k).pop(); return e ? e.i : null; }; W.use(ST.APP);
          const V = T.V || [], own = V.filter((v) => !v.at).sort((a, b) => b.own.length - a.own.length || a.i - b.i)[0], car = V.filter((v) => !v.at && ST.isCar(v))[0], blk = T.L.find((l) => l.blk && l.hh.length), th = (T.thg || []).slice().sort((a, b) => b.hist.length - a.hist.length || a.i - b.i)[0];
          o.vehicle = own ? own.i : null; o.car = car ? car.i : null; o.blocks = blk ? blk.blk : null; o.blkhome = blk ? blk.i : null; o.thing = th ? th.i : null;
          ['shortmonth', 'estatesale', 'latepay', 'chorefight', 'wedding', 'laidoff'].forEach((k) => { o[k] = last(k); });
          const g = T.L.find((l) => l.gdn && l.hh.length && l.asp) || T.L.find((l) => l.gdn && l.hh.length), f = T.L.find((l) => l.k === 'farm' && l.biz && !l.biz.closed && l.biz.hd); o.garden = g ? g.i : null; o.herd = f ? f.i : null; o.month = g ? T.H[g.hh[0]].m[0] : null; return o; }""")
        for k, a in [('vehicle', 'vehicle'), ('car', 'vehicle'), ('blocks', 'vehicle'), ('thing', 'thing'), ('shortmonth', 'event'), ('estatesale', 'event'), ('latepay', 'event'), ('chorefight', 'event'), ('garden', 'place'), ('blkhome', 'place'), ('herd', 'place')]:
            if ids[k] is None: print('S20-S21: no', k, 'in this town'); continue
            act('wheel', 'town'); act(a, ids[k]); shot('s21-' + k, True)
            if a == 'vehicle' and pg.evaluate("() => [...document.querySelectorAll('#screen h1, #screen .ttl')].some((e) => e.scrollWidth > e.clientWidth + 2)"): errors.append('a title cut off on the page of a ' + k)
        for k in ['wedding', 'laidoff']:
            if ids[k] is not None and pg.evaluate("(i) => !ST.Z.papers(ST.T, ST.T.ei[i]).none", ids[k]): act('wheel', 'town'); act('event', ids[k]); act('papers', ids[k]); shot('s21-paper-' + k); act('closesheet')
        if ids['month'] is not None:
            pg.evaluate("(i) => { window.__fol = ST.T.follow; ST.T.follow = [i]; }", ids['month']); act('wheel', 'town'); act('hh', pg.evaluate("(i) => ST.P(i).hh", ids['month'])); shot('s21-month', True); pg.evaluate("() => { ST.T.follow = window.__fol; }")
        act('wheel', 'more'); pg.evaluate("() => { const e = [...document.querySelectorAll('#screen .lbl')].find((x) => /Out in the woods/.test(x.textContent)); if (e) e.scrollIntoView(); }"); shot('s21-woods')
        act('wheel', 'map'); shot('s21-map'); act('wheel', 'more')
        # What's new for this build (Town, Settings, What's new).
        act('go', 'news'); shot('y3-whatsnew', True); act('back')
        pg.evaluate("() => { ST.APP.t0 = Date.now(); }")
        act('go', 'settings'); shot('settings', True); act('themeauto'); shot('settings-months', True); act('month', '6'); act('lefty'); act('wheel', 'town'); shot('town-june-lefty')
        # time: an hour a minute for a few seconds, then a jump of 3 days as if the app had been closed
        pg.evaluate("() => { ST.APP.S.theme.auto = true; ST.APP.S.left = false; ST.APP.S.speed = 43200; }"); pg.wait_for_timeout(6000); shot('town-fast')
        pg.evaluate("() => { ST.APP.S.speed = 1; ST.APP.S.seen = ST.APP.now(); ST.APP.S.lastReal = Date.now() - 3 * 86400000; document.dispatchEvent(new Event('visibilitychange')); }"); shot('town-after-3-days'); act('wheel', 'catch'); shot('catch-visit')
        # Stage 4A: Catch up as cards, a group card, the finish line and the list
        act('ccard', 'next'); pg.wait_for_timeout(500); shot('catch-card-2')
        g = pg.evaluate("() => ST.UI.catchItems(ST.APP).items.findIndex((x) => x.kind !== 'one')")
        if g >= 0: pg.evaluate("(g) => { ST.APP.V.ccard = g; ST.APP.redraw(); }", g); shot('catch-group')
        pg.evaluate("() => { ST.APP.V.ccard = ST.UI.catchItems(ST.APP).items.length - 1; ST.APP.redraw(); }"); act('ccard', 'next'); pg.wait_for_timeout(700); shot('catch-end')
        if 'All caught up' not in pg.inner_text('#screen .cdeck .pcard[data-d="0"]'): errors.append('Catch up did not end on All caught up')
        act('ccard', 'list'); shot('catch-list', True); act('ccard', 'cards')
        act('ccard', 'done'); pg.wait_for_timeout(300)
        if pg.evaluate("ST.APP.V.screen !== 'town' || !!ST.APP.V.away"): errors.append('leaving Catch up after All caught up did not clear Since you left')
        # Stage 4B: skipping a week from the Time sheet, while it runs and on its end card; then a day in Less motion
        act('speed'); pg.wait_for_timeout(300); shot('time-sheet'); act('closesheet')
        act('skipd', 7); pg.wait_for_timeout(1300); shot('skip-week-running')
        if pg.evaluate("ST.APP.V.screen") != 'skipping': errors.append('skipping a week did not show the skipping screen')
        pg.wait_for_function("!ST.APP.V.busy", timeout=60000); pg.wait_for_timeout(600); shot('skip-week-end', True)
        if pg.evaluate("!!document.querySelector('#screen [data-act=\"skipsee\"]')"):
            act('skipsee'); pg.wait_for_timeout(300)
            if pg.evaluate("ST.APP.V.screen") != 'event': errors.append('See what happened did not open the story')
        act('wheel', 'town'); pg.evaluate("() => { ST.APP.S.calm = true; ST.APP.V.away = null; }"); act('skipd', 1)
        pg.wait_for_function("!ST.APP.V.busy", timeout=60000); shot('skip-day-end-calm')
        # S0.5-0: the skip end card and its row of names fit the screen's width (a small phone once cut the third name off).
        # The end card is shown again over a story with the most people in it, so the row of names is as long as it gets.
        pg.evaluate("() => { const T = ST.T, V = ST.APP.V; let best = null, bn = 0; for (let i = T.E.length - 1; i >= 0 && i > T.E.length - 400; i--) { const e = T.E[i], n = e.w.filter((id) => ST.P(id) && ST.here(ST.P(id))).length; if (e.m >= 2 && n > bn) { best = e; bn = n; } } if (best && V.skipEnd) { V.skipEnd.i = best.i; ST.APP.redraw(); } }")
        pg.wait_for_timeout(300); shot('skip-end-many-names')
        fit = pg.evaluate("() => [...document.querySelectorAll('#screen .skipcard, #screen .skipcard .who')].filter((c) => c.scrollWidth > c.clientWidth + 1 || c.getBoundingClientRect().right > innerWidth + 1).map((c) => c.className)")
        if fit: errors.append('the skip end card is wider than the screen: ' + ', '.join(fit))
        pg.evaluate("() => { ST.APP.S.calm = false; }"); act('wheel', 'town'); pg.evaluate("() => { ST.APP.V.away = null; }")
        # The busiest screens again in Less motion with the left hand, then with Larger text: Catch up cards (a single
        # story and a group), the deck, the skipping screen while it runs and at its end, Today and the Ledger.
        act('calmset'); act('lefty')
        act('wheel', 'catch'); act('range', 'month'); shot('catch-calm-lefty')
        g = pg.evaluate("() => ST.UI.catchItems(ST.APP).items.findIndex((x) => x.kind !== 'one')")
        if g >= 0: pg.evaluate("(g) => { ST.APP.V.ccard = g; ST.APP.redraw(); }", g); shot('catch-group-calm-lefty')
        act('wheel', 'town'); act('meet', 'all'); shot('deck-calm-lefty'); act('wheel', 'town')
        act('skipd', 7); pg.wait_for_timeout(700); shot('skip-running-calm-lefty')
        pg.wait_for_function("!ST.APP.V.busy", timeout=60000); shot('skip-end-calm-lefty')
        act('wheel', 'town'); act('calmset'); act('lefty'); pg.evaluate("() => { ST.APP.V.away = null; }")
        act('textsize', 1.3); act('wheel', 'town'); shot('today-text-larger')
        act('meet', 'all'); shot('deck-text-larger'); act('wheel', 'town')
        act('wheel', 'catch'); act('range', 'month'); shot('catch-text-larger'); act('wheel', 'town')
        act('pr2', 'week'); shot('ledger-text-larger'); act('textsize', 0); act('wheel', 'town')
        plan = pg.evaluate("() => { ST.APP.S.away = 30; ST.T.follow = ST.T.live.slice(0, 90); document.dispatchEvent(new Event('pagehide')); window.dispatchEvent(new Event('pagehide')); const before = ST.T.day + ':' + ST.T.E.length; const j = JSON.parse(window.Native.planned || '[]'); return { n: j.length, first: j[0] || null, same: before }; }")
        print('alerts planned', plan)
        # reload: the town comes back from storage
        size = pg.evaluate("() => { try { localStorage.setItem('smalltown.town', ST.pack()); return ST.pack().length; } catch (e) { return -1; } }")
        pg.reload(); pg.wait_for_timeout(1200); shot('after-reload')
        print('saved bytes', size, 'screen after reload', pg.evaluate("ST.APP.V.screen"), 'people', pg.evaluate("ST.T ? ST.T.live.length : 0"))
        # rewind: the same town comes back exactly as it was on the first day
        sig0 = pg.evaluate("() => ST.T.seed + ':' + ST.T.start + ':' + ST.T.name")
        pg.evaluate("() => { for (let i = 0; i < 40; i++) ST.stepDay(); }")
        act('go', 'settings'); act('reset'); act('reset2', 'rewind'); pg.wait_for_timeout(800); shot('rewinding')
        pg.wait_for_function("ST.APP.V.screen === 'town' && !ST.APP.V.busy", timeout=120000); shot('rewound')
        r1 = pg.evaluate("() => ({ sig: ST.T.seed + ':' + ST.T.start + ':' + ST.T.name, day: ST.dateStr(ST.T.day), ev: ST.T.E.length, people: ST.T.live.length, first: ST.full(ST.P(ST.T.live[0])) })")
        act('go', 'settings'); act('reset'); act('reset2', 'rewind'); pg.wait_for_function("ST.APP.V.screen === 'town' && !ST.APP.V.busy", timeout=120000)
        r2 = pg.evaluate("() => ({ sig: ST.T.seed + ':' + ST.T.start + ':' + ST.T.name, day: ST.dateStr(ST.T.day), ev: ST.T.E.length, people: ST.T.live.length, first: ST.full(ST.P(ST.T.live[0])) })")
        print('rewind', sig0 == r1['sig'], r1, 'same twice:', r1 == r2)
        if r1 != r2: errors.append('rewinding twice gave two different towns')
        act('go', 'settings'); act('reset'); act('reset2', 'fresh'); pg.wait_for_function("ST.APP.V.screen === 'town' && !ST.APP.V.busy", timeout=120000)
        print('fresh past', pg.evaluate("() => ({ name: ST.T.name, seed: ST.T.seed, first: ST.full(ST.P(ST.T.live[0])) })"))
        # a town saved by the previous build still opens and keeps going
        if os.path.exists('/tmp/old-town.json'):
            old = open('/tmp/old-town.json').read()
            pg.evaluate("(s) => { ST.T = null; localStorage.setItem('smalltown.town', s); }", old)
            pg.add_init_script("window.__keep = 1")
            pg.reload(); pg.wait_for_timeout(2500); shot('old-save', True)
            print('old save:', pg.evaluate("() => ({ screen: ST.APP.V.screen, day: ST.dateStr(ST.T.day), people: ST.T.live.length, groups: ST.T.G.length })"))
            act('wheel', 'more'); shot('old-save-more'); act('go', 'milford'); shot('old-save-milford'); act('go', 'legends'); shot('old-save-legends'); act('wheel', 'map'); shot('old-save-map')
        if wide: print('wider than the phone (%dpx):' % W, ', '.join(wide[:12]))
        br.close()
finally:
    srv.terminate()
print(len(os.listdir(out)), 'screenshots in', out)
if errors:
    print('ERRORS:'); [print(' ', e) for e in errors[:20]]; sys.exit(1)
print('No page errors.')
