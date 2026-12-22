import sys;sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'..'))
from common import colors, chrome
s=open('src.html').read()
s=colors(s)
D=r"""I18N.es.title='Condiciones de módulo y argumento';I18N.en.title='Magnitude and angle conditions';
Object.assign(I18N.es,{h1:'Condiciones de módulo y argumento',
 sub:'Mueve el punto de prueba s₀ por el plano s. Pertenece al lugar de las raíces si los ángulos de los vectores desde los ceros menos los de los polos suman ±180°; la condición de módulo da entonces la K con la que s₀ es un polo en lazo cerrado.',
 sp:'Plano s',drag:'pulsa o arrastra para mover s₀',csa:'Plano s con los polos, los ceros y el punto de prueba',sys:'Sistema',lr:'Ver el lugar de las raíces (K &gt; 0)',
 snap:'Llevar s₀ al punto del lugar más cercano',ea:'Dos polos',eb:'Tres polos',ec:'Dos polos y un cero',ed:'Polos complejos y un cero',
 ang:'Ángulo',specs:'Especificaciones',spR:'s₀ frente a las especificaciones',spN:'Cada fila puede darse como especificación de la respuesta temporal o en el plano s: al cambiar una, cambia la otra (M<sub>p</sub> ↔ ξ, ω<sub>d</sub> = π/t<sub>p</sub>, ω<sub>n</sub> ≈ 1.8/t<sub>r</sub>, σ ≈ 4/t<sub>s</sub>). Líneas discontinuas en el plano s y zona que no cumple sombreada: ξ (semirrectas), ω<sub>d</sub> (rectas horizontales), ω<sub>n</sub> (circunferencia) y σ (recta vertical). Los valores de s₀ suponen que es el par de polos dominante.',spT:'Respuesta temporal',spS:'Plano s',len:'Longitud',argC:'Condición de argumento',tgt:'Debe ser un múltiplo impar de 180°: el más cercano es',errL:'diferencia',
 yes:'s₀ pertenece al lugar de las raíces',no:'s₀ no pertenece al lugar de las raíces',modC:'Condición de módulo',
 modN:'Como s₀ no cumple la condición de argumento, esta K no hace que s₀ sea un polo en lazo cerrado.',chk:'Polos en lazo cerrado con K = {k}',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',eNum:'Numerador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{h1:'Magnitude and angle conditions',
 sub:'Move the test point s₀ around the s-plane. It belongs to the root locus if the angles of the vectors from the zeros minus those from the poles add up to ±180°; the magnitude condition then gives the K for which s₀ is a closed-loop pole.',
 sp:'s-plane',drag:'click or drag to move s₀',csa:'s-plane with the poles, zeros and test point',sys:'System',lr:'Show the root locus (K &gt; 0)',
 snap:'Move s₀ to the nearest point of the locus',ea:'Two poles',eb:'Three poles',ec:'Two poles and a zero',ed:'Complex poles and a zero',
 ang:'Angle',specs:'Specifications',spR:'s₀ against the specifications',spN:'Each row can be given as a time-response specification or on the s-plane: changing one updates the other (M<sub>p</sub> ↔ ζ, ω<sub>d</sub> = π/t<sub>p</sub>, ω<sub>n</sub> ≈ 1.8/t<sub>r</sub>, σ ≈ 4/t<sub>s</sub>). Dashed lines on the s-plane and the non-compliant region shaded: ζ (rays), ω<sub>d</sub> (horizontal lines), ω<sub>n</sub> (circle) and σ (vertical line). The values for s₀ assume it is the dominant pole pair.',spT:'Time response',spS:'s-plane',len:'Length',argC:'Angle condition',tgt:'It must be an odd multiple of 180°: the nearest is',errL:'difference',
 yes:'s₀ belongs to the root locus',no:'s₀ does not belong to the root locus',modC:'Magnitude condition',
 modN:'Since s₀ does not satisfy the angle condition, this K does not make s₀ a closed-loop pole.',chk:'Closed-loop poles with K = {k}',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',eNum:'Zero numerator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'At most order 8',ePole:'G(s) needs at least one pole'});"""
s=chrome(s,D+__import__('helps').js('amc'),help=True,mob='amc')
open('angle-magnitude-conditions.html','w').write(s);print('ok',len(s))
