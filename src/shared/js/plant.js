// ---------------------------------------------------------------- shared/js/plant.js
// Simulation of a transfer function n/d without dead time. Needs polynomial.js.

/**
 * State-space model (controllable canonical form) of n/d, starting at rest.
 * plant.step(u, dt) advances the state with constant input u (4th-order Runge-Kutta);
 * plant.out(plant.x, u) is the output. With checkProper = true an improper n/d throws an Error.
 */
function makePlant(n, d, checkProper = false) {
  d = polyTrim(d);
  n = polyTrim(n);
  const N = d.length - 1, a = d.map(v => v / d[N]), b = n.map(v => v / d[N]);
  if (checkProper && b.length > N + 1) throw Error(tr('eProp'));
  const bFull = new Array(N + 1).fill(0);
  b.forEach((v, i) => bFull[i] = v);
  const D = bFull[N], c = [];                          // direct feedthrough and output row
  for (let i = 0; i < N; i++) c.push(bFull[i] - D * a[i]);
  return {
    N, a, c, D, x: new Array(N).fill(0),
    f(x, u) {                                          // state derivative
      const dx = new Array(N);
      for (let i = 0; i < N - 1; i++) dx[i] = x[i + 1];
      let s = u;
      for (let i = 0; i < N; i++) s -= a[i] * x[i];
      if (N) dx[N - 1] = s;
      return dx;
    },
    out(x, u) {
      let y = D * u;
      for (let i = 0; i < N; i++) y += c[i] * x[i];
      return y;
    },
    step(u, dt) {
      const x = this.x, f = this.f.bind(this);
      if (!N) return;
      const k1 = f(x, u);
      const k2 = f(x.map((v, i) => v + dt / 2 * k1[i]), u);
      const k3 = f(x.map((v, i) => v + dt / 2 * k2[i]), u);
      const k4 = f(x.map((v, i) => v + dt * k3[i]), u);
      for (let i = 0; i < N; i++) x[i] += dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    }
  };
}
