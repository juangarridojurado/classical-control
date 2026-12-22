import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Margen de fase y respuesta temporal';I18N.en.title='Phase margin and time response';
Object.assign(I18N.es,{h1:'Margen de fase y respuesta temporal',
 sub:'El margen de fase y la frecuencia de cruce del lazo abierto anticipan cómo será la respuesta al escalón en lazo cerrado. Cambia K o añade retardo y compara lo que se mide con las reglas aproximadas.',
 ofL:'de K·G(s)·e<sup>−Ls</sup>',ma:'Bode de módulo',fa:'Bode de fase',stT:'Respuesta al escalón en lazo cerrado',sys:'Sistema',
 loop:'Lazo cerrado con realimentación unitaria y la ganancia K en serie con G(s).',
 kN:'K sube la curva de módulo: cambian ω<sub>c</sub> y el margen de fase.',lN:'Retardo añadido e<sup>−Ls</sup> (s): resta fase sin cambiar el módulo, así que baja el margen de fase con ω<sub>c</sub> fija.',
 fix:'Fijar como referencia',clr:'Borrar referencia',ccl:'Ver el módulo en lazo cerrado (M<sub>r</sub> y ω<sub>BW</sub>)',
 ea:'Segundo orden',eb:'Tres polos',ec:'Con retardo',ed:'Con cero lento',ee:'Resonante',
 lol:'Lazo abierto',lcl:'Lazo cerrado',lref:'Referencia',pmS:'MF',meas:'Medido en la curva',est:'Estimación a partir de MF y ω<sub>c</sub>',ord:'orden de magnitud',
 noWc:'|K·G| no cruza 0 dB: no hay ω<sub>c</sub>',unst:'El lazo cerrado es inestable: no hay valores medidos.',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',eNum:'Numerador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Phase margin and time response',
 sub:'The phase margin and the crossover frequency of the open loop anticipate the closed-loop step response. Change K or add dead time and compare what is measured with the approximate rules.',
 ofL:'of K·G(s)·e<sup>−Ls</sup>',ma:'Bode magnitude plot',fa:'Bode phase plot',stT:'Closed-loop step response',sys:'System',
 loop:'Closed loop with unity feedback and the gain K in series with G(s).',
 kN:'K raises the magnitude curve: both ω<sub>c</sub> and the phase margin change.',lN:'Added dead time e<sup>−Ls</sup> (s): it subtracts phase without changing the magnitude, so the phase margin drops with ω<sub>c</sub> fixed.',
 fix:'Set as reference',clr:'Clear reference',ccl:'Show the closed-loop magnitude (M<sub>r</sub> and ω<sub>BW</sub>)',
 ea:'Second order',eb:'Three poles',ec:'With dead time',ed:'Slow zero',ee:'Resonant',
 lol:'Open loop',lcl:'Closed loop',lref:'Reference',pmS:'PM',meas:'Measured on the curve',est:'Estimate from PM and ω<sub>c</sub>',ord:'order of magnitude',
 noWc:'|K·G| does not cross 0 dB: there is no ω<sub>c</sub>',unst:'The closed loop is unstable: no measured values.',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',eNum:'Zero numerator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'At most order 8',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('pm'),help=True,diag='pm',mob='pm')
open('phase-margin-response.html','w').write(s);print('ok',len(s))
