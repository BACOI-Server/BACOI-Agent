/* GEO scorer — DOM wiring. Reads document.documentElement.lang ('ko' | 'en'). */
(function () {
  'use strict';

  var core = window.GeoScorer;
  if (!core) { return; }
  var LANG = document.documentElement.lang === 'en' ? 'en' : 'ko';

  var T = {
    ko: {
      idle: '점검 항목을 하나라도 체크하면 점수가 계산됩니다.',
      count: function (n, total) { return total + '개 항목 중 ' + n + '개 충족'; },
      weakTitle: '먼저 고칠 3가지',
      weakEmpty: '체크하지 않은 항목이 없습니다. 이제 유지와 측정만 남았습니다.',
      weakBadge: function (w) { return w + '점'; },
      copy: '복사',
      copied: '복사됨 ✓',
      copyFail: '복사 실패 — 코드를 길게 눌러 직접 선택하세요',
      phNote: '{{ }}로 표시된 곳은 직접 채워 넣으세요: ',
      phNone: '필요한 값이 모두 채워졌습니다. 그대로 붙여 넣어도 됩니다.',
      selectHint: '(코드를 누르면 전체 선택됩니다)'
    },
    en: {
      idle: 'Tick any check on the left and the score is calculated here.',
      count: function (n, total) { return n + ' of ' + total + ' checks met'; },
      weakTitle: 'Fix these three first',
      weakEmpty: 'Nothing is left unticked. What remains is keeping it and measuring.',
      weakBadge: function (w) { return w + ' pts'; },
      copy: 'Copy',
      copied: 'Copied ✓',
      copyFail: 'Copy failed — press and hold the code to select it',
      phNote: 'Fill in the {{ }} placeholders: ',
      phNone: 'Every value is filled in. You can paste it as is.',
      selectHint: '(click the code to select all of it)'
    }
  }[LANG];

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var els = {
    name: $('#biz-name'), type: $('#biz-type'), region: $('#biz-region'),
    address: $('#biz-address'), phone: $('#biz-phone'), hours: $('#biz-hours'),
    website: $('#biz-website'),
    scoreNum: $('#score-num'), bandName: $('#score-band'), bandNote: $('#score-note'),
    bar: $('#bar-fill'), count: $('#score-count'),
    weak: $('#weak-list'), weakWrap: $('#weak-wrap'),
    jsonld: $('#code-jsonld'), llms: $('#code-llms'),
    ph: $('#ph-note'), panel: $('#result-panel')
  };

  var started = false;

  function readChecks() {
    var checked = {};
    $$('input[type="checkbox"][data-id]').forEach(function (box) {
      checked[box.getAttribute('data-id')] = box.checked;
    });
    return checked;
  }

  function readInput() {
    return {
      lang: LANG,
      name: els.name ? els.name.value : '',
      type: els.type ? els.type.value : 'other',
      region: els.region ? els.region.value : '',
      address: els.address ? els.address.value : '',
      phone: els.phone ? els.phone.value : '',
      hours: els.hours ? els.hours.value : '',
      website: els.website ? els.website.value : ''
    };
  }

  function render() {
    var input = readInput();
    var checked = readChecks();
    var s = core.score(checked);

    if (!started && s.count === 0) {
      els.panel.setAttribute('data-idle', '1');
      els.scoreNum.textContent = '—';
      els.bandName.textContent = '';
      els.bandNote.textContent = T.idle;
      els.bar.style.width = '0%';
      els.count.textContent = T.count(0, s.total);
      els.weak.innerHTML = '';
      els.weakWrap.hidden = true;
    } else {
      els.panel.removeAttribute('data-idle');
      var b = core.band(s.score);
      els.scoreNum.textContent = String(s.score);
      els.bandName.textContent = b[LANG].name;
      els.bandNote.textContent = b[LANG].note;
      els.bar.style.width = s.score + '%';
      els.count.textContent = T.count(s.count, s.total);

      var w = core.weak(checked, 3);
      els.weak.innerHTML = '';
      if (!w.length) {
        els.weakWrap.hidden = false;
        var li0 = document.createElement('li');
        var p0 = document.createElement('p');
        p0.textContent = T.weakEmpty;
        li0.appendChild(p0);
        els.weak.appendChild(li0);
      } else {
        els.weakWrap.hidden = false;
        w.forEach(function (item) {
          var li = document.createElement('li');
          var head = document.createElement('div');
          head.className = 't';
          var span = document.createElement('span');
          span.textContent = item[LANG];
          var em = document.createElement('em');
          em.textContent = T.weakBadge(item.weight);
          head.appendChild(span);
          head.appendChild(em);
          var p = document.createElement('p');
          p.textContent = item[LANG + 'Tip'];
          li.appendChild(head);
          li.appendChild(p);
          els.weak.appendChild(li);
        });
      }
    }

    els.jsonld.textContent = core.jsonldText(input);
    els.llms.textContent = core.llmsTxt(input);

    var missing = core.missingFields(input);
    if (missing.length) {
      els.ph.textContent = T.phNote + missing.join(', ');
      els.ph.hidden = false;
    } else {
      els.ph.textContent = T.phNone;
      els.ph.hidden = false;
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
    }, ok ? 1600 : 2600);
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

  function textFor(kind) {
    if (kind === 'jsonld') { return core.jsonldText(readInput()); }
    if (kind === 'llms') { return core.llmsTxt(readInput()); }
    return core.fullReport(readInput(), readChecks());
  }

  /* events */
  $$('input[data-id]').forEach(function (box) {
    box.addEventListener('change', function () {
      if (box.checked) { started = true; }
      render();
    });
  });
  ['name', 'type', 'region', 'address', 'phone', 'hours', 'website'].forEach(function (k) {
    if (els[k]) { els[k].addEventListener('input', render); els[k].addEventListener('change', render); }
  });

  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      copyText(textFor(btn.getAttribute('data-copy')), btn);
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

  var form = $('#geo-form');
  if (form) {
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  }

  var reset = $('#reset-btn');
  if (reset) {
    reset.addEventListener('click', function () {
      if (form) { form.reset(); }
      $$('input[type="checkbox"][data-id]').forEach(function (b) { b.checked = false; });
      started = false;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  render();
})();
