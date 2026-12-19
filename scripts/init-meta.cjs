// 대회·코스 정보 엑셀을 만들거나, 새 업로드 파일의 대회·코스를 빈 줄로 추가한다.
// 이미 있는 줄(사람이 고친 값)은 건드리지 않는다.
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const { config, str, seriesOf, listUploadFiles, readUpload } = require('./common.cjs');

const CONTEST_COLS = [
  ['contestId', '대회ID', 14], ['series', '시리즈코드', 11], ['seriesName', '시리즈명', 20], ['edition', '회차', 7],
  ['title', '대회명(표시)', 42], ['date', '날짜', 12], ['venue', '장소', 14], ['note', '특이사항(날씨 등)', 30], ['public', '공개(Y/N)', 9],
];
const COURSE_COLS = [
  ['contestId', '대회ID', 14], ['courseId', '코스ID', 8], ['sheet', '코스명(업로드 시트)', 24], ['label', '코스명(표시)', 18],
  ['family', '코스계열코드', 16], ['distance', '거리(km)', 9], ['elevation', '상승고도(m)', 11], ['cutoff', '제한시간', 10],
  ['shortened', '단축운영(Y)', 10], ['noRank', '순위·명예의전당 제외(Y)', 14], ['note', '비고', 30], ['entries', '신청인원', 9],
];

// 코스계열 추천값 (사람이 엑셀에서 고칠 수 있음)
function suggestFamily(series, sheet) {
  const s = sheet.toUpperCase().replace(/\s+/g, ' ');
  if (series === 'JTR') {
    if (/RELAY/.test(s)) return 'JTR-100M-RELAY';
    if (/MILER|100M/.test(s)) return 'JTR-100M';
    if (/100/.test(s)) return 'JTR-100K';
    if (/70/.test(s)) return 'JTR-70K';
    if (/40J|38K-J/.test(s)) return 'JTR-38J';
    if (/38/.test(s)) return 'JTR-38P';
    if (/20/.test(s)) return 'JTR-20K';
    if (/VT/.test(s)) return 'JTR-4K-VT';
    if (/\b5/.test(s) || /^5K/.test(s)) return 'JTR-5K';
  }
  const m = s.match(/(\d+(?:\.\d+)?)\s*K/);
  let km = m ? Math.round(parseFloat(m[1])) : '';
  if (series === 'CV' && km) km = 18; // 1회 17.7K → 18K 계열
  if (series === 'CANI' && /도그/.test(sheet)) return 'CANI-DOG6K';
  return `${series}-${km}K`;
}

async function readSheet(wb, name, cols) {
  const ws = wb.getWorksheet(name); const rows = [];
  if (!ws) return rows;
  ws.eachRow((r, i) => { if (i === 1) return; const o = {}; cols.forEach(([k], c) => o[k] = str(r.getCell(c + 1).value)); if (o.contestId) rows.push(o); });
  return rows;
}

function writeSheet(wb, name, cols, rows) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = cols.map(([k, h, w]) => ({ header: h, key: k, width: w }));
  rows.forEach(r => ws.addRow(r));
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E4A3B' } };
  ws.autoFilter = { from: 'A1', to: { row: 1, column: cols.length } };
}

(async () => {
  const metaPath = config.metaPath;
  let contests = [], courses = [];
  if (fs.existsSync(metaPath)) {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(metaPath);
    contests = await readSheet(wb, '대회', CONTEST_COLS);
    courses = await readSheet(wb, '코스', COURSE_COLS);
  }
  const haveC = new Set(contests.map(c => c.contestId));
  const haveK = new Set(courses.map(c => c.contestId + '|' + c.courseId));
  let addC = 0, addK = 0;
  for (const f of listUploadFiles()) {
    const up = await readUpload(f);
    if (!up.contestId) { console.warn('대회ID 없음:', f); continue; }
    const se = seriesOf(up.title);
    if (!haveC.has(up.contestId)) {
      const starts = up.courses.flatMap(c => c.rows.map(r => r.start)).filter(Boolean).sort();
      const ed = (up.title.match(/제(\d+)회/) || [])[1] || '';
      contests.push({ contestId: up.contestId, series: se.code, seriesName: se.name, edition: ed, title: up.title,
        date: starts.length ? starts[Math.floor(starts.length / 2)].slice(0, 10) : '', venue: '', note: '', public: 'Y' });
      haveC.add(up.contestId); addC++;
    }
    for (const c of up.courses) {
      const k = up.contestId + '|' + c.courseId;
      if (haveK.has(k)) continue;
      const fam = suggestFamily(se.code, c.sheet);
      courses.push({ contestId: up.contestId, courseId: c.courseId, sheet: c.sheet, label: c.sheet, family: fam,
        distance: '', elevation: '', cutoff: '', shortened: /단축/.test(c.sheet) ? 'Y' : '',
        noRank: /relay|릴레이|도그/i.test(c.sheet) ? 'Y' : '', note: '' });
      haveK.add(k); addK++;
    }
  }
  contests.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const ord = new Map(contests.map((c, i) => [c.contestId, i]));
  courses.sort((a, b) => (ord.get(a.contestId) - ord.get(b.contestId)) || (+a.courseId - +b.courseId));

  const wb = new ExcelJS.Workbook();
  writeSheet(wb, '대회', CONTEST_COLS, contests);
  writeSheet(wb, '코스', COURSE_COLS, courses);
  const g = wb.addWorksheet('안내');
  [
    '이 파일은 홈페이지 기록DB의 대회·코스 정보입니다. 기록 자체는 업로드 양식 엑셀(홈페이지 기록업로드 폴더)에서 읽습니다.',
    '· 새 대회 업로드 파일을 폴더에 넣고 npm run meta 를 실행하면 새 대회·코스가 아래에 자동으로 추가됩니다. 이미 있는 줄은 그대로 둡니다.',
    '· 코스계열코드: 해마다 이름이 달라도 같은 코스면 같은 코드(예: 38K-P, JTR 38P → JTR-38P). 명예의 전당·추이 통계는 이 코드로 묶습니다.',
    '· 단축운영(Y): 코스가 단축된 회차. 명예의 전당과 코스기록에서 빠지고, 통계에 "단축" 표시가 붙습니다.',
    '· 순위·명예의전당 제외(Y): 릴레이, 기록 없는 도그트레킹처럼 개인 순위를 매기지 않는 코스.',
    '· 공개(N): 그 대회를 홈페이지에서 숨깁니다.',
    '· 신청인원: 접수 인원(DNS 포함). 채우면 미출발률이 표시됩니다.',
    '· 거리·상승고도·제한시간은 채우면 화면에 표시됩니다. 비워 두면 표시하지 않습니다.',
  ].forEach(t => g.addRow([t]));
  g.getColumn(1).width = 120;
  fs.mkdirSync(path.dirname(metaPath), { recursive: true });
  await wb.xlsx.writeFile(metaPath);
  console.log(`대회 ${contests.length}개(새로 ${addC}), 코스 ${courses.length}개(새로 ${addK}) → ${metaPath}`);
})();
