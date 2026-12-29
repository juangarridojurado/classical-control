"""Put together one self-contained HTML page from the files of a tool."""
import base64
import json
import os
import re

import diagrams
import references

SRC = os.path.dirname(os.path.abspath(__file__))
LANGS = ('es', 'en', 'zh')

# comment at the beginning of every page
HEADER = '''UCOntrol: interactive web tools for classical control education
© 2027 Juan Garrido Jurado, University of Córdoba (Spain) – MIT License
How to cite: https://doi.org/10.5281/zenodo.25592994 (see CITATION.cff in the repository)
Source code: https://github.com/juangarridojurado/classical-control

This file is generated from the sources in src/ (see DEVELOPERS.md in the repository).
It includes the Geist font (© The Geist Project Authors, SIL Open Font License 1.1)
and a QR code generator by Kazuhiko Arase (MIT License).'''


def read(*parts):
    with open(os.path.join(SRC, *parts), encoding='utf-8') as f:
        return f.read()


def image(name):
    """Image of shared/images as a data URI."""
    with open(os.path.join(SRC, 'shared', 'images', name), 'rb') as f:
        return 'data:image/jpeg;base64,' + base64.b64encode(f.read()).decode()


def svg(name):
    return read('shared', 'images', name).strip()


def font_faces():
    """Rules that embed the Geist font (latin characters), so that the pages look the same without connection."""
    rules = []
    for weight in (400, 600):
        with open(os.path.join(SRC, 'shared', 'fonts', f'geist-latin-{weight}-normal.woff2'), 'rb') as f:
            data = base64.b64encode(f.read()).decode()
        rules.append(f"@font-face {{ font-family: Geist; font-weight: {weight}; "
                     f"src: url(data:font/woff2;base64,{data}) format('woff2'); }}")
    return '\n'.join(rules)


# ---------------------------------------------------------------- styles
def expand_colors(css):
    """Turn light-dark(a, b), which old browsers do not know, into rules for each theme.

    Every ':root { --name: light-dark(a, b); ... }' becomes one rule with the light colours and two with
    the dark ones: for the system setting and for <html data-theme="dark">.
    """
    def block(match):
        light, dark = [], []
        for name, value in re.findall(r'(--[\w-]+)\s*:\s*([^;]+?)\s*(?:;|$)', match.group(1)):
            pair = re.fullmatch(r'light-dark\(([^,()]+),([^,()]+)\)', value)
            light.append(f'{name}: {pair.group(1).strip() if pair else value}')
            if pair:
                dark.append(f'{name}: {pair.group(2).strip()}')
        rules = ':root { ' + '; '.join(light) + '; }'
        if dark:
            d = '; '.join(dark)
            rules += ('\n@media (prefers-color-scheme: dark) { :root:not([data-theme=light]) { ' + d + '; } }'
                      '\n:root[data-theme=dark] { ' + d + '; }')
        return rules
    css = re.sub(r':root\s*\{\s*(--[^}]*?)\s*\}', block, css)
    assert 'light-dark(' not in re.sub(r'/\*.*?\*/', '', css, flags=re.S), 'light-dark() outside a :root rule'
    return css


# ---------------------------------------------------------------- scripts
def include_library(script):
    """Replace the line /* @include name name... */ of a script with the files shared/js/<name>.js."""
    def files(match):
        return '\n'.join(read('shared', 'js', name + '.js').rstrip() for name in match.group(1).split())
    script, n = re.subn(r'/\* @include ([\w \-]+?) \*/', files, script)
    assert n <= 1, 'more than one @include'
    return script


# ---------------------------------------------------------------- texts
def help_html(texts, tool, diagram, lang):
    """Help panel: block diagram (if any), purpose, how to use the tool, suggested tasks and further reading."""
    titles, h = texts['helpTitles'], texts['help']

    def items(tag, lines):
        return f'<{tag}>' + ''.join(f'<li>{line}</li>' for line in lines) + f'</{tag}>'
    return ((diagrams.draw(diagram, lang) if diagram else '')
            + f'<div><h3>{titles[0]}</h3><p>{h["purpose"]}</p></div>'
            + f'<div><h3>{titles[1]}</h3>{items("ol", h["steps"])}</div>'
            + f'<div><h3>{titles[2]}</h3>{items("ul", h["tasks"])}</div>'
            + references.further_reading(tool, titles[3]))


def load_texts(folder, diagram=None):
    """Texts of a tool in each language: the shared ones plus its own, which take precedence."""
    texts = {}
    for lang in LANGS:
        t = {**json.loads(read('shared', 'texts', lang + '.json')), **json.loads(read(folder, 'texts', lang + '.json'))}
        if 'help' in t:
            t['help'] = help_html(t, os.path.basename(folder), diagram, lang)
        del t['helpTitles']
        texts[lang] = t
    keys = set(texts['es'])
    for lang in LANGS:
        missing = keys - {'description'} - set(texts[lang])
        assert not missing, f'{folder}: missing texts in {lang}: {sorted(missing)}'
    return texts


def fill_texts(html, texts):
    """Write the Spanish texts in the empty elements with data-i18n (what is seen before the scripts run)."""
    def fill(match):
        return match.group(1) + texts[match.group(2)] + match.group(3)
    return re.sub(r'(<[^<>]*\sdata-i18n="([^"]+)"[^<>]*>)(</)', fill, html)


# ---------------------------------------------------------------- parts shared by all the pages
LANG_BUTTONS = ('<div class="lang" role="group" aria-label="Idioma / Language">'
                + ''.join(f'<button type="button" data-lang="{lang}" title="{name}" aria-label="{name}">{svg(f"flag-{lang}.svg")}</button>'
                          for lang, name in (('es', 'Español'), ('en', 'English'), ('zh', '中文')))
                + '</div>')
SHARE_BUTTON = ('<button type="button" class="sbtn" id="sbtn" aria-expanded="false" aria-controls="shr" '
                f'data-i18n-title="shT" data-i18n-aria="shT">{svg("share.svg")}</button>')
HELP_BUTTON = ('<button type="button" class="hbtn" id="hbtn" aria-expanded="false" aria-controls="hlp" '
               'data-i18n-title="hlpT" data-i18n-aria="hlpT">?</button>')
SHARE_PANEL = ('<section class="shr" id="shr" hidden><div><div><p data-i18n="shI"></p><input id="shu" readonly aria-label="URL">'
               '<div class="shb"><button type="button" id="shc" data-i18n="shC"></button><button type="button" id="shp" data-i18n="shP"></button>'
               '<button type="button" id="shs" data-i18n="shS"></button></div><small data-i18n="shN"></small></div>'
               '<div class="shq" id="shq"></div></div></section>')
HELP_PANEL = '<section class="hlp" id="hlp" hidden><div data-i18n="help"></div></section>'


def link(url, content, css_class=''):
    return f'<a{css_class and f" class={css_class!r}"} href="{url}" target="_blank" rel="noopener">{content}</a>'.replace("'", '"')


REPOSITORY = 'https://github.com/juangarridojurado/classical-control'


def footer(portal):
    """Logos, author, licence and links. In the portal, the logos and the name are links."""
    uco = f'<img src="{image("uco.jpeg")}" alt="Universidad de Córdoba">'
    gid = f'<img src="{image("gid54.jpeg")}" alt="GID54-UCO">'
    author = '<b>Juan Garrido Jurado</b>'
    if portal:
        uco = link('https://www.uco.es', uco)
        gid = link('https://zenodo.org/communities/gid54-uco/about', gid)
        author = link('http://www.uco.es/users/p02gajuj', author, 'ft-me')
    links = f'<a href="{REPOSITORY}#how-to-cite" target="_blank" rel="noopener" data-i18n="ft_code"></a>'
    if not portal:
        links = '<a href="index.html" data-i18n="ft_all"></a> · ' + links
    return (f'<footer class="ft"><div class="ft-in">\n<span class="ft-logos">{uco}{gid}</span>\n'
            f'<span>© 2027 {author} · <span data-i18n="ft_uni"></span></span>\n'
            f'<span class="ft-links">{links}</span>\n'
            '<span class="ft-lic" data-i18n="ft_lic"></span>\n</div></footer>')


# ---------------------------------------------------------------- page
def build_page(name, diagram=None):
    """HTML of the tool in src/tools/<name>. diagram: block diagram of the help panel (see diagrams.py)."""
    folder = os.path.join('tools', name)
    is_tool = name != 'portal'                         # the portal has no help or share buttons
    texts = load_texts(folder, diagram)
    es = texts['es']
    description = es.pop('description')

    body = read(folder, 'page.html').strip()
    has_formula = re.search(r'id="(gin|cg|cin)"', body)  # boxes where a transfer function is typed

    sheets = ['base.css', 'interface.css'] + (['help-share.css'] if is_tool else []) + (['formula.css'] if has_formula else [])
    css = '\n'.join(read('shared', 'css', f).rstrip() for f in sheets)
    css = expand_colors(css + '\n\n/* styles of this tool */\n' + read(folder, 'style.css').rstrip())

    buttons = (SHARE_BUTTON + '\n' + HELP_BUTTON + '\n' if is_tool else '') + LANG_BUTTONS
    panels = '\n' + SHARE_PANEL + '\n' + HELP_PANEL if is_tool else ''
    body = body.replace('</header>', buttons + '\n</header>' + panels, 1) + '\n' + footer(portal=not is_tool)
    body = fill_texts(body, {**es, 'help': ''} if is_tool else es)

    texts_js = 'var I18N = {\n' + ',\n'.join(f'{lang}: {json.dumps(texts[lang], ensure_ascii=False)}' for lang in LANGS) + '\n};'
    scripts = [texts_js + '\n' + read('shared', 'js', 'i18n.js'),
               '{\n' + include_library(read(folder, 'script.js')).strip() + '\n}\n']
    if has_formula:
        scripts.append(read('shared', 'js', 'formula.js'))
    if is_tool:
        scripts += [read('shared', 'js', 'limits.js'), read('shared', 'js', 'help.js'), read('shared', 'js', 'qrlib.min.js').rstrip() + '\n' + read('shared', 'js', 'share.js')]
    scripts.append(read('shared', 'js', 'stats.js'))
    for script in scripts:
        assert '</script' not in script
    return f'''<!DOCTYPE html>
<!--
{HEADER}
-->
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{es['title']}</title>
<meta name="description" content="{description}">
<style>
{css}

/* font */
{font_faces()}
</style>
</head>
<body>
{body}
''' + ''.join(f'<script>\n{script}</script>\n' for script in scripts) + '</body>\n</html>\n'
