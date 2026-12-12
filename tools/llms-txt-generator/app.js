/* llms.txt generator — DOM wiring. Reads document.documentElement.lang ('ko' | 'en'). */
(function () {
  'use strict';

  var gen = window.LlmsGen;
  if (!gen) { return; }
  var LANG = document.documentElement.lang === 'en' ? 'en' : 'ko';

  var T = {
    ko: {
      copy: '복사',
      copied: '복사됨 ✓',
      copyFail: '복사 실패 — 코드를 길게 눌러 직접 선택하세요',
      phNote: '{{ }} 자리는 직접 채워 넣으세요: ',
      phNone: '',
      stats: function (s) { return 'llms.txt ' + s.chars.toLocaleString('ko-KR') + '자 · 페이지 ' + s.pages + ' · FAQ ' + s.faq; },
      titleLong: '페이지 제목이 60자를 넘습니다 (검색 결과에서 잘릴 수 있음)',
      titleOk: '페이지 제목 ',
      descLong: '메타 설명이 160자를 넘습니다 (잘릴 수 있음)',
      descOk: '메타 설명 ',
      done: '복사됨'
    },
    en: {
      copy: 'Copy',
      copied: 'Copied ✓',
      copyFail: 'Copy failed — press and hold the code to select it',
      phNote: 'Fill in the {{ }} placeholders: ',
      phNone: '',
      stats: function (s) { return 'llms.txt ' + s.chars.toLocaleString('en-US') + ' chars · pages ' + s.pages + ' · FAQ ' + s.faq; },
      titleLong: 'Title is over 60 characters (search results may cut it)',
      titleOk: 'Title ',
      descLong: 'Meta description is over 160 characters (may be cut)',
      descOk: 'Meta description ',
      done: 'Copied'
    }
  }[LANG];

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var FIELDS = ['type', 'name', 'tagline', 'url', 'region', 'address', 'phone', 'email', 'facts', 'pages', 'faq', 'title', 'bots'];

  var els = {
    llms: $('#code-llms'),
    robots: $('#code-robots'),
    jsonld: $('#code-jsonld'),
    meta: $('#code-meta'),
    ph: $('#ph-note'),
    stats: $('#stats-line'),
    titleCount: $('#title-count'),
    descCount: $('#desc-count'),
    form: $('#gen-form')
  };

  function read() {
    var out = { lang: LANG };
    FIELDS.forEach(function (k) {
      var el = $('#f-' + k);
      out[k] = el ? el.value : '';
    });
    return out;
  }

  function textFor(kind) {
    var input = read();
    if (kind === 'llms') { return gen.llmsTxt(input); }
    if (kind === 'robots') { return gen.robotsTxt(input); }
    if (kind === 'jsonld') { return gen.jsonld(input); }
    if (kind === 'meta') { return gen.metaTags(input); }
    return gen.fullReport(input);
  }

  function render() {
    var input = read();
    if (els.llms) { els.llms.textContent = gen.llmsTxt(input); }
    if (els.robots) { els.robots.textContent = gen.robotsTxt(input); }
    if (els.jsonld) { els.jsonld.textContent = gen.jsonld(input); }
    if (els.meta) { els.meta.textContent = gen.metaTags(input); }
    if (els.ph) {
      var missing = gen.missingFields(LANG, input);
      if (missing.length) {
        els.ph.textContent = T.phNote + missing.join(', ');
        els.ph.hidden = false;
      } else {
        els.ph.textContent = T.phNone;
        els.ph.hidden = true;
      }
    }
    if (els.stats) { els.stats.textContent = T.stats(gen.stats(input)); }

    var tEl = $('#f-title');
    var dEl = $('#f-tagline');
    if (els.titleCount) {
      var tl = (tEl && tEl.value ? tEl.value : (($('#f-name') && $('#f-name').value) || '')).length;
      els.titleCount.textContent = (tl > 60 ? T.titleLong : T.titleOk + tl + '/60');
      els.titleCount.className = 'count' + (tl > 60 ? ' warn' : '');
    }
    if (els.descCount) {
      var dl = (dEl ? dEl.value : '').length;
      els.descCount.textContent = (dl > 160 ? T.descLong : T.descOk + dl + '/160');
      els.descCount.className = 'count' + (dl > 160 ? ' warn' : '');
    }
  }

  function flash(btn, ok) {
    var label = btn.getAttribute('data-label') || btn.textContent;
    btn.setAttribute('data-label', label);
    btn.setAttribute('data-state', ok ? 'ok' : 'err');
    btn.textContent = ok ? T.copied : T.copyFail;
    window.clearTimeout(btn._timer);
    btn._timer = window.setTimeout(function () {
      btn.removeAttribute('data-state');
      btn.textContent = label;
    }, ok ? 1600 : 2800);
  }

  function copyText(text, btn) {
    var settled = false;
    function done(ok) {
      if (settled) { return; }
      settled = true;
      flash(btn, ok);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      done(ok);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else {
      fallback();
    }
  }

  FIELDS.forEach(function (k) {
    var el = $('#f-' + k);
    if (!el) { return; }
    el.addEventListener('input', render);
    el.addEventListener('change', render);
  });

  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kind = btn.getAttribute('data-copy');
      var text = textFor(kind);
      if (kind === 'head') { text = gen.headBlock(read()); }
      window.__lastCopiedKind = kind;
      window.__lastCopiedText = text;
      copyText(text, btn);
    });
  });

  $$('[data-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-tab');
      $$('[data-tab]').forEach(function (b) { b.classList.toggle('on', b === btn); });
      $$('[data-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== target; });
    });
  });

  $$('pre.code').forEach(function (pre) {
    pre.setAttribute('tabindex', '0');
    pre.addEventListener('click', function () {
      var range = document.createRange();
      range.selectNodeContents(pre);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    });
  });

  var example = $('#example-btn');
  if (example) {
    example.addEventListener('click', function () {
      var data = window.__EXAMPLE || {};
      Object.keys(data).forEach(function (k) {
        var el = $('#f-' + k);
        if (el) { el.value = data[k]; }
      });
      render();
      var card = $('#result-card');
      if (card && window.matchMedia('(max-width:899px)').matches) {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  var reset = $('#reset-btn');
  if (reset) {
    reset.addEventListener('click', function () {
      FIELDS.forEach(function (k) {
        var el = $('#f-' + k);
        if (!el) { return; }
        if (el.tagName === 'SELECT') { el.selectedIndex = 0; } else { el.value = ''; }
      });
      render();
    });
  }

  if (els.form) {
    els.form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  }

  render();
  window.__renderReady = true;
})();
