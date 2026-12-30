// ---------------------------------------------------------------- shared/js/plant.js
// Simulation of a transfer function n/d without dead time. Needs polynomial.js.

/**
 * Exact response of a model to an input that is linear during a time, however fast its poles are: matrix exponential
 * of the model with the input as two more states (its value and its change). Returns move(x, u0, u1): state at the end
 * from the state x, with the input going from u0 to u1.
 */
function exactStep(model, time) {
  const N = model.N, size = N + 2;
  // the states are divided by the powers of a typical pole, so that all the elements have a similar size
  const scale = Math.max(...model.a.slice(0, N).map((v, i) => Math.abs(v) ** (1 / (N - i))), 1e-300);
  const M = Array.from({ length: size }, () => new Array(size).fill(0));
  for (let i = 0; i < N - 1; i++) M[i][i + 1] = scale * time;
  for (let i = 0; i < N; i++) M[N - 1][i] = -model.a[i] * scale ** (i - N + 1) * time;
  M[N - 1][N] = scale ** (1 - N) * time;
  M[N][N + 1] = 1;
  const times = (P, Q) => P.map(row => Q[0].map((_, j) => row.reduce((sum, v, k) => sum + v * Q[k][j], 0)));
  const norm = Math.max(...M.map(row => row.reduce((sum, v) => sum + Math.abs(v), 0)));
  const halvings = Math.max(0, Math.ceil(Math.log2(norm)) + 2);
  // Taylor series of exp(M / 2^halvings) and as many squares
  let E = M.map((row, i) => row.map((_, j) => +(i === j))), term = E;
  for (let k = 1; k <= 14; k++) {
    term = times(term, M).map(row => row.map(v => v / k / 2 ** halvings));
    E = E.map((row, i) => row.map((v, j) => v + term[i][j]));
  }
  for (let k = 0; k < halvings; k++) E = times(E, E);
  return (x, u0, u1) => {
    const z = Array.from(x, (v, i) => v / scale ** i).concat(u0, u1 - u0);
    return Array.from(x, (_, i) => scale ** i * E[i].reduce((sum, v, j) => sum + v * z[j], 0));
  };
}

/**
 * State-space model (controllable canonical form) of n/d, starting at rest.
 * plant.step(u, dt) advances the state with constant input u (4th-order Runge-Kutta);
 * plant.jump(u0, u1, dt) is an exact step with an input that goes from u0 to u1; plant.out(plant.x, u) is the output. With checkProper = true an improper n/d throws an Error.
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
    jump(u0, u1, dt) {                                 // advance dt at once, for poles much faster than dt
      if (this.jumpTime !== dt) { this.jumpTime = dt; this.move = exactStep(this, dt); }
      this.x = this.move(this.x, u0, u1);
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
