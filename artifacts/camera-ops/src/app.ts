// ══════════════════════════════════════════════════════
// API HELPERS
// ══════════════════════════════════════════════════════
const API_BASE = "/api";

async function apiGet(path: string) {
  const res = await fetch(API_BASE + path);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function apiPost(path: string, body: object) {
  const res = await fetch(API_BASE + path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function apiPut(path: string, body: object) {
  const res = await fetch(API_BASE + path, {
    method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function apiDelete(path: string) {
  const res = await fetch(API_BASE + path, { method: "DELETE" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ══════════════════════════════════════════════════════
// CONSTANTS
// ══════════════════════════════════════════════════════
const SECTIONS = ["database","it","ops","cairo","hotel","status","permissions"];

const ROLE_PERMS: Record<string, Record<string, any>> = {
  Admin:       {database:"edit",  it:"edit",  ops:"edit",  cairo:"edit",  hotel:"edit",  status:"edit",  permissions:"edit",  profile:"edit",  canAdd:true, canDelete:true},
  IT:          {database:"edit",  it:"edit",  ops:"view",  cairo:"none",  hotel:"none",  status:"view",  permissions:"none",  profile:"edit",  canAdd:true, canDelete:false},
  Operations:  {database:"view",  it:"view",  ops:"edit",  cairo:"view",  hotel:"view",  status:"edit",  permissions:"none",  profile:"edit",  canAdd:false,canDelete:false},
  Maintenance: {database:"view",  it:"view",  ops:"view",  cairo:"edit",  hotel:"none",  status:"view",  permissions:"none",  profile:"edit",  canAdd:false,canDelete:false},
  Hotel:       {database:"none",  it:"none",  ops:"none",  cairo:"none",  hotel:"edit",  status:"view",  permissions:"none",  profile:"edit",  canAdd:false,canDelete:false},
  Viewer:      {database:"view",  it:"view",  ops:"view",  cairo:"view",  hotel:"view",  status:"view",  permissions:"none",  profile:"edit",  canAdd:false,canDelete:false},
};

const STATUS_LIST = [
  "📥 Received","✅ Receipt Confirmed","🔧 Sent to Maintenance",
  "✅ Maint. Confirmed","📬 Returned from Maint.","✅ Return Confirmed",
  "🚚 Delivered to Hotel","✅ Hotel Confirmed","🏁 Completed","⚠️ Issue"
];

const CONFIRM_LIST = ["✅ Confirmed","⏳ Pending","❌ Rejected"];

const PAGES = [
  {id:"database",    label:"📋 Database",    roles:["Admin","IT","Operations","Maintenance","Viewer"]},
  {id:"it",          label:"💻 IT Dept.",     roles:["Admin","IT","Viewer"]},
  {id:"ops",         label:"⚙️ Operations",  roles:["Admin","Operations","IT","Viewer"]},
  {id:"cairo",       label:"🔧 Cairo Maint.",roles:["Admin","Maintenance","Operations","Viewer"]},
  {id:"hotel",       label:"🏨 Hotel",        roles:["Admin","Hotel","Operations","Viewer"]},
  {id:"status",      label:"📊 Status",       roles:["Admin","IT","Operations","Maintenance","Hotel","Viewer"]},
  {id:"permissions", label:"🔐 Permissions",  roles:["Admin"]},
  {id:"profile",     label:"👤 My Account",   roles:["Admin","IT","Operations","Maintenance","Hotel","Viewer"]},
];

// ══════════════════════════════════════════════════════
// IN-MEMORY DATA (loaded from API on login)
// ══════════════════════════════════════════════════════
let cameras: any[] = [];
let itData:   any[] = [];
let opsData:  any[] = [];
let cairoData:any[] = [];
let hotelData:any[] = [];
let USERS:    any[] = [];
let permUsers:any[] = [];

// ── STATE ──
let currentUser: any = null;
let currentPage = "database";
let photoUploadTarget: string | null = null;

// ══════════════════════════════════════════════════════
// LOAD ALL DATA FROM API
// ══════════════════════════════════════════════════════
async function loadAllData() {
  try {
    const [cams, it, ops, cairo, hotel, users] = await Promise.all([
      apiGet("/cameras"),
      apiGet("/it-data"),
      apiGet("/ops-data"),
      apiGet("/cairo-data"),
      apiGet("/hotel-data"),
      apiGet("/users"),
    ]);
    cameras  = cams;
    itData   = it.map((r: any) => ({ camId: r.camId, receivedBy: r.receivedBy, receiverDate: r.receiverDate, notes: r.notes, _id: r.id }));
    opsData  = ops.map((r: any) => ({ camId: r.camId, confirmedBy: r.confirmedBy, confirmDate: r.confirmDate, confirmStatus: r.confirmStatus, faultDesc: r.faultDesc, faultNotes: r.faultNotes, returnConfirmedBy: r.returnConfirmedBy, returnDate: r.returnDate, returnStatus: r.returnStatus, overallStatus: r.overallStatus, _id: r.id }));
    cairoData = cairo.map((r: any) => ({ ...r, _id: r.id }));
    hotelData = hotel.map((r: any) => ({ ...r, _id: r.id }));
    USERS    = users.map((u: any) => ({
      email: u.email, role: u.role, name: u.name, color: u.color,
      hotels: (() => { try { return JSON.parse(u.hotels); } catch { return ["ALL"]; } })(),
      pass: "",
    }));
    permUsers = JSON.parse(JSON.stringify(USERS));
  } catch(e: any) {
    showToast("Failed to load data: " + e.message, "red");
  }
}

// ══════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════
async function doLogin() {
  const emailEl = document.getElementById("loginEmail") as HTMLInputElement;
  const passEl  = document.getElementById("loginPass")  as HTMLInputElement;
  const errEl   = document.getElementById("loginError")!;
  const btn     = document.getElementById("loginBtn") as HTMLButtonElement;

  const email = emailEl.value.trim().toLowerCase();
  const pass  = passEl.value;

  btn.disabled = true;
  btn.textContent = "Signing in…";
  errEl.style.display = "none";

  try {
    const user = await apiPost("/auth/login", { email, pass });
    currentUser = user;
    // Store pass in memory for password change validation
    (currentUser as any)._pass = pass;
    await loadAllData();
    document.getElementById("loginScreen")!.style.display = "none";
    document.getElementById("app")!.style.display = "flex";
    setupTopbar();
    navigateTo("database");
  } catch {
    errEl.style.display = "block";
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign In →";
  }
}

function logout() {
  currentUser = null;
  cameras = []; itData = []; opsData = []; cairoData = []; hotelData = []; USERS = []; permUsers = [];
  document.getElementById("loginScreen")!.style.display = "flex";
  document.getElementById("app")!.style.display = "none";
  (document.getElementById("loginEmail") as HTMLInputElement).value = "";
  (document.getElementById("loginPass")  as HTMLInputElement).value = "";
  document.getElementById("loginError")!.style.display = "none";
}

// ══════════════════════════════════════════════════════
// TOPBAR
// ══════════════════════════════════════════════════════
function setupTopbar() {
  const av = document.getElementById("userAvatar")!;
  av.textContent = currentUser.name.slice(0,2).toUpperCase();
  (av as HTMLElement).style.background = currentUser.color;
  document.getElementById("userName")!.textContent  = currentUser.name;
  document.getElementById("userRoleLabel")!.textContent = currentUser.role;

  const nav = document.getElementById("topNav")!;
  nav.innerHTML = "";
  PAGES.forEach(p => {
    const perm = ROLE_PERMS[currentUser.role];
    if (!p.roles.includes(currentUser.role)) return;
    const hasAccess = perm && perm[p.id] && perm[p.id] !== "none";
    const btn = document.createElement("button");
    btn.className = "nav-btn";
    btn.innerHTML = hasAccess ? p.label : `${p.label} <span class="nav-lock">🔒</span>`;
    btn.onclick = () => navigateTo(p.id);
    btn.id = "nav_" + p.id;
    if (!hasAccess) (btn as HTMLElement).style.opacity = "0.5";
    nav.appendChild(btn);
  });
}

function navigateTo(pageId: string) {
  currentPage = pageId;
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  const btn = document.getElementById("nav_" + pageId);
  if (btn) btn.classList.add("active");
  renderPage(pageId);
}

// ══════════════════════════════════════════════════════
// PAGE ROUTER
// ══════════════════════════════════════════════════════
function renderPage(id: string) {
  const content = document.getElementById("mainContent")!;
  const perm    = ROLE_PERMS[currentUser.role] || {};
  const access  = perm[id] || "none";

  if (access === "none") {
    content.innerHTML = `<div class="access-denied"><div class="icon">🔒</div><p>You don't have access to this section</p><p style="color:var(--text3);font-size:12px">Contact Admin to request permission</p></div>`;
    return;
  }
  const canEdit = (access === "edit");
  switch (id) {
    case "database":    renderDatabase(content, canEdit, perm); break;
    case "it":          renderIT(content, canEdit, perm); break;
    case "ops":         renderOps(content, canEdit, perm); break;
    case "cairo":       renderCairo(content, canEdit, perm); break;
    case "hotel":       renderHotel(content, canEdit, perm); break;
    case "status":      renderStatus(content, canEdit, perm); break;
    case "permissions": renderPermissions(content); break;
    case "profile":     renderProfile(content); break;
  }
}

// ══════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════
function getCam(id: string)  { return cameras.find((c: any)  => c.id === id) || {}; }
function getIT(id: string)   { return itData.find((r: any)   => r.camId === id) || {}; }
function getOps(id: string)  { return opsData.find((r: any)  => r.camId === id) || {}; }

function statusBadge(s: string) {
  if (!s) return '<span class="badge badge-gray">—</span>';
  const map: Record<string, string> = {
    "📥 Received":"blue","✅ Receipt Confirmed":"green","🔧 Sent to Maintenance":"orange",
    "✅ Maint. Confirmed":"orange","📬 Returned from Maint.":"purple","✅ Return Confirmed":"purple",
    "🚚 Delivered to Hotel":"cyan","✅ Hotel Confirmed":"green","🏁 Completed":"green","⚠️ Issue":"red",
    "✅ Confirmed":"green","⏳ Pending":"orange","❌ Rejected":"red",
  };
  const cls = map[s] || "gray";
  return `<span class="badge badge-${cls}">${s}</span>`;
}

function editableInput(val: any, onChange: (v: string) => void, type = "text", opts: string[] | null = null) {
  if (opts) {
    const sel = document.createElement("select");
    sel.className = "editable";
    opts.forEach(o => {
      const op = document.createElement("option");
      op.value = o; op.textContent = o;
      if (o === val) op.selected = true;
      sel.appendChild(op);
    });
    sel.onchange = (e: Event) => onChange((e.target as HTMLSelectElement).value);
    return sel;
  }
  const inp = document.createElement("input");
  inp.type = type; inp.className = "editable"; inp.value = val || "";
  inp.onchange = (e: Event) => onChange((e.target as HTMLInputElement).value);
  return inp;
}

function filterByHotel(data: any[]) {
  if (!currentUser.hotels || currentUser.hotels.includes("ALL")) return data;
  return data.filter((r: any) => {
    const cam = getCam(r.camId || r.id);
    return currentUser.hotels.includes(cam.hotel);
  });
}

function showToast(msg: string, type = "green") {
  const t = document.getElementById("toast")!;
  const icons: Record<string,string> = { green:"✅", red:"❌", info:"ℹ️", warning:"⚠️" };
  const icon = icons[type] || "ℹ️";
  t.innerHTML = `<span>${icon}</span>${msg}`;
  t.className = "toast show";
  setTimeout(() => t.className = "toast", 2800);
}

// ══════════════════════════════════════════════════════
// PHOTO UPLOAD
// ══════════════════════════════════════════════════════
function triggerPhotoUpload(camId: string) {
  photoUploadTarget = camId;
  const el = document.getElementById("photoFileInput") as HTMLInputElement;
  el.value = "";
  el.click();
}

function compressImage(dataUrl: string, maxPx = 900): Promise<string> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxPx || height > maxPx) {
        if (width > height) { height = Math.round(height * maxPx / width); width = maxPx; }
        else { width = Math.round(width * maxPx / height); height = maxPx; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.80));
    };
    img.src = dataUrl;
  });
}

function viewPhoto(camId: string) {
  const cam = cameras.find((c: any) => c.id === camId);
  if (!cam?.photo) return;
  const win = window.open("", "_blank");
  if (win) {
    win.document.write(`<html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;min-height:100vh">
      <img src="${cam.photo}" style="max-width:100%;max-height:100vh;object-fit:contain" />
    </body></html>`);
    win.document.close();
  }
}

async function handlePhotoUpload(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function(e: ProgressEvent<FileReader>) {
    const raw = e.target!.result as string;
    if (photoUploadTarget) {
      const cam = cameras.find((c: any) => c.id === photoUploadTarget);
      if (cam) {
        showToast("Uploading photo…", "info");
        const compressed = await compressImage(raw);
        cam.photo = compressed;
        try {
          await apiPut(`/cameras/${cam.id}`, cam);
          showToast("Photo saved for " + photoUploadTarget);
          renderPage(currentPage);
        } catch(err: any) {
          showToast("Failed to save photo: " + err.message, "red");
        }
      }
    }
  };
  reader.readAsDataURL(file);
}

// ══════════════════════════════════════════════════════
// EXCEL EXPORT / IMPORT
// ══════════════════════════════════════════════════════
function exportToExcel(data: any[], filename: string, sheetName?: string) {
  try {
    const XLSX = (window as any).XLSX;
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, sheetName || "Sheet1");
    XLSX.writeFile(wb, filename || "export.xlsx");
    showToast(`Exported ${data.length} records to ${filename}`);
  } catch(e: any) {
    showToast("Export failed: " + e.message, "red");
  }
}

function exportCameras() {
  exportToExcel(cameras, `CamTrack_Database_${new Date().toISOString().slice(0,10)}.xlsx`, "Cameras");
}

function exportStatus() {
  const data = cameras.map((cam: any) => {
    const it    = getIT(cam.id);
    const ops   = getOps(cam.id);
    const cairo = cairoData.find((r: any) => r.camId === cam.id) || {};
    const hotel = hotelData.find((r: any) => r.camId === cam.id) || {};
    return {
      "Camera ID": cam.id, "Model": cam.model, "Hotel": cam.hotel, "Zone": cam.zone,
      "IT Receipt Date": (it as any).receiverDate || "",
      "Ops Confirm Status": (ops as any).confirmStatus || "",
      "Cairo Status": (cairo as any).branchStatus || "",
      "Hotel Status": (hotel as any).hotelStatus || "",
      "Current Status": cam.status,
    };
  });
  exportToExcel(data, `CamTrack_Status_${new Date().toISOString().slice(0,10)}.xlsx`, "Status");
}

function triggerImport() {
  const inp = document.getElementById("fileInputImport") as HTMLInputElement;
  inp.value = ""; inp.click();
}

async function handleImportFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function(e: ProgressEvent<FileReader>) {
    try {
      const XLSX = (window as any).XLSX;
      const data  = new Uint8Array(e.target!.result as ArrayBuffer);
      const wb    = XLSX.read(data, { type: "array" });
      const ws    = wb.Sheets[wb.SheetNames[0]];
      const json  = XLSX.utils.sheet_to_json(ws) as any[];
      if (!json.length) { showToast("No data found in file", "warning"); return; }

      const fields = ["id","model","type","serial","mac","ip","hotel","zone","status","notes"];
      const colMap: Record<string, string> = {};
      const sampleKeys = Object.keys(json[0]);
      fields.forEach(f => {
        const key = sampleKeys.find(k =>
          k.toLowerCase().replace(/[\s_]/g,"") === f.toLowerCase() ||
          k.toLowerCase().includes(f.toLowerCase()) ||
          f.toLowerCase().includes(k.toLowerCase().replace(/[\s_]/g,""))
        );
        if (key) colMap[f] = key;
      });

      if (!colMap.model && !colMap.id) { showToast("Could not identify required columns (Model, ID)", "red"); return; }

      let imported = 0;
      for (const row of json) {
        let id = colMap.id ? String((row as any)[colMap.id] || "") : "";
        if (!id) id = "CAM-" + (cameras.length + 1 + imported).toString().padStart(3, "0");
        if (cameras.find((c: any) => c.id === id)) continue;
        const newCam = {
          id,
          model:  colMap.model  ? String((row as any)[colMap.model]  || "") : "",
          type:   colMap.type   ? String((row as any)[colMap.type]   || "") : "",
          serial: colMap.serial ? String((row as any)[colMap.serial] || "") : "",
          mac:    colMap.mac    ? String((row as any)[colMap.mac]    || "") : "",
          ip:     colMap.ip     ? String((row as any)[colMap.ip]     || "") : "",
          hotel:  colMap.hotel  ? String((row as any)[colMap.hotel]  || "") : "",
          zone:   colMap.zone   ? String((row as any)[colMap.zone]   || "") : "",
          photo: "", notes: colMap.notes ? String((row as any)[colMap.notes] || "") : "",
          status: colMap.status ? String((row as any)[colMap.status] || "") : "📥 Received",
        };
        if (!STATUS_LIST.includes(newCam.status)) newCam.status = "📥 Received";
        try {
          const saved = await apiPost("/cameras", newCam);
          cameras.push(saved);
          imported++;
        } catch {}
      }
      showToast(`Imported ${imported} camera(s) successfully`);
      renderPage(currentPage);
    } catch(e: any) { showToast("Import failed: " + e.message, "red"); }
  };
  reader.readAsArrayBuffer(file);
  (event.target as HTMLInputElement).value = "";
}

// ══════════════════════════════════════════════════════
// STATS ROW
// ══════════════════════════════════════════════════════
function renderStats() {
  const total = cameras.length;
  const byStatus = (s: string) => cameras.filter((c: any) => c.status === s).length;
  return `<div class="stat-row">
    <div class="stat-card"><div class="stat-val">${total}</div><div class="stat-lbl">Total Cameras</div></div>
    <div class="stat-card"><div class="stat-val" style="color:#93c5fd">${byStatus("📥 Received")}</div><div class="stat-lbl">Received</div></div>
    <div class="stat-card"><div class="stat-val" style="color:#fcd34d">${cameras.filter((c: any) => c.status.includes("Maintenance")).length}</div><div class="stat-lbl">In Maintenance</div></div>
    <div class="stat-card"><div class="stat-val" style="color:#6ee7b7">${cameras.filter((c: any) => c.status.includes("Confirmed") || c.status.includes("Completed")).length}</div><div class="stat-lbl">Confirmed</div></div>
    <div class="stat-card"><div class="stat-val" style="color:#fca5a5">${byStatus("⚠️ Issue")}</div><div class="stat-lbl">Issues</div></div>
  </div>`;
}

// ══════════════════════════════════════════════════════
// DATABASE PAGE
// ══════════════════════════════════════════════════════
function renderDatabase(cont: HTMLElement, canEdit: boolean, perm: Record<string,any>) {
  cont.innerHTML = `
    <div class="page-header">
      <div class="page-title">📋 Camera Database <span style="font-size:12px;font-weight:400;color:var(--text3);font-family:var(--mono);margin-left:10px">MASTER SOURCE</span></div>
      <div class="page-sub">All cameras — data entered here syncs to all sections automatically</div>
    </div>
    ${renderStats()}
    <div class="table-wrap">
      <div class="table-toolbar">
        <input class="search-input" placeholder="🔍 Search cameras..." oninput="filterTable('dbTable',this.value)"/>
        <button class="action-btn export" onclick="exportCameras()">📤 Export XLSX</button>
        ${canEdit ? `<button class="action-btn import" onclick="triggerImport()">📥 Import XLSX</button>` : ""}
        ${canEdit && perm.canAdd ? `<button class="add-row-btn" onclick="openAddCamera()">+ Add Camera</button>` : ""}
      </div>
      <table id="dbTable">
        <thead><tr>
          <th>Camera ID</th><th>Model</th><th>Type</th><th>Serial Number</th>
          <th>MAC Address</th><th>IP Address</th><th>Hotel</th><th>Zone</th>
          <th>Photo</th><th>Status</th><th>Notes</th>
          ${canEdit && perm.canDelete ? `<th></th>` : ""}
        </tr></thead>
        <tbody id="dbBody"></tbody>
      </table>
    </div>`;
  renderDBRows(canEdit, perm);
}

function renderPhotoCell(cam: any, canEdit: boolean) {
  let html = `<div class="photo-cell">`;
  if (cam.photo && (cam.photo.startsWith("data:image") || cam.photo.startsWith("http"))) {
    html += `<img class="photo-preview" src="${cam.photo}" onclick="viewPhoto('${cam.id}')" title="Click to view full size" onerror="this.style.display='none'"/>`;
  } else {
    html += `<div style="width:60px;height:60px;border:1px dashed var(--border);border-radius:6px;display:flex;align-items:center;justify-content:center;color:var(--text3);font-size:20px">📷</div>`;
  }
  if (canEdit) html += `<span class="photo-upload-btn" onclick="triggerPhotoUpload('${cam.id}')">📸 Upload Photo</span>`;
  html += `</div>`;
  return html;
}

function renderDBRows(canEdit: boolean, perm: Record<string,any>) {
  const tbody = document.getElementById("dbBody");
  if (!tbody) return;
  const data = filterByHotel(cameras);
  tbody.innerHTML = "";
  if (!data.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="12">No cameras found — ${canEdit ? 'click <b>+ Add Camera</b> or <b>Import XLSX</b> to get started' : ''}</td></tr>`;
    return;
  }
  data.forEach((cam: any) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td><span class="td-auto">${cam.id}</span></td>`;
    if (canEdit) {
      const fields = [
        {k:"model",label:"Model"},{k:"type",label:"Type"},{k:"serial",label:"Serial"},
        {k:"mac",label:"MAC"},{k:"ip",label:"IP"},{k:"hotel",label:"Hotel"},{k:"zone",label:"Zone"},
      ];
      fields.forEach(f => {
        const td = document.createElement("td");
        const inp = editableInput(cam[f.k], async (v: string) => {
          cam[f.k] = v;
          try { await apiPut(`/cameras/${cam.id}`, cam); showToast(`${f.label} updated`); }
          catch(e: any) { showToast("Save failed: " + e.message, "red"); }
        });
        td.appendChild(inp); tr.appendChild(td);
      });
      const tdPh = document.createElement("td");
      tdPh.innerHTML = renderPhotoCell(cam, canEdit);
      tr.appendChild(tdPh);
      const tdSt = document.createElement("td");
      const stSel = editableInput(cam.status, async (v: string) => {
        cam.status = v;
        try {
          await apiPut(`/cameras/${cam.id}`, cam);
          const ops = opsData.find((r: any) => r.camId === cam.id);
          if (ops) { ops.overallStatus = v; await apiPut(`/ops-data/${cam.id}`, ops); }
          showToast("Status updated"); renderPage(currentPage);
        } catch(e: any) { showToast("Save failed: " + e.message, "red"); }
      }, "text", STATUS_LIST);
      tdSt.appendChild(stSel); tr.appendChild(tdSt);
      const tdN = document.createElement("td");
      const nInp = editableInput(cam.notes, async (v: string) => {
        cam.notes = v;
        try { await apiPut(`/cameras/${cam.id}`, cam); } catch {}
      });
      tdN.appendChild(nInp); tr.appendChild(tdN);
      if (perm.canDelete) {
        const tdD = document.createElement("td");
        const db = document.createElement("button");
        db.className = "del-btn"; db.textContent = "🗑";
        db.onclick = () => deleteCamera(cam.id);
        tdD.appendChild(db); tr.appendChild(tdD);
      }
    } else {
      tr.innerHTML += `
        <td>${cam.model}</td><td>${cam.type}</td>
        <td style="font-family:var(--mono);font-size:11px">${cam.serial}</td>
        <td style="font-family:var(--mono);font-size:11px">${cam.mac}</td>
        <td style="font-family:var(--mono);font-size:11px">${cam.ip}</td>
        <td>${cam.hotel}</td><td>${cam.zone}</td>
        <td>${renderPhotoCell(cam, false)}</td>
        <td>${statusBadge(cam.status)}</td>
        <td style="color:var(--text2)">${cam.notes || "—"}</td>`;
    }
    tbody.appendChild(tr);
  });
}

async function deleteCamera(id: string) {
  if (!confirm("Delete camera " + id + "? This cannot be undone.")) return;
  try {
    await apiDelete(`/cameras/${id}`);
    cameras   = cameras.filter((c: any)   => c.id !== id);
    itData    = itData.filter((r: any)    => r.camId !== id);
    opsData   = opsData.filter((r: any)   => r.camId !== id);
    cairoData = cairoData.filter((r: any) => r.camId !== id);
    hotelData = hotelData.filter((r: any) => r.camId !== id);
    showToast("Camera deleted", "red");
    renderPage(currentPage);
  } catch(e: any) { showToast("Delete failed: " + e.message, "red"); }
}

function openAddCamera() {
  const box = document.getElementById("modalBox")!;
  box.innerHTML = `
    <div class="modal-title">➕ Add New Camera</div>
    ${["model","type","serial","mac","ip","hotel","zone"].map(f => `
      <div class="modal-field">
        <label class="modal-label">${f.replace(/([A-Z])/g," $1").toUpperCase()}</label>
        <input class="modal-input" id="new_${f}" placeholder="${f}" />
      </div>`).join("")}
    <div class="modal-field">
      <label class="modal-label">STATUS</label>
      <select class="modal-input" id="new_status">
        ${STATUS_LIST.map(s => `<option value="${s}">${s}</option>`).join("")}
      </select>
    </div>
    <div class="modal-actions">
      <button class="modal-cancel" onclick="closeModal()">Cancel</button>
      <button class="modal-save" onclick="saveNewCamera()">Add Camera</button>
    </div>`;
  document.getElementById("modalBg")!.className = "modal-bg open";
}

async function saveNewCamera() {
  const newId = "CAM-" + (cameras.length + 1).toString().padStart(3, "0");
  const get = (id: string) => (document.getElementById(id) as HTMLInputElement)?.value || "";
  const newCam = {
    id: newId, model: get("new_model"), type: get("new_type"),
    serial: get("new_serial"), mac: get("new_mac"), ip: get("new_ip"),
    hotel: get("new_hotel"), zone: get("new_zone"), photo: "", notes: "",
    status: get("new_status"),
  };
  try {
    const saved = await apiPost("/cameras", newCam);
    cameras.push(saved);
    itData.push({ camId: newId, receivedBy: "", receiverDate: "", notes: "" });
    opsData.push({ camId: newId, confirmedBy: "", confirmDate: "", confirmStatus: "⏳ Pending", faultDesc: "", faultNotes: "", returnConfirmedBy: "", returnDate: "", returnStatus: "⏳ Pending", overallStatus: "📥 Received" });
    closeModal();
    showToast(`Camera ${newId} added`);
    renderPage(currentPage);
  } catch(e: any) { showToast("Failed to add camera: " + e.message, "red"); }
}

function closeModal() { document.getElementById("modalBg")!.className = "modal-bg"; }

// ══════════════════════════════════════════════════════
// IT DEPT
// ══════════════════════════════════════════════════════
function renderIT(cont: HTMLElement, canEdit: boolean, perm: Record<string,any>) {
  cont.innerHTML = `
    <div class="page-header">
      <div class="page-title">💻 IT Department</div>
      <div class="page-sub">Camera receipt · identification · asset registration</div>
    </div>
    <div class="table-wrap">
      <div class="table-toolbar">
        <input class="search-input" placeholder="🔍 Search..." oninput="filterTable('itTable',this.value)"/>
        ${canEdit && perm.canAdd ? `<button class="add-row-btn" onclick="openAddCamera()">+ Add Camera</button>` : ""}
      </div>
      <table id="itTable">
        <thead><tr>
          <th>Camera ID</th><th>Model</th><th>Serial</th>
          <th>MAC</th><th>IP</th><th>Hotel</th><th>Zone</th>
          <th>Received By</th><th>Receiver Date</th><th>Photo</th><th>Notes</th>
        </tr></thead>
        <tbody id="itBody"></tbody>
      </table>
    </div>`;

  const tbody = document.getElementById("itBody")!;
  filterByHotel(cameras).forEach((cam: any) => {
    let it: any = itData.find((r: any) => r.camId === cam.id);
    if (!it) { it = { camId: cam.id, receivedBy: "", receiverDate: "", notes: "" }; itData.push(it); }
    const tr = document.createElement("tr");
    const autoCell = (v: string) => `<td><span class="cell-auto">${v || "—"}</span></td>`;
    tr.innerHTML = `<td><span class="td-auto">${cam.id}</span></td>
      ${autoCell(cam.model)}${autoCell(cam.serial)}${autoCell(cam.mac)}${autoCell(cam.ip)}${autoCell(cam.hotel)}${autoCell(cam.zone)}`;
    if (canEdit) {
      const tdRB = document.createElement("td"); tdRB.appendChild(editableInput(it.receivedBy, async (v: string) => { it.receivedBy = v; try { await apiPut(`/it-data/${cam.id}`, it); } catch {} }));
      const tdRD = document.createElement("td"); tdRD.appendChild(editableInput(it.receiverDate, async (v: string) => { it.receiverDate = v; try { await apiPut(`/it-data/${cam.id}`, it); } catch {} }, "date"));
      const tdPh = document.createElement("td"); tdPh.innerHTML = renderPhotoCell(cam, canEdit);
      const tdN  = document.createElement("td"); tdN.appendChild(editableInput(it.notes, async (v: string) => { it.notes = v; try { await apiPut(`/it-data/${cam.id}`, it); } catch {} }));
      [tdRB, tdRD, tdPh, tdN].forEach(td => tr.appendChild(td));
    } else {
      tr.innerHTML += `<td>${it.receivedBy || "—"}</td><td style="font-family:var(--mono);font-size:11px">${it.receiverDate || "—"}</td>
        <td>${renderPhotoCell(cam, false)}</td>
        <td style="color:var(--text2)">${it.notes || "—"}</td>`;
    }
    tbody.appendChild(tr);
  });
}

// ══════════════════════════════════════════════════════
// OPERATIONS
// ══════════════════════════════════════════════════════
function renderOps(cont: HTMLElement, canEdit: boolean, _perm: Record<string,any>) {
  cont.innerHTML = `
    <div class="page-header">
      <div class="page-title">⚙️ Operations</div>
      <div class="page-sub">Receipt confirmation · fault notes · return confirmation</div>
    </div>
    <div class="table-wrap">
      <div class="table-toolbar">
        <input class="search-input" placeholder="🔍 Search..." oninput="filterTable('opsTable',this.value)"/>
      </div>
      <table id="opsTable">
        <thead><tr>
          <th>Camera ID</th><th>Model</th><th>Hotel</th>
          <th>Confirmed By</th><th>Confirm Date</th><th>Confirm Status</th>
          <th>Fault Description</th><th>Fault Notes</th>
          <th>Return Confirmed By</th><th>Return Date</th><th>Return Status</th><th>Overall Status</th>
        </tr></thead>
        <tbody id="opsBody"></tbody>
      </table>
    </div>`;
  const tbody = document.getElementById("opsBody")!;
  filterByHotel(cameras).forEach((cam: any) => {
    let ops: any = opsData.find((r: any) => r.camId === cam.id);
    if (!ops) { ops = { camId: cam.id, confirmedBy: "", confirmDate: "", confirmStatus: "⏳ Pending", faultDesc: "", faultNotes: "", returnConfirmedBy: "", returnDate: "", returnStatus: "⏳ Pending", overallStatus: "📥 Received" }; opsData.push(ops); }
    const tr = document.createElement("tr");
    tr.innerHTML = `<td><span class="td-auto">${cam.id}</span></td>
      <td><span class="cell-auto">${cam.model || "—"}</span></td>
      <td><span class="cell-auto">${cam.hotel || "—"}</span></td>`;
    if (canEdit) {
      const fields = [
        {k:"confirmedBy",t:"text"},{k:"confirmDate",t:"date"},
        {k:"confirmStatus",t:"select",opts:CONFIRM_LIST},
        {k:"faultDesc",t:"text"},{k:"faultNotes",t:"text"},
        {k:"returnConfirmedBy",t:"text"},{k:"returnDate",t:"date"},
        {k:"returnStatus",t:"select",opts:CONFIRM_LIST},
        {k:"overallStatus",t:"select",opts:STATUS_LIST},
      ];
      fields.forEach(f => {
        const td = document.createElement("td");
        const inp = (f.t === "select")
          ? editableInput(ops[f.k], async (v: string) => {
              ops[f.k] = v;
              if (f.k === "overallStatus") { cam.status = v; try { await apiPut(`/cameras/${cam.id}`, cam); } catch {} showToast("Status synced to DB"); }
              try { await apiPut(`/ops-data/${cam.id}`, ops); } catch {}
            }, "text", (f as any).opts)
          : editableInput(ops[f.k], async (v: string) => {
              ops[f.k] = v;
              try { await apiPut(`/ops-data/${cam.id}`, ops); } catch {}
            }, f.t);
        td.appendChild(inp); tr.appendChild(td);
      });
    } else {
      tr.innerHTML += `
        <td>${ops.confirmedBy || "—"}</td><td style="font-family:var(--mono);font-size:11px">${ops.confirmDate || "—"}</td>
        <td>${statusBadge(ops.confirmStatus)}</td>
        <td>${ops.faultDesc || "—"}</td><td style="color:var(--text2)">${ops.faultNotes || "—"}</td>
        <td>${ops.returnConfirmedBy || "—"}</td><td style="font-family:var(--mono);font-size:11px">${ops.returnDate || "—"}</td>
        <td>${statusBadge(ops.returnStatus)}</td><td>${statusBadge(ops.overallStatus)}</td>`;
    }
    tbody.appendChild(tr);
  });
}

// ══════════════════════════════════════════════════════
// CAIRO MAINTENANCE
// ══════════════════════════════════════════════════════
function renderCairo(cont: HTMLElement, canEdit: boolean, _perm: Record<string,any>) {
  cont.innerHTML = `
    <div class="page-header">
      <div class="page-title">🔧 Cairo Maintenance Branch</div>
      <div class="page-sub">Branch confirmation · repair work · parts & cost</div>
    </div>
    <div class="table-wrap">
      <div class="table-toolbar">
        <input class="search-input" placeholder="🔍 Search..." oninput="filterTable('cairoTable',this.value)"/>
        ${canEdit ? `<button class="add-row-btn" onclick="addCairoRow()">+ Add Repair Log</button>` : ""}
      </div>
      <table id="cairoTable">
        <thead><tr>
          <th>Camera ID</th><th>Model</th><th>Serial No.</th><th>MAC Address</th><th>Hotel</th>
          <th style="color:#fcd34d">Fault</th>
          <th>Branch Confirmed By</th><th>Confirm Date</th><th>Branch Status</th>
          <th>Technician</th><th>Repair Notes</th><th>Return Date</th><th>Cost (EGP)</th>
          ${canEdit ? `<th></th>` : ""}
        </tr></thead>
        <tbody id="cairoBody"></tbody>
      </table>
    </div>`;
  renderCairoRows(canEdit);
}

function renderCairoRows(canEdit: boolean) {
  const tbody = document.getElementById("cairoBody");
  if (!tbody) return;
  tbody.innerHTML = "";
  if (!cairoData.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="14">No maintenance logs — click + Add Repair Log</td></tr>`;
    return;
  }
  cairoData.forEach((row: any) => {
    const cam = getCam(row.camId);
    const ops = getOps(row.camId);
    const tr = document.createElement("tr");
    tr.innerHTML = `<td><span class="td-auto">${row.camId}</span></td>
      <td><span class="cell-auto">${(cam as any).model || "—"}</span></td>
      <td style="font-family:var(--mono);font-size:11px;color:var(--text2)">${(cam as any).serial || "—"}</td>
      <td style="font-family:var(--mono);font-size:11px;color:var(--text2)">${(cam as any).mac || "—"}</td>
      <td><span class="cell-auto">${(cam as any).hotel || "—"}</span></td>
      <td><span style="color:#fcd34d;font-size:12px">${(ops as any).faultDesc || "—"}</span></td>`;
    if (canEdit) {
      const fields = [
        {k:"branchConfirmedBy",t:"text"},{k:"confirmDate",t:"date"},
        {k:"branchStatus",t:"select",opts:CONFIRM_LIST},
        {k:"technician",t:"text"},{k:"repairNotes",t:"text"},
        {k:"returnDate",t:"date"},{k:"cost",t:"text"},
      ];
      fields.forEach(f => {
        const td = document.createElement("td");
        const inp = (f.t === "select")
          ? editableInput(row[f.k], async (v: string) => { row[f.k] = v; try { await apiPut(`/cairo-data/${row._id || row.id}`, row); } catch {} }, "text", (f as any).opts)
          : editableInput(row[f.k], async (v: string) => { row[f.k] = v; try { await apiPut(`/cairo-data/${row._id || row.id}`, row); } catch {} }, f.t);
        if (f.k === "cost") (inp as HTMLInputElement).placeholder = "0.00";
        td.appendChild(inp); tr.appendChild(td);
      });
      const tdD = document.createElement("td");
      const db = document.createElement("button"); db.className = "del-btn"; db.textContent = "🗑";
      db.onclick = async () => {
        try {
          await apiDelete(`/cairo-data/${row._id || row.id}`);
          cairoData = cairoData.filter((r: any) => r !== row);
          renderPage(currentPage);
        } catch(e: any) { showToast("Delete failed: " + e.message, "red"); }
      };
      tdD.appendChild(db); tr.appendChild(tdD);
    } else {
      tr.innerHTML += `
        <td>${row.branchConfirmedBy || "—"}</td>
        <td style="font-family:var(--mono);font-size:11px">${row.confirmDate || "—"}</td>
        <td>${statusBadge(row.branchStatus)}</td>
        <td>${row.technician || "—"}</td>
        <td style="color:var(--text2)">${row.repairNotes || "—"}</td>
        <td style="font-family:var(--mono);font-size:11px">${row.returnDate || "—"}</td>
        <td style="font-family:var(--mono)">${row.cost ? row.cost + " EGP" : "—"}</td>`;
    }
    tbody.appendChild(tr);
  });
}

function addCairoRow() {
  const box = document.getElementById("modalBox")!;
  const camOpts = cameras.map((c: any) => `<option value="${c.id}">${c.id} — ${c.model} (${c.hotel})</option>`).join("");
  box.innerHTML = `
    <div class="modal-title">🔧 Add Maintenance Log</div>
    <div class="modal-field"><label class="modal-label">Camera</label>
      <select class="modal-input" id="nc_camId">${camOpts}</select></div>
    ${["branchConfirmedBy","technician","repairNotes","cost"].map(f => `
      <div class="modal-field"><label class="modal-label">${f.replace(/([A-Z])/g," $1").toUpperCase()}</label>
      <input class="modal-input" id="nc_${f}" /></div>`).join("")}
    <div class="modal-actions">
      <button class="modal-cancel" onclick="closeModal()">Cancel</button>
      <button class="modal-save" onclick="saveCairoRow()">Save</button>
    </div>`;
  document.getElementById("modalBg")!.className = "modal-bg open";
}

async function saveCairoRow() {
  const get = (id: string) => (document.getElementById(id) as HTMLInputElement)?.value || "";
  const row = { camId: get("nc_camId"), branchConfirmedBy: get("nc_branchConfirmedBy"), confirmDate: "", branchStatus: "⏳ Pending", technician: get("nc_technician"), repairNotes: get("nc_repairNotes"), returnDate: "", cost: get("nc_cost") };
  try {
    const saved = await apiPost("/cairo-data", row);
    cairoData.push({ ...saved, _id: saved.id });
    closeModal(); showToast("Maintenance log added"); renderPage(currentPage);
  } catch(e: any) { showToast("Failed to save: " + e.message, "red"); }
}

// ══════════════════════════════════════════════════════
// HOTEL RECEIPT
// ══════════════════════════════════════════════════════
function renderHotel(cont: HTMLElement, canEdit: boolean, perm: Record<string,any>) {
  cont.innerHTML = `
    <div class="page-header">
      <div class="page-title">🏨 Hotel Receipt</div>
      <div class="page-sub">Camera delivery · hotel confirmation${currentUser.role === "Hotel" ? ` · Showing: <b>${currentUser.hotels.join(", ")}</b>` : ""}</div>
    </div>
    <div class="table-wrap">
      <div class="table-toolbar">
        <input class="search-input" placeholder="🔍 Search..." oninput="filterTable('hotelTable',this.value)"/>
        ${canEdit && perm.canAdd ? `<button class="add-row-btn" onclick="addHotelRow()">+ Add Delivery</button>` : ""}
      </div>
      <table id="hotelTable">
        <thead><tr>
          <th>Camera ID</th><th>Model</th><th>Serial No.</th><th>MAC Address</th><th>Hotel</th><th>Zone</th>
          <th>Delivered By</th><th>Delivery Date</th><th>Hotel Rep.</th>
          <th>Hotel Received By</th><th>Receipt Date</th><th>Hotel Status</th><th>Notes</th>
          ${canEdit ? `<th></th>` : ""}
        </tr></thead>
        <tbody id="hotelBody"></tbody>
      </table>
    </div>`;

  const tbody = document.getElementById("hotelBody")!;
  let data = hotelData;
  if (currentUser.role === "Hotel" && !currentUser.hotels.includes("ALL")) {
    data = hotelData.filter((r: any) => {
      const cam = getCam(r.camId);
      return currentUser.hotels.includes((cam as any).hotel);
    });
  }
  if (!data.length) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="12">No deliveries logged</td></tr>`;
    return;
  }
  data.forEach((row: any) => {
    const cam = getCam(row.camId);
    const tr = document.createElement("tr");
    tr.innerHTML = `<td><span class="td-auto">${row.camId}</span></td>
      <td><span class="cell-auto">${(cam as any).model || "—"}</span></td>
      <td style="font-family:var(--mono);font-size:11px;color:var(--text2)">${(cam as any).serial || "—"}</td>
      <td style="font-family:var(--mono);font-size:11px;color:var(--text2)">${(cam as any).mac || "—"}</td>
      <td><span class="cell-auto">${(cam as any).hotel || "—"}</span></td>
      <td><span class="cell-auto">${(cam as any).zone || "—"}</span></td>`;
    if (canEdit) {
      const fields = [
        {k:"deliveredBy",t:"text"},{k:"deliveryDate",t:"date"},{k:"hotelRep",t:"text"},
        {k:"hotelReceivedBy",t:"text"},{k:"receiptDate",t:"date"},
        {k:"hotelStatus",t:"select",opts:CONFIRM_LIST},{k:"notes",t:"text"},
      ];
      fields.forEach(f => {
        const td = document.createElement("td");
        const inp = (f.t === "select")
          ? editableInput(row[f.k], async (v: string) => { row[f.k] = v; try { await apiPut(`/hotel-data/${row._id || row.id}`, row); } catch {} }, "text", (f as any).opts)
          : editableInput(row[f.k], async (v: string) => { row[f.k] = v; try { await apiPut(`/hotel-data/${row._id || row.id}`, row); } catch {} }, f.t);
        td.appendChild(inp); tr.appendChild(td);
      });
      const tdD = document.createElement("td");
      const db = document.createElement("button"); db.className = "del-btn"; db.textContent = "🗑";
      db.onclick = async () => {
        try {
          await apiDelete(`/hotel-data/${row._id || row.id}`);
          hotelData = hotelData.filter((r: any) => r !== row);
          renderPage(currentPage);
        } catch(e: any) { showToast("Delete failed: " + e.message, "red"); }
      };
      tdD.appendChild(db); tr.appendChild(tdD);
    } else {
      tr.innerHTML += `
        <td>${row.deliveredBy || "—"}</td>
        <td style="font-family:var(--mono);font-size:11px">${row.deliveryDate || "—"}</td>
        <td>${row.hotelRep || "—"}</td><td>${row.hotelReceivedBy || "—"}</td>
        <td style="font-family:var(--mono);font-size:11px">${row.receiptDate || "—"}</td>
        <td>${statusBadge(row.hotelStatus)}</td>
        <td style="color:var(--text2)">${row.notes || "—"}</td>`;
    }
    tbody.appendChild(tr);
  });
}

function addHotelRow() {
  const box = document.getElementById("modalBox")!;
  let camOpts = cameras as any[];
  if (currentUser.role === "Hotel" && !currentUser.hotels.includes("ALL"))
    camOpts = cameras.filter((c: any) => currentUser.hotels.includes(c.hotel));
  box.innerHTML = `
    <div class="modal-title">🏨 Add Delivery Record</div>
    <div class="modal-field"><label class="modal-label">Camera</label>
      <select class="modal-input" id="nh_camId">${camOpts.map((c: any) => `<option value="${c.id}">${c.id} — ${c.model} (${c.hotel})</option>`).join("")}</select></div>
    ${["deliveredBy","hotelRep","hotelReceivedBy","notes"].map(f => `
      <div class="modal-field"><label class="modal-label">${f.replace(/([A-Z])/g," $1").toUpperCase()}</label>
      <input class="modal-input" id="nh_${f}" /></div>`).join("")}
    <div class="modal-actions">
      <button class="modal-cancel" onclick="closeModal()">Cancel</button>
      <button class="modal-save" onclick="saveHotelRow()">Save</button>
    </div>`;
  document.getElementById("modalBg")!.className = "modal-bg open";
}

async function saveHotelRow() {
  const get = (id: string) => (document.getElementById(id) as HTMLInputElement)?.value || "";
  const row = { camId: get("nh_camId"), deliveredBy: get("nh_deliveredBy"), deliveryDate: "", hotelRep: get("nh_hotelRep"), hotelReceivedBy: get("nh_hotelReceivedBy"), receiptDate: "", hotelStatus: "⏳ Pending", notes: get("nh_notes") };
  try {
    const saved = await apiPost("/hotel-data", row);
    hotelData.push({ ...saved, _id: saved.id });
    closeModal(); showToast("Delivery record added"); renderPage(currentPage);
  } catch(e: any) { showToast("Failed to save: " + e.message, "red"); }
}

// ══════════════════════════════════════════════════════
// STATUS BOARD
// ══════════════════════════════════════════════════════
function renderStatus(cont: HTMLElement, canEdit: boolean, _perm: Record<string,any>) {
  cont.innerHTML = `
    <div class="page-header">
      <div class="page-title">📊 Status Board</div>
      <div class="page-sub">Full lifecycle overview — real-time status of all cameras</div>
    </div>
    ${renderStats()}
    <div class="table-wrap">
      <div class="table-toolbar">
        <input class="search-input" placeholder="🔍 Search..." oninput="filterTable('statusTable',this.value)"/>
        <button class="action-btn export" onclick="exportStatus()">📤 Export XLSX</button>
        <div style="display:flex;gap:6px;margin-left:auto">
          ${STATUS_LIST.slice(0,5).map(s => `<button class="action-btn" style="font-size:10px;padding:5px 10px" onclick="filterByStatus('${s}')">${s}</button>`).join("")}
          <button class="action-btn" style="font-size:10px;padding:5px 10px;color:var(--accent)" onclick="filterByStatus('')">All</button>
        </div>
      </div>
      <table id="statusTable">
        <thead><tr>
          <th>Camera ID</th><th>Model</th><th>Hotel</th><th>Zone</th>
          <th>IT Receipt</th><th>Ops Confirm</th><th>Cairo Maint.</th><th>Hotel Confirm</th>
          <th>Current Status</th>
        </tr></thead>
        <tbody id="statusBody"></tbody>
      </table>
    </div>`;
  renderStatusRows(canEdit, "");
}

function filterByStatus(s: string) {
  renderStatusRows(ROLE_PERMS[currentUser.role]?.status === "edit", s);
}

function renderStatusRows(canEdit: boolean, filterStatus: string) {
  const tbody = document.getElementById("statusBody");
  if (!tbody) return;
  tbody.innerHTML = "";
  let data = filterByHotel(cameras);
  if (filterStatus) data = data.filter((c: any) => c.status === filterStatus);
  data.forEach((cam: any) => {
    const it    = getIT(cam.id) as any;
    const ops   = getOps(cam.id) as any;
    const cairo = cairoData.find((r: any) => r.camId === cam.id) || {} as any;
    const hotel = hotelData.find((r: any) => r.camId === cam.id) || {} as any;
    const tr = document.createElement("tr");
    if (canEdit) {
      tr.innerHTML = `<td><span class="td-auto">${cam.id}</span></td>
        <td>${cam.model}</td><td>${cam.hotel}</td><td>${cam.zone}</td>
        <td style="font-family:var(--mono);font-size:11px">${it.receiverDate || "—"}</td>
        <td>${statusBadge(ops.confirmStatus)}</td>
        <td>${statusBadge(cairo.branchStatus)}</td>
        <td>${statusBadge(hotel.hotelStatus)}</td><td>`;
      const td = tr.querySelector("td:last-child")!;
      const sel = editableInput(cam.status, async (v: string) => {
        cam.status = v;
        try {
          await apiPut(`/cameras/${cam.id}`, cam);
          const o = opsData.find((r: any) => r.camId === cam.id) as any;
          if (o) { o.overallStatus = v; await apiPut(`/ops-data/${cam.id}`, o); }
        } catch {}
        showToast("Status updated");
        renderStatusRows(canEdit, filterStatus);
      }, "text", STATUS_LIST);
      td.appendChild(sel);
    } else {
      tr.innerHTML = `<td><span class="td-auto">${cam.id}</span></td>
        <td>${cam.model}</td><td>${cam.hotel}</td><td>${cam.zone}</td>
        <td style="font-family:var(--mono);font-size:11px">${it.receiverDate || "—"}</td>
        <td>${statusBadge(ops.confirmStatus)}</td>
        <td>${statusBadge(cairo.branchStatus)}</td>
        <td>${statusBadge(hotel.hotelStatus)}</td>
        <td>${statusBadge(cam.status)}</td>`;
    }
    tbody.appendChild(tr);
  });
}

// ══════════════════════════════════════════════════════
// TABLE FILTER
// ══════════════════════════════════════════════════════
function filterTable(tableId: string, query: string) {
  const q = query.toLowerCase();
  const rows = document.querySelectorAll(`#${tableId} tbody tr`);
  rows.forEach(r => {
    (r as HTMLElement).style.display = r.textContent!.toLowerCase().includes(q) ? "" : "none";
  });
}

// ══════════════════════════════════════════════════════
// PERMISSIONS PAGE
// ══════════════════════════════════════════════════════
function renderPermissions(cont: HTMLElement) {
  const ROLE_OPTS = ["Admin","IT","Operations","Maintenance","Hotel","Viewer"];

  cont.innerHTML = `
    <div class="page-header">
      <div class="page-title">🔐 Permissions & Access Control</div>
      <div class="page-sub">Define exactly who can do what — per user, per section, per hotel.<br>Changes apply to all users with the same role.</div>
    </div>
    <div class="add-user-row">
      <input class="add-user-input" id="newUserEmail" placeholder="email@example.com"/>
      <select class="add-user-input" id="newUserRole" style="max-width:160px">
        ${ROLE_OPTS.map(r => `<option>${r}</option>`).join("")}
      </select>
      <input class="add-user-input" id="newUserPass" placeholder="Password" style="max-width:140px"/>
      <input class="add-user-input" id="newUserName" placeholder="Full Name" style="max-width:160px"/>
      <button class="add-row-btn" onclick="addPermUser()">+ Add User</button>
    </div>
    <div class="perm-grid" id="permGrid"></div>`;

  const grid = document.getElementById("permGrid")!;
  permUsers.forEach((u: any, ui: number) => {
    const rp = ROLE_PERMS[u.role] || {};
    const card = document.createElement("div"); card.className = "perm-card";
    const roleColor: Record<string,string> = { Admin:"#3b82f6",IT:"#06b6d4",Operations:"#10b981",Maintenance:"#f59e0b",Hotel:"#8b5cf6",Viewer:"#64748b" };
    const rc = roleColor[u.role] || "#64748b";
    const hotelOpts = [...new Set(cameras.map((c: any) => c.hotel).filter(Boolean))].sort() as string[];
    const sectionItems = SECTIONS.map(s => {
      const cur = rp[s] || "none";
      return `<div class="perm-item">
        <span class="perm-section-lbl">${s.toUpperCase()}</span>
        <select class="perm-select" style="border-color:${getPermColor(cur)}" onchange="changePerm(${ui},'${s}',this.value)">
          <option value="edit" ${cur==="edit"?"selected":""}>✏️ Edit</option>
          <option value="view" ${cur==="view"?"selected":""}>👁️ View</option>
          <option value="none" ${cur==="none"?"selected":""}>🚫 None</option>
        </select>
      </div>`;
    }).join("");

    const isAll = u.hotels.includes("ALL");
    const hotelTags = isAll
      ? `<span class="hotel-tag">🌍 ALL Hotels</span>`
      : u.hotels.map((h: string) => `<span class="hotel-tag">🏨 ${h}</span>`).join("");

    card.innerHTML = `<div class="perm-card-head">
      <div class="user-avatar" style="background:${rc}">${u.name.slice(0,2).toUpperCase()}</div>
      <div style="flex:1">
        <div class="perm-email">${u.name}</div>
        <div style="font-size:11px;color:var(--text3)">${u.email}</div>
      </div>
      <span class="perm-role-tag" style="background:${rc}22;color:${rc}">${u.role}</span>
      <select class="perm-select" style="margin-left:8px" onchange="changeRole(${ui},this.value)">
        ${ROLE_OPTS.map(r => `<option ${r===u.role?"selected":""}>${r}</option>`).join("")}
      </select>
      <button class="action-btn" style="margin-left:8px;color:var(--accent);border-color:rgba(59,130,246,.3);font-size:11px;padding:5px 10px" onclick="editUser(${ui})" title="Edit user details">✏️ Edit</button>
      <button class="del-btn" onclick="removePermUser(${ui})" style="margin-left:8px">🗑</button>
    </div>
    <div class="perm-body">
      ${sectionItems}
      <div class="perm-item" style="min-width:220px">
        <span class="perm-section-lbl">🏨 ALLOWED HOTELS</span>
        <div class="hotel-select-wrap">
          <div class="hotel-select-trigger" id="hotelTrigger_${ui}" onclick="toggleHotelDropdown(${ui})">
            ${hotelTags}
            <span class="arrow">▼</span>
          </div>
          <div class="hotel-dropdown" id="hotelDropdown_${ui}"></div>
        </div>
      </div>
    </div>`;
    grid.appendChild(card);
  });
}

function populateHotelDropdown(ui: number) {
  const dd = document.getElementById("hotelDropdown_" + ui);
  if (!dd) return;
  const u = permUsers[ui];
  const hotelOpts = [...new Set(cameras.map((c: any) => c.hotel).filter(Boolean))].sort() as string[];
  const isAll = u.hotels.includes("ALL");
  let html = `<div class="opt ${isAll?"selected":""}" onclick="selectHotelOpt(${ui},'ALL')">
    <span class="check">${isAll?"✓":""}</span>🌍 ALL Hotels</div>`;
  hotelOpts.forEach(h => {
    const sel = !isAll && u.hotels.includes(h);
    html += `<div class="opt ${sel?"selected":""}" onclick="selectHotelOpt(${ui},'${h.replace(/'/g,"\\'")}')">
      <span class="check">${sel?"✓":""}</span>🏨 ${h}</div>`;
  });
  dd.innerHTML = html;
}

function toggleHotelDropdown(ui: number) {
  const dd   = document.getElementById("hotelDropdown_" + ui);
  const trig = document.getElementById("hotelTrigger_" + ui);
  if (!dd) return;
  const isOpen = dd.classList.contains("show");
  document.querySelectorAll(".hotel-dropdown").forEach(d => d.classList.remove("show"));
  document.querySelectorAll(".hotel-select-trigger").forEach(t => t.classList.remove("open"));
  document.querySelectorAll(".perm-card").forEach(c => c.classList.remove("open-dd"));
  if (!isOpen) {
    dd.classList.add("show"); trig!.classList.add("open");
    const card = (trig as HTMLElement).closest(".perm-card");
    if (card) card.classList.add("open-dd");
    populateHotelDropdown(ui);
  }
}

async function selectHotelOpt(ui: number, val: string) {
  const u = permUsers[ui];
  if (val === "ALL") { u.hotels = ["ALL"]; }
  else {
    if (u.hotels.includes("ALL")) u.hotels = [];
    const idx = u.hotels.indexOf(val);
    if (idx > -1) u.hotels.splice(idx, 1); else u.hotels.push(val);
    if (u.hotels.length === 0) u.hotels = ["ALL"];
  }
  const user = USERS.find((u2: any) => u2.email === u.email);
  if (user) user.hotels = [...u.hotels];
  try {
    await apiPut(`/users/${encodeURIComponent(u.email)}`, { hotels: u.hotels });
    showToast("Hotel access updated");
  } catch {}
  renderPage("permissions");
}

function getPermColor(p: string) {
  const map: Record<string,string> = { edit:"#10b981",view:"#3b82f6",none:"#64748b",add:"#f59e0b" };
  return map[p] || "#64748b";
}

async function changeRole(ui: number, role: string) {
  permUsers[ui].role = role;
  const u = USERS.find((u2: any) => u2.email === permUsers[ui].email);
  if (u) u.role = role;
  try { await apiPut(`/users/${encodeURIComponent(permUsers[ui].email)}`, { role }); } catch {}
  showToast("Role updated — tabs shown/hidden based on new role");
  renderPage("permissions");
}

function changePerm(ui: number, section: string, val: string) {
  const role = permUsers[ui].role;
  ROLE_PERMS[role][section] = val;
  showToast(`Permission updated for ${role} role`);
}

async function removePermUser(ui: number) {
  if (!confirm("Remove user " + permUsers[ui].email + "?")) return;
  const email = permUsers[ui].email;
  try {
    await apiDelete(`/users/${encodeURIComponent(email)}`);
    permUsers.splice(ui, 1);
    USERS = USERS.filter((u: any) => u.email !== email);
    showToast("User removed", "red");
    renderPage("permissions");
  } catch(e: any) { showToast("Failed to remove user: " + e.message, "red"); }
}

async function addPermUser() {
  const email = (document.getElementById("newUserEmail") as HTMLInputElement).value.trim();
  const role  = (document.getElementById("newUserRole")  as HTMLSelectElement).value;
  const pass  = (document.getElementById("newUserPass")  as HTMLInputElement).value;
  const name  = (document.getElementById("newUserName")  as HTMLInputElement).value.trim() || email.split("@")[0];
  if (!email || !email.includes("@")) { showToast("Enter valid email", "red"); return; }
  if (USERS.find((u: any) => u.email === email.toLowerCase())) { showToast("User already exists", "red"); return; }
  try {
    await apiPost("/users", { email, pass, role, name, color: "#64748b", hotels: ["ALL"] });
    const newUser = { email: email.toLowerCase(), pass: "", role, name, color: "#64748b", hotels: ["ALL"] };
    USERS.push(newUser); permUsers.push({ ...newUser });
    showToast("User added — they can now log in");
    renderPage("permissions");
  } catch(e: any) { showToast("Failed to add user: " + e.message, "red"); }
}

function editUser(ui: number) {
  const u = permUsers[ui];
  const box = document.getElementById("modalBox")!;
  box.innerHTML = `
    <div class="modal-title">✏️ Edit User — ${u.name}</div>
    <div class="modal-field"><label class="modal-label">Full Name</label>
      <input class="modal-input" id="eu_name" value="${u.name}" placeholder="User's full name" /></div>
    <div class="modal-field"><label class="modal-label">Email Address</label>
      <input class="modal-input" id="eu_email" type="email" value="${u.email}" placeholder="user@email.com" /></div>
    <div class="modal-field"><label class="modal-label">New Password <span style="color:var(--text3);text-transform:none;letter-spacing:0">(leave blank to keep current)</span></label>
      <input class="modal-input" id="eu_pass" type="password" placeholder="Enter new password (min 6 chars)" autocomplete="new-password" /></div>
    <div class="modal-field"><label class="modal-label">Confirm New Password</label>
      <input class="modal-input" id="eu_pass2" type="password" placeholder="Re-enter the new password" autocomplete="new-password" /></div>
    <div class="modal-actions">
      <button class="modal-cancel" onclick="closeModal()">Cancel</button>
      <button class="modal-save" onclick="saveUserEdits(${ui})">Save Changes</button>
    </div>`;
  document.getElementById("modalBg")!.className = "modal-bg open";
}

async function saveUserEdits(ui: number) {
  const u = permUsers[ui];
  const oldEmail  = u.email;
  const newName   = (document.getElementById("eu_name")  as HTMLInputElement).value.trim();
  const newEmail  = (document.getElementById("eu_email") as HTMLInputElement).value.trim().toLowerCase();
  const newPass   = (document.getElementById("eu_pass")  as HTMLInputElement).value;
  const newPass2  = (document.getElementById("eu_pass2") as HTMLInputElement).value;
  if (!newName) { showToast("Name cannot be empty", "red"); return; }
  if (!newEmail || !newEmail.includes("@")) { showToast("Enter a valid email", "red"); return; }
  if (newEmail !== oldEmail && USERS.find((u2: any) => u2.email === newEmail)) { showToast("That email is already used", "red"); return; }
  if (newPass || newPass2) {
    if (newPass.length < 6) { showToast("New password must be at least 6 characters", "red"); return; }
    if (newPass !== newPass2) { showToast("Passwords do not match", "red"); return; }
  }
  const updates: any = { name: newName, newEmail };
  if (newPass) updates.pass = newPass;
  try {
    await apiPut(`/users/${encodeURIComponent(oldEmail)}`, updates);
    const idxU = USERS.findIndex((u2: any) => u2.email === oldEmail);
    if (idxU > -1) { USERS[idxU].name = newName; USERS[idxU].email = newEmail; if (newPass) USERS[idxU].pass = newPass; }
    u.name = newName; u.email = newEmail; if (newPass) u.pass = newPass;
    if (currentUser && currentUser.email === oldEmail) { currentUser.name = newName; currentUser.email = newEmail; if (newPass) currentUser._pass = newPass; setupTopbar(); }
    closeModal(); renderPage("permissions"); showToast("User details updated successfully");
  } catch(e: any) { showToast("Failed to update: " + e.message, "red"); }
}

// ══════════════════════════════════════════════════════
// PROFILE PAGE
// ══════════════════════════════════════════════════════
function renderProfile(cont: HTMLElement) {
  const u = currentUser;
  cont.innerHTML = `
    <div class="page-header">
      <div class="page-title">👤 My Account</div>
      <div class="page-sub">Update your personal information and change your password.</div>
    </div>
    <div class="profile-wrap">
      <div class="profile-card">
        <div class="profile-head">
          <div class="profile-avatar" style="background:${u.color}">${u.name.slice(0,2).toUpperCase()}</div>
          <div class="profile-info">
            <h3>${u.name}</h3>
            <p>${u.email}</p>
            <p style="margin-top:4px;color:var(--accent)">${u.role}</p>
          </div>
        </div>
        <h4 class="profile-section-title">👤 Personal Information</h4>
        <div class="profile-field"><label class="profile-label">Full Name</label>
          <input class="profile-input" id="prof_name" value="${u.name}" placeholder="Your full name" /></div>
        <div class="profile-field"><label class="profile-label">Email Address</label>
          <input class="profile-input" id="prof_email" type="email" value="${u.email}" placeholder="your@email.com" /></div>
        <div class="profile-actions">
          <span class="profile-saved" id="prof_saved">✅ Saved</span>
          <button class="profile-btn secondary" onclick="cancelProfile()">Cancel</button>
          <button class="profile-btn primary" onclick="saveProfile()">Save Changes</button>
        </div>
      </div>
      <div class="profile-card">
        <h4 class="profile-section-title">🔒 Change Password</h4>
        <div class="profile-field"><label class="profile-label">Current Password</label>
          <input class="profile-input" id="prof_oldpass" type="password" placeholder="Enter your current password" autocomplete="current-password" /></div>
        <div class="profile-row">
          <div class="profile-field"><label class="profile-label">New Password</label>
            <input class="profile-input" id="prof_newpass" type="password" placeholder="At least 6 characters" autocomplete="new-password" /></div>
          <div class="profile-field"><label class="profile-label">Confirm New Password</label>
            <input class="profile-input" id="prof_confirm" type="password" placeholder="Re-enter the new password" autocomplete="new-password" /></div>
        </div>
        <div class="profile-actions">
          <button class="profile-btn primary" onclick="changePassword()">Update Password</button>
        </div>
      </div>
    </div>`;
}

async function saveProfile() {
  const name  = (document.getElementById("prof_name")  as HTMLInputElement).value.trim();
  const email = (document.getElementById("prof_email") as HTMLInputElement).value.trim().toLowerCase();
  if (!name) { showToast("Name cannot be empty", "red"); return; }
  if (!email || !email.includes("@")) { showToast("Enter a valid email", "red"); return; }
  if (email !== currentUser.email && USERS.find((u: any) => u.email === email)) { showToast("That email is already in use", "red"); return; }
  try {
    await apiPut(`/users/${encodeURIComponent(currentUser.email)}`, { name, newEmail: email });
    const idx = USERS.findIndex((u: any) => u.email === currentUser.email);
    if (idx > -1) { USERS[idx].name = name; USERS[idx].email = email; }
    const pidx = permUsers.findIndex((u: any) => u.email === currentUser.email);
    if (pidx > -1) { permUsers[pidx].name = name; permUsers[pidx].email = email; }
    currentUser.name = name; currentUser.email = email;
    setupTopbar();
    const el = document.getElementById("prof_saved");
    if (el) { el.style.display = "inline"; setTimeout(() => { el.style.display = "none"; }, 2200); }
    showToast("Account information updated");
  } catch(e: any) { showToast("Failed to save: " + e.message, "red"); }
}

function cancelProfile() {
  renderProfile(document.getElementById("mainContent")!);
}

async function changePassword() {
  const oldpass = (document.getElementById("prof_oldpass") as HTMLInputElement).value;
  const newpass = (document.getElementById("prof_newpass") as HTMLInputElement).value;
  const confirm = (document.getElementById("prof_confirm") as HTMLInputElement).value;
  if (!oldpass) { showToast("Enter your current password", "red"); return; }
  // Verify old password via API login
  try {
    await apiPost("/auth/login", { email: currentUser.email, pass: oldpass });
  } catch {
    showToast("Current password is incorrect", "red"); return;
  }
  if (newpass.length < 6) { showToast("New password must be at least 6 characters", "red"); return; }
  if (newpass !== confirm) { showToast("New password and confirmation do not match", "red"); return; }
  try {
    await apiPut(`/users/${encodeURIComponent(currentUser.email)}`, { pass: newpass });
    currentUser._pass = newpass;
    (document.getElementById("prof_oldpass") as HTMLInputElement).value = "";
    (document.getElementById("prof_newpass") as HTMLInputElement).value = "";
    (document.getElementById("prof_confirm") as HTMLInputElement).value = "";
    showToast("Password updated successfully");
  } catch(e: any) { showToast("Failed to update password: " + e.message, "red"); }
}

// ══════════════════════════════════════════════════════
// EXPOSE ALL FUNCTIONS TO WINDOW (needed for onclick= attrs)
// ══════════════════════════════════════════════════════
const w = window as any;
w.doLogin          = doLogin;
w.logout           = logout;
w.navigateTo       = navigateTo;
w.filterTable      = filterTable;
w.filterByStatus   = filterByStatus;
w.exportCameras    = exportCameras;
w.exportStatus     = exportStatus;
w.triggerImport    = triggerImport;
w.handleImportFile = handleImportFile;
w.triggerPhotoUpload = triggerPhotoUpload;
w.handlePhotoUpload  = handlePhotoUpload;
w.viewPhoto          = viewPhoto;
w.openAddCamera    = openAddCamera;
w.saveNewCamera    = saveNewCamera;
w.deleteCamera     = deleteCamera;
w.closeModal       = closeModal;
w.addCairoRow      = addCairoRow;
w.saveCairoRow     = saveCairoRow;
w.addHotelRow      = addHotelRow;
w.saveHotelRow     = saveHotelRow;
w.addPermUser      = addPermUser;
w.removePermUser   = removePermUser;
w.changeRole       = changeRole;
w.changePerm       = changePerm;
w.editUser         = editUser;
w.saveUserEdits    = saveUserEdits;
w.selectHotelOpt   = selectHotelOpt;
w.toggleHotelDropdown = toggleHotelDropdown;
w.saveProfile      = saveProfile;
w.cancelProfile    = cancelProfile;
w.changePassword   = changePassword;

// ══════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════
document.getElementById("modalBg")!.onclick = (e: MouseEvent) => {
  if ((e.target as HTMLElement).id === "modalBg") closeModal();
};
document.getElementById("loginPass")!.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") doLogin(); });
document.getElementById("loginEmail")!.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") (document.getElementById("loginPass") as HTMLInputElement).focus(); });
document.addEventListener("click", (e: MouseEvent) => {
  if (!(e.target as HTMLElement).closest(".hotel-select-wrap")) {
    document.querySelectorAll(".hotel-dropdown").forEach(d => d.classList.remove("show"));
    document.querySelectorAll(".hotel-select-trigger").forEach(t => t.classList.remove("open"));
    document.querySelectorAll(".perm-card").forEach(c => c.classList.remove("open-dd"));
  }
});
