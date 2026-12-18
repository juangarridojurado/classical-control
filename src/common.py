"""Elementos comunes de las herramientas: colores compatibles, selector de idioma, pie de página."""
import re
LANGS = ('es', 'en', 'zh')

UCO = open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'shared', 'uco.b64')).read()
GID = open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'shared', 'gid.b64')).read()

FLAG_ES = ('<svg viewBox="0 0 30 20" width="27" height="18" aria-hidden="true"><rect width="30" height="20" fill="#c60b1e"/>'
           '<rect y="5" width="30" height="10" fill="#ffc400"/></svg>')
FLAG_EN = ('<svg viewBox="0 0 60 30" width="27" height="18" preserveAspectRatio="none" aria-hidden="true">'
           '<clipPath id="ukc"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath>'
           '<path d="M0,0v30h60v-30z" fill="#012169"/><path d="M0,0L60,30M60,0L0,30" stroke="#fff" stroke-width="6"/>'
           '<path d="M0,0L60,30M60,0L0,30" clip-path="url(#ukc)" stroke="#C8102E" stroke-width="4"/>'
           '<path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10"/><path d="M30,0v30M0,15h60" stroke="#C8102E" stroke-width="6"/></svg>')

FLAG_ZH = ('<svg viewBox="0 0 30 20" width="27" height="18" aria-hidden="true"><rect width="30" height="20" fill="#de2910"/><polygon points="5.00,2.00 5.67,4.07 7.85,4.07 6.09,5.35 6.76,7.43 5.00,6.15 3.24,7.43 3.91,5.35 2.15,4.07 4.33,4.07" fill="#ffde00"/><polygon points="10.39,1.08 10.33,1.80 11.00,2.09 10.29,2.25 10.22,2.97 9.85,2.35 9.14,2.52 9.62,1.97 9.25,1.34 9.91,1.63" fill="#ffde00"/><polygon points="12.71,3.29 12.38,3.94 12.89,4.45 12.17,4.34 11.84,4.99 11.73,4.27 11.01,4.16 11.66,3.83 11.55,3.11 12.06,3.62" fill="#ffde00"/><polygon points="12.94,6.66 12.37,7.11 12.62,7.79 12.01,7.38 11.44,7.83 11.64,7.13 11.04,6.72 11.76,6.70 11.97,6.00 12.21,6.68" fill="#ffde00"/><polygon points="10.34,8.06 10.32,8.79 11.00,9.03 10.30,9.24 10.28,9.96 9.87,9.36 9.17,9.56 9.62,8.99 9.21,8.38 9.89,8.63" fill="#ffde00"/></svg>')

CSS = """
.lang{margin-left:auto;display:flex;gap:6px;align-self:center}
.lang button{border:1px solid var(--line);background:var(--card);border-radius:6px;padding:3px;line-height:0;cursor:pointer;opacity:.55}
.lang button svg{display:block;border-radius:2px}
.lang button[aria-pressed=true]{opacity:1;border-color:var(--acc)}
.ft{max-width:1300px;margin:0 auto;padding:4px 16px 18px}
.ft-in{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;border-top:1px solid var(--line);padding-top:10px;font-size:13px;color:var(--mute)}
.ft-in b{color:var(--ink);font-weight:600}
.ft-logos{display:flex;align-items:center;gap:14px;background:#fff;border-radius:8px;padding:4px 10px}
.ft-logos img{height:46px;width:auto;display:block}
.ft-lic{margin-left:auto}
"""

SWITCH = ('<div class="lang" role="group" aria-label="Idioma / Language">'
          f'<button type="button" data-lang="es" title="Español" aria-label="Español">{FLAG_ES}</button>'
          f'<button type="button" data-lang="en" title="English" aria-label="English">{FLAG_EN}</button>'
          f'<button type="button" data-lang="zh" title="中文" aria-label="中文">{FLAG_ZH}</button></div>')

FOOTER = ('<footer class="ft"><div class="ft-in">'
          f'<span class="ft-logos"><img src="{UCO}" alt="Universidad de Córdoba"><img src="{GID}" alt="GID54-UCO"></span>'
          '<span>© 2027 <b>Juan Garrido Jurado</b> · <span data-i18n="ft_uni">Universidad de Córdoba</span></span>'
          '<span class="ft-lic" data-i18n="ft_lic">Código bajo licencia MIT</span></div></footer>')

CORE_JS = r"""<script>
var I18N={es:{ft_uni:'Universidad de Córdoba',ft_lic:'Código bajo licencia MIT'},en:{ft_uni:'University of Córdoba',ft_lic:'Code under the MIT license'},zh:{ft_uni:'科尔多瓦大学（西班牙）',ft_lic:'代码采用 MIT 许可证'}};
var LANG=(function(){try{var q=new URLSearchParams(location.search).get('lang');if(q==='es'||q==='en'||q==='zh')return q;var s=localStorage.getItem('ra-lang');if(s==='es'||s==='en'||s==='zh')return s}catch(e){}return 'es'})();
function t(k){var d=I18N[LANG]||{};if(d[k]!=null)return d[k];if(LANG==='zh'&&I18N.en[k]!=null)return I18N.en[k];return I18N.es[k]!=null?I18N.es[k]:k}
var tr=t;
function applyI18n(){document.documentElement.lang=LANG;
  document.querySelectorAll('[data-i18n]').forEach(function(e){e.innerHTML=t(e.getAttribute('data-i18n'))});
  document.querySelectorAll('[data-i18n-title]').forEach(function(e){e.title=t(e.getAttribute('data-i18n-title'))});
  document.querySelectorAll('[data-i18n-aria]').forEach(function(e){e.setAttribute('aria-label',t(e.getAttribute('data-i18n-aria')))});
  if(I18N.es.title)document.title=t('title');
  document.querySelectorAll('.lang button').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-lang')===LANG)})}
function setLang(l){LANG=l;try{localStorage.setItem('ra-lang',l)}catch(e){}applyI18n();if(window.onLang)window.onLang()}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.lang button');if(b)setLang(b.getAttribute('data-lang'))});
</script>"""


def colors(html):
    m = re.search(r':root\{color-scheme:light dark;([^}]*)\}', html)
    assert m, 'no root'
    decls = re.findall(r'(--[\w-]+):(light-dark\(([^,()]+),([^,()]+)\)|[^;]+)', m.group(1))
    light, dark = [], []
    for name, val, a, b in decls:
        if a:
            light.append(f'{name}:{a.strip()}'); dark.append(f'{name}:{b.strip()}')
        else:
            light.append(f'{name}:{val}')
    d = ';'.join(dark)
    new = (':root{color-scheme:light dark;' + ';'.join(light) + '}\n'
           '@media (prefers-color-scheme:dark){:root:not([data-theme=light]){' + d + '}}\n'
           ':root[data-theme=dark]{' + d + '}')
    html = html[:m.start()] + new + html[m.end():]
    assert 'light-dark' not in html
    return html


HELP_CSS = """
.hbtn{margin-left:auto;width:34px;height:34px;border-radius:50%;border:1px solid var(--line);background:var(--card);cursor:pointer;font-weight:600;font-size:16px;line-height:1;color:var(--ink);flex:none;align-self:center}
.hbtn[aria-expanded=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.hbtn+.lang{margin-left:8px}
.hlp{max-width:1300px;margin:2px auto 4px;padding:0 16px}
.hlp>div{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--cB);border-radius:10px;padding:10px 16px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 24px;font-size:14px}
@media(max-width:900px){.hlp>div{grid-template-columns:1fr}}
.hlp h3{font-size:14px;font-weight:600;margin:4px 0 4px;color:var(--cB)}
.hlp figure.bd{grid-column:1/-1;margin:2px 0 8px;max-width:760px}.hlp figure.bd svg{width:100%;height:auto;display:block}
.hlp p,.hlp ol,.hlp ul{margin:0 0 6px}.hlp ol,.hlp ul{padding-left:18px}.hlp li{margin:2px 0}
"""
HELP_BTN = '<button type="button" class="hbtn" id="hbtn" aria-expanded="false" aria-controls="hlp" data-i18n-title="hlpT" data-i18n-aria="hlpT">?</button>'
HELP_PANEL = '<section class="hlp" id="hlp" hidden><div data-i18n="help"></div></section>'
HELP_JS = """<script>
I18N.es.shT='Compartir este caso: enlace y QR';I18N.en.shT='Share this case: link and QR code';
I18N.es.shI='Este enlace abre la herramienta con los valores que tienes ahora. Pégalo en tus transparencias o apuntes, o descarga el QR.';
I18N.en.shI='This link opens the tool with your current values. Paste it into your slides or notes, or download the QR code.';
I18N.es.shC='Copiar enlace';I18N.en.shC='Copy link';I18N.es.shOk='Copiado ✓';I18N.en.shOk='Copied ✓';
I18N.es.shP='Descargar QR (PNG)';I18N.en.shP='Download QR (PNG)';I18N.es.shS='Descargar QR (SVG)';I18N.en.shS='Download QR (SVG)';
I18N.es.shN='Se guardan los valores de los controles: casillas, cursores, listas y botones. Lo que se arrastra con el ratón solo se guarda si queda reflejado en algún control.';
I18N.en.shN='The values of the controls are saved: boxes, sliders, lists and buttons. Anything dragged with the mouse is only saved if it is reflected in some control.';
I18N.es.hlpT='Ayuda: objetivo, cómo se usa y qué probar';I18N.en.hlpT='Help: purpose, how to use it and what to try';I18N.zh.hlpT='帮助：目的、用法和可以尝试的内容';
I18N.zh.shT='分享当前案例：链接和二维码';I18N.zh.shI='此链接会以你当前的参数打开本工具。可以把它粘贴到幻灯片或讲义中，也可以下载二维码。';I18N.zh.shC='复制链接';I18N.zh.shOk='已复制 ✓';I18N.zh.shP='下载二维码 (PNG)';I18N.zh.shS='下载二维码 (SVG)';
I18N.zh.shN='保存的是各控件的数值：输入框、滑块、下拉列表和按钮。用鼠标拖动的内容只有反映在某个控件上时才会被保存。';
document.getElementById('hbtn').addEventListener('click',function(){var p=document.getElementById('hlp'),o=p.hidden;p.hidden=!o;this.setAttribute('aria-expanded',o)});
</script>"""


SHARE_CSS = """
.sbtn{margin-left:auto;width:34px;height:34px;border-radius:50%;border:1px solid var(--line);background:var(--card);cursor:pointer;color:var(--ink);flex:none;align-self:center;display:grid;place-items:center;padding:0}
.sbtn svg{width:17px;height:17px}
.sbtn[aria-expanded=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.sbtn+.hbtn{margin-left:8px}
.shr{max-width:1300px;margin:2px auto 4px;padding:0 16px}
.shr>div{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:10px;padding:10px 16px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 20px;font-size:14px;align-items:start}
.shr p{margin:0 0 6px}.shr small{color:var(--mute);display:block;margin-top:6px}
.shr input{width:100%;box-sizing:border-box;font-size:13px;padding:5px 7px;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:var(--ink)}
.shr .shb{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.shr .shb button{border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:7px;padding:4px 10px;min-height:32px;cursor:pointer;font-size:13px}
.shr .shq{width:150px;height:150px;background:#fff;border-radius:6px;padding:6px;box-sizing:border-box}
.shr .shq svg{width:100%;height:100%;display:block}
@media(max-width:600px){.shr>div{grid-template-columns:1fr}.shr .shq{justify-self:center}}
"""
SHARE_ICON = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">'
              '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>')
SHARE_BTN = f'<button type="button" class="sbtn" id="sbtn" aria-expanded="false" aria-controls="shr" data-i18n-title="shT" data-i18n-aria="shT">{SHARE_ICON}</button>'
SHARE_PANEL = ('<section class="shr" id="shr" hidden><div><div><p data-i18n="shI"></p><input id="shu" readonly aria-label="URL">'
               '<div class="shb"><button type="button" id="shc" data-i18n="shC"></button><button type="button" id="shp" data-i18n="shP"></button>'
               '<button type="button" id="shs" data-i18n="shS"></button></div><small data-i18n="shN"></small></div><div class="shq" id="shq"></div></div></section>')
SHARE_JS = "<script>\n" + open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'shared', 'qrlib.min.js')).read() + r"""
(function(){
var main=document.querySelector('main'),DEF={};
function ctrls(){return [].slice.call(main.querySelectorAll('input[id],select[id],textarea[id]')).filter(function(e){return e.type!=='file'&&e.type!=='button'&&e.type!=='submit'})}
function paired(e){return e.type==='range'&&e.parentElement&&!!e.parentElement.querySelector('input[type=number]')}
function val(e){return (e.type==='checkbox'||e.type==='radio')?(e.checked?'1':'0'):e.value}
function pressed(){var o={};[].forEach.call(main.querySelectorAll('[aria-pressed="true"]'),function(b){var p=b.parentElement;if(p&&p.id)o['@'+p.id]=String([].indexOf.call(p.children,b))});return o}
function snap(){var o={};ctrls().forEach(function(e){if(!paired(e))o[e.id]=val(e)});var p=pressed();for(var k in p)o[k]=p[k];return o}
function state(){var q=new URLSearchParams(),o=snap();for(var k in o)if(DEF[k]!==o[k])q.set(k,o[k]);var l=new URLSearchParams(location.search).get('lang');return q}
function url(){var q=state().toString();return location.href.split('#')[0].split('?')[0]+(q?'?'+q:'')}
function fire(e,t){e.dispatchEvent(new Event(t,{bubbles:true}))}
function apply(q){var kv=[];q.forEach(function(v,k){if(k!=='lang')kv.push([k,v])});if(!kv.length)return;
  var g=function(k){return document.getElementById(k)};
  var each=function(test,fn){kv.forEach(function(p){if(p[0].charAt(0)==='@')return;var e=g(p[0]);if(e&&test(e))fn(e,p[1])})};
  var isTxt=function(e){return e.tagName==='TEXTAREA'||(e.tagName==='INPUT'&&(e.type==='text'||e.type==='search'))};
  each(function(e){return isTxt(e)||e.type==='number'},function(e,v){e.value=v});
  each(isTxt,function(e,v){e.value=v;fire(e,'input');fire(e,'change')});
  each(function(e){return e.tagName==='SELECT'},function(e,v){if(e.value!==v){e.value=v;fire(e,'change')}});
  kv.forEach(function(p){if(p[0].charAt(0)!=='@')return;var c=g(p[0].slice(1));var b=c&&c.children[+p[1]];if(b&&b.getAttribute('aria-pressed')!=='true')b.click()});
  each(function(e){return e.type==='checkbox'||e.type==='radio'},function(e,v){if(e.checked!==(v==='1'))e.click()});
  each(function(e){return e.type==='number'},function(e,v){e.value=v;fire(e,'input');fire(e,'change')});
  each(function(e){return e.type==='range'},function(e,v){e.value=v;fire(e,'input');fire(e,'change')});
}
function qr(text){var q=new QRLIB.QRCode(-1,QRLIB.EC.M);q.addData(text);q.make();return q}
function qrSVG(q,px){var n=q.getModuleCount(),m=4,N=n+2*m,d='';for(var r=0;r<n;r++)for(var c=0;c<n;c++)if(q.isDark(r,c))d+='M'+(c+m)+','+(r+m)+'h1v1h-1z';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+N+' '+N+'"'+(px?' width="'+px+'" height="'+px+'"':'')+' shape-rendering="crispEdges"><rect width="'+N+'" height="'+N+'" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>'}
function name(){var f=location.pathname.split('/').pop().replace(/\.html?$/,'')||'tool';return 'qr-'+f}
function dl(href,fn){var a=document.createElement('a');a.href=href;a.download=fn;document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},100)}
function refresh(){var u=url();document.getElementById('shu').value=u;document.getElementById('shq').innerHTML=qrSVG(qr(u))}
document.getElementById('sbtn').addEventListener('click',function(){var p=document.getElementById('shr'),o=p.hidden;p.hidden=!o;this.setAttribute('aria-expanded',o);if(o)refresh()});
main.addEventListener('change',function(){if(!document.getElementById('shr').hidden)setTimeout(refresh,30)});
main.addEventListener('click',function(){if(!document.getElementById('shr').hidden)setTimeout(refresh,30)});
document.getElementById('shc').addEventListener('click',function(){var i=document.getElementById('shu'),b=this,done=function(){b.textContent=t('shOk');setTimeout(function(){b.textContent=t('shC')},1500)};
  if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(i.value).then(done,function(){i.select();document.execCommand('copy');done()});else{i.focus();i.select();try{document.execCommand('copy')}catch(e){}done()}});
document.getElementById('shs').addEventListener('click',function(){dl(URL.createObjectURL(new Blob([qrSVG(qr(url()),600)],{type:'image/svg+xml'})),name()+'.svg')});
document.getElementById('shp').addEventListener('click',function(){var q=qr(url()),n=q.getModuleCount(),m=4,s=12,cv=document.createElement('canvas');cv.width=cv.height=(n+2*m)*s;var x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.fillStyle='#000';
  for(var r=0;r<n;r++)for(var c=0;c<n;c++)if(q.isDark(r,c))x.fillRect((c+m)*s,(r+m)*s,s,s);dl(cv.toDataURL('image/png'),name()+'.png')});
window.addEventListener('load',function(){setTimeout(function(){DEF=snap();try{apply(new URLSearchParams(location.search))}catch(e){console.error(e)}},60)});
})();
</script>"""


def chrome(html, dict_js, help=False, diag=None, mob=None, zh=None):
    """Selector de idioma en la cabecera, pie, núcleo i18n y diccionario propio. help=True añade el botón «?» y el panel de ayuda (claves help del diccionario)."""
    extra = ''
    if mob:
        import json, os
        extra = '\n' + json.load(open(os.path.join(os.path.dirname(__file__), 'mobile.json')))[mob] + '\n'
    html = html.replace('</style>\n</head>', CSS + (HELP_CSS + SHARE_CSS if help else '') + extra + '</style>\n' + CORE_JS + '\n</head>', 1)
    assert CORE_JS in html
    i = html.index('</header>')
    html = html[:i] + (SHARE_BTN if help else '') + (HELP_BTN if help else '') + SWITCH + '\n' + html[i:]
    if help:
        i = html.index('</header>') + len('</header>')
        html = html[:i] + '\n' + SHARE_PANEL + HELP_PANEL + html[i:]
    i = html.index('</main>') + len('</main>')
    html = html[:i] + '\n' + FOOTER + html[i:]
    # diccionario propio antes del script de la herramienta
    zk = zh or mob
    if zk:
        import json, os
        zd = os.path.join(os.path.dirname(__file__), 'zh')
        tr_ = {}
        for fn in ('_err.json', zk + '.json'):
            p = os.path.join(zd, fn)
            if os.path.exists(p):
                tr_.update(json.load(open(p)))
        dict_js += '\nObject.assign(I18N.zh,' + json.dumps(tr_, ensure_ascii=False) + ');'
    if diag:
        import json, diag as _d
        dict_js += ''.join(f"\nif(I18N.{l})I18N.{l}.help={json.dumps(_d.fig(diag, l), ensure_ascii=False)}+(I18N.{l}.help||'');" for l in LANGS)
    i = html.index('<script>\n{')
    html = html[:i] + '<script>\n' + dict_js + '\n</script>\n' + (HELP_JS + '\n' if help else '') + html[i:]
    if help:
        j = html.rindex('</body>')
        html = html[:j] + SHARE_JS + '\n' + html[j:]
    return html
