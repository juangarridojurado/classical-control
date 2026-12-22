"""Regression tests: check that a change in the source code does not change what the tools do.

    python3 tests/regression.py record      # store the current behaviour as the reference
    python3 tests/regression.py check       # compare the current HTML files with the reference
    options: --tool NAME (repeatable), --jobs N, --html DIR, --ref DIR

Each tool is opened in Chrome (desktop and phone sizes) and every example, control, drag, share link
and language is exercised. After each step the test stores the texts, the state of the controls and
all the drawing operations of every plot, plus some screenshots. Needs: pip install playwright pillow
"""
import argparse, glob, hashlib, io, json, os, sys, time, zipfile, zlib
from concurrent.futures import ProcessPoolExecutor
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
SIZES = {'desktop': (1300, 900), 'phone': (390, 844)}
TOL = 2e-3                                            # pixels / plotted units
EXPRESSIONS = ['5/((s+1)(s+2)(s+4))', '(s+3)/(s(s^2+2s+5))', '2/(s+1)^3', '1,5(1-0.5s)/(s^2+0.8s+1)',
               '4/s^2', '-2/(3s+1)', '7', 's^2/(s+1)', '1/(s', '3/(s+x)', '1/0', '']

# extra situations for the drag tests: (settings as in a share link, index of the button to press or None)
SITUATIONS = {
    'nyquist-stability': [('mv=1', None), ('', 3)],
    'root-locus': [('cin=(s%2B3)/(s%2B6)&nK=4', None), ('cXi=1&cWd=1&cWn=1&cSg=1', 4)],
    's-plane-time-response': [('', 1), ('', 2), ('', 3), ('hasP=1&hasZ=1&dec=1', None), ('', 4)],
    'bode-controller-design': [('', 5), ('', 7)],
    'angle-magnitude-conditions': [('lr=1&cWd=1&cWn=1&cSg=1', 1)],
    'laplace-3d-surface': [('', 6), ('logw=1&phase=1', None)],
    'pid-tuning-rules': [('mK=1.5&mL=2&mT=10&showS=1', None), ('proc=f&nz=0.5', None)],
    'nonlinear-vs-linearized': [('', 2)],
    'phase-margin-response': [('cc=1', None), ('', 3)],
    'frequency-response': [('nL=1&tr=1', 1)],
}


class Session:
    """One tool open at one size; self.steps collects name -> state."""

    def __init__(self, browser, path, size, steps, shots, pool):
        w, h = SIZES[size]
        self.size, self.path, self.steps, self.shots, self.pool = size, path, steps, shots, pool
        self.ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=size == 'phone',
                                       is_mobile=size == 'phone', device_scale_factor=1, locale='es-ES', color_scheme='light')
        self.ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
        self.ctx.add_init_script(path=os.path.join(HERE, 'instrument.js'))
        self.page = self.ctx.new_page()
        self.cdp = self.ctx.new_cdp_session(self.page)

    def open(self, query=''):
        self.page.goto('file://' + self.path + query)
        self.settle(200)

    def js(self, code, arg=None):
        return self.page.evaluate(code, arg)

    def settle(self, ms=48):
        self.js('ms=>__T.settle(ms)', ms)

    def snap(self, name):
        key = f'{self.size}/{name}'
        assert key not in self.steps, key
        st = self.steps[key] = self.js('()=>__T.state()')
        for c in st['canvases'].values():             # identical drawings are stored once, compressed
            raw = c['ops'].encode(); c['ops'] = h = hashlib.md5(raw).hexdigest()[:12]
            if h not in self.pool: self.pool[h] = zlib.compress(raw, 6)

    def shot(self, name):
        self.shots[f'{self.size}-{name}'] = self.page.screenshot(full_page=True, animations='disabled')

    def set(self, idx, value):
        """Set the idx-th control of <main> as a user would."""
        self.js('''([i,v])=>{const e=document.querySelectorAll('main input,main select,main textarea')[i];
          if(e.type==='checkbox'||e.type==='radio'){if(e.checked!==v)e.click();return}
          e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}''', [idx, value])
        self.settle()

    def drag(self, cv, x, y, dx, dy, name):
        self.js("id=>document.getElementById(id).scrollIntoView({block:'center'})", cv)
        self.settle(16)
        r = self.js("id=>{const r=document.getElementById(id).getBoundingClientRect();return [r.left,r.top]}", cv)
        X, Y = r[0] + x, r[1] + y
        path = [(X + dx * k / 4, Y + dy * k / 4) for k in range(1, 5)]
        if self.size == 'desktop':
            m = self.page.mouse
            m.move(X, Y); m.down()
            for p in path: m.move(*p)
            self.settle(); self.snap(name + ' (dragging)')
            m.up(); self.settle(); self.snap(name + ' (released)')
            m.move(2, 2)
        else:
            t = lambda kind, pts: self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': a, 'y': b} for a, b in pts]})
            t('touchStart', [(X, Y)])
            for p in path: t('touchMove', [p])
            t('touchEnd', [])
            self.settle(); self.snap(name + ' (released)')
        self.settle()


CONTROLS = '''()=>[...document.querySelectorAll('main input,main select,main textarea')].map((e,i)=>({i,id:e.id||'#'+i,type:e.tagName==='SELECT'?'select':e.type,
  off:e.disabled||!e.offsetParent,min:+e.min,max:+e.max,value:e.value,checked:e.checked,options:e.options?[...e.options].map(o=>o.value):[]}))'''
BUTTONS = '''()=>[...document.querySelectorAll('main button')].map((b,i)=>({i,text:b.textContent.trim().slice(0,40),off:b.disabled||!b.offsetParent,pressed:b.getAttribute('aria-pressed')}))'''


def exercise_controls(s, tag):
    for c in s.js(CONTROLS):
        if c['off']: continue
        cid = f"{tag}{c['id']}"
        if c['type'] == 'range':
            values = [c['min'] + (c['max'] - c['min']) * f for f in (0, .15, .6, 1)]
        elif c['type'] == 'number':
            v = float(c['value'] or 1)
            values = [round(v * 1.3 + .1, 4), round(v * .4, 4), 0, -1, '']
        elif c['type'] == 'checkbox': values = [not c['checked']]
        elif c['type'] == 'select': values = [o for o in c['options'] if o != c['value']]
        elif c['type'] == 'text': values = EXPRESSIONS
        else: continue
        for v in values:
            s.set(c['i'], v if isinstance(v, bool) else str(v))
            s.snap(f'{cid}={v}')
        s.set(c['i'], c['checked'] if c['type'] == 'checkbox' else c['value'])
        s.snap(f'{cid} restored')


def exercise_drags(s, tag, reopen):
    for cv in s.js("()=>[...document.querySelectorAll('main canvas')].map(c=>c.id)"):
        reopen()
        s.js("id=>document.getElementById(id).scrollIntoView({block:'center'})", cv)
        for n, (x, y, why) in enumerate(s.js('id=>__T.targets(id)', cv)):
            for dx, dy in ((36, -28), (-44, 32), (0, 0)):  # (0, 0): click or short tap
                reopen()
                s.drag(cv, x, y, dx, dy, f'{tag}drag {cv} #{n} {why} {dx:+d},{dy:+d}')


def run_tool(job):
    path, only = job
    name = os.path.basename(path)[:-5]
    steps, shots, pool, t0 = {}, {}, {}, time.time()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--force-color-profile=srgb', '--font-render-hinting=none'])
        for size in SIZES:
            s = Session(b, path, size, steps, shots, pool)
            s.open(); s.snap('start'); s.shot('start-es')
            for lang in ('en', 'zh'):
                s.open('?lang=' + lang); s.snap('lang ' + lang)
                if s.js("()=>!!document.getElementById('hbtn')"):
                    s.js("()=>document.getElementById('hbtn').click()"); s.settle()
                    s.js("()=>__T.state()"); steps[f'{size}/help {lang}'] = {'text': s.js("()=>document.getElementById('hlp').innerText.split('\\n').filter(Boolean)")}
                s.shot('start-' + lang)
            s.open('?lang=es')
            if name != 'index':
                s.js("()=>document.getElementById('hbtn').click()"); s.settle()
                steps[f'{size}/help es'] = {'text': s.js("()=>document.getElementById('hlp').innerText.split('\\n').filter(Boolean)")}
                s.open('?lang=es')
                # every button from the initial state (examples, selectors, play, reset...)
                buttons = [x for x in s.js(BUTTONS) if not x['off']]
                for x in buttons:
                    s.open('?lang=es')
                    s.js("i=>document.querySelectorAll('main button')[i].click()", x['i']); s.settle(400)
                    s.snap(f"button {x['i']} {x['text']}")
                    if x['pressed'] is not None: s.shot(f"button-{x['i']}")
                    # share link: reopening it must give the same state
                    s.js("()=>document.getElementById('sbtn').click()"); s.settle()
                    url = s.js("()=>document.getElementById('shu').value")
                    q = '?' + url.split('?')[1] if '?' in url else ''
                    steps[f"{size}/share {x['i']}"] = {'text': [q]}
                    s.open((q + '&' if q else '?') + 'lang=es'); s.snap(f"share {x['i']} reopened")
                    if size == 'desktop' and x['pressed'] is not None:
                        s.open('?lang=es'); s.js("i=>document.querySelectorAll('main button')[i].click()", x['i']); s.settle(400)
                        exercise_controls(s, f"after button {x['i']}: ")
                s.open('?lang=es'); exercise_controls(s, '')
                exercise_drags(s, '', lambda: s.open('?lang=es'))
                for k, (query, button) in enumerate(SITUATIONS.get(name, [])):
                    def reopen():
                        s.open('?lang=es' + ('&' + query if query else ''))
                        if button is not None:
                            s.js("i=>document.querySelectorAll('main button')[i].click()", button); s.settle(400)
                    reopen(); s.snap(f'situation {k}'); s.shot(f'situation-{k}')
                    exercise_drags(s, f'situation {k}: ', reopen)
                # long run of the tools with animation or real-time simulation
                s.open('?lang=es')
                for k in range(3): s.settle(4000); s.snap(f'running {k}')
                if size == 'desktop':
                    for cv in s.js("()=>[...document.querySelectorAll('main canvas')].map(c=>c.id)"):
                        s.open('?lang=es'); box = s.page.locator('#' + cv).bounding_box()
                        s.page.locator('#' + cv).scroll_into_view_if_needed(); box = s.page.locator('#' + cv).bounding_box()
                        s.page.mouse.move(box['x'] + box['width'] * .4, box['y'] + box['height'] * .4); s.settle(); s.snap(f'hover {cv}')
                        s.page.mouse.wheel(0, -240); s.page.wait_for_timeout(120); s.settle(); s.snap(f'wheel {cv}')
            s.ctx.close()
        b.close()
    return name, {'steps': steps, 'pool': pool}, shots, time.time() - t0


# ---------- storage: one zip per tool, with the steps and each different drawing
def save(path, rec):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_LZMA) as z:
        put = lambda n, data: z.writestr(zipfile.ZipInfo(n), data, zipfile.ZIP_LZMA)
        put('steps.json', json.dumps(rec['steps'], ensure_ascii=False, separators=(',', ':')))
        keys = sorted(rec['pool'])
        put('drawings.json', '{' + ',\n'.join(f'"{k}":' + zlib.decompress(rec['pool'][k]).decode() for k in keys) + '}')


def load(path):
    with zipfile.ZipFile(path) as z:
        lines = z.read('drawings.json').decode()[1:-1].split(',\n')
        return {'steps': json.loads(z.read('steps.json')), 'pool': {l[1:13]: zlib.compress(l[15:].encode(), 1) for l in lines if l}}


def differ(a, b, tol=TOL):
    """First difference between two recorded values, or None."""
    if isinstance(a, bool) or isinstance(b, bool): return None if a is b else f'{a} -> {b}'
    if isinstance(a, (int, float)) and isinstance(b, (int, float)): return None if abs(a - b) <= tol else f'{a} -> {b}'
    if type(a) is not type(b): return f'{str(a)[:80]} -> {str(b)[:80]}'
    if isinstance(a, dict):
        for k in list(a) + [k for k in b if k not in a]:
            if k not in a or k not in b: return f'{k}: {"missing" if k in a else "new"}'
            d = differ(a[k], b[k], tol)
            if d: return f'{k}: {d}'
        return None
    if isinstance(a, list):
        for i, (x, y) in enumerate(zip(a, b)):
            d = differ(x, y, tol)
            if d: return f'[{i}] {d}'
        return None if len(a) == len(b) else f'length {len(a)} -> {len(b)}'
    return None if a == b else f'{str(a)[:80]} -> {str(b)[:80]}'


def compare(ref, new):
    bad, A, B = [], ref['steps'], new['steps']
    for k in list(A) + [k for k in B if k not in A]:
        if k not in A or k not in B: bad.append((k, 'step ' + ('missing' if k in A else 'new'))); continue
        a, b = A[k], B[k]
        d = differ({x: v for x, v in a.items() if x != 'canvases'}, {x: v for x, v in b.items() if x != 'canvases'}, 1e-9)
        for cid in a.get('canvases', {}):
            if d: break
            ca, cb = a['canvases'][cid], b['canvases'].get(cid)
            if cb is None: d = f'canvas {cid} missing'; break
            d = differ([ca['size'], ca['label']], [cb['size'], cb['label']])
            if not d and ca['ops'] != cb['ops']: d = differ(*(json.loads(zlib.decompress(x)) for x in (ref['pool'][ca['ops']], new['pool'][cb['ops']])))
            if d: d = f'canvas {cid}: {d}'
        if d: bad.append((k, d))
    return bad


def compare_shots(refdir, name, shots):
    from PIL import Image, ImageChops
    bad = []
    old = {os.path.basename(f)[len(name) + 2:-5]: f for f in glob.glob(os.path.join(refdir, 'screenshots', name + '--*.webp'))}
    for k in sorted(set(old) | set(shots)):
        if k not in old or k not in shots: bad.append(('screenshot ' + k, 'missing' if k in old else 'new')); continue
        a, b = Image.open(old[k]).convert('RGB'), Image.open(io.BytesIO(shots[k])).convert('RGB')
        if a.size != b.size: bad.append(('screenshot ' + k, f'size {a.size} -> {b.size}')); continue
        box = ImageChops.difference(a, b).getbbox()
        if box: bad.append(('screenshot ' + k, f'pixels differ in {box}'))
    return bad


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('mode', choices=['record', 'check'])
    ap.add_argument('--tool', action='append'); ap.add_argument('--jobs', type=int, default=2)
    ap.add_argument('--html', default=ROOT); ap.add_argument('--ref', default=os.path.join(HERE, 'reference'))
    a = ap.parse_args()
    files = [f for f in sorted(glob.glob(os.path.join(os.path.abspath(a.html), '*.html'))) if not a.tool or os.path.basename(f)[:-5] in a.tool]
    os.makedirs(os.path.join(a.ref, 'screenshots'), exist_ok=True)
    failed = 0
    with ProcessPoolExecutor(a.jobs) as ex:
        for name, new, shots, secs in ex.map(run_tool, [(f, None) for f in files]):
            steps, rf = new['steps'], os.path.join(a.ref, name + '.zip')
            nerr = sum(bool(s.get('errors')) for s in steps.values())
            info = f'{name:28s} {len(steps):5d} steps {len(shots):3d} screenshots {secs:5.0f} s'
            if a.mode == 'record':
                from PIL import Image
                for old in glob.glob(os.path.join(a.ref, 'screenshots', name + '--*.webp')): os.remove(old)
                for k, png in shots.items(): Image.open(io.BytesIO(png)).convert('RGB').save(os.path.join(a.ref, 'screenshots', f'{name}--{k}.webp'), lossless=True)
                save(rf, new)
                print(info, f'recorded, steps with JS errors: {nerr}', flush=True)
            else:
                bad = compare(load(rf), new) + compare_shots(a.ref, name, shots)
                failed += bool(bad)
                print(info, 'OK' if not bad else f'{len(bad)} DIFFERENCES', flush=True)
                for k, d in bad[:8]: print('     ', k, '|', d)
    sys.exit(bool(failed))


if __name__ == '__main__':
    main()
