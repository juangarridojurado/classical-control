// ---------------------------------------------------------------- shared/js/formula.js
// Transfer functions typed by hand, shown as fractions under their box, exactly as they are read:
// 1/s+2 is not 1/(s+2). page.py adds this file to the pages with one of the boxes of FORMULA_BOXES.

(function () {
  /** Boxes with an expression in s and the name shown before it. */
  var FORMULA_BOXES = { gin: 'G', cg: 'G', cin: 'C' };

  /**
   * HTML of an expression in s, or null if it is not valid. The parentheses and the order are those of
   * the text; the operators have the same precedence as in parseRational (transfer-function.js).
   * Each part is {h: HTML, tall: has a fraction, group: content of a pair of parentheses}.
   */
  function formulaHtml(text) {
    var signs = text.replace(/·/g, '*').replace(/−/g, '-').replace(/,/g, '.'), clean = signs.replace(/\s+/g, '');
    var tokens = clean.match(/\d*\.?\d+(?:e[-+]?\d+)?|[s()+\-*/^]/gi);
    if (!tokens || tokens.join('') !== clean || /[\d.]\s+[\d.]/.test(signs)) return null;
    if (tokens.some(function (v, k) { return k && /^[\d.]/.test(v) && /^[\d.]/.test(tokens[k - 1]); })) return null;
    var i = 0;
    function startsFactor(v) { return v !== undefined && /^[\d.s(]/i.test(v); }

    function sum() {
      var v = product();
      while (tokens[i] === '+' || tokens[i] === '-') {
        var sign = tokens[i++] === '+' ? ' + ' : ' − ', w = product();
        v = { h: v.h + sign + w.h, tall: v.tall || w.tall };
      }
      return v;
    }
    function product() {
      var v = signed();
      for (;;) {
        var dot = tokens[i] === '*';
        if (dot || startsFactor(tokens[i])) {
          if (dot) i++;
          var explicit = dot && !/^[s(]/i.test(tokens[i] || ''), w = dot ? signed() : power();
          v = { h: v.h + (explicit ? ' · ' : '') + w.h, tall: v.tall || w.tall };
        } else if (tokens[i] === '/') {
          i++;
          var d = signed();
          // the parentheses around the whole numerator or denominator are not needed in a fraction
          v = { h: '<span class="fr"><span>' + (v.group || v.h) + '</span><span>' + (d.group || d.h) + '</span></span>', tall: true };
        } else return v;
      }
    }
    function signed() {
      if (tokens[i] === '-') { i++; var v = signed(); return { h: '−' + v.h, tall: v.tall }; }
      if (tokens[i] === '+') { i++; return signed(); }
      return power();
    }
    function power() {
      var v = primary();
      if (tokens[i] === '^') {
        i++;
        if (!/^\d+$/.test(tokens[i] || '')) throw 0;
        v = { h: v.h + '<sup>' + tokens[i++] + '</sup>', tall: v.tall };
      }
      return v;
    }
    function primary() {
      var v = tokens[i++];
      if (v === '(') {
        var r = sum();
        if (tokens[i++] !== ')') throw 0;
        return { h: r.tall ? '<span class="pr">' + r.h + '</span>' : '(' + r.h + ')', tall: r.tall, group: r.h };
      }
      if (/^s$/i.test(v || '')) return { h: '<i>s</i>' };
      if (/^[\d.]/.test(v || '')) {
        var parts = v.toLowerCase().split('e');
        return { h: parts[0] + (parts[1] ? '·10<sup>' + parts[1].replace('+', '').replace('-', '−') + '</sup>' : '') };
      }
      throw 0;
    }

    try {
      var result = sum();
      return i < tokens.length ? null : result.h;
    } catch (e) {
      return null;
    }
  }

  /** Put the formula under a box and keep it up to date, both when typing and when a script changes the box. */
  function showFormula(box, name) {
    var view = document.createElement('div');
    view.className = 'fml';
    view.setAttribute('aria-hidden', 'true');        // a screen reader already reads the text of the box
    // under the whole row when the box shares it with the dead time (class tf-row)
    (box.closest('.tf-row') || box).insertAdjacentElement('afterend', view);
    function update() {
      var h = formulaHtml(box.value);
      view.innerHTML = h === null ? '' : '<i>' + name + '</i>(<i>s</i>) = ' + h;
    }
    var value = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    Object.defineProperty(box, 'value', {
      configurable: true,
      get: function () { return value.get.call(this); },
      set: function (v) { value.set.call(this, v); update(); }
    });
    box.addEventListener('input', update);
    update();
  }

  Object.keys(FORMULA_BOXES).forEach(function (id) {
    var box = document.getElementById(id);
    if (box) showFormula(box, FORMULA_BOXES[id]);
  });
})();
