// ---------------------------------------------------------------- shared/js/stats.js
// Usage statistics (GoatCounter, without cookies). They are only active on the public website:
// nothing is sent from a downloaded copy or from another server.
if (location.hostname === 'juangarridojurado.github.io') {
  // count each page once, whatever the settings of a shared link (?...)
  // and with its English title, whatever the language of the visitor
  window.goatcounter = {
    path: function (path) { return path.split('?')[0].replace(/index\.html$/, ''); },
    title: I18N.en.title
  };
  var statsScript = document.createElement('script');
  statsScript.async = true;
  statsScript.setAttribute('data-goatcounter', 'https://ucontrol.goatcounter.com/count');
  statsScript.src = 'https://gc.zgo.at/count.js';
  document.head.appendChild(statsScript);
}
