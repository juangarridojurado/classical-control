// ---------------------------------------------------------------- shared/js/transfer-function.js
// A rational function is {n, d}: numerator and denominator polynomials. Needs polynomial.js.

const rational = (n, d = [1]) => ({ n, d });
const rationalAdd = (x, y) => rational(polyAdd(polyMul(x.n, y.d), polyMul(y.n, x.d)), polyMul(x.d, y.d));
const rationalNeg = x => rational(polyScale(x.n, -1), x.d);
const rationalMul = (x, y) => rational(polyMul(x.n, y.n), polyMul(x.d, y.d));
const rationalDiv = (x, y) => rational(polyMul(x.n, y.d), polyMul(x.d, y.n));
function rationalPow(x, k) {
  let r = rational([1]);
  for (let i = 0; i < k; i++) r = rationalMul(r, x);
  return r;
}

/**
 * Read an expression in s, such as '10/(s(0.5s+1))' or '(s+2)^2/(s^2+0.4s+1)', and return {n, d}.
 * The product sign may be omitted, and the decimal comma and the sign − (U+2212) are accepted.
 * Throws an Error with the translated message (texts eInv, eExp, eInc, ePar, eSym, eEnd, eDen).
 */
function parseRational(text) {
  const signs = text.replace(/·/g, '*').replace(/−/g, '-').replace(/,/g, '.'), clean = signs.replace(/\s+/g, '');
  const tokens = clean.match(/\d*\.?\d+(?:e[-+]?\d+)?|[s()+\-*/^]/gi);
  if (!tokens || tokens.join('') !== clean) throw Error(tr('eInv'));
  // two numbers without an operator between them, such as 1.2.3 or 2 3, are a typing error
  if (tokens.some((v, k) => k && /^[\d.]/.test(v) && /^[\d.]/.test(tokens[k - 1])) || /[\d.]\s+[\d.]/.test(signs)) throw Error(tr('eInv'));
  let i = 0;
  const peek = () => tokens[i], next = () => tokens[i++];
  const startsFactor = v => v !== undefined && (/^[\d.]/.test(v) || v === 's' || v === 'S' || v === '(');

  // recursive descent: sum > product > sign > power > number, s or parenthesis
  function sum() {
    let v = product();
    while (peek() === '+' || peek() === '-') {
      const operator = next(), w = product();
      v = operator === '+' ? rationalAdd(v, w) : rationalAdd(v, rationalNeg(w));
    }
    return v;
  }
  function product() {
    let v = signed();
    for (;;) {
      if (peek() === '*') { next(); v = rationalMul(v, signed()); }
      else if (peek() === '/') { next(); v = rationalDiv(v, signed()); }
      else if (startsFactor(peek())) v = rationalMul(v, power());
      else return v;
    }
  }
  function signed() {
    if (peek() === '-') { next(); return rationalNeg(signed()); }
    if (peek() === '+') { next(); return signed(); }
    return power();
  }
  function power() {
    let v = primary();
    if (peek() === '^') {
      next();
      const exponent = next();
      if (!/^\d+$/.test(exponent || '')) throw Error(tr('eExp'));
      v = rationalPow(v, +exponent);
    }
    return v;
  }
  function primary() {
    const v = next();
    if (v === undefined) throw Error(tr('eInc'));
    if (v === '(') {
      const r = sum();
      if (next() !== ')') throw Error(tr('ePar'));
      return r;
    }
    if (v === 's' || v === 'S') return rational([0, 1]);
    if (/^[\d.]/.test(v)) return rational([parseFloat(v)]);
    throw Error(tr('eSym') + v);
  }

  const result = sum();
  if (i < tokens.length) throw Error(tr('eEnd'));
  const n = polyTrim(result.n), d = polyTrim(result.d);
  if (d.every(x => x === 0)) throw Error(tr('eDen'));
  return { n, d };
}

/**
 * Like parseRational, but it also checks that the result is a usable transfer function (non-zero,
 * order 8 at most, proper and with some pole) and divides it by the leading denominator coefficient.
 * With controller = true it may be improper or have no poles.
 */
function parseTransferFunction(text, { controller = false } = {}) {
  const { n, d } = parseRational(text);
  if (n.every(x => x === 0)) throw Error(tr('eNum'));
  if (!controller) {
    if (n.length > d.length) throw Error(tr('eProp'));
    if (d.length < 2) throw Error(tr('ePole'));
  }
  if (d.length > 9 || n.length > 9) throw Error(tr('eOrd'));
  const leading = d[d.length - 1];
  return { n: polyScale(n, 1 / leading), d: polyScale(d, 1 / leading) };
}
