# Tercera fila de resultados: proceso asintótico + controlador exacto (se ejecuta desde build.py antes de chrome)
rep("D={g,c,l,Ma:margenes(l.mA,l.fA),Mr:margenes(l.mR,l.fR)};",
    "D={g,c,l,Ma:margenes(l.mA,l.fA),Mr:margenes(l.mR,l.fR),Mm:margenes(g.mA.map((x,i)=>x+c.mR[i]),g.fA.map((x,i)=>x+c.fR[i]))};")
rep("$('out').innerHTML=`${row('asy',D.Ma)}${row('re',D.Mr)}`;",
    "$('out').innerHTML=`${row('asy',D.Ma)}${row('re',D.Mr)}${row('mixd',D.Mm)}`;")
D += r"""
Object.assign(I18N.es,{mixd:'proceso asintótico + controlador exacto'});
Object.assign(I18N.en,{mixd:'asymptotic process + exact controller'});"""
rep("class=\"big ${k==='asy'?'a':''}\"", "class=\"big ${k==='asy'?'a':k==='re'?'rr':'mm'}\"")
rep('</style>\n</head>', '.out .rr{color:#1b7f3b}.out .mm{color:#7a3fc0}@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .out .rr{color:#4cc27a}:root:not([data-theme=light]) .out .mm{color:#b48cff}}\n</style>\n</head>')
