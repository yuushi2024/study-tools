/* 勉強タイマー — ポモドーロ / タイマー / ストップウォッチ */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var BASE_TITLE = document.title;

  var DEFAULTS = {
    focusMin: 25,
    breakMin: 5,
    longMin: 15,
    longEvery: 4,
    auto: true,
    chime: true,
    stats: {}
  };

  var cfg = Object.assign({}, DEFAULTS, ST.load('study-tools:timer', {}));
  if (!cfg.stats || typeof cfg.stats !== 'object') cfg.stats = {};

  function persist() {
    ST.save('study-tools:timer', cfg);
  }

  function clampInt(value, min, max, fallback) {
    var n = parseInt(value, 10);
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  /* ---------------------------------------------------------------- チャイム */
  var audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  // やさしい4音のチャイム
  function playChime() {
    if (!cfg.chime) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime + 0.02;
    var notes = [
      [0.00, 783.99],
      [0.20, 659.25],
      [0.40, 783.99],
      [0.66, 1046.50]
    ];
    notes.forEach(function (pair) {
      var t = now + pair[0];
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = pair[1];
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  /* ---------------------------------------------------------------- 共通表示 */
  var live = $('#timer-live');

  function announce(text) {
    if (!live) return;
    live.textContent = '';
    window.setTimeout(function () { live.textContent = text; }, 30);
  }

  function fmtCountdown(ms) {
    var sec = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }

  function fmtSpan(ms) {
    var sec = Math.max(0, Math.round(ms / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    if (m >= 60) {
      var h = Math.floor(m / 60);
      return h + '時間' + (m % 60) + '分';
    }
    return m + '分' + (s ? s + '秒' : '');
  }

  /* ---------------------------------------------------------------- 統計 */
  function todayStats() {
    var key = ST.todayKey();
    if (!cfg.stats[key]) cfg.stats[key] = { sets: 0, minutes: 0 };
    return cfg.stats[key];
  }

  function addFocusStats(minutes) {
    var st = todayStats();
    st.sets += 1;
    st.minutes += Math.round(minutes);
    // 30日より古い記録を掃除
    var keys = Object.keys(cfg.stats).sort();
    while (keys.length > 30) {
      delete cfg.stats[keys.shift()];
    }
    persist();
    renderStats();
  }

  function renderStats() {
    var st = todayStats();
    $('#stat-sets').textContent = st.sets;
    $('#stat-minutes').textContent = st.minutes;
  }

  /* ---------------------------------------------------------------- ポモドーロ */
  var PHASES = {
    focus: { label: '集中', cls: '' },
    short: { label: '休憩', cls: 'is-break' },
    long: { label: '長い休憩', cls: 'is-break' }
  };

  var pomo = {
    phase: 'focus',
    total: cfg.focusMin * 60000,
    remaining: cfg.focusMin * 60000,
    endAt: 0,
    running: false,
    setsInCycle: 0
  };

  var el = {
    phase: $('#pomo-phase'),
    time: $('#pomo-time'),
    meter: $('#pomo-meter'),
    meterBar: $('#pomo-meter span'),
    setLabel: $('#pomo-set-label'),
    totalLabel: $('#pomo-total'),
    toggle: $('#pomo-toggle'),
    reset: $('#pomo-reset'),
    skip: $('#pomo-skip'),
    focus: $('#pomo-focus'),
    break: $('#pomo-break'),
    long: $('#pomo-long'),
    every: $('#pomo-every'),
    auto: $('#pomo-auto'),
    chime: $('#chime-on')
  };

  function phaseMs(phase) {
    if (phase === 'focus') return cfg.focusMin * 60000;
    if (phase === 'short') return cfg.breakMin * 60000;
    return cfg.longMin * 60000;
  }

  function setPhase(phase, autostart) {
    pomo.phase = phase;
    pomo.total = phaseMs(phase);
    pomo.remaining = pomo.total;
    pomo.running = false;
    pomo.endAt = 0;
    renderPomo();
    if (autostart) startPomo();
  }

  function startPomo() {
    if (pomo.remaining <= 0) pomo.remaining = pomo.total;
    ensureAudio();
    pomo.endAt = Date.now() + pomo.remaining;
    pomo.running = true;
    renderPomo();
  }

  function pausePomo() {
    if (!pomo.running) return;
    pomo.remaining = Math.max(0, pomo.endAt - Date.now());
    pomo.running = false;
    renderPomo();
  }

  function togglePomo() {
    if (pomo.running) pausePomo();
    else startPomo();
  }

  function resetPomo() {
    pomo.running = false;
    pomo.endAt = 0;
    pomo.total = phaseMs(pomo.phase);
    pomo.remaining = pomo.total;
    pomo.setsInCycle = 0;
    renderPomo();
    announce('タイマーをリセットしました。');
  }

  function skipPomo() {
    var wasFocus = pomo.phase === 'focus';
    var next = wasFocus
      ? ((pomo.setsInCycle + 1) % cfg.longEvery === 0 ? 'long' : 'short')
      : 'focus';
    pomo.running = false;
    setPhase(next, false);
    announce('次の' + PHASES[next].label + 'に移りました。');
  }

  function completePomo() {
    var finished = pomo.phase;
    pomo.running = false;
    pomo.remaining = 0;
    renderPomo();
    playChime();

    if (finished === 'focus') {
      addFocusStats(cfg.focusMin);
      pomo.setsInCycle += 1;
      var next = (pomo.setsInCycle % cfg.longEvery === 0) ? 'long' : 'short';
      var label = next === 'long' ? '長い休憩' : '休憩';
      announce('集中が終わりました。' + (next === 'long' ? cfg.longMin : cfg.breakMin) + '分の' + label + 'です。');
      setPhase(next, cfg.auto);
    } else {
      announce('休憩が終わりました。集中を始めましょう。');
      setPhase('focus', cfg.auto);
    }
  }

  function renderPomo() {
    var p = PHASES[pomo.phase];
    el.phase.textContent = p.label;
    el.phase.className = 'phase-label ' + p.cls;
    el.time.textContent = fmtCountdown(pomo.remaining);
    var pct = pomo.total > 0 ? Math.min(100, Math.max(0, (pomo.total - pomo.remaining) / pomo.total * 100)) : 0;
    el.meterBar.style.width = pct.toFixed(2) + '%';
    el.meter.className = 'timer-meter ' + p.cls;
    el.totalLabel.textContent = fmtSpan(pomo.total);
    el.setLabel.textContent = pomo.phase === 'focus'
      ? (pomo.setsInCycle + 1) + 'セット目 / ' + cfg.longEvery + 'セット'
      : '休憩のあと、集中にもどります';
    el.toggle.textContent = pomo.running ? '一時停止' : (pomo.remaining < pomo.total ? '再開' : '開始');
    updateTitle();
  }

  /* ---------------------------------------------------------------- タイマー */
  var timerState = {
    total: 25 * 60000,
    remaining: 25 * 60000,
    endAt: 0,
    running: false
  };

  var tel = {
    time: $('#timer-time'),
    meterBar: $('#timer-meter span'),
    state: $('#timer-state'),
    total: $('#timer-total-label'),
    toggle: $('#timer-toggle'),
    min: $('#timer-min'),
    sec: $('#timer-sec')
  };

  function timerTotalFromInputs() {
    var m = clampInt(tel.min.value, 0, 180, 25);
    var s = clampInt(tel.sec.value, 0, 59, 0);
    timerState.total = m * 60000 + s * 1000;
    return timerState.total;
  }

  function syncTimerFromInputs() {
    if (timerState.running) return;
    timerTotalFromInputs();
    timerState.remaining = timerState.total;
    renderTimer();
  }

  function renderTimer() {
    tel.time.textContent = fmtCountdown(timerState.remaining);
    var pct = timerState.total > 0
      ? Math.min(100, Math.max(0, (timerState.total - timerState.remaining) / timerState.total * 100))
      : 0;
    tel.meterBar.style.width = pct.toFixed(2) + '%';
    tel.state.textContent = timerState.running ? '計測中' : (timerState.remaining < timerState.total ? '一時停止中' : '停止中');
    tel.total.textContent = fmtSpan(timerState.total);
    tel.toggle.textContent = timerState.running ? '一時停止' : (timerState.remaining < timerState.total ? '再開' : '開始');
    tel.toggle.disabled = !timerState.running && timerState.remaining <= 0;
    updateTitle();
  }

  function startTimer() {
    if (timerState.remaining <= 0) return;
    ensureAudio();
    timerState.endAt = Date.now() + timerState.remaining;
    timerState.running = true;
    renderTimer();
  }

  function pauseTimer() {
    if (!timerState.running) return;
    timerState.remaining = Math.max(0, timerState.endAt - Date.now());
    timerState.running = false;
    renderTimer();
  }

  function toggleTimer() {
    if (timerState.running) pauseTimer();
    else startTimer();
  }

  function resetTimer() {
    timerState.running = false;
    timerState.remaining = timerTotalFromInputs();
    renderTimer();
    announce('タイマーをリセットしました。');
  }

  function completeTimer() {
    timerState.running = false;
    timerState.remaining = 0;
    renderTimer();
    playChime();
    announce('時間になりました。');
    document.title = '終了！ ｜ まなびの道具箱';
    window.setTimeout(updateTitle, 6000);
  }

  /* ---------------------------------------------------------------- ストップウォッチ */
  var sw = {
    running: false,
    elapsed: 0,
    startAt: 0,
    laps: [],
    lastLap: 0
  };

  var sel = {
    time: $('#sw-time'),
    state: $('#sw-state'),
    toggle: $('#sw-toggle'),
    lap: $('#sw-lap'),
    reset: $('#sw-reset'),
    lapCount: $('#sw-lap-count'),
    lapList: $('#lap-list')
  };

  function currentElapsed() {
    return sw.running ? Date.now() - sw.startAt : sw.elapsed;
  }

  function fmtStopwatch(ms) {
    var totalCs = Math.floor(ms / 10);
    var cs = totalCs % 100;
    var totalSec = Math.floor(totalCs / 100);
    var s = totalSec % 60;
    var m = Math.floor(totalSec / 60) % 60;
    var h = Math.floor(totalSec / 3600);
    var head = h > 0
      ? h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0')
      : m + ':' + String(s).padStart(2, '0');
    return head + '.' + String(cs).padStart(2, '0');
  }

  function renderSw() {
    sel.time.textContent = fmtStopwatch(currentElapsed());
    sel.state.textContent = sw.running ? '計測中' : (sw.elapsed > 0 ? '一時停止中' : '停止中');
    sel.toggle.textContent = sw.running ? '一時停止' : (sw.elapsed > 0 ? '再開' : 'スタート');
    sel.lap.disabled = !sw.running && sw.elapsed === 0;
    sel.reset.disabled = !sw.running && sw.elapsed === 0;
    sel.lapCount.textContent = 'ラップ ' + sw.laps.length;
    updateTitle();
  }

  function startSw() {
    sw.startAt = Date.now() - sw.elapsed;
    sw.running = true;
    renderSw();
  }

  function pauseSw() {
    sw.elapsed = currentElapsed();
    sw.running = false;
    renderSw();
  }

  function toggleSw() {
    if (sw.running) pauseSw();
    else startSw();
  }

  function addLap() {
    var now = currentElapsed();
    if (now <= 0) return;
    sw.laps.push({ total: now, split: now - sw.lastLap });
    sw.lastLap = now;
    sel.lapList.innerHTML = sw.laps.slice().reverse().map(function (lap, idx) {
      var n = sw.laps.length - idx;
      return '<li><span>ラップ ' + n + '</span><span>' + fmtStopwatch(lap.split) +
        ' ／ ' + fmtStopwatch(lap.total) + '</span></li>';
    }).join('');
    renderSw();
  }

  function resetSw() {
    sw.running = false;
    sw.elapsed = 0;
    sw.startAt = 0;
    sw.laps = [];
    sw.lastLap = 0;
    sel.lapList.innerHTML = '';
    renderSw();
  }

  /* ---------------------------------------------------------------- タイトル */
  var activeTab = 'pomodoro';

  function updateTitle() {
    var text = '';
    if (activeTab === 'pomodoro') {
      if (pomo.running || pomo.remaining < pomo.total) {
        text = fmtCountdown(pomo.remaining) + ' ' + PHASES[pomo.phase].label + ' ｜ まなびの道具箱';
      }
    } else if (activeTab === 'timer') {
      if (timerState.running || timerState.remaining < timerState.total) {
        text = fmtCountdown(timerState.remaining) + ' タイマー ｜ まなびの道具箱';
      }
    } else {
      if (sw.running || sw.elapsed > 0) {
        text = fmtStopwatch(currentElapsed()) + ' ｜ まなびの道具箱';
      }
    }
    if (text) document.title = text;
    else document.title = BASE_TITLE;
  }

  /* ---------------------------------------------------------------- ループ */
  window.setInterval(function () {
    var dirty = false;

    if (pomo.running) {
      var left = pomo.endAt - Date.now();
      if (left <= 0) {
        completePomo();
      } else {
        pomo.remaining = left;
        renderPomo();
      }
      dirty = true;
    }

    if (timerState.running) {
      var left2 = timerState.endAt - Date.now();
      if (left2 <= 0) {
        completeTimer();
      } else {
        timerState.remaining = left2;
        renderTimer();
      }
      dirty = true;
    }

    if (sw.running) {
      renderSw();
      dirty = true;
    }

    if (!dirty) return;
  }, 80);

  /* ---------------------------------------------------------------- イベント */
  el.toggle.addEventListener('click', togglePomo);
  el.reset.addEventListener('click', resetPomo);
  el.skip.addEventListener('click', skipPomo);

  el.focus.addEventListener('change', function () {
    cfg.focusMin = clampInt(el.focus.value, 1, 180, 25);
    el.focus.value = cfg.focusMin;
    persist();
    if (!pomo.running && pomo.phase === 'focus') {
      pomo.total = phaseMs('focus');
      pomo.remaining = pomo.total;
    }
    renderPomo();
  });

  el.break.addEventListener('change', function () {
    cfg.breakMin = clampInt(el.break.value, 1, 60, 5);
    el.break.value = cfg.breakMin;
    persist();
    if (!pomo.running && pomo.phase === 'short') {
      pomo.total = phaseMs('short');
      pomo.remaining = pomo.total;
    }
    renderPomo();
  });

  el.long.addEventListener('change', function () {
    cfg.longMin = clampInt(el.long.value, 1, 120, 15);
    el.long.value = cfg.longMin;
    persist();
    if (!pomo.running && pomo.phase === 'long') {
      pomo.total = phaseMs('long');
      pomo.remaining = pomo.total;
    }
    renderPomo();
  });

  el.every.addEventListener('change', function () {
    cfg.longEvery = clampInt(el.every.value, 2, 12, 4);
    el.every.value = cfg.longEvery;
    persist();
    renderPomo();
  });

  el.auto.addEventListener('change', function () {
    cfg.auto = el.auto.checked;
    persist();
  });

  el.chime.addEventListener('change', function () {
    cfg.chime = el.chime.checked;
    persist();
    if (cfg.chime) {
      ensureAudio();
      playChime();
    }
  });

  tel.toggle.addEventListener('click', toggleTimer);
  $('#timer-reset').addEventListener('click', resetTimer);
  tel.min.addEventListener('input', syncTimerFromInputs);
  tel.sec.addEventListener('input', syncTimerFromInputs);
  tel.min.addEventListener('blur', function () {
    tel.min.value = clampInt(tel.min.value, 0, 180, 25);
    syncTimerFromInputs();
  });
  tel.sec.addEventListener('blur', function () {
    tel.sec.value = clampInt(tel.sec.value, 0, 59, 0);
    syncTimerFromInputs();
  });

  document.querySelectorAll('#timer-presets .chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var m = parseInt(chip.dataset.min, 10);
      tel.min.value = m;
      tel.sec.value = 0;
      timerState.running = false;
      timerState.remaining = timerTotalFromInputs();
      renderTimer();
    });
  });

  sel.toggle.addEventListener('click', toggleSw);
  sel.lap.addEventListener('click', addLap);
  sel.reset.addEventListener('click', resetSw);

  document.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.code !== 'Space') return;
    if (activeTab === 'pomodoro') {
      e.preventDefault();
      togglePomo();
    } else if (activeTab === 'timer') {
      e.preventDefault();
      toggleTimer();
    } else if (activeTab === 'stopwatch') {
      e.preventDefault();
      toggleSw();
    }
  });

  // タブ切り替え（動いているほうは止めてから切り替える）
  initTabs('.tab', '[data-panel]', function (name) {
    if (activeTab === 'pomodoro' && name !== 'pomodoro') pausePomo();
    if (activeTab === 'timer' && name !== 'timer') pauseTimer();
    if (activeTab === 'stopwatch' && name !== 'stopwatch') pauseSw();
    activeTab = name;
    updateTitle();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (pomo.running) {
      var left = pomo.endAt - Date.now();
      if (left <= 0) completePomo();
      else { pomo.remaining = left; renderPomo(); }
    }
    if (timerState.running) {
      var left2 = timerState.endAt - Date.now();
      if (left2 <= 0) completeTimer();
      else { timerState.remaining = left2; renderTimer(); }
    }
  });

  /* ---------------------------------------------------------------- 初期化 */
  el.focus.value = cfg.focusMin;
  el.break.value = cfg.breakMin;
  el.long.value = cfg.longMin;
  el.every.value = cfg.longEvery;
  el.auto.checked = !!cfg.auto;
  el.chime.checked = !!cfg.chime;

  pomo.total = pomo.remaining = cfg.focusMin * 60000;
  timerState.total = timerState.remaining = timerTotalFromInputs();

  renderPomo();
  renderTimer();
  renderSw();
  renderStats();
})();
