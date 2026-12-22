import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Estabilidad de Nyquist';I18N.en.title='Nyquist stability';
Object.assign(I18N.es,{h1:'Estabilidad de Nyquist',
 sub:'Cuenta las vueltas del diagrama de Nyquist alrededor de −1 y aplica Z = N + P. Cambia K y mira cómo cambian las vueltas, los márgenes de ganancia y de fase y el margen de sensibilidad.',
 clk2:'pulsa sobre la curva para elegir ω',ofL:'de K·G(s)',clk:'pulsa o arrastra',na:'Diagrama de Nyquist',ma:'Bode de módulo',fa:'Bode de fase',
 sys:'Sistema',dl:'Retardo L',loop:'Lazo cerrado con realimentación unitaria y la ganancia K en serie con G(s).',
 mv:'Dejar fija la curva de G(s) y mover el punto −1/K',mg:'Márgenes',smg:'Dibujar márgenes de ganancia y fase',sms:'Dibujar el margen de sensibilidad',
 ea:'Tres polos, uno en el origen',eb:'Tipo 2 con un cero',ec:'Inestable en lazo abierto',ed:'Con retardo',ee:'Inestable al bajar K',ef:'Márgenes engañosos',
 nN:'N: vueltas de la curva completa alrededor de −1 en sentido horario (negativas si son antihorarias). P: polos de G(s) en el semiplano derecho. Z: polos del lazo cerrado en el semiplano derecho.',
 chk:'Comprobación con las raíces del lazo cerrado: Z = {z}',chkP:'Comprobación con las raíces del lazo cerrado, con el retardo aproximado por Padé de orden 6: Z = {z}',
 vSt:'Lazo cerrado estable',vUn:'Lazo cerrado inestable: {z} polos en el semiplano derecho',vCr:'Críticamente estable: la curva pasa por −1',
 arcL:'−{n}° (ω = 0⁻ → 0⁺)',gmS:'MG',pmS:'MF',gm:'Margen de ganancia',pm:'Margen de fase',sm1:'Margen de sensibilidad',kcr:'K críticos (cortes de G con el eje real negativo):',
 eAx:'G(s) tiene polos sobre el eje imaginario fuera del origen: esta herramienta no los admite',eBip:'Con retardo, G(s) debe ser estrictamente propia',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',eNum:'Numerador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Nyquist stability',
 sub:'Count the encirclements of −1 by the Nyquist plot and apply Z = N + P. Change K and see how the encirclements, the gain and phase margins and the sensitivity margin change.',
 clk2:'click on the curve to choose ω',ofL:'of K·G(s)',clk:'click or drag',na:'Nyquist plot',ma:'Bode magnitude plot',fa:'Bode phase plot',
 sys:'System',dl:'Dead time L',loop:'Closed loop with unity feedback and the gain K in series with G(s).',
 mv:'Keep the G(s) curve fixed and move the point −1/K',mg:'Margins',smg:'Draw gain and phase margins',sms:'Draw the sensitivity margin',
 ea:'Three poles, one at the origin',eb:'Type 2 with a zero',ec:'Open-loop unstable',ed:'With dead time',ee:'Unstable when K decreases',ef:'Misleading margins',
 nN:'N: clockwise encirclements of −1 by the complete curve (negative if counterclockwise). P: poles of G(s) in the right half-plane. Z: closed-loop poles in the right half-plane.',
 chk:'Check with the closed-loop roots: Z = {z}',chkP:'Check with the closed-loop roots, with the dead time approximated by a 6th-order Padé: Z = {z}',
 vSt:'Closed loop stable',vUn:'Closed loop unstable: {z} poles in the right half-plane',vCr:'Marginally stable: the curve passes through −1',
 arcL:'−{n}° (ω = 0⁻ → 0⁺)',gmS:'GM',pmS:'PM',gm:'Gain margin',pm:'Phase margin',sm1:'Sensitivity margin',kcr:'Critical K (crossings of G with the negative real axis):',
 eAx:'G(s) has poles on the imaginary axis away from the origin: this tool does not support them',eBip:'With dead time, G(s) must be strictly proper',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',eNum:'Zero numerator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'At most order 8',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('nyq'),help=True,mob='nyq')
open('nyquist-stability.html','w').write(s);print('ok',len(s))
