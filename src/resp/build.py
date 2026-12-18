import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Respuesta de un lazo PID';I18N.en.title='PID loop response';
Object.assign(I18N.es,{h1:'Respuesta de un lazo PID',
 sub:'Ensayo completo calculado al instante: escalón de consigna, perturbación de carga y ruido. Elige el proceso, cambia el controlador y compara con una respuesta de referencia.',
 fix:'Fijar como referencia',clr:'Borrar referencia',c1a:'Consigna y variable controlada',c2a:'Salida del controlador',
 proc:'Proceso',delay:'Retardo L',
 eh:'Horno',ef:'Cámara frigorífica',eq:'Proceso rápido',ei:'Con integrador',er:'Retardo dominante',eo:'Oscilatorio',
 dh:'Horno: temperatura frente a potencia, t en min.',df:'Cámara frigorífica: temperatura frente a apertura de la válvula de refrigerante, t en min.',
 dq:'t en s.',di:'Proceso integrador (p. ej., un nivel), t en s.',dr:'Retardo mayor que la constante de tiempo, t en s.',do:'Polos complejos poco amortiguados (ξ = 0,2), t en s.',
 actInv:'Ganancia positiva: acción inversa.',actDir:'Ganancia negativa: acción directa.',unst:'¡Proceso inestable en lazo abierto!',
 ctrl:'Controlador',tPID:'P, I y D sobre el error',tPI_D:'P e I sobre el error; D sobre la medida',tI_PD:'Solo I sobre el error; P y D sobre la medida',
 s_pid:'PID: las tres acciones actúan sobre el error e = SP − PV.',
 s_pi_d:'PI-D: la derivada actúa solo sobre la medida; evita el pico de la D al cambiar la consigna.',
 s_i_pd:'I-PD: solo la integral actúa sobre el error; P y D sobre la medida. Evita también el salto de la P al cambiar la consigna.',
 useBP:'Usar banda proporcional (BP = 100/K<sub>P</sub>)',BP:'BP (%)',noI:'Sin acción integral',filt:'Filtro de la derivada',
 test:'Ensayo',spS:'ΔSP',load:'Carga',ld:'carga',noise:'Ruido',win:'Ventana',raw:'Mostrar la OP que pide el controlador (sin saturar)',
 note:'ΔSP, carga y ruido en %, alrededor de PV = OP = 50 %. Escalón de consigna en t = {t1} {u}; ventana de {w} {u}, elegida según la dinámica del proceso. La carga se suma a la entrada del proceso.',
 yPV:'PV y SP (%)',mp:'Sobrepico',ts:'t. establecimiento (2 %)',refS:'Referencia',
 lsp:'Consigna SP',lpvm:'PV medida (con ruido)',lpv:'PV real',lop:'OP (discontinua: sin saturar)',lref:'Referencia',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'PID loop response',
 sub:'A complete test computed instantly: setpoint step, load disturbance and noise. Choose the process, change the controller and compare with a reference response.',
 fix:'Set as reference',clr:'Clear reference',c1a:'Setpoint and controlled variable',c2a:'Controller output',
 proc:'Process',delay:'Dead time L',
 eh:'Furnace',ef:'Cold room',eq:'Fast process',ei:'With integrator',er:'Dominant dead time',eo:'Oscillatory',
 dh:'Furnace: temperature vs. heater power, t in min.',df:'Cold room: temperature vs. refrigerant valve opening, t in min.',
 dq:'t in s.',di:'Integrating process (e.g. a level), t in s.',dr:'Dead time longer than the time constant, t in s.',do:'Lightly damped complex poles (ζ = 0.2), t in s.',
 actInv:'Positive gain: reverse action.',actDir:'Negative gain: direct action.',unst:'Open-loop unstable process!',
 ctrl:'Controller',tPID:'P, I and D on the error',tPI_D:'P and I on the error; D on the measurement',tI_PD:'Only I on the error; P and D on the measurement',
 s_pid:'PID: all three actions act on the error e = SP − PV.',
 s_pi_d:'PI-D: the derivative acts on the measurement only; it avoids the derivative kick when the setpoint changes.',
 s_i_pd:'I-PD: only the integral acts on the error; P and D act on the measurement. It also avoids the proportional jump when the setpoint changes.',
 useBP:'Use proportional band (PB = 100/K<sub>P</sub>)',BP:'PB (%)',noI:'No integral action',filt:'Derivative filter',
 test:'Test',spS:'ΔSP',load:'Load',ld:'load',noise:'Noise',win:'Window',raw:'Show the OP requested by the controller (unsaturated)',
 note:'ΔSP, load and noise in %, around PV = OP = 50 %. Setpoint step at t = {t1} {u}; window of {w} {u}, chosen from the process dynamics. The load is added to the process input.',
 yPV:'PV and SP (%)',mp:'Overshoot',ts:'Settling time (2 %)',refS:'Reference',
 lsp:'Setpoint SP',lpvm:'Measured PV (noisy)',lpv:'True PV',lop:'OP (dashed: unsaturated)',lref:'Reference',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'Order 8 at most',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('resp'),help=True,diag='resp',mob='resp')
open('pid-response-explorer.html','w').write(s);print('ok',len(s))
