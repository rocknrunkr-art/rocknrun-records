// 업로드 양식 엑셀 + 대회·코스 정보 → 홈페이지 공개용 JSON (docs/data)
// 공개 파일에는 연락처·이메일·생년월일을 넣지 않는다. 선수 식별값은 비밀 솔트로 만든 해시.
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ROOT, config, str, listUploadFiles, readUpload } = require('./common.cjs');

const SALT = fs.readFileSync(path.join(ROOT, '.secret'), 'utf8').trim();
const OUT = path.join(ROOT, config.outDir);

// ---------- 시간 ----------
const hmsToSec = s => { const m = /^(\d+):(\d{1,2}):(\d{1,2})/.exec(s || ''); return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : null; };
const dtToSec = s => { const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) / 1000 : null; };
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const h = s.length >> 1; return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2); };
const mean = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null;

// ---------- 메타 ----------
async function readMeta() {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(config.metaPath);
  const rows = (name, keys) => { const o = []; wb.getWorksheet(name).eachRow((r, i) => { if (i === 1) return; const x = {}; keys.forEach((k, c) => x[k] = str(r.getCell(c + 1).value)); if (x.contestId) o.push(x); }); return o; };
  return {
    contests: rows('대회', ['contestId', 'series', 'seriesName', 'edition', 'title', 'date', 'venue', 'note', 'public']),
    courses: rows('코스', ['contestId', 'courseId', 'sheet', 'label', 'family', 'distance', 'elevation', 'cutoff', 'shortened', 'noRank', 'note', 'entries']),
  };
}

// ---------- 행 해석 ----------
function parseMemo(memo) {
  const out = { status: null, reason: '', team: '', dog: '', unranked: false };
  if (!memo) return out;
  // 시상제외·순위제외: 완주로 세되 순위·코스기록·명예의 전당에서는 뺀다
  // 비공개: 본인 요청으로 이름을 가리고 개인 기록 검색·명예의 전당에서 뺀다(통계 인원에는 남김)
  if (/비공개/.test(memo)) out.hidden = true;
  if (/(시상|순위)\s*제외/.test(memo)) { out.unranked = true; out.reason = '순위 제외'; }
  const t = memo.match(/팀\s*:\s*([^(/]+?)(?:\s*\(|\s*\/|$)/); if (t) out.team = t[1].trim();
  const d = memo.match(/반려견\s*:\s*([^(/]+?)(?:\s*\(|\s*\/|$)/); if (d) out.dog = d[1].trim();
  if (/^\s*DSQ/i.test(memo)) { out.status = 'DSQ'; out.reason = memo.replace(/^\s*DSQ\s*/i, '').replace(/^[(/\s]+|[)\s]+$/g, ''); }
  else if (/DNF/i.test(memo)) { out.status = 'DNF'; out.reason = memo.replace(/.*DNF\s*/i, '').replace(/^[(/\s]+|[)\s]+$/g, ''); }
  return out;
}
const ageGroup = (birth, year) => { if (/^\d0대$/.test(birth)) return birth === '10대' ? '10대' : birth; const y = +(String(birth).match(/^(\d{4})/) || [])[1]; if (!y || !year) return ''; const a = year - y; if (a < 10 || a > 99) return ''; return a < 20 ? '10대' : `${Math.floor(a / 10) * 10}대`; };
const normGender = g => /^(남|M|male)/i.test(g) ? 'M' : /^(여|F|female)/i.test(g) ? 'F' : '';
const runnerId = (name, birth) => crypto.createHmac('sha256', SALT).update(name.replace(/\s+/g, '') + '|' + String(birth).slice(0, 10)).digest('base64url').slice(0, 10);
const maskName = n => !config.maskNames || n.length < 2 ? n : n.length === 2 ? n[0] + '*' : n[0] + '*'.repeat(n.length - 2) + n[n.length - 1];

(async () => {
  const meta = await readMeta();
  const cMeta = new Map(meta.contests.map(c => [c.contestId, c]));
  const kMeta = new Map(meta.courses.map(c => [c.contestId + '|' + c.courseId, c]));

  const contests = [], courses = [], runners = new Map();
  const missing = [];
  for (const f of listUploadFiles()) {
    const up = await readUpload(f);
    const cm = cMeta.get(up.contestId);
    if (!cm) { missing.push(up.title); continue; }
    if (cm.public === 'N') continue;
    const year = +cm.date.slice(0, 4);
    const contest = { id: up.contestId, series: cm.series, seriesName: cm.seriesName, edition: cm.edition ? +cm.edition : null,
      title: cm.title, date: cm.date, venue: cm.venue, note: cm.note, courses: [] };
    for (const c of up.courses) {
      const km = kMeta.get(up.contestId + '|' + c.courseId);
      if (!km) { missing.push(`${up.title} / ${c.sheet}`); continue; }
      // CP 열: 이름이 있거나 기록이 하나라도 있는 열까지
      let nCp = 0; c.cpNames = c.cpNames.map(n => /^\s*예\)/.test(n || '') ? '' : n); // 양식의 예시 문구는 CP 이름이 아님
      for (let k = 0; k < 20; k++) if (c.cpNames[k] || c.rows.some(r => r.cps[k])) nCp = k + 1;
      const rows = c.rows.map(r => {
        const m = parseMemo(r.memo);
        const st = dtToSec(r.start), fin = dtToSec(r.finish);
        let sec = hmsToSec(r.chip); if (sec == null && st != null && fin != null) sec = fin - st;
        const status = m.status || (sec != null ? 'FIN' : 'DNF');
        const cps = r.cps.slice(0, nCp).map(v => { const t = dtToSec(v); return t != null && st != null ? t - st : null; });
        return { hidden: !!m.hidden, bib: r.bib, name: m.hidden ? '비공개' : r.name, g: normGender(r.gender), age: ageGroup(r.birth, year), status,
          unranked: m.unranked, sec: status === 'FIN' ? sec : null, arrived: status !== 'FIN' && sec != null, reason: m.reason, team: m.team, dog: m.dog,
          cps, startClock: r.start ? r.start.slice(11, 16) : '', rid: m.hidden ? '' : runnerId(r.name, r.birth) };
      });
      // 순위: 완주자 기록순 (릴레이는 팀 단위 중복이라 행 단위로 매기되 화면에서 팀으로 표시)
      const fins = rows.filter(r => r.status === 'FIN').sort((a, b) => a.sec - b.sec);
      const rankedFins = fins.filter(r => !r.unranked);
      rankedFins.forEach((r, i) => { r.rank = i + 1; });
      for (const g of ['M', 'F']) rankedFins.filter(r => r.g === g).forEach((r, i) => { r.grank = i + 1; });
      const noRank = km.noRank === 'Y', shortened = km.shortened === 'Y';
      const fs_ = fins.map(r => r.sec);
      const starters = rows.length;
      // 미완주자 마지막 통과 CP
      const lastCp = {}; rows.filter(r => r.status !== 'FIN').forEach(r => { let l = -1; r.cps.forEach((t, i) => { if (t != null) l = i; }); const key = l < 0 ? '출발' : `CP${l + 1}`; lastCp[key] = (lastCp[key] || 0) + 1; });
      const reasons = {}; rows.filter(r => r.status !== 'FIN').forEach(r => { const k = r.status === 'DSQ' ? 'DSQ' : /컷오프|cut/i.test(r.reason) ? '컷오프' : /피니시/.test(r.reason) ? '제한시간 후 도착' : /이탈/.test(r.reason) ? '코스이탈' : 'DNF'; reasons[k] = (reasons[k] || 0) + 1; });
      const ages = {}; rows.forEach(r => { if (r.age) ages[r.age] = (ages[r.age] || 0) + 1; });
      const cpMed = Array.from({ length: nCp }, (_, k) => median(fins.map(r => r.cps[k]).filter(v => v != null)));
      const course = {
        id: c.courseId, contestId: up.contestId, label: km.label || c.sheet, family: km.family, distance: km.distance ? +km.distance : null,
        elevation: km.elevation ? +km.elevation : null, cutoff: km.cutoff, shortened, noRank, note: km.note,
        date: (median(c.rows.map(r => dtToSec(r.start)).filter(v => v != null)) != null ? new Date(median(c.rows.map(r => dtToSec(r.start)).filter(v => v != null)) * 1000).toISOString().slice(0, 10) : cm.date),
        startClock: median(c.rows.map(r => dtToSec(r.start)).filter(v => v != null)),
        cpNames: c.cpNames.slice(0, nCp).map((n, i) => n || `CP${i + 1}`),
        stats: {
          starters, finishers: fins.length, entries: km.entries ? +km.entries : null, rate: pct(fins.length, starters),
          male: rows.filter(r => r.g === 'M').length, female: rows.filter(r => r.g === 'F').length,
          maleFin: fins.filter(r => r.g === 'M').length, femaleFin: fins.filter(r => r.g === 'F').length,
          best: rankedFins[0]?.sec ?? null, median: median(fs_), mean: mean(fs_), last: fs_.length ? fs_[fs_.length - 1] : null,
          bestM: rankedFins.find(r => r.g === 'M')?.sec ?? null, bestF: rankedFins.find(r => r.g === 'F')?.sec ?? null,
          ages, reasons, lastCp, cpMedian: cpMed,
        },
      };
      if (course.startClock != null) course.startClock = new Date(course.startClock * 1000).toISOString().slice(11, 16);
      contest.courses.push(course.id);
      courses.push(course);
      // 코스별 결과 파일
      rows.sort((a, b) => (a.rank || 1e9) - (b.rank || 1e9) || (b.cps.filter(v => v != null).length - a.cps.filter(v => v != null).length) || String(a.bib).localeCompare(String(b.bib), undefined, { numeric: true }));
      const outRows = rows.map(r => [r.bib, maskName(r.name), r.g, r.age, r.status, r.sec, r.rank || null, r.grank || null, r.cps, r.team || r.dog || '', r.reason, r.rid]);
      fs.writeFileSync(path.join(OUT, 'c', `${c.courseId}.json`), JSON.stringify({ id: c.courseId, cols: ['bib', 'name', 'g', 'age', 'status', 'sec', 'rank', 'grank', 'cps', 'extra', 'reason', 'rid'], rows: outRows }));
      // 선수별 기록
      for (const r of rows) {
        if (r.hidden) continue;
        let p = runners.get(r.rid);
        if (!p) { p = { id: r.rid, n: maskName(r.name), g: r.g, rec: [] }; runners.set(r.rid, p); }
        if (!p.g && r.g) p.g = r.g;
        p.rec.push([c.courseId, r.status, r.sec, r.rank || null, r.grank || null, r.age, r.bib]);
      }
    }
    contests.push(contest);
  }
  contests.sort((a, b) => a.date.localeCompare(b.date));
  const courseById = new Map(courses.map(c => [c.id, c]));
  const contestById = new Map(contests.map(c => [c.id, c]));

  // ---------- 코스 계열 (추이·명예의 전당) ----------
  const families = {};
  for (const c of courses) {
    const f = families[c.family] || (families[c.family] = { key: c.family, series: contestById.get(c.contestId).series, courses: [] });
    f.courses.push(c.id);
  }
  for (const f of Object.values(families)) {
    f.courses.sort((a, b) => (courseById.get(a).date + a).localeCompare(courseById.get(b).date + b));
    const last = courseById.get(f.courses[f.courses.length - 1]);
    f.label = last.label; f.noRank = f.courses.every(id => courseById.get(id).noRank);
    const ranked = f.courses.map(id => courseById.get(id)).filter(c => !c.shortened && !c.noRank);
    // 선수별 최고기록
    const best = new Map();
    const winners = [];
    for (const c of ranked) {
      const res = JSON.parse(fs.readFileSync(path.join(OUT, 'c', `${c.id}.json`), 'utf8')).rows;
      for (const r of res) {
        if (r[4] !== 'FIN' || r[6] == null || !r[11]) continue;
        const cur = best.get(r[11]);
        if (!cur || r[5] < cur.sec) best.set(r[11], { rid: r[11], name: r[1], g: r[2], sec: r[5], course: c.id, age: r[3] });
        if (r[7] === 1 && r[11]) winners.push({ course: c.id, g: r[2], name: r[1], sec: r[5], rid: r[11] });
      }
    }
    const all = [...best.values()];
    f.hof = { M: all.filter(x => x.g === 'M').sort((a, b) => a.sec - b.sec).slice(0, 10), F: all.filter(x => x.g === 'F').sort((a, b) => a.sec - b.sec).slice(0, 10) };
    f.winners = winners;
    f.finishCount = {};
  }

  // ---------- 다회 완주자 ----------
  const legends = [];
  for (const p of runners.values()) {
    const fins = p.rec.filter(r => r[1] === 'FIN' && !courseById.get(r[0]).noRank);
    if (fins.length >= 3) legends.push({ rid: p.id, name: p.n, g: p.g, finishes: fins.length, contests: new Set(fins.map(r => courseById.get(r[0]).contestId)).size,
      longest: fins.map(r => courseById.get(r[0]).family).filter((v, i, a) => a.indexOf(v) === i) });
  }
  legends.sort((a, b) => b.finishes - a.finishes || a.name.localeCompare(b.name));

  // ---------- 저장 ----------
  const series = {};
  for (const c of contests) (series[c.series] = series[c.series] || { code: c.series, name: c.seriesName, contests: [] }).contests.push(c.id);
  // 대회(시리즈) 전체 합계: 누적 출발·완주, 실제로 달린 사람 수
  for (const sr of Object.values(series)) {
    const ids = new Set(courses.filter(c => sr.contests.includes(c.contestId)).map(c => c.id));
    const cs = courses.filter(c => ids.has(c.id));
    const dates = sr.contests.map(id => contestById.get(id).date).sort();
    sr.starters = cs.reduce((a, c) => a + c.stats.starters, 0);
    sr.finishers = cs.reduce((a, c) => a + c.stats.finishers, 0);
    sr.people = [...runners.values()].filter(p => p.rec.some(r => ids.has(r[0]))).length;
    sr.years = [dates[0].slice(0, 4), dates[dates.length - 1].slice(0, 4)];
  }
  const summary = { built: new Date().toISOString(), contact: config.privacyContact || '', series: Object.values(series), contests, courses, families: Object.values(families), legends: legends.slice(0, 200) };
  fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary));
  const rlist = [...runners.values()].map(p => [p.id, p.n, p.g, p.rec]);
  fs.writeFileSync(path.join(OUT, 'runners.json'), JSON.stringify(rlist));
  // 남은 코스 파일 정리(삭제된 코스)
  const keep = new Set(courses.map(c => `${c.id}.json`));
  for (const f of fs.readdirSync(path.join(OUT, 'c'))) if (!keep.has(f)) fs.unlinkSync(path.join(OUT, 'c', f));

  const size = f => (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0) + 'KB';
  console.log(`대회 ${contests.length} · 코스 ${courses.length} · 기록 ${courses.reduce((a, c) => a + c.stats.starters, 0)} · 선수 ${runners.size}`);
  console.log(`summary.json ${size('summary.json')}, runners.json ${size('runners.json')}`);
  if (missing.length) console.log('⚠ 대회·코스 정보에 없음(npm run meta 먼저 실행):', missing.join(', '));
})();
