/* 単位変換・進数変換 */
(function () {
  'use strict';

  var TAB_KEY = 'study-tools:convert:tab';
  var inputs = Array.prototype.slice.call(document.querySelectorAll('[data-conv]'));

  function normalizeNumber(raw) {
    return String(raw)
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[，、]/g, ',')
      .replace(/[．。]/g, '.')
      .replace(/[−ー－]/g, '-')
      .replace(/,/g, '')
      .trim();
  }

  function parseNumber(raw) {
    var s = normalizeNumber(raw);
    if (s === '') return { empty: true };
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return { error: true };
    var v = Number(s);
    if (!isFinite(v)) return { error: true };
    return { value: v };
  }

  function fmtNum(v) {
    if (!isFinite(v)) return '';
    if (v === 0) return '0';
    var abs = Math.abs(v);
    if (abs >= 1e15 || abs < 1e-6) {
      var e = v.toExponential(6);
      return e.replace(/\.?0+e/, 'e');
    }
    var s = v.toPrecision(12);
    return String(Number(s));
  }

  function setAll(group, exceptEl, baseValue, errorEl) {
    inputs.forEach(function (input) {
      if (input === exceptEl || input.dataset.conv !== group) return;
      input.classList.remove('is-active');
      if (baseValue === null) {
        input.value = '';
        return;
      }
      if (group === 'temp') {
        input.value = fmtNum(tempFromC(baseValue, input.dataset.temp));
      } else {
        var factor = parseFloat(input.dataset.factor);
        input.value = fmtNum(baseValue / factor);
      }
    });
    if (errorEl) errorEl.textContent = '';
  }

  function tempFromC(c, unit) {
    if (unit === 'f') return c * 9 / 5 + 32;
    if (unit === 'k') return c + 273.15;
    return c;
  }

  function tempToC(v, unit) {
    if (unit === 'f') return (v - 32) * 5 / 9;
    if (unit === 'k') return v - 273.15;
    return v;
  }

  function handleNumberInput(input) {
    var group = input.dataset.conv;
    var errorEl = document.getElementById('err-' + group);
    var parsed = parseNumber(input.value);

    inputs.forEach(function (i) {
      if (i.dataset.conv === group) i.classList.toggle('is-active', i === input);
    });

    if (parsed.empty) {
      setAll(group, input, null, errorEl);
      return;
    }

    if (parsed.error) {
      if (errorEl) errorEl.textContent = '数字で入力してください（例：1.5、-20）';
      setAll(group, input, null, null);
      return;
    }

    if (group === 'temp') {
      setAll(group, input, tempToC(parsed.value, input.dataset.temp), errorEl);
    } else {
      var factor = parseFloat(input.dataset.factor);
      setAll(group, input, parsed.value * factor, errorEl);
    }
  }

  /* ------------------------------------------------------------ 進数 */
  var BASE_PREFIX = { 2: /^0b/i, 8: /^0o/i, 16: /^0x/i };
  var BASE_PATTERN = {
    2: /^[01]+$/,
    8: /^[0-7]+$/,
    10: /^[0-9]+$/,
    16: /^[0-9a-fA-F]+$/
  };

  function handleBaseInput(input) {
    var base = parseInt(input.dataset.base, 10);
    var errorEl = document.getElementById('err-base');
    var outEl = document.getElementById('base-out');
    var raw = String(input.value).replace(/[\s_,]/g, '').trim();

    inputs.forEach(function (i) {
      if (i.dataset.conv === 'base') i.classList.toggle('is-active', i === input);
    });

    if (raw === '') {
      inputs.forEach(function (i) {
        if (i.dataset.conv === 'base' && i !== input) i.value = '';
      });
      errorEl.textContent = '';
      outEl.textContent = 'どれか1つの欄に入力すると、ほかの基数に変換されます。';
      return;
    }

    if (BASE_PREFIX[base]) raw = raw.replace(BASE_PREFIX[base], '');

    if (raw.length > 256) {
      errorEl.textContent = '長すぎます（256文字まで）。';
      return;
    }
    if (!BASE_PATTERN[base].test(raw)) {
      var names = { 2: '0と1', 8: '0〜7', 10: '0〜9', 16: '0〜9とA〜F' };
      errorEl.textContent = base + '進数は ' + names[base] + ' だけで入力してください。';
      return;
    }

    var value;
    try {
      if (base === 16) value = BigInt('0x' + raw);
      else if (base === 8) value = BigInt('0o' + raw);
      else if (base === 2) value = BigInt('0b' + raw);
      else value = BigInt(raw);
    } catch (e) {
      errorEl.textContent = '変換できませんでした。入力を確認してください。';
      return;
    }

    errorEl.textContent = '';
    inputs.forEach(function (i) {
      if (i.dataset.conv !== 'base' || i === input) return;
      var b = parseInt(i.dataset.base, 10);
      i.value = value.toString(b).toUpperCase();
      i.classList.remove('is-active');
    });

    var dec = value.toString(10);
    var bin = value.toString(2);
    var hex = value.toString(16).toUpperCase();
    var decGrouped = dec.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var binGrouped = bin.replace(/\B(?=([01]{4})+(?![01]))/g, ' ');

    outEl.textContent = '10進数: ' + decGrouped + ' ／ 16進数: ' + hex + ' ／ 2進数（4桁区切り）: ' + binGrouped;
  }

  inputs.forEach(function (input) {
    input.addEventListener('input', function () {
      if (input.dataset.conv === 'base') handleBaseInput(input);
      else handleNumberInput(input);
    });
    input.addEventListener('focus', function () {
      inputs.forEach(function (i) {
        if (i.dataset.conv === input.dataset.conv) i.classList.toggle('is-active', i === input);
      });
    });
  });

  /* ------------------------------------------------------------ コピー */
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = document.getElementById(btn.dataset.copy);
      if (!target || !target.value) {
        ST.toast('値が入っていません');
        return;
      }
      ST.copyText(target.value);
    });
  });

  document.querySelectorAll('[data-copy-group]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var group = btn.dataset.copyGroup;
      var panel = btn.closest('[data-panel]');
      var lines = [];
      panel.querySelectorAll('.unit-row').forEach(function (row) {
        var input = row.querySelector('input');
        var label = row.querySelector('label');
        var symbol = row.querySelector('.unit-symbol');
        if (input && input.value) {
          lines.push(label.textContent + ': ' + input.value + ' ' + (symbol ? symbol.textContent : ''));
        }
      });
      if (!lines.length) {
        ST.toast('まだ値が入っていません');
        return;
      }
      ST.copyText(lines.join('\n'));
    });
  });

  /* ------------------------------------------------------------ 例 */
  document.querySelectorAll('[data-set]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var input = document.getElementById(chip.dataset.set);
      if (!input) return;
      input.value = chip.dataset.value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      input.select();
    });
  });

  /* ------------------------------------------------------------ タブ */
  var initial = ST.load(TAB_KEY, 'length');
  var valid = ['length', 'weight', 'data', 'temp', 'base'];
  if (valid.indexOf(initial) === -1) initial = 'length';
  var tabButtons = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  tabButtons.forEach(function (btn) {
    if (btn.dataset.tab === initial) {
      btn.setAttribute('aria-selected', 'true');
      btn.removeAttribute('tabindex');
    } else {
      btn.setAttribute('aria-selected', 'false');
      btn.setAttribute('tabindex', '-1');
    }
  });
  document.querySelectorAll('[data-panel]').forEach(function (panel) {
    panel.hidden = panel.dataset.panel !== initial;
  });

  initTabs('.tab', '[data-panel]', function (name) {
    ST.save(TAB_KEY, name);
  });

  // 初期表示として、1 m / 1 kg などを入れておく
  var sample = document.getElementById('len-m');
  if (sample && !sample.value) {
    sample.value = '1';
    sample.dispatchEvent(new Event('input', { bubbles: true }));
  }
})();
