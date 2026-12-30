// ---------------------------------------------------------------- shared/js/share.js
// Button «Share»: a link and a QR code that reopen the tool with the same settings. The address
// holds the controls that differ from their initial value (?id=value). In a group of buttons with
// aria-pressed, '@id of the group' is the index of the pressed one. For this reason the ids of the
// controls must not change: the links already shared would stop working.
// An example changes other controls, so a control may need to be saved even with its initial value: the
// one that the example would give is kept in 'defaults'.
(function () {
  const main = document.querySelector('main');
  let initial = {};                                    // values of the controls when the page opens
  const defaults = {};                                 // values given to the controls by the last example or G(s)
  const byId = id => document.getElementById(id);

  const controls = () => [...main.querySelectorAll('input[id],select[id],textarea[id]')]
    .filter(e => e.type !== 'file' && e.type !== 'button' && e.type !== 'submit');
  // a slider next to a number box shows the same value: only the box is saved
  const hasNumberBox = e => e.type === 'range' && e.parentElement && !!e.parentElement.querySelector('input[type=number]');
  const isToggle = e => e.type === 'checkbox' || e.type === 'radio';
  const isText = e => e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && (e.type === 'text' || e.type === 'search'));
  const valueOf = e => isToggle(e) ? (e.checked ? '1' : '0') : e.value;

  /** Current values of all the controls: {id: value, '@group': index}. */
  function readControls() {
    const values = {};
    controls().forEach(e => { if (!hasNumberBox(e)) values[e.id] = valueOf(e); });
    main.querySelectorAll('[aria-pressed="true"]').forEach(button => {
      const group = button.parentElement;
      if (group && group.id) values['@' + group.id] = String([].indexOf.call(group.children, button));
    });
    return values;
  }

  // Changes made by an example, a process, a view or a new G(s) in the other controls. The first listener runs
  // before those of the tool and the second one after them.
  const setsOthers = event => event.type === 'click' ? !!event.target.closest('#ej button, #cAp, #views button')
    : event.target.tagName === 'SELECT' || isText(event.target);
  let before = null;
  for (const type of ['change', 'click']) {
    main.addEventListener(type, event => { before = setsOthers(event) ? readControls() : null; }, true);
    main.addEventListener(type, event => {
      if (!before || !setsOthers(event)) return;
      const after = readControls();
      for (const key in after) if (after[key] !== before[key]) defaults[key] = after[key];
      before = null;
    });
  }

  /** Address of the page with the current settings. */
  function currentUrl() {
    const query = new URLSearchParams(), values = readControls();
    for (const key in values) {
      if (initial[key] !== values[key] || (key in defaults && defaults[key] !== values[key])) query.set(key, values[key]);
    }
    // a group that switches on another one (data-switch) needs its state too, also when it is off
    main.querySelectorAll('[data-switch]').forEach(group => {
      const key = '@' + group.dataset.switch;
      if (query.has('@' + group.id) && !(key in values)) query.set(key, 'off');
    });
    const text = query.toString();
    return location.href.split('#')[0].split('?')[0] + (text ? '?' + text : '');
  }

  const fire = (e, type) => e.dispatchEvent(new Event(type, { bubbles: true }));

  /** Set the controls from the address. The order matters: choosing an example changes other controls. */
  function applyQuery(query) {
    const pairs = [];
    query.forEach((value, key) => { if (key !== 'lang') pairs.push([key, value]); });
    if (!pairs.length) return;
    const each = (test, action) => pairs.forEach(([key, value]) => {
      if (key.charAt(0) === '@') return;
      const e = byId(key);
      if (e && test(e)) action(e, value);
    });
    const setAndFire = (e, value) => { e.value = value; fire(e, 'input'); fire(e, 'change'); };
    each(e => isText(e) || e.type === 'number', (e, value) => { e.value = value; });
    each(isText, setAndFire);
    // lists: first all the values, because a tool may read several of them together; then the events; and
    // at the end those that another list has changed (a process can change the options of the time window)
    const isList = e => e.tagName === 'SELECT';
    const choose = (e, value) => {
      const change = e.value !== value && [].some.call(e.options, option => option.value === value);
      if (change) e.value = value;
      return change;
    };
    const chosen = [];
    each(isList, (e, value) => { if (choose(e, value)) chosen.push([e, value]); });
    chosen.forEach(([e, value]) => { choose(e, value); fire(e, 'change'); });
    each(isList, (e, value) => { if (choose(e, value)) fire(e, 'change'); });
    pairs.forEach(([key, value]) => {
      if (key.charAt(0) !== '@') return;
      const group = byId(key.slice(1)), button = group && group.children[+value];
      if (button && button.getAttribute('aria-pressed') !== 'true') button.click();
    });
    pairs.forEach(([key, value]) => {
      const pressed = value === 'off' && key.charAt(0) === '@' && byId(key.slice(1)) &&
        byId(key.slice(1)).querySelector('[aria-pressed="true"]');
      if (pressed) pressed.click();
    });
    each(isToggle, (e, value) => { if (e.checked !== (value === '1')) e.click(); });
    each(e => e.type === 'number', setAndFire);
    each(e => e.type === 'range', setAndFire);
  }

  function makeQr(text) {
    const qr = new QRLIB.QRCode(-1, QRLIB.EC.M);
    qr.addData(text);
    qr.make();
    return qr;
  }

  const MARGIN = 4;                                    // white border of the QR code, in modules

  function qrToSvg(qr, size) {
    const n = qr.getModuleCount(), total = n + 2 * MARGIN;
    let path = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += 'M' + (c + MARGIN) + ',' + (r + MARGIN) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '"' +
      (size ? ' width="' + size + '" height="' + size + '"' : '') + ' shape-rendering="crispEdges">' +
      '<rect width="' + total + '" height="' + total + '" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
  }

  function qrToPng(qr) {
    const n = qr.getModuleCount(), scale = 12, canvas = document.createElement('canvas');
    canvas.width = canvas.height = (n + 2 * MARGIN) * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect((c + MARGIN) * scale, (r + MARGIN) * scale, scale, scale);
    return canvas.toDataURL('image/png');
  }

  const fileName = () => 'qr-' + (location.pathname.split('/').pop().replace(/\.html?$/, '') || 'tool');

  function download(href, name) {
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => link.remove(), 100);
  }

  /** Update the link and the QR code of the panel. */
  function refresh() {
    const url = currentUrl();
    byId('shu').value = url;
    byId('shq').innerHTML = qrToSvg(makeQr(url));
  }

  byId('sbtn').addEventListener('click', function () {
    const panel = byId('shr'), open = panel.hidden;
    panel.hidden = !open;
    this.setAttribute('aria-expanded', open);
    if (open) refresh();
  });
  for (const type of ['change', 'click']) main.addEventListener(type, () => { if (!byId('shr').hidden) setTimeout(refresh, 30); });

  byId('shc').addEventListener('click', function () {
    const box = byId('shu'), button = this;
    const done = () => { button.textContent = tr('shOk'); setTimeout(() => { button.textContent = tr('shC'); }, 1500); };
    const copySelection = () => { box.focus(); box.select(); try { document.execCommand('copy'); } catch (e) { /* not allowed */ } done(); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(box.value).then(done, copySelection);
    else copySelection();
  });
  byId('shs').addEventListener('click', () => {
    const svg = new Blob([qrToSvg(makeQr(currentUrl()), 600)], { type: 'image/svg+xml' });
    download(URL.createObjectURL(svg), fileName() + '.svg');
  });
  byId('shp').addEventListener('click', () => download(qrToPng(makeQr(currentUrl())), fileName() + '.png'));

  window.addEventListener('load', () => setTimeout(() => {
    initial = readControls();
    try { applyQuery(new URLSearchParams(location.search)); } catch (e) { console.error(e); }
  }, 60));
})();
