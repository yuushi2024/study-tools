/* 文字数カウント — 原稿用紙換算つき */
(function () {
  'use strict';

  var STORE_KEY = 'study-tools:counter';
  var GENKO_CHARS = 400;
  var COLS = 20;
  var ROWS_PER_SHEET = 20;

  var textEl = document.getElementById('text');
  var savedEl = document.getElementById('saved');

  var out = {
    total: document.getElementById('stat-total'),
    nospace: document.getElementById('stat-nospace'),
    lines: document.getElementById('stat-lines'),
    paras: document.getElementById('stat-paras'),
    words: document.getElementById('stat-words'),
    bytes: document.getElementById('stat-bytes'),
    sheets: document.getElementById('genko-sheets'),
    chars: document.getElementById('genko-chars'),
    sub: document.getElementById('genko-sub'),
    bar: document.getElementById('genko-bar'),
    detail: document.getElementById('genko-detail'),
    read: document.getElementById('read-time')
  };

  function num(n) {
    return n.toLocaleString('ja-JP');
  }

  function countAll(text) {
    var chars = Array.from(text);
    var total = chars.length;
    var nonSpace = chars.filter(function (c) { return !/\s/.test(c); }).length;
    var lines = text.length ? text.split('\n').length : 0;
    var paragraphs = text.trim()
      ? text.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length
      : 0;
    var words = (text.match(/[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g) || []).length;

    var bytes;
    if (window.TextEncoder) {
      bytes = new TextEncoder().encode(text).length;
    } else {
      bytes = unescape(encodeURIComponent(text)).length;
    }

    return {
      total: total,
      nonSpace: nonSpace,
      lines: lines,
      paragraphs: paragraphs,
      words: words,
      bytes: bytes
    };
  }

  // 20字×20行の原稿用紙に書いたときの行数（段落の頭は1マス下げる）
  function genkoRows(text) {
    if (!text) return 0;
    var rows = 0;
    text.split('\n').forEach(function (line) {
      var len = Array.from(line).length;
      var indent = len > 0 ? 1 : 0;
      rows += Math.max(1, Math.ceil((len + indent) / COLS));
    });
    return rows;
  }

  function formatReadTime(chars) {
    if (chars === 0) return '0秒';
    var sec = Math.round(chars / 500 * 60);
    if (sec < 60) return '約' + sec + '秒';
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return '約' + m + '分' + (s ? s + '秒' : '');
  }

  function update() {
    var text = textEl.value;
    var c = countAll(text);

    out.total.textContent = num(c.total);
    out.nospace.textContent = num(c.nonSpace);
    out.lines.textContent = num(c.lines);
    out.paras.textContent = num(c.paragraphs);
    out.words.textContent = num(c.words);
    out.bytes.textContent = num(c.bytes);
    out.read.textContent = formatReadTime(c.nonSpace);

    var sheets = Math.floor(c.nonSpace / GENKO_CHARS);
    var rest = c.nonSpace % GENKO_CHARS;

    out.sheets.textContent = num(sheets);
    out.chars.textContent = num(rest);

    var pct;
    if (c.nonSpace === 0) {
      pct = 0;
      out.sub.textContent = '400字で1枚分です。';
    } else if (rest === 0) {
      pct = 100;
      out.sub.textContent = 'あと400字で' + num(sheets + 1) + '枚分です。';
    } else {
      pct = rest / GENKO_CHARS * 100;
      out.sub.textContent = 'あと' + num(GENKO_CHARS - rest) + '字で' + num(sheets + 1) + '枚分です。';
    }
    out.bar.style.width = pct.toFixed(1) + '%';

    var rows = genkoRows(text);
    if (rows === 0) {
      out.detail.textContent = '改行と空白を除いた字数で計算しています。';
    } else {
      var s2 = Math.floor(rows / ROWS_PER_SHEET);
      var r2 = rows % ROWS_PER_SHEET;
      var where = r2 === 0
        ? num(s2) + '枚ちょうど（' + num(rows) + '行）'
        : num(s2) + '枚と' + num(r2) + '行目まで（' + num(rows) + '行）';
      out.detail.textContent = '原稿用紙風（20字×20行・段落の頭を1マス下げる）では ' + where + '。';
    }
  }

  var saveTimer = null;

  function saveNow(showLabel) {
    var ok = ST.save(STORE_KEY, { text: textEl.value, savedAt: Date.now() });
    if (showLabel) {
      var t = new Date();
      savedEl.textContent = (ok ? '保存しました ' : 'この環境では保存できません ') +
        String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
    }
  }

  function scheduleSave() {
    window.clearTimeout(saveTimer);
    savedEl.textContent = '保存中…';
    saveTimer = window.setTimeout(function () { saveNow(true); }, 500);
  }

  textEl.addEventListener('input', function () {
    update();
    scheduleSave();
  });

  document.getElementById('copy').addEventListener('click', function () {
    if (!textEl.value) {
      ST.toast('文章がまだありません');
      return;
    }
    ST.copyText(textEl.value);
  });

  document.getElementById('clear').addEventListener('click', function () {
    if (!textEl.value) return;
    if (!window.confirm('入力した文章を消します。元に戻せません。よろしいですか？')) return;
    textEl.value = '';
    update();
    saveNow(false);
    savedEl.textContent = 'クリアしました';
    textEl.focus();
  });

  // 初期化
  var stored = ST.load(STORE_KEY, null);
  if (stored && typeof stored.text === 'string') {
    textEl.value = stored.text;
    if (stored.savedAt) {
      var d = new Date(stored.savedAt);
      savedEl.textContent = '前回の保存 ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
        String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
  }
  update();

  window.addEventListener('beforeunload', function () {
    saveNow(false);
  });
})();
