# Arrastre sobre el Bode (22-12-2026): etiqueta de la ganancia «Kp ↕» en el extremo derecho de la curva del controlador (arriba/abajo) y puntos de las esquinas 1/Ti, 1/Td (izquierda/derecha).
# Táctil: canvas con touch-action:pan-y (el navegador desplaza en vertical; los gestos horizontales mueven la línea de lectura).
rep("canvas{width:100%;display:block;touch-action:none}","canvas{width:100%;display:block;touch-action:pan-y}")
# guardar el mapeo vertical de cada gráfica y dibujar los controles (fuera del recorte)
rep("  x.restore();cv._m={L,Rr,W,lo,hi};\n}",
"""  x.restore();cv._m={L,Rr,W,lo,hi,T,B,H,y0,y1};drawH(cv,which,x,X,Y);
}
// ---------- controles sobre la gráfica: ganancia (↕) y esquinas del controlador (↔)
let HND={cm:[],cf:[]},DRG=null,TP=null;
function cAt(w,asy){const t=S.tipo,v=S.v;let m=20*Math.log10(v.Kp),f=0;
  if(t.includes('I')){const x=Math.log10(w*v.Ti);if(asy){m-=20*Math.min(x,0);f+=-90+90*rampa(x)}else{m+=10*Math.log10(1+1/(w*v.Ti)**2);f+=Math.atan(w*v.Ti)*180/Math.PI-90}}
  if(t.includes('D')){const x=Math.log10(w*v.Td);if(asy){m+=20*Math.max(x,0);f+=90*rampa(x)}else{m+=10*Math.log10(1+(w*v.Td)**2);f+=Math.atan(w*v.Td)*180/Math.PI}}
  return [m,f]}
function drawH(cv,which,x,X,Y){const hs=HND[cv.id]=[];if(!S.vis.C||!(S.vis.a||S.vis.r))return;const asy=S.vis.a,t=S.tipo,v=S.v,e=ETQ(t),m=cv._m;
  const w0=S.w[0]*1.6,w1=S.w[S.w.length-1]/1.6,cl=w=>Math.min(w1,Math.max(w0,w)),inX=w=>w>=S.w[0]&&w<=S.w[S.w.length-1];
  const cC=col('--cC'),card=col('--card'),ink=col('--ink');x.font='11.5px Geist,system-ui,sans-serif';
  // esquinas
  const cs=[];if(t.includes('I'))cs.push(['Ti',t==='PID'?'1/τᵢ':'1/Tᵢ']);if(t.includes('D'))cs.push(['Td',t==='PID'?'1/τd':'1/Td']);
  for(const [k,lab] of cs){const w=1/v[k];if(!inX(w))continue;const [mg,fs]=cAt(w,asy),py=Y(which==='m'?mg:fs),px=X(w);if(py<m.T-2||py>m.H-m.B+2)continue;
    x.fillStyle=cC;x.strokeStyle=card;x.lineWidth=2;x.beginPath();x.arc(px,py,6,0,7);x.fill();x.stroke();
    x.fillStyle=cC;x.textAlign='center';x.fillText(lab+' ↔',px,which==='m'?py+19:py-11);hs.push({k,t:'w',x:px,y:py})}
  if(which!=='m')return;
  // ganancia: etiqueta sobre el tramo horizontal (o en medio de las esquinas)
  const txt=`${e.Kp} ↕`,tw=x.measureText(txt).width+12,px=m.W-m.Rr-tw/2-3,wk=10**(m.lo+(px-m.L)/(m.W-m.L-m.Rr)*(m.hi-m.lo));
  const py=Math.min(m.H-m.B-12,Math.max(m.T+12,Y(cAt(wk,asy)[0])));
  x.fillStyle=card;x.strokeStyle=cC;x.lineWidth=1.5;x.beginPath();x.rect(px-tw/2,py-11,tw,22);x.fill();x.stroke();x.fillStyle=cC;x.textAlign='center';x.fillText(txt,px,py+4);
  hs.push({k:'Kp',t:'k',x:px,y:py,hw:tw/2,hh:11})}
function hHit(cv,ev,tch){const r=cv.getBoundingClientRect(),px=ev.clientX-r.left,py=ev.clientY-r.top,pad=tch?10:3;let best=null,bd=1e9;
  for(const h of HND[cv.id]||[]){let d;if(h.t==='k'){if(Math.abs(px-h.x)<=h.hw+pad&&Math.abs(py-h.y)<=h.hh+pad)d=50;else continue}else{d=Math.hypot(px-h.x,py-h.y);if(d>(tch?22:10))continue}if(d<bd){bd=d;best=h}}
  return best}
function setPar(k,val){const [a,b]=S.rng[k];val=Math.min(b,Math.max(a,val));S.v[k]=val;const r=$('r'+k),n=$('n'+k);if(r)r.value=Math.log10(val);if(n)n.value=+val.toPrecision(4);draw(false)}
function dragMove(ev){const cv=DRG.cv,m=cv._m,r=cv.getBoundingClientRect();
  if(DRG.h.t==='k'){const dy=ev.clientY-DRG.y0,ddb=-dy*(m.y1-m.y0)/(m.H-m.T-m.B);DRG.y0=ev.clientY;setPar('Kp',S.v.Kp*10**(ddb/20))}
  else{const px=Math.min(m.W-m.Rr,Math.max(m.L,ev.clientX-r.left)),w=10**(m.lo+(px-m.L)/(m.W-m.L-m.Rr)*(m.hi-m.lo));setPar(DRG.h.k,1/w)}}""")
# eventos: arrastre de controles, línea de lectura con el ratón o con gestos horizontales / toques
rep("for(const cv of [cm,cf]){cv.addEventListener('pointermove',onMove);cv.addEventListener('pointerleave',()=>{hover=null;plot(cm,'m');plot(cf,'f')})}",
"""for(const cv of [cm,cf]){
  cv.addEventListener('touchstart',ev=>{const t=ev.touches[0];if(ev.touches.length===1&&hHit(cv,{clientX:t.clientX,clientY:t.clientY},true))ev.preventDefault()},{passive:false});
  cv.addEventListener('pointerdown',ev=>{const h=hHit(cv,ev,ev.pointerType!=='mouse');if(h){DRG={cv,h,y0:ev.clientY,v0:S.v.Kp};cv.setPointerCapture(ev.pointerId);cv.style.cursor=h.t==='k'?'ns-resize':'ew-resize';hover=null;$('tip').textContent='';ev.preventDefault();return}
    if(ev.pointerType!=='mouse')TP={x:ev.clientX,y:ev.clientY,h:false}});
  cv.addEventListener('pointermove',ev=>{if(DRG){if(DRG.cv===cv)dragMove(ev);return}
    if(ev.pointerType!=='mouse'){if(!TP)return;const dx=ev.clientX-TP.x,dy=ev.clientY-TP.y;if(!TP.h){if(Math.abs(dx)>6&&Math.abs(dx)>1.5*Math.abs(dy))TP.h=true;else return}onMove(ev);return}
    if(ev.pointerType==='mouse'){const h=hHit(cv,ev,false);cv.style.cursor=h?(h.t==='k'?'ns-resize':'ew-resize'):''}onMove(ev)});
  const end=()=>{if(DRG&&DRG.cv===cv){DRG=null;cv.style.cursor='';draw(true)}};
  cv.addEventListener('pointerup',ev=>{if(TP&&!TP.h&&ev.pointerType!=='mouse'&&Math.hypot(ev.clientX-TP.x,ev.clientY-TP.y)<8)onMove(ev);TP=null;end()});
  cv.addEventListener('pointercancel',()=>{TP=null;end()});
  cv.addEventListener('pointerleave',ev=>{if(DRG||ev.pointerType!=='mouse')return;hover=null;plot(cm,'m');plot(cf,'f');$('tip').textContent=''})}""")
# autoescala: 5 dB / 5° de margen por arriba y por abajo; durante el arrastre o los deslizadores el eje solo crece (al soltar se reajusta)
rep("S.yl={m:pasoY(Math.max(m0,m1-200),m1,true),f:pasoY(f0,f1,false)}}",
"S.yl={m:pasoY(Math.max(m0,m1-200)-5,m1+5,true),f:pasoY(f0-5,f1+5,false)}}\n  else{const vis=['g','c','l'].filter((k,i)=>S.vis[['G','C','L'][i]]);const ext=(a,b)=>{let ys=[];for(const k of vis){if(S.vis.a)ys=ys.concat(D[k][a]);if(S.vis.r)ys=ys.concat(D[k][b])}ys=ys.filter(Number.isFinite);return ys.length?[Math.min(...ys),Math.max(...ys)]:null};\n    const em=ext('mA','mR'),ef=ext('fA','fR');if(em&&em[1]+5>S.yl.m[1]){const lo=Math.min(S.yl.m[0],Math.max(em[0],em[1]-200)-5);S.yl.m=pasoY(lo,em[1]+5,true)}\n    if(ef&&(ef[1]+5>S.yl.f[1]||ef[0]-5<S.yl.f[0]))S.yl.f=pasoY(Math.min(S.yl.f[0],ef[0]-5),Math.max(S.yl.f[1],ef[1]+5),false)}")
