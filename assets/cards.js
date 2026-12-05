/* 暗記カード（フラッシュカード） */
(function () {
  'use strict';

  var STORE_KEY = 'study-tools:cards';

  var SAMPLE_DEFS = [
    {
      id: 'sample-eigo',
      name: '中学英単語（基本）',
      cards: [
        ['apple', 'りんご'],
        ['book', '本'],
        ['water', '水'],
        ['friend', '友達'],
        ['teacher', '先生'],
        ['school', '学校'],
        ['morning', '朝'],
        ['night', '夜'],
        ['happy', '幸せな、うれしい'],
        ['difficult', '難しい'],
        ['important', '大切な'],
        ['remember', '覚えている、思い出す'],
        ['question', '質問'],
        ['answer', '答え'],
        ['study', '勉強する'],
        ['travel', '旅行する'],
        ['weather', '天気'],
        ['family', '家族'],
        ['picture', '絵、写真'],
        ['beautiful', '美しい']
      ]
    },
    {
      id: 'sample-rika',
      name: '理科の基本用語',
      cards: [
        ['光合成', '植物が光のエネルギーを使って、水と二酸化炭素からデンプンと酸素をつくるはたらき'],
        ['呼吸', '酸素を使って養分を分解し、生きるためのエネルギーを取り出すはたらき'],
        ['蒸散', '植物の葉から、水が水蒸気として出ていくこと'],
        ['細胞', '生物のからだをつくっている、いちばん小さな単位'],
        ['電流', '電気の流れ。単位はアンペア（A）'],
        ['電圧', '電流を流そうとするはたらき。単位はボルト（V）'],
        ['抵抗', '電流の流れにくさ。単位はオーム（Ω）'],
        ['質量', '物体そのものの量。場所が変わっても変わらない'],
        ['重さ', '物体にはたらく重力の大きさ。月では約6分の1になる'],
        ['密度', '物の質量を体積で割った値。単位は g/cm³'],
        ['溶解度', '水100gに溶ける物質の最大の質量'],
        ['反射', '光が鏡などにあたってはね返ること'],
        ['屈折', '光が水やガラスに入るときに折れ曲がること'],
        ['火山灰', '火山の噴火でふき出された、細かい岩石の粒']
      ]
    },
    {
      id: 'sample-rekishi',
      name: '歴史の重要語句',
      cards: [
        ['710年', '平城京に都が移された年'],
        ['794年', '平安京に都が移された年'],
        ['1192年', '源頼朝が征夷大将軍になった年（鎌倉幕府の成立とされる）'],
        ['1600年', '関ヶ原の戦い'],
        ['1603年', '徳川家康が江戸幕府を開いた年'],
        ['1639年', 'ポルトガル船の来航を禁止し、鎖国が完成した年'],
        ['1854年', '日米和親条約を結び、開国した年'],
        ['1868年', '明治維新（明治元年）'],
        ['1889年', '大日本帝国憲法が発布された年'],
        ['1945年', '第二次世界大戦が終わった年'],
        ['聖徳太子', '十七条の憲法や遣隋使で知られる人物'],
        ['参勤交代', '江戸幕府が大名を江戸と領地に1年おきに住まわせた制度']
      ]
    },
    {
      id: 'sample-kotowaza',
      name: 'ことわざ',
      cards: [
        ['猿も木から落ちる', 'その道の名人でも、ときには失敗することがある'],
        ['石の上にも三年', '辛抱強く続ければ、いつか成功する'],
        ['急がば回れ', '急ぐときこそ、安全で確実な方法を選ぶのがよい'],
        ['七転び八起き', '何度失敗しても、くじけずに立ち上がること'],
        ['二兎を追う者は一兎をも得ず', '同時に二つのことを求めると、どちらも手に入らない'],
        ['情けは人のためならず', '人への親切は、めぐりめぐって自分のためになる'],
        ['花より団子', '風流よりも、実際の利益や食べ物を選ぶこと'],
        ['馬の耳に念仏', '人に意見されても、まったく聞き入れないこと'],
        ['百聞は一見にしかず', '何度も聞くより、一度自分の目で見るほうがよく分かる'],
        ['覆水盆に返らず', '一度してしまったことは、元に戻せない']
      ]
    }
  ];

  function makeId(prefix) {
    return (prefix || 'deck') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function sampleDecks() {
    return SAMPLE_DEFS.map(function (def) {
      return {
        id: def.id,
        name: def.name,
        cards: def.cards.map(function (pair) {
          return { front: pair[0], back: pair[1] };
        })
      };
    });
  }

  function defaultState() {
    var decks = sampleDecks();
    return { decks: decks, currentDeckId: decks[0].id, shuffle: false };
  }

  function normalizeState(raw) {
    if (!raw || !Array.isArray(raw.decks)) return null;
    var decks = raw.decks.filter(function (d) {
      return d && typeof d.id === 'string' && Array.isArray(d.cards);
    }).map(function (d) {
      return {
        id: d.id,
        name: typeof d.name === 'string' && d.name ? d.name : 'デッキ',
        cards: d.cards.filter(function (c) {
          return c && typeof c.front === 'string' && typeof c.back === 'string';
        }).map(function (c) { return { front: c.front, back: c.back }; })
      };
    });
    if (!decks.length) return null;
    return {
      decks: decks,
      currentDeckId: decks.some(function (d) { return d.id === raw.currentDeckId; })
        ? raw.currentDeckId : decks[0].id,
      shuffle: !!raw.shuffle
    };
  }

  var state = normalizeState(ST.load(STORE_KEY, null)) || defaultState();

  var session = {
    queue: [],
    pos: 0,
    known: [],
    again: [],
    finished: false,
    flipped: false
  };

  var els = {
    select: document.getElementById('deck-select'),
    shuffle: document.getElementById('shuffle'),
    counter: document.getElementById('card-counter'),
    knownCounter: document.getElementById('known-counter'),
    bar: document.getElementById('deck-bar'),
    flashcard: document.getElementById('flashcard'),
    front: document.getElementById('card-front'),
    back: document.getElementById('card-back'),
    cardArea: document.getElementById('card-area'),
    finish: document.getElementById('finish'),
    finishTitle: document.getElementById('finish-title'),
    finishText: document.getElementById('finish-text'),
    reviewAgain: document.getElementById('review-again'),
    again: document.getElementById('again'),
    known: document.getElementById('known'),
    flip: document.getElementById('flip'),
    deckList: document.getElementById('deck-list'),
    editCount: document.getElementById('edit-count'),
    editDeckName: document.getElementById('edit-deck-name'),
    rows: document.getElementById('card-rows'),
    newFront: document.getElementById('new-front'),
    newBack: document.getElementById('new-back'),
    bulk: document.getElementById('bulk'),
    deckName: document.getElementById('deck-name')
  };

  function save() {
    if (!ST.save(STORE_KEY, state)) {
      ST.toast('この環境では保存できませんでした');
    }
  }

  function currentDeck() {
    var found = state.decks.filter(function (d) { return d.id === state.currentDeckId; })[0];
    return found || state.decks[0];
  }

  function shuffleArray(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function startSession(indices) {
    var deck = currentDeck();
    var list = indices && indices.length ? indices.slice() : deck.cards.map(function (_, i) { return i; });
    if (!(indices && indices.length) && state.shuffle) list = shuffleArray(list);
    session = {
      queue: list,
      pos: 0,
      known: [],
      again: [],
      finished: list.length === 0,
      flipped: false
    };
    renderSession();
  }

  function renderSession() {
    var deck = currentDeck();
    var total = session.queue.length;

    els.counter.textContent = total
      ? Math.min(session.pos + 1, total) + ' / ' + total
      : '0 / 0';
    els.knownCounter.textContent = '覚えた ' + session.known.length + ' ／ もう一回 ' + session.again.length;
    els.bar.style.width = total ? Math.min(100, session.pos / total * 100) + '%' : '0%';

    var hasCard = total > 0 && !session.finished;
    els.cardArea.hidden = !hasCard;
    els.finish.hidden = !session.finished || total === 0;
    els.flashcard.hidden = total > 0 && session.finished;
    els.flashcard.setAttribute('aria-disabled', hasCard ? 'false' : 'true');

    if (total === 0) {
      els.front.textContent = 'このデッキにはまだカードがありません。';
      els.back.textContent = '';
      els.counter.textContent = '0 / 0';
      return;
    }

    if (session.finished) {
      els.counter.textContent = total + ' / ' + total;
      els.bar.style.width = '100%';
      els.finishTitle.textContent = '1周おわりました';
      els.finishText.textContent = '覚えた ' + session.known.length + '枚 ／ もう一回 ' + session.again.length + '枚。';
      els.reviewAgain.hidden = session.again.length === 0;
      return;
    }

    var card = deck.cards[session.queue[session.pos]];
    els.front.textContent = card ? card.front : '';
    els.back.textContent = card ? card.back : '';
    els.flashcard.classList.toggle('is-flipped', session.flipped);
    syncFaceA11y();
  }

  function renderDecks() {
    els.select.innerHTML = state.decks.map(function (d) {
      return '<option value="' + ST.escapeHtml(d.id) + '"' + (d.id === state.currentDeckId ? ' selected' : '') + '>' +
        ST.escapeHtml(d.name) + '｜' + d.cards.length + '枚</option>';
    }).join('');

    els.deckList.innerHTML = state.decks.map(function (d) {
      return '<li' + (d.id === state.currentDeckId ? ' class="is-current"' : '') + '>' +
        '<button class="deck-name" type="button" data-deck="' + ST.escapeHtml(d.id) + '">' + ST.escapeHtml(d.name) + '</button>' +
        '<span class="count">' + d.cards.length + '枚</span></li>';
    }).join('');

    els.shuffle.checked = !!state.shuffle;
    renderEdit();
  }

  function renderEdit() {
    var deck = currentDeck();
    els.editCount.textContent = deck.cards.length;
    els.editDeckName.textContent = deck.name;
    els.deckName.value = deck.name;

    if (!deck.cards.length) {
      els.rows.innerHTML = '<tr><td colspan="3" style="color:var(--ink-faint); font-size:12.5px;">カードがありません。下の欄から追加できます。</td></tr>';
      return;
    }

    els.rows.innerHTML = deck.cards.map(function (c, i) {
      return '<tr><td>' + ST.escapeHtml(c.front) + '</td><td>' + ST.escapeHtml(c.back) + '</td>' +
        '<td><button class="del" type="button" data-del="' + i + '" aria-label="' + ST.escapeHtml(c.front) + 'を削除" title="削除">×</button></td></tr>';
    }).join('');
  }

  function renderAll() {
    renderDecks();
    renderSession();
  }

  /* ------------------------------------------------------------ 操作 */
  function syncFaceA11y() {
    var front = els.flashcard.querySelector('.card-face.front');
    var back = els.flashcard.querySelector('.card-face.back');
    if (front) front.setAttribute('aria-hidden', session.flipped ? 'true' : 'false');
    if (back) back.setAttribute('aria-hidden', session.flipped ? 'false' : 'true');
  }

  function flip() {
    if (session.finished || !session.queue.length) return;
    session.flipped = !session.flipped;
    els.flashcard.classList.toggle('is-flipped', session.flipped);
    syncFaceA11y();
  }

  function sortCard(isKnown) {
    if (session.finished || !session.queue.length) return;
    var idx = session.queue[session.pos];
    (isKnown ? session.known : session.again).push(idx);
    session.pos += 1;
    session.flipped = false;
    if (session.pos >= session.queue.length) {
      session.finished = true;
      ST.toast('1周おわりました');
    }
    renderSession();
    // キーボードで続けてめくれるように、次のカードへフォーカスを移す
    if (!session.finished) {
      try { els.flashcard.focus({ preventScroll: true }); } catch (e) { els.flashcard.focus(); }
    }
  }

  function selectDeck(id) {
    if (!state.decks.some(function (d) { return d.id === id; })) return;
    state.currentDeckId = id;
    save();
    renderDecks();
    startSession();
  }

  els.select.addEventListener('change', function () {
    selectDeck(els.select.value);
  });

  els.deckList.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-deck]');
    if (!btn) return;
    selectDeck(btn.dataset.deck);
  });

  els.shuffle.addEventListener('change', function () {
    state.shuffle = els.shuffle.checked;
    save();
    startSession();
  });

  els.flashcard.addEventListener('click', flip);
  els.flashcard.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      flip();
    }
  });

  els.flip.addEventListener('click', flip);
  els.known.addEventListener('click', function () { sortCard(true); });
  els.again.addEventListener('click', function () { sortCard(false); });
  document.getElementById('restart').addEventListener('click', function () { startSession(); });
  document.getElementById('start-over').addEventListener('click', function () { startSession(); });

  els.reviewAgain.addEventListener('click', function () {
    var again = session.again.slice();
    if (!again.length) return;
    startSession(again);
  });

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, button, a')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Space') {
      e.preventDefault();
      flip();
    } else if (e.code === 'KeyA') {
      e.preventDefault();
      sortCard(false);
    } else if (e.code === 'KeyD') {
      e.preventDefault();
      sortCard(true);
    }
  });

  /* ------------------------------------------------------------ 編集 */
  function restartKeepingStructure() {
    save();
    renderDecks();
    startSession();
  }

  document.getElementById('add-card').addEventListener('click', function () {
    var front = els.newFront.value.trim();
    var back = els.newBack.value.trim();
    if (!front || !back) {
      ST.toast('表と裏の両方を入力してください');
      els.newFront.focus();
      return;
    }
    var deck = currentDeck();
    deck.cards.push({ front: front, back: back });
    els.newFront.value = '';
    els.newBack.value = '';
    restartKeepingStructure();
    ST.toast('カードを追加しました');
    els.newFront.focus();
  });

  document.getElementById('bulk-add').addEventListener('click', function () {
    var text = els.bulk.value;
    if (!text.trim()) {
      ST.toast('登録する行を入力してください');
      return;
    }
    var deck = currentDeck();
    var added = 0;
    text.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var parts = line.split(/\t|,|、/);
      if (parts.length < 2) return;
      var front = parts[0].trim();
      var back = parts.slice(1).join(' ').trim();
      if (!front || !back) return;
      deck.cards.push({ front: front, back: back });
      added += 1;
    });
    if (!added) {
      ST.toast('「表,裏」の形で1行に1枚ずつ入力してください');
      return;
    }
    els.bulk.value = '';
    restartKeepingStructure();
    ST.toast(added + '枚のカードを追加しました');
  });

  els.rows.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-del]');
    if (!btn) return;
    var i = parseInt(btn.dataset.del, 10);
    var deck = currentDeck();
    if (isNaN(i) || !deck.cards[i]) return;
    deck.cards.splice(i, 1);
    restartKeepingStructure();
  });

  document.getElementById('rename-deck').addEventListener('click', function () {
    var name = els.deckName.value.trim();
    if (!name) {
      ST.toast('デッキ名を入力してください');
      return;
    }
    currentDeck().name = name;
    save();
    renderDecks();
    ST.toast('デッキ名を変更しました');
  });

  document.getElementById('new-deck').addEventListener('click', function () {
    var name = window.prompt('新しいデッキの名前', 'あたらしいデッキ');
    if (name === null) return;
    name = name.trim() || 'あたらしいデッキ';
    var deck = { id: makeId(), name: name, cards: [] };
    state.decks.push(deck);
    state.currentDeckId = deck.id;
    save();
    renderAll();
    startSession();
    els.newFront.focus();
  });

  document.getElementById('delete-deck').addEventListener('click', function () {
    var deck = currentDeck();
    var ok = window.confirm('デッキ「' + deck.name + '」とカード' + deck.cards.length + '枚を削除します。元に戻せません。');
    if (!ok) return;
    state.decks = state.decks.filter(function (d) { return d.id !== deck.id; });
    if (!state.decks.length) {
      var fresh = { id: makeId(), name: 'あたらしいデッキ', cards: [] };
      state.decks.push(fresh);
    }
    state.currentDeckId = state.decks[0].id;
    save();
    renderAll();
    startSession();
  });

  document.getElementById('reset-samples').addEventListener('click', function () {
    var ok = window.confirm('いまのデッキをすべて消して、最初のサンプル4デッキに戻します。自作のカードは失われます。よろしいですか？');
    if (!ok) return;
    state = defaultState();
    save();
    renderAll();
    startSession();
    ST.toast('サンプルを戻しました');
  });

  /* ------------------------------------------------------------ 初期化 */
  renderAll();
  startSession();
})();
