import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Windup y antiwindup';I18N.en.title='Windup and anti-windup';
Object.assign(I18N.es,{h1:'Windup y antiwindup',
 sub:'Cuando la salida del controlador se satura, la acción integral sigue acumulando error (windup) y la respuesta empeora. Compara la respuesta ideal, la real con saturación y la real con un método antiwindup.',
 c1a:'Consigna y variable controlada',c2a:'Salida del controlador',proc:'Proceso',delay:'Retardo L',
 eh:'Horno',ef:'Cámara frigorífica',eq:'Proceso rápido',er:'Retardo dominante',
 dh:'Horno, t en min.',df:'Cámara frigorífica, t en min.',dq:'t en s.',dr:'t en s.',
 actInv:'Ganancia positiva: acción inversa.',actDir:'Ganancia negativa: acción directa.',unst:'¡Proceso inestable en lazo abierto!',
 ctrl:'Controlador PID',dnote:'Derivada sobre la medida, con filtro N = 10.',
 lims:'Limitaciones del actuador',opmax:'OP máx.',opmin:'OP mín.',rate:'Limitar la velocidad de cambio de la OP (%/{u})',rmax:'Vel.',
 test:'Ensayo',spS:'ΔSP',back:'vuelta',
 note:'La consigna parte de 50 %, da el escalón ΔSP en t = {t1} {u} y vuelve a 50 % en t<sub>vuelta</sub>. Ventana de {w} {u}.',
 aw:'Antiwindup',awOn:'Activar',awOff:'Desactivar',mClamp:'Integración condicional',mBC:'Back-calculation',
 dClamp:'La integral se congela mientras la OP está limitada y el error la empujaría más al límite. Sin parámetros.',
 dBC:'La diferencia entre la OP aplicada y la pedida se realimenta a la integral con ganancia 1/T<sub>t</sub>.',
 ttnote:'Habitual: T<sub>t</sub> = √(T<sub>I</sub>·T<sub>D</sub>) (entre T<sub>D</sub> y T<sub>I</sub>); en un PI, T<sub>t</sub> = T<sub>I</sub>.',ttReset:'Volver al valor recomendado',
 yPV:'PV y SP (%)',lsp:'Consigna SP',lideal:'Ideal (sin limitaciones)',lsat:'Con limitaciones, sin antiwindup (PV / OP)',law:'Con antiwindup',lraw:'OP que pide el controlador',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Windup and anti-windup',
 sub:'When the controller output saturates, the integral action keeps accumulating error (windup) and the response deteriorates. Compare the ideal response, the real one with saturation and the real one with an anti-windup method.',
 c1a:'Setpoint and controlled variable',c2a:'Controller output',proc:'Process',delay:'Dead time L',
 eh:'Furnace',ef:'Cold room',eq:'Fast process',er:'Dominant dead time',
 dh:'Furnace, t in min.',df:'Cold room, t in min.',dq:'t in s.',dr:'t in s.',
 actInv:'Positive gain: reverse action.',actDir:'Negative gain: direct action.',unst:'Open-loop unstable process!',
 ctrl:'PID controller',dnote:'Derivative on the measurement, filtered with N = 10.',
 lims:'Actuator limits',opmax:'OP max.',opmin:'OP min.',rate:'Limit the OP rate of change (%/{u})',rmax:'Rate',
 test:'Test',spS:'ΔSP',back:'return',
 note:'The setpoint starts at 50 %, steps by ΔSP at t = {t1} {u} and returns to 50 % at t<sub>return</sub>. Window of {w} {u}.',
 aw:'Anti-windup',awOn:'Enable',awOff:'Disable',mClamp:'Conditional integration',mBC:'Back-calculation',
 dClamp:'The integral is frozen while the OP is limited and the error would push it further into the limit. No parameters.',
 dBC:'The difference between the applied and the requested OP is fed back to the integral with gain 1/T<sub>t</sub>.',
 ttnote:'Usual: T<sub>t</sub> = √(T<sub>I</sub>·T<sub>D</sub>) (between T<sub>D</sub> and T<sub>I</sub>); for a PI, T<sub>t</sub> = T<sub>I</sub>.',ttReset:'Back to the recommended value',
 yPV:'PV and SP (%)',lsp:'Setpoint SP',lideal:'Ideal (no limits)',lsat:'With limits, no anti-windup (PV / OP)',law:'With anti-windup',lraw:'OP requested by the controller',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'Order 8 at most',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('aw'),help=True,diag='aw',mob='aw')
open('pid-antiwindup.html','w').write(s);print('ok',len(s))
