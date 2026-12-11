/* AI cost calculator — DOM wiring. Reads document.documentElement.lang ('ko' | 'en'). */
(function () {
  'use strict';

  var core = window.AiCost;
  if (!core) { return; }
  var LANG = document.documentElement.lang === 'en' ? 'en' : 'ko';

  var T = {
    ko: {
      perMonth: '월',
      none: '아직 고른 구독이 없습니다. 왼쪽에서 지금 결제 중인 것을 체크하세요.',
      keepOption: function (name, m) { return name + ' — 월 ₩' + m; },
      keepRow: function (name) { return name + ' 1개만 유지'; },
      saving: function (y, m) { return '연 ₩' + y + ' (월 ₩' + m + ') 이 줄어듭니다.'; },
      savingZero: '지금 조합에서는 줄일 금액이 없습니다.',
      freeTitle: '항목별 0원 대체',
      overlap: function (n) { return '범용 챗봇을 ' + n + '개 결제하고 있습니다. 같은 일을 하는 도구가 겹치면 한도만 나눠 쓰게 됩니다 — 하나를 고르고 나머지는 무료로 바꿔 보세요.'; },
      copied: '복사됨 ✓', copy: '결과 복사', copyFail: '복사 실패 — 직접 선택해 주세요',
      custom: '직접 입력',
      keepEmpty: '구독을 체크하면 여기에 표시됩니다'
    },
    en: {
      perMonth: 'mo',
      none: 'No subscription selected yet. Tick what you pay for on the left.',
      keepOption: function (name, m) { return name + ' — ₩' + m + ' a month'; },
      keepRow: function (name) { return name + ' only'; },
      saving: function (y, m) { return 'That is ₩' + y + ' a year (₩' + m + ' a month) less.'; },
      savingZero: 'There is nothing to cut in this combination.',
      freeTitle: 'Free alternative for each',
      overlap: function (n) { return 'You pay for ' + n + ' general chatbots. Tools that do the same job just split your limits — pick one and move the rest to free tiers.'; },
      copied: 'Copied ✓', copy: 'Copy result', copyFail: 'Copy failed — select it manually',
      custom: 'Custom',
      keepEmpty: 'Tick a subscription to see it here'
    }
  }[LANG];

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var els = {
    rate: $('#rate-input'),
    month: $('#total-month'), year: $('#total-year'), yearUsd: $('#total-year-usd'),
    count: $('#count'), hint: $('#calc-hint'),
    keep: $('#keep-select'), keepRowLabel: $('#row-b-label'),
    rowAM: $('#row-a-m'), rowAY: $('#row-a-y'),
    rowBM: $('#row-b-m'), rowBY: $('#row-b-y'),
    saving: $('#saving-line'), free: $('#free-list'),
    overlap: $('#overlap-note'), panel: $('#calc-panel'),
    customCheck: $('#custom-check'), customName: $('#custom-name'), customPrice: $('#custom-price')
  };

  function money(n) { return '₩' + core.money(n); }
  function moneyUSD(n) { return '$' + core.money(n); }

  function rows() {
    var out = [];
    $$('.svc').forEach(function (row) {
      var box = row.querySelector('input[type="checkbox"]');
      if (!box || !box.checked) { return; }
      var id = box.getAttribute('data-id');
      var nameEl = row.querySelector('.svc-name');
      var priceEl = row.querySelector('.price');
      var price = priceEl ? priceEl.value : box.getAttribute('data-price');
      var cur = box.getAttribute('data-cur') || 'USD';
      var name = nameEl ? nameEl.textContent.replace(/\s+/g, ' ').trim() : id;
      if (id === 'custom') {
        name = (els.customName && els.customName.value.trim()) || T.custom;
        cur = 'KRW';
      }
      out.push({ id: id, name: name, price: core.num(price, 0), cur: cur });
    });
    return out;
  }

  var lastKeep = null;

  function render() {
    var r = core.rate(els.rate ? els.rate.value : 1450);
    var list = rows();
    var t = core.totals(list, r);

    els.month.textContent = money(t.monthly);
    els.year.textContent = money(t.annual);
    els.yearUsd.textContent = moneyUSD(t.monthlyUSD * 12);
    els.count.textContent = LANG === 'en' ? (t.count + ' paid') : (t.count + '개 결제');

    if (els.panel) {
      if (list.length) { els.panel.removeAttribute('data-idle'); }
      else { els.panel.setAttribute('data-idle', '1'); }
    }
    if (els.hint) { els.hint.hidden = list.length > 0; }

    /* keep select */
    if (els.keep) {
      var ids = list.map(function (x) { return x.id; });
      if (lastKeep && ids.indexOf(lastKeep) === -1) { lastKeep = null; }
      els.keep.innerHTML = '';
      list.forEach(function (x) {
        var o = document.createElement('option');
        o.value = x.id;
        o.textContent = T.keepOption(x.name, core.money(core.monthlyOf(x, r)));
        els.keep.appendChild(o);
      });
      if (!list.length) {
        var empty = document.createElement('option');
        empty.value = '';
        empty.textContent = T.keepEmpty;
        els.keep.appendChild(empty);
      }
      if (lastKeep) { els.keep.value = lastKeep; }
      else if (els.keep.options.length) {
        /* default: most expensive */
        var best = null, bestM = -1;
        list.forEach(function (x) {
          var m = core.monthlyOf(x, r);
          if (m > bestM) { bestM = m; best = x.id; }
        });
        els.keep.value = best;
        lastKeep = best;
      }
    }

    var s = core.strategy(list, els.keep ? els.keep.value : null, r);

    els.rowAM.textContent = money(t.monthly);
    els.rowAY.textContent = money(t.annual);
    els.rowBM.textContent = money(s.monthlyOne);
    els.rowBY.textContent = money(s.annualOne);
    if (els.keepRowLabel) {
      els.keepRowLabel.textContent = s.keep ? T.keepRow(s.keep.name) : (LANG === 'en' ? 'One paid only' : '하나만 유지');
    }
    if (els.saving) {
      if (!list.length) {
        els.saving.hidden = true;
        els.saving.textContent = '';
      } else {
        els.saving.hidden = false;
        if (s.savedAnnual > 0) { els.saving.textContent = T.saving(core.money(s.savedAnnual), core.money(s.savedMonthly)); }
        else { els.saving.textContent = T.savingZero; }
      }
    }

    /* free alternatives */
    if (els.free) {
      els.free.innerHTML = '';
      list.forEach(function (x) {
        var li = document.createElement('li');
        var b = document.createElement('b');
        b.textContent = x.name;
        var span = document.createElement('span');
        span.textContent = core.altFor(x.id)[LANG];
        li.appendChild(b);
        li.appendChild(span);
        els.free.appendChild(li);
      });
    }

    /* overlap note */
    var ov = core.overlaps(list);
    if (els.overlap) {
      if (ov.length) {
        els.overlap.hidden = false;
        els.overlap.textContent = T.overlap(ov[0].count);
      } else {
        els.overlap.hidden = true;
        els.overlap.textContent = '';
      }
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
    function done(ok) { if (!settled) { settled = true; flash(btn, ok); } }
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
    } else { fallback(); }
  }

  $$('.svc input[type="checkbox"]').forEach(function (box) {
    box.addEventListener('change', function () {
      var row = box.closest('.svc');
      if (row && row.getAttribute('data-custom') === '1') {
        var price = row.querySelector('.price');
        if (price && box.checked && !price.value) { price.value = '0'; }
      }
      render();
    });
  });
  $$('.svc .price').forEach(function (p) { p.addEventListener('input', render); p.addEventListener('change', render); });
  if (els.customName) { els.customName.addEventListener('input', render); }
  if (els.rate) { els.rate.addEventListener('input', render); els.rate.addEventListener('change', render); }
  if (els.keep) { els.keep.addEventListener('change', function () { lastKeep = els.keep.value; render(); }); }

  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var r = core.rate(els.rate ? els.rate.value : 1450);
      copyText(core.report(rows(), els.keep ? els.keep.value : null, r, LANG), btn);
    });
  });

  var form = $('#calc-form');
  if (form) { form.addEventListener('submit', function (e) { e.preventDefault(); render(); }); }

  var reset = $('#calc-reset');
  if (reset) {
    reset.addEventListener('click', function () {
      if (form) { form.reset(); }
      $$('.svc input[type="checkbox"]').forEach(function (b) { b.checked = false; });
      lastKeep = null;
      render();
    });
  }

  render();
})();
