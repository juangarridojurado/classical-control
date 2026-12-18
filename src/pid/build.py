import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('pid_orig.html').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(s.count(a),a[:80]); s=s.replace(a,b)
s=colors(s)
D=r"""I18N.es.title='Lazo PID en tiempo real';I18N.en.title='Real-time PID loop';
Object.assign(I18N.es,{
 h1:'Lazo PID en tiempo real',
 sub:'Simulación en tiempo real. Cambia la consigna, pasa de manual a automático, mete perturbaciones o ruido y ajusta el controlador mientras el proceso evoluciona.',
 pause:'Pausa',cont:'Continuar',reset:'Reiniciar',speed:'Velocidad',speedTip:'×1: un minuto de proceso por segundo',win:'Ventana de tiempo',
 s025:'×0,25',s05:'×0,5',
 c1aria:'Consigna y variable controlada',c2aria:'Salida del controlador',
 lsp:'Consigna SP',lpvm:'PV medida (con ruido)',lpv:'PV real (sin ruido)',lop:'OP (gráfica inferior)',
 yPV:'PV y SP (%)',err:'error',sat:'OP saturada',
 proc:'Proceso',ph:'Horno',pf:'Cámara frigorífica',
 dh:'Temperatura (PV, % del rango del transmisor) frente a potencia de las resistencias (OP, %). Ganancia positiva: al subir la OP sube la PV. Modelo: 0,8·e^(−s)/((6s+1)(2s+1)), t en min.',
 df:'Temperatura (PV, %) frente a apertura de la válvula de refrigerante (OP, %). Ganancia negativa: al abrir la válvula baja la PV. Modelo: −0,8·e^(−s)/((6s+1)(2s+1)), t en min.',
 man:'Manual',auto:'Automático',ctrl:'Controlador',inv:'Inversa',dir:'Directa',
 tStd:'Todas las acciones sobre el error',tPID:'Derivada solo sobre la medida',
 useBP:'Usar banda proporcional<br>(BP = 100/K<sub>P</sub>)',BP:'BP (%)',noI:'Sin acción integral',filt:'Filtro de la derivada',
 dist:'Perturbaciones y ruido',load:'Carga',noise:'Ruido',
 note:'En %. La carga se suma a la entrada del proceso (p. ej., abrir la puerta); el ruido, a la medida.'});
Object.assign(I18N.en,{
 h1:'Real-time PID loop',
 sub:'Real-time simulation. Change the setpoint, switch from manual to automatic, add disturbances or noise and tune the controller while the process evolves.',
 pause:'Pause',cont:'Resume',reset:'Restart',speed:'Speed',speedTip:'×1: one minute of process time per second',win:'Time window',
 s025:'×0.25',s05:'×0.5',
 c1aria:'Setpoint and controlled variable',c2aria:'Controller output',
 lsp:'Setpoint SP',lpvm:'Measured PV (noisy)',lpv:'True PV (noise-free)',lop:'OP (lower plot)',
 yPV:'PV and SP (%)',err:'error',sat:'OP saturated',
 proc:'Process',ph:'Furnace',pf:'Cold room',
 dh:'Temperature (PV, % of transmitter range) vs. heater power (OP, %). Positive gain: raising the OP raises the PV. Model: 0.8·e^(−s)/((6s+1)(2s+1)), t in min.',
 df:'Temperature (PV, %) vs. refrigerant valve opening (OP, %). Negative gain: opening the valve lowers the PV. Model: −0.8·e^(−s)/((6s+1)(2s+1)), t in min.',
 man:'Manual',auto:'Automatic',ctrl:'Controller',inv:'Reverse',dir:'Direct',
 tStd:'All actions on the error',tPID:'Derivative on the measurement only',
 useBP:'Use proportional band<br>(PB = 100/K<sub>P</sub>)',BP:'PB (%)',noI:'No integral action',filt:'Derivative filter',
 dist:'Disturbances and noise',load:'Load',noise:'Noise',
 note:'In %. The load is added to the process input (e.g. opening the door); the noise, to the measurement.'});"""
rep('<h1>Lazo PID de un horno</h1>','<h1 data-i18n="h1">Lazo PID en tiempo real</h1>')
rep('<title>Lazo PID de un horno</title>','<title>Lazo PID en tiempo real</title>')
rep('<p>Simulación en tiempo real.','<p data-i18n="sub">Simulación en tiempo real.')
rep('<button type="button" class="btn" id="play">Pausa</button><button type="button" class="btn" id="reset">Reiniciar</button><select id="spd" class="btn" aria-label="Velocidad" title="×1: un minuto de proceso por segundo"><option value="0.25">×0,25</option><option value="0.5">×0,5</option>',
    '<button type="button" class="btn" id="play">Pausa</button><button type="button" class="btn" id="reset" data-i18n="reset">Reiniciar</button><select id="spd" class="btn" aria-label="Velocidad" data-i18n-aria="speed" data-i18n-title="speedTip" title="×1: un minuto de proceso por segundo"><option value="0.25" data-i18n="s025">×0,25</option><option value="0.5" data-i18n="s05">×0,5</option>')
rep('<select id="win" class="btn" aria-label="Ventana de tiempo">','<select id="win" class="btn" aria-label="Ventana de tiempo" data-i18n-aria="win">')
rep('<canvas id="c1" aria-label="Consigna y variable controlada">','<canvas id="c1" aria-label="Consigna y variable controlada" data-i18n-aria="c1aria">')
rep('<canvas id="c2" aria-label="Salida del controlador">','<canvas id="c2" aria-label="Salida del controlador" data-i18n-aria="c2aria">')
rep('<h2>Proceso <select','<h2><span data-i18n="proc">Proceso</span> <select')
rep('<option value="h">Horno</option><option value="f">Cámara frigorífica</option>','<option value="h" data-i18n="ph">Horno</option><option value="f" data-i18n="pf">Cámara frigorífica</option>')
rep('<button type="button" data-m="man">Manual</button><button type="button" data-m="auto">Automático</button>','<button type="button" data-m="man" data-i18n="man">Manual</button><button type="button" data-m="auto" data-i18n="auto">Automático</button>')
rep('<h2>Controlador</h2>','<h2 data-i18n="ctrl">Controlador</h2>')
rep('<button type="button" data-a="inv">Inversa</button><button type="button" data-a="dir">Directa</button>','<button type="button" data-a="inv" data-i18n="inv">Inversa</button><button type="button" data-a="dir" data-i18n="dir">Directa</button>')
rep('title="Todas las acciones sobre el error"','title="Todas las acciones sobre el error" data-i18n-title="tStd"')
rep('title="Derivada solo sobre la medida"','title="Derivada solo sobre la medida" data-i18n-title="tPID"')
rep('<span>Usar banda proporcional<br>(BP = 100/K<sub>P</sub>)</span>','<span data-i18n="useBP">Usar banda proporcional<br>(BP = 100/K<sub>P</sub>)</span>')
rep('<span>Sin acción integral</span>','<span data-i18n="noI">Sin acción integral</span>')
rep('<span>Filtro de la derivada</span>','<span data-i18n="filt">Filtro de la derivada</span>')
rep('<h2>Perturbaciones y ruido</h2>','<h2 data-i18n="dist">Perturbaciones y ruido</h2>')
rep('<div class="row"><b>Carga</b>','<div class="row"><b data-i18n="load">Carga</b>')
rep('<div class="row"><b>Ruido</b>','<div class="row"><b data-i18n="noise">Ruido</b>')
rep('<small>En %. La carga se suma','<small data-i18n="note">En %. La carga se suma')
# JS
rep("plot($('c1'),s,0,100,'PV y SP (%)');","plot($('c1'),s,0,100,t('yPV'));")
rep('<span>error <b class="v"','<span>${t(\'err\')} <b class="v"')
rep('style="color:var(--acc)">OP saturada</b>','style="color:var(--acc)">${t(\'sat\')}</b>')
rep("$('lK').innerHTML=S.bp?'BP (%)':'K<sub>P</sub>';","$('lK').innerHTML=S.bp?t('BP'):'K<sub>P</sub>';")
rep("$('pdesc').textContent=PROC[S.proc].desc;","$('pdesc').textContent=t('d'+S.proc);")
rep("$('play').textContent=S.run?'Pausa':'Continuar'})","$('play').textContent=S.run?t('pause'):t('cont')})")
rep("""const LEG=[['sp','Consigna SP','--cS',true],['pvm','PV medida (con ruido)','--cB'],['pv','PV real (sin ruido)','--acc']];
$('leg').innerHTML=LEG.map(([k,t,c,d])=>`<label><input type="checkbox" data-k="${k}" checked><span class="sw" style="border-color:var(${c});${d?'border-top-style:dashed':''}"></span>${t}</label>`).join('')+`<span style="display:flex;gap:5px;align-items:center"><span class="sw" style="border-color:var(--cG)"></span>OP (gráfica inferior)</span>`;""",
"""const LEG=[['sp','lsp','--cS',true],['pvm','lpvm','--cB'],['pv','lpv','--acc']];
$('leg').innerHTML=LEG.map(([k,tk,c,d])=>`<label><input type="checkbox" data-k="${k}" checked><span class="sw" style="border-color:var(${c});${d?'border-top-style:dashed':''}"></span><span data-i18n="${tk}"></span></label>`).join('')+`<span style="display:flex;gap:5px;align-items:center"><span class="sw" style="border-color:var(--cG)"></span><span data-i18n="lop"></span></span>`;""")
rep("reset();sync();\nlet last","window.onLang=()=>{tipUpd();$('play').textContent=S.run?t('pause'):t('cont');showK();sync();draw()};\napplyI18n();window.onLang();\nreset();sync();\nlet last")
exec(open('proc_patch.py').read())
s=chrome(s,D+__import__('helps').js('pid'),help=True,diag='pid',mob='pid')
open('pid-loop-simulator.html','w').write(s)
print('ok',len(s))
