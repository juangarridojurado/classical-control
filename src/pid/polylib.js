// ---------- polinomios y analizador de expresiones (coeficientes en orden ascendente)
const padd=(a,b)=>{const n=Math.max(a.length,b.length),r=[];for(let i=0;i<n;i++)r.push((a[i]||0)+(b[i]||0));return r};
const pmul=(a,b)=>{const r=new Array(a.length+b.length-1).fill(0);a.forEach((x,i)=>b.forEach((y,j)=>r[i+j]+=x*y));return r};
const psc=(a,k)=>a.map(x=>x*k);
const trim=a=>{a=a.slice();while(a.length>1&&Math.abs(a[a.length-1])<1e-14)a.pop();return a};
const R=(n,d=[1])=>({n,d});
const radd=(x,y)=>R(padd(pmul(x.n,y.d),pmul(y.n,x.d)),pmul(x.d,y.d));
const rneg=x=>R(psc(x.n,-1),x.d);
const rmul=(x,y)=>R(pmul(x.n,y.n),pmul(x.d,y.d));
const rdiv=(x,y)=>R(pmul(x.n,y.d),pmul(x.d,y.n));
function rpow(x,k){let r=R([1]);for(let i=0;i<k;i++)r=rmul(r,x);return r}
function parse(str){
  const clean=str.replace(/\s+/g,'').replace(/·/g,'*').replace(/,/g,'.');
  const t=clean.match(/\d*\.?\d+(?:e[-+]?\d+)?|[s()+\-*/^]/gi);
  if(!t||t.join('')!==clean)throw Error(tr('eInv'));
  let i=0;const pk=()=>t[i],nx=()=>t[i++];
  const isStart=v=>v!==undefined&&(/^[\d.]/.test(v)||v==='s'||v==='S'||v==='(');
  function expr(){let v=term();while(pk()==='+'||pk()==='-'){const o=nx(),w=term();v=o==='+'?radd(v,w):radd(v,rneg(w))}return v}
  function term(){let v=unary();for(;;){if(pk()==='*'){nx();v=rmul(v,unary())}else if(pk()==='/'){nx();v=rdiv(v,unary())}else if(isStart(pk()))v=rmul(v,power());else return v}}
  function unary(){if(pk()==='-'){nx();return rneg(unary())}if(pk()==='+'){nx();return unary()}return power()}
  function power(){let v=prim();if(pk()==='^'){nx();const e=nx();if(!/^\d+$/.test(e||''))throw Error(tr('eExp'));v=rpow(v,+e)}return v}
  function prim(){const v=nx();if(v===undefined)throw Error(tr('eInc'));if(v==='('){const r=expr();if(nx()!==')')throw Error(tr('ePar'));return r}if(v==='s'||v==='S')return R([0,1]);if(/^[\d.]/.test(v))return R([parseFloat(v)]);throw Error(tr('eSym')+v)}
  const r=expr();if(i<t.length)throw Error(tr('eEnd'));
  const n=trim(r.n),d=trim(r.d);if(d.every(x=>x===0))throw Error(tr('eDen'));return {n,d};
}
function roots(a){
  a=trim(a);let z=0;while(a.length>1&&Math.abs(a[0])<1e-14){a.shift();z++}
  const n=a.length-1,out=[];for(let k=0;k<z;k++)out.push([0,0]);if(n<1)return out;
  const c=a.map(x=>x/a[n]);
  const ev=(re,im)=>{let pr=1,pi=0,sr=0,si=0;for(let k=0;k<=n;k++){sr+=c[k]*pr;si+=c[k]*pi;const t=pr*re-pi*im;pi=pr*im+pi*re;pr=t}return [sr,si]};
  let r=[];const rad=1+Math.max(...c.slice(0,n).map(Math.abs));for(let k=0;k<n;k++){const th=2*Math.PI*k/n+0.4;r.push([rad*0.9*Math.cos(th),rad*0.9*Math.sin(th)])}
  for(let it=0;it<800;it++){let mx=0;r=r.map((ri,k)=>{const [fr,fi]=ev(ri[0],ri[1]);let dr=1,di=0;r.forEach((rj,j)=>{if(j!==k){const xr=ri[0]-rj[0],xi=ri[1]-rj[1];const t=dr*xr-di*xi;di=dr*xi+di*xr;dr=t}});const den=dr*dr+di*di||1e-30;const qr=(fr*dr+fi*di)/den,qi=(fi*dr-fr*di)/den;mx=Math.max(mx,Math.hypot(qr,qi));return [ri[0]-qr,ri[1]-qi]});if(mx<1e-13)break}
  return out.concat(r);
}
// ---------- planta en espacio de estados (forma canónica controlable) y simulación
function makePlant(n,d){d=trim(d);n=trim(n);const N=d.length-1,a=d.map(v=>v/d[N]),b=n.map(v=>v/d[N]);
  if(b.length>N+1)throw Error(tr('eProp'));const bb=new Array(N+1).fill(0);b.forEach((v,i)=>bb[i]=v);
  const D=bb[N],c=[];for(let i=0;i<N;i++)c.push(bb[i]-D*a[i]);
  return {N,a,c,D,x:new Array(N).fill(0),
    f(x,u){const dx=new Array(N);for(let i=0;i<N-1;i++)dx[i]=x[i+1];let s=u;for(let i=0;i<N;i++)s-=a[i]*x[i];if(N)dx[N-1]=s;return dx},
    out(x,u){let y=D*u;for(let i=0;i<N;i++)y+=c[i]*x[i];return y},
    step(u,dt){const x=this.x,f=this.f.bind(this);if(!N)return;const k1=f(x,u),k2=f(x.map((v,i)=>v+dt/2*k1[i]),u),k3=f(x.map((v,i)=>v+dt/2*k2[i]),u),k4=f(x.map((v,i)=>v+dt*k3[i]),u);
      for(let i=0;i<N;i++)x[i]+=dt/6*(k1[i]+2*k2[i]+2*k3[i]+k4[i])}}}
// signo de la ganancia a bajas frecuencias (primer coeficiente no nulo de num y den)
function ctlSign(n,d){if(timeInfo(d).unstable){const nn=trim(n),dd=trim(d);return Math.sign(nn[nn.length-1]/dd[dd.length-1])||1}return lfSign(n,d)}
function lfSign(n,d){const fn=n.find(v=>Math.abs(v)>1e-14)||1,fd=d.find(v=>Math.abs(v)>1e-14)||1;return Math.sign(fn/fd)||1}
// escala de tiempo: suma de constantes de tiempo de los polos no nulos y número de integradores
function timeInfo(d){const rs=roots(d);let st=0,mn=1e9,ni=0;for(const [re,im] of rs){const m=Math.hypot(re,im);if(m<1e-9){ni++;continue}const tau=1/Math.max(Math.abs(re),0.05*m);st+=tau;mn=Math.min(mn,1/m)}
  return {sumTau:st,minTau:mn<1e9?mn:1,nint:ni,unstable:rs.some(([re,im])=>re>1e-9)}}
