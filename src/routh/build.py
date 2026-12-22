import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Estabilidad de Routh-Hurwitz';I18N.en.title='Routh–Hurwitz stability';
Object.assign(I18N.es,{h1:'Estabilidad de Routh-Hurwitz',
 help:'<div><h3>Objetivo</h3><p>Ver cómo el criterio de Routh decide la estabilidad del lazo cerrado en función de la ganancia K y relacionarlo con dónde están los polos y con la respuesta al escalón.</p></div>'+
 '<div><h3>Cómo se usa</h3><ol><li>Elige un ejemplo o escribe G(s). Debajo aparece la ecuación característica 1 + K·G(s) = 0.</li><li>Mueve K: la tabla numérica se recalcula, con la primera columna resaltada y los cambios de signo marcados.</li><li>La tabla en función de K da la condición de cada elemento de la primera columna; a la derecha, el rango de K estable.</li><li>Pulsa un K crítico para ir exactamente a él.</li><li>Compara con los polos del plano s y con la respuesta al escalón.</li></ol></div>'+
 '<div><h3>Prueba esto</h3><ul><li>En «Tres polos, uno en el origen», sube K de 2 a 8: ¿en qué K cambia de signo la primera columna? ¿Cuántos polos pasan al semiplano derecho?</li><li>Pulsa K = 6: aparece una fila de ceros. Comprueba que las raíces del polinomio auxiliar son los polos sobre el eje imaginario y que la respuesta oscila sin crecer ni decrecer.</li><li>En «Inestable en lazo abierto», ¿qué K mínimo hace falta para que el lazo cerrado sea estable?</li><li>En «Cero en la primera columna», sigue cómo se resuelve con ε.</li></ul></div>',
 sub:'Cierra el lazo con una ganancia K y mira cómo cambian la tabla de Routh, los cambios de signo de la primera columna y los polos en lazo cerrado. La tabla en función de K da el rango de K estable.',
 clT:'Polos en lazo cerrado',cpa:'Plano s con los polos en lazo cerrado',tsT:'Tabla de Routh en función de K',stT:'Respuesta al escalón en lazo cerrado',sys:'Sistema',
 loop:'Lazo cerrado con realimentación unitaria y la ganancia K en serie con G(s).',rng:'Rango de estabilidad',crit:'Valores críticos de K (pulsa para ir a ellos):',
 ea:'Tres polos, uno en el origen',eb:'Triple polo en −1',ec:'Cuarto orden',ed:'Inestable en lazo abierto',ee:'Cero en la primera columna',ef:'Doble integrador y un cero',
 tnT:'Tabla de Routh para K = ',chg:'← cambio de signo',
 ch0:'Sin cambios de signo en la primera columna: ningún polo en el semiplano derecho.',
 ch1:'1 cambio de signo en la primera columna: 1 polo en el semiplano derecho.',
 chN:'{n} cambios de signo en la primera columna: {n} polos en el semiplano derecho.',
 auxN:'Fila de ceros en {p} (*): se forma el polinomio auxiliar A(s) = {A} con la fila de encima y se sustituye la fila por los coeficientes de su derivada. Las raíces de A(s) son también raíces del sistema.',
 epsN:'Cero en la primera columna en {p}: se sustituye por ε, pequeño y positivo, y se sigue.',
 vSt:'Estable',vCr:'Críticamente estable',vUn:'Inestable',jw:'Polos sobre el eje imaginario: ',clp:'Polos: ',
 symFail:'En {p} aparece un cero en la primera columna para cualquier K, con el resto de la fila no nulo. La tabla en función de K no sigue: mira la tabla numérica, que lo resuelve con ε.',
 cond:'Con la primera fila positiva, todos los elementos de la primera columna deben ser positivos:',noK:'La primera columna no depende de K.',
 or:'o',never:'ningún K',anyK:'cualquier K',stFor:'Estable para',stNone:'Ningún valor de K hace estable el lazo.',
 pole0:'polo en s = 0',noCrit:'No hay valores críticos.',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',eNum:'Numerador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Routh–Hurwitz stability',
 help:'<div><h3>Purpose</h3><p>See how the Routh criterion decides closed-loop stability as a function of the gain K, and relate it to where the poles are and to the step response.</p></div>'+
 '<div><h3>How to use it</h3><ol><li>Choose an example or type G(s). The characteristic equation 1 + K·G(s) = 0 appears below.</li><li>Move K: the numerical array is recomputed, with the first column highlighted and the sign changes marked.</li><li>The array as a function of K gives the condition for each first-column element; on the right, the stable range of K.</li><li>Click a critical K to go exactly to it.</li><li>Compare with the poles on the s-plane and with the step response.</li></ol></div>'+
 '<div><h3>Try this</h3><ul><li>In «Three poles, one at the origin», raise K from 2 to 8: at which K does the first column change sign? How many poles move to the right half-plane?</li><li>Click K = 6: a row of zeros appears. Check that the roots of the auxiliary polynomial are the poles on the imaginary axis and that the response oscillates without growing or decaying.</li><li>In «Open-loop unstable», what minimum K makes the closed loop stable?</li><li>In «Zero in the first column», follow how it is solved with ε.</li></ul></div>',
 sub:'Close the loop with a gain K and see how the Routh array, the sign changes in the first column and the closed-loop poles change. The array as a function of K gives the stable range of K.',
 clT:'Closed-loop poles',cpa:'s-plane with the closed-loop poles',tsT:'Routh array as a function of K',stT:'Closed-loop step response',sys:'System',
 loop:'Closed loop with unity feedback and the gain K in series with G(s).',rng:'Stability range',crit:'Critical values of K (click to go to them):',
 ea:'Three poles, one at the origin',eb:'Triple pole at −1',ec:'Fourth order',ed:'Open-loop unstable',ee:'Zero in the first column',ef:'Double integrator and a zero',
 tnT:'Routh array for K = ',chg:'← sign change',
 ch0:'No sign changes in the first column: no poles in the right half-plane.',
 ch1:'1 sign change in the first column: 1 pole in the right half-plane.',
 chN:'{n} sign changes in the first column: {n} poles in the right half-plane.',
 auxN:'Row of zeros at {p} (*): the auxiliary polynomial A(s) = {A} is formed with the row above, and the row is replaced by the coefficients of its derivative. The roots of A(s) are also roots of the system.',
 epsN:'Zero in the first column at {p}: it is replaced by ε, small and positive, and the array is continued.',
 vSt:'Stable',vCr:'Marginally stable',vUn:'Unstable',jw:'Poles on the imaginary axis: ',clp:'Poles: ',
 symFail:'At {p} a zero appears in the first column for every K, with the rest of the row non-zero. The array as a function of K stops here: see the numerical array, which handles it with ε.',
 cond:'With the first row positive, every element of the first column must be positive:',noK:'The first column does not depend on K.',
 or:'or',never:'no K',anyK:'any K',stFor:'Stable for',stNone:'No value of K makes the loop stable.',
 pole0:'pole at s = 0',noCrit:'There are no critical values.',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',eNum:'Zero numerator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'At most order 8',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D,help=True,diag='routh',mob='routh')
open('routh-stability.html','w').write(s);print('ok',len(s))
