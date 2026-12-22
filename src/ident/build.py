import sys,re;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('ident_orig.html').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(s.count(a),a[:90]); s=s.replace(a,b)
s=colors(s)
# extract formulas block (Spanish) to reuse as dictionary entry
m=re.search(r'<details><summary>Fórmulas</summary>(.*?)</details>',s,re.S);fml_es=m.group(1).strip()
fml_en=(fml_es.replace('<b>Lambda (IMC)</b>, con λ = τ.','<b>Lambda (IMC)</b>, with λ = τ.')
  .replace('<b>SIMC (Skogestad)</b>, con τ<sub>c</sub> = L.','<b>SIMC (Skogestad)</b>, with τ<sub>c</sub> = L.')
  .replace('PID («mejorado» por Grimholt y Skogestad), en serie: los mismos K<sub>c</sub> y τ<sub>I</sub> y τ<sub>D</sub> = L/3; en la tabla, pasado a estándar:',
           'PID (“improved” by Grimholt and Skogestad), series form: the same K<sub>c</sub> and τ<sub>I</sub> plus τ<sub>D</sub> = L/3; in the table, converted to standard form:'))
assert 'con ' not in fml_en and 'mejorado' not in fml_en, fml_en
rep(m.group(0),'<details><summary data-i18n="fmlT">Fórmulas</summary><div data-i18n="fml"></div></details>')
import json
D="""I18N.es.title='Identificación y sintonía de un PID';I18N.en.title='PID identification and tuning';
Object.assign(I18N.es,{h1:'Identificación y sintonía de un PID',
 sub:'Haz el ensayo escalón, obtén el modelo de primer orden con retardo sobre la gráfica y compara en lazo cerrado los PI y PID de varias reglas de sintonía.',
 s1:'1. Ensayo escalón en lazo abierto',hint1:'Arrastra las rectas negras a los valores inicial y final, y los círculos para trazar la tangente de máxima pendiente; arrastra la propia tangente para desplazarla sin cambiar su pendiente.',
 c1a:'Ensayo escalón: variable de proceso y construcción gráfica',c1ba:'Ensayo escalón: salida del controlador',
 s2:'2. Comparación en lazo cerrado (sobre el proceso real)',dsp:'Escalón SP (%)',ld:'Carga (%)',
 hint2:'Consigna en t = 1 min; carga (a la entrada del proceso) en la línea discontinua. Arrastra el punto del escalón (ΔSP), la línea (instante de la carga) o su etiqueta (valor de la carga). PID estándar con filtro en la derivada, N = 10.',
 c2a:'Lazo cerrado: variable de proceso',c2ba:'Lazo cerrado: salida del controlador',
 proc:'Proceso',ph:'Horno',pi:'Intercambiador',pf:'Cámara frigorífica',
 dh:'Temperatura (PV, % del rango del transmisor) frente a potencia de las resistencias (OP, %).',
 di:'Temperatura del agua a la salida (PV, %) frente a apertura de la válvula de vapor (OP, %).',
 df:'Temperatura (PV, %) frente a apertura de la válvula de refrigerante (OP, %). Al abrir la válvula baja la temperatura.',
 u0:'OP inicial (%)',u1:'OP final (%)',nz:'Ruido (%)',rerun:'Repetir el ensayo',resetG:'Recolocar las rectas',
 model:'Modelo K·e<sup>−Ls</sup>/(τs + 1)',write:'Escribe los valores que leas en la gráfica.',
 showM:'Superponer la respuesta del modelo al ensayo',showS:'Mostrar los valores correctos',
 tun:'Sintonía',rule:'Regla',variant:' («mejorada»)',my:'Mi PID',
 tnote:'Parámetros del PID estándar. Marca los que quieres comparar: PI en trazo continuo, PID discontinuo.<br>SIMC PID («mejorada»): Grimholt y Skogestad añaden al SIMC PI una derivada τ<sub>D</sub> = L/3 (PID serie) usando el mismo modelo de primer orden con retardo. El SIMC PID original parte de un modelo de segundo orden.',
 fmlT:'Fórmulas',fml:FML_ES,
 msgM:'Escribe K, L y τ del modelo para calcular los controladores.',msgR:'Marca algún controlador en la tabla de sintonía.',
 sp:'Consigna',tan:'tangente',green:'En verde, la construcción correcta.',useS:'Usar K, L y τ (tangente + 63 %)'});
Object.assign(I18N.en,{h1:'PID identification and tuning',
 sub:'Run the step test, obtain the first-order-plus-dead-time model on the plot and compare, in closed loop, the PI and PID controllers given by several tuning rules.',
 s1:'1. Open-loop step test',hint1:'Drag the black lines to the initial and final values, and the circles to draw the tangent of maximum slope; drag the tangent itself to shift it without changing its slope.',
 c1a:'Step test: process variable and graphical construction',c1ba:'Step test: controller output',
 s2:'2. Closed-loop comparison (on the true process)',dsp:'SP step (%)',ld:'Load (%)',
 hint2:'Setpoint change at t = 1 min; load (at the process input) at the dashed line. Drag the step dot (ΔSP), the line (load time) or its label (load value). Standard PID with a filtered derivative, N = 10.',
 c2a:'Closed loop: process variable',c2ba:'Closed loop: controller output',
 proc:'Process',ph:'Furnace',pi:'Heat exchanger',pf:'Cold room',
 dh:'Temperature (PV, % of transmitter range) vs. heater power (OP, %).',
 di:'Outlet water temperature (PV, %) vs. steam valve opening (OP, %).',
 df:'Temperature (PV, %) vs. refrigerant valve opening (OP, %). Opening the valve lowers the temperature.',
 u0:'Initial OP (%)',u1:'Final OP (%)',nz:'Noise (%)',rerun:'Repeat the test',resetG:'Reset the lines',
 model:'Model K·e<sup>−Ls</sup>/(τs + 1)',write:'Enter the values you read on the plot.',
 showM:'Overlay the model response on the test',showS:'Show the correct values',
 tun:'Tuning',rule:'Rule',variant:' (“improved”)',my:'My PID',
 tnote:'Standard PID parameters. Tick the ones to compare: PI as solid lines, PID as dashed lines.<br>SIMC PID (“improved”): Grimholt and Skogestad add a derivative τ<sub>D</sub> = L/3 (series PID) to the SIMC PI, using the same first-order-plus-dead-time model. The original SIMC PID starts from a second-order model.',
 fmlT:'Formulas',fml:FML_EN,
 msgM:'Enter K, L and τ of the model to compute the controllers.',msgR:'Tick a controller in the tuning table.',
 sp:'Setpoint',tan:'tangent',green:'In green, the correct construction.',useS:'Use K, L and τ (tangent + 63 %)'});""".replace('FML_ES',json.dumps(fml_es,ensure_ascii=False)).replace('FML_EN',json.dumps(fml_en,ensure_ascii=False))
rep('<h1>Identificación y sintonía de un PID</h1>','<h1 data-i18n="h1">Identificación y sintonía de un PID</h1>')
rep('<p>Haz el ensayo escalón','<p data-i18n="sub">Haz el ensayo escalón')
rep('<h2>1. Ensayo escalón en lazo abierto <span','<h2><span data-i18n="s1">1. Ensayo escalón en lazo abierto</span> <span')
rep('<p class="hint">Arrastra','<p class="hint" data-i18n="hint1">Arrastra')
rep('aria-label="Ensayo escalón: variable de proceso y construcción gráfica"','aria-label="" data-i18n-aria="c1a"')
rep('aria-label="Ensayo escalón: salida del controlador"','aria-label="" data-i18n-aria="c1ba"')
rep('<h2>2. Comparación en lazo cerrado (sobre el proceso real)\n','<h2><span data-i18n="s2">2. Comparación en lazo cerrado (sobre el proceso real)</span>\n')
rep('<label>Escalón SP (%) <input','<label><span data-i18n="dsp">Escalón SP (%)</span> <input')
rep('<label>Carga (%) <input','<label><span data-i18n="ld">Carga (%)</span> <input')
rep('<p class="hint">Consigna en t','<p class="hint" data-i18n="hint2">Consigna en t')
rep('aria-label="Lazo cerrado: variable de proceso"','aria-label="" data-i18n-aria="c2a"')
rep('aria-label="Lazo cerrado: salida del controlador"','aria-label="" data-i18n-aria="c2ba"')
rep('<h2>Proceso <select id="proc"><option value="h">Horno</option><option value="i">Intercambiador</option><option value="f">Cámara frigorífica</option>',
    '<h2><span data-i18n="proc">Proceso</span> <select id="proc"><option value="h" data-i18n="ph">Horno</option><option value="i" data-i18n="pi">Intercambiador</option><option value="f" data-i18n="pf">Cámara frigorífica</option>')
rep('<label>OP inicial (%)<input','<label><span data-i18n="u0" style="font-weight:600;color:inherit;font-size:13px">OP inicial (%)</span><input')
rep('<label>OP final (%)<input','<label><span data-i18n="u1" style="font-weight:600;color:inherit;font-size:13px">OP final (%)</span><input')
rep('<label>Ruido (%)<input','<label><span data-i18n="nz" style="font-weight:600;color:inherit;font-size:13px">Ruido (%)</span><input')
rep('id="rerun" style="flex:1">Repetir el ensayo</button>','id="rerun" style="flex:1" data-i18n="rerun">Repetir el ensayo</button>')
rep('id="resetG" style="flex:1">Recolocar las rectas</button>','id="resetG" style="flex:1" data-i18n="resetG">Recolocar las rectas</button>')
rep('<h2><span>Modelo K·e<sup>−Ls</sup>/(τs + 1)</span></h2>\n    <small>Escribe','<h2><span data-i18n="model">Modelo K·e<sup>−Ls</sup>/(τs + 1)</span></h2>\n    <small data-i18n="write">Escribe')
rep('<input type="checkbox" id="showM" checked>Superponer la respuesta del modelo al ensayo','<input type="checkbox" id="showM" checked><span data-i18n="showM">Superponer la respuesta del modelo al ensayo</span>')
rep('<input type="checkbox" id="showS">Mostrar los valores correctos','<input type="checkbox" id="showS"><span data-i18n="showS">Mostrar los valores correctos</span>')
rep('<h2>Sintonía</h2>','<h2 data-i18n="tun">Sintonía</h2>')
rep('<th>Regla</th>','<th data-i18n="rule">Regla</th>')
rep('<small>Parámetros del PID estándar.','<small data-i18n="tnote">Parámetros del PID estándar.')
# JS
rep("const msg=runs.length?'':!p?'Escribe K, L y τ del modelo para calcular los controladores.':'Marca algún controlador en la tabla de sintonía.';","const msg=runs.length?'':!p?t('msgM'):t('msgR');")
rep('border-top-style:dashed"></span>Consigna</span>`','border-top-style:dashed"></span>${t(\'sp\')}</span>`')
rep("${r[0]==='sk_pid'?' («mejorada»)':''}","${r[0]==='sk_pid'?t('variant'):''}")
rep("min (tangente) · τ","min (${t('tan')}) · τ")
rep("<small>En verde, la construcción correcta.</small>","<small>${t('green')}</small>")
rep('min-height:26px">Usar K, L y τ (tangente)</button>','min-height:26px">${t(\'useS\')}</button>')
rep("$('pdesc').textContent=P.desc;","$('pdesc').textContent=t('d'+k);")
rep("$('nz').value=S.nz;setProc('h');","window.onLang=()=>{$('pdesc').textContent=t('d'+S.proc);table();solText();all()};\napplyI18n();\n$('nz').value=S.nz;setProc('h');")
s=chrome(s,D+"\nObject.assign(I18N.es,{ixT:'Índices de desempeño',ixSp:'consigna',ixLd:'carga',ixN:'IAE: integral del error absoluto (% · min); cuanto menor, mejor se corrige el error. TV: variación total de la OP, Σ|ΔOP| (%); cuanto menor, más suave el control y menos desgaste del actuador. M<sub>s</sub>: margen de sensibilidad, máx |1/(1 + C·G)|; cuanto menor, más robusto el lazo (entre 1,4 y 2 se considera razonable). Los índices «consigna» y «carga» se separan en el instante de la carga.'});\nObject.assign(I18N.en,{ixT:'Performance indices',ixSp:'set point',ixLd:'load',ixN:'IAE: integral of the absolute error (% · min); the lower, the better the error is corrected. TV: total variation of the OP, Σ|ΔOP| (%); the lower, the smoother the control and the less actuator wear. M<sub>s</sub>: sensitivity margin, max |1/(1 + C·G)|; the lower, the more robust the loop (1.4 to 2 is considered reasonable). The «setpoint» and «load» indices are split at the load time.'});"+__import__('helps').js('ident'),help=True,diag='ident',mob='ident')
open('pid-tuning-rules.html','w').write(s);print('ok',len(s))
