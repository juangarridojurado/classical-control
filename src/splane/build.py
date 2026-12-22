import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Plano s y respuesta temporal';I18N.en.title='s-plane and time response';
Object.assign(I18N.es,{h1:'Plano s y respuesta temporal',
 sub:'Mueve los polos (y, si quieres, un polo o un cero adicional) y mira cómo cambia la respuesta al escalón. Compara lo que mides sobre la curva con las fórmulas del segundo orden.',
 splane:'Plano s',drag:'arrastra los polos (×) y el cero (○)',lkL:'Arrastrar:',lkF:'libre',lkS:'σ fijo',lkX:'ξ fijo',lkW:'ω<sub>n</sub> fijo',csa:'Plano s con los polos y ceros',step:'Respuesta al escalón unitario',cta:'Respuesta al escalón unitario',
 meas:'Medido en la curva',form:'Fórmula',spec:'Especificación',m1:'Primer orden',m2:'Segundo orden',wnU:'ω<sub>n</sub> en rad/s.',
 extra:'Polo y cero adicionales',addP:'Añadir un polo real en s = −p',addZ:'Añadir un cero real en s = −z',
 kNote:'K no mueve los polos: escala la respuesta, y con K &lt; 0 la invierte.',
 dcNote:'El polo y el cero adicionales no cambian la ganancia estática K. Un z negativo pone el cero en el semiplano derecho.',
 specs:'Especificaciones',specNote:'En el plano s se sombrea la zona que no cumple: ξ mínimo (cuña), σ = ξω<sub>n</sub> mínimo (recta vertical), ω<sub>d</sub> mínimo (banda horizontal) y ω<sub>n</sub> mínimo (círculo), según las fórmulas del segundo orden.',
 lresp:'Respuesta',z0note:'Con z = 0 el cero está en el origen: la ganancia estática pasa a ser 0 y la respuesta vuelve a 0 (y = dy<sub>a</sub>/dt).',dec:'Mostrar descomposición de la respuesta',lu1:'Entrada que ve el 2º orden: u₁ = 1 − e^(−pt)',lya:'Respuesta sin el cero',ldz:'Término derivativo (1/z)·dy/dt',lbase1:'Primer orden sin añadidos',lbase2:'Segundo orden puro',lband:'Banda del 2 %',l1090:'10 % y 90 %',inverse:'Respuesta inversa: la salida baja primero hasta un'});
Object.assign(I18N.en,{h1:'s-plane and time response',
 sub:'Move the poles (and, if you wish, an extra pole or zero) and see how the step response changes. Compare what you measure on the curve with the second-order formulas.',
 splane:'s-plane',drag:'drag the poles (×) and the zero (○)',lkL:'Drag:',lkF:'free',lkS:'fixed σ',lkX:'fixed ζ',lkW:'fixed ω<sub>n</sub>',csa:'s-plane with poles and zeros',step:'Unit step response',cta:'Unit step response',
 meas:'Measured on the curve',form:'Formula',spec:'Specification',m1:'First order',m2:'Second order',wnU:'ω<sub>n</sub> in rad/s.',
 extra:'Extra pole and zero',addP:'Add a real pole at s = −p',addZ:'Add a real zero at s = −z',
 kNote:'K does not move the poles: it scales the response, and K &lt; 0 inverts it.',
 dcNote:'The extra pole and zero do not change the static gain K. A negative z puts the zero in the right half-plane.',
 specs:'Specifications',specNote:'The region that does not comply is shaded in the s-plane: minimum ζ (wedge), minimum σ = ζω<sub>n</sub> (vertical line), minimum ω<sub>d</sub> (horizontal band) and minimum ω<sub>n</sub> (circle), from the second-order formulas.',
 lresp:'Response',z0note:'With z = 0 the zero is at the origin: the static gain becomes 0 and the response returns to 0 (y = dy<sub>a</sub>/dt).',dec:'Show the response decomposition',lu1:'Input seen by the 2nd order: u₁ = 1 − e^(−pt)',lya:'Response without the zero',ldz:'Derivative term (1/z)·dy/dt',lbase1:'First order without additions',lbase2:'Pure second order',lband:'2 % band',l1090:'10 % and 90 %',inverse:'Inverse response: the output first drops by'});"""
s=chrome(s,D+__import__('helps').js('splane'),help=True,mob='splane')
open('s-plane-time-response.html','w').write(s);print('ok',len(s))
