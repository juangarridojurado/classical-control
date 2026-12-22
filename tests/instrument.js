/* Injected before each page loads. Makes the page deterministic and records what it draws.
 *  - fake clock: performance.now, Date.now, requestAnimationFrame, setTimeout and setInterval only
 *    advance when the test calls __T.advance(ms)
 *  - Math.random is replaced by a seeded generator
 *  - every canvas keeps the list of drawing operations of its current frame
 */
(() => {
  const nativeRaf = window.requestAnimationFrame.bind(window);
  let now = 0, nextId = 1;
  let queue = [];                                   // {id, at, fn, every, raf}
  const add = (fn, at, every, raf) => { const id = nextId++; queue.push({ id, at, fn, every, raf }); return id; };
  const remove = id => { queue = queue.filter(q => q.id !== id); };
  performance.now = () => now;
  Date.now = () => 1.7e12 + now;
  window.requestAnimationFrame = fn => add(fn, now + 16, 0, true);
  window.cancelAnimationFrame = remove;
  window.setTimeout = (fn, ms = 0, ...a) => add(() => fn(...a), now + Math.max(1, ms), 0, false);
  window.setInterval = (fn, ms = 0, ...a) => add(() => fn(...a), now + Math.max(1, ms), Math.max(1, ms), false);
  window.clearTimeout = window.clearInterval = remove;

  let seed = 12345;
  Math.random = () => {                              // mulberry32
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const errors = [];
  window.addEventListener('error', e => errors.push(String(e.message)));

  // ---- canvas recorder
  const P = CanvasRenderingContext2D.prototype, ops = new WeakMap();
  const list = cv => { let l = ops.get(cv); if (!l) ops.set(cv, l = []); return l; };
  const plain = v => typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : String(v))
    : (typeof v === 'string' || typeof v === 'boolean') ? v
    : Array.isArray(v) ? v.map(plain) : v instanceof HTMLCanvasElement ? ['canvas', v.width, v.height, list(v).slice()] : String(v);
  for (const name of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, name);
    if (typeof d.value === 'function' && !/^(measureText|get|is|constructor)/.test(name)) {
      P[name] = function (...a) {
        if (name === 'clearRect' && a[0] === 0 && a[1] === 0) ops.set(this.canvas, []);
        else list(this.canvas).push([name, ...a.map(plain)]);
        return d.value.apply(this, a);
      };
    } else if (d.set && name !== 'canvas') {
      Object.defineProperty(P, name, { ...d, set(v) { list(this.canvas).push([name + '=', plain(v)]); d.set.call(this, v); } });
    }
  }

  // ---- was the page scroll blocked by the last touch?
  let blocked = null;
  window.addEventListener('touchstart', e => { blocked = e.defaultPrevented; }, { passive: true });

  // very long drawings (the 3D surface) are sampled: number of operations, all the texts and one in 40
  const sample = l => JSON.stringify(l.length <= 8000 ? l : [['operations', l.length], ...l.filter((o, i) => i % 40 === 0 || o[0] === 'fillText')]);

  const T = window.__T = {
    errors,
    frames: n => new Promise(r => { const f = k => k ? nativeRaf(() => f(k - 1)) : r(); f(n); }),
    advance(ms) {
      const end = now + ms;
      for (let guard = 0; guard < 1e5; guard++) {
        const due = queue.filter(q => q.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        now = Math.max(now, due.at);
        if (due.every) due.at += due.every; else remove(due.id);
        try { due.fn(now); } catch (e) { errors.push(String(e)); }
      }
      now = end;
    },
    // let ResizeObserver callbacks run (real frames) and then the work they schedule (fake clock)
    async settle(ms = 48) { await T.frames(2); T.advance(ms); await T.frames(1); T.advance(16); },
    state() {
      const main = document.querySelector('main');
      const controls = {};
      main.querySelectorAll('input,select,textarea').forEach((e, i) => {
        controls[e.id || '#' + i] = [e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value, e.disabled, e.min || '', e.max || '', e.step || ''];
      });
      const buttons = [...main.querySelectorAll('button')].map(b => [b.textContent.trim(), b.getAttribute('aria-pressed'), b.disabled]);
      const canvases = {};
      main.querySelectorAll('canvas').forEach(c => { canvases[c.id] = { size: [c.width, c.height], label: c.getAttribute('aria-label'), ops: sample(list(c)) }; });
      const text = main.innerText.split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
      const r = { text, controls, buttons, canvases, blocked, errors: errors.slice() };
      blocked = null;
      return r;
    },
    // points worth dragging: drawn handles (circles, labels with arrows) and places where the cursor changes
    targets(id) {
      const c = document.getElementById(id), r = c.getBoundingClientRect(), W = r.width, H = r.height, pts = [];
      const put = (x, y, why) => { if (x > 2 && y > 2 && x < W - 2 && y < H - 2 && !pts.some(p => Math.hypot(p[0] - x, p[1] - y) < 9)) pts.push([Math.round(x), Math.round(y), why]); };
      const l = list(c).slice();
      for (const o of l) {
        if (o[0] === 'arc' && o[3] >= 2.5 && o[3] <= 12) put(o[1], o[2], 'dot');
        if (o[0] === 'fillText' && /[↕↔]/.test(o[1])) put(o[2], o[3] - 3, 'label');
      }
      const lines = l.filter(o => o[0] === 'lineTo');       // some points on the drawn curves
      for (const f of [.2, .45, .7, .9]) { const o = lines[Math.floor(lines.length * f)]; if (o) put(o[1], o[2], 'curve'); }
      const seen = {}, g = 9;
      for (let y = 4; y < H; y += g) for (let x = 4; x < W; x += g) {
        c.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + x, clientY: r.top + y, pointerType: 'mouse', pointerId: 1 }));
        const k = c.style.cursor || 'none';
        (seen[k] = seen[k] || []).push([x, y]);
      }
      c.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', pointerId: 1 }));
      for (const k in seen) {                        // one point per connected zone of each cursor (max. 6)
        let left = seen[k], n = 0;
        while (left.length && n++ < 6) {
          const zone = [left[0]]; left = left.slice(1);
          for (let i = 0; i < zone.length; i++) left = left.filter(p => { const near = Math.abs(p[0] - zone[i][0]) <= g && Math.abs(p[1] - zone[i][1]) <= g; if (near) zone.push(p); return !near; });
          const m = zone[zone.length >> 1]; put(m[0], m[1], 'cursor:' + k);
        }
      }
      put(W * .5, H * .5, 'centre'); put(W * .3, H * .25, 'inside');
      return pts.slice(0, 18);
    }
  };
})();
