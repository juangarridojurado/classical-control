const byId = id => document.getElementById(id);

/**
 * Sections of the page and their tools. The texts are in texts/*.json: <tool>_t (title) and <tool>_d (description).
 */
const SECTIONS = [
  ['s1', ['pid-loop-simulator', 'pid-response-explorer', 'pid-antiwindup', 'pid-tuning-rules']],
  ['s2', ['laplace-3d-surface', 'nonlinear-vs-linearized']],
  ['s3', ['s-plane-time-response', 'routh-stability', 'steady-state-error']],
  ['s4', ['frequency-response', 'nyquist-stability', 'phase-margin-response', 'bode-controller-design']],
  ['s5', ['angle-magnitude-conditions', 'root-locus']]
];

/** Write the sections in the current language. */
function render() {
  byId('m').innerHTML = SECTIONS.map(
    ([k, fs]) =>
      `<section><h2>${tr(k)}</h2><div class="grid">${fs.map(f => `<a class="card" href="${f}.html"><b>${tr(f + '_t')}</b><span>${tr(f + '_d')}</span></a>`).join('')}</div></section>`
  ).join('');
}
window.onLang = render;
applyI18n();
render();
