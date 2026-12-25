// ---------------------------------------------------------------- shared/js/i18n.js
// Languages. The build script defines I18N = {es: {...}, en: {...}, zh: {...}} before this file.

/**
 * Current language: from the address (?lang=en), else the last one used, else the first language of the browser that is
 * available, else English.
 */
var LANG = (function () {
  try {
    var fromAddress = new URLSearchParams(location.search).get('lang');
    if (I18N[fromAddress]) return fromAddress;
    var saved = localStorage.getItem('ra-lang');
    if (I18N[saved]) return saved;
  } catch (e) { /* storage not available */ }
  var preferred = navigator.languages || [navigator.language || ''];
  for (var i = 0; i < preferred.length; i++) {
    var code = preferred[i].slice(0, 2).toLowerCase();       // 'es-ES' -> 'es'
    if (I18N[code]) return code;
  }
  return 'en';
})();

/** Text with the given key in the current language (Chinese falls back to English, and English to Spanish). */
function tr(key) {
  var texts = I18N[LANG] || {};
  if (texts[key] != null) return texts[key];
  if (LANG === 'zh' && I18N.en[key] != null) return I18N.en[key];
  return I18N.es[key] != null ? I18N.es[key] : key;
}

/** Fill the elements with data-i18n (content), data-i18n-title (tooltip) and data-i18n-aria (accessible name). */
function applyI18n() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach(function (e) { e.innerHTML = tr(e.getAttribute('data-i18n')); });
  document.querySelectorAll('[data-i18n-title]').forEach(function (e) { e.title = tr(e.getAttribute('data-i18n-title')); });
  document.querySelectorAll('[data-i18n-aria]').forEach(function (e) { e.setAttribute('aria-label', tr(e.getAttribute('data-i18n-aria'))); });
  document.title = tr('title');
  document.querySelectorAll('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lang') === LANG); });
}

/** Change the language. A tool can define window.onLang to redraw the texts it writes itself. */
function setLang(lang) {
  LANG = lang;
  try { localStorage.setItem('ra-lang', lang); } catch (e) { /* storage not available */ }
  applyI18n();
  if (window.onLang) window.onLang();
}

document.addEventListener('click', function (event) {
  var button = event.target.closest && event.target.closest('.lang button');
  if (button) setLang(button.getAttribute('data-lang'));
});

// The canvases do not redraw by themselves when the font of the page is ready.
if (document.fonts) {
  Promise.all([document.fonts.load('12px Geist'), document.fonts.load('600 12px Geist')]).then(function () {
    if (window.onLang) window.onLang();
  });
}
