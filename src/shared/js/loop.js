// ---------------------------------------------------------------- shared/js/loop.js
// Closed-loop simulation with a transfer function and dead time. Needs polynomial.js and plant.js.

/**
 * Process n/d with the dead time L inside a loop, advanced with steps dt. The input is linear in each step and may
 * jump between steps, and it reaches the process at the right instant even if L is not a multiple of dt. The process
 * is linear, so each step is only a product by matrices that are calculated once, at the beginning.
 *
 * start(control): output at the beginning of a step, after a jump of the input; needed if the output depends directly
 * on the input (as many poles as zeros).
 * step(a, control): advance one step, with the input starting at a. control(y) gives the input at the end of the step
 * if the output is y; it may be called several times and must not change anything. Returns the output at the end.
 */
function makeLoopPlant(n, d, L, dt) {
  const model = makePlant(n, d), N = model.N, D = model.D, row = model.c;
  let whole = Math.floor(L / dt + 1e-9), part = L / dt - whole;          // dead time in steps
  if (part < 1e-6) part = 0;
  // input of the last steps, each with its value at the start (A) and at the end (B)
  const size = whole + 2, A = new Float64Array(size), B = new Float64Array(size);
  let now = 0;                                                           // position of the current step in A and B
  const back = i => (now - i + size) % size;

  // ---- matrices of one step: state (N×N, by rows) and effect of the delayed input: a0 and b0 (start and end of the
  // input of one step) and a1 and b1 (the same for the next one), of which each step takes the parts it needs
  /** State after one step from x, calculated with short Runge-Kutta steps or, if some pole is very fast, exactly. */
  const fastest = Math.max(0, ...polyRoots(d).map(([re, im]) => Math.hypot(re, im)));
  const exact = fastest * dt > 0.5 && [part * dt, (1 - part) * dt].map(time => time && exactStep(model, time));
  const integrate = (x, a0, b0, a1, b1) => {
    const run = (u0, u1, time) => {
      if (exact) { x = exact[time === part * dt ? 0 : 1](x, u0, u1); return; }
      const m = 16, h = time / m;
      const input = i => u0 + (u1 - u0) * i / m;
      const add = (k, f) => x.map((v, i) => v + f * k[i]);
      for (let i = 0; i < m; i++) {
        const k1 = model.f(x, input(i)), k2 = model.f(add(k1, h / 2), input(i + 0.5));
        const k3 = model.f(add(k2, h / 2), input(i + 0.5)), k4 = model.f(add(k3, h), input(i + 1));
        x = x.map((v, j) => v + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
      }
    };
    if (part) run(a0 + (b0 - a0) * (1 - part), b0, part * dt);
    run(a1, a1 + (b1 - a1) * (1 - part), (1 - part) * dt);
    return x;
  };
  const zero = new Array(N).fill(0), F = new Float64Array(N * N);
  for (let j = 0; j < N; j++) integrate(zero.map((_, i) => +(i === j)), 0, 0, 0, 0).forEach((v, i) => F[i * N + j] = v);
  const fromA0 = integrate(zero, 1, 0, 0, 0), fromB0 = integrate(zero, 0, 1, 0, 0);
  const fromA1 = integrate(zero, 0, 0, 1, 0), fromB1 = integrate(zero, 0, 0, 0, 1);

  let x = new Float64Array(N), next = new Float64Array(N);
  /** Output with the state x and the input u. */
  const output = u => {
    let y = D * u;
    for (let i = 0; i < N; i++) y += row[i] * x[i];
    return y;
  };
  /** Delayed input at the start of the step. */
  const firstInput = () => {
    if (whole && !part) return A[back(whole)];
    const s = back(whole + 1);
    return A[s] + (B[s] - A[s]) * (1 - part);
  };
  // without dead time, or if it is shorter than one step, the end of the input changes the output of the same step:
  // gain is the effect of one unit
  let gain = 0;
  if (whole === 0) {
    gain = D * (1 - part);
    for (let i = 0; i < N; i++) gain += row[i] * fromB1[i];
  }
  /** Solve u = control(y0 + g·u) from the first value u0 (secant method). */
  function solve(control, y0, g, u0) {
    let u = u0, v = control(y0 + g * u), r = v - u;
    if (g === 0 || Math.abs(r) < 1e-12) return v;
    let p = u, rp = r;
    u = v;
    for (let i = 0; i < 12; i++) {
      v = control(y0 + g * u);
      r = v - u;
      if (Math.abs(r) < 1e-9 * (1 + Math.abs(u)) || r === rp) break;
      const q = u - r * (u - p) / (r - rp);
      p = u;
      rp = r;
      u = q;
    }
    return Number.isFinite(u) ? u : v;
  }
  return {
    start(control) {
      if (whole || part || !D) return output(firstInput());
      const y0 = output(0);
      return y0 + D * solve(control, y0, D, 0);
    },
    step(a, control) {
      A[now] = a;
      B[now] = a;
      const s0 = back(whole + 1), s1 = back(whole), a0 = A[s0], b0 = B[s0], a1 = A[s1], b1 = B[s1];
      for (let i = 0; i < N; i++) {
        let v = fromA0[i] * a0 + fromB0[i] * b0 + fromA1[i] * a1 + fromB1[i] * b1;
        for (let j = 0; j < N; j++) v += F[i * N + j] * x[j];
        next[i] = v;
      }
      [x, next] = [next, x];
      let y = output(a1 + (b1 - a1) * (1 - part));
      const b = solve(control, y - gain * a, gain, a);
      if (whole === 0) {
        for (let i = 0; i < N; i++) x[i] += fromB1[i] * (b - a);
        y += gain * (b - a);
      }
      B[now] = b;
      now = (now + 1) % size;
      return y;
    }
  };
}

/**
 * Number of parts in which the step dt has to be divided so that an oscillation at the crossover frequency of
 * the loop keeps its phase during the window T. Only fast or very long oscillations need more than one.
 * loopGain(w): modulus of the open loop at the frequency w; maxSteps: longest simulation, so that the plots still
 * follow the pointer in a slow phone.
 */
function stepDivisions(loopGain, T, dt, maxSteps) {
  const most = Math.max(1, Math.floor(maxSteps * dt / T));
  const low = 1 / T, high = 1 / dt, points = 150;
  for (let i = points; i >= 0; i--) {
    const w = low * (high / low) ** (i / points);
    if (loopGain(w) >= 1) return Math.min(most, Math.max(1, Math.ceil(w * dt * Math.sqrt(w * T / 0.05))));
  }
  return 1;
}

/**
 * True if the loop has a crossover that the steps dt cannot follow. It only happens in loops much faster than the time
 * window, whose steps are limited. loopGain(w): modulus of the open loop at the frequency w.
 */
function isTooFast(loopGain, dt, d) {
  const fastest = Math.max(0, ...polyRoots(d).map(([re, im]) => Math.hypot(re, im)));
  if (fastest * dt < 0.5) return false;
  for (let w = 0.5 / dt; w < 100 * fastest; w *= 1.1) if (loopGain(w) >= 1) return true;
  return false;
}

/** Modulus of a PID controller with derivative filter N (Infinity: without filter) at the frequency w. */
function pidGain(w, K, Ti, Td, N) {
  const a = w * Td / N, f = w * Td / (1 + a * a);
  return Math.abs(K) * Math.hypot(1 + f * a, f - 1 / (w * Ti));
}

/** Modulus of n/d at the frequency w. */
function plantGain(n, d, w) {
  const modulus = p => {
    let re = 0, im = 0;
    for (let i = p.length - 1; i >= 0; i--) [re, im] = [p[i] - im * w, re * w];
    return Math.hypot(re, im);
  };
  return modulus(n) / modulus(d);
}
