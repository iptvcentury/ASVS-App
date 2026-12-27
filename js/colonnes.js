
/* ============================================================
   Rendu & wiring : visibilité des colonnes
   ============================================================ */
function renderColumnVisibility(){
  const intervSet = new Set(SETTINGS.visibleColumnsInterv || []);
  const diagSet = new Set(SETTINGS.visibleColumnsDiag || []);
  const gridI = $('#colsGridInterv');
  if (gridI){
    gridI.innerHTML = FIELDS.map(f => {
      const checked = intervSet.has(f.key);
      return `<label class="cols-item"><input type="checkbox" data-col-type="interv" data-col="${f.key}" ${checked ? 'checked' : ''}><span class="cols-label">${escapeHtml(f.label)}</span></label>`;
    }).join('');
    gridI.querySelectorAll('input[type=checkbox]').forEach(cb => {
      cb.addEventListener('change', () => toggleColumn('interv', cb.dataset.col, cb.checked));
    });
  }
  const gridD = $('#colsGridDiag');
  if (gridD){
    gridD.innerHTML = FIELDS_DIAG.map(f => {
      const checked = diagSet.has(f.key);
      return `<label class="cols-item"><input type="checkbox" data-col-type="diag" data-col="${f.key}" ${checked ? 'checked' : ''}><span class="cols-label">${escapeHtml(f.label)}</span></label>`;
    }).join('');
    gridD.querySelectorAll('input[type=checkbox]').forEach(cb => {
      cb.addEventListener('change', () => toggleColumn('diag', cb.dataset.col, cb.checked));
    });
  }
  updateColsCounts();
}
function updateColsCounts(){
  const iSet = new Set(SETTINGS.visibleColumnsInterv || []);
  const dSet = new Set(SETTINGS.visibleColumnsDiag || []);
  const ci = $('#colsIntervCount'); if (ci) ci.textContent = `${iSet.size} / ${FIELDS.length} colonne(s) affichée(s)`;
  const cd = $('#colsDiagCount'); if (cd) cd.textContent = `${dSet.size} / ${FIELDS_DIAG.length} colonne(s) affichée(s)`;
}
function toggleColumn(type, key, checked){
  if (type === 'interv'){
    let arr = SETTINGS.visibleColumnsInterv || [];
    if (checked && !arr.includes(key)) arr.push(key);
    if (!checked) arr = arr.filter(k => k !== key);
    SETTINGS.visibleColumnsInterv = arr;
  } else {
    let arr = SETTINGS.visibleColumnsDiag || [];
    if (checked && !arr.includes(key)) arr.push(key);
    if (!checked) arr = arr.filter(k => k !== key);
    SETTINGS.visibleColumnsDiag = arr;
  }
  saveJSON('ti_settings', SETTINGS);
  updateColsCounts();
  updatePortabilityInfo();
  if (STATE.page === 'diagnostics' && STATE.diagRecords.length) renderDiagnostics();
  if (STATE.page === 'dashboard' && STATE.records.length) renderDashboard();
  toast('Colonnes mises à jour.', 'ok');
}
function setAllCols(type, checked){
  if (type === 'interv'){
    SETTINGS.visibleColumnsInterv = checked ? FIELDS.map(f => f.key) : [];
  } else {
    SETTINGS.visibleColumnsDiag = checked ? FIELDS_DIAG.map(f => f.key) : [];
  }
  saveJSON('ti_settings', SETTINGS);
  renderColumnVisibility();
  updatePortabilityInfo();
  if (STATE.page === 'diagnostics' && STATE.diagRecords.length) renderDiagnostics();
  if (STATE.page === 'dashboard' && STATE.records.length) renderDashboard();
}
function resetCols(type){
  if (type === 'interv') SETTINGS.visibleColumnsInterv = FIELDS.map(f => f.key);
  else SETTINGS.visibleColumnsDiag = FIELDS_DIAG.map(f => f.key);
  saveJSON('ti_settings', SETTINGS);
  renderColumnVisibility();
  updatePortabilityInfo();
  if (STATE.page === 'diagnostics' && STATE.diagRecords.length) renderDiagnostics();
  toast('Colonnes réinitialisées.', 'ok');
}
