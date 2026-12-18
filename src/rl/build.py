import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Lugar de las raíces';I18N.en.title='Root locus';
Object.assign(I18N.es,{h1:'Lugar de las raíces',
 sub:'Arrastra los polos y ceros de lazo abierto y mira cómo cambia el lugar de las raíces. Mueve K para recorrer las ramas y ver los polos en lazo cerrado y su respuesta al escalón.',
 sp:'Plano s',drag:'arrastra los polos (×) y los ceros (○)',csa:'Plano s con el lugar de las raíces',
 vRe:'Tramos del eje real',vAs:'Asíntotas y centroide',vBr:'Puntos de ruptura',vJw:'Cortes con el eje imaginario',vAn:'Ángulos de salida y llegada',vLo:'Ramas del lugar',
 cons:'Construcción',zi:'Acercar',zo:'Alejar',zf:'Encuadrar',zN:'Arrastra en una zona vacía para desplazar la vista y usa + y − para acercar o alejar (en pantallas táctiles también con pellizco).',specs:'Especificaciones',spN:'Líneas discontinuas y zona que no cumple sombreada, como en la herramienta de módulo y argumento.',
 sys:'Sistema',aP:'+ polo',aPP:'+ par de polos',aZ:'+ cero',aZZ:'+ par de ceros',rm:'Quitar el seleccionado',dir:'Directo (K &gt; 0)',inv:'Inverso (K &lt; 0)',
 ea:'Dos polos',eb:'Tres polos',ec:'Dos polos y un cero',ed:'Polos complejos',ee:'Inestable en lazo abierto',ef:'Ceros complejos',
 stT:'Respuesta al escalón en lazo cerrado',clp:'Polos en lazo cerrado:',unst:'El lazo cerrado es inestable con este K.',
 nBr:'Número de ramas',nAs:'Asíntotas',cen:'Centroide',brk:'Puntos de ruptura',jwc:'Cortes con jω',angs:'Ángulos',dep:'salida de',arr:'llegada a',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',eNum:'Numerador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Root locus',
 sub:'Drag the open-loop poles and zeros and see how the root locus changes. Move K along the branches to see the closed-loop poles and their step response.',
 sp:'s-plane',drag:'drag the poles (×) and zeros (○)',csa:'s-plane with the root locus',
 vRe:'Real-axis segments',vAs:'Asymptotes and centroid',vBr:'Breakaway points',vJw:'Imaginary-axis crossings',vAn:'Departure and arrival angles',vLo:'Locus branches',
 cons:'Construction',zi:'Zoom in',zo:'Zoom out',zf:'Fit',zN:'Drag on an empty area to pan and use + and − to zoom in or out (pinch also works on touch screens).',specs:'Specifications',spN:'Dashed lines and the non-compliant region shaded, as in the magnitude and angle tool.',
 sys:'System',aP:'+ pole',aPP:'+ pole pair',aZ:'+ zero',aZZ:'+ zero pair',rm:'Remove selected',dir:'Direct (K &gt; 0)',inv:'Inverse (K &lt; 0)',
 ea:'Two poles',eb:'Three poles',ec:'Two poles and a zero',ed:'Complex poles',ee:'Open-loop unstable',ef:'Complex zeros',
 stT:'Closed-loop step response',clp:'Closed-loop poles:',unst:'The closed loop is unstable with this K.',
 nBr:'Number of branches',nAs:'Asymptotes',cen:'Centroid',brk:'Breakaway points',jwc:'jω crossings',angs:'Angles',dep:'departure from',arr:'arrival at',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',eNum:'Zero numerator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'At most order 8',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('rl'),help=True,diag='rl',mob='rl')
open('root-locus.html','w').write(s);print('ok',len(s))
