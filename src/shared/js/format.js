// ---------------------------------------------------------------- shared/js/format.js
/**
 * Number as text, with a true minus sign.
 * digits: significant digits; missing: text for null; infinite: text for non-finite values;
 * zero: absolute values below it are written as 0.
 */
function formatNumber(value, digits, { missing = '∞', infinite = '∞', zero = 1e-12 } = {}) {
  if (value == null) return missing;
  if (!Number.isFinite(value)) return infinite;
  if (Math.abs(value) < zero) return '0';
  return String(+value.toPrecision(digits)).replace('-', '−');
}

/** Text of an axis tick. */
const tickLabel = value => String(+value.toPrecision(6)).replace('-', '−');

/** Integer written with superscript digits: superscript(-2) -> '⁻²'. */
function superscript(n) {
  const digits = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  return (n < 0 ? '⁻' : '') + String(Math.abs(n)).split('').map(c => digits[+c]).join('');
}
