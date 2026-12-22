import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('lap_orig.html').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(s.count(a),a[:90]); s=s.replace(a,b)
s=colors(s)
D="""I18N.es.title='Superficie |G(s)| sobre el plano s';I18N.en.title='|G(s)| surface over the s-plane';
Object.assign(I18N.es,{h1:'Superficie |G(s)| sobre el plano s',
 sub:'Los polos son picos y los ceros, hoyos. El corte de la superficie por el eje imaginario, s = jω, es el diagrama de Bode de módulo.',
 v3d:'Vista 3D',vtop:'Desde arriba',vfront:'De frente al eje jω',half:'Cortar por el eje jω (solo σ ≤ 0)',phase:'Colorear según la fase',
 c3a:'Superficie tridimensional del módulo de G(s) sobre el plano s',
 note:'Arrastra para girar la superficie. Altura: 20·log<sub>10</sub>|G(s)| en dB (los picos se recortan). En naranja, el corte por s = jω.',
 tf:'Función de transferencia',splane:'Plano s',drag:'arrastra los polos (×) y los ceros (○)',pza:'Mapa de polos y ceros',
 e1:'Primer orden',e2:'Dos polos reales',e3:'Polos complejos',e4:'Con un cero',e5:'Con integrador',e6:'Cero en s = +1',e7:'Cero en s = −1',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 6',ePole:'G(s) necesita al menos un polo',
 phaseL:'fase',heightL:'altura',logw:'Eje jω en escala logarítmica',lognote:'Solo ω > 0. Los polos y ceros reales están en ω = 0, fuera de la gráfica; se ven por su efecto en el Bode.'});
Object.assign(I18N.en,{h1:'|G(s)| surface over the s-plane',
 sub:'Poles are peaks and zeros are pits. The cut of the surface along the imaginary axis, s = jω, is the Bode magnitude plot.',
 v3d:'3D view',vtop:'Top view',vfront:'Facing the jω axis',half:'Cut along the jω axis (σ ≤ 0 only)',phase:'Colour by phase',
 c3a:'Three-dimensional surface of the magnitude of G(s) over the s-plane',
 note:'Drag to rotate the surface. Height: 20·log<sub>10</sub>|G(s)| in dB (peaks are clipped). In orange, the cut along s = jω.',
 tf:'Transfer function',splane:'s-plane',drag:'drag the poles (×) and zeros (○)',pza:'Pole-zero map',
 e1:'First order',e2:'Two real poles',e3:'Complex poles',e4:'With a zero',e5:'With an integrator',e6:'Zero at s = +1',e7:'Zero at s = −1',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'Order 6 at most',ePole:'G(s) needs at least one pole',
 phaseL:'phase',heightL:'height',logw:'Logarithmic jω axis',lognote:'Only ω > 0. Real poles and zeros lie at ω = 0, outside the plot; you see them through their effect on the Bode plot.'});"""
rep('<h1>Superficie |G(s)| sobre el plano s</h1>','<h1 data-i18n="h1">Superficie |G(s)| sobre el plano s</h1>')
rep('<p>Los polos son picos','<p data-i18n="sub">Los polos son picos')
rep('aria-pressed="true">Vista 3D</button>','aria-pressed="true" data-i18n="v3d">Vista 3D</button>')
rep('aria-pressed="false">Desde arriba</button>','aria-pressed="false" data-i18n="vtop">Desde arriba</button>')
rep('aria-pressed="false">De frente al eje jω</button>','aria-pressed="false" data-i18n="vfront">De frente al eje jω</button>')
rep('<input type="checkbox" id="half">Cortar por el eje jω (solo σ ≤ 0)','<input type="checkbox" id="half"><span data-i18n="half">Cortar por el eje jω (solo σ ≤ 0)</span>')
rep('<input type="checkbox" id="phase">Colorear según la fase','<input type="checkbox" id="phase"><span data-i18n="phase">Colorear según la fase</span>')
rep('aria-label="Superficie tridimensional del módulo de G(s) sobre el plano s"','aria-label="" data-i18n-aria="c3a"')
rep('<small>Arrastra para girar','<small data-i18n="note">Arrastra para girar')
rep('<h2>Función de transferencia</h2>','<h2 data-i18n="tf">Función de transferencia</h2>')
rep('<h2>Plano s <small>arrastra los polos (×) y los ceros (○)</small></h2>','<h2><span data-i18n="splane">Plano s</span> <small data-i18n="drag">arrastra los polos (×) y los ceros (○)</small></h2>')
rep('aria-label="Mapa de polos y ceros"','aria-label="" data-i18n-aria="pza"')
for a,b in [("Error('Expresión no válida')","Error(tr('eInv'))"),("Error('Exponente no válido')","Error(tr('eExp'))"),("Error('Expresión incompleta')","Error(tr('eInc'))"),
            ("Error('Falta un paréntesis')","Error(tr('ePar'))"),("Error('Sobra algo al final')","Error(tr('eEnd'))"),("Error('Denominador nulo')","Error(tr('eDen'))"),
            ("Error('G(s) debe ser propia (grado del numerador ≤ grado del denominador)')","Error(tr('eProp'))"),("Error('Como mucho, orden 6')","Error(tr('eOrd'))"),("Error('G(s) necesita al menos un polo')","Error(tr('ePole'))")]:
    rep(a,b)
rep("throw Error('Símbolo inesperado: '+v)","throw Error(tr('eSym')+v)")
rep("""const EJ=[['1/(s+1)','Primer orden'],['10/((s+1)(s+10))','Dos polos reales'],['1/(s^2+0.4s+1)','Polos complejos'],['(s+2)/((s+1)(s^2+2s+5))','Con un cero'],""",
    """const EJ=[['1/(s+1)','e1'],['10/((s+1)(s+10))','e2'],['1/(s^2+0.4s+1)','e3'],['(s+2)/((s+1)(s^2+2s+5))','e4'],""")
rep("  ['1/(s(s+2))','Con integrador'],['(s-1)/((s+2)(s+3))','Cero en s = +1'],['(s+1)/((s+2)(s+3))','Cero en s = −1']];","  ['1/(s(s+2))','e5'],['(s-1)/((s+2)(s+3))','e6'],['(s+1)/((s+2)(s+3))','e7']];")
rep("data-i=\"${i}\" title=\"${g}\">${t}</button>","data-i=\"${i}\" title=\"${g}\" data-i18n=\"${t}\"></button>")
rep("x.fillText(S.phase?'fase':'altura',lx-2,ly-6)}","x.fillText(S.phase?tr('phaseL'):tr('heightL'),lx-2,ly-6)}")
rep('<input type="checkbox" id="logw">Eje jω en escala logarítmica','<input type="checkbox" id="logw"><span data-i18n="logw">Eje jω en escala logarítmica</span>')
rep('<small id="lognote">Solo ω','<small id="lognote" data-i18n="lognote">Solo ω')
s=s.replace("$('gin').value=EJ[2][0];setFromText();","applyI18n();window.onLang=()=>{setFromText()};\n$('gin').value=EJ[2][0];setFromText();")
assert "window.onLang" in s
s=chrome(s,D+__import__('helps').js('lap'),help=True,mob='lap')
open('laplace-3d-surface.html','w').write(s);print('ok',len(s))
