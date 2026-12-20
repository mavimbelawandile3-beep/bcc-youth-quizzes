/* Bethel Christian Centre Youth Quizzes: app logic.
 * Everything a person does (scores, history) is stored only on their own phone (localStorage). */
(function () {
  'use strict';
  var APP_NAME = 'Bethel Christian Centre Youth Quizzes';
  var LEVELS = { easy: 'Easy', medium: 'Intermediate', hard: 'Difficult' };
  var TYPE_LABEL = { blank: 'Fill in the blank', name: 'Names', phrase: 'Which passage?', notIn: 'Odd one out',
    verseNo: 'Which verse?', start: 'Verse opening', finish: 'Complete the verse' };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var VERSES = [
    '"Thy word is a lamp unto my feet, and a light unto my path." (Psalm 119:105)',
    '"Study to shew thyself approved unto God." (2 Timothy 2:15)',
    '"Thy word have I hid in mine heart, that I might not sin against thee." (Psalm 119:11)',
    '"Remember now thy Creator in the days of thy youth." (Ecclesiastes 12:1)',
    '"Let no man despise thy youth; but be thou an example of the believers." (1 Timothy 4:12)',
    '"Man shall not live by bread alone, but by every word that proceedeth out of the mouth of God." (Matthew 4:4)',
    '"All scripture is given by inspiration of God, and is profitable for doctrine." (2 Timothy 3:16)'
  ];
  var STORE_KEY = 'bcc-youth-quizzes-v1';

  // ---------- state ----------
  var store = load();
  var meta = null, engine = null, bookCache = {};
  var quiz = null; // {b, c, level, version, questions, answers, idx}
  var testament = 'OT', deferredInstall = null;

  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { s = {}; }
    s.settings = s.settings || { version: 'KJV', level: 'easy', goal: 8 };
    s.history = s.history || [];
    s.done = s.done || {};
    return s;
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {} }

  // ---------- utils ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function monthKey(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function dayKey(d) { d = d || new Date(); return monthKey(d) + '-' + ('0' + d.getDate()).slice(-2); }
  function monthName(key) { var p = key.split('-'); return MONTHS[+p[1] - 1] + ' ' + p[0]; }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2400);
  }
  function show(name) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    $('screen-' + name).classList.add('active');
    window.scrollTo(0, 0);
    if (name === 'home') renderHome();
  }
  function modal(html, actions) {
    $('modal-body').innerHTML = html;
    var box = $('modal-actions'); box.innerHTML = '';
    (actions || [{ label: 'Close' }]).forEach(function (a) {
      var b = document.createElement('button');
      b.className = 'btn ' + (a.cls || 'primary'); b.textContent = a.label;
      b.onclick = function () { $('modal').hidden = true; if (a.fn) a.fn(); };
      box.appendChild(b);
    });
    $('modal').hidden = false;
  }
  function chipText() { return store.settings.version + ' · ' + LEVELS[store.settings.level]; }

  function getBook(b) {
    if (bookCache[b]) return Promise.resolve(bookCache[b]);
    return fetch('data/books/' + (b + 1) + '.json').then(function (r) {
      if (!r.ok) throw new Error('load'); return r.json();
    }).then(function (d) { bookCache[b] = d; return d; });
  }

  // ---------- statistics (private, on this phone only) ----------
  function monthStats(key) {
    var h = store.history.filter(function (x) { return x.d.slice(0, 7) === key; });
    var days = {}; var sum = 0, best = 0;
    h.forEach(function (x) { days[x.d] = 1; sum += x.s / x.n; best = Math.max(best, x.s); });
    var now = new Date();
    var isNow = key === monthKey(now);
    var p = key.split('-');
    var daysInMonth = new Date(+p[0], +p[1], 0).getDate();
    var elapsed = isNow ? now.getDate() : daysInMonth;
    var active = Object.keys(days).length;
    return {
      quizzes: h.length, activeDays: active, elapsed: elapsed,
      usage: elapsed ? Math.round(active / elapsed * 100) : 0,
      avg: h.length ? Math.round(sum / h.length * 100) : 0, best: best,
      perfect: h.filter(function (x) { return x.s === x.n; }).length,
      chapters: Object.keys(h.reduce(function (a, x) { a[x.b + '-' + x.c] = 1; return a; }, {})).length
    };
  }
  function streak() {
    var days = {}; store.history.forEach(function (x) { days[x.d] = 1; });
    var d = new Date(), n = 0;
    if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function encouragement(st) {
    if (st.quizzes === 0) return 'Start your first quiz this month. Every chapter is a step closer to God\'s Word!';
    if (st.quizzes >= store.settings.goal) return 'You reached your monthly goal. Well done, faithful servant! Keep going.';
    var left = store.settings.goal - st.quizzes;
    return 'Only ' + left + ' more quiz' + (left === 1 ? '' : 'zes') + ' to reach your goal of ' + store.settings.goal + ' this month. You can do it!';
  }

  // ---------- home ----------
  function renderHome() {
    document.querySelectorAll('.segmented').forEach(function (seg) {
      var key = seg.getAttribute('data-setting');
      seg.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-value') === store.settings[key]); });
    });
    var st = monthStats(monthKey());
    var goal = store.settings.goal;
    var pct = Math.min(1, st.quizzes / goal);
    var C = 2 * Math.PI * 30;
    $('month-card').innerHTML =
      '<div class="ring"><svg width="72" height="72"><circle cx="36" cy="36" r="30" fill="none" stroke="#e3e6f0" stroke-width="8"/>' +
      '<circle cx="36" cy="36" r="30" fill="none" stroke="#e0a526" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + C +
      '" stroke-dashoffset="' + (C * (1 - pct)) + '"/></svg><span>' + st.quizzes + '/' + goal + '</span></div>' +
      '<div><h3>' + MONTHS[new Date().getMonth()] + ': ' + st.quizzes + ' quiz' + (st.quizzes === 1 ? '' : 'zes') + '</h3>' +
      '<p>Used on ' + st.activeDays + ' of ' + st.elapsed + ' days (' + st.usage + '%)' + (streak() > 1 ? ' · 🔥 ' + streak() + '-day streak' : '') + '</p>' +
      '<p>' + esc(encouragement(st)) + '</p></div>';
    var last = store.last;
    var cont = $('btn-continue');
    if (last && meta) {
      var nb = last.b, nc = last.c + 1;
      if (nc > meta.books[nb].chapters) { nb = (nb + 1) % 66; nc = 1; }
      cont.hidden = false;
      cont.textContent = '▶ Continue: ' + meta.books[nb].name + ' ' + nc;
      cont.onclick = function () { startQuiz(nb, nc); };
    } else cont.hidden = true;
  }

  // ---------- books & chapters ----------
  function renderBooks() {
    $('books-chip').textContent = chipText();
    var q = $('book-search').value.trim().toLowerCase();
    document.querySelectorAll('#testament-tabs button').forEach(function (b) { b.classList.toggle('active', !q && b.getAttribute('data-t') === testament); });
    var grid = $('book-grid'); grid.innerHTML = '';
    meta.books.forEach(function (bk, i) {
      if (q ? bk.name.toLowerCase().indexOf(q) < 0 : bk.t !== testament) return;
      var doneCount = 0;
      for (var c = 1; c <= bk.chapters; c++) if (store.done[i + '-' + c]) doneCount++;
      var b = document.createElement('button');
      b.innerHTML = esc(bk.name) + '<small>' + bk.chapters + ' chapter' + (bk.chapters > 1 ? 's' : '') + (doneCount ? ' · ✓ ' + doneCount : '') + '</small>';
      b.onclick = function () { openChapters(i); };
      grid.appendChild(b);
    });
    if (!grid.children.length) grid.innerHTML = '<p class="hint">No book found.</p>';
  }
  function openChapters(b) {
    var bk = meta.books[b];
    $('chapters-title').textContent = bk.name;
    $('chapters-chip').textContent = chipText();
    var grid = $('chapter-grid'); grid.innerHTML = '';
    for (var c = 1; c <= bk.chapters; c++) (function (c) {
      var btn = document.createElement('button');
      btn.textContent = c;
      if (store.done[b + '-' + c]) btn.classList.add('done');
      btn.onclick = function () { startQuiz(b, c); };
      grid.appendChild(btn);
    })(c);
    show('chapters');
  }

  // ---------- quiz ----------
  function startQuiz(b, c) {
    var level = store.settings.level, version = store.settings.version;
    var extraIdx = b === 65 ? 64 : b + 1;
    Promise.all([getBook(b), getBook(extraIdx)]).then(function (r) {
      var qs = engine.generate({ bookIdx: b, chapter: c, book: r[0], extra: r[1], level: level, version: version });
      quiz = { b: b, c: c, level: level, version: version, questions: qs, answers: qs.map(function () { return -1; }), idx: 0 };
      $('quiz-title').textContent = meta.books[b].name + ' ' + c;
      $('quiz-chip').textContent = version + ' · ' + LEVELS[level];
      show('quiz');
      renderQuestion();
    }).catch(function () {
      toast('Could not load this book. Check your internet connection and try again.');
    });
  }
  function renderQuestion() {
    var q = quiz.questions[quiz.idx], n = quiz.questions.length;
    var answered = quiz.answers.filter(function (a) { return a >= 0; }).length;
    $('quiz-count').textContent = 'Question ' + (quiz.idx + 1) + ' of ' + n;
    $('quiz-answered').textContent = answered + ' answered';
    $('quiz-bar').style.width = (answered / n * 100) + '%';
    var html = '<div class="q-type"><span class="dot ' + quiz.level + '"></span>' + esc(TYPE_LABEL[q.type] || 'Question') + '</div>' +
      '<p class="q-prompt">' + esc(q.prompt) + '</p>' +
      (q.quote ? '<blockquote>' + esc(q.quote).replace(/_____/g, '<b>_____</b>') + '</blockquote>' : '') +
      '<div class="options">';
    q.options.forEach(function (o, i) {
      html += '<button class="option' + (quiz.answers[quiz.idx] === i ? ' sel' : '') + '" data-i="' + i + '"><span class="letter">' +
        'ABCD'[i] + '</span><span>' + esc(o) + '</span></button>';
    });
    $('question-card').innerHTML = html + '</div>';
    $('question-card').querySelectorAll('.option').forEach(function (btn) {
      btn.onclick = function () {
        quiz.answers[quiz.idx] = +btn.getAttribute('data-i');
        renderQuestion();
      };
    });
    var dots = $('quiz-dots'); dots.innerHTML = '';
    quiz.questions.forEach(function (_, i) {
      var d = document.createElement('button');
      d.textContent = i + 1;
      if (quiz.answers[i] >= 0) d.classList.add('ans');
      if (i === quiz.idx) d.classList.add('cur');
      d.setAttribute('aria-label', 'Go to question ' + (i + 1));
      d.onclick = function () { quiz.idx = i; renderQuestion(); };
      dots.appendChild(d);
    });
    $('btn-prev').disabled = quiz.idx === 0;
    $('btn-prev').style.visibility = quiz.idx === 0 ? 'hidden' : 'visible';
    var lastQ = quiz.idx === n - 1;
    var nb = $('btn-next');
    nb.textContent = lastQ ? '✅ Submit answers' : 'Next →';
    nb.className = 'btn ' + (lastQ ? 'secondary' : 'primary');
  }
  function next() {
    if (quiz.idx < quiz.questions.length - 1) { quiz.idx++; renderQuestion(); window.scrollTo(0, 0); return; }
    var missing = quiz.answers.filter(function (a) { return a < 0; }).length;
    if (missing) {
      modal('<h3>Submit now?</h3><p>You have not answered ' + missing + ' question' + (missing > 1 ? 's' : '') +
        '. Unanswered questions count as wrong.</p>', [
        { label: 'Go back', cls: 'ghost', fn: function () { quiz.idx = quiz.answers.indexOf(-1); renderQuestion(); } },
        { label: 'Submit', fn: submit }
      ]);
    } else submit();
  }
  function submit() {
    var score = 0;
    quiz.questions.forEach(function (q, i) { if (quiz.answers[i] === q.answer) score++; });
    var n = quiz.questions.length;
    store.history.push({ d: dayKey(), b: quiz.b, c: quiz.c, l: quiz.level, v: quiz.version, s: score, n: n });
    if (store.history.length > 3000) store.history = store.history.slice(-3000);
    var k = quiz.b + '-' + quiz.c;
    store.done[k] = Math.max(store.done[k] || 0, score);
    store.last = { b: quiz.b, c: quiz.c };
    save();
    renderResults(score, n);
    show('results');
  }
  function renderResults(score, n) {
    var pct = Math.round(score / n * 100);
    var msg = pct === 100 ? 'Perfect score! Excellent! 🎉' : pct >= 80 ? 'Great work! 🙌' : pct >= 60 ? 'Good effort! Keep studying. 👍' :
      pct >= 40 ? 'Not bad. Read the chapter and try again! 📖' : 'Keep going. Read the chapter, then try again! 💪';
    var stars = pct >= 90 ? 3 : pct >= 60 ? 2 : pct >= 30 ? 1 : 0;
    var st = monthStats(monthKey());
    $('score-card').innerHTML = '<div class="stars">' + '★★★'.slice(0, stars) + '<span style="color:#e3e6f0">' + '★★★'.slice(0, 3 - stars) + '</span></div>' +
      '<p class="score-big">' + score + '/' + n + '</p><div class="score-pct">' + pct + '% · ' + esc(meta.books[quiz.b].name + ' ' + quiz.c) +
      ' · ' + quiz.version + ' · ' + LEVELS[quiz.level] + '</div>' +
      '<p class="score-msg">' + msg + '</p>' +
      '<p class="hint" style="text-align:center">Quiz ' + st.quizzes + ' this month · 🔒 only you can see this score</p>' +
      '<p class="score-verse">' + esc(VERSES[Math.floor(Math.random() * VERSES.length)]) + '</p>';
    var html = '';
    quiz.questions.forEach(function (q, i) {
      var a = quiz.answers[i], ok = a === q.answer;
      html += '<div class="review-item' + (ok ? '' : ' wrong') + '"><h4>' + (ok ? '✅ ' : '❌ ') + (i + 1) + '. ' + esc(q.prompt) + '</h4>' +
        (q.quote ? '<div class="quote">' + esc(q.quote) + '</div>' : '') +
        (ok ? '' : '<div class="ans yours">Your answer: ' + (a >= 0 ? esc(q.options[a]) : '<i>not answered</i>') + '</div>') +
        '<div class="ans correct">✔ Correct answer: <b>' + esc(q.options[q.answer]) + '</b></div>' +
        (q.verse ? '<div class="src">' + esc(q.ref) + (q.type === 'notIn' ? ': ' : ' — ') + esc(q.verse) + '</div>' : '') + '</div>';
    });
    $('review').innerHTML = html;
  }
  function readChapter() {
    var url = 'https://www.biblegateway.com/passage/?search=' + encodeURIComponent(meta.books[quiz.b].name + ' ' + quiz.c) + '&version=' + quiz.version;
    window.open(url, '_blank', 'noopener');
  }

  // ---------- progress ----------
  function renderProgress() {
    var key = monthKey(), st = monthStats(key);
    var months = [];
    var d = new Date(); d.setDate(1);
    for (var i = 5; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); months.push(monthKey(x)); }
    var counts = months.map(function (m) { return monthStats(m).quizzes; });
    var max = Math.max.apply(null, counts.concat([1]));
    var levels = { easy: [0, 0], medium: [0, 0], hard: [0, 0] };
    store.history.forEach(function (h) { if (levels[h.l]) { levels[h.l][0]++; levels[h.l][1] += h.s / h.n; } });
    var html = '<div class="card"><h3 style="margin:0 0 4px">' + MONTHS[new Date().getMonth()] + ' usage</h3>' +
      '<p class="hint">You used the app on <b>' + st.activeDays + '</b> of ' + st.elapsed + ' days this month: a usage rate of <b>' + st.usage + '%</b>.</p>' +
      '<p class="hint">' + esc(encouragement(st)) + '</p></div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + st.quizzes + '</b><span>Quizzes this month</span></div>' +
      '<div class="stat"><b>' + st.avg + '%</b><span>Average score this month</span></div>' +
      '<div class="stat"><b>' + streak() + '</b><span>Day streak 🔥</span></div>' +
      '<div class="stat"><b>' + st.perfect + '</b><span>Perfect scores this month</span></div>' +
      '<div class="stat"><b>' + Object.keys(store.done).length + '</b><span>Chapters done (all time)</span></div>' +
      '<div class="stat"><b>' + store.history.length + '</b><span>Quizzes (all time)</span></div></div>' +
      '<div class="card"><h3 style="margin:0">Monthly goal</h3><p class="hint">How many quizzes do you want to do each month?</p>' +
      '<div class="goal-row"><button id="goal-minus">−</button><b id="goal-val">' + store.settings.goal + '</b><button id="goal-plus">+</button><span class="hint">quizzes a month</span></div></div>' +
      '<div class="card"><h3 style="margin:0">Quizzes per month</h3><div class="bars">' +
      months.map(function (m, i) {
        return '<div class="b' + (m === key ? ' now' : '') + '"><em>' + counts[i] + '</em><i style="height:' + (counts[i] / max * 100) + '%"></i>' + MONTHS[+m.slice(5) - 1].slice(0, 3) + '</div>';
      }).join('') + '</div></div>' +
      '<div class="card"><h3 style="margin:0 0 6px">By level (all time)</h3>' +
      Object.keys(levels).map(function (l) {
        var v = levels[l];
        return '<div class="list-item"><span><span class="dot ' + l + '"></span> ' + LEVELS[l] + '<small>' + v[0] + ' quiz' + (v[0] === 1 ? '' : 'zes') + '</small></span><span class="pill">' +
          (v[0] ? Math.round(v[1] / v[0] * 100) + '%' : '–') + '</span></div>';
      }).join('') + '</div>' +
      '<div class="card"><h3 style="margin:0 0 6px">Recent quizzes</h3>' +
      (store.history.length ? store.history.slice(-10).reverse().map(function (h) {
        return '<div class="list-item"><span>' + esc(meta.books[h.b].name + ' ' + h.c) + '<small>' + h.d + ' · ' + h.v + ' · ' + LEVELS[h.l] + '</small></span><span class="pill">' + h.s + '/' + h.n + '</span></div>';
      }).join('') : '<p class="hint">No quizzes yet. Choose a book to begin!</p>') + '</div>' +
      '<div class="card"><h3 style="margin:0 0 6px">Monthly reminder</h3><p class="hint">Get a notification with your monthly usage summary when you open the app in a new month.</p>' +
      '<button class="btn ghost" id="btn-notify">' + (window.Notification && Notification.permission === 'granted' ? '🔔 Reminders are on' : '🔔 Turn on reminders') + '</button></div>' +
      '<p class="footnote">🔒 This information is saved only on this phone. The church and other users cannot see it.</p>' +
      '<button class="btn ghost danger" id="btn-reset">Delete my scores and history</button>';
    $('progress-content').innerHTML = html;
    $('goal-minus').onclick = function () { store.settings.goal = Math.max(1, store.settings.goal - 1); save(); $('goal-val').textContent = store.settings.goal; };
    $('goal-plus').onclick = function () { store.settings.goal = Math.min(60, store.settings.goal + 1); save(); $('goal-val').textContent = store.settings.goal; };
    $('btn-notify').onclick = enableNotifications;
    $('btn-reset').onclick = function () {
      modal('<h3>Delete everything?</h3><p>This removes all your scores, history and progress from this phone. It cannot be undone.</p>', [
        { label: 'Cancel', cls: 'ghost' },
        { label: 'Delete', fn: function () { store.history = []; store.done = {}; store.last = null; save(); renderProgress(); toast('Your history was deleted.'); } }
      ]);
    };
  }
  function enableNotifications() {
    if (!('Notification' in window)) {
      toast('Notifications are not supported here. On iPhone, install the app to your Home Screen first.');
      return;
    }
    Notification.requestPermission().then(function (p) {
      toast(p === 'granted' ? 'Monthly reminders are on 🔔' : 'Reminders were not allowed.');
      renderProgress();
    });
  }
  function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (reg) { reg.showNotification(title, { body: body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }); })
        .catch(function () {});
    }
  }

  // ---------- monthly usage report ----------
  function monthlyReport() {
    var now = monthKey();
    if (!store.lastReport) { store.lastReport = now; save(); return; }
    if (store.lastReport === now) return;
    var d = new Date(); var prev = monthKey(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    store.lastReport = now; save();
    var st = monthStats(prev);
    var body = st.quizzes
      ? 'You did ' + st.quizzes + ' quiz' + (st.quizzes === 1 ? '' : 'zes') + ' on ' + st.activeDays + ' days (usage rate ' + st.usage + '%), with an average score of ' + st.avg + '%.'
      : 'You did not do any quizzes last month. A new month is a fresh start. Try one chapter today!';
    notify('Your ' + monthName(prev) + ' Bible quiz report', body);
    modal('<h3>📅 Your ' + monthName(prev) + ' report</h3><p>' + esc(body) + '</p>' +
      (st.quizzes ? '<p>Chapters covered: <b>' + st.chapters + '</b> · Perfect scores: <b>' + st.perfect + '</b></p>' : '') +
      '<p>This month\'s goal: <b>' + store.settings.goal + ' quizzes</b>. ' + (st.quizzes >= store.settings.goal ? 'You reached your goal last month. Can you do it again?' : 'Let\'s grow together in God\'s Word!') + '</p>' +
      '<p class="score-verse">' + esc(VERSES[0]) + '</p><p class="hint">🔒 Only you can see this report.</p>',
      [{ label: 'Start a quiz', fn: function () { $('btn-start').click(); } }]);
  }

  // ---------- help / install / share ----------
  function help() {
    modal('<h3>How to use</h3><ol>' +
      '<li>Choose your <b>Bible version</b> (KJV or NKJV) and your <b>level</b> (Easy, Intermediate or Difficult).</li>' +
      '<li>Tap <b>Choose Book &amp; Chapter</b>, then pick any book from Genesis to Revelation and a chapter.</li>' +
      '<li>Answer the <b>10 multiple-choice questions</b>. Use Next/Previous or the numbered circles to move around.</li>' +
      '<li>Tap <b>Submit answers</b> to see your score and the correct answers.</li></ol>' +
      '<h3>Install on your phone</h3><p><b>iPhone (Safari):</b> tap the Share button <b>⬆︎</b>, then <b>Add to Home Screen</b>.</p>' +
      '<p><b>Android (Chrome):</b> tap <b>Install app</b> on the home screen, or the menu <b>⋮</b> then <b>Add to Home screen / Install app</b>.</p>' +
      '<p>After installing, the app opens like any other app. Books you have used also work offline.</p>' +
      '<h3>Privacy</h3><p>Your scores and history are saved only on your phone. Nobody else, including the church, can see them.</p>' +
      '<h3>About the Bible versions</h3><p>KJV questions use the King James Version text. NKJV questions use the same verses in modern English wording ' +
      '(for example "you" instead of "thee"). Tap <b>Read this chapter</b> after a quiz to read the chapter in the version you chose.</p>');
  }
  function installApp() {
    if (deferredInstall) {
      deferredInstall.prompt();
      deferredInstall.userChoice.finally(function () { deferredInstall = null; $('btn-install').hidden = true; });
    } else help();
  }
  function share() {
    var url = location.href.split('#')[0].split('?')[0];
    var text = '📖 Join me on the *' + APP_NAME + '* app! Choose any Bible book and chapter and answer 10 questions (Easy, Intermediate or Difficult, KJV or NKJV). Open the link and add it to your Home Screen: ' + url;
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }
  function isStandalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone; }

  // ---------- wiring ----------
  function wire() {
    document.querySelectorAll('.segmented').forEach(function (seg) {
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        store.settings[seg.getAttribute('data-setting')] = b.getAttribute('data-value'); save(); renderHome();
      });
    });
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () {
        var to = b.getAttribute('data-back');
        if (to === 'books') renderBooks();
        show(to);
      });
    });
    $('btn-start').onclick = function () { $('book-search').value = ''; renderBooks(); show('books'); };
    $('btn-random').onclick = function () {
      var b = Math.floor(Math.random() * 66);
      startQuiz(b, 1 + Math.floor(Math.random() * meta.books[b].chapters));
    };
    $('btn-progress').onclick = function () { renderProgress(); show('progress'); };
    $('btn-share').onclick = share;
    $('btn-help').onclick = help;
    $('btn-install').onclick = installApp;
    $('testament-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      testament = b.getAttribute('data-t'); $('book-search').value = ''; renderBooks();
    });
    $('book-search').addEventListener('input', renderBooks);
    $('btn-next').onclick = next;
    $('btn-prev').onclick = function () { if (quiz.idx > 0) { quiz.idx--; renderQuestion(); } };
    $('quiz-exit').onclick = function () {
      modal('<h3>Leave this quiz?</h3><p>Your answers for this quiz will not be saved.</p>', [
        { label: 'Stay', cls: 'ghost' }, { label: 'Leave', fn: function () { show('home'); } }]);
    };
    $('btn-retry').onclick = function () { startQuiz(quiz.b, quiz.c); };
    $('btn-next-chapter').onclick = function () {
      var b = quiz.b, c = quiz.c + 1;
      if (c > meta.books[b].chapters) { b = (b + 1) % 66; c = 1; }
      startQuiz(b, c);
    };
    $('btn-read').onclick = readChapter;
    $('btn-change-level').onclick = function () {
      modal('<h3>Choose a level</h3><p>Try ' + esc(meta.books[quiz.b].name + ' ' + quiz.c) + ' again at another level.</p>',
        Object.keys(LEVELS).map(function (l) {
          return { label: LEVELS[l], cls: l === quiz.level ? 'primary' : 'ghost', fn: function () { store.settings.level = l; save(); startQuiz(quiz.b, quiz.c); } };
        }));
    };
    $('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') $('modal').hidden = true; });

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); deferredInstall = e; $('btn-install').hidden = false;
    });
    window.addEventListener('appinstalled', function () { $('btn-install').hidden = true; toast('App installed! 🎉'); });
    if (!isStandalone() && /iphone|ipad|ipod/i.test(navigator.userAgent)) $('btn-install').hidden = false;
  }

  function init() {
    wire();
    renderHome();
    fetch('data/meta.json').then(function (r) { return r.json(); }).then(function (m) {
      meta = m; engine = new BCCQuiz.Engine(m);
      renderHome();
      monthlyReport();
    }).catch(function () { toast('Could not load the app data. Please check your connection.'); });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }
  init();
})();
