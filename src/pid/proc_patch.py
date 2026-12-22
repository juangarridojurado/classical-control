# Procesos nuevos en el simulador: depósito no lineal y proceso personalizado (se ejecuta desde build.py antes de chrome)
POLY = open('polylib.js').read()

# --- HTML
rep('<option value="h" data-i18n="ph">Horno</option><option value="f" data-i18n="pf">Cámara frigorífica</option>',
    '<option value="h" data-i18n="ph">Horno</option><option value="f" data-i18n="pf">Cámara frigorífica</option><option value="t" data-i18n="pt">Depósito cónico (no lineal)</option><option value="c" data-i18n="pc">Personalizado</option>')
rep('<small id="pdesc" style="display:block;margin-bottom:6px"></small>',
    '<small id="pdesc" style="display:block;margin-bottom:6px"></small>'
    '<div id="cust" class="cust" hidden>'
    '<label class="cg"><span>G(s)</span><input id="cg" value="1.3/(55s+1)" spellcheck="false"></label>'
    '<label><span data-i18n="cL">Retardo L</span><input type="number" id="cL" value="18" min="0" step="any"></label>'
    '<label><span data-i18n="cU">Tiempo en</span><select id="cU"><option value="s" data-i18n="us">segundos</option><option value="min" data-i18n="umin">minutos</option></select></label>'
    '<label><span>OP₀ (%)</span><input type="number" id="cOP" value="50" min="0" max="100" step="any"></label>'
    '<label><span>PV₀ (%)</span><input type="number" id="cPV" value="50" step="any"></label>'
    '<button type="button" class="btn" id="cAp" data-i18n="cAp">Aplicar</button><p id="cErr" class="cerr"></p></div>')
rep('<b>T<sub>I</sub> (min)</b>', '<b>T<sub>I</sub> (<span class="tu">min</span>)</b>')
rep('<b>T<sub>D</sub> (min)</b>', '<b>T<sub>D</sub> (<span class="tu">min</span>)</b>')
rep('</style>\n</head>', '.cust{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin:2px 0 8px;font-size:13px}.cust[hidden]{display:none}.cust label{display:grid;gap:2px;color:var(--mute)}.cust .cg{grid-column:1/-1}'
    '.cust input,.cust select{font-size:14px;padding:3px 6px;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:var(--ink);width:100%;box-sizing:border-box}'
    '.cust .btn{align-self:end}.cerr{grid-column:1/-1;margin:0;color:var(--acc);font-size:12.5px;min-height:0}\n</style>\n</head>')

# --- JS: utilidades de polinomios y planta
rep("const $=id=>document.getElementById(id);\nconst PROC=", "const $=id=>document.getElementById(id);\n" + POLY + "\nconst PROC=")
rep("const Ts=0.02; // periodo de muestreo del controlador (min)",
    "let Ts=0.02,SC=1,UNIT='min'; // periodo de muestreo del controlador y escala de tiempo\n"
    "// depósito cónico (vértice abajo, truncado): A(h)·dh/dt = c·(OP+carga) − k·√h  (h = nivel en %); A(h)=Am·(r0+(1−r0)·h/100)², r0=0,25\n"
    "// a mitad de altura K=2 y τ=10 min; abajo K/τ es unas 4 veces mayor que arriba\n"
    "const TK={Am:1.81019,r0:0.25,c:0.141421,k:1};const TKA=h=>{const r=TK.r0+(1-TK.r0)*h/100;return TK.Am*r*r};const hSS=u=>Math.min(100,Math.pow(TK.c*Math.max(0,u)/TK.k,2));\n"
    "PROC.t={K:1,L:1,pv0:0,sc:1,unit:'min'};PROC.c={K:1,L:18,pv0:50,sc:10,unit:'s'};PROC.h.sc=PROC.f.sc=1;PROC.h.unit=PROC.f.unit='min';\n"
    "const CP={pl:null,op0:50,pv0:50,minTau:1};\n"
    "function procInit(u){const P=PROC[S.proc];\n"
    "  if(S.proc==='t'){S.h=hSS(u);return S.h}\n"
    "  if(S.proc==='c'){const pl=CP.pl,du=u-CP.op0;pl.x=new Array(pl.N).fill(0);if(pl.N&&Math.abs(pl.a[0])>1e-12)pl.x[0]=du/pl.a[0];return CP.pv0+pl.out(pl.x,du)}\n"
    "  S.x1=P.K*u;S.x2=P.K*u;return P.pv0+P.K*u}\n"
    "function procStep(v){const P=PROC[S.proc];\n"
    "  if(S.proc==='t'){const q=TK.c*Math.max(0,v),n=4,h=Ts/n;for(let i=0;i<n;i++)S.h=Math.min(100,Math.max(0,S.h+h*(q-TK.k*Math.sqrt(Math.max(S.h,0)))/TKA(S.h)));return S.h}\n"
    "  if(S.proc==='c'){const pl=CP.pl,du=v-CP.op0,n=Math.max(1,Math.ceil(5*Ts/CP.minTau)),h=Ts/n;for(let i=0;i<n;i++)pl.step(du,h);return CP.pv0+pl.out(pl.x,du)}\n"
    "  S.x1+=Ts*(P.K*v-S.x1)/P.T1;S.x2+=Ts*(S.x1-S.x2)/P.T2;return P.pv0+S.x2}\n"
    "function setScale(){const P=PROC[S.proc];SC=P.sc||1;UNIT=P.unit||'min';Ts=0.02*SC;\n"
    "  const w=$('win'),opts=[20,40,80].map(v=>v*SC);w.innerHTML=opts.map(v=>`<option value=\"${v}\">${v} ${UNIT}</option>`).join('');S.win=40*SC;w.value=S.win;\n"
    "  $('rI').min=-1+Math.log10(SC);$('rI').max=2+Math.log10(SC);$('rD').max=2*SC;$('rD').step=0.01*SC;\n"
    "  document.querySelectorAll('.tu').forEach(e=>e.textContent=UNIT);$('cust').hidden=S.proc!=='c';\n"
    "  tipUpd()}\n"
    "function tipUpd(){$('spd').title=t('spdT').replace('{x}',SC+' '+(UNIT==='min'?(SC===1?t('umin1'):t('umin')):t('us')))}\n"
    "function applyCustom(){try{const g=parse($('cg').value);if(g.n.length>g.d.length)throw Error(t('eProp'));if(g.d.length-1>8)throw Error(t('eOrd'));if(g.d.length<2)throw Error(t('ePole'));\n"
    "    const L=parseFloat($('cL').value),op0=parseFloat($('cOP').value),pv0=parseFloat($('cPV').value);if(!(L>=0)||!Number.isFinite(op0)||!Number.isFinite(pv0))throw Error(t('eNum'));\n"
    "    const ti=timeInfo(g.d);if(ti.unstable)throw Error(t('eUns'));const pl=makePlant(g.n,g.d),kdc=Math.abs(g.d[0])>1e-12?g.n[0]/g.d[0]:lfSign(g.n,g.d);\n"
    "    CP.pl=pl;CP.op0=op0;CP.pv0=pv0;CP.minTau=ti.minTau;const span=ti.sumTau+L,u=$('cU').value;\n"
    "    PROC.c={K:kdc,L,pv0,unit:u,sc:Math.pow(10,Math.round(Math.log10(Math.max(span,1e-3)/9)))};$('cErr').textContent='';return true}\n"
    "  catch(e){$('cErr').textContent=e.message;return false}}\n"
    "function startProc(){const P=PROC[S.proc];setScale();S.act=P.K>0?'inv':'dir';\n"
    "  if(S.proc==='c'){S.SP=CP.pv0;S.OP=Math.min(100,Math.max(0,CP.op0));S.K=Math.min(10,0.5/Math.max(Math.abs(P.K),1e-3));setI(Math.max(0.1*SC,Math.min(100*SC,timeInfo(PARSED_D()).sumTau||SC)));setD(0)}\n"
    "  else if(S.proc==='t'){S.SP=50;S.OP=50;S.K=2.5;setI(8);setD(0)}\n"
    "  else{S.SP=50;S.OP=Math.min(100,Math.max(0,(S.SP-P.pv0)/P.K))}\n"
    "  showK();setOP(S.OP);setSP(S.SP);reset();sync();draw()}\n"
    "function PARSED_D(){try{return parse($('cg').value).d}catch(e){return [1,1]}}")
rep("const P=PROC[S.proc];S.t=0;S.I=0;S.Df=0;S.hist=[];", "S.t=0;S.I=0;S.Df=0;S.hist=[];")
rep("const u=S.OP;S.x1=0;S.x2=0;S.buf=new Array(stepsDelay()).fill(u);const y=P.pv0+P.K*u;S.x1=P.K*u;S.x2=P.K*u;S.pv=y;",
    "const u=S.OP;S.buf=new Array(stepsDelay()).fill(u);const y=procInit(u);S.pv=y;")
rep("  const P=PROC[S.proc];\n  // proceso: dos polos y retardo sobre u+carga\n  const uin=S.buf.shift();S.buf.push(S.OP);\n  const v=uin+S.load;\n  S.x1+=Ts*(P.K*v-S.x1)/P.T1;S.x2+=Ts*(S.x1-S.x2)/P.T2;\n  S.pv=P.pv0+S.x2;",
    "  // proceso con retardo sobre u+carga\n  const uin=S.buf.shift();S.buf.push(S.OP);\n  const v=uin+S.load;\n  S.pv=procStep(v);")
rep("const st=S.win<=20?2:S.win<=40?5:10;", "const st=(S.win/SC<=20?2:S.win/SC<=40?5:10)*SC;")
rep("x.fillText('t (min)',W-R,H-2)", "x.fillText('t ('+UNIT+')',W-R,H-2)")
rep("$('proc').addEventListener('change',e=>{S.proc=e.target.value;S.act=PROC[S.proc].K>0?'inv':'dir';S.SP=PROC[S.proc].K>0?50:50;\n  const P=PROC[S.proc];S.OP=Math.min(100,Math.max(0,(S.SP-P.pv0)/P.K));setOP(S.OP);setSP(S.SP);reset();sync()});",
    "$('proc').addEventListener('change',e=>{const v=e.target.value;if(v==='c'&&!applyCustom()){S.proc='c';setScale();return}S.proc=v;startProc()});\n"
    "$('cAp').addEventListener('click',()=>{if(applyCustom()){S.proc='c';startProc()}});")
rep("$('win').addEventListener('change',e=>{S.win=+e.target.value;draw()});", "$('win').addEventListener('change',e=>{S.win=+e.target.value;draw()});\nsetScale();")

# --- textos
D += r"""
Object.assign(I18N.es,{pt:'Depósito cónico (no lineal)',pc:'Personalizado',cL:'Retardo L',cU:'Tiempo en',us:'segundos',umin:'minutos',umin1:'minuto',cAp:'Aplicar',
 dt:'Nivel de un depósito cónico, más estrecho abajo (PV, %), frente a apertura de la válvula de entrada (OP, %). Desagüe por gravedad: el caudal de salida crece con √h. Como la sección también crece con el nivel, abajo el proceso es rápido y nervioso y arriba es lento. Modelo no lineal: A(h)·dh/dt = c·(OP + carga) − k·√h, con 1 min de retardo. El PID inicial está sintonizado para el 50 %: pruébalo con la consigna en el 20 % y en el 80 %.',
 dc:'Escribe tu G(s), su retardo, las unidades de tiempo y el punto de operación: PV = PV₀ + G(s)·(OP − OP₀). La carga se suma a la entrada del proceso.',
 spdT:'×1: {x} de proceso por segundo',eNum:'Revisa L, OP₀ y PV₀',eUns:'G(s) es inestable en lazo abierto',
 eInv:'Expresión no válida',eExp:'Exponente no válido',eInc:'Expresión incompleta',ePar:'Falta un paréntesis',eSym:'Símbolo inesperado: ',eEnd:'Sobra algo al final',eDen:'Denominador nulo',
 eProp:'G(s) debe ser propia (grado del numerador ≤ grado del denominador)',eOrd:'Como mucho, orden 8',ePole:'G(s) necesita al menos un polo'});
Object.assign(I18N.en,{pt:'Conical tank (nonlinear)',pc:'Custom',cL:'Delay L',cU:'Time in',us:'seconds',umin:'minutes',umin1:'minute',cAp:'Apply',
 dt:'Level of a conical tank, narrower at the bottom (PV, %), vs. inlet valve opening (OP, %). Gravity drain: the outflow grows with √h. Since the cross-section also grows with the level, the process is fast and lively at the bottom and slow at the top. Nonlinear model: A(h)·dh/dt = c·(OP + load) − k·√h, with a 1 min delay. The initial PID is tuned for 50 %: try it with the set point at 20 % and at 80 %.',
 dc:'Type your G(s), its delay, the time units and the operating point: PV = PV₀ + G(s)·(OP − OP₀). The load is added to the process input.',
 spdT:'×1: {x} of process time per second',eNum:'Check L, OP₀ and PV₀',eUns:'G(s) is open-loop unstable',
 eInv:'Invalid expression',eExp:'Invalid exponent',eInc:'Incomplete expression',ePar:'Missing parenthesis',eSym:'Unexpected symbol: ',eEnd:'Unexpected text at the end',eDen:'Zero denominator',
 eProp:'G(s) must be proper (numerator degree ≤ denominator degree)',eOrd:'Order 8 at most',ePole:'G(s) needs at least one pole'});"""

rep(' data-i18n-title="speedTip"','')
rep("if(S.run){acc+=dt*S.spd;","if(S.run){acc+=dt*S.spd*SC;")
rep("$('tnow').textContent=`t = ${S.t.toFixed(1)} min`;","$('tnow').textContent=`t = ${S.t.toFixed(1)} ${UNIT}`;")
