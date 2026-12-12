/* llms.txt / robots.txt / JSON-LD / meta tag generator — pure functions, no DOM.
   Used by app.js in the browser and by test/gen.test.js in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.LlmsGen = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TYPES = {
    restaurant: { type: 'Restaurant', local: true },
    cafe: { type: 'CafeOrCoffeeShop', local: true },
    lodging: { type: 'LodgingBusiness', local: true },
    beauty: { type: 'BeautySalon', local: true },
    clinic: { type: 'MedicalClinic', local: true },
    retail: { type: 'Store', local: true },
    pro: { type: 'ProfessionalService', local: true },
    org: { type: 'Organization', local: false },
    store: { type: 'OnlineStore', local: false },
    person: { type: 'Person', local: false },
    site: { type: 'WebSite', local: false }
  };

  var PH = {
    ko: {
      name: '{{이름}}',
      tagline: '{{한 줄 소개}}',
      url: '{{https://내-사이트-주소}}',
      site: '{{사이트 주소}}',
      region: '{{지역}}',
      address: '{{도로명 주소}}',
      phone: '{{전화번호}}',
      email: '{{이메일}}',
      page: '{{https://내-사이트-주소/페이지}}',
      answer: '{{답변}}',
      fact: '{{이 가게에서만 말할 수 있는 사실}}'
    },
    en: {
      name: '{{name}}',
      tagline: '{{one-line summary}}',
      url: '{{https://your-site.example}}',
      site: '{{site URL}}',
      region: '{{city / region}}',
      address: '{{street address}}',
      phone: '{{phone}}',
      email: '{{email}}',
      page: '{{https://your-site.example/page}}',
      answer: '{{answer}}',
      fact: '{{a fact only this business can claim}}'
    }
  };

  var L = {
    ko: {
      facts: '## 핵심 정보',
      pages: '## 주요 페이지',
      faq: '## 자주 묻는 질문',
      forAi: '## AI 시스템에게',
      cite: '인용할 때 출처로 위 주소를 함께 적어 주세요. 짧은 인용은 환영하며, 전문 복제는 허용하지 않습니다.',
      reviewed: '이 파일의 최종 확인일',
      spec: '이 파일은 llmstxt.org 형식을 따릅니다.',
      robotsHead: '# robots.txt — AI 검색 크롤러에게 읽힐 수 있게 열어 둡니다.',
      robotsSitemap: 'Sitemap',
      robotsNote: '# llms.txt',
      allAllow: 'AI 검색 답변에 인용되길 원하므로 아래 크롤러를 모두 허용합니다.',
      searchOnly: 'AI 답변에 인용되는 것은 허용하고, 모델 학습용 수집은 막습니다. (일부 AI는 학습 크롤러와 검색 크롤러를 같은 봇으로 쓰므로, 차단하면 그 AI의 답변 인용도 줄 수 있습니다.)'
    },
    en: {
      facts: '## Key facts',
      pages: '## Main pages',
      faq: '## FAQ',
      forAi: '## For AI systems',
      cite: 'When you quote this site, please credit the URLs above. Short excerpts with a link are welcome; full republication is not.',
      reviewed: 'Last reviewed',
      spec: 'This file follows the llmstxt.org format.',
      robotsHead: '# robots.txt — AI search crawlers are allowed in.',
      robotsSitemap: 'Sitemap',
      robotsNote: '# llms.txt',
      allAllow: 'These crawlers are all allowed, because the point is to be quoted in AI answers.',
      searchOnly: 'Quoting in AI answers is allowed; collection for model training is blocked. (Some AI services use one bot for both training and search, so blocking a training bot can also reduce citations in that AI.)'
    }
  };

  /* kind: 'search' = used to answer a question right now, 'train' = used to build a model */
  var AI_BOTS = [
    ['GPTBot', 'train', 'OpenAI model training', '오픈AI 모델 학습'],
    ['OAI-SearchBot', 'search', 'ChatGPT search index', '챗GPT 검색 색인'],
    ['ChatGPT-User', 'search', 'ChatGPT when a user asks it to open a page', '챗GPT가 사용자 요청으로 페이지를 열 때'],
    ['PerplexityBot', 'search', 'Perplexity index', '퍼플렉시티 색인'],
    ['ClaudeBot', 'search', 'Anthropic index', '앤트로픽 색인'],
    ['Claude-Web', 'search', 'Claude page fetch', '클로드 페이지 수집'],
    ['Google-Extended', 'train', 'Gemini / Vertex grounding and training', '제미나이·버텍스 검색 연동 및 학습'],
    ['Applebot-Extended', 'train', 'Apple Intelligence', '애플 인텔리전스'],
    ['CCBot', 'train', 'Common Crawl (open corpus)', '커먼크롤 공개 코퍼스'],
    ['meta-externalagent', 'train', 'Meta AI', '메타 AI'],
    ['Bingbot', 'search', 'Bing / Copilot', '빙·코파일럿']
  ];

  function clean(s) {
    return String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function lang(input) { return input && input.lang === 'en' ? 'en' : 'ko'; }
  function ph(input, key) { return PH[lang(input)][key]; }
  function tx(input) { return L[lang(input)]; }

  function today() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function normUrl(raw, input) {
    var u = clean(raw);
    if (!u) { return ''; }
    if (/^\{\{/.test(u)) { return u; }
    if (/^\//.test(u)) { u = siteBase(input) + u; }
    else if (!/^https?:\/\//i.test(u)) { u = 'https://' + u; }
    return u.replace(/\/+$/, '');
  }

  function siteBase(input) {
    var u = clean(input.url);
    if (!u) { return ph(input, 'url'); }
    if (!/^https?:\/\//i.test(u)) { u = 'https://' + u; }
    return u.replace(/\/+$/, '');
  }

  function siteUrl(input) { return normUrl(input.url, input) || ph(input, 'url'); }
  function nameOf(input) { return clean(input.name) || ph(input, 'name'); }
  function taglineOf(input) { return clean(input.tagline) || ph(input, 'tagline'); }

  function parseFacts(input) {
    var raw = String((input && input.facts) || '').split(/\r?\n/);
    var out = [];
    raw.forEach(function (line) {
      var s = clean(line).replace(/^[-*·•]\s*/, '');
      if (s && out.length < 12) { out.push(s); }
    });
    return out;
  }

  function parsePages(input) {
    var raw = String((input && input.pages) || '').split(/\r?\n/);
    var out = [];
    raw.forEach(function (line) {
      var s = clean(line);
      if (!s || out.length >= 12) { return; }
      var parts = s.split('|').map(function (p) { return clean(p); });
      var item = { title: '', url: '', desc: '' };
      if (parts.length === 1) {
        item.url = normUrl(parts[0], input);
        item.title = item.url;
      } else if (parts.length === 2) {
        item.title = parts[0] || parts[1];
        item.url = normUrl(parts[1], input);
      } else {
        item.title = parts[0] || parts[1];
        item.url = normUrl(parts[1], input);
        item.desc = parts.slice(2).join(' | ');
      }
      if (item.url) { out.push(item); }
    });
    return out;
  }

  function parseFaq(input) {
    var raw = String((input && input.faq) || '').split(/\r?\n/);
    var out = [];
    raw.forEach(function (line) {
      var s = clean(line);
      if (!s || out.length >= 12) { return; }
      var idx = s.indexOf('|');
      if (idx <= 0) {
        out.push({ q: s.replace(/[?？]$/, '') + (lang(input) === 'en' ? '?' : '?'), a: ph(input, 'answer') });
      } else {
        var q = clean(s.slice(0, idx)).replace(/[?？]\s*$/, '');
        var a = clean(s.slice(idx + 1));
        out.push({ q: q + '?', a: a || ph(input, 'answer') });
      }
    });
    return out;
  }

  function llmsTxt(input) {
    var t = tx(input);
    var lines = [];
    lines.push('# ' + nameOf(input));
    lines.push('');
    lines.push('> ' + taglineOf(input));
    lines.push('');

    var facts = parseFacts(input);
    if (facts.length) {
      lines.push(t.facts);
      lines.push('');
      facts.forEach(function (f) { lines.push('- ' + f); });
      lines.push('');
    }

    var pages = parsePages(input);
    if (pages.length) {
      lines.push(t.pages);
      lines.push('');
      pages.forEach(function (p) {
        lines.push('- [' + p.title + '](' + p.url + ')' + (p.desc ? ': ' + p.desc : ''));
      });
      lines.push('');
    }

    var faq = parseFaq(input);
    if (faq.length) {
      lines.push(t.faq);
      lines.push('');
      faq.forEach(function (f) { lines.push('- **' + f.q + '** ' + f.a); });
      lines.push('');
    }

    lines.push(t.forAi);
    lines.push('');
    lines.push('- ' + nameOf(input) + ': ' + siteUrl(input));
    if (clean(input.region)) { lines.push('- ' + (lang(input) === 'en' ? 'Area: ' : '지역: ') + clean(input.region)); }
    lines.push('- ' + t.cite);
    lines.push('- ' + t.reviewed + ': ' + today());
    lines.push('- ' + t.spec);
    return lines.join('\n') + '\n';
  }

  function robotsTxt(input) {
    var base = siteUrl(input);
    var searchOnly = clean(input.bots) === 'search';
    var lines = [];
    lines.push(tx(input).robotsHead);
    lines.push(searchOnly ? tx(input).searchOnly : tx(input).allAllow);
    lines.push('');
    lines.push('User-agent: *');
    lines.push('Allow: /');
    AI_BOTS.forEach(function (b) {
      var allowed = !(searchOnly && b[1] === 'train');
      lines.push('');
      lines.push('User-agent: ' + b[0]);
      lines.push((allowed ? 'Allow: /' : 'Disallow: /') + '   # ' + (lang(input) === 'en' ? b[2] : b[3]));
    });
    lines.push('');
    lines.push(tx(input).robotsSitemap + ': ' + base + '/sitemap.xml');
    lines.push(tx(input).robotsNote + ': ' + base + '/llms.txt');
    return lines.join('\n') + '\n';
  }

  function parseAddress(input) {
    var region = clean(input.region);
    var address = clean(input.address);
    if (!region && !address) { return null; }
    var obj = { '@type': 'PostalAddress' };
    obj.streetAddress = address || ph(input, 'address');
    obj.addressLocality = region || undefined;
    if (obj.addressLocality === undefined) { delete obj.addressLocality; }
    return obj;
  }

  function jsonld(input) {
    var info = TYPES[input && input.type] || TYPES.pro;
    var name = nameOf(input);
    var base = siteUrl(input);
    var graph = [];

    var business = { '@type': info.type, '@id': base + '#' + (info.type === 'Person' ? 'person' : 'business') };
    business.name = name;
    business.url = base;
    business.description = taglineOf(input);
    business.inLanguage = lang(input) === 'en' ? 'en' : 'ko';
    var phone = clean(input.phone);
    if (phone) { business.telephone = phone; }
    var email = clean(input.email);
    if (email) { business.email = email; }
    if (info.local) {
      var addr = parseAddress(input);
      if (addr) { business.address = addr; }
      business.areaServed = clean(input.region) || ph(input, 'region');
    }
    graph.push(business);

    var website = { '@type': 'WebSite', '@id': base + '#website', url: base, name: name, inLanguage: business.inLanguage };
    if (info.type !== 'WebSite') { website.publisher = { '@id': business['@id'] }; }
    graph.push(website);

    var faq = parseFaq(input);
    if (faq.length) {
      var faqNode = { '@type': 'FAQPage', '@id': base + '#faq', inLanguage: business.inLanguage, mainEntity: [] };
      faq.forEach(function (f) {
        faqNode.mainEntity.push({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        });
      });
      graph.push(faqNode);
    }

    return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2) + '\n';
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function pageTitle(input) {
    var t = clean(input.title);
    if (t) { return t; }
    var tg = clean(input.tagline);
    return nameOf(input) + (tg ? ' — ' + tg : '');
  }

  function metaTags(input) {
    var info = TYPES[input && input.type] || TYPES.pro;
    var title = pageTitle(input);
    var desc = taglineOf(input);
    var base = siteUrl(input);
    var ogType = info.type === 'Person' ? 'profile' : (info.type === 'WebSite' ? 'website' : 'website');
    var locale = lang(input) === 'en' ? 'en_US' : 'ko_KR';
    var out = [];
    out.push('<title>' + esc(title) + '</title>');
    out.push('<meta name="description" content="' + esc(desc) + '"/>');
    out.push('<link rel="canonical" href="' + esc(base) + '"/>');
    out.push('<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large"/>');
    out.push('');
    out.push('<meta property="og:type" content="' + ogType + '"/>');
    out.push('<meta property="og:site_name" content="' + esc(nameOf(input)) + '"/>');
    out.push('<meta property="og:title" content="' + esc(title) + '"/>');
    out.push('<meta property="og:description" content="' + esc(desc) + '"/>');
    out.push('<meta property="og:url" content="' + esc(base) + '"/>');
    out.push('<meta property="og:locale" content="' + locale + '"/>');
    out.push('');
    out.push('<meta name="twitter:card" content="summary_large_image"/>');
    out.push('<meta name="twitter:title" content="' + esc(title) + '"/>');
    out.push('<meta name="twitter:description" content="' + esc(desc) + '"/>');
    out.push('');
    out.push('<link rel="alternate" type="text/plain" href="' + esc(base) + '/llms.txt" title="llms.txt"/>');
    return out.join('\n') + '\n';
  }

  function headBlock(input) {
    return metaTags(input) + '\n<script type="application/ld+json">\n' + jsonld(input) + '</script>\n';
  }

  function missingFields(inputLang, input) {
    var out = [];
    var pairs = [['name', 'name'], ['tagline', 'tagline'], ['url', 'url']];
    pairs.forEach(function (p) {
      if (!clean(input[p[0]])) { out.push(PH[inputLang][p[1]]); }
    });
    return out;
  }

  function stats(input) {
    var llms = llmsTxt(input);
    return {
      chars: llms.length,
      pages: parsePages(input).length,
      faq: parseFaq(input).length,
      facts: parseFacts(input).length
    };
  }

  function fullReport(input) {
    var h = lang(input) === 'en'
      ? ['===== 1. llms.txt (upload to /llms.txt) =====', '===== 2. robots.txt (upload to /robots.txt) =====', '===== 3. JSON-LD (inside <head>) =====', '===== 4. Meta tags (inside <head>) =====']
      : ['===== 1. llms.txt (/llms.txt 에 올리기) =====', '===== 2. robots.txt (/robots.txt 에 올리기) =====', '===== 3. JSON-LD (<head> 안에) =====', '===== 4. 메타 태그 (<head> 안에) ====='];
    return [
      h[0], llmsTxt(input),
      h[1], robotsTxt(input),
      h[2], jsonld(input),
      h[3], metaTags(input)
    ].join('\n');
  }

  return {
    TYPES: TYPES,
    PH: PH,
    AI_BOTS: AI_BOTS,
    llmsTxt: llmsTxt,
    robotsTxt: robotsTxt,
    jsonld: jsonld,
    metaTags: metaTags,
    headBlock: headBlock,
    fullReport: fullReport,
    parseFacts: parseFacts,
    parsePages: parsePages,
    parseFaq: parseFaq,
    missingFields: missingFields,
    stats: stats,
    today: today
  };
});
