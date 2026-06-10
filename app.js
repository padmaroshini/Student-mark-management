const SUBJECTS = ['Tamil','English','Physics','Chemistry','Biology','Maths'];

let students = [];
let editingId = null;

const studentsBody = document.getElementById('studentsBody');
const statsFoot = document.getElementById('statsFoot');
const addBtn = document.getElementById('addBtn');
const modal = document.getElementById('modal');
const studentForm = document.getElementById('studentForm');
const modalTitle = document.getElementById('modalTitle');
const cancelBtn = document.getElementById('cancelBtn');
const exportBtn = document.getElementById('exportBtn');

async function fetchStudents(){
  const res = await fetch('/api/students');
  const data = await res.json();
  students = data.students || [];
  renderTable();
}

function renderTable(){
  studentsBody.innerHTML = '';
  students.forEach((s, idx)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${idx+1}</td>
      <td class="name-cell">${escapeHtml(s.name)}</td>
      <td>${s.marks.Tamil||0}</td>
      <td>${s.marks.English||0}</td>
      <td>${s.marks.Physics||0}</td>
      <td>${s.marks.Chemistry||0}</td>
      <td>${s.marks.Biology||0}</td>
      <td>${s.marks.Maths||0}</td>
      <td>${s.total||0}</td>
      <td>${s.rank||''}</td>
      <td>
        <button class="small-btn" onclick="onEdit('${s.id}')">Edit</button>
        <button class="small-btn" onclick="onDelete('${s.id}')">Delete</button>
      </td>
    `;
    studentsBody.appendChild(tr);
  });
  renderStats();
}

function renderStats(){
  if (!students.length){ statsFoot.innerHTML = ''; return; }
  const totals = students.map(s=>s.total||0);
  const subjectVals = {};
  SUBJECTS.forEach(sub => subjectVals[sub] = students.map(s=>Number(s.marks[sub]||0)));

  const highest = SUBJECTS.map(sub => Math.max(...subjectVals[sub]));
  const lowest = SUBJECTS.map(sub => Math.min(...subjectVals[sub]));
  const avg = SUBJECTS.map(sub => (subjectVals[sub].reduce((a,b)=>a+b,0)/students.length).toFixed(2));
  const avgTotal = (totals.reduce((a,b)=>a+b,0)/students.length).toFixed(2);

  statsFoot.innerHTML = `
    <tr class="stats-high"><td colspan="2">Highest</td>${highest.map(v=>`<td>${v}</td>`).join('')}<td>${Math.max(...totals)}</td><td></td><td></td></tr>
    <tr class="stats-low"><td colspan="2">Lowest</td>${lowest.map(v=>`<td>${v}</td>`).join('')}<td>${Math.min(...totals)}</td><td></td><td></td></tr>
    <tr class="stats-avg"><td colspan="2">Average</td>${avg.map(v=>`<td>${v}</td>`).join('')}<td>${avgTotal}</td><td></td><td></td></tr>
  `;
}

function escapeHtml(s){ return String(s||'').replace(/[&<>"]/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c]); }

addBtn.addEventListener('click', ()=>{
  editingId = null;
  modalTitle.textContent = 'Add Student';
  studentForm.reset();
  showModal();
});

cancelBtn.addEventListener('click', hideModal);

studentForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const form = new FormData(studentForm);
  const payload = { name: form.get('name'), marks: {} };
  SUBJECTS.forEach(s => payload.marks[s] = Number(form.get(s) || 0));
  if (editingId){
    await fetch('/api/students/' + editingId, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  } else {
    await fetch('/api/students', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  }
  hideModal();
  fetchStudents();
});

function showModal(){ modal.classList.remove('hidden'); }
function hideModal(){ modal.classList.add('hidden'); }

window.onEdit = function(id){
  const s = students.find(x=>x.id===id);
  if (!s) return;
  editingId = id;
  modalTitle.textContent = 'Edit Student';
  studentForm.name.value = s.name || '';
  SUBJECTS.forEach(sub => studentForm[sub].value = s.marks[sub] ?? 0);
  showModal();
}

window.onDelete = async function(id){
  if (!confirm('Delete this student?')) return;
  await fetch('/api/students/' + id, { method:'DELETE' });
  fetchStudents();
}

exportBtn.addEventListener('click', ()=>{
  window.location = '/api/export';
});

fetchStudents();
