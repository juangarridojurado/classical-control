import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Errores en régimen permanente';I18N.en.title='Steady-state error';
Object.assign(I18N.es,{h1:'Errores en régimen permanente',
 sub:'Elige la entrada de referencia y el tipo del sistema y mira cuánto error queda cuando la respuesta se asienta. Compara lo que se mide en la simulación con las constantes de error K<sub>p</sub>, K<sub>v</sub> y K<sub>a</sub>.',
 c1a:'Referencia y salida',eT:'Error e(t) = r(t) − y(t)',tabT:'Error en régimen permanente ante la referencia, según el tipo y la entrada',sys:'Sistema',
 loop:'Lazo cerrado con realimentación unitaria y la ganancia K en serie con G(s).',inp:'Entrada',i0:'Escalón',i1:'Rampa',i2:'Parábola',kT:'Constantes de error',
 et0:'Tipo 0',et1:'Tipo 1',et2:'Tipo 2',typ:'Tipo',oneInt:'un integrador',noInt:'sin integradores',lim:'lím',nInt:'{n} integradores',typNeg:'Tipo negativo: G(s) tiene más ceros que polos en s = 0',
 unst:'El lazo cerrado es inestable con este K: el error en régimen permanente no tiene sentido.',
 lr:'Referencia r(t)',ly:'Salida y(t)',
 mFin:'Medido en la simulación: e({t} s) = {v}',mGrow:'Medido en la simulación: e({t} s) = {v}; el error crece sin límite',mUnst:'Sin valor medido: la respuesta diverge.',
 eTyp:'Como mucho, tipo 3',zoom:'Ampliación: t de {a} a {b} s',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',eNum:'Numerador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Steady-state error',
 sub:'Choose the reference input and the system type and see how much error remains once the response settles. Compare what is measured in the simulation with the error constants K<sub>p</sub>, K<sub>v</sub> and K<sub>a</sub>.',
 c1a:'Reference and output',eT:'Error e(t) = r(t) − y(t)',tabT:'Steady-state error to the reference, by system type and input',sys:'System',
 loop:'Closed loop with unity feedback and the gain K in series with G(s).',inp:'Input',i0:'Step',i1:'Ramp',i2:'Parabola',kT:'Error constants',
 et0:'Type 0',et1:'Type 1',et2:'Type 2',typ:'Type',oneInt:'one integrator',noInt:'no integrators',lim:'lim',nInt:'{n} integrators',typNeg:'Negative type: G(s) has more zeros than poles at s = 0',
 unst:'The closed loop is unstable with this K: the steady-state error is meaningless.',
 lr:'Reference r(t)',ly:'Output y(t)',
 mFin:'Measured in the simulation: e({t} s) = {v}',mGrow:'Measured in the simulation: e({t} s) = {v}; the error grows without bound',mUnst:'No measured value: the response diverges.',
 eTyp:'At most type 3',zoom:'Zoom: t from {a} to {b} s',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',eNum:'Zero numerator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'At most order 8',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('sse'),help=True,mob='sse')
open('steady-state-error.html','w').write(s);print('ok',len(s))
