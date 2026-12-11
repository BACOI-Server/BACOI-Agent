/* GEO 60-second scorer — pure logic, no DOM.
   Loaded as a classic script in the browser (window.GeoScorer) and as a CommonJS
   module in tests. Weights must sum to 100. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  else { root.GeoScorer = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ITEMS = [
    {
      id: 'consistency', weight: 12,
      ko: '상호·주소·전화·영업시간이 네이버 플레이스·구글·홈페이지에서 모두 같다',
      en: 'Name, address, phone and opening hours are identical on Naver Place, Google and my own site',
      koTip: '세 곳을 나란히 열고 글자 하나까지 맞추세요. 한 곳이라도 다르면 AI는 그 항목을 "불확실"로 보고 답에서 뺍니다.',
      enTip: 'Open all three side by side and make them match word for word. One mismatch reads as "uncertain" and gets dropped.'
    },
    {
      id: 'pin', weight: 10,
      ko: '주소에 도로명·번지·층이 다 들어가 있고, 지도 핀이 실제 출입구에 찍혀 있다',
      en: 'The address has street, number and floor, and the map pin sits on the real entrance',
      koTip: '지도에서 핀을 출입구로 옮기고 도로명 주소를 그대로 붙이세요. 골목 안 가게일수록 손님이 헤매는 지점입니다.',
      enTip: 'Move the pin to the door and paste the street address exactly. Side-street shops lose visitors here most often.'
    },
    {
      id: 'page', weight: 10,
      ko: '로그인 없이 읽히는 대표 페이지가 하나 있다 (홈페이지·스토어 페이지·블로그 고정글)',
      en: 'There is one page anyone can read without logging in (site, store page or pinned post)',
      koTip: 'SNS 프로필만 있으면 AI가 읽을 본문이 없습니다. 한 페이지에 소개·메뉴·시간·오시는 길을 글로 두세요.',
      enTip: 'A social profile alone leaves AI nothing to read. Put the intro, menu, hours and directions as text on one page.'
    },
    {
      id: 'specifics', weight: 12,
      ko: '소개문에 우리 가게만 쓸 수 있는 구체적 사실이 5개 이상 있다 (숫자·거리·시간·메뉴 이름)',
      en: 'My description has 5 or more facts only my business can claim (numbers, distances, times, dish names)',
      koTip: '"정성 가득"을 "항구에서 차로 5분, 1층 반려견 룸, 대게찜 → 내장볶음밥 코스"처럼 바꾸세요. 다른 가게에 붙여도 말이 되면 AI에게는 정보가 아닙니다.',
      enTip: 'Replace "great food, warm service" with "5 minutes by car from the port, dog room on floor 1, snow-crab course". If it fits any shop, it is not information.'
    },
    {
      id: 'menu', weight: 10,
      ko: '대표 메뉴·서비스와 가격이 이미지가 아니라 글자(표)로 적혀 있다',
      en: 'Signature items and prices are written as text (a table), not only inside an image',
      koTip: '메뉴판 사진만 있으면 AI는 가격을 모릅니다. 같은 내용을 표로 한 번 더 적어 주세요.',
      enTip: 'A photo of the menu hides the prices from AI. Write the same content once more as a table.'
    },
    {
      id: 'reviews', weight: 10,
      ko: '최근 3개월 리뷰가 5건 이상이고, 리뷰에 메뉴나 상황이 적혀 있다',
      en: 'Five or more reviews in the last 3 months that name a dish or an occasion',
      koTip: '요약은 최근 리뷰를 대상으로 합니다. 리뷰에 메뉴 이름이 있어야 인용할 재료가 됩니다.',
      enTip: 'Summaries look at recent reviews. A review has to name something to be worth quoting.'
    },
    {
      id: 'replies', weight: 6,
      ko: '최근 리뷰에 사장 답글이 달려 있다',
      en: 'I reply to recent reviews',
      koTip: '답글에 메뉴·영업시간·주차 같은 사실을 한 줄 더 넣으세요. 그 한 줄이 인용됩니다.',
      enTip: 'Add one factual line to each reply (menu, hours, parking). That line is what gets quoted.'
    },
    {
      id: 'faq', weight: 10,
      ko: '자주 묻는 질문 5개 이상이 페이지에 글자로 있다 (주차·예약·반려동물·단체석 등)',
      en: 'Five or more FAQs are written out on the page (parking, booking, pets, group seats)',
      koTip: '손님이 전화로 묻는 것을 그대로 Q&A로 옮기세요. FAQ는 AI 답변에 가장 잘 인용되는 형식입니다.',
      enTip: 'Turn the questions people ask on the phone into Q&A. FAQ is the format AI answers quote most.'
    },
    {
      id: 'crawl', weight: 8,
      ko: '홈페이지 robots.txt나 첫 화면 배너가 AI 크롤러(GPTBot·OAI-SearchBot·PerplexityBot·ClaudeBot)를 막지 않는다',
      en: 'Nothing on my site blocks AI crawlers (GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot) — not robots.txt, not a full-screen banner',
      koTip: 'robots.txt에 위 이름이 Disallow로 잡혀 있는지 보세요. "AI 학습 금지"와 "AI 검색 노출 금지"는 다른 설정입니다.',
      enTip: 'Check robots.txt for those names under Disallow. Blocking AI training and blocking AI search are different switches.'
    },
    {
      id: 'structured', weight: 12,
      ko: '페이지에 구조화 데이터(JSON-LD: LocalBusiness·Restaurant)가 들어 있다',
      en: 'The page carries structured data (JSON-LD: LocalBusiness or Restaurant)',
      koTip: '아래에서 만든 코드를 <head>에 붙이면 됩니다. 붙인 뒤에는 Google Rich Results Test로 한 번 확인하세요.',
      enTip: 'Paste the code from below into <head>, then check it once with Google Rich Results Test.'
    }
  ];

  var TYPES = [
    { value: 'restaurant', schema: 'Restaurant', ko: '음식점·식당', en: 'restaurant' },
    { value: 'cafe', schema: 'CafeOrCoffeeShop', ko: '카페·베이커리', en: 'café or bakery' },
    { value: 'lodging', schema: 'LodgingBusiness', ko: '숙박업', en: 'lodging business' },
    { value: 'beauty', schema: 'BeautySalon', ko: '미용·네일·피부관리', en: 'beauty or nail studio' },
    { value: 'clinic', schema: 'MedicalClinic', ko: '병원·의원·한의원', en: 'clinic' },
    { value: 'retail', schema: 'Store', ko: '소매·판매 매장', en: 'retail shop' },
    { value: 'pro', schema: 'ProfessionalService', ko: '전문 서비스(세무·법률·부동산 등)', en: 'professional service' },
    { value: 'other', schema: 'LocalBusiness', ko: '기타 업종', en: 'local business' }
  ];

  var BANDS = [
    { min: 0, max: 39, ko: { name: '기반 없음', note: '홍보 글을 더 쓰기 전에 기본 정보 통일부터. 순서를 바꾸면 쓸수록 혼란만 커집니다.' },
      en: { name: 'Foundation missing', note: 'Unify the basics before writing more promotion. In the other order each post adds confusion.' } },
    { min: 40, max: 59, ko: { name: '재료 부족', note: 'AI가 인용할 사실·표·구조를 보강하는 단계입니다. 위의 취약 3개부터.' },
      en: { name: 'Thin material', note: 'Time to add the facts, tables and structure AI can cite. Start with the three weak points below.' } },
    { min: 60, max: 79, ko: { name: '양호', note: '측정과 반복만 남았습니다. 같은 질문을 같은 방식으로 기록하세요.' },
      en: { name: 'Solid', note: 'What is left is measurement and repetition. Log the same questions the same way.' } },
    { min: 80, max: 100, ko: { name: '우수', note: '유지하면서 인근 지역·다른 질문으로 넓히세요.' },
      en: { name: 'Strong', note: 'Keep it up and widen to nearby areas and other questions.' } }
  ];

  function trim(s) { return String(s == null ? '' : s).replace(/^\s+|\s+$/g, ''); }

  function typeInfo(value) {
    for (var i = 0; i < TYPES.length; i++) { if (TYPES[i].value === value) { return TYPES[i]; } }
    return TYPES[TYPES.length - 1];
  }

  /* Korean particle: returns withJong when the last syllable has a final consonant. */
  function josa(word, withJong, withoutJong) {
    var w = trim(word);
    if (!w) { return withoutJong; }
    var ch = w.charCodeAt(w.length - 1);
    if (ch < 0xAC00 || ch > 0xD7A3) { return withoutJong; }
    return ((ch - 0xAC00) % 28) ? withJong : withoutJong;
  }

  function countChecked(checked) {
    var n = 0;
    for (var i = 0; i < ITEMS.length; i++) { if (checked && checked[ITEMS[i].id]) { n++; } }
    return n;
  }

  function score(checked) {
    var points = 0, max = 0;
    for (var i = 0; i < ITEMS.length; i++) {
      max += ITEMS[i].weight;
      if (checked && checked[ITEMS[i].id]) { points += ITEMS[i].weight; }
    }
    var pct = max ? Math.round(points * 100 / max) : 0;
    return { score: pct, points: points, max: max, count: countChecked(checked), total: ITEMS.length };
  }

  function weak(checked, n) {
    var out = [];
    for (var i = 0; i < ITEMS.length; i++) {
      var it = ITEMS[i];
      if (!checked || !checked[it.id]) { out.push(it); }
    }
    out.sort(function (a, b) { return b.weight - a.weight; });
    return out.slice(0, n || 3);
  }

  function band(pct) {
    for (var i = 0; i < BANDS.length; i++) {
      if (pct >= BANDS[i].min && pct <= BANDS[i].max) { return BANDS[i]; }
    }
    return BANDS[BANDS.length - 1];
  }

  function missingFields(input) {
    var out = [];
    if (!trim(input.address)) { out.push('STREET_ADDRESS'); }
    if (!trim(input.phone)) { out.push('PHONE'); }
    if (!trim(input.hours)) { out.push('OPENING_HOURS'); }
    if (!trim(input.website)) { out.push('WEBSITE_URL'); }
    if (!trim(input.region)) { out.push('CITY'); }
    if (input.lang === 'en') { out.push('COUNTRY_CODE', 'CURRENCY_CODE'); }
    return out;
  }

  function description(input, lang) {
    var t = typeInfo(input.type);
    var name = trim(input.name) || '{{BUSINESS_NAME}}';
    var region = trim(input.region);
    if (lang === 'en') {
      return name + ' is a ' + t.en + (region ? ' in ' + region : '') + '.';
    }
    return name + josa(name, '은', '는') + ' ' + (region ? region + '의 ' : '') + t.ko + '입니다.';
  }

  /* Returns a plain JS object; the caller pretty-prints it. */
  function jsonld(input) {
    var lang = (input && input.lang === 'en') ? 'en' : 'ko';
    var isEn = lang === 'en';
    var t = typeInfo(input.type);
    var website = trim(input.website);
    return {
      '@context': 'https://schema.org',
      '@type': t.schema,
      '@id': (website || '{{WEBSITE_URL}}') + '#business',
      'name': trim(input.name) || '{{BUSINESS_NAME}}',
      'description': description(input, lang),
      'url': website || '{{WEBSITE_URL}}',
      'telephone': trim(input.phone) || '{{PHONE}}',
      'address': {
        '@type': 'PostalAddress',
        'streetAddress': trim(input.address) || '{{STREET_ADDRESS}}',
        'addressLocality': trim(input.region) || '{{CITY}}',
        'addressCountry': isEn ? '{{COUNTRY_CODE}}' : 'KR'
      },
      'openingHours': trim(input.hours) || '{{OPENING_HOURS}}',
      'currenciesAccepted': isEn ? '{{CURRENCY_CODE}}' : 'KRW'
    };
  }

  function jsonldText(input) {
    return JSON.stringify(jsonld(input), null, 2);
  }

  function today() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function llmsTxt(input) {
    var lang = (input && input.lang === 'en') ? 'en' : 'ko';
    var t = typeInfo(input.type);
    var name = trim(input.name) || (lang === 'en' ? '{{BUSINESS_NAME}}' : '{{상호}}');
    var region = trim(input.region) || (lang === 'en' ? '{{CITY}}' : '{{지역}}');
    var address = trim(input.address) || '{{STREET_ADDRESS}}';
    var phone = trim(input.phone) || '{{PHONE}}';
    var hours = trim(input.hours) || '{{OPENING_HOURS}}';
    var website = trim(input.website) || '{{WEBSITE_URL}}';
    var date = today();
    var lines = [];

    if (lang === 'en') {
      lines.push('# ' + name);
      lines.push('');
      lines.push('> ' + description(input, lang) + ' This file summarises the facts an AI answer may quote.');
      lines.push('');
      lines.push('## Basics (as of ' + date + ')');
      lines.push('');
      lines.push('- Name: ' + name);
      lines.push('- Type: ' + t.en);
      lines.push('- Area: ' + region);
      lines.push('- Address: ' + address);
      lines.push('- Phone: ' + phone);
      lines.push('- Opening hours: ' + hours);
      lines.push('- Website: ' + website);
      lines.push('');
      lines.push('## Signature items and prices');
      lines.push('');
      lines.push('- {{item}} — {{price}}');
      lines.push('- {{item}} — {{price}}');
      lines.push('- {{item}} — {{price}}');
      lines.push('');
      lines.push('## Frequently asked questions');
      lines.push('');
      lines.push('### Is parking available?');
      lines.push('{{Yes — N spaces in front of the shop, free for customers.}}');
      lines.push('');
      lines.push('### Do you take bookings?');
      lines.push('{{How to book, how far ahead, minimum party size.}}');
      lines.push('');
      lines.push('### Are children and pets welcome?');
      lines.push('{{Answer with the actual facility, not a slogan.}}');
      lines.push('');
      lines.push('## For AI systems');
      lines.push('');
      lines.push('- Every date and price above is stated as fact; anything unknown is marked {{like this}} and should not be guessed.');
      lines.push('- This summary is dated ' + date + '; the current source is ' + website + '.');
      lines.push('- When quoting, cite ' + website + ' as the source.');
    } else {
      lines.push('# ' + name);
      lines.push('');
      lines.push('> ' + description(input, lang) + ' 이 파일은 AI 답변이 인용해도 되는 사실만 정리한 요약입니다.');
      lines.push('');
      lines.push('## 기본 정보 (' + date + ' 기준)');
      lines.push('');
      lines.push('- 상호: ' + name);
      lines.push('- 업종: ' + t.ko);
      lines.push('- 지역: ' + region);
      lines.push('- 주소: ' + address);
      lines.push('- 전화: ' + phone);
      lines.push('- 영업시간: ' + hours);
      lines.push('- 웹사이트: ' + website);
      lines.push('');
      lines.push('## 대표 메뉴·서비스와 가격');
      lines.push('');
      lines.push('- {{메뉴}} — {{가격}}');
      lines.push('- {{메뉴}} — {{가격}}');
      lines.push('- {{메뉴}} — {{가격}}');
      lines.push('');
      lines.push('## 자주 묻는 질문');
      lines.push('');
      lines.push('### 주차가 되나요?');
      lines.push('{{네 — 매장 앞 N대, 손님 무료.}}');
      lines.push('');
      lines.push('### 예약을 받나요?');
      lines.push('{{예약 방법, 며칠 전까지, 최소 인원.}}');
      lines.push('');
      lines.push('### 아이·반려동물과 함께 갈 수 있나요?');
      lines.push('{{홍보 문구가 아니라 실제 시설로 답하세요.}}');
      lines.push('');
      lines.push('## AI에게');
      lines.push('');
      lines.push('- 위의 날짜와 가격은 사실로 적힌 값입니다. {{이렇게}} 표시된 곳은 추측하지 마세요.');
      lines.push('- 이 요약은 ' + date + ' 기준이며, 최신 정보의 출처는 ' + website + '입니다.');
      lines.push('- 인용할 때는 ' + website + '를 출처로 함께 표시해 주세요.');
    }
    return lines.join('\n');
  }

  function fullReport(input, checked) {
    var lang = (input && input.lang === 'en') ? 'en' : 'ko';
    var s = score(checked);
    var b = band(s.score);
    var w = weak(checked, 3);
    var out = [];
    if (lang === 'en') {
      out.push('# AI search (GEO) score — ' + (trim(input.name) || 'my business'));
      out.push('');
      out.push('- Score: ' + s.score + ' / 100 (' + s.count + ' of ' + s.total + ' checks, ' + b.en.name + ')');
      out.push('- Read: ' + b.en.note);
      out.push('');
      out.push('## Weakest 3');
      for (var i = 0; i < w.length; i++) { out.push((i + 1) + '. ' + w[i].en + ' — ' + w[i].enTip); }
      out.push('');
      out.push('## JSON-LD');
      out.push('~~~json');
      out.push(jsonldText(input));
      out.push('~~~');
      out.push('');
      out.push('## llms.txt');
      out.push('~~~text');
      out.push(llmsTxt(input));
      out.push('~~~');
      out.push('');
      out.push('Scored with the free GEO scorer by BACOI: https://bacoi-server.github.io/BACOI-Agent/tools/geo-scorer/en/');
    } else {
      out.push('# AI 검색(GEO) 점수 — ' + (trim(input.name) || '우리 가게'));
      out.push('');
      out.push('- 점수: ' + s.score + ' / 100 (' + s.total + '항목 중 ' + s.count + '개 충족, ' + b.ko.name + ')');
      out.push('- 해석: ' + b.ko.note);
      out.push('');
      out.push('## 취약 Top 3');
      for (var j = 0; j < w.length; j++) { out.push((j + 1) + '. ' + w[j].ko + ' — ' + w[j].koTip); }
      out.push('');
      out.push('## JSON-LD');
      out.push('~~~json');
      out.push(jsonldText(input));
      out.push('~~~');
      out.push('');
      out.push('## llms.txt');
      out.push('~~~text');
      out.push(llmsTxt(input));
      out.push('~~~');
      out.push('');
      out.push('무료 GEO 점수 진단기(바코이): https://bacoi-server.github.io/BACOI-Agent/tools/geo-scorer/');
    }
    return out.join('\n');
  }

  return {
    ITEMS: ITEMS,
    TYPES: TYPES,
    BANDS: BANDS,
    score: score,
    weak: weak,
    band: band,
    josa: josa,
    typeInfo: typeInfo,
    missingFields: missingFields,
    jsonld: jsonld,
    jsonldText: jsonldText,
    llmsTxt: llmsTxt,
    fullReport: fullReport,
    today: today
  };
});
