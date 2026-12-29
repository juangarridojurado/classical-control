// ---------------------------------------------------------------- shared/js/limits.js
// Number boxes with min or max: a typed value (or one that comes in a link) out of the range changes to
// the nearest limit before the tool reads it. The tools still reject by themselves the values that are not
// valid inside the range, such as K = 0.
document.querySelector('main').addEventListener('change', event => {
  const box = event.target;
  if (box.type !== 'number' || box.value === '') return;
  const value = parseFloat(box.value);
  if (value <= 0 && +box.min > 0 && box.max === '') return;      // the tool goes back to the previous value
  let limited = value;
  if (box.min !== '') limited = Math.max(limited, +box.min);
  if (box.max !== '') limited = Math.min(limited, +box.max);
  if (limited === value) return;
  box.value = limited;
  box.dispatchEvent(new Event('input', { bubbles: true }));
}, true);
