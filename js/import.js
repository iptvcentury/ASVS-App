
function scoreMatch(headerNorm, field){
  if (!headerNorm) return 0;
  let best = 0;
  for (const syn of field.synonyms){
    const s = norm(syn);
    if (!s) continue;
    if (headerNorm === s) best = Math.max(best, 200 + s.length);
    else if (Math.min(s.length, headerNorm.length) >= 3 && (headerNorm.includes(s) || s.includes(headerNorm))){
      best = Math.max(best, 80 + Math.min(s.length, headerNorm.length) * 2);
    }
  }
  return best;
}

/* --- MÉMORISATION DU MAPPING --- */
function loadSavedMapping(type, headers) {
  try {
    const saved = JSON.parse(localStorage.getItem('ti_mapping_' + type) || '{}');
    const map = {};
    headers.forEach((h, i) => {
      if (saved[h]) {
        const f = (type === 'diag' ? FIELDS_DIAG : FIELDS).find(x => x.key === saved[h]);
        if (f) map[f.key] = i;
      }
    });
    return Object.keys(map).length > 0 ? map : null;
  } catch(e) { return null; }
}

function saveMapping(type, headers, mapping) {
  try {
    const saved = {};
    Object.keys(mapping).forEach(key => {
      const colIndex = mapping[key];
      if (headers[colIndex]) saved[headers[colIndex]] = key;
    });
    localStorage.setItem('ti_mapping_' + type, JSON.stringify(saved));
  } catch(e) {}
}
/* -------------------------------- */

function autoMap(headers, fields){
  const pairs = [];
  fields.forEach(f => headers.forEach((h, i) => {
    const sc = scoreMatch(norm(h), f);
    if (sc > 0) pairs.push({ field: f.key, col: i, score: sc });
  }));
  pairs.sort((a, b) => b.score - a.score);
  const map = {}, usedCols = new Set();
  for (const p of pairs){
    if (map[p.field] != null || usedCols.has(p.col)) continue;
    map[p.field] = p.col; usedCols.add(p.col);
  }
  return map;
}
function detectHeaderRow(aoa, fields){
  let bestIdx = 0, bestScore = -Infinity;
  const max = Math.min(10, aoa.length);
  for (let i = 0; i < max; i++){
    const row = aoa[i] || [];
    let score = 0, nonEmpty = 0;
    row.forEach(cell => {
      if (cell == null || cell === '') return;
      nonEmpty++;
      const n = norm(cell);
      if (fields.some(f => f.synonyms.some(s => norm(s) === n))) score += 5;
      else if (fields.some(f => scoreMatch(n, f) > 0)) score += 3;
    });
    score += nonEmpty * 0.4 - (typeof row[0] === 'number' ? 2 : 0);
    if (score > bestScore){ bestScore = score; bestIdx = i; }
  }
  return bestIdx;
}
function buildHeaders(row, width){
  const out = [];
  for (let i = 0; i < width; i++){
    const v = row ? row[i] : null;
    out.push((v == null || String(v).trim() === '') ? `Colonne ${i + 1}` : String(v).replace(/\s+/g,' ').trim());
  }
  return out;
}

function switchImportTab(tab){
  STATE.importTab = tab;
  $$('.tab-btn[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  $$('.tab-content').forEach(c => c.classList.remove('active'));
  const target = document.getElementById('tabContent-' + tab);
  if (target) target.classList.add('active');
}
function openImportTab(tab){ switchImportTab(tab); showPage('import'); }
function switchColsTab(tab){
  STATE.colsTab = tab;
  $$('.tab-btn[data-cols-tab]').forEach(b => b.classList.toggle('active', b.dataset.colsTab === tab));
  const i = $('#colsTab-interv'), d = $('#colsTab-diag');
  if (i) i.style.display = tab === 'interv' ? '' : 'none';
  if (d) d.style.display = tab === 'diag' ? '' : 'none';
}

function initImport(){
  const dz = $('#dropzone'), input = $('#fileInput');
  if (!dz || !input) return;
  dz.addEventListener('click', () => input.click());
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
  dz.addEventListener('drop', e => {
    e.preventDefault(); dz.classList.remove('drag');
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0], 'interventions');
  });
  input.addEventListener('change', e => { if (e.target.files.length) handleFile(e.target.files[0], 'interventions'); });
  $('#sheetSelect').addEventListener('change', e => { STATE.sheetName = e.target.value; loadSheet('interventions'); });
  $('#headerSelect').addEventListener('change', e => { STATE.headerRowIndex = +e.target.value; rebuildFromSheet('interventions'); });
  $('#validateImport').addEventListener('click', validateImport);

  const dzDiag = $('#dropzoneDiag'), inputDiag = $('#fileInputDiag');
  dzDiag.addEventListener('click', () => inputDiag.click());
  dzDiag.addEventListener('dragover', e => { e.preventDefault(); dzDiag.classList.add('drag'); });
  dzDiag.addEventListener('dragleave', () => dzDiag.classList.remove('drag'));
  dzDiag.addEventListener('drop', e => {
    e.preventDefault(); dzDiag.classList.remove('drag');
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0], 'diagnostics');
  });
  inputDiag.addEventListener('change', e => { if (e.target.files.length) handleFile(e.target.files[0], 'diagnostics'); });
  $('#sheetSelectDiag').addEventListener('change', e => { STATE.diagSheetName = e.target.value; loadSheet('diagnostics'); });
  $('#headerSelectDiag').addEventListener('change', e => { STATE.diagHeaderRowIndex = +e.target.value; rebuildFromSheet('diagnostics'); });
  $('#validateImportDiag').addEventListener('click', validateImportDiag);
}

function handleFile(file, type){
  return new Promise((resolve, reject) => {
    if (!file) return resolve();
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)){ 
      toast('Format non supporté.', 'err'); 
      return reject(new Error('Format non supporté')); 
    }
    
    const isDiag = type === 'diagnostics';
    const fb = isDiag ? $('#importFeedbackDiag') : $('#importFeedback');
    if (fb) fb.textContent = `Lecture de « ${file.name} »…`;
    
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), { type:'array', cellDates:true });
        if (isDiag) {
          STATE.diagWorkbook = wb; STATE.diagSheetNames = wb.SheetNames; STATE.diagFileName = file.name;
          STATE.diagSheetName = wb.SheetNames[0];
          $('#sheetSelectDiag').innerHTML = wb.SheetNames.map(n => `<option value="${escapeAttr(n)}">${escapeHtml(n)}</option>`).join('');
          loadSheet('diagnostics'); $('#importStepsDiag').style.display = '';
          if (fb) fb.textContent = `Fichier « ${file.name} » chargé.`;
        } else {
          STATE.workbook = wb; STATE.sheetNames = wb.SheetNames; STATE.fileName = file.name;
          STATE.sheetName = wb.SheetNames[0];
          $('#sheetSelect').innerHTML = wb.SheetNames.map(n => `<option value="${escapeAttr(n)}">${escapeHtml(n)}</option>`).join('');
          loadSheet('interventions'); $('#importSteps').style.display = '';
          if (fb) fb.textContent = `Fichier « ${file.name} » chargé.`;
        }
        resolve();
      } catch (err){
        console.error(err);
        if (fb) fb.textContent = 'Erreur de lecture : ' + err.message;
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Erreur de lecture.'));
    reader.readAsArrayBuffer(file);
  });
}


function loadSheet(type){
  const isDiag = type === 'diagnostics';
  const ws = isDiag ? STATE.diagWorkbook.Sheets[STATE.diagSheetName] : STATE.workbook.Sheets[STATE.sheetName];
  if (!ws) return;
  const aoa = XLSX.utils.sheet_to_json(ws, { header:1, raw:true, defval:null, blankrows:false });
  const fields = isDiag ? FIELDS_DIAG : FIELDS;
  if (isDiag) { STATE.diagAoa = aoa; STATE.diagHeaderRowIndex = detectHeaderRow(aoa, fields); }
  else { STATE.aoa = aoa; STATE.headerRowIndex = detectHeaderRow(aoa, fields); }
  rebuildFromSheet(type);
}

function rebuildFromSheet(type){
  const isDiag = type === 'diagnostics';
  const aoa = isDiag ? STATE.diagAoa : STATE.aoa;
  const headerRowIndex = isDiag ? STATE.diagHeaderRowIndex : STATE.headerRowIndex;
  const fields = isDiag ? FIELDS_DIAG : FIELDS;
  if (!aoa.length){ toast('Feuille vide.', 'err'); return; }
  const hs = isDiag ? $('#headerSelectDiag') : $('#headerSelect');
  const maxRows = Math.min(12, aoa.length);
  let opts = '';
  for (let i = 0; i < maxRows; i++){
    const preview = (aoa[i] || []).slice(0, 5).map(c => c == null ? '' : String(c)).join(' | ').slice(0, 80);
    opts += `<option value="${i}" ${i === headerRowIndex ? 'selected' : ''}>Ligne ${i+1} — ${escapeHtml(preview)}</option>`;
  }
  hs.innerHTML = opts;
  const headerRow = aoa[headerRowIndex] || [];
  const width = Math.max(...aoa.slice(0, 50).map(r => (r ? r.length : 0)), headerRow.length);
  const headers = buildHeaders(headerRow, width);
  const savedMap = loadSavedMapping(isDiag ? 'diag' : 'interv', headers);
  const mapping = savedMap || autoMap(headers, fields);
  if (isDiag) { STATE.diagHeaders = headers; STATE.diagMapping = mapping; }
  else { STATE.headers = headers; STATE.mapping = mapping; }
  renderMapping(type); renderPreview(type); renderImportStats(type);
}

function renderImportStats(type){
  const isDiag = type === 'diagnostics';
  const aoa = isDiag ? STATE.diagAoa : STATE.aoa;
  const headerRow = isDiag ? STATE.diagHeaderRowIndex : STATE.headerRowIndex;
  const mapping = isDiag ? STATE.diagMapping : STATE.mapping;
  const fields = isDiag ? FIELDS_DIAG : FIELDS;
  const dataRows = aoa.slice(headerRow + 1).filter(r => r && r.some(c => c != null && c !== ''));
  let emptyCells = 0, totalCells = 0;
  dataRows.forEach(r => r.forEach(c => { totalCells++; if (c == null || c === '') emptyCells++; }));
  const keys = new Set(); let dup = 0;
  dataRows.forEach((r, i) => {
    let k = null;
    if (mapping.id != null && r[mapping.id] != null) k = 'id:' + String(r[mapping.id]).trim();
    if (!k) k = 'row:' + i;
    if (keys.has(k)) dup++; else keys.add(k);
  });
  const recognized = Object.keys(mapping).length;
  const targetId = isDiag ? '#importStatsDiag' : '#importStats';
  $(targetId).innerHTML = `
    <div class="stat-pill">Lignes : <b>${fmtNum(dataRows.length)}</b></div>
    <div class="stat-pill">Champs reconnus : <b>${recognized}/${fields.length}</b></div>
    <div class="stat-pill">Cellules vides : <b>${fmtNum(emptyCells)}</b> ${totalCells ? `(${fmtPct(emptyCells/totalCells*100)})` : ''}</div>
    <div class="stat-pill">Doublons : <b>${fmtNum(dup)}</b></div>`;
}

function renderMapping(type){
  const isDiag = type === 'diagnostics';
  const fields = isDiag ? FIELDS_DIAG : FIELDS;
  const headers = isDiag ? STATE.diagHeaders : STATE.headers;
  const mapping = isDiag ? STATE.diagMapping : STATE.mapping;
  const containerId = isDiag ? '#mapGridDiag' : '#mapGrid';
  const grid = $(containerId);
  
  // Liste des clés vitales pour l'alerte visuelle
  const essentialKeys = isDiag ? ['id', 'dateCreation', 'technicien'] : ['id', 'dateDebut', 'statut'];

  grid.innerHTML = fields.map(f => {
    const cur = mapping[f.key];
    const isEssential = essentialKeys.includes(f.key);
    const options = ['<option value="">— Non associé —</option>']
      .concat(headers.map((h, i) => `<option value="${i}" ${cur === i ? 'selected' : ''}>${escapeHtml(h)}</option>`))
      .join('');
      
    // Affichage du badge de statut (Alerte rouge si vital et manquant)
    let status = cur == null 
      ? (isEssential ? '<span class="tag crit">⚠️ Manquant</span>' : '<span class="tag grey">Non associé</span>') 
      : '<span class="tag ok">Associé</span>';
      
    return `<div class="map-row" style="${isEssential && cur == null ? 'border: 2px solid var(--red); background: #fff5f5;' : ''}">
      <div class="map-label">
        ${escapeHtml(f.label)} ${isEssential ? '<span style="color:var(--red); font-weight:bold">*</span>' : ''}
        <small>Colonne source</small>
      </div>
      <select data-field="${f.key}">${options}</select>
      <div style="text-align:right">${status}</div>
    </div>`;
  }).join('');
  
  $$(`${containerId} select`).forEach(sel => {
    sel.addEventListener('change', e => {
      const field = e.target.dataset.field;
      const val = e.target.value;
      const targetMap = isDiag ? STATE.diagMapping : STATE.mapping;
      
      if (val === '') {
        delete targetMap[field];
      } else {
        Object.keys(targetMap).forEach(k => { 
          if (targetMap[k] === +val && k !== field) delete targetMap[k]; 
        });
        targetMap[field] = +val;
      }
      
      renderMapping(type); 
      renderPreview(type); 
      renderImportStats(type);
    });
  });
}

function renderPreview(type){
  const isDiag = type === 'diagnostics';
  const aoa = isDiag ? STATE.diagAoa : STATE.aoa;
  const start = isDiag ? STATE.diagHeaderRowIndex : STATE.headerRowIndex;
  const headers = isDiag ? STATE.diagHeaders : STATE.headers;
  const rows = aoa.slice(start, start + 21);
  const head = `<tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>`;
  const body = rows.map((r, i) => {
    const cls = i === 0 ? 'style="background:#fff5f5;font-weight:600"' : '';
    return `<tr ${cls}>${headers.map((_, c) => {
      const v = r ? r[c] : null;
      return `<td>${v == null ? '<span class="muted">—</span>' : escapeHtml(String(v instanceof Date ? fmtDate(v) : v))}</td>`;
    }).join('')}</tr>`;
  }).join('');
  const targetId = isDiag ? '#previewWrapDiag' : '#previewWrap';
  const hintId = isDiag ? '#previewHintDiag' : '#previewHint';
  $(targetId).innerHTML = `<table class="data"><thead>${head}</thead><tbody>${body}</tbody></table>`;
  $(hintId).textContent = `20 premières lignes sur ${fmtNum(Math.max(0, aoa.length - start - 1))}`;
}

function validateImport(){
  if (!STATE.aoa.length){ toast('Aucune donnée.', 'err'); return; }
  
  // SÉCURITÉ 1 : Si le fichier n'a aucune colonne reconnue du tout
  if (Object.keys(STATE.mapping).length === 0) {
    alert("⚠️ ERREUR FATALE : Aucune colonne n'a été reconnue.\nVérifiez que vous avez sélectionné la bonne ligne d'en-tête.");
    return;
  }

  // SÉCURITÉ 2 : Vérification des colonnes vitales
  const essential = [
    { key: 'id', name: 'N° ticket (ID)' },
    { key: 'dateDebut', name: 'Date de création' },
    { key: 'statut', name: 'Statut' }
  ];
  const missing = essential.filter(f => STATE.mapping[f.key] === undefined || STATE.mapping[f.key] === null);
  
  if (missing.length > 0) {
    const list = missing.map(m => " - " + m.name).join("\n");
    if (!confirm(`⚠️ ATTENTION : Colonnes vitales non reconnues !\n\nLes colonnes suivantes sont introuvables :\n${list}\n\nLes graphiques risquent d'être vides. Voulez-vous vraiment continuer l'importation ?`)) {
      return; 
    }
  }

  showLoader('Analyse et importation des interventions...');
  
  setTimeout(() => {
    try {
      const rows = buildRecords(STATE.aoa, STATE.headerRowIndex, STATE.headers, STATE.mapping);
      if (!rows.length){ toast('Aucune ligne exploitable.', 'err'); return; }
      
      saveMapping('interv', STATE.headers, STATE.mapping);
      
      const merge = $('#mergeImport').checked;
      let finalRows = rows, dups = 0;
      
      if (merge && STATE.records.length){
        const existingMap = new Map(STATE.records.filter(r => r.id).map(r => [r.id, r]));
        const keptNew = [];
        rows.forEach(r => {
          if (r.id && existingMap.has(r.id)) {
            dups++; 
            existingMap.delete(r.id); 
          }
          keptNew.push(r);
        });
        finalRows = Array.from(existingMap.values()).concat(keptNew);
      }
      
      STATE.records = finalRows;
      STATE.imports.push({ id: 'IMP-' + Date.now(), fichier: STATE.fileName, feuille: STATE.sheetName,
        date: new Date().toISOString(), lignes: rows.length, doublons: dups, fusion: merge });
      
      STATE.filters = { from:null, to:null, equipe:'', demandeur:'', serviceDemandeur:'', client:'', projet:'', type:'', priorite:'', marque:'', statut:'', ville:'', validationBU:'' };
      $$('#filterbar select').forEach(s => { if (s.id !== 'fPeriode') s.value = ''; });
      const pEl = $('#fPeriode'); if(pEl) pEl.value = 'all';
      const fEl = $('#fFrom'); if(fEl) fEl.value = '';
      const tEl = $('#fTo'); if(tEl) tEl.value = '';

      populateFilters(); 
      persist();
      
      toast(`Import terminé : ${fmtNum(rows.length)} lus. ${dups > 0 ? `(${dups} mis à jour)` : ''}`, 'ok');
      showPage(STATE.pageOrigineImport || 'dashboard');
      
    } catch(err) {
      console.error("Erreur d'import:", err);
      toast("Erreur lors de l'import : " + err.message, 'err');
    } finally {
      hideLoader();
    }
  }, 100);
}

function validateImportDiag(){
  if (!STATE.diagAoa.length){ toast('Aucune donnée.', 'err'); return; }
  
  if (Object.keys(STATE.diagMapping).length === 0) {
    alert("⚠️ ERREUR FATALE : Aucune colonne n'a été reconnue.\nVérifiez la ligne d'en-tête.");
    return;
  }

  const essential = [
    { key: 'id', name: 'N° ticket (ID)' },
    { key: 'dateCreation', name: 'Date de création' },
    { key: 'technicien', name: 'Technicien en charge' }
  ];
  const missing = essential.filter(f => STATE.diagMapping[f.key] === undefined || STATE.diagMapping[f.key] === null);
  
  if (missing.length > 0) {
    const list = missing.map(m => " - " + m.name).join("\n");
    if (!confirm(`⚠️ ATTENTION : Colonnes vitales non reconnues !\n\nLes colonnes suivantes sont introuvables :\n${list}\n\nVoulez-vous vraiment continuer l'importation ?`)) {
      return; 
    }
  }

  showLoader('Analyse et importation des diagnostics...');
  
  setTimeout(() => {
    try {
      const rows = buildDiagRecords(STATE.diagAoa, STATE.diagHeaderRowIndex, STATE.diagHeaders, STATE.diagMapping);
      if (!rows.length){ toast('Aucune ligne exploitable.', 'err'); return; }
      
      saveMapping('diag', STATE.diagHeaders, STATE.diagMapping);
      
      const merge = $('#mergeImportDiag').checked;
      let finalRows = rows, dups = 0;
      
      if (merge && STATE.diagRecords.length){
        const existingMap = new Map(STATE.diagRecords.filter(r => r.id).map(r => [r.id, r]));
        const keptNew = [];
        rows.forEach(r => {
          if (r.id && existingMap.has(r.id)) {
            dups++;
            existingMap.delete(r.id);
          }
          keptNew.push(r);
        });
        finalRows = Array.from(existingMap.values()).concat(keptNew);
      }
      
      STATE.diagRecords = finalRows;
      STATE.diagImports.push({ id: 'IMP-DIAG-' + Date.now(), fichier: STATE.diagFileName, feuille: STATE.diagSheetName,
        date: new Date().toISOString(), lignes: rows.length, doublons: dups, fusion: merge });
      
      STATE.filters = { from:null, to:null, equipe:'', demandeur:'', serviceDemandeur:'', client:'', projet:'', type:'', priorite:'', marque:'', statut:'', ville:'', validationBU:'' };
      $$('#filterbar select').forEach(s => { if (s.id !== 'fPeriode') s.value = ''; });
      const pEl = $('#fPeriode'); if(pEl) pEl.value = 'all';
      const fEl = $('#fFrom'); if(fEl) fEl.value = '';
      const tEl = $('#fTo'); if(tEl) tEl.value = '';

      populateFilters(); 
      persist();
      
      toast(`Import Diag terminé : ${fmtNum(rows.length)} lus. ${dups > 0 ? `(${dups} mis à jour)` : ''}`, 'ok');
      showPage(STATE.pageOrigineImport || 'diagnostics');
      
    } catch(err) {
      console.error("Erreur d'import diag:", err);
      toast("Erreur lors de l'import : " + err.message, 'err');
    } finally {
      hideLoader();
    }
  }, 100);
}
