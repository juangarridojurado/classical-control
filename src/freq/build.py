import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Respuesta en frecuencia';I18N.en.title='Frequency response';
Object.assign(I18N.es,{h1:'Respuesta en frecuencia',
 sub:'Mete una senoide de frecuencia ω y mira la salida en régimen permanente: su amplitud es |G(jω)| y su desfase es ∠G(jω). Es el mismo número complejo que se ve como punto en el Bode y como vector en el Nyquist.',
 tT:'Respuesta a una senoide',clk:'pulsa o arrastra para cambiar ω',clk2:'pulsa sobre la curva',ma:'Bode de módulo',fa:'Bode de fase',na:'Diagrama de Nyquist',
 sys:'Sistema',dl:'Retardo L',wU:'ω en rad/s (escala logarítmica).',swp:'Barrer ω',stop:'Parar',
 trn:'Ver también el transitorio inicial (entrada aplicada en t = 0)',
 ep1:'Primer orden',ep2:'Resonancia (ξ = 0.2)',ep3:'Con integrador',ep4:'Con un cero',ep5:'Con retardo',ep6:'Fase no mínima',
 lin:'Entrada sen(ωt)',lout:'Salida',per:'Periodo 2π/ω',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',eNum:'Numerador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Frequency response',
 sub:'Feed a sine wave of frequency ω and look at the steady-state output: its amplitude is |G(jω)| and its phase shift is ∠G(jω). It is the same complex number seen as a point on the Bode plot and as a vector on the Nyquist plot.',
 tT:'Response to a sine wave',clk:'click or drag to change ω',clk2:'click on the curve',ma:'Bode magnitude plot',fa:'Bode phase plot',na:'Nyquist plot',
 sys:'System',dl:'Dead time L',wU:'ω in rad/s (logarithmic scale).',swp:'Sweep ω',stop:'Stop',
 trn:'Also show the initial transient (input applied at t = 0)',
 ep1:'First order',ep2:'Resonance (ζ = 0.2)',ep3:'With integrator',ep4:'With a zero',ep5:'With dead time',ep6:'Non-minimum phase',
 lin:'Input sin(ωt)',lout:'Output',per:'Period 2π/ω',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',eNum:'Zero numerator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'At most order 8',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('freq'),help=True,mob='freq')
open('frequency-response.html','w').write(s);print('ok',len(s))
