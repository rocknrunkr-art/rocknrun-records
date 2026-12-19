// 장수트레일레이스 전체 기록 엑셀의 2022~2023 시트 → 업로드 양식 엑셀(보충분)
// 연락처는 생년월일을 찾는 데만 쓰고 결과 파일에는 넣지 않는다.
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const { str, raw, listUploadFiles, readUpload } = require('./common.cjs');

const MASTER = process.argv[2];
const OUTDIR = process.argv[3];
const MEMBERS = process.argv[4]; // 선택: 아임웹 회원 내보내기(xlsx). 이름+연락처가 맞을 때만 생년월일을 가져온다
const EPOCH = Date.UTC(1899, 11, 30);
const dur = v => { v = raw(v); if (v instanceof Date) { const s = Math.round((v - EPOCH) / 1000); return s > 0 ? s : null; } const m = /^(\d+):(\d\d)(?::(\d\d))?/.exec(String(v || '')); return m ? m[1] * 3600 + m[2] * 60 + (+m[3] || 0) : null; };
const hms = s => s == null ? '' : `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const dt = v => { v = raw(v); if (v instanceof Date) return v.toISOString().replace('T', ' ').slice(0, 19); return str(v); };
const digits = p => String(p || '').replace(/\D/g, '').replace(/^82/, '0');
const nm = s => String(s || '').replace(/\s+/g, '');
const gen = g => /^(남|M)/i.test(g) ? '남' : /^(여|F)/i.test(g) ? '여' : '';
const birthNorm = v => { v = raw(v); if (v instanceof Date) return v.toISOString().slice(0, 10); const t = String(v || '').trim(); if (/^(19|20)\d{6}$/.test(t)) return t.slice(0, 4) + '-' + t.slice(4, 6) + '-' + t.slice(6, 8); const m = t.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };

(async () => {
  // 생년월일 찾기용 색인: 이름+전화, 이름+성별
  const byPhone = new Map(), byName = new Map();
  const addIdx = (name, phone, birth, g) => {
    if (!name || !birth) return;
    if (digits(phone)) byPhone.set(nm(name) + '|' + digits(phone), birth);
    const k = nm(name) + '|' + g; const s = byName.get(k) || new Set(); s.add(birth); byName.set(k, s);
  };
  for (const f of listUploadFiles()) {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(f);
    wb.eachSheet(ws => { if (ws.name === '입력안내') return; ws.eachRow((r, i) => { if (i < 4) return; addIdx(str(r.getCell(4).value), str(r.getCell(7).value), birthNorm(r.getCell(6).value), gen(str(r.getCell(5).value))); }); });
  }
  if (MEMBERS) {
    const mw = new ExcelJS.Workbook(); await mw.xlsx.readFile(MEMBERS); const ms = mw.worksheets[0]; const H = {};
    ms.getRow(1).eachCell((c, i) => H[str(c.value)] = i);
    ms.eachRow((r, i) => { if (i === 1) return; const n = str(r.getCell(H['이름']).value), ph = digits(str(r.getCell(H['연락처']).value)), b = birthNorm(r.getCell(H['생년월일']).value); if (n && ph && b && !byPhone.has(nm(n) + '|' + ph)) byPhone.set(nm(n) + '|' + ph, b); });
  }
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(MASTER);
  for (const n of ['230923 2회 20K', '230923 2회 38K-J']) wb.getWorksheet(n).eachRow((r, i) => { if (i < 4) return; addIdx(str(r.getCell(3).value), str(r.getCell(7).value), birthNorm(r.getCell(10).value), gen(str(r.getCell(4).value))); });
  const pre = wb.getWorksheet('230401 pre 20K');
  const preInfo = new Map();
  pre.eachRow((r, i) => { if (i < 4) return; const n = str(r.getCell(12).value); if (!n) return; const b = birthNorm(r.getCell(14).value), g = gen(str(r.getCell(13).value)); preInfo.set(nm(n), { b, g }); addIdx(n, str(r.getCell(15).value), b, g); });
  const stat = { phone: 0, name: 0, none: 0 };
  const findBirth = (name, phone, g, ageDecade) => {
    const p = byPhone.get(nm(name) + '|' + digits(phone)); if (p) { stat.phone++; return p; }
    const s = byName.get(nm(name) + '|' + g);
    if (s && s.size === 1) { const b = [...s][0]; if (!ageDecade || ageDecade.ok(b)) { stat.name++; return b; } }
    stat.none++; return '';
  };

  // 업로드 양식 쓰기
  // 사람이 확인한 연결(선수 연결 확인.xlsx의 확정 생년월일)
  const confirmed = new Map();
  const CONF = path.join(path.dirname(OUTDIR), '선수 연결 확인.xlsx');
  if (fs.existsSync(CONF)) { const cw = new ExcelJS.Workbook(); await cw.xlsx.readFile(CONF); cw.worksheets[0].eachRow((r, i) => { const b = birthNorm(r.getCell(7).value); if (i > 1 && b) confirmed.set(r.getCell(1).text + '|' + r.getCell(3).text + '|' + r.getCell(4).text, b); }); }
  async function writeUpload(file, contestId, courses) {
    const title = file.replace(/_보충업로드\.xlsx$/, '');
    for (const c of courses) for (const r of c.rows) { const b = confirmed.get(title + '|' + r.bib + '|' + r.name); if (b) r.birth = b; }
    const out = new ExcelJS.Workbook();
    for (const c of courses) {
      const ws = out.addWorksheet(c.sheet);
      const h1 = ['대회ID', '코스ID', '배번호 *', '이름 *', '성별 *', '생년월일 *', '연락처', '이메일', '영문 성', '영문 이름', '국적', '출발시각', '완주시각', '칩기록', '메모(DNF 사유 등)'];
      for (let k = 0; k < 20; k++) h1.push(c.cps[k] ? `CP${k + 1}\n${c.cps[k]}` : `CP${k + 1}`);
      ws.addRow(h1);
      ws.addRow(['contestId', 'courseId', 'bibNumber', 'name', 'gender', 'birthDate', 'phoneNumber', 'email', 'lastName', 'firstName', 'nationality', 'startTime', 'finishTime', 'chipTime', 'memo', ...Array.from({ length: 20 }, (_, k) => 'cp' + (k + 1))]);
      ws.addRow([contestId, c.id]);
      for (const r of c.rows) ws.addRow([contestId, c.id, r.bib, r.name, r.g, r.birth, '', '', '', '', r.nat || '', r.start || '', r.finish || '', r.chip || '', r.memo || '', ...(r.cps || [])]);
    }
    await out.xlsx.writeFile(path.join(OUTDIR, file));
    console.log(file, courses.map(c => `${c.sheet} ${c.rows.length}명`).join(', '));
  }
  fs.mkdirSync(OUTDIR, { recursive: true });

  // 1) 2022 제1회 38K-J: 출석(●)한 사람 = 출발자
  {
    const ws = wb.getWorksheet('220924 제1회 38J'); const rows = [];
    ws.eachRow((r, i) => {
      if (i < 2) return; const name = str(r.getCell(2).value); if (!name || str(r.getCell(1).value) !== '●') return;
      const g = gen(str(r.getCell(3).value)), st = str(r.getCell(8).value), sec = dur(r.getCell(7).value);
      rows.push({ bib: str(r.getCell(5).value), name, g, birth: findBirth(name, str(r.getCell(4).value), g), chip: /FINISH/i.test(st) ? hms(sec) : '', memo: /FINISH/i.test(st) ? '' : 'DNF' });
    });
    await writeUpload('2022 제1회 장수트레일레이스_보충업로드.xlsx', 'JTR-2022-1', [{ id: 'L2201', sheet: '38K-J', cps: [], rows }]);
  }
  // 2) 2023 프리레이스 20K: 왼쪽 순위표 = 완주, 오른쪽 명단의 CUT = 미완주, 불참 = 제외
  {
    const rows = [], seen = new Set();
    pre.eachRow((r, i) => {
      if (i < 4) return; const name = str(r.getCell(3).value), sec = dur(r.getCell(4).value); if (!name || sec == null) return;
      const inf = preInfo.get(nm(name)) || {}; seen.add(nm(name));
      rows.push({ bib: str(r.getCell(2).value), name, g: inf.g || '', birth: inf.b || findBirth(name, '', inf.g || ''), chip: hms(sec) });
    });
    pre.eachRow((r, i) => {
      if (i < 4) return; const name = str(r.getCell(8).value), st = str(r.getCell(9).value);
      if (!name || seen.has(nm(name)) || !/CUT/i.test(st)) return;
      const inf = preInfo.get(nm(name)) || {};
      rows.push({ bib: str(r.getCell(7).value), name, g: inf.g || '', birth: inf.b || '', memo: 'DNF (' + st.replace(/CUT/i, '컷오프').trim() + ')' });
    });
    await writeUpload('2023 장수트레일 프리레이스_보충업로드.xlsx', 'JTR-2023-PRE', [{ id: 'L2301', sheet: '20K', cps: [], rows }]);
  }
  // 3) 2023 제2회: START 있으면 출발자. 비고는 내부 메모라 사유만 남긴다
  {
    const courses = [];
    for (const [sheet, id, label] of [['230923 2회 38K-J', 'L2302', '38K-J'], ['230923 2회 20K', 'L2303', '20K']]) {
      const ws = wb.getWorksheet(sheet); const head = ws.getRow(3); let startCol = 0, finCol = 0; const cpCols = [];
      for (let c = 1; c <= ws.columnCount; c++) { const h = str(head.getCell(c).value); if (h === 'START') startCol = c; else if (h === 'FINISH') finCol = c; else if (/^(CP\d+|Hidden)/i.test(h)) cpCols.push([c, h.replace(/^CP\d+\./, '').replace(/^Hidden\.CP$/i, '히든 CP')]); }
      const rows = [];
      ws.eachRow((r, i) => {
        if (i < 4) return; const name = str(r.getCell(3).value); if (!name) return;
        const start = dt(r.getCell(startCol).value); if (!start) return;
        const note = str(r.getCell(12).value); if (/스위퍼/.test(note)) return;
        const sec = dur(r.getCell(14).value), g = gen(str(r.getCell(4).value));
        let memo = '';
        if (/DNF/i.test(note)) memo = 'DNF' + ((note.match(/(CP\d\s*)?(컷오프|CUT)/i) || [])[0] ? ' (' + (note.match(/(CP\d\s*)?(컷오프|CUT)/i)[0]).replace(/CUT/i, '컷오프') + ')' : '');
        else if (/피니시 컷오프/.test(note)) memo = 'DNF / 피니시 도착 (컷오프)';
        else if (sec == null) memo = 'DNF';
        rows.push({ bib: str(r.getCell(2).value), name, g, birth: birthNorm(r.getCell(10).value), nat: str(r.getCell(11).value), start, finish: dt(r.getCell(finCol).value), chip: hms(sec), memo, cps: cpCols.map(([c]) => dt(r.getCell(c).value)) });
      });
      courses.push({ id, sheet: label, cps: cpCols.map(x => x[1]), rows });
    }
    await writeUpload('2023 제2회 장수트레일레이스_보충업로드.xlsx', 'JTR-2023-2', courses);
  }
  // 4) 2023 서바이벌 70K: 연령대만 있음 → 이름·성별이 다른 기록과 하나로 맞고 나이대가 맞을 때만 같은 선수로 연결
  {
    const ws = wb.getWorksheet('231125 서바이벌 70K'); const rows = [];
    ws.eachRow((r, i) => {
      if (i < 3) return; const name = str(r.getCell(5).value), rk = str(r.getCell(2).value); if (!name || rk === 'DNS') return;
      const g = gen(str(r.getCell(9).value)), dec = +str(r.getCell(8).value);
      const ok = b => { const a = 2023 - +b.slice(0, 4); return Math.floor(a / 10) * 10 === dec; };
      const birth = findBirth(name, '', g, { ok });
      const sec = dur(r.getCell(3).value);
      rows.push({ bib: str(r.getCell(4).value), name, g, birth: birth || (dec ? dec + '대' : ''), nat: str(r.getCell(10).value), chip: /^\d+$/.test(rk) ? hms(sec) : '', memo: /^\d+$/.test(rk) ? '' : 'DNF' });
    });
    await writeUpload('2023 장수트레일 서바이벌 70K_보충업로드.xlsx', 'JTR-2023-SURV', [{ id: 'L2304', sheet: '서바이벌 70K', cps: [], rows }]);
  }
  console.log('생년월일 연결: 연락처', stat.phone, '· 이름(유일)', stat.name, '· 못 찾음', stat.none);
})();
