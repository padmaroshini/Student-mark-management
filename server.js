const express = require('express');
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');
const bodyParser = require('body-parser');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const DATA_FILE = path.join(__dirname, 'data.xlsx');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

let students = [];

const SUBJECTS = ['Tamil','English','Physics','Chemistry','Biology','Maths'];

function computeTotalsAndRanks() {
  students.forEach(s => {
    s.total = SUBJECTS.reduce((sum, sub) => {
      const v = Number(s.marks[sub]) || 0;
      return sum + v;
    }, 0);
  });
  // Compute ranks (standard competition ranking)
  const sorted = [...students].sort((a,b)=> b.total - a.total);
  let rank = 0, prevTotal = null, itemsSeen = 0;
  for (const st of sorted) {
    itemsSeen += 1;
    if (st.total !== prevTotal) {
      rank = itemsSeen;
      prevTotal = st.total;
    }
    st.rank = rank;
  }
}

async function saveDataToExcel() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Students');

  // Define columns
  const cols = [
    { header: 'ID', key: 'id', width: 36 },
    { header: 'Serial', key: 'serial', width: 8 },
    { header: 'Name', key: 'name', width: 24 },
    ...SUBJECTS.map(s => ({ header: s, key: s, width: 12 })),
    { header: 'Total', key: 'total', width: 12 },
    { header: 'Rank', key: 'rank', width: 8 }
  ];
  ws.columns = cols;

  // Header styling
  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 22;
  headerRow.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2B7CFF' } };
  });

  // Add students
  students.forEach((s, idx) => {
    const rowObj = {
      id: s.id,
      serial: idx + 1,
      name: s.name,
    };
    SUBJECTS.forEach(sub => rowObj[sub] = Number(s.marks[sub] ?? 0));
    rowObj.total = Number(s.total ?? 0);
    rowObj.rank = s.rank ?? '';
    const row = ws.addRow(rowObj);
    // subtle alternating fill
    if (idx % 2 === 0) {
      row.eachCell(c => c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FBFF' } });
    }
  });

  // Compute subject stats
  const subjectVals = SUBJECTS.map(sub => students.map(st => Number(st.marks[sub] ?? 0)));
  const highest = subjectVals.map(arr => arr.length ? Math.max(...arr) : 0);
  const lowest = subjectVals.map(arr => arr.length ? Math.min(...arr) : 0);
  const avg = subjectVals.map(arr => arr.length ? (arr.reduce((a,b)=>a+b,0)/arr.length) : 0);
  const totals = students.map(s => Number(s.total ?? 0));
  const highestTotal = totals.length ? Math.max(...totals) : 0;
  const lowestTotal = totals.length ? Math.min(...totals) : 0;
  const avgTotal = totals.length ? (totals.reduce((a,b)=>a+b,0)/totals.length) : 0;

  // Blank row separator
  ws.addRow([]);

  // Summary rows: Highest, Lowest, Average
  const highRow = ws.addRow([
    '', '', 'Highest', ...highest, highestTotal, ''
  ]);
  const lowRow = ws.addRow([
    '', '', 'Lowest', ...lowest, lowestTotal, ''
  ]);
  const avgRow = ws.addRow([
    '', '', 'Average', ...avg.map(v => Number(v.toFixed(2))), Number(avgTotal.toFixed(2)), ''
  ]);

  [highRow, lowRow, avgRow].forEach(r => {
    r.font = { bold: true };
    r.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F6FF' } };
    });
  });

  // Make name/label column wider and freeze header
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  await wb.xlsx.writeFile(DATA_FILE);
}

async function loadDataFromExcel() {
  if (!fs.existsSync(DATA_FILE)) return;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(DATA_FILE);
  const ws = wb.getWorksheet('Students') || wb.worksheets[0];
  if (!ws) return;
  const rows = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // header
    rows.push(row.values);
  });
  students = rows.map(r => {
    // row.values is 1-indexed; values[1] is ID
    const id = r[1] || uuidv4();
    const name = r[3] || '';
    const marks = {};
    SUBJECTS.forEach((sub, i) => {
      marks[sub] = Number(r[4 + i] || 0);
    });
    const total = Number(r[10] || 0);
    const rank = r[11] || '';
    return { id, name, marks, total, rank };
  });
  computeTotalsAndRanks();
}

app.get('/api/students', (req,res)=>{
  computeTotalsAndRanks();
  res.json({students});
});

app.post('/api/students', async (req,res)=>{
  const { name, marks } = req.body;
  const id = uuidv4();
  const normalizedMarks = {};
  SUBJECTS.forEach(s => normalizedMarks[s] = Number(marks?.[s] ?? 0));
  const student = { id, name: name || '', marks: normalizedMarks };
  students.push(student);
  computeTotalsAndRanks();
  try { await saveDataToExcel(); } catch(e) { console.error(e); }
  res.json({ok:true, student});
});

app.put('/api/students/:id', async (req,res)=>{
  const id = req.params.id;
  const { name, marks } = req.body;
  const st = students.find(s=>s.id===id);
  if (!st) return res.status(404).json({error:'Not found'});
  st.name = name ?? st.name;
  SUBJECTS.forEach(s => st.marks[s] = Number(marks?.[s] ?? st.marks[s] ?? 0));
  computeTotalsAndRanks();
  try { await saveDataToExcel(); } catch(e) { console.error(e); }
  res.json({ok:true, student:st});
});

app.delete('/api/students/:id', async (req,res)=>{
  const id = req.params.id;
  const idx = students.findIndex(s=>s.id===id);
  if (idx === -1) return res.status(404).json({error:'Not found'});
  students.splice(idx,1);
  computeTotalsAndRanks();
  try { await saveDataToExcel(); } catch(e) { console.error(e); }
  res.json({ok:true});
});

app.get('/api/export', async (req,res)=>{
  // ensure file is up-to-date
  computeTotalsAndRanks();
  try { await saveDataToExcel(); } catch(e) { console.error(e); }
  res.download(DATA_FILE, 'students.xlsx');
});

const PORT = process.env.PORT || 3000;

loadDataFromExcel().then(()=>{
  app.listen(PORT, ()=>{
    console.log('Server listening on', PORT);
  });
}).catch(err=>{
  console.error('Failed to load data', err);
  app.listen(PORT, ()=>console.log('Server listening', PORT));
});
