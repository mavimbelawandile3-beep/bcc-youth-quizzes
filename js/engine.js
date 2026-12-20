/* Bethel Christian Centre Youth Quizzes: question generator.
 * Builds multiple-choice questions straight from the text of a chapter, so every
 * chapter from Genesis 1 to Revelation 22 has fresh questions at each level. */
(function (root) {
  'use strict';

  // ---------- helpers ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }
  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (x) { var k = String(x).toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(x); } });
    return out;
  }
  function words(text) { return text.match(/[A-Za-z']+/g) || []; }
  function bare(w) { w = w.replace(/^'+|'+$/g, ''); return /'s$/i.test(w) ? w.slice(0, -2) : w; }
  function trimPunct(s) { return s.replace(/[\s,;:]+$/, '').replace(/^[\s,;:]+/, ''); }

  // ---------- modern-English reading (used for the NKJV setting) ----------
  var MODERN = {
    thee: 'you', thou: 'you', ye: 'you', thy: 'your', thine: 'your', hath: 'has', hast: 'have', doth: 'does',
    dost: 'do', saith: 'says', unto: 'to', shalt: 'shall', wilt: 'will', art: 'are', wast: 'were', didst: 'did',
    canst: 'can', couldest: 'could', shouldest: 'should', wouldest: 'would', mayest: 'may', spake: 'spoke',
    sware: 'swore', brake: 'broke', bare: 'bore', gat: 'got', clave: 'clung', trode: 'trod', wherefore: 'therefore',
    whither: 'where', thither: 'there', hither: 'here', whence: 'from where', yea: 'yes', nay: 'no', shew: 'show',
    shewed: 'showed', sheweth: 'shows', wot: 'know', wist: 'knew', ere: 'before', peradventure: 'perhaps',
    holpen: 'helped', begat: 'fathered', verily: 'truly', lo: 'look', behold: 'behold', thyself: 'yourself',
    yourselves: 'yourselves', aught: 'anything', naught: 'nothing', twain: 'two', raiment: 'clothing',
    firmament: 'firmament', saidst: 'said', knowest: 'know', goest: 'go', sayest: 'say', seest: 'see'
  };
  var ETH_KEEP = { teeth: 1, seth: 1, twentieth: 1, thirtieth: 1, fortieth: 1, fiftieth: 1, sixtieth: 1, seventieth: 1, eightieth: 1, ninetieth: 1, breth: 1 };
  function modernWord(w) {
    var lower = w.toLowerCase();
    var m = MODERN[lower];
    if (!m && w === lower && lower.length >= 5 && /eth$/.test(lower) && !ETH_KEEP[lower]) {
      var s = lower.slice(0, -3);
      if (/(er|[^aeiou]en|[^aeiou]on|dd|ll|ff)$/.test(s)) m = s + 's';
      else if (/[^aeiou]l$/.test(s) && !/ll$/.test(s)) m = s + 'es';
      else if (/(ss|sh|ch|x|z|v|c|rg|dg|lg|[^s]s)$/.test(s)) m = s + 'es';
      else if (/(tt|nn|dd|pp|gg|bb|mm)$/.test(s)) m = s.slice(0, -1) + 's';
      else if (/[aeiou]$/.test(s)) m = s + 'es';
      else if (/[^aeiou][aeiou][b-df-hj-np-tv]$/.test(s) && !/(ow|aw|ew)$/.test(s)) m = s + 'es';
      else m = s + 's';
    }
    if (!m) return w;
    if (w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase()) m = m[0].toUpperCase() + m.slice(1);
    return m;
  }
  function thouVerb(w) {
    if (MODERN[w] || w.length < 6 || !/est$/.test(w)) return w;
    var st = w.slice(0, -3);
    if (/(tt|nn|pp|gg|bb|mm|dd)$/.test(st)) return st.slice(0, -1);
    if (/(v|z|c|g|[^s]s|[^aeiou]l)$/.test(st) && !/(ng|ll)$/.test(st)) return st + 'e';
    if (/[^aeiou][aeiou][b-df-hj-np-tv]$/.test(st) && !/(en|on|er)$/.test(st)) return st + 'e';
    return st;
  }
  function modernize(text) {
    text = text.replace(/\b([Tt]hou) ([a-z]+)\b/g, function (m, t, w) { return t + ' ' + thouVerb(w); });
    return text.replace(/[A-Za-z]+/g, modernWord);
  }

  // ---------- engine ----------
  function Engine(meta) {
    this.meta = meta;
    this.nameSet = {}; var self = this;
    meta.names.forEach(function (n) { self.nameSet[n] = 1; });
    this.stop = {}; meta.stop.forEach(function (w) { self.stop[w] = 1; });
    this.stopCaps = {}; meta.stopCaps.forEach(function (w) { self.stopCaps[w] = 1; });
  }

  Engine.prototype.isName = function (w) { return !!this.nameSet[w]; };
  Engine.prototype.isContent = function (w) {
    return /^[a-z]+$/.test(w) && w.length >= 5 && !this.stop[w];
  };
  function suffixClass(w) {
    var m = w.match(/(ing|eth|est|ed|ness|ly|s)$/); return m ? m[1] : '';
  }

  /* opts: {meta-free} bookIdx, chapter (1-based), book (array of chapters), extra (array of chapters of a
     neighbouring book, for single-chapter books), level: easy|medium|hard, version: KJV|NKJV, seed */
  Engine.prototype.generate = function (opts) {
    var self = this;
    var rng = opts.seed != null ? mulberry32(opts.seed) : Math.random;
    var nk = opts.version === 'NKJV';
    var tx = nk ? modernize : function (s) { return s; };
    var twx = nk ? modernWord : function (s) { return s; };
    var bookName = this.meta.books[opts.bookIdx].name;
    var book = opts.book.map(function (ch) { return ch.map(tx); });
    var extra = (opts.extra || []).map(function (ch) { return ch.map(tx); });
    var cIdx = opts.chapter - 1;
    var chap = book[cIdx];
    var label = bookName + ' ' + opts.chapter;
    var level = opts.level;

    // word pools
    function namesIn(verses) {
      var out = {};
      verses.forEach(function (v) {
        words(v).forEach(function (w) { w = bare(w); if (self.isName(w)) out[w] = 1; });
      });
      return Object.keys(out);
    }
    function contentIn(verses) {
      var out = {};
      verses.forEach(function (v) {
        words(v).forEach(function (w) { w = bare(w); if (self.isContent(w)) out[w] = 1; });
      });
      return Object.keys(out);
    }
    var chapNames = namesIn(chap);
    var chapNameSet = {}; chapNames.forEach(function (n) { chapNameSet[n] = 1; });
    var near = [];
    for (var k = Math.max(0, cIdx - 2); k <= Math.min(book.length - 1, cIdx + 2); k++) if (k !== cIdx) near = near.concat(book[k]);
    var bookAll = [].concat.apply([], book);
    var cache = {};
    function lazy(key, fn) { if (!cache[key]) cache[key] = fn(); return cache[key]; }

    function otherVerses(scope) {
      // verses not in the chosen chapter
      if (scope === 'near') {
        if (near.length >= 6) return near;
        scope = 'book';
      }
      if (scope === 'book') {
        var others = [];
        book.forEach(function (ch, i) { if (i !== cIdx) others = others.concat(ch); });
        if (others.length >= 6) return others;
        return others.concat([].concat.apply([], extra));
      }
      // far: other chapters at least 5 away, else the neighbouring book
      var far = [];
      book.forEach(function (ch, i) { if (Math.abs(i - cIdx) >= 5) far = far.concat(ch); });
      if (far.length < 20) far = far.concat([].concat.apply([], extra));
      if (far.length < 6) return otherVerses('book');
      return far;
    }

    function snippet(v, maxWords) {
      maxWords = maxWords || 14;
      var w = v.split(' ');
      if (w.length <= maxWords) return trimPunct(v.replace(/[.]$/, ''));
      return trimPunct(w.slice(0, maxWords).join(' ')) + '…';
    }
    function ref(vIdx) { return label + ':' + (vIdx + 1); }

    function nameDistractors(answer, verse, lvl) {
      var inVerse = {}; words(verse).forEach(function (w) { inVerse[bare(w)] = 1; });
      var pools;
      if (lvl === 'hard') pools = [chapNames, lazy('nearN', function () { return namesIn(near); }), lazy('bookN', function () { return namesIn(bookAll); }), self.meta.names];
      else if (lvl === 'medium') pools = [lazy('bookN', function () { return namesIn(bookAll); }), self.meta.names];
      else pools = [self.meta.names];
      var out = [];
      for (var p = 0; p < pools.length && out.length < 3; p++) {
        var cand = shuffle(pools[p], rng).filter(function (n) {
          return n !== answer && !inVerse[n] && out.indexOf(n) < 0 && (lvl === 'easy' ? !chapNameSet[n] : true);
        });
        out = out.concat(cand.slice(0, 3 - out.length));
      }
      return out;
    }
    function wordDistractors(answer, verse, lvl) {
      var inVerse = {}; words(verse).forEach(function (w) { inVerse[bare(w).toLowerCase()] = 1; });
      var sc = suffixClass(answer);
      var pools;
      if (lvl === 'hard') pools = [lazy('chapC', function () { return contentIn(chap); }), lazy('nearC', function () { return contentIn(near); }), self.meta.common.map(twx)];
      else if (lvl === 'medium') pools = [lazy('nearC', function () { return contentIn(near.length ? near : bookAll); }), lazy('bookC', function () { return contentIn(bookAll); }), self.meta.common.map(twx)];
      else pools = [self.meta.common.map(twx)];
      var out = [];
      [true, false].forEach(function (strict) {
        for (var p = 0; p < pools.length && out.length < 3; p++) {
          var cand = shuffle(pools[p], rng).filter(function (w) {
            if (w === answer || inVerse[w] || out.indexOf(w) >= 0 || !self.isContent(w)) return false;
            if (nk && /(est|eth)$/.test(w) && !/(est|eth)$/.test(answer)) return false;
            if (strict && (suffixClass(w) !== sc || Math.abs(w.length - answer.length) > 3)) return false;
            return true;
          });
          out = out.concat(cand.slice(0, 3 - out.length));
        }
      });
      return out;
    }

    function make(type, prompt, quote, correct, distractors, vIdx) {
      var opts4 = uniq([correct].concat(distractors));
      if (opts4.length < 4) return null;
      opts4 = opts4.slice(0, 4);
      var shuffled = shuffle(opts4, rng);
      return {
        type: type, prompt: prompt, quote: quote || '',
        options: shuffled, answer: shuffled.indexOf(correct),
        ref: vIdx != null ? ref(vIdx) : label,
        verse: vIdx != null ? chap[vIdx] : ''
      };
    }

    // ---------- question types ----------
    var Q = {};
    Q.blank = function (vIdx, lvl) {
      var v = chap[vIdx];
      var ws = words(v).map(bare);
      var names = ws.filter(function (w) { return self.isName(w); });
      var content = ws.filter(function (w) { return self.isContent(w); });
      var useName = names.length && (content.length === 0 || rng() < (lvl === 'easy' ? 0.6 : 0.4));
      var answer = useName ? pick(names, rng) : (content.length ? pick(content, rng) : null);
      if (!answer) return null;
      var re = new RegExp('\\b' + answer + '\\b');
      var quote = v.replace(re, '_____');
      if (quote === v) return null;
      var d = useName ? nameDistractors(answer, v, lvl) : wordDistractors(answer, v, lvl);
      return make('blank', 'Fill in the missing word (' + ref(vIdx) + '):', quote, answer, d, vIdx);
    };
    Q.name = function (vIdx, lvl) {
      var vNames = namesIn([chap[vIdx]]);
      if (!vNames.length) return null;
      var answer = pick(vNames, rng);
      var pool;
      if (lvl === 'hard') pool = lazy('nearN', function () { return namesIn(near); }).concat(lazy('bookN', function () { return namesIn(bookAll); }));
      else if (lvl === 'medium') pool = lazy('bookN', function () { return namesIn(bookAll); }).concat(self.meta.names);
      else pool = self.meta.names;
      var d = shuffle(uniq(pool), rng).filter(function (n) { return !chapNameSet[n]; }).slice(0, 3);
      if (d.length < 3) d = d.concat(shuffle(self.meta.names, rng).filter(function (n) { return !chapNameSet[n] && d.indexOf(n) < 0; }).slice(0, 3 - d.length));
      return make('name', 'Which of these names is mentioned in ' + label + '?', '', answer, d, vIdx);
    };
    Q.phrase = function (vIdx, lvl) {
      var others = otherVerses(lvl === 'easy' ? 'far' : 'book');
      var correct = snippet(chap[vIdx], 12);
      var d = shuffle(others, rng).map(function (v) { return snippet(v, 12); }).filter(function (s) { return s.split(' ').length >= 5; }).slice(0, 3);
      if (correct.split(' ').length < 4) return null;
      return make('phrase', 'Which of these passages is found in ' + label + '?', '', correct, d, vIdx);
    };
    Q.notIn = function (vIdx, lvl) {
      if (chap.length < 4) return null;
      var others = otherVerses('near');
      var odd = snippet(pick(others, rng), 12);
      var mine = shuffle(chap.map(function (v, i) { return i; }).filter(function (i) { return i !== vIdx; }), rng).slice(0, 2)
        .concat([vIdx]).map(function (i) { return snippet(chap[i], 12); });
      var q = make('notIn', 'Which of these is NOT found in ' + label + '?', '', odd, mine, null);
      if (q) { q.ref = label; q.verse = 'The odd one out comes from another chapter.'; }
      return q;
    };
    Q.verseNo = function (vIdx, lvl) {
      var n = chap.length;
      if (n < 4) return null;
      var span = lvl === 'hard' ? 3 : 8;
      var cands = [];
      for (var i = Math.max(1, vIdx + 1 - span); i <= Math.min(n, vIdx + 1 + span); i++) if (i !== vIdx + 1) cands.push(i);
      if (cands.length < 3) for (var j = 1; j <= n; j++) if (j !== vIdx + 1 && cands.indexOf(j) < 0) cands.push(j);
      var d = shuffle(cands, rng).slice(0, 3).map(function (x) { return 'Verse ' + x; });
      return make('verseNo', 'In ' + label + ', which verse says:', snippet(chap[vIdx], 18), 'Verse ' + (vIdx + 1), d, vIdx);
    };
    Q.start = function (vIdx) {
      if (chap.length < 4) return null;
      var open = function (v) { return trimPunct(v.split(' ').slice(0, 6).join(' ')) + '…'; };
      var correct = open(chap[vIdx]);
      var d = shuffle(chap.map(function (v, i) { return i; }).filter(function (i) { return i !== vIdx; }), rng)
        .map(function (i) { return open(chap[i]); }).filter(function (s) { return s !== correct; });
      return make('start', 'How does ' + ref(vIdx) + ' begin?', '', correct, uniq(d).slice(0, 3), vIdx);
    };
    Q.finish = function (vIdx, lvl) {
      var w = chap[vIdx].split(' ');
      if (w.length < 8) return null;
      var cut = Math.floor(w.length / 2);
      var first = w.slice(0, cut).join(' ');
      var endOf = function (v) {
        var x = v.split(' '); var c = Math.floor(x.length / 2);
        var e = x.slice(c); return (e.length > 9 ? e.slice(0, 9).join(' ') + '…' : e.join(' '));
      };
      var correct = endOf(chap[vIdx]);
      var src = lvl === 'hard' ? chap.filter(function (v, i) { return i !== vIdx; }) : otherVerses('book');
      if (src.length < 3) src = src.concat(otherVerses('book'));
      var d = shuffle(src, rng).filter(function (v) { return v.split(' ').length >= 6; }).map(endOf).filter(function (s) { return s !== correct; });
      return make('finish', 'Complete the verse (' + ref(vIdx) + '):', first + ' …', correct, uniq(d).slice(0, 3), vIdx);
    };

    var MIX = {
      easy: [['blank', 'easy', 5], ['name', 'easy', 2], ['phrase', 'easy', 3]],
      medium: [['blank', 'medium', 3], ['name', 'medium', 2], ['start', 'medium', 2], ['finish', 'medium', 2], ['phrase', 'medium', 1], ['verseNo', 'medium', 1]],
      hard: [['blank', 'hard', 2], ['verseNo', 'hard', 3], ['finish', 'hard', 2], ['notIn', 'hard', 2], ['name', 'hard', 1]]
    }[level] || [];
    var bag = [];
    MIX.forEach(function (m) { for (var i = 0; i < m[2]; i++) bag.push(m); });

    var out = [], seen = {}, verseUse = {};
    var order = shuffle(chap.map(function (v, i) { return i; }), rng);
    var vi = 0;
    for (var tries = 0; tries < 400 && out.length < 10; tries++) {
      var m = tries < 300 ? pick(bag, rng) : ['blank', level];
      var vIdx = order[vi++ % order.length];
      var maxUse = Math.ceil((tries + 1) / Math.max(order.length * 2, 1)) ;
      if ((verseUse[vIdx] || 0) >= maxUse) continue;
      var q = Q[m[0]](vIdx, m[1]);
      if (!q) continue;
      var key = q.prompt + '|' + q.quote + '|' + q.options[q.answer];
      if (seen[key]) continue;
      if (q.type === 'notIn' && out.some(function (x) { return x.type === 'notIn'; }) && chap.length < 10) continue;
      seen[key] = 1; verseUse[vIdx] = (verseUse[vIdx] || 0) + 1;
      q.level = level;
      out.push(q);
    }
    return out;
  };

  var api = { Engine: Engine, modernize: modernize, mulberry32: mulberry32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BCCQuiz = api;
})(this);
