// 업로드 양식(기존 홈페이지 기록업로드 엑셀) 읽기 공통 함수
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
// 공개 설정(config.json) + 이 PC 전용 설정(config.local.json: 폴더 경로, GitHub에 올리지 않음)
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const LOCAL = path.join(ROOT, 'config.local.json');
if (fs.existsSync(LOCAL)) Object.assign(config, JSON.parse(fs.readFileSync(LOCAL, 'utf8')));

const raw = v => (v && typeof v === 'object' && !(v instanceof Date))
  ? (v.result !== undefined ? v.result : v.richText ? v.richText.map(t => t.text).join('') : v.text)
  : v;
const str = v => { v = raw(v); if (v == null) return ''; if (v instanceof Date) return v.toISOString().replace('T', ' ').slice(0, 19); return String(v).trim(); };

// 파일 이름에서 시리즈 판별
const SERIES = [
  { code: 'JTR', name: '장수트레일레이스', test: f => /장수트레일레이스/.test(f) },
  { code: 'NIGHT', name: '장수 나이트트레일', test: f => /나이트트레일/.test(f) },
  { code: 'CV', name: '쿨밸리트레일레이스', test: f => /쿨밸리/.test(f) },
  { code: 'NH', name: '남해트레일레이스', test: f => /남해/.test(f) },
  { code: 'CANI', name: '캐니크로스 장수', test: f => /캐니크로스/.test(f) },
  { code: 'RF', name: '장수 레드푸드레이스', test: f => /레드푸드/.test(f) },
  { code: 'YS', name: '여수트레일레이스', test: f => /여수/.test(f) },
  { code: 'JA', name: '진안고원 포레스티벌', test: f => /진안/.test(f) },
];
const seriesOf = f => SERIES.find(s => s.test(f)) || { code: 'ETC', name: '기타' };

// 업로드 파일 목록
function listUploadFiles() {
  const out = [];
  for (const dir of config.uploadDirs) {
    if (!fs.existsSync(dir)) { console.warn('폴더 없음:', dir); continue; }
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.xlsx') || f.startsWith('~$')) continue;
      out.push(path.join(dir, f));
    }
  }
  return out;
}

const contestTitle = file => path.basename(file, '.xlsx').replace(/_지난대회_기록업로드.*$/, '').replace(/_기록업로드.*$/, '');

// 업로드 파일 1개 → { contestId, title, courses:[{courseId, sheet, cpNames, rows}] }
async function readUpload(file) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const res = { file, title: contestTitle(file), contestId: '', courses: [] };
  wb.eachSheet(ws => {
    if (ws.name === '입력안내') return;
    const h1 = ws.getRow(1), h2 = ws.getRow(2);
    if (str(h2.getCell(1).value) !== 'contestId') return;
    const cpNames = [];
    for (let c = 16; c <= 35; c++) {
      const t = str(h1.getCell(c).value);
      const nm = t.includes('\n') ? t.split('\n').slice(1).join(' ').trim() : '';
      cpNames.push(nm);
    }
    const course = { courseId: '', sheet: ws.name, cpNames, rows: [] };
    ws.eachRow((r, i) => {
      if (i < 3) return;
      const g = c => str(r.getCell(c).value);
      if (!res.contestId && g(1)) res.contestId = g(1);
      if (!course.courseId && g(2)) course.courseId = g(2);
      if (!g(4)) return; // 이름 없는 행(코스 표시 행) 제외
      const birth = raw(r.getCell(6).value);
      course.rows.push({
        bib: g(3), name: g(4), gender: g(5),
        birth: birth instanceof Date ? birth.toISOString().slice(0, 10) : g(6),
        nationality: g(11), start: g(12), finish: g(13), chip: g(14), memo: g(15),
        cps: Array.from({ length: 20 }, (_, k) => g(16 + k)),
      });
    });
    res.courses.push(course);
  });
  return res;
}

module.exports = { ROOT, config, raw, str, SERIES, seriesOf, listUploadFiles, readUpload, contestTitle };
