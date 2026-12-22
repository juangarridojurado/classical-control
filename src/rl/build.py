import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Lugar de las raíces';I18N.en.title='Root locus';
Object.assign(I18N.es,{h1:'Lugar de las raíces',
 sub:'Añade polos y ceros al controlador C(s), arrástralos y mira cómo cambia el lugar de las raíces. Los polos y ceros del proceso G(s) están fijos. Mueve K para recorrer las ramas y ver los polos en lazo cerrado y su respuesta al escalón.',
 sp:'Plano s',drag:'proceso G(s) fijo (negro) · controlador C(s) arrastrable (verde)',csa:'Plano s con el lugar de las raíces',
 vRe:'Tramos del eje real',vAs:'Asíntotas y centroide',vBr:'Puntos de ruptura',vJw:'Cortes con el eje imaginario',vAn:'Ángulos de salida y llegada',vLo:'Ramas del lugar',
 cons:'Construcción',zi:'Acercar',zo:'Alejar',zf:'Encuadrar',zN:'Arrastra los puntos azules (polos del lazo cerrado) a lo largo de su rama para cambiar K, y los polos y ceros verdes del controlador para moverlos. Usa + y − para acercar o alejar; en el ordenador, también la rueda del ratón y arrastrar en una zona vacía para desplazar la vista; en el móvil, toca una zona vacía para centrar la vista en ese punto.',specs:'Especificaciones',spN:'Cada fila puede darse como especificación de la respuesta temporal o en el plano s: al cambiar una, cambia la otra (M<sub>p</sub> ↔ ξ, ω<sub>d</sub> = π/t<sub>p</sub>, ω<sub>n</sub> ≈ 1.8/t<sub>r</sub>, σ ≈ 4/t<sub>s</sub>). Líneas discontinuas y zona que no cumple sombreada.',spT:'Respuesta temporal',spS:'Plano s',
 sys:'Sistema',cLab:'C(s): polos y ceros del controlador (los botones los añaden aquí)',eTot:'C(s)·G(s) debe ser propia y de orden 8 como mucho',aP:'+ polo',aPP:'+ par de polos',aZ:'+ cero',aZZ:'+ par de ceros',rm:'Quitar el seleccionado',dir:'Directo (K &gt; 0)',inv:'Inverso (K &lt; 0)',
 ea:'Dos polos',eb:'Tres polos',ec:'Dos polos y un cero',ed:'Polos complejos',ee:'Inestable en lazo abierto',ef:'Ceros complejos',
 stT:'Respuesta al escalón en lazo cerrado',clp:'Polos en lazo cerrado:',unst:'El lazo cerrado es inestable con este K.',
 nBr:'Número de ramas',nAs:'Asíntotas',cen:'Centroide',brk:'Puntos de ruptura',jwc:'Cortes con jω',angs:'Ángulos',dep:'salida de',arr:'llegada a',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',eNum:'Numerador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Root locus',
 sub:'Add poles and zeros to the controller C(s), drag them and see how the root locus changes. The poles and zeros of the process G(s) are fixed. Move K along the branches to see the closed-loop poles and their step response.',
 sp:'s-plane',drag:'process G(s) fixed (black) · controller C(s) draggable (green)',csa:'s-plane with the root locus',
 vRe:'Real-axis segments',vAs:'Asymptotes and centroid',vBr:'Breakaway points',vJw:'Imaginary-axis crossings',vAn:'Departure and arrival angles',vLo:'Locus branches',
 cons:'Construction',zi:'Zoom in',zo:'Zoom out',zf:'Fit',zN:'Drag the blue dots (closed-loop poles) along their branch to change K, and the green controller poles and zeros to move them. Use + and − to zoom in or out; on a computer, also the mouse wheel and dragging on an empty area to pan; on a phone, tap an empty area to centre the view there.',specs:'Specifications',spN:'Each row can be given as a time-response specification or on the s-plane: changing one updates the other (M<sub>p</sub> ↔ ζ, ω<sub>d</sub> = π/t<sub>p</sub>, ω<sub>n</sub> ≈ 1.8/t<sub>r</sub>, σ ≈ 4/t<sub>s</sub>). Dashed lines and the non-compliant region shaded.',spT:'Time response',spS:'s-plane',
 sys:'System',cLab:'C(s): controller poles and zeros (the buttons add them here)',eTot:'C(s)·G(s) must be proper and of order 8 at most',aP:'+ pole',aPP:'+ pole pair',aZ:'+ zero',aZZ:'+ zero pair',rm:'Remove selected',dir:'Direct (K &gt; 0)',inv:'Inverse (K &lt; 0)',
 ea:'Two poles',eb:'Three poles',ec:'Two poles and a zero',ed:'Complex poles',ee:'Open-loop unstable',ef:'Complex zeros',
 stT:'Closed-loop step response',clp:'Closed-loop poles:',unst:'The closed loop is unstable with this K.',
 nBr:'Number of branches',nAs:'Asymptotes',cen:'Centroid',brk:'Breakaway points',jwc:'jω crossings',angs:'Angles',dep:'departure from',arr:'arrival at',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',eNum:'Zero numerator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'At most order 8',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('rl'),help=True,diag='rl',mob='rl')
open('root-locus.html','w').write(s);print('ok',len(s))
