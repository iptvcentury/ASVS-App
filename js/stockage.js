
/* ============================================================
   Filtres, persistance, navigation
   ============================================================ */
function populateFilters(){
  const fill = (id, values, label = 'Tous') => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const cur = sel.value;
    const uniq = [...new Set(values.filter(v => v && String(v).trim()))].sort((a, b) => a.localeCompare(b, 'fr'));
    sel.innerHTML = `<option value="">${label}</option>` + uniq.map(v => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('');
    if (uniq.includes(cur)) sel.value = cur;
  };
  fill('fEquipe', STATE.records.map(r => r.equipe), 'Tous');
  fill('fDemandeur', STATE.records.map(r => r.demandeur), 'Tous');
  fill('fServiceDemandeur', STATE.records.map(r => r.serviceDemandeur), 'Tous');
  fill('fClient', [...STATE.records.map(r => r.client), ...STATE.diagRecords.map(r => r.societe)], 'Tous');
  fill('fProjet', STATE.records.map(r => r.projet), 'Tous');
  fill('fType', STATE.records.map(r => r.typeIntervention), 'Toutes');
  fill('fPriorite', STATE.records.map(r => r.priorite), 'Toutes');
  fill('fMarque', [...STATE.records.map(r => r.marque), ...STATE.diagRecords.map(r => r.marque)], 'Toutes');
  fill('fVille', STATE.records.map(r => r.localisation), 'Toutes');
}

function serializeRecord(r){
  return { ...r,
    dateDebut: r.dateDebut instanceof Date ? r.dateDebut.toISOString() : r.dateDebut,
    dateFin: r.dateFin instanceof Date ? r.dateFin.toISOString() : r.dateFin,
    datePrevue: r.datePrevue instanceof Date ? r.datePrevue.toISOString() : r.datePrevue,
    dateAffectation: r.dateAffectation instanceof Date ? r.dateAffectation.toISOString() : r.dateAffectation,
    dateRef: r.dateRef instanceof Date ? r.dateRef.toISOString() : r.dateRef
  };
}
function deserializeRecord(r){
  return { ...r,
    dateDebut: r.dateDebut ? new Date(r.dateDebut) : null,
    dateFin: r.dateFin ? new Date(r.dateFin) : null,
    datePrevue: r.datePrevue ? new Date(r.datePrevue) : null,
    dateAffectation: r.dateAffectation ? new Date(r.dateAffectation) : null,
    dateRef: r.dateRef ? new Date(r.dateRef) : null
  };
}
function serializeDiag(r){
  return { ...r,
    dateCreation: r.dateCreation instanceof Date ? r.dateCreation.toISOString() : r.dateCreation,
    dateTraitement: r.dateTraitement instanceof Date ? r.dateTraitement.toISOString() : r.dateTraitement,
    dateRef: r.dateRef instanceof Date ? r.dateRef.toISOString() : r.dateRef
  };
}
function deserializeDiag(r){
  return { ...r,
    dateCreation: r.dateCreation ? new Date(r.dateCreation) : null,
    dateTraitement: r.dateTraitement ? new Date(r.dateTraitement) : null,
    dateRef: r.dateRef ? new Date(r.dateRef) : null
  };
}

function persist(){
  const ok =
    saveJSON('ti_records', STATE.records.map(serializeRecord)) &&
    saveJSON('ti_diag', STATE.diagRecords.map(serializeDiag)) &&
    saveJSON('ti_imports', STATE.imports) &&
    saveJSON('ti_diagimports', STATE.diagImports) &&
    saveJSON('ti_settings', SETTINGS);
  if (!ok){
    toast('⚠ Stockage local saturé — exportez vos données puis effacez avant de réimporter.', 'err');
  }
  updateDataChip();
}
function loadPersisted(){
  const r = loadJSON('ti_records');
  if (Array.isArray(r)) STATE.records = r.map(deserializeRecord);
  const d = loadJSON('ti_diag');
  if (Array.isArray(d)) STATE.diagRecords = d.map(deserializeDiag);
  STATE.imports = loadJSON('ti_imports') || [];
  STATE.diagImports = loadJSON('ti_diagimports') || [];
}
function updateDataChip(){
  const chip = $('#dataChip');
  if (!chip) return;
  const n = STATE.records.length, d = STATE.diagRecords.length;
  if (!n && !d) chip.textContent = 'Aucune donnée importée';
  else {
    const parts = [];
    if (n) parts.push(n + ' intervention' + (n > 1 ? 's' : ''));
    if (d) parts.push(d + ' diagnostic' + (d > 1 ? 's' : ''));
    chip.textContent = parts.join(' · ');
  }
}

function applyDashLayout(pageKey){
  const pageEl = document.getElementById('page-' + pageKey);
  if (!pageEl) return;
  
  const container = (pageKey === 'dashboard' && document.getElementById('dashWidgetsContainer')) 
    ? document.getElementById('dashWidgetsContainer') 
    : pageEl;

  const order = SETTINGS.dashLayout[pageKey] || [];
  const items = $$('[data-dash-id]', pageEl);
  const map = new Map(items.map(el => [el.dataset.dashId, el]));

  order.forEach(id => {
    if (id === 'kpiDashboard') return; // On ignore les KPIs ici
    const el = map.get(id);
    if (el) {
      container.appendChild(el);
      const isHidden = SETTINGS.hiddenDashWidgets && SETTINGS.hiddenDashWidgets.includes(id);
      el.style.display = isHidden ? 'none' : '';
    }
  });
}
