/* 락앤런 기록실 — 아임웹 코드 위젯용 (데이터: 같은 폴더의 data/)
   사용: <div class="rr-app" data-view="all" data-series="JTR"></div><script src=".../embed.js"></script>
   data-view: all | stats | hof | search | cp  */
(function () {
  if (window.__rrLoaded) { window.__rrInit && window.__rrInit(); return; }
  window.__rrLoaded = true;
  var me = document.currentScript || [].slice.call(document.querySelectorAll('script[src*="embed.js"]')).pop();
  var BASE = me.src.replace(/[^/]*(\?.*)?$/, '');
  var VER = (me.src.match(/[?&]v=([^&]+)/) || [])[1] || '';
  if (!document.querySelector('link[data-rr]')) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = BASE + 'embed.css' + (VER ? '?v=' + VER : ''); l.setAttribute('data-rr', '1'); document.head.appendChild(l);
  }
  var cache = {};
  function getJSON(u) { return cache[u] || (cache[u] = fetch(BASE + 'data/' + u + (VER ? '?v=' + VER : '')).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); })); }

  // ---------- 유틸 ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(sec) { if (sec == null) return '-'; var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function fmtHM(sec) { if (sec == null) return '-'; var h = Math.floor(sec / 3600), m = Math.round(sec % 3600 / 60); if (m === 60) { h++; m = 0; } return h + '시간 ' + (m < 10 ? '0' : '') + m + '분'; }
  function num(n) { return n == null ? '-' : Number(n).toLocaleString('ko-KR'); }
  function pct(n) { return n == null ? '-' : (Math.round(n * 10) / 10) + '%'; }
  function median(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }); var h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }
  function year(d) { return (d || '').slice(0, 4); }
  function gName(g) { return g === 'M' ? '남' : g === 'F' ? '여' : '-'; }
  var STATUS = { FIN: '완주', DNF: 'DNF', DSQ: 'DSQ' };
  function statusBadge(st, arrived) { return st === 'FIN' ? '<span class="rr-badge fin">완주</span>' : '<span class="rr-badge dnf">' + esc(STATUS[st] || st) + '</span>'; }
  var FAMILY_LABEL = { 'JTR-100M': 'JTR Miler', 'JTR-100M-RELAY': 'JTR Miler Relay', 'JTR-100K': 'JTR 100', 'JTR-70K': 'JTR 70', 'JTR-38J': 'JTR 40J', 'JTR-38P': 'JTR 38P', 'JTR-20K': 'JTR 20', 'JTR-5K': 'JTR 5', 'JTR-4K-VT': 'JTR 4K-VT', 'CANI-3K': '캐니크로스 3K', 'CANI-DOG6K': '도그트레킹 6K', 'CV-18K': '18K', 'JA-16K': '16K', 'JA-6K': '6K', 'NH-12K': '12K', 'NH-24K': '24K (2025)', 'NH-12K-2025': '12K (2025)' };
  // 거리순이 아니라 정해진 순서로 보여줄 코스 (작은 수가 먼저)
  var FAMILY_ORDER = { 'CANI-3K': 1, 'CANI-DOG6K': 2 };
  function famDist(key) { var m = key.match(/-(?:DOG)?(\d+(?:\.\d+)?)(M\b|M-)?/); if (!m) return 0; return +m[1] * (m[2] ? 1.609 : 1) + (/RELAY/.test(key) ? -0.5 : 0) + (/J$/.test(key) ? 0.1 : 0) + (/-\d{4}$/.test(key) ? -0.01 : 0); }

  // ---------- 차트 (단일 계열 막대) ----------
  function barChart(items, o) {
    o = o || {}; var W = (window.innerWidth || 800) < 720 ? 360 : 640, H = o.h || 200, pl = 8, pr = 8, pt = 22, pb = 40;
    var max = o.max || Math.max.apply(null, items.map(function (d) { return d.v || 0; }).concat([1]));
    var n = items.length, bw = Math.min(56, (W - pl - pr) / n * 0.6), step = (W - pl - pr) / n;
    var y = function (v) { return pt + (H - pt - pb) * (1 - v / max); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title || '') + '">';
    [0.5, 1].forEach(function (f) { s += '<line class="grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(max * f) + '" y2="' + y(max * f) + '"/>'; });
    s += '<line stroke="#ccc" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
    items.forEach(function (d, i) {
      var cx = pl + step * i + step / 2, x = cx - bw / 2, yy = y(d.v || 0), hh = Math.max(0, y(0) - yy);
      var r = Math.min(4, hh, bw / 2);
      var path = hh > 0 ? 'M' + x + ',' + y(0) + 'V' + (yy + r) + 'Q' + x + ',' + yy + ' ' + (x + r) + ',' + yy + 'H' + (x + bw - r) + 'Q' + (x + bw) + ',' + yy + ' ' + (x + bw) + ',' + (yy + r) + 'V' + y(0) + 'Z' : '';
      s += '<g data-tip="' + esc(d.tip || '') + '" data-x="' + cx + '" data-y="' + yy + '">';
      s += '<path class="bar' + (d.dim ? ' dim' : '') + '" d="' + path + '"/>';
      if (o.labels !== false) s += '<text class="vl" text-anchor="middle" x="' + cx + '" y="' + (yy - 6) + '">' + esc(d.t) + '</text>';
      s += '<text class="ax" text-anchor="middle" x="' + cx + '" y="' + (H - pb + 16) + '">' + esc(d.l) + '</text>';
      if (d.l2) s += '<text class="ax" text-anchor="middle" x="' + cx + '" y="' + (H - pb + 30) + '">' + esc(d.l2) + '</text>';
      s += '<rect class="hit" x="' + (pl + step * i) + '" y="' + pt + '" width="' + step + '" height="' + (H - pt) + '"/></g>';
    });
    return '<div class="rr-chart" data-w="' + W + '">' + s + '</svg><div class="rr-tip"></div></div>';
  }
  function wireTips(root) {
    root.querySelectorAll('.rr-chart').forEach(function (ch) {
      var tip = ch.querySelector('.rr-tip'), svg = ch.querySelector('svg');
      ch.querySelectorAll('g[data-tip]').forEach(function (g) {
        g.addEventListener('mouseenter', function () {
          if (!g.dataset.tip) return; var sc = svg.getBoundingClientRect().width / (+ch.dataset.w || 640);
          tip.textContent = g.dataset.tip; tip.style.left = (+g.dataset.x * sc) + 'px'; tip.style.top = (+g.dataset.y * sc) + 'px'; tip.style.display = 'block';
        });
        g.addEventListener('mouseleave', function () { tip.style.display = 'none'; });
      });
    });
  }
  function hbars(obj, order) {
    var keys = order ? order.filter(function (k) { return obj[k]; }) : Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; });
    var tot = keys.reduce(function (a, k) { return a + obj[k]; }, 0), max = Math.max.apply(null, keys.map(function (k) { return obj[k]; }).concat([1]));
    if (!keys.length) return '<div class="rr-muted">해당 없음</div>';
    return keys.map(function (k) { return '<div class="rr-hbar" title="' + esc(k + ' ' + obj[k] + '명') + '"><span>' + esc(k) + '</span><i style="width:' + (obj[k] / max * 100) + '%"></i><span>' + num(obj[k]) + '명 · ' + Math.round(obj[k] / tot * 100) + '%</span></div>'; }).join('');
  }

  // 접수 안내 줄: 다음 대회로 바꿀 때 여기만 고치면 됨. until(한국 시간)이 지나면 저절로 사라짐
  var ENTRY = { text: '2027 장수트레일레이스 Spring · 4.2–4.4', button: '참가접수 →', url: 'https://rocknrun.kr/JTR_registration', until: '2027-04-02T00:00:00+09:00' };

  // ---------- 앱 ----------
  function App(el) {
    var view = el.getAttribute('data-view') || 'all';
    var S = { tab: view === 'all' ? 'stats' : view, series: el.getAttribute('data-series') || 'JTR', family: null, course: null, q: '', runner: null, page: 0, filter: '', gfilter: '', showCp: false, cpTarget: null, cpCourse: null };
    var D, C = {}, K = {}, F = {};
    el.classList.add('rr');
    el.innerHTML = '<div class="rr-loading">기록을 불러오는 중…</div>';
    getJSON('summary.json').then(function (d) {
      D = d; d.contests.forEach(function (c) { C[c.id] = c; }); d.courses.forEach(function (c) { K[c.id] = c; }); d.families.forEach(function (f) { F[f.key] = f; });
      if (!d.series.some(function (s) { return s.code === S.series; })) S.series = d.series[0].code;
      var hash = decodeURIComponent((location.hash.match(/rr=([^&]+)/) || [])[1] || '');
      if (hash.indexOf('search:') === 0 && (view === 'all' || view === 'search')) { S.tab = 'search'; S.q = hash.slice(7); }
      else if (hash.indexOf('series:') === 0 && d.series.some(function (s) { return s.code === hash.slice(7); })) S.series = hash.slice(7);
      render();
    }).catch(function () { el.innerHTML = '<div class="rr-empty">기록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</div>'; });

    function famLabel(k) { return FAMILY_LABEL[k] || (F[k] ? F[k].label : k); }
    function famsOf(series, pred) { return D.families.filter(function (f) { return f.series === series && (!pred || pred(f)); }).sort(function (a, b) { var oa = FAMILY_ORDER[a.key], ob = FAMILY_ORDER[b.key]; if (oa && ob) return oa - ob; return famDist(b.key) - famDist(a.key); }); }
    function seriesChips() {
      var list = D.series.slice().sort(function (a, b) { return (a.code === 'JTR' ? -1 : 0) - (b.code === 'JTR' ? -1 : 0) || b.contests.length - a.contests.length; });
      return '<div class="rr-row-label">대회</div><div class="rr-chips">' + list.map(function (s) { return '<button class="rr-chip" data-series="' + s.code + '" aria-pressed="' + (s.code === S.series) + '">' + esc(s.name) + '<small>' + editions(s).official + '회</small></button>'; }).join('') + '</div>';
    }
    // 회차 번호가 있는 대회 = 공식 회차, 없는 대회 = 특별 대회 (회차가 하나도 없는 시리즈는 전부 공식으로 셈)
    function editions(sr) {
      var off = sr.contests.filter(function (id) { return C[id] && C[id].edition; }).length;
      if (!off) return { official: sr.contests.length, special: 0 };
      return { official: off, special: sr.contests.length - off };
    }
    function seriesSummary() {
      var sr = D.series.filter(function (s) { return s.code === S.series; })[0];
      if (!sr || !sr.starters) return '';
      var yrs = sr.years[0] === sr.years[1] ? sr.years[0] : sr.years[0] + '~' + sr.years[1];
      var ed = editions(sr);
      var held = ed.special ? '공식 ' + ed.official + '회 + 특별 대회 ' + ed.special + '회' : ed.official + '회 개최';
      return '<div class="rr-sum"><b>' + esc(sr.name) + '</b><span>' + yrs + ' · ' + held + '</span>' +
        '<span>누적 출발 <strong>' + num(sr.starters) + '명</strong></span>' +
        '<span>완주 <strong>' + num(sr.finishers) + '명</strong> (' + pct(sr.finishers / sr.starters * 100) + ')</span>' +
        '<span><strong>' + num(sr.people) + '명</strong>이 달렸습니다</span></div>';
    }
    function familyChips(fams) {
      if (!fams.some(function (f) { return f.key === S.family; })) S.family = fams.length ? fams[0].key : null;
      return '<div class="rr-row-label">코스</div><div class="rr-chips">' + fams.map(function (f) { return '<button class="rr-chip" data-family="' + f.key + '" aria-pressed="' + (f.key === S.family) + '">' + esc(famLabel(f.key)) + '</button>'; }).join('') + '</div>';
    }
    function courseTitle(c) { var ct = C[c.contestId]; return (ct.edition ? '제' + ct.edition + '회 ' : '') + year(c.date) + ' · ' + c.label; }
    function brand() {
      if (view !== 'all') return '';
      return '<div class="rr-brand"><img src="' + BASE + 'img/rocknrun-logo.png" alt="ROCK N RUN"><span class="rr-brand-t">RECORDS</span><span class="rr-brand-s">락앤런 대회 기록실</span></div>';
    }
    function entry() {
      if (view !== 'all' || !ENTRY || Date.now() >= Date.parse(ENTRY.until)) return '';
      return '<a class="rr-entry" href="' + ENTRY.url + '" target="_top">' + esc(ENTRY.text) + '<span>' + esc(ENTRY.button) + '</span></a>';
    }
    function tabs() {
      if (view !== 'all') return '';
      var T = [['stats', '대회·코스 통계'], ['hof', '명예의 전당'], ['search', '내 기록 찾기'], ['cp', 'CP 예상 도착']];
      return '<div class="rr-tabs" role="tablist">' + T.map(function (t) { return '<button class="rr-tab" role="tab" data-tab="' + t[0] + '" aria-selected="' + (S.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>';
    }

    function render() {
      var body = S.tab === 'stats' ? vStats() : S.tab === 'hof' ? vHof() : S.tab === 'search' ? vSearch() : vCp();
      el.classList.toggle('rr-jtr', S.series === 'JTR');
      el.innerHTML = brand() + entry() + tabs() + '<div class="rr-body">' + body + '</div><div class="rr-note">기록 기준일 ' + esc(D.built.slice(0, 10)) + ' · 락앤런</div>' +
        '<div class="rr-privacy">기록실에는 대회 참가자의 이름·성별·연령대·기록이 공개됩니다. 본인 기록의 공개를 원하지 않으시면 대회명·배번·이름을 적어 락앤런으로 요청해 주세요. 확인 후 이름을 가리거나 기록을 내려 드립니다.' + (D.contact ? ' (문의: ' + esc(D.contact) + ')' : '') + '</div>' +
        '<div class="rr-copy">© ' + new Date().getFullYear() + ' 락앤런 ROCKNRUN. 기록실의 데이터와 통계는 락앤런이 수집·정리한 것으로, 무단 수집·복제·재배포를 금합니다.</div>';
      wireTips(el);
      after.forEach(function (f) { f(); }); after = [];
    }
    var after = [];

    // ---------- 1. 통계 ----------
    function vStats() {
      var fams = famsOf(S.series);
      var h = seriesChips() + seriesSummary() + familyChips(fams);
      var f = F[S.family]; if (!f) return h;
      var cs = f.courses.map(function (id) { return K[id]; });
      var real = cs.filter(function (c) { return !c.shortened; });
      var st = real.reduce(function (a, c) { return a + c.stats.starters; }, 0), fi = real.reduce(function (a, c) { return a + c.stats.finishers; }, 0);
      var crM = f.hof && f.hof.M[0], crF = f.hof && f.hof.F[0];
      h += '<div class="rr-tiles">' +
        '<div class="rr-tile"><span>개최</span><b>' + cs.length + '회</b><em>' + year(cs[0].date) + '~' + year(cs[cs.length - 1].date) + '</em></div>' +
        '<div class="rr-tile"><span>누적 출발</span><b>' + num(cs.reduce(function (a, c) { return a + c.stats.starters; }, 0)) + '명</b><em>출발자 기준</em></div>' +
        '<div class="rr-tile"><span>누적 완주율</span><b>' + pct(fi / st * 100) + '</b><em>' + num(fi) + ' / ' + num(st) + (real.length < cs.length ? ' · 단축 회차 제외' : '') + '</em></div>' +
        (f.noRank ? '' : '<div class="rr-tile"><span>코스기록 남</span><b>' + (crM ? fmt(crM.sec) : '-') + '</b><em>' + (crM ? esc(crM.name) + ' · ' + year(K[crM.course].date) : '') + '</em></div>' +
        '<div class="rr-tile"><span>코스기록 여</span><b>' + (crF ? fmt(crF.sec) : '-') + '</b><em>' + (crF ? esc(crF.name) + ' · ' + year(K[crF.course].date) : '') + '</em></div>') +
        '</div>';
      var items = cs.map(function (c) { var ct = C[c.contestId]; return { v: c.stats.rate, t: pct(c.stats.rate), l: (ct.edition ? ct.edition + '회' : year(c.date)), l2: c.shortened ? '단축' : c.date.slice(2, 7).replace('-', '.'), dim: c.shortened, tip: courseTitle(c) + ' 완주율 ' + pct(c.stats.rate) + ' (' + c.stats.finishers + '/' + c.stats.starters + ')' }; });
      var items2 = cs.map(function (c) { var ct = C[c.contestId]; return { v: c.stats.starters, t: num(c.stats.starters), l: (ct.edition ? ct.edition + '회' : year(c.date)), l2: c.date.slice(2, 7).replace('-', '.'), dim: c.shortened, tip: courseTitle(c) + ' 출발 ' + num(c.stats.starters) + '명' }; });
      h += '<div class="rr-grid2"><div><h3>회차별 완주율</h3>' + barChart(items, { max: 100, title: '회차별 완주율' }) + '</div><div><h3>회차별 출발 인원</h3>' + barChart(items2, { title: '회차별 출발 인원' }) + '</div></div>';
      if (cs.some(function (c) { return c.shortened; })) h += '<div class="rr-note">옅은 막대는 코스를 줄여 운영한 회차입니다. 누적 완주율과 코스기록에서 뺐습니다.</div>';
      if (!cs.some(function (c) { return c.id === S.course; })) S.course = cs[cs.length - 1].id;
      h += '<h3>회차별 기록 <span class="rr-muted" style="font-size:12px;font-weight:400">줄을 누르면 아래에 상세가 나옵니다</span></h3><div class="rr-scroll"><table><thead><tr><th>대회</th><th>날짜</th><th class="n">출발</th><th class="n">완주</th><th class="n">완주율</th><th class="n">1위 남</th><th class="n">1위 여</th><th class="n">완주 중앙값</th></tr></thead><tbody>' +
        cs.slice().reverse().map(function (c) { return '<tr class="rr-click' + (c.id === S.course ? ' rr-sel' : '') + '" data-course="' + c.id + '"><td>' + esc(courseTitle(c)) + (c.shortened ? '<span class="rr-badge short">단축</span>' : '') + '</td><td>' + c.date + '</td><td class="n">' + num(c.stats.starters) + '</td><td class="n">' + num(c.stats.finishers) + '</td><td class="n">' + pct(c.stats.rate) + '</td><td class="n">' + fmt(c.stats.bestM) + '</td><td class="n">' + fmt(c.stats.bestF) + '</td><td class="n">' + fmt(c.stats.median) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      h += '<div id="rr-detail"></div>';
      after.push(function () { courseDetail(K[S.course]); });
      return h;
    }

    function courseDetail(c) {
      var box = el.querySelector('#rr-detail'); if (!box) return;
      box.innerHTML = '<div class="rr-loading">불러오는 중…</div>';
      getJSON('c/' + c.id + '.json').then(function (d) {
        var rows = d.rows, s = c.stats;
        var h = '<h3>' + esc(C[c.contestId].title) + ' · ' + esc(c.label) + '</h3>';
        var meta = [c.distance ? c.distance + 'km' : '', c.elevation ? '상승 ' + num(c.elevation) + 'm' : '', c.cutoff ? '제한 ' + c.cutoff : '', c.startClock ? c.startClock + ' 출발' : ''].filter(Boolean).join(' · ');
        if (meta) h += '<p class="rr-sub">' + esc(meta) + '</p>';
        h += '<div class="rr-tiles">' + (s.entries ? '<div class="rr-tile"><span>신청</span><b>' + num(s.entries) + '</b><em>미출발 ' + num(s.entries - s.starters) + '명 · ' + pct((s.entries - s.starters) / s.entries * 100) + '</em></div>' : '') + '<div class="rr-tile"><span>출발</span><b>' + num(s.starters) + '</b><em>남 ' + num(s.male) + ' · 여 ' + num(s.female) + '</em></div><div class="rr-tile"><span>완주</span><b>' + num(s.finishers) + '</b><em>완주율 ' + pct(s.rate) + '</em></div><div class="rr-tile"><span>평균 완주 기록</span><b>' + fmt(s.mean) + '</b><em>중앙값 ' + fmt(s.median) + '</em></div><div class="rr-tile"><span>완주 마감</span><b>' + fmt(s.last) + '</b><em>마지막 완주자</em></div></div>';
        // 완주 기록 분포
        var fins = rows.filter(function (r) { return r[4] === 'FIN' && r[5] != null; }).map(function (r) { return r[5]; });
        if (fins.length > 4) {
          var lo = Math.min.apply(null, fins), hi = Math.max.apply(null, fins), raw = (hi - lo) / 10;
          var steps = [300, 600, 900, 1800, 3600, 7200], bw = steps.filter(function (x) { return x >= raw; })[0] || 7200;
          var b0 = Math.floor(lo / bw) * bw, bins = [];
          for (var t = b0; t <= hi; t += bw) bins.push({ a: t, n: 0 });
          fins.forEach(function (v) { bins[Math.min(bins.length - 1, Math.floor((v - b0) / bw))].n++; });
          var lab = function (sec) { var hh = Math.floor(sec / 3600), mm = Math.round(sec % 3600 / 60); return hh + ':' + (mm < 10 ? '0' : '') + mm; };
          h += '<h3>완주 기록 분포</h3>' + barChart(bins.map(function (b) { return { v: b.n, t: b.n || '', l: lab(b.a), tip: lab(b.a) + '~' + lab(b.a + bw) + ' 완주 ' + b.n + '명' }; }), { title: '완주 기록 분포', h: 180 });
        }
        h += '<div class="rr-grid2"><div><h3>연령대 (출발자)</h3>' + hbars(s.ages, ['10대', '20대', '30대', '40대', '50대', '60대', '70대', '80대']) + '</div><div><h3>미완주 사유</h3>' + hbars(s.reasons) +
          (Object.keys(s.lastCp).length ? '<h3>미완주자가 마지막으로 통과한 지점</h3>' + hbars(s.lastCp, ['출발'].concat(c.cpNames.map(function (_, i) { return 'CP' + (i + 1); }))) : '') + '</div></div>';
        if (c.cpNames.length) {
          h += '<h3>CP별 통과 기록 (완주자 중앙값)</h3><div class="rr-scroll"><table><thead><tr><th>지점</th><th class="n">출발 후 경과</th><th class="n">통과 시각</th></tr></thead><tbody>' +
            c.cpNames.map(function (n, i) { return '<tr><td>CP' + (i + 1) + ' ' + esc(n) + '</td><td class="n">' + fmt(s.cpMedian[i]) + '</td><td class="n">' + clockAt(c.startClock, s.cpMedian[i]) + '</td></tr>'; }).join('') +
            '<tr><td>피니시</td><td class="n">' + fmt(s.median) + '</td><td class="n">' + clockAt(c.startClock, s.median) + '</td></tr></tbody></table></div>';
        }
        h += '<h3>전체 기록</h3><div class="rr-flex" style="margin-bottom:10px"><input class="rr-input" id="rr-filter" placeholder="이름 또는 배번" value="' + esc(S.filter) + '" style="max-width:220px;padding:8px 12px;font-size:14px">' +
          ['', 'M', 'F'].map(function (g) { return '<button class="rr-chip" data-gf="' + g + '" aria-pressed="' + (S.gfilter === g) + '">' + (g ? gName(g) : '전체') + '</button>'; }).join('') +
          (c.cpNames.length ? '<button class="rr-chip" data-showcp="1" aria-pressed="' + S.showCp + '">CP 기록 보기</button>' : '') + '</div><div id="rr-results"></div>';
        box.innerHTML = h; wireTips(box);
        var inp = box.querySelector('#rr-filter');
        inp.addEventListener('input', function () { S.filter = inp.value; S.page = 0; results(c, rows); });
        results(c, rows);
      }).catch(function () { box.innerHTML = '<div class="rr-empty">기록 파일을 불러오지 못했습니다.</div>'; });
    }
    function clockAt(start, sec) {
      if (!start || sec == null) return '-';
      var p = start.split(':'), t = (+p[0]) * 3600 + (+p[1]) * 60 + sec, d = Math.floor(t / 86400); t = t % 86400;
      var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60);
      return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + (d ? ' <span class="rr-muted">+' + d + '일</span>' : '');
    }
    function results(c, rows) {
      var box = el.querySelector('#rr-results'); if (!box) return;
      var q = S.filter.trim();
      var list = rows.filter(function (r) { return (!S.gfilter || r[2] === S.gfilter) && (!q || String(r[1]).indexOf(q) >= 0 || String(r[0]) === q); });
      var per = 50, pages = Math.max(1, Math.ceil(list.length / per)); if (S.page >= pages) S.page = 0;
      var show = list.slice(S.page * per, S.page * per + per);
      var extraH = rows.some(function (r) { return r[9]; }) ? (/CANI/.test(c.family) ? '반려견' : '팀') : '';
      var h = '<div class="rr-scroll"><table><thead><tr><th class="n">순위</th><th>배번</th><th>이름</th><th>성별</th><th>연령대</th><th class="n">기록</th><th class="n">성별순위</th>' + (extraH ? '<th>' + extraH + '</th>' : '') +
        (S.showCp ? c.cpNames.map(function (n, i) { return '<th class="n" title="' + esc(n) + '">CP' + (i + 1) + '</th>'; }).join('') : '') + '</tr></thead><tbody>';
      h += show.map(function (r) {
        return '<tr class="rr-click" data-rid="' + r[11] + '" data-name="' + esc(r[1]) + '"><td class="n">' + (c.noRank ? '-' : (r[6] || '-')) + '</td><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + gName(r[2]) + '</td><td>' + esc(r[3]) + '</td><td class="n">' + (r[4] === 'FIN' ? fmt(r[5]) : statusBadge(r[4]) + (r[10] ? ' <span class="rr-muted" style="font-size:12px">' + esc(r[10]) + '</span>' : '')) + '</td><td class="n">' + (c.noRank ? '-' : (r[7] || '-')) + '</td>' +
          (extraH ? '<td>' + esc(r[9]) + '</td>' : '') + (S.showCp ? r[8].map(function (t) { return '<td class="n">' + fmt(t) + '</td>'; }).join('') : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
      if (!list.length) h = '<div class="rr-empty">맞는 기록이 없습니다.</div>';
      if (pages > 1) h += '<div class="rr-pager"><button class="rr-chip" data-pg="-1"' + (S.page ? '' : ' disabled') + '>이전</button><span style="padding:6px">' + (S.page + 1) + ' / ' + pages + '</span><button class="rr-chip" data-pg="1"' + (S.page < pages - 1 ? '' : ' disabled') + '>다음</button></div>';
      box.innerHTML = h;
      box._ctx = { c: c, rows: rows };
    }

    // ---------- 2. 명예의 전당 ----------
    function vHof() {
      var fams = famsOf(S.series, function (f) { return !f.noRank && f.hof && (f.hof.M.length || f.hof.F.length); });
      var h = seriesChips() + familyChips(fams);
      var f = F[S.family]; if (!f) return h + '<div class="rr-empty">순위를 매기는 코스가 없습니다.</div>';
      function top(list, g) {
        return '<div class="rr-card"><h3 style="margin-top:0">' + gName(g) + '자 TOP 10</h3><table><thead><tr><th></th><th>이름</th><th class="n">기록</th><th>대회</th></tr></thead><tbody>' +
          (list.length ? list.map(function (x, i) { return '<tr class="rr-click" data-rid="' + x.rid + '" data-name="' + esc(x.name) + '"><td><span class="rr-medal' + (i < 3 ? ' m' + (i + 1) : '') + '">' + (i + 1) + '</span></td><td>' + esc(x.name) + '</td><td class="n"><b>' + fmt(x.sec) + '</b></td><td class="rr-muted">' + esc(courseTitle(K[x.course])) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="rr-muted">기록 없음</td></tr>') + '</tbody></table></div>';
      }
      h += '<p class="rr-sub" style="margin-top:14px">선수별 이 코스 최고 기록 기준입니다. 코스를 줄여 운영한 회차는 넣지 않았습니다.</p>';
      h += '<div class="rr-grid2">' + top(f.hof.M, 'M') + top(f.hof.F, 'F') + '</div>';
      // 연도별 우승자
      var byC = {};
      f.winners.forEach(function (w) { (byC[w.course] = byC[w.course] || {})[w.g] = w; });
      var cids = f.courses.filter(function (id) { return byC[id]; }).reverse();
      if (cids.length) {
        h += '<h3>역대 우승자</h3><div class="rr-scroll"><table><thead><tr><th>대회</th><th>남자</th><th class="n">기록</th><th>여자</th><th class="n">기록</th></tr></thead><tbody>' +
          cids.map(function (id) { var m = byC[id].M, w = byC[id].F; return '<tr><td>' + esc(courseTitle(K[id])) + '</td><td>' + (m ? esc(m.name) : '-') + '</td><td class="n">' + fmt(m && m.sec) + '</td><td>' + (w ? esc(w.name) : '-') + '</td><td class="n">' + fmt(w && w.sec) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      }
      // 다회 완주자
      var L = D.legends.slice(0, 30);
      h += '<h3>락앤런 다회 완주자</h3><p class="rr-sub">락앤런이 운영한 모든 대회의 완주 횟수입니다(릴레이·도그트레킹 제외). 동명이인은 생년월일로 구분했습니다.</p><div class="rr-scroll"><table><thead><tr><th class="n">#</th><th>이름</th><th>성별</th><th class="n">완주</th><th class="n">대회 수</th></tr></thead><tbody>' +
        L.map(function (x, i) { return '<tr class="rr-click" data-rid="' + x.rid + '" data-name="' + esc(x.name) + '"><td class="n">' + (i + 1) + '</td><td>' + esc(x.name) + '</td><td>' + gName(x.g) + '</td><td class="n"><b>' + x.finishes + '회</b></td><td class="n">' + x.contests + '</td></tr>'; }).join('') + '</tbody></table></div>';
      return h;
    }

    // ---------- 3. 내 기록 찾기 ----------
    var R = null;
    function finCount(recs) { return recs.filter(function (r) { return r[1] === 'FIN'; }).length; }
    function byDate(recs) { return recs.slice().sort(function (a, b) { return K[a[0]].date.localeCompare(K[b[0]].date); }); }
    function hasCp(c) { return !c.shortened && !c.noRank && c.cpNames.length > 0 && c.stats.finishers >= 20; }
    function topPct(q) { return q && q.pct <= 50 ? '상위 ' + q.pct + '%' : ''; }
    function posBar(p) { return '<i class="rr-pos" aria-hidden="true"><i style="left:' + p + '%"></i></i>'; }
    // 누적 완주 거리: 종목 이름의 거리로 계산 (단축 운영·릴레이·순위 없는 코스 제외, 같은 코스 기록은 한 번만)
    function courseKm(c) {
      if (c.shortened || c.noRank || /RELAY/.test(c.family)) return 0;
      var m = c.family.match(/-(?:DOG)?(\d+(?:\.\d+)?)(M(?![a-z]))?/); return m ? +m[1] * (m[2] ? 1.609 : 1) : 0;
    }
    function totalKm(recs) { var seen = {}, t = 0; recs.forEach(function (r) { if (r[1] === 'FIN' && !seen[r[0]]) { seen[r[0]] = 1; t += courseKm(K[r[0]]); } }); return t; }
    var kmAll = null;
    function kmPct(km) {
      if (!kmAll) kmAll = R.map(function (x) { return totalKm(x[3]); }).filter(function (v) { return v > 0; });
      return Math.ceil((1 + kmAll.filter(function (v) { return v > km; }).length) / kmAll.length * 100);
    }
    var KM_GOALS = [50, 100, 200, 300, 500, 1000, 2000, 3000];
    // 같은 코스에서 첫 완주보다 가장 많이 줄인 기록
    function bestGain(recs) {
      var first = {}, best = null;
      byDate(recs).forEach(function (r) {
        var c = K[r[0]]; if (r[1] !== 'FIN' || r[2] == null || c.shortened || c.noRank) return;
        if (!first[c.family]) { first[c.family] = r; return; }
        var g = first[c.family][2] - r[2];
        if (g >= 60 && (!best || g > best.g)) best = { g: g, a: first[c.family], b: r };
      });
      return best;
    }
    function distCard(recs) {
      var km = totalKm(recs); if (!km) return '';
      var shown = Math.floor(km), goal = KM_GOALS.filter(function (g) { return g > km; })[0], p = kmPct(km), full = km / 42.195, g = bestGain(recs);
      var h = '<div class="rr-dist"><span>지금까지 완주한 거리</span><b>' + num(shown) + '<small>km</small></b>' +
        '<p>' + (full >= 1 ? '마라톤 ' + (Math.floor(full * 10) / 10) + '번을 달린 거리' : '첫 마라톤 거리까지 ' + Math.ceil(42.195 - km) + 'km') + (p <= 50 ? ' · 락앤런 완주자 중 상위 ' + p + '%' : '') + '</p>';
      if (goal) h += '<div class="rr-goal"><i style="width:' + (km / goal * 100).toFixed(1) + '%"></i></div><p>' + num(goal) + 'km까지 ' + num(Math.ceil(goal - km)) + 'km</p>';
      if (g) { var c = K[g.b[0]]; h += '<p class="rr-gain"><b>' + (g.g >= 3600 ? fmtHM(g.g) : Math.floor(g.g / 60) + '분') + ' 단축</b> ' + esc(shortCourse(c, c.family)) + ' · ' + year(K[g.a[0]].date) + '년 ' + fmt(g.a[2]) + ' → ' + year(c.date) + '년 ' + fmt(g.b[2]) + '</p>'; }
      return h + '</div><p class="rr-note">거리는 종목 이름 기준입니다. 단축 운영한 코스와 릴레이는 뺐습니다.' + (g ? ' 코스는 해마다 조금 다를 수 있습니다.' : '') + '</p>';
    }
    function vSearch() {
      var h = '<h2>내 기록 찾기</h2><p class="rr-sub">이름을 넣으면 락앤런 대회 기록을 모두 모아 보여 줍니다.</p><form class="rr-flex" id="rr-sform"><input class="rr-input" id="rr-q" placeholder="이름 (예: 홍길동)" value="' + esc(S.q) + '" autocomplete="off"><button class="rr-btn">검색</button></form><div id="rr-sres" style="margin-top:16px"></div>';
      after.push(function () {
        var f = el.querySelector('#rr-sform');
        f.addEventListener('submit', function (e) { e.preventDefault(); S.q = el.querySelector('#rr-q').value.trim(); S.runner = null; doSearch(); });
        loadRunners().catch(function () {}); // 미리 받아 두면 검색이 바로 끝남
        if (S.q) doSearch();
      });
      return h;
    }
    function loadRunners() { return R ? Promise.resolve(R) : getJSON('runners.json').then(function (d) { R = d; return d; }); }
    function doSearch() {
      var box = el.querySelector('#rr-sres'); if (!box) return;
      if (S.q.length < 2 && !S.runner) { box.innerHTML = '<div class="rr-muted">두 글자 이상 넣어 주세요.</div>'; return; }
      box.innerHTML = '<div class="rr-loading">찾는 중…</div>';
      loadRunners().then(function (all) {
        if (S.runner) { var p = all.filter(function (x) { return x[0] === S.runner; })[0]; if (p) return profile(box, p); }
        var q = S.q.replace(/\s+/g, '');
        var hit = all.filter(function (x) { return x[1].replace(/\s+/g, '') === q; });
        if (!hit.length) hit = all.filter(function (x) { return x[1].indexOf(q) >= 0; }).slice(0, 50);
        if (!hit.length) { box.innerHTML = '<div class="rr-empty">"' + esc(S.q) + '" 이름의 기록이 없습니다.</div>'; return; }
        if (hit.length === 1) return profile(box, hit[0]);
        box.innerHTML = '<p class="rr-sub">' + hit.length + '명이 있습니다. 본인 기록을 골라 주세요(같은 이름이라도 생년월일이 다르면 따로 나옵니다).</p><table><thead><tr><th>이름</th><th>성별</th><th>첫 대회</th><th class="n">출전</th><th class="n">완주</th></tr></thead><tbody>' +
          hit.map(function (x) { var recs = byDate(x[3]); return '<tr class="rr-click" data-rid="' + x[0] + '"><td>' + esc(x[1]) + '</td><td>' + gName(x[2]) + '</td><td>' + esc(courseTitle(K[recs[0][0]])) + ' <span class="rr-muted">' + esc(C[K[recs[0][0]].contestId].seriesName) + '</span></td><td class="n">' + recs.length + '</td><td class="n">' + finCount(recs) + '</td></tr>'; }).join('') + '</tbody></table>';
      });
    }
    // 같은 대회·같은 코스 완주자 가운데 같은 성별·연령대 순위 (10명 미만이면 표시하지 않음)
    var PEER_MIN = 10;
    function peerRank(r, rid) {
      return getJSON('c/' + r[0] + '.json').then(function (d) {
        var ix = {}; d.cols.forEach(function (c, i) { ix[c] = i; });
        var me = d.rows.filter(function (x) { return x[ix.rid] === rid && x[ix.status] === 'FIN'; })[0];
        if (!me || !me[ix.age] || !me[ix.g] || me[ix.sec] == null) return null;
        var peers = d.rows.filter(function (x) { return x[ix.status] === 'FIN' && x[ix.sec] != null && x[ix.g] === me[ix.g] && x[ix.age] === me[ix.age]; });
        if (peers.length < PEER_MIN) return null;
        var rank = 1 + peers.filter(function (x) { return x[ix.sec] < me[ix.sec]; }).length;
        return { group: me[ix.age] + ' ' + gName(me[ix.g]), rank: rank, n: peers.length, pct: Math.ceil(rank / peers.length * 100) };
      }).catch(function () { return null; });
    }
    function profile(box, p) {
      var recs = byDate(p[3]).reverse();
      var fins = recs.filter(function (r) { return r[1] === 'FIN' && !K[r[0]].noRank; });
      var pb = {};
      fins.forEach(function (r) { var c = K[r[0]]; if (c.shortened) return; var k = c.family; if (!pb[k] || r[2] < pb[k][2]) pb[k] = r; });
      var famCount = {}; fins.forEach(function (r) { famCount[K[r[0]].family] = (famCount[K[r[0]].family] || 0) + 1; });
      var badges = [];
      Object.keys(famCount).forEach(function (k) { if (famCount[k] >= 2) badges.push(C[K[fins.filter(function (r) { return K[r[0]].family === k; })[0][0]].contestId].seriesName.replace(/트레일레이스|레이스/, '') + ' ' + famLabel(k) + ' ' + famCount[k] + '회 완주'); });
      var jtr = Object.keys(famCount).filter(function (k) { return /^JTR-(100M|100K|70K|38J|38P|20K)$/.test(k); });
      if (jtr.length >= 3) badges.unshift('장수 ' + jtr.length + '개 코스 완주');
      var series = {}; recs.forEach(function (r) { series[C[K[r[0]].contestId].series] = 1; });
      if (Object.keys(series).length >= 3) badges.unshift('락앤런 ' + Object.keys(series).length + '개 시리즈 출전');
      var h = (S.q && !S.single ? '<button class="rr-chip" id="rr-back">← 검색 결과</button>' : '') +
        '<h2 style="margin-top:12px">' + esc(p[1]) + ' <span class="rr-muted" style="font-size:15px;font-weight:600">' + gName(p[2]) + '</span></h2>' +
        (badges.length ? '<div class="rr-chips" style="margin-top:8px">' + badges.map(function (b) { return '<span class="rr-badge fin" style="font-size:12px;padding:4px 10px">' + esc(b) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="rr-tiles"><div class="rr-tile"><span>출전</span><b>' + recs.length + '회</b></div><div class="rr-tile"><span>완주</span><b>' + finCount(recs) + '회</b></div><div class="rr-tile"><span>출전한 대회</span><b>' + Object.keys(series).length + '개</b><em>시리즈 기준</em></div></div>' + distCard(recs);
      var pbk = Object.keys(pb).sort(function (a, b) { return famDist(b) - famDist(a); });
      h += '<div class="rr-cpsave"><button class="rr-btn" data-recimg="1" disabled>이미지로 저장</button><span class="rr-muted">내 기록을 이미지로 저장해 스토리에 공유해 보세요.</span></div>';
      if (pbk.length) h += '<h3>코스별 최고 기록</h3><div class="rr-scroll"><table><thead><tr><th>코스</th><th class="n">최고 기록</th><th>대회</th><th class="n">순위</th><th class="n">같은 연령대</th></tr></thead><tbody>' +
        pbk.map(function (k) { var r = pb[k], c = K[r[0]]; return '<tr><td>' + esc(C[c.contestId].seriesName) + ' ' + esc(famLabel(k)) + '</td><td class="n"><b>' + fmt(r[2]) + '</b></td><td>' + esc(courseTitle(c)) + '</td><td class="n">' + (r[3] ? r[3] + '위 / ' + num(c.stats.finishers) : '-') + '</td><td class="n" data-peer="' + esc(k) + '">…</td></tr>'; }).join('') + '</tbody></table></div><p class="rr-note">같은 연령대는 그 대회 같은 코스를 완주한 같은 성별·연령대 안의 순위입니다. 10명이 안 되면 표시하지 않습니다.</p>';
      h += '<h3>전체 기록</h3><div class="rr-scroll"><table><thead><tr><th>날짜</th><th>대회</th><th>코스</th><th class="n">기록</th><th class="n">전체 순위</th><th class="n">성별 순위</th></tr></thead><tbody>' +
        recs.map(function (r) { var c = K[r[0]], ct = C[c.contestId]; var isPb = pb[c.family] === r && fins.filter(function (x) { return K[x[0]].family === c.family; }).length > 1;
          return '<tr><td>' + c.date + '</td><td>' + esc(ct.title) + '</td><td>' + esc(c.label) + '</td><td class="n">' + (r[1] === 'FIN' ? fmt(r[2]) + (isPb ? ' <span class="rr-pb">PB</span>' : '') : statusBadge(r[1])) + '</td><td class="n">' + (r[3] && !c.noRank ? r[3] + ' / ' + num(c.stats.finishers) : '-') + '</td><td class="n">' + (r[4] && !c.noRank ? r[4] + '위' : '-') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      h += '<p class="rr-note">기록이 다르거나 빠졌다면 락앤런으로 알려 주세요.</p>';
      box.innerHTML = h;
      var back = box.querySelector('#rr-back'); if (back) back.addEventListener('click', function () { S.runner = null; doSearch(); });
      box._rv = null;
      var first = recs[recs.length - 1];
      Promise.all(pbk.map(function (k) { return peerRank(pb[k], p[0]); })).then(function (list) {
        var peer = {}; pbk.forEach(function (k, i) { peer[k] = list[i]; });
        box.querySelectorAll('[data-peer]').forEach(function (td) { var q = peer[td.getAttribute('data-peer')]; td.innerHTML = q ? esc(q.group) + ' ' + q.rank + '위 / ' + num(q.n) + (topPct(q) ? ' <b style="white-space:nowrap">' + topPct(q) + '</b>' + posBar(q.pct) : '') : '-'; });
        return peer;
      }).then(function (peer) { return recImage({ name: p[1], gender: gName(p[2]), since: first ? year(K[first[0]].date) : '', km: Math.floor(totalKm(recs)), starts: recs.length, fins: finCount(recs), series: Object.keys(series), badges: badges,
        pbs: pbk.map(function (k) { var r = pb[k], c = K[r[0]]; return { n: shortCourse(c, k), y: year(c.date), t: fmt(r[2]), s: topPct(peer[k]) ? peer[k].group + ' ' + topPct(peer[k]) : '' }; }),
        recent: recs.slice(0, 4).map(function (r) { var c = K[r[0]]; return { n: year(c.date) + ' ' + shortCourse(c, c.family), t: r[1] === 'FIN' ? fmt(r[2]) : r[1] }; }) }); }).then(function (cv) {
        if (!box.isConnected) return;
        box._rv = cv; box._rname = 'MY_RECORDS_' + p[1] + '.png';
        var b = box.querySelector('[data-recimg]'); if (b) b.disabled = false;
      });
    }
    function shortCourse(c, k) { var l = famLabel(k); return /^JTR/.test(l) ? l : C[c.contestId].seriesName.replace(/트레일레이스|레이스/, '') + ' ' + l; }

    // ---------- 4. CP 예상 도착 ----------
    function vCp() {
      var ok = function (f) { return f.courses.some(function (id) { return hasCp(K[id]); }); };
      var fams = famsOf(S.series, ok);
      var h = '<h2>CP 예상 도착 시간</h2><p class="rr-sub">목표 완주 기록을 고르면, 지난 대회에서 비슷한 기록으로 완주한 선수들의 CP 통과 기록으로 지점별 예상 시각을 계산합니다.</p>' + seriesChips() + familyChips(fams);
      var f = F[S.family]; if (!f) return h + '<div class="rr-empty">CP 기록이 있는 코스가 없습니다.</div>';
      var cands = f.courses.map(function (id) { return K[id]; }).filter(hasCp);
      if (!cands.some(function (c) { return c.id === S.cpCourse; })) S.cpCourse = cands[cands.length - 1].id;
      var c = K[S.cpCourse];
      if (S.cpTarget == null || S.cpTarget < c.stats.best || S.cpTarget > c.stats.last) S.cpTarget = Math.round(c.stats.median / 900) * 900;
      var opts = []; for (var t = Math.ceil(c.stats.best / 900) * 900; t <= c.stats.last; t += 900) opts.push(t);
      if (opts.indexOf(S.cpTarget) < 0) S.cpTarget = opts[Math.floor(opts.length / 2)];
      h += '<div class="rr-row-label">기준 대회</div><div class="rr-chips">' + cands.map(function (x) { return '<button class="rr-chip" data-cpc="' + x.id + '" aria-pressed="' + (x.id === S.cpCourse) + '">' + esc(courseTitle(x)) + '</button>'; }).join('') + '</div>';
      h += '<div class="rr-row-label">목표 완주 기록</div><select class="rr-input" id="rr-target" style="max-width:200px">' + opts.map(function (t) { return '<option value="' + t + '"' + (t === S.cpTarget ? ' selected' : '') + '>' + fmtHM(t) + '</option>'; }).join('') + '</select>';
      h += '<div id="rr-cpres" style="margin-top:16px"><div class="rr-loading">계산 중…</div></div>';
      after.push(function () {
        el.querySelector('#rr-target').addEventListener('change', function (e) { S.cpTarget = +e.target.value; cpCalc(c); });
        cpCalc(c);
      });
      return h;
    }
    function cpCalc(c) {
      var box = el.querySelector('#rr-cpres');
      getJSON('c/' + c.id + '.json').then(function (d) {
        var T = S.cpTarget;
        var fins = d.rows.filter(function (r) { return r[4] === 'FIN' && r[5]; });
        var near = fins.slice().sort(function (a, b) { return Math.abs(a[5] - T) - Math.abs(b[5] - T); }).slice(0, Math.max(15, Math.min(40, Math.round(fins.length * 0.1))));
        var faster = fins.filter(function (r) { return r[5] <= T; }).length;
        var rows = c.cpNames.map(function (n, i) {
          var ratios = near.map(function (r) { return r[8][i] != null ? r[8][i] / r[5] : null; }).filter(function (v) { return v != null && v > 0 && v < 1; });
          var e = ratios.length >= 5 ? Math.round(median(ratios) * T) : null;
          return { n: 'CP' + (i + 1) + ' ' + n, e: e, k: ratios.length };
        });
        var h = '<div class="rr-tiles"><div class="rr-tile"><span>목표 기록</span><b>' + fmt(T) + '</b><em>' + esc(courseTitle(c)) + ' 기준</em></div><div class="rr-tile"><span>이 기록이면</span><b>상위 ' + Math.max(1, Math.round(faster / fins.length * 100)) + '%</b><em>완주자 ' + num(fins.length) + '명 중 ' + num(faster) + '번째 안팎</em></div><div class="rr-tile"><span>참고한 선수</span><b>' + near.length + '명</b><em>' + fmt(near.reduce(function (a, r) { return Math.min(a, r[5]); }, 1e9)) + ' ~ ' + fmt(near.reduce(function (a, r) { return Math.max(a, r[5]); }, 0)) + ' 완주자</em></div></div>';
        h += '<div class="rr-scroll"><table><thead><tr><th>지점</th><th class="n">출발 후 경과</th><th class="n">예상 통과 시각</th><th class="n">지난 대회 중앙값</th></tr></thead><tbody>' +
          rows.map(function (r, i) { return '<tr><td>' + esc(r.n) + '</td><td class="n">' + fmt(r.e) + '</td><td class="n rr-cp-clock">' + clockAt(c.startClock, r.e) + '</td><td class="n rr-muted">' + fmt(c.stats.cpMedian[i]) + '</td></tr>'; }).join('') +
          '<tr><td><b>피니시</b></td><td class="n">' + fmt(T) + '</td><td class="n rr-cp-clock">' + clockAt(c.startClock, T) + '</td><td class="n rr-muted">' + fmt(c.stats.median) + '</td></tr></tbody></table></div>';
        h += '<p class="rr-note">출발 시각(' + esc(c.startClock || '-') + ')과 CP 위치는 ' + esc(courseTitle(c)) + ' 기준입니다. 올해 코스·출발 시각·컷오프는 대회 공지를 꼭 확인하세요.' + (c.cutoff ? ' 제한시간: ' + esc(c.cutoff) : '') + '</p>';
        h += '<div class="rr-cpsave"><button class="rr-btn" data-cpimg="1" disabled>이미지로 저장</button><span class="rr-muted">휴대폰 사진첩에 저장해 두고 대회 날 CP마다 확인하세요.</span></div>';
        box.innerHTML = h;
        var pct = Math.max(1, Math.round(faster / fins.length * 100));
        box._cv = null;
        cpImage(c, T, rows, pct).then(function (cv) {
          if (S.cpTarget !== T || S.cpCourse !== c.id) return;
          box._cv = cv; var b = box.querySelector('[data-cpimg]'); if (b) b.disabled = false;
        });
      });
    }

    // CP 예상 시간 → 1080×1920 스토리 이미지 (락앤런 BI: 블랙·챌린지 옐로우·화이트)
    // 이미지에 쓰는 대회명 (없으면 시리즈 이름)
    var EVENT_TITLE = { JTR: '장수트레일레이스 with 노스페이스' };
    var logoP = null;
    function loadLogo() {
      if (!logoP) logoP = new Promise(function (ok) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = BASE + 'img/rocknrun-logo.png'; });
      return logoP;
    }
    // 내 기록 → 1080×1920 스토리 이미지 (MY RECORDS)
    function recImage(d) {
      var ff = getComputedStyle(el).fontFamily || 'sans-serif';
      var fl = document.fonts && document.fonts.load ? Promise.all(['400', '700', '800'].map(function (w) { return document.fonts.load(w + ' 40px ' + ff).catch(function () {}); })) : Promise.resolve();
      return Promise.all([loadLogo(), fl]).then(function (r) {
        var logo = r[0], W = 1080, H = 1920, P = 84, YEL = '#FBCB20';
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var g = cv.getContext('2d');
        var font = function (w, s) { g.font = w + ' ' + s + 'px ' + ff; };
        var fit = function (t, max) { if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        if (logo) g.drawImage(logo, P, 150, 44 * logo.width / logo.height, 44);
        font(800, 30); g.fillStyle = YEL; g.textAlign = 'right';
        if (g.letterSpacing !== undefined) g.letterSpacing = '6px';
        g.fillText('RECORDS', W - P, 186);
        if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
        g.textAlign = 'left';
        font(800, 38); g.fillStyle = YEL; g.fillText('MY RECORDS', P, 270);
        font(800, 84); g.fillStyle = '#fff'; g.fillText(fit(d.name, W - P * 2), P, 356);
        font(400, 32); g.fillStyle = '#bdbdbd'; g.fillText((d.since ? 'since ' + d.since + ' · ' : '') + d.gender + (d.km ? ' · 완주 거리 ' + num(d.km) + 'km' : ''), P, 410);
        // 숫자 박스
        g.fillStyle = YEL; g.fillRect(P, 456, W - P * 2, 200);
        var colW = (W - P * 2) / 3;
        [['출전', d.starts, '회'], ['완주', d.fins, '회'], ['대회', d.series.length, '개']].forEach(function (x, i) {
          var x0 = P + 44 + colW * i;
          font(700, 30); g.fillStyle = '#000'; g.fillText(x[0], x0, 514);
          font(800, 100); g.fillText(String(x[1]), x0, 622);
          var w = g.measureText(String(x[1])).width; font(800, 40); g.fillText(x[2], x0 + w + 6, 622);
        });
        var y = 712;
        // 배지 (최대 2줄)
        if (d.badges.length) {
          font(700, 28); var bx = P, line = 0, bh = 58;
          for (var i = 0; i < d.badges.length; i++) {
            var t = d.badges[i], bw = g.measureText(t).width + 44;
            if (bx + bw > W - P) { line++; bx = P; if (line > 1) break; }
            var by = y + line * (bh + 14);
            g.strokeStyle = YEL; g.lineWidth = 2;
            if (g.roundRect) { g.beginPath(); g.roundRect(bx, by, bw, bh, 29); g.stroke(); } else g.strokeRect(bx, by, bw, bh);
            g.fillStyle = YEL; g.fillText(t, bx + 22, by + 39);
            bx += bw + 12;
          }
          y += (Math.min(line, 1) + 1) * (bh + 14) + 30;
        }
        var LIMIT = 1590;
        var section = function (title, rows, bold) {
          if (!rows.length || y + 60 + 84 > LIMIT) return;
          font(400, 26); g.fillStyle = '#8f8f8f'; g.fillText(title, P, y + 30);
          y += 48; g.fillStyle = '#333'; g.fillRect(P, y, W - P * 2, 2);
          rows.forEach(function (x) {
            if (y + 84 > LIMIT) return;
            var by = y + 54;
            font(400, 34); g.fillStyle = '#fff'; g.fillText(fit(x.n, W - P * 2 - 330), P, x.s ? by - 16 : by);
            if (x.s) { font(700, 25); g.fillStyle = YEL; g.fillText(x.s, P, by + 18); }
            g.textAlign = 'right';
            if (x.y) { font(400, 30); g.fillStyle = '#8f8f8f'; g.fillText(x.y, W - P - 220, by); }
            font(800, 38); g.fillStyle = bold ? '#fff' : '#d9d9d9'; g.fillText(x.t, W - P, by);
            g.textAlign = 'left';
            y += 84; g.fillStyle = '#262626'; g.fillRect(P, y - 1, W - P * 2, 2);
          });
          y += 40;
        };
        section('코스별 최고 기록', d.pbs.slice(0, 6), true);
        section('최근 출전', d.recent, false);
        font(400, 24); g.fillStyle = '#8f8f8f';
        g.fillText('락앤런 대회 공식 기록 기준 (' + D.built.slice(0, 10) + ')', P, 1676);
        var sr = D.series.filter(function (s) { return d.series.indexOf(s.code) >= 0; })[0];
        font(700, 30); g.fillStyle = '#fff'; g.fillText('#락앤런' + (sr ? ' #' + sr.name.replace(/\s+/g, '') : ''), P, 1756);
        g.textAlign = 'right'; g.fillStyle = YEL; g.fillText('rocknrun.kr/records', W - P, 1756); g.textAlign = 'left';
        return cv;
      });
    }
    function cpImage(c, T, rows, pct) {
      var ff = getComputedStyle(el).fontFamily || 'sans-serif';
      var fl = document.fonts && document.fonts.load ? Promise.all(['400', '700', '800'].map(function (w) { return document.fonts.load(w + ' 40px ' + ff).catch(function () {}); })) : Promise.resolve();
      return Promise.all([loadLogo(), fl]).then(function (r) {
        var logo = r[0], W = 1080, H = 1920, P = 84, YEL = '#FBCB20';
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var g = cv.getContext('2d');
        var font = function (w, s) { g.font = w + ' ' + s + 'px ' + ff; };
        var fit = function (t, max) { if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
        var plain = function (s) { return String(s).replace(/<[^>]+>/g, ''); };
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        g.textBaseline = 'alphabetic';
        // 머리: 로고 + RECORDS
        if (logo) g.drawImage(logo, P, 150, 44 * logo.width / logo.height, 44);
        font(800, 30); g.fillStyle = YEL; g.textAlign = 'right';
        if (g.letterSpacing !== undefined) g.letterSpacing = '6px';
        g.fillText('RECORDS', W - P, 186);
        if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
        g.textAlign = 'left';
        // 제목
        var sr = D.series.filter(function (s) { return s.code === S.series; })[0];
        font(800, 38); g.fillStyle = YEL; g.fillText(fit(EVENT_TITLE[S.series] || (sr ? sr.name : ''), W - P * 2), P, 270);
        font(800, 72); g.fillStyle = '#fff'; g.fillText('MY RACE PLAN', P, 350);
        font(400, 34); g.fillStyle = '#bdbdbd'; g.fillText(fit(courseTitle(c) + ' 기록 기준', W - P * 2), P, 406);
        // 목표 기록
        g.fillStyle = YEL; g.fillRect(P, 456, W - P * 2, 200);
        font(700, 32); g.fillStyle = '#000'; g.fillText('목표 완주', P + 44, 514);
        font(800, 112); g.fillText(fmt(T), P + 40, 620);
        g.textAlign = 'right'; font(700, 32); g.fillText('이 기록이면', W - P - 44, 514);
        font(800, 64); g.fillText('상위 ' + pct + '%', W - P - 44, 612); g.textAlign = 'left';
        // 표
        var list = rows.map(function (x) { return { n: x.n, e: fmt(x.e), t: plain(clockAt(c.startClock, x.e)) }; });
        list.push({ n: '피니시', e: fmt(T), t: plain(clockAt(c.startClock, T)), fin: true });
        var top = 716, bottom = 1590, rh = Math.min(104, Math.floor((bottom - top - 60) / list.length)), fs = Math.max(26, Math.min(40, Math.round(rh * 0.4)));
        var cE = W - P - 300, cT = W - P;
        font(400, 26); g.fillStyle = '#8f8f8f';
        g.fillText('지점', P, top + 30); g.textAlign = 'right'; g.fillText('출발 후', cE, top + 30); g.fillText('예상 통과 시각', cT, top + 30); g.textAlign = 'left';
        var y = top + 60;
        g.fillStyle = '#333'; g.fillRect(P, y, W - P * 2, 2);
        list.forEach(function (x) {
          var by = y + rh / 2 + fs * 0.36;
          font(x.fin ? 800 : 400, fs); g.fillStyle = x.fin ? YEL : '#fff';
          g.fillText(fit(x.n, cE - P - 200), P, by);
          g.textAlign = 'right'; font(400, fs); g.fillStyle = '#bdbdbd'; g.fillText(x.e, cE, by);
          font(800, fs + 4); g.fillStyle = x.fin ? YEL : '#fff'; g.fillText(x.t, cT, by); g.textAlign = 'left';
          y += rh; g.fillStyle = '#262626'; g.fillRect(P, y - 1, W - P * 2, 2);
        });
        // 바닥
        font(400, 24); g.fillStyle = '#8f8f8f';
        g.fillText('출발 ' + (c.startClock || '-') + ' 기준 · 지난 대회 완주자 기록으로 계산한 참고용 예상치입니다.', P, 1640);
        g.fillText('올해 코스·출발 시각·컷오프는 대회 공지를 꼭 확인하세요.', P, 1676);
        font(700, 30); g.fillStyle = '#fff'; g.fillText(sr ? '#' + sr.name.replace(/\s+/g, '') : '', P, 1756);
        g.textAlign = 'right'; g.fillStyle = YEL; g.fillText('rocknrun.kr/records', W - P, 1756); g.textAlign = 'left';
        return cv;
      });
    }
    function saveCp(btn) {
      var box = el.querySelector('#rr-cpres'), cv = box && box._cv; if (!cv) return;
      var c = K[S.cpCourse], name = 'CP예상_' + (c ? c.label : '') + '_' + fmt(S.cpTarget).replace(/:/g, '') + '.png';
      saveImage(cv, name);
    }
    function saveImage(cv, name) {
      var url = cv.toDataURL('image/png'), bin = atob(url.split(',')[1]), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var file = typeof File === 'function' ? new File([u], name, { type: 'image/png' }) : null;
      var download = function () { var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
      if (!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))) return download();
      // 휴대폰: 이미지를 화면에 띄워 길게 눌러 저장 (인앱 브라우저에서도 됨) + 되는 기기는 공유 버튼
      var canShare = file && navigator.canShare && navigator.canShare({ files: [file] });
      var ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#111;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;box-sizing:border-box;font-family:inherit';
      ov.innerHTML = '<img alt="저장할 이미지" style="max-width:100%;max-height:72vh;border-radius:8px;box-shadow:0 0 0 1px #333;-webkit-touch-callout:default;user-select:auto">' +
        '<div style="color:#FBCB20;font-weight:700;font-size:16px;text-align:center">이미지를 길게 눌러 사진첩에 저장하세요</div>' +
        '<div style="display:flex;gap:10px">' + (canShare ? '<button type="button" data-ov="share" style="border:0;border-radius:10px;background:#FBCB20;color:#000;font-weight:700;font-size:15px;padding:11px 20px">공유하기</button>' : '') +
        '<button type="button" data-ov="close" style="border:1px solid #777;border-radius:10px;background:transparent;color:#fff;font-weight:700;font-size:15px;padding:11px 20px">닫기</button></div>';
      ov.querySelector('img').src = url;
      ov.addEventListener('click', function (e) {
        var k = e.target.getAttribute('data-ov');
        if (k === 'share') navigator.share({ files: [file] }).catch(function () {});
        else if (k === 'close' || e.target === ov) ov.remove();
      });
      document.body.appendChild(ov);
    }

    // ---------- 이벤트 ----------
    el.addEventListener('click', function (e) {
      var t = e.target.closest('button, tr.rr-click'); if (!t || !el.contains(t)) return;
      var ds = t.dataset;
      if (ds.tab) { S.tab = ds.tab; render(); }
      else if (ds.series) { S.series = ds.series; S.family = null; S.course = null; S.cpCourse = null; S.cpTarget = null; render(); }
      else if (ds.family) { S.family = ds.family; S.course = null; S.cpCourse = null; S.cpTarget = null; render(); }
      else if (ds.cpc) { S.cpCourse = ds.cpc; S.cpTarget = null; render(); }
      else if (ds.cpimg) saveCp(t);
      else if (ds.recimg) { var rb = el.querySelector('#rr-sres'); if (rb && rb._rv) saveImage(rb._rv, rb._rname); }
      else if (ds.course) { S.course = ds.course; S.filter = ''; S.page = 0; el.querySelectorAll('tr[data-course]').forEach(function (r) { r.classList.toggle('rr-sel', r.dataset.course === ds.course); }); courseDetail(K[ds.course]); }
      else if (ds.gf !== undefined) { S.gfilter = ds.gf; S.page = 0; el.querySelectorAll('[data-gf]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.gf === ds.gf); }); var ctx = el.querySelector('#rr-results')._ctx; results(ctx.c, ctx.rows); }
      else if (ds.showcp) { S.showCp = !S.showCp; t.setAttribute('aria-pressed', S.showCp); var ctx2 = el.querySelector('#rr-results')._ctx; results(ctx2.c, ctx2.rows); }
      else if (ds.pg) { S.page += +ds.pg; var ctx3 = el.querySelector('#rr-results')._ctx; results(ctx3.c, ctx3.rows); }
      else if (ds.rid) {
        if (view !== 'all' && view !== 'search') return;
        S.tab = 'search'; S.runner = ds.rid; if (ds.name) S.q = ds.name; S.single = false;
        if (el.querySelector('#rr-sres')) doSearch(); else render();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  function init() { document.querySelectorAll('.rr-app:not([data-rr-ready])').forEach(function (el) { el.setAttribute('data-rr-ready', '1'); App(el); }); }
  window.__rrInit = init;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
