// ---------------------------------------------------------------- shared/js/dom.js
/** Element with the given id. */
const $ = id => document.getElementById(id);

// Hidden element used to turn a CSS variable into a colour that a canvas understands.
const colorProbe = document.createElement('i');
colorProbe.style.display = 'none';
document.body.appendChild(colorProbe);

/** Current value of a CSS colour variable, e.g. cssColor('--ink') -> 'rgb(20, 20, 20)'. */
function cssColor(name) {
  colorProbe.style.color = `var(${name})`;
  return getComputedStyle(colorProbe).color;
}

/** Call redraw() once per frame when any of the elements changes size. */
function redrawOnResize(elements, redraw) {
  let frame = 0;
  // Drawing in the next frame avoids the "ResizeObserver loop" warning of the browsers.
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => redraw());
  });
  elements.forEach(element => observer.observe(element));
}
