"""Diagramas de bloques en SVG para el panel de ayuda (texto en el idioma de cada versión de la ayuda)."""

LBL = {
 'es': dict(SP='SP', e='error', OP='OP', d='carga d', PV='PV', n='ruido n', PVm='PV medida', proc='Proceso', sat='saturación',
            I='corrige la integral', u='u', us='u sat', R='R(s)', Y='Y(s)', model='Modelo'),
 'en': dict(SP='SP', e='error', OP='OP', d='load d', PV='PV', n='noise n', PVm='measured PV', proc='Process', sat='saturation',
            I='corrects the integral', u='u', us='u sat', R='R(s)', Y='Y(s)', model='Model'),
 'zh': dict(SP='设定值 SP', e='误差', OP='OP', d='负载 d', PV='PV', n='噪声 n', PVm='测量 PV', proc='过程', sat='饱和',
            I='修正积分项', u='u', us='u sat', R='R(s)', Y='Y(s)', model='模型'),
}


class Fig:
    def __init__(s, w, h):
        s.w, s.h, s.o = w, h, []

    def line(s, pts, arrow=True, dash=False):
        p = ' '.join(f'{x},{y}' for x, y in pts)
        s.o.append(f'<polyline points="{p}" fill="none" stroke="currentColor" stroke-width="1.5"'
                   + (' stroke-dasharray="5 4"' if dash else '') + (' marker-end="url(#bdA)"' if arrow else '') + '/>')

    def box(s, x, y, w, h, label, fs=14):
        s.o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="var(--card)" stroke="currentColor" stroke-width="1.5"/>')
        s.text(x + w / 2, y + h / 2 + fs * 0.36, label, 'middle', fs)

    def sum(s, x, y, signs):
        """signs: dict lado->signo, lados 'l','b','t'"""
        s.o.append(f'<circle cx="{x}" cy="{y}" r="10" fill="var(--card)" stroke="currentColor" stroke-width="1.5"/>')
        pos = {'l': (x - 15, y - 6), 'b': (x - 13, y + 21), 't': (x + 9, y - 12), 'r': (x + 15, y - 6)}
        for k, v in signs.items():
            px, py = pos[k]
            s.text(px, py, v, 'middle', 13)

    def text(s, x, y, t, anchor='start', fs=13):
        s.o.append(f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-size="{fs}" fill="currentColor">{t}</text>')

    def dot(s, x, y):
        s.o.append(f'<circle cx="{x}" cy="{y}" r="2.6" fill="currentColor"/>')

    def svg(s):
        return (f'<figure class="bd" style="max-width:{int(s.w*1.05)}px"><svg viewBox="0 0 {s.w} {s.h}" role="img" aria-hidden="true" style="color:var(--ink);font-family:inherit">'
                '<defs><marker id="bdA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
                '<path d="M0,0L10,5L0,10z" fill="currentColor"/></marker></defs>' + ''.join(s.o) + '</svg></figure>')


EXP = lambda base, sup: f'{base}<tspan dy="-6" font-size="10">{sup}</tspan><tspan dy="6"></tspan>'
GDEL = EXP('G(s)·e', '−Ls')


def loop(lang, proc='proc', twodof=False, noise=False, aw=False):
    L = LBL[lang]
    pl = L[proc] if proc in L else proc
    f = Fig(720, 200 if aw else (195 if noise else 160))
    y, yb = 62, (180 if aw else (135 if noise else 140))
    f.text(6, y - 8, L['SP'])
    if twodof:
        cx0, cx1 = 110, 190
        f.line([(6, y), (cx0, y)])
        f.box(cx0, y - 24, cx1 - cx0, 48, 'PID')
    else:
        f.line([(6, y), (78, y)])
        f.sum(90, y, {'l': '+', 'b': '−'})
        f.line([(100, y), (145, y)])
        f.text(104, y - 8, L['e'], 'start', 12)
        cx0, cx1 = 145, 205
        f.box(cx0, y - 22, cx1 - cx0, 44, 'PID')
    x = cx1
    if aw:
        f.line([(x, y), (262, y)])
        f.text(x + 6, y - 8, L['u'], 'start', 12)
        f.dot(230, y)
        f.o.append(f'<rect x="262" y="{y-22}" width="56" height="44" rx="6" fill="var(--card)" stroke="currentColor" stroke-width="1.5"/>'
                   f'<polyline points="270,{y+12} 280,{y+12} 300,{y-12} 310,{y-12}" fill="none" stroke="currentColor" stroke-width="1.5"/>')
        f.text(290, y + 38, L['sat'], 'middle', 11)
        f.line([(318, y), (378, y)])
        f.text(326, y - 8, L['OP'], 'start', 12)
        f.dot(345, y)
        # back-calculation: (u sat − u) → 1/Tt → integral
        ya = 118
        f.line([(345, y), (345, ya - 10)])
        f.sum(345, ya, {'l': '−', 't': '+'})
        f.line([(230, y), (230, ya), (335, ya)])
        f.line([(345, ya + 10), (345, ya + 23), (200, ya + 23)])
        f.box(150, ya + 10, 50, 26, '1/T<tspan font-size="10" dy="3">t</tspan>', 13)
        f.line([(175, ya + 10), (175, y + 22)])
        f.text(175, ya + 52, L['I'], 'middle', 11)
        xs = 390
    else:
        f.line([(x, y), (308, y)])
        f.text(x + 8, y - 8, L['OP'], 'start', 12)
        xs = 320
    f.sum(xs, y, {'l': '+', 't': '+'})
    f.line([(xs, 10), (xs, y - 10)])
    f.text(xs + 8, 20, L['d'], 'start', 12)
    px0 = xs + 40
    pw = 150
    f.line([(xs + 10, y), (px0, y)])
    f.box(px0, y - 24, pw, 48, pl, 14)
    xe = px0 + pw
    xo = 690
    f.line([(xe, y), (xo, y)])
    f.text(xo - 4, y - 8, L['PV'], 'end')
    xf = 650
    f.dot(xf, y)
    xin = 90 if not twodof else 150
    if noise:
        xn = 560
        f.line([(xf, y), (xf, yb), (xn + 10, yb)])
        f.sum(xn, yb, {'r': '+', 'b': '+'})
        f.line([(xn, yb + 48), (xn, yb + 10)])
        f.text(xn + 8, yb + 44, L['n'], 'start', 12)
        f.line([(xn - 10, yb), (xin, yb), (xin, y + (10 if not twodof else 24))])
        f.text(xn - 20, yb - 6, L['PVm'], 'end', 12)
    else:
        f.line([(xf, y), (xf, yb), (xin, yb), (xin, y + (10 if not twodof else 24))])
    if twodof:
        f.text(xin + 6, yb - 6 if not noise else yb - 22, '', 'start', 12)
    return f.svg()


def simple(lang, g='G(s)'):
    L = LBL[lang]
    f = Fig(520, 120)
    y = 45
    f.text(6, y - 8, L['R'])
    f.line([(6, y), (78, y)])
    f.sum(90, y, {'l': '+', 'b': '−'})
    f.line([(100, y), (140, y)])
    f.box(140, y - 20, 50, 40, 'K')
    f.line([(190, y), (230, y)])
    f.box(230, y - 22, 140, 44, g)
    f.line([(370, y), (500, y)])
    f.text(496, y - 8, L['Y'], 'end')
    f.dot(450, y)
    f.line([(450, y), (450, 100), (90, 100), (90, y + 10)])
    return f.svg()


KINDS = {
    'pid-loop': lambda lang: loop(lang, 'proc'),
    'pid-loop-with-noise': lambda lang: loop(lang, 'proc', twodof=True, noise=True),
    'pid-loop-with-transfer-function': lambda lang: loop(lang, GDEL, twodof=True, noise=True),
    'pid-loop-with-antiwindup': lambda lang: loop(lang, 'proc', aw=True),
    'gain-loop': lambda lang: simple(lang),
    'gain-loop-with-controller': lambda lang: simple(lang, 'C(s)·G(s)'),
    'gain-loop-with-dead-time': lambda lang: simple(lang, GDEL),
}


def draw(kind, lang):
    """SVG of the given block diagram with its labels in the given language."""
    return KINDS[kind](lang)
