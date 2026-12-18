import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('lin_orig.html').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(s.count(a),a[:90]); s=s.replace(a,b)
s=colors(s)
D="""I18N.es.title='Modelo no lineal frente a linealizado';I18N.en.title='Nonlinear vs. linearized model';
Object.assign(I18N.es,{h1:'Modelo no lineal frente a linealizado',
 sub:'Linealizar es sustituir la característica del sistema por su recta tangente en el punto de equilibrio. Cambia el punto y el tamaño del escalón y mira cuándo deja de valer.',
 resp:'Respuesta a un escalón de entrada en t =',play:'Reproducir',pause:'Pausa',cont:'Continuar',
 lNL:'Modelo no lineal',lLin:'Modelo linealizado',lEq:'Punto de equilibrio',c1a:'Respuesta temporal de los dos modelos',c3a:'Croquis animado del sistema',
 stat:'Característica estática',c2a:'Característica estática y recta tangente',dep:'Depósito',pen:'Péndulo',ptStep:'Punto de equilibrio y escalón',linM:'Modelo linealizado en el punto de equilibrio',
 rim:'borde del depósito',bottom:'fondo',
 h2dep:'Característica estática: caudal de salida q = k·√h',h2pen:'Característica estática: par de equilibrio T = m·g·l·sen θ',sinF:'T = m·g·l·sen θ',
 tanH:'Recta tangente en h<sub>0</sub>',tanT:'Recta tangente en θ<sub>0</sub>',inQ:'Caudal de entrada tras el escalón',inT:'Par aplicado tras el escalón',eq0:'Equilibrio inicial',eqF:'Equilibrio final no lineal / lineal',
 varH:'Variación final de h',varT:'Variación final de θ',nl:'no lineal',lin:'lineal',errL:'error del modelo lineal',
 wEmpty:'El caudal de entrada es nulo o negativo: el depósito se vacía.',wOver:'El depósito desborda: el equilibrio no lineal estaría en h = ',
 gPen:'G(s) = Δθ(s)/ΔT(s) = 1/(m·l²·s² + b·s + m·g·l·cos θ<sub>0</sub>)',
 wNoEq:'El par aplicado supera m·g·l = ',wNoEq2:' N·m: no hay equilibrio y el péndulo da vueltas.',
 w90:'En θ<sub>0</sub> = 90° el término lineal se anula: el modelo lineal no tiene término de posición.',
 wUnst:'Por encima de 90° el equilibrio es inestable: el modelo linealizado tiene un polo en el semiplano derecho y su respuesta diverge.',
 diverge:'diverge',
 nlDep:'Modelo no lineal (A = 2 m², k = 0.5 m^2.5/min, altura 5 m)',nlPen:'Modelo no lineal (m = 1 kg, l = 1 m, b = 1 N·m·s/rad, g = 9.81 m/s²)',
 linH:'Linealizado en h<sub>0</sub> (Taylor de primer orden)',linT:'Linealizado en θ<sub>0</sub> (Taylor de primer orden)',
 eqPen:'m·l²·d²θ/dt² + b·dθ/dt + m·g·l·sen θ = T',
 stepQ:'Escalón Δq<sub>e</sub> (% de q<sub>0</sub>)',stepT:'Escalón ΔT (N·m)',
 infQ:'Caudal de equilibrio q<sub>0</sub> = k·√h<sub>0</sub> = ',infQ2:' m³/min; escalón de ',infT:'Par de equilibrio T<sub>0</sub> = m·g·l·sen θ<sub>0</sub> = '});
Object.assign(I18N.en,{h1:'Nonlinear vs. linearized model',
 sub:'Linearizing means replacing the system characteristic by its tangent line at the equilibrium point. Change the point and the step size and see when it stops being valid.',
 resp:'Response to an input step at t =',play:'Play',pause:'Pause',cont:'Resume',
 lNL:'Nonlinear model',lLin:'Linearized model',lEq:'Equilibrium point',c1a:'Time response of both models',c3a:'Animated sketch of the system',
 stat:'Static characteristic',c2a:'Static characteristic and tangent line',dep:'Tank',pen:'Pendulum',ptStep:'Equilibrium point and step',linM:'Linearized model at the equilibrium point',
 rim:'tank rim',bottom:'bottom',
 h2dep:'Static characteristic: outflow q = k·√h',h2pen:'Static characteristic: equilibrium torque T = m·g·l·sin θ',sinF:'T = m·g·l·sin θ',
 tanH:'Tangent line at h<sub>0</sub>',tanT:'Tangent line at θ<sub>0</sub>',inQ:'Inflow after the step',inT:'Applied torque after the step',eq0:'Initial equilibrium',eqF:'Final equilibrium, nonlinear / linear',
 varH:'Final change in h',varT:'Final change in θ',nl:'nonlinear',lin:'linear',errL:'linear model error',
 wEmpty:'The inflow is zero or negative: the tank empties.',wOver:'The tank overflows: the nonlinear equilibrium would be at h = ',
 gPen:'G(s) = Δθ(s)/ΔT(s) = 1/(m·l²·s² + b·s + m·g·l·cos θ<sub>0</sub>)',
 wNoEq:'The applied torque exceeds m·g·l = ',wNoEq2:' N·m: there is no equilibrium and the pendulum spins round.',
 w90:'At θ<sub>0</sub> = 90° the linear term vanishes: the linear model has no position term.',
 wUnst:'Above 90° the equilibrium is unstable: the linearized model has a pole in the right half-plane and its response diverges.',
 diverge:'diverges',
 nlDep:'Nonlinear model (A = 2 m², k = 0.5 m^2.5/min, height 5 m)',nlPen:'Nonlinear model (m = 1 kg, l = 1 m, b = 1 N·m·s/rad, g = 9.81 m/s²)',
 linH:'Linearized at h<sub>0</sub> (first-order Taylor)',linT:'Linearized at θ<sub>0</sub> (first-order Taylor)',
 eqPen:'m·l²·d²θ/dt² + b·dθ/dt + m·g·l·sin θ = T',
 stepQ:'Step Δq<sub>e</sub> (% of q<sub>0</sub>)',stepT:'Step ΔT (N·m)',
 infQ:'Equilibrium flow q<sub>0</sub> = k·√h<sub>0</sub> = ',infQ2:' m³/min; step of ',infT:'Equilibrium torque T<sub>0</sub> = m·g·l·sin θ<sub>0</sub> = '});"""
rep('<h1>Modelo no lineal frente a linealizado</h1>','<h1 data-i18n="h1">Modelo no lineal frente a linealizado</h1>')
rep('<p>Linealizar es','<p data-i18n="sub">Linealizar es')
rep('<h2><span>Respuesta a un escalón de entrada en t = <span id="tst">','<h2><span><span data-i18n="resp">Respuesta a un escalón de entrada en t =</span> <span id="tst">')
rep('id="play">Reproducir</button>','id="play" data-i18n="play">Reproducir</button>')
rep('</span>Modelo no lineal</span>','</span><i data-i18n="lNL" style="font-style:normal">Modelo no lineal</i></span>')
rep('</span>Modelo linealizado</span>','</span><i data-i18n="lLin" style="font-style:normal">Modelo linealizado</i></span>')
rep('</span>Punto de equilibrio</span>','</span><i data-i18n="lEq" style="font-style:normal">Punto de equilibrio</i></span>')
rep('aria-label="Respuesta temporal de los dos modelos"','aria-label="" data-i18n-aria="c1a"')
rep('aria-label="Croquis animado del sistema"','aria-label="" data-i18n-aria="c3a"')
rep('aria-label="Característica estática y recta tangente"','aria-label="" data-i18n-aria="c2a"')
rep('aria-pressed="true">Depósito</button>','aria-pressed="true" data-i18n="dep">Depósito</button>')
rep('aria-pressed="false">Péndulo</button>','aria-pressed="false" data-i18n="pen">Péndulo</button>')
rep('<h2>Punto de equilibrio y escalón</h2>','<h2 data-i18n="ptStep">Punto de equilibrio y escalón</h2>')
rep('<h2>Modelo linealizado en el punto de equilibrio</h2>','<h2 data-i18n="linM">Modelo linealizado en el punto de equilibrio</h2>')
# JS
rep("x.fillText('borde del depósito',f.L+6,f.Y(DEP.H)-4);if(0>lo)x.fillText('fondo',","x.fillText(tr('rim'),f.L+6,f.Y(DEP.H)-4);if(0>lo)x.fillText(tr('bottom'),")
rep("x.fillText('borde del depósito',f.X(H)-5,","x.fillText(tr('rim'),f.X(H)-5,")
rep("$('h2c').textContent='Característica estática: caudal de salida q = k·√h';","$('h2c').textContent=tr('h2dep');")
rep("$('h2c').textContent='Característica estática: par de equilibrio T = m·g·l·sen θ';","$('h2c').textContent=tr('h2pen');")
rep('<em style="font-style:normal">Recta tangente en h<sub>0</sub></em>','<em style="font-style:normal">${tr(\'tanH\')}</em>')
rep('<em style="font-style:normal">Recta tangente en θ<sub>0</sub></em>','<em style="font-style:normal">${tr(\'tanT\')}</em>')
rep('</span>Caudal de entrada tras el escalón</span>','</span>${tr(\'inQ\')}</span>')
rep('</span>Par aplicado tras el escalón</span>','</span>${tr(\'inT\')}</span>')
rep('</span>Equilibrio inicial</span>','</span>${tr(\'eq0\')}</span>',2)
rep('</span>Equilibrio final no lineal / lineal</span>','</span>${tr(\'eqF\')}</span>',2)
rep('></span>T = m·g·l·sen θ</span>','></span>${tr(\'sinF\')}</span>')
rep("<br><br>Variación final de h<br>no lineal: <b>${fx(dn)}</b> m · lineal: <b>","<br><br>${tr('varH')}<br>${tr('nl')}: <b>${fx(dn)}</b> m · ${tr('lin')}: <b>")
rep('<div class="warn">El caudal de entrada es nulo o negativo: el depósito se vacía.</div>','<div class="warn">${tr(\'wEmpty\')}</div>')
rep('<div class="warn">El depósito desborda: el equilibrio no lineal estaría en h = ${fx(D.h1)} m.</div>','<div class="warn">${tr(\'wOver\')}${fx(D.h1)} m.</div>')
rep('<br>error del modelo lineal: <b>','<br>${tr(\'errL\')}: <b>',2)
rep("h=`G(s) = Δθ(s)/ΔT(s) = 1/(m·l²·s² + b·s + m·g·l·cos θ<sub>0</sub>)`;","h=tr('gPen');")
rep('<div class="warn">El par aplicado supera m·g·l = ${f3(PEN.m*PEN.g*PEN.l)} N·m: no hay equilibrio y el péndulo da vueltas.</div>','<div class="warn">${tr(\'wNoEq\')}${f3(PEN.m*PEN.g*PEN.l)}${tr(\'wNoEq2\')}</div>')
rep("<br><br>Variación final de θ<br>no lineal: <b>${fx(dn,1)}°</b> · lineal: <b>","<br><br>${tr('varT')}<br>${tr('nl')}: <b>${fx(dn,1)}°</b> · ${tr('lin')}: <b>")
rep("${Math.abs(D.c)<1e-6?'En θ<sub>0</sub> = 90° el término lineal se anula: el modelo lineal no tiene término de posición.':'Por encima de 90° el equilibrio es inestable: el modelo linealizado tiene un polo en el semiplano derecho y su respuesta diverge.'}","${Math.abs(D.c)<1e-6?tr('w90'):tr('wUnst')}")
rep("x.fillText(`lineal: ${fx(yl,2)} m`","x.fillText(`${tr('lin')}: ${fx(yl,2)} m`")
rep("x.fillText(`lineal: ${Math.abs(yl)<1e4?fx(yl,1)+'°':'diverge'}`","x.fillText(`${tr('lin')}: ${Math.abs(yl)<1e4?fx(yl,1)+'°':tr('diverge')}`")
rep("$('play').textContent='Reproducir';return}","$('play').textContent=tr('play');return}")
rep("PAUSED=true;$('play').textContent='Continuar';return}","PAUSED=true;$('play').textContent=tr('cont');return}")
rep("$('play').textContent='Pausa';lastT","$('play').textContent=tr('pause');lastT")
rep("function stopAnim(){PLAY=false;PAUSED=false;$('play').textContent='Reproducir'}","function stopAnim(){PLAY=false;PAUSED=false;$('play').textContent=tr('play')}")
rep('`<span class="lab">Modelo no lineal (A = ${DEP.A} m², k = ${DEP.k} m^2.5/min, altura ${DEP.H} m)</span>','`<span class="lab">${tr(\'nlDep\')}</span>')
rep('<span class="lab">Linealizado en h<sub>0</sub> (Taylor de primer orden)</span>','<span class="lab">${tr(\'linH\')}</span>')
rep('`<span class="lab">Modelo no lineal (m = ${PEN.m} kg, l = ${PEN.l} m, b = ${PEN.b} N·m·s/rad, g = ${PEN.g} m/s²)</span>m·l²·d²θ/dt² + b·dθ/dt + m·g·l·sen θ = T','`<span class="lab">${tr(\'nlPen\')}</span>${tr(\'eqPen\')}')
rep('<span class="lab">Linealizado en θ<sub>0</sub> (Taylor de primer orden)</span>','<span class="lab">${tr(\'linT\')}</span>')
rep("['Escalón Δq<sub>e</sub> (% de q<sub>0</sub>)',-90,150,1,'dq']","[tr('stepQ'),-90,150,1,'dq']")
rep("['Escalón ΔT (N·m)',-5,5,0.05,'dT']","[tr('stepT'),-5,5,0.05,'dT']")
rep("`Caudal de equilibrio q<sub>0</sub> = k·√h<sub>0</sub> = ${f3(q0)} m³/min; escalón de ${fx(q0*S.dq/100,3)} m³/min.`","`${tr('infQ')}${f3(q0)}${tr('infQ2')}${fx(q0*S.dq/100,3)} m³/min.`")
rep("`Par de equilibrio T<sub>0</sub> = m·g·l·sen θ<sub>0</sub> = ${f3(T0)} N·m.`","`${tr('infT')}${f3(T0)} N·m.`")
rep("setupSys();\nnew ResizeObserver","applyI18n();window.onLang=()=>{if(!PLAY)$('play').textContent=PAUSED?tr('cont'):tr('play');else $('play').textContent=tr('pause');setupSys()};\nsetupSys();\nnew ResizeObserver")
s=chrome(s,D+__import__('helps').js('lin'),help=True,mob='lin')
open('nonlinear-vs-linearized.html','w').write(s);print('ok',len(s))
