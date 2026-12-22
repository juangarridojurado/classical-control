import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
T={ # clave: (título es, descripción es, título en, descripción en)
'pid-loop-simulator':('Lazo PID en tiempo real','Un proceso industrial controlado por un PID que evoluciona en tiempo real: manual y automático, consigna, perturbaciones, ruido y saturación.','Real-time PID loop','An industrial process under PID control evolving in real time: manual and automatic, set point, disturbances, noise and saturation.'),
'pid-response-explorer':('Respuesta del lazo PID','Respuesta al instante ante cambio de consigna y de carga para cualquier G(s), con las estructuras PID, PI-D e I-PD.','PID loop response','Instant response to set-point and load changes for any G(s), with the PID, PI-D and I-PD structures.'),
'pid-antiwindup':('Windup y antiwindup','Qué pasa cuando la señal de control se satura y cómo lo corrigen la integración condicional y el back-calculation.','Windup and anti-windup','What happens when the control signal saturates and how conditional integration and back-calculation fix it.'),
'pid-tuning-rules':('Identificación y reglas de sintonía','Identifica un modelo de primer orden con retardo sobre un ensayo escalón y compara Ziegler-Nichols, AMIGO, lambda y SIMC.','Identification and tuning rules','Identify a first-order-plus-dead-time model from a step test and compare Ziegler-Nichols, AMIGO, lambda and SIMC.'),
'laplace-3d-surface':('Superficie 3D de |G(s)|','La transformada de Laplace vista como superficie sobre el plano s: polos como picos y ceros como pozos.','3D surface of |G(s)|','The Laplace transform seen as a surface over the s-plane: poles as peaks and zeros as pits.'),
'nonlinear-vs-linearized':('Modelo no lineal frente a linealizado','Un depósito y un péndulo: cuándo vale el modelo linealizado y cuándo se separa del no lineal.','Nonlinear versus linearized model','A tank and a pendulum: when the linearized model holds and when it departs from the nonlinear one.'),
's-plane-time-response':('Plano s y respuesta temporal','Arrastra los polos de primer y segundo orden y mira cómo cambian el sobrepico y los tiempos de la respuesta.','s-plane and time response','Drag first- and second-order poles and see how the overshoot and the response times change.'),
'routh-stability':('Estabilidad de Routh-Hurwitz','La tabla de Routh en función de K, sus casos especiales y el rango de K estable.','Routh–Hurwitz stability','The Routh array as a function of K, its special cases and the stable range of K.'),
'steady-state-error':('Errores en régimen permanente','El error ante escalón, rampa y parábola según el tipo del sistema y las constantes Kp, Kv y Ka.','Steady-state error','The error for step, ramp and parabola inputs according to the system type and the constants Kp, Kv and Ka.'),
'frequency-response':('Respuesta en frecuencia','Una senoide a la entrada y su salida, enlazadas con el punto del Bode y el vector del Nyquist.','Frequency response','A sine wave at the input and its output, linked to the point on the Bode plot and the vector on the Nyquist plot.'),
'nyquist-stability':('Estabilidad de Nyquist','El criterio de Nyquist con el conteo N, P, Z y los márgenes de ganancia, de fase y de sensibilidad.','Nyquist stability','The Nyquist criterion with the N, P, Z count and the gain, phase and sensitivity margins.'),
'phase-margin-response':('Margen de fase y respuesta temporal','Cómo el margen de fase y la frecuencia de cruce anticipan el sobrepico y la rapidez del lazo cerrado.','Phase margin and time response','How the phase margin and the crossover frequency anticipate the overshoot and speed of the closed loop.'),
'bode-controller-design':('Diseño de controladores sobre el Bode','Diseña controladores P, PI, PD y PID sobre el Bode asintótico y real y lee los márgenes.','Controller design on the Bode plot','Design P, PI, PD and PID controllers on the asymptotic and exact Bode plots and read the margins.'),
'angle-magnitude-conditions':('Condiciones de módulo y argumento','Mueve un punto por el plano s y comprueba si pertenece al lugar de las raíces y con qué K.','Magnitude and angle conditions','Move a point around the s-plane and check whether it belongs to the root locus and for which K.'),
'root-locus':('Lugar de las raíces','El lugar directo e inverso con polos y ceros arrastrables, sus reglas de construcción y la respuesta al escalón.','Root locus','The direct and inverse locus with draggable poles and zeros, its construction rules and the step response.'),
}
def js(v):return "'"+v.replace("'","\\'")+"'"
es=",".join(f"'{k}_t':{js(v[0])},'{k}_d':{js(v[1])}" for k,v in T.items())
en=",".join(f"'{k}_t':{js(v[2])},'{k}_d':{js(v[3])}" for k,v in T.items())
D=r"""I18N.es.title='UCOntrol · Herramientas interactivas de control clásico';I18N.en.title='UCOntrol · Interactive tools for classical control';
Object.assign(I18N.es,{h1:'UCOntrol <span class="tag">Herramientas interactivas de control clásico</span>',
 sub:'Páginas para experimentar con los conceptos del control clásico: cambia parámetros y mira al momento qué ocurre. Cada herramienta tiene un botón «?» con su objetivo, cómo se usa y qué probar.',
 qrT:'Abre esta página en el móvil',s1:'Controladores PID',s2:'Modelado de sistemas',s3:'Respuesta temporal de sistemas lineales',s4:'Respuesta en frecuencia',s5:'Lugar de las raíces',"""+es+"""});
Object.assign(I18N.en,{h1:'UCOntrol <span class="tag">Interactive tools for classical control</span>',
 sub:'Pages to experiment with the concepts of classical control: change parameters and see at once what happens. Each tool has a «?» button with its purpose, how to use it and what to try.',
 qrT:'Open this page on your phone',s1:'PID controllers',s2:'System modelling',s3:'Time response of linear systems',s4:'Frequency response',s5:'Root locus',"""+en+"""});"""
s=chrome(s,D,zh='portal')
# enlaces solo en la portada
import re as _re
s=s.replace('<img src="'+__import__('common').UCO+'" alt="Universidad de Córdoba">','<a href="https://www.uco.es" target="_blank" rel="noopener"><img src="'+__import__('common').UCO+'" alt="Universidad de Córdoba"></a>',1)
s=s.replace('<img src="'+__import__('common').GID+'" alt="GID54-UCO">','<a href="https://zenodo.org/communities/gid54-uco/about" target="_blank" rel="noopener"><img src="'+__import__('common').GID+'" alt="GID54-UCO"></a>',1)
s=s.replace('<b>Juan Garrido Jurado</b>','<a class="ft-me" href="http://www.uco.es/users/p02gajuj" target="_blank" rel="noopener"><b>Juan Garrido Jurado</b></a>',1)
s=s.replace('</style>','.ft-me{color:inherit;text-decoration:none}.ft-me:hover b{text-decoration:underline}.ft-logos a{display:block}</style>',1)
assert s.count('target="_blank"')>=3
open('index.html','w').write(s);print('ok',len(s))
