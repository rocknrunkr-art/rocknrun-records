// 보충분(2022~2023)에서 생년월일을 못 찾은 선수 → 「선수 연결 확인.xlsx」
// 같은 이름 후보가 있으면 후보를 적어 두고, 사람이 '확정 생년월일' 칸을 채우면 legacy-jtr.cjs가 그 값을 쓴다.
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const { config, listUploadFiles, readUpload } = require('./common.cjs');
const OUT = path.join(path.dirname(config.metaPath), '선수 연결 확인.xlsx');

(async () => {
  const all = [];
  for (const f of listUploadFiles()) { const u = await readUpload(f); for (const c of u.courses) for (const r of c.rows) all.push({ t: u.title.replace(/_보충업로드$/, ''), c: c.sheet, ...r, legacy: /보충/.test(f) }); }
  const byName = {};
  all.filter(r => /^\d{4}-/.test(r.birth)).forEach(r => { const k = r.name.replace(/\s/g, ''); (byName[k] = byName[k] || []).push(r); });
  const miss = all.filter(r => r.legacy && !/^\d{4}-/.test(r.birth));
  // 이미 채운 확정값 보존
  const keep = new Map();
  if (fs.existsSync(OUT)) { const w = new ExcelJS.Workbook(); await w.xlsx.readFile(OUT); w.worksheets[0].eachRow((r, i) => { if (i > 1 && r.getCell(7).text) keep.set(r.getCell(1).text + '|' + r.getCell(3).text + '|' + r.getCell(4).text, r.getCell(7).text); }); }
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('확인 필요');
  ws.columns = [{ header: '대회', width: 30 }, { header: '코스', width: 12 }, { header: '배번', width: 8 }, { header: '이름', width: 12 }, { header: '성별/연령대', width: 11 }, { header: '같은 이름 후보 (생년월일 · 출전 기록)', width: 90 }, { header: '확정 생년월일 (예: 1985-03-02, 후보에 없으면 빈칸)', width: 22 }];
  let nCand = 0, nNone = 0;
  for (const r of miss) {
    const cands = byName[r.name.replace(/\s/g, '')] || [];
    const g = {}; cands.forEach(x => { (g[x.birth] = g[x.birth] || []).push(`${x.t.replace(/_지난대회.*$/, '')} ${x.c}(${x.gender})`); });
    const txt = Object.entries(g).map(([b, l]) => `${b} · ${[...new Set(l)].slice(0, 3).join(', ')}${l.length > 3 ? ' 외' : ''}`).join('\n');
    if (txt) nCand++; else nNone++;
    const key = r.t + '|' + r.bib + '|' + r.name;
    const row = ws.addRow([r.t, r.c, r.bib, r.name, [r.gender, r.birth].filter(Boolean).join(' '), txt || '(다른 대회 기록 없음 — 연결할 대상 없음)', keep.get(key) || '']);
    row.alignment = { wrapText: true, vertical: 'top' };
    if (txt) row.getCell(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF4CC' } };
  }
  ws.getRow(1).font = { bold: true }; ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = 'A1:G1';
  await wb.xlsx.writeFile(OUT);
  console.log(`생년월일 없음 ${miss.length}명 (후보 있음 ${nCand} · 다른 기록 없음 ${nNone}) → ${OUT}`);
})();
