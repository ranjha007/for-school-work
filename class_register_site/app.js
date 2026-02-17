// ---------- Utilities ----------
const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "class_register_records_v1";

function nowISO() { return new Date().toISOString(); }
function fmtDate(iso){
  try{
    const d = new Date(iso);
    return d.toLocaleString();
  } catch { return "—"; }
}

function loadRecords(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(!raw) return [];
  try { return JSON.parse(raw) || []; }
  catch { return []; }
}

function saveRecords(records){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

// ---------- Offline Images (local assets) ----------
const IMAGES = [
  { name: "Classroom", url: "./assets/classroom.png", filename: "classroom.png" },
  { name: "Notebook", url: "./assets/notebook.png", filename: "notebook.png" },
  { name: "Students", url: "./assets/students.png", filename: "students.png" },
  { name: "School Building", url: "./assets/school_building.png", filename: "school_building.png" },
];

function initImages(){
  // Hero
  $("heroImg1").src = IMAGES[0].url;
  $("heroImg2").src = IMAGES[3].url;

  // Images tab
  $("img1").src = IMAGES[0].url;
  $("img2").src = IMAGES[1].url;
  $("img3").src = IMAGES[2].url;
  $("img4").src = IMAGES[3].url;

  // Download anchors (work offline too)
  $("dl1").href = IMAGES[0].url; $("dl1").setAttribute("download", IMAGES[0].filename);
  $("dl2").href = IMAGES[1].url; $("dl2").setAttribute("download", IMAGES[1].filename);
  $("dl3").href = IMAGES[2].url; $("dl3").setAttribute("download", IMAGES[2].filename);
  $("dl4").href = IMAGES[3].url; $("dl4").setAttribute("download", IMAGES[3].filename);
}

// ---------- Tabs ----------
function setTab(tabId){
  document.querySelectorAll(".tab").forEach(t => t.classList.add("hidden"));
  $(tabId).classList.remove("hidden");

  document.querySelectorAll(".navbtn").forEach(b => b.classList.remove("active"));
  document.querySelector(`.navbtn[data-tab="${tabId}"]`)?.classList.add("active");
}

function initTabs(){
  document.querySelectorAll(".navbtn").forEach(btn=>{
    btn.addEventListener("click", ()=> setTab(btn.dataset.tab));
  });
  setTab("tab-add");
}

// ---------- Stats ----------
function refreshStats(){
  const records = loadRecords();
  $("statCount").textContent = records.length;

  let last = "—";
  if(records.length){
    const maxUpdated = records.reduce((acc, r)=> (r.updatedAt > acc ? r.updatedAt : acc), records[0].updatedAt);
    last = fmtDate(maxUpdated);
  }
  $("statLast").textContent = last;
}

// ---------- Form ----------
function calcTotal(){
  const b = parseInt($("boys").value || "0", 10);
  const g = parseInt($("girls").value || "0", 10);
  $("total").value = String(Math.max(0,b) + Math.max(0,g));
}

function resetForm(){
  $("recordId").value = "";
  $("className").value = "";
  $("sectionName").value = "";
  $("boys").value = "0";
  $("girls").value = "0";
  calcTotal();
  $("saveBtn").textContent = "Save";
  $("formHint").textContent = "Tip: Data is saved offline in your browser.";
}

function upsertRecord(data){
  const records = loadRecords();
  const idx = records.findIndex(r => r.id === data.id);

  if(idx >= 0) records[idx] = data;
  else records.unshift(data);

  saveRecords(records);
}

function initForm(){
  $("boys").addEventListener("input", calcTotal);
  $("girls").addEventListener("input", calcTotal);
  calcTotal();

  $("resetBtn").addEventListener("click", resetForm);

  $("recordForm").addEventListener("submit", (e)=>{
    e.preventDefault();

    const className = $("className").value.trim();
    const sectionName = $("sectionName").value.trim();
    const boys = parseInt($("boys").value || "0", 10);
    const girls = parseInt($("girls").value || "0", 10);

    if(!className || !sectionName){
      $("formHint").textContent = "Class Name and Section are required.";
      return;
    }
    if(boys < 0 || girls < 0){
      $("formHint").textContent = "Boys/Girls cannot be negative.";
      return;
    }

    const existingId = $("recordId").value.trim();
    const id = existingId || crypto.randomUUID?.() || String(Date.now());

    const now = nowISO();
    const records = loadRecords();
    const old = records.find(r=> r.id === id);

    const record = {
      id,
      className,
      sectionName,
      boys,
      girls,
      total: boys + girls,
      createdAt: old?.createdAt || now,
      updatedAt: now
    };

    upsertRecord(record);
    renderTable();
    refreshStats();

    $("formHint").textContent = "Saved ✅ (Offline localStorage)";
    resetForm();
    setTab("tab-records");
  });
}

// ---------- Table / Search / Edit / Delete ----------
function renderTable(){
  const tbody = $("recordsBody");
  const q = ($("search")?.value || "").toLowerCase().trim();
  const records = loadRecords();

  const filtered = q
    ? records.filter(r => (r.className + " " + r.sectionName).toLowerCase().includes(q))
    : records;

  tbody.innerHTML = "";

  if(filtered.length === 0){
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="8" class="muted">No records found.</td>`;
    tbody.appendChild(tr);
    return;
  }

  filtered.forEach((r, i)=>{
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><span class="badge">${i+1}</span></td>
      <td>${escapeHtml(r.className)}</td>
      <td>${escapeHtml(r.sectionName)}</td>
      <td>${r.boys}</td>
      <td>${r.girls}</td>
      <td><b>${r.total}</b></td>
      <td>${fmtDate(r.updatedAt)}</td>
      <td style="white-space:nowrap;">
        <button class="btn" data-edit="${r.id}">Edit</button>
        <button class="btn" data-del="${r.id}">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("[data-edit]").forEach(btn=>{
    btn.addEventListener("click", ()=> startEdit(btn.getAttribute("data-edit")));
  });

  tbody.querySelectorAll("[data-del]").forEach(btn=>{
    btn.addEventListener("click", ()=> deleteRecord(btn.getAttribute("data-del")));
  });
}

function startEdit(id){
  const records = loadRecords();
  const r = records.find(x=> x.id === id);
  if(!r) return;

  $("recordId").value = r.id;
  $("className").value = r.className;
  $("sectionName").value = r.sectionName;
  $("boys").value = String(r.boys);
  $("girls").value = String(r.girls);
  calcTotal();

  $("saveBtn").textContent = "Update";
  $("formHint").textContent = "Editing record… click Update to save.";
  setTab("tab-add");
}

function deleteRecord(id){
  if(!confirm("Delete this record?")) return;
  const records = loadRecords().filter(r => r.id !== id);
  saveRecords(records);
  renderTable();
  refreshStats();
}

function initRecords(){
  $("search").addEventListener("input", renderTable);

  $("clearAllBtn").addEventListener("click", ()=>{
    if(!confirm("Clear ALL records?")) return;
    saveRecords([]);
    renderTable();
    refreshStats();
  });
}

// ---------- Backup / Restore ----------
function initBackup(){
  $("exportBtn").addEventListener("click", ()=>{
    const data = loadRecords();
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: nowISO(), records: data }, null, 2)], {type:"application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "class-register-backup.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $("importBtn").addEventListener("click", async ()=>{
    const file = $("importFile").files?.[0];
    if(!file) return alert("Please select a JSON file first.");

    try{
      const text = await file.text();
      const parsed = JSON.parse(text);
      const records = parsed.records;
      if(!Array.isArray(records)) throw new Error("Invalid backup format");
      saveRecords(records);
      renderTable();
      refreshStats();
      alert("Import successful ✅");
      setTab("tab-records");
    } catch (e){
      alert("Import failed: " + e.message);
    }
  });
}

// ---------- Security helper ----------
function escapeHtml(str){
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ---------- Init ----------
(function init(){
  $("year").textContent = String(new Date().getFullYear());
  initImages();
  initTabs();
  initForm();
  initRecords();
  initBackup();
  renderTable();
  refreshStats();
})();
