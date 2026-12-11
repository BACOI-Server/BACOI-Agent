/* AI subscription cost calculator — pure logic, no DOM.
   Classic script in the browser (window.AiCost), CommonJS in tests.
   Prices are list prices checked on the vendors' pages in December 2026;
   every figure is editable in the page because bills differ by country and tax. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  else { root.AiCost = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SERVICES = [
    { id: 'chatgpt-plus', name: 'ChatGPT Plus', price: 20, cur: 'USD', cat: 'chat' },
    { id: 'chatgpt-go', name: 'ChatGPT Go', price: 8, cur: 'USD', cat: 'chat' },
    { id: 'chatgpt-pro', name: 'ChatGPT Pro', price: 100, cur: 'USD', cat: 'chat' },
    { id: 'claude-pro', name: 'Claude Pro', price: 20, cur: 'USD', cat: 'chat' },
    { id: 'claude-max', name: 'Claude Max', price: 100, cur: 'USD', cat: 'chat' },
    { id: 'gemini-pro', name: 'Google AI Pro (Gemini)', price: 29000, cur: 'KRW', cat: 'chat' },
    { id: 'perplexity-pro', name: 'Perplexity Pro', price: 20, cur: 'USD', cat: 'chat' },
    { id: 'midjourney-basic', name: 'Midjourney Basic', price: 10, cur: 'USD', cat: 'image' },
    { id: 'midjourney-standard', name: 'Midjourney Standard', price: 30, cur: 'USD', cat: 'image' },
    { id: 'm365-premium', name: 'Microsoft 365 Premium (Copilot)', price: 19.99, cur: 'USD', cat: 'office' }
  ];

  var ALT = {
    'chatgpt-plus': { ko: 'ChatGPT 무료(모델·한도 제한), Gemini 무료, Copilot 무료', en: 'ChatGPT Free (fewer models, lower limits), Gemini Free, Copilot Free' },
    'chatgpt-go': { ko: 'ChatGPT 무료', en: 'ChatGPT Free' },
    'chatgpt-pro': { ko: 'ChatGPT Plus(월 $20) + 무료 챗봇 2개로 용도 분리', en: 'ChatGPT Plus ($20) plus two free chatbots split by task' },
    'claude-pro': { ko: 'Claude 무료(5시간·주간 한도), Gemini 무료', en: 'Claude Free (5-hour and weekly limits), Gemini Free' },
    'claude-max': { ko: 'Claude 무료 + 다른 무료 챗봇, 급할 때만 단기 결제', en: 'Claude Free plus another free chatbot; pay for one month when a deadline hits' },
    'gemini-pro': { ko: 'Gemini 무료, Google AI Studio(무료 한도), Google Docs·Sheets의 무료 Gemini 기능', en: 'Gemini Free, Google AI Studio free tier, the free Gemini features in Docs and Sheets' },
    'perplexity-pro': { ko: 'Perplexity 무료(하루 검색 한도), Gemini·ChatGPT 무료의 웹 검색', en: 'Perplexity Free (daily search limit), web search inside free Gemini or ChatGPT' },
    'midjourney-basic': { ko: 'Google AI Studio 이미지 생성(무료 한도), Bing 이미지 크리에이터, Canva 무료', en: 'Google AI Studio image generation (free tier), Bing Image Creator, Canva Free' },
    'midjourney-standard': { ko: '위 무료 이미지 도구 + 필요한 달만 Basic($10)', en: 'The free image tools above plus Midjourney Basic ($10) only in the months you need it' },
    'm365-premium': { ko: 'Office 웹 무료 버전 + Copilot 무료, Google Docs·Sheets 무료', en: 'Office on the web for free, Copilot Free, Google Docs and Sheets' }
  };

  var CAT_LABEL = {
    chat: { ko: '범용 챗봇', en: 'general chatbot' },
    image: { ko: '이미지 생성', en: 'image generation' },
    office: { ko: '문서·오피스', en: 'documents and office' }
  };

  function trim(s) { return String(s == null ? '' : s).replace(/^\s+|\s+$/g, ''); }

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) && n >= 0 ? n : (fallback || 0);
  }

  function rate(v) {
    var n = num(v, 0);
    return n > 0 ? n : 1450;
  }

  /* rows: [{id, name, price, cur}] — only the subscriptions the user pays for. */
  function totals(rows, rateValue) {
    var r = rate(rateValue);
    var usd = 0, krw = 0;
    (rows || []).forEach(function (row) {
      var p = num(row.price, 0);
      if (row.cur === 'KRW') { krw += p; } else { usd += p; }
    });
    var monthly = krw + usd * r;
    return {
      rate: r,
      usd: Math.round(usd * 100) / 100,
      krw: krw,
      monthly: monthly,
      monthlyUSD: monthly / r,
      annual: monthly * 12,
      count: (rows || []).length
    };
  }

  function monthlyOf(row, rateValue) {
    var p = num(row.price, 0);
    return row.cur === 'KRW' ? p : p * rate(rateValue);
  }

  /* Keep one subscription, free the rest. keepId defaults to the most expensive row. */
  function strategy(rows, keepId, rateValue) {
    var list = rows || [];
    var t = totals(list, rateValue);
    if (!list.length) {
      return { keep: null, monthlyOne: 0, annualOne: 0, savedAnnual: 0, savedMonthly: 0, total: t };
    }
    var keep = null;
    for (var i = 0; i < list.length; i++) { if (list[i].id === keepId) { keep = list[i]; } }
    if (!keep) {
      var best = -1;
      for (var j = 0; j < list.length; j++) {
        var m = monthlyOf(list[j], rateValue);
        if (m > best) { best = m; keep = list[j]; }
      }
    }
    var monthlyOne = monthlyOf(keep, rateValue);
    return {
      keep: keep,
      monthlyOne: monthlyOne,
      annualOne: monthlyOne * 12,
      savedMonthly: Math.max(0, t.monthly - monthlyOne),
      savedAnnual: Math.max(0, t.annual - monthlyOne * 12),
      total: t
    };
  }

  /* General chatbots do the same job; more than one is mostly overlap. */
  function overlaps(rows) {
    var counts = {};
    (rows || []).forEach(function (r) {
      var s = null;
      for (var i = 0; i < SERVICES.length; i++) { if (SERVICES[i].id === r.id) { s = SERVICES[i]; } }
      var cat = s ? s.cat : (r.cat || 'other');
      counts[cat] = (counts[cat] || 0) + 1;
    });
    var out = [];
    for (var key in counts) {
      if (Object.prototype.hasOwnProperty.call(counts, key) && counts[key] >= 2 && key === 'chat') {
        out.push({ cat: key, count: counts[key], label: CAT_LABEL[key] });
      }
    }
    return out;
  }

  function altFor(id) {
    return ALT[id] || { ko: '무료 대안을 직접 찾아보세요', en: 'Look for a free alternative that fits' };
  }

  function money(n) {
    var v = Math.round(num(n, 0));
    return v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function report(rows, keepId, rateValue, lang) {
    var t = totals(rows, rateValue);
    var s = strategy(rows, keepId, rateValue);
    var out = [];
    if (lang === 'en') {
      out.push('# My AI subscription bill');
      out.push('');
      (rows || []).forEach(function (r) {
        out.push('- ' + r.name + ': ' + (r.cur === 'KRW' ? '₩' + money(r.price) : '$' + r.price) + ' / month');
      });
      out.push('');
      out.push('- Total: ₩' + money(t.monthly) + ' / month · ₩' + money(t.annual) + ' / year (rate ₩' + money(t.rate) + ' per $1)');
      if (s.keep) {
        out.push('- Keep ' + s.keep.name + ' only: ₩' + money(s.monthlyOne) + ' / month, saving ₩' + money(s.savedAnnual) + ' a year');
      }
      out.push('- Everything on free tiers: ₩0, saving ₩' + money(t.annual) + ' a year');
      out.push('');
      out.push('Calculated with the free AI cost calculator by BACOI: https://bacoi-server.github.io/BACOI-Agent/tools/ai-cost-calculator/en/');
    } else {
      out.push('# 내 AI 구독료');
      out.push('');
      (rows || []).forEach(function (r) {
        out.push('- ' + r.name + ': ' + (r.cur === 'KRW' ? '₩' + money(r.price) : '$' + r.price) + ' / 월');
      });
      out.push('');
      out.push('- 합계: 월 ₩' + money(t.monthly) + ' · 연 ₩' + money(t.annual) + ' (환율 ₩' + money(t.rate) + '/달러)');
      if (s.keep) {
        out.push('- ' + s.keep.name + ' 하나만 유지: 월 ₩' + money(s.monthlyOne) + ', 연 ₩' + money(s.savedAnnual) + ' 절약');
      }
      out.push('- 전부 무료 대체: 월 ₩0, 연 ₩' + money(t.annual) + ' 절약');
      out.push('');
      out.push('무료 AI 구독료 계산기(바코이): https://bacoi-server.github.io/BACOI-Agent/tools/ai-cost-calculator/');
    }
    return out.join('\n');
  }

  return {
    SERVICES: SERVICES,
    ALT: ALT,
    num: num,
    rate: rate,
    money: money,
    totals: totals,
    monthlyOf: monthlyOf,
    strategy: strategy,
    overlaps: overlaps,
    altFor: altFor,
    report: report
  };
});
