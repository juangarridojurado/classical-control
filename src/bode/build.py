import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('bode_orig.html').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(s.count(a),a[:90]); s=s.replace(a,b)
s=colors(s)
D="""I18N.es.title='Diseño de controladores sobre el Bode';I18N.en.title='Controller design on the Bode plot';
Object.assign(I18N.es,{h1:'Diseño de controladores sobre el Bode',
 sub:'Escribe G(s), elige el controlador y mueve las barras. Asintótico en línea continua y real en discontinua, para el proceso <i>G</i>, el controlador <i>C</i> y la FTLA = <i>C·G</i>.',
 cma:'Diagrama de módulo',cfa:'Diagrama de fase',proc:'Proceso',eg:'p. ej. 10/(s(0.5s+1))',
 xi:'Fase de los complejos según ξ: de ω<sub>n</sub>·10<sup>−ξ</sup> a ω<sub>n</sub>·10<sup>ξ</sup>',ctrl:'Controlador',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',
 mag:'Módulo (dB)',ph:'Fase (°)',ser:'serie',asy:'asintótico',re:'real',PM:'MF',GM:'MG',at:'en',L:'FTLA',noCross:'no cruza 0 dB',
 std:'Equivalente en PID estándar (industrial): ',lG:'Proceso G',lC:'Controlador C',lL:'FTLA = C·G',lA:'Asintótico',lR:'Real',tipRe:'real'});
Object.assign(I18N.en,{h1:'Controller design on the Bode plot',
 sub:'Enter G(s), choose the controller and move the sliders. Asymptotic plots as solid lines and exact plots as dashed lines, for the process <i>G</i>, the controller <i>C</i> and the open loop <i>L</i> = <i>C·G</i>.',
 cma:'Magnitude plot',cfa:'Phase plot',proc:'Process',eg:'e.g. 10/(s(0.5s+1))',
 xi:'Phase of complex factors according to ξ: from ω<sub>n</sub>·10<sup>−ξ</sup> to ω<sub>n</sub>·10<sup>ξ</sup>',ctrl:'Controller',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',
 mag:'Magnitude (dB)',ph:'Phase (°)',ser:'series',asy:'asymptotic',re:'exact',PM:'PM',GM:'GM',at:'at',L:'L',noCross:'does not cross 0 dB',
 std:'Equivalent standard (industrial) PID: ',lG:'Process G',lC:'Controller C',lL:'Open loop L = C·G',lA:'Asymptotic',lR:'Exact',tipRe:'exact'});"""
rep('<h1>Diseño de controladores sobre el Bode</h1>','<h1 data-i18n="h1">Diseño de controladores sobre el Bode</h1>')
rep('<p>Escribe G(s), elige','<p data-i18n="sub">Escribe G(s), elige')
rep('aria-label="Diagrama de módulo"','aria-label="" data-i18n-aria="cma"')
rep('aria-label="Diagrama de fase"','aria-label="" data-i18n-aria="cfa"')
rep('<h2>Proceso</h2>','<h2 data-i18n="proc">Proceso</h2>')
rep('<small>p. ej. 10/(s(0.5s+1))</small>','<small data-i18n="eg">p. ej. 10/(s(0.5s+1))</small>')
rep('<span style="font-size:14px">Fase de los complejos','<span style="font-size:14px" data-i18n="xi">Fase de los complejos')
rep('<h2>Controlador</h2>','<h2 data-i18n="ctrl">Controlador</h2>')
for a,b in [("Error('Expresión no válida')","Error(tr('eInv'))"),("Error('Exponente no válido')","Error(tr('eExp'))"),("Error('Expresión incompleta')","Error(tr('eInc'))"),
            ("Error('Falta un paréntesis')","Error(tr('ePar'))"),("Error('Sobra algo al final')","Error(tr('eEnd'))"),("Error('Denominador nulo')","Error(tr('eDen'))")]:
    rep(a,b)
rep("throw Error('Símbolo inesperado: '+v)","throw Error(tr('eSym')+v)")
rep("x.fillText(which==='m'?'Módulo (dB)':'Fase (°)',0,0)","x.fillText(which==='m'?tr('mag'):tr('ph'),0,0)")
rep("const fmt=(v,n=3)=>Number.isFinite(v)?(+v.toPrecision(n)).toString().replace('.',','):'—';","const fmt=(v,n=3)=>Number.isFinite(v)?(+v.toPrecision(n)).toString().replace('.',LANG==='es'?',':'.'):'—';")
rep("""  const row=(nm,M)=>`<div>`+(M.MF?`<p class="big ${nm==='asintótico'?'a':''}">MF ${nm} = ${fmt(M.MF.MF,3)}°</p><p>ω<sub>c</sub> = ${fmt(M.MF.w,4)} rad/s${M.MG?` · MG = ${fmt(M.MG.MG,3)} dB en ${fmt(M.MG.w,4)} rad/s`:' · MG = ∞'}</p>`:`<p class="big">FTLA ${nm}: no cruza 0 dB</p>`)+`</div>`;""",
"""  const row=(k,M)=>{const nm=tr(k),en=LANG!=='es',cap=nm.charAt(0).toUpperCase()+nm.slice(1),pm=en?`${cap} ${tr('PM')}`:`${tr('PM')} ${nm}`,lt=en?`${cap} ${tr('L')}`:`${tr('L')} ${nm}`;return `<div>`+(M.MF?`<p class="big ${k==='asy'?'a':''}">${pm} = ${fmt(M.MF.MF,3)}°</p><p>ω<sub>c</sub> = ${fmt(M.MF.w,4)} rad/s${M.MG?` · ${tr('GM')} = ${fmt(M.MG.MG,3)} dB ${tr('at')} ${fmt(M.MG.w,4)} rad/s`:` · ${tr('GM')} = ∞`}</p>`:`<p class="big">${lt}: ${tr('noCross')}</p>`)+`</div>`};""")
rep("$('std').innerHTML=`Equivalente en PID estándar (industrial): K<sub>P</sub>","$('std').innerHTML=`${tr('std')}K<sub>P</sub>")
rep("$('out').innerHTML=`${row('asintótico',D.Ma)}${row('real',D.Mr)}`;","$('out').innerHTML=`${row('asy',D.Ma)}${row('re',D.Mr)}`;")
rep("(1 + τ<sub>d</sub>s) &nbsp;<small>(serie)</small>'};","(1 + τ<sub>d</sub>s) &nbsp;<small>('+tr('ser')+')</small>'};")
rep("const LEG=[['G','Proceso G','--cG'],['C','Controlador C','--cC'],['L','FTLA = C·G','--acc'],['a','Asintótico',null],['r','Real',null]];","const LEG=[['G','lG','--cG'],['C','lC','--cC'],['L','lL','--acc'],['a','lA',null],['r','lR',null]];")
rep("style=\"border-color:var(--ink)\"></span>`}${t}</label>`","style=\"border-color:var(--ink)\"></span>`}<span data-i18n=\"${t}\"></span></label>`")
rep("°)`;\n","°)`;\n".replace('°)`','°)`')) if False else None
rep("(real ${fmt(D[k].mR[i],3)} dB","(${tr('tipRe')} ${fmt(D[k].mR[i],3)} dB")
rep("[['g','G'],['c','C'],['l','FTLA']].map(","[['g','G'],['c','C'],['l',tr('L')]].map(")
rep("buildSeg();setG();\n}","applyI18n();window.onLang=()=>{buildSeg();setG()};\nbuildSeg();setG();\n}")
exec(open('mode_patch.py').read())
exec(open('drag_patch.py').read())
s=chrome(s,D+__import__('helps').js('bode'),help=True,mob='bode')
s=s.replace('</style>\n<script>\nvar I18N','.ft{max-width:1240px}\n</style>\n<script>\nvar I18N',1)
open('bode-controller-design.html','w').write(s);print('ok',len(s))
