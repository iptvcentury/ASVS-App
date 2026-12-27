
function showPage(key){
  STATE.page = key;
  $$('.page').forEach(p => p.classList.remove('active'));
  const pageEl = document.getElementById('page-' + key);
  if (pageEl) pageEl.classList.add('active');
  $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === key));
  $('#pageTitle').innerHTML = (PAGE_TITLES[key] || key) + ' <small>· Technical Insights by A. Bennouna</small>';
  if (window.innerWidth <= 1000){
    $('#sidebar').classList.remove('open');
    $('#backdrop').classList.remove('open');
  }
  if (DASH_LABELS[key]) applyDashLayout(key);
  const renderers = {
    dashboard: renderDashboard, tickets: renderTickets, diagnostics: renderDiagnostics, equipes: renderEquipes,
    productivite: renderProductivite, demandeurs: renderDemandeurs, marques: renderMarques,
    delais: renderDelais, clients: renderClients, comparaison: renderComparaison,
    ia: renderIA, parametres: renderParametres
  };
  if (renderers[key]) renderers[key]();
  if (key === 'rapports'){ populateReportServices(); populateDiagReportOptions(); initRapportServices(); }
}

function refreshCurrentPage(){
  const renderers = {
    dashboard: renderDashboard, tickets: renderTickets, diagnostics: renderDiagnostics, equipes: renderEquipes,
    productivite: renderProductivite, demandeurs: renderDemandeurs, marques: renderMarques,
    delais: renderDelais, clients: renderClients, comparaison: renderComparaison, ia: renderIA
  };
  if (renderers[STATE.page]) renderers[STATE.page]();
}

function wireFilters(){
  const f = STATE.filters;
    const map = {
    fEquipe: 'equipe', fDemandeur: 'demandeur', fServiceDemandeur: 'serviceDemandeur',
    fClient: 'client', fProjet: 'projet', fType: 'type', fPriorite: 'priorite',
    fMarque: 'marque', fStatut: 'statut', fVille: 'ville',
    fValidation: 'validationBU'
  };
  Object.entries(map).forEach(([id, key]) => {
    const sel = document.getElementById(id);
    if (sel) sel.addEventListener('change', e => { f[key] = e.target.value || ''; refreshCurrentPage(); });
  });
  const periode = $('#fPeriode'), from = $('#fFrom'), to = $('#fTo');
  const setDates = (fromD, toD) => {
    from.value = fromD ? toISO(fromD) : '';
    to.value = toD ? toISO(toD) : '';
    f.from = fromD ? startOfDay(fromD) : null;
    f.to = toD ? endOfDay(toD) : null;
  };
  periode.addEventListener('change', e => {
    const v = e.target.value, now = new Date();
    if (v === 'all') setDates(null, null);
    else if (v === 'today') setDates(now, now);
    else if (v === '7') setDates(addDays(now, -7), now);
    else if (v === '30') setDates(addDays(now, -30), now);
    else if (v === 'month') setDates(new Date(now.getFullYear(), now.getMonth(), 1), now);
    else if (v === 'prevmonth'){
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      setDates(first, last);
    } else if (v === 'quarter'){
      const q = Math.floor(now.getMonth() / 3) * 3;
      setDates(new Date(now.getFullYear(), q, 1), now);
    } else if (v === 'year') setDates(new Date(now.getFullYear(), 0, 1), now);
    refreshCurrentPage();
  });
  from.addEventListener('change', () => { f.from = from.value ? startOfDay(new Date(from.value)) : null; periode.value = 'custom'; refreshCurrentPage(); });
  to.addEventListener('change', () => { f.to = to.value ? endOfDay(new Date(to.value)) : null; periode.value = 'custom'; refreshCurrentPage(); });
  $('#resetFilters').addEventListener('click', () => {
    Object.keys(f).forEach(k => f[k] = '');
    f.from = null; f.to = null;
    $$('#filterbar select').forEach(s => { if (s.id !== 'fPeriode') s.value = ''; });
    $('#fPeriode').value = 'all';
    from.value = ''; to.value = '';
    refreshCurrentPage();
  });
}

function wireNav(){
  $$('.nav-item').forEach(b => b.addEventListener('click', () => showPage(b.dataset.page)));
  $('#menuBtn').addEventListener('click', () => {
    $('#sidebar').classList.toggle('open');
    $('#backdrop').classList.toggle('open');
  });
  $('#backdrop').addEventListener('click', () => {
    $('#sidebar').classList.remove('open');
    $('#backdrop').classList.remove('open');
  });
  $('#gotoImport').addEventListener('click', () => showPage('import'));
  $('#modalBg').addEventListener('click', e => { if (e.target.id === 'modalBg') closeModal(); });
}

function wireSettings(){
  $('#saveSettings').addEventListener('click', () => {
    SETTINGS.dureeUnite = $('#setDureeUnite').value;
    SETTINGS.objectifAchevement = Math.max(0, Math.min(100, +$('#setObjectif').value || 80));
    SETTINGS.seuilAttenteJours = Math.max(1, +$('#setAttente').value || 15);
    SETTINGS.organisation = $('#setOrganisation').value || '';
	SETTINGS.oneDriveUrl = $('#setOneDriveUrl').value || '';
    saveJSON('ti_settings', SETTINGS);
    updatePortabilityInfo();
    toast('Paramètres enregistrés.', 'ok');
    refreshCurrentPage();
  });
  $('#clearData').addEventListener('click', () => {
    if (!confirm('Effacer toutes les données importées (interventions, diagnostics) ? Cette action est irréversible.\n\n(Votre configuration est conservée.)')) return;
    STATE.records = [];
    STATE.diagRecords = [];
    STATE.imports = [];
    STATE.diagImports = [];
    persist();
    populateFilters();
    toast('Données effacées (config conservée).', 'ok');
    showPage('dashboard');
  });
}

function wireComparaison(){
  const typeSel = $('#cmpType'), aSel = $('#cmpA'), bSel = $('#cmpB'), periodFields = $('#cmpPeriodFields');
  const refresh = () => {
    const t = typeSel.value;
    periodFields.style.display = t === 'periode' ? '' : 'none';
    if (t === 'periode'){ aSel.innerHTML = ''; bSel.innerHTML = ''; return; }
    const map = { equipe: 'equipe', client: 'client', projet: 'projet', demandeur: 'demandeur' };
    const key = map[t];
    const uniq = [...new Set(STATE.records.map(r => r[key]).filter(Boolean))].sort();
    aSel.innerHTML = uniq.map(v => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('');
    bSel.innerHTML = aSel.innerHTML;
    if (uniq.length > 1) bSel.value = uniq[1];
  };
  typeSel.addEventListener('change', refresh);
  refresh();
  $('#cmpRun').addEventListener('click', runComparaison);
}

function runAutoComparison(){
  const now = new Date();
  const currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

  const currentRows = STATE.records.filter(r => r.dateRef && r.dateRef >= currentStart);
  const prevRows = STATE.records.filter(r => r.dateRef && r.dateRef >= prevStart && r.dateRef <= prevEnd);

  const kCurr = metrics(currentRows);
  const kPrev = metrics(prevRows);

  const calcDiff = (curr, prev) => {
    if (prev === 0) return curr > 0 ? '+100%' : '—';
    const pct = ((curr - prev) / prev) * 100;
    const color = pct >= 0 ? 'var(--green)' : 'var(--red)';
    const arrow = pct >= 0 ? '▲' : '▼';
    return `<span style="color:${color}; font-weight:bold;">${arrow} ${Math.abs(pct).toFixed(1)}%</span>`;
  };

  const html = `
    <table class="data">
      <thead>
        <tr>
          <th>Indicateur</th>
          <th class="num">Mois précédent</th>
          <th class="num">Mois en cours</th>
          <th class="num">Évolution</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Total tickets</td><td class="num">${fmtNum(kPrev.total)}</td><td class="num">${fmtNum(kCurr.total)}</td><td class="num">${calcDiff(kCurr.total, kPrev.total)}</td></tr>
        <tr><td>Tickets terminés</td><td class="num">${fmtNum(kPrev.termines)}</td><td class="num">${fmtNum(kCurr.termines)}</td><td class="num">${calcDiff(kCurr.termines, kPrev.termines)}</td></tr>
        <tr><td>Tickets en cours</td><td class="num">${fmtNum(kPrev.enCours)}</td><td class="num">${fmtNum(kCurr.enCours)}</td><td class="num">${calcDiff(kCurr.enCours, kPrev.enCours)}</td></tr>
        <tr><td>Tickets en retard</td><td class="num">${fmtNum(kPrev.retards)}</td><td class="num">${fmtNum(kCurr.retards)}</td><td class="num">${calcDiff(kCurr.retards, kPrev.retards)}</td></tr>
        <tr><td>Taux d'achèvement</td><td class="num">${kPrev.tauxAch == null ? '—' : fmtPct(kPrev.tauxAch)}</td><td class="num">${kCurr.tauxAch == null ? '—' : fmtPct(kCurr.tauxAch)}</td><td class="num">${calcDiff(kCurr.tauxAch || 0, kPrev.tauxAch || 0)}</td></tr>
      </tbody>
    </table>
  `;

  const box = document.getElementById('tblAutoComparison');
  box.innerHTML = html;
  box.style.display = 'block';
}

function runComparaison(){
  const t = $('#cmpType').value;
  let rowsA, rowsB, labelA, labelB;
  if (t === 'periode'){
    const af = $('#cmpAFrom').value, at = $('#cmpATo').value;
    const bf = $('#cmpBFrom').value, bt = $('#cmpBTo').value;
    if (!af || !at || !bf || !bt){ toast('Renseignez les 4 dates.', 'err'); return; }
    const a1 = startOfDay(new Date(af)), a2 = endOfDay(new Date(at));
    const b1 = startOfDay(new Date(bf)), b2 = endOfDay(new Date(bt));
    rowsA = STATE.records.filter(r => r.dateRef && r.dateRef >= a1 && r.dateRef <= a2);
    rowsB = STATE.records.filter(r => r.dateRef && r.dateRef >= b1 && r.dateRef <= b2);
    labelA = fmtDate(a1) + ' → ' + fmtDate(a2);
    labelB = fmtDate(b1) + ' → ' + fmtDate(b2);
  } else {
    const map = { equipe: 'equipe', client: 'client', projet: 'projet', demandeur: 'demandeur' };
    const key = map[t];
    const va = $('#cmpA').value, vb = $('#cmpB').value;
    if (!va || !vb){ toast('Sélectionnez deux éléments.', 'err'); return; }
    rowsA = STATE.records.filter(r => r[key] === va);
    rowsB = STATE.records.filter(r => r[key] === vb);
    labelA = va; labelB = vb;
  }
  const mA = metrics(rowsA), mB = metrics(rowsB);
  const rows = [
    ['Tickets', fmtNum(mA.total), fmtNum(mB.total)],
    ['Terminés', fmtNum(mA.termines), fmtNum(mB.termines)],
    ['En cours', fmtNum(mA.enCours), fmtNum(mB.enCours)],
    ['En attente', fmtNum(mA.attente), fmtNum(mB.attente)],
    ['En retard', fmtNum(mA.retards), fmtNum(mB.retards)],
    ['Taux d\'achèvement', mA.tauxAch == null ? '—' : fmtPct(mA.tauxAch), mB.tauxAch == null ? '—' : fmtPct(mB.tauxAch)],
    ['Durée moyenne', mA.dureeMoy == null ? '—' : fmtNum(mA.dureeMoy, 1) + ' j', mB.dureeMoy == null ? '—' : fmtNum(mB.dureeMoy, 1) + ' j']
  ];
  $('#tblComparaison').innerHTML = `<table class="data"><thead><tr>
    <th>Indicateur</th><th class="num">${escapeHtml(labelA)}</th><th class="num">${escapeHtml(labelB)}</th>
  </tr></thead><tbody>${rows.map(r => `<tr><td>${escapeHtml(r[0])}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td></tr>`).join('')}</tbody></table>`;
  drawChart('chCmpVolume', {
    type: 'bar',
    data: { labels: ['Tickets', 'Terminés', 'En cours', 'En attente', 'En retard'],
      datasets: [
        { label: labelA, data: [mA.total, mA.termines, mA.enCours, mA.attente, mA.retards], backgroundColor: '#2196F3', borderRadius: 4 },
        { label: labelB, data: [mB.total, mB.termines, mB.enCours, mB.attente, mB.retards], backgroundColor: '#E3000F', borderRadius: 4 }
      ] },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } },
      scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: '#f5ecec' } } } }
  });
  drawChart('chCmpTaux', {
    type: 'bar',
    data: { labels: ['Taux d\'achèvement', 'Taux dans délais'],
      datasets: [
        { label: labelA, data: [mA.tauxAch || 0, mA.tauxDelais || 0], backgroundColor: '#2196F3', borderRadius: 4 },
        { label: labelB, data: [mB.tauxAch || 0, mB.tauxDelais || 0], backgroundColor: '#E3000F', borderRadius: 4 }
      ] },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } },
      scales: { x: { grid: { display: false } }, y: { beginAtZero: true, max: 100, grid: { color: '#f5ecec' }, ticks: { callback: v => v + ' %' } } } }
  });
}

function renderMenuVisibility(){
  const el = $('#menuVisibilityOptions');
  if (!el) return;
  el.innerHTML = PAGES_LIST.map(p => `
    <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;padding:6px 10px;border:1px solid var(--border);border-radius:8px;background:#fff;cursor:pointer">
      <input type="checkbox" data-page="${p.key}" ${SETTINGS.visiblePages.includes(p.key) ? 'checked' : ''}>
      <span>${escapeHtml(p.label)}</span>
    </label>
  `).join('');
  el.querySelectorAll('input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', () => {
      const key = cb.dataset.page;
      if (cb.checked){ if (!SETTINGS.visiblePages.includes(key)) SETTINGS.visiblePages.push(key); }
      else SETTINGS.visiblePages = SETTINGS.visiblePages.filter(k => k !== key);
      if (!SETTINGS.visiblePages.includes('parametres')) SETTINGS.visiblePages.push('parametres');
      saveJSON('ti_settings', SETTINGS);
      applyMenuVisibility();
      updatePortabilityInfo();
    });
  });
}
function applyMenuVisibility(){
  $$('.nav-item').forEach(b => {
    b.style.display = SETTINGS.visiblePages.includes(b.dataset.page) ? '' : 'none';
  });
}

function renderDashLayoutSettings(){
  const el = $('#dashLayoutSettings');
  if (!el) return;
  el.innerHTML = Object.keys(DASH_LABELS).map(pageKey => {
    const items = DASH_LABELS[pageKey];
    const order = SETTINGS.dashLayout[pageKey] || items.map(i => i.id);
    const labelMap = Object.fromEntries(items.map(i => [i.id, i.label]));
    const pageLabel = PAGE_TITLES[pageKey] || pageKey;
    const rows = order.map((id, idx) => `
      <div style="display:flex;gap:8px;align-items:center;padding:6px 8px;border:1px solid var(--border);border-radius:8px;background:#fff;margin-bottom:4px">
        <span style="flex:1;font-size:12.5px">${escapeHtml(labelMap[id] || id)}</span>
        <button class="btn ghost sm" data-dir="up" data-page="${pageKey}" data-id="${id}" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button class="btn ghost sm" data-dir="down" data-page="${pageKey}" data-id="${id}" ${idx === order.length - 1 ? 'disabled' : ''}>↓</button>
      </div>
    `).join('');
    return `<details style="margin-bottom:10px"><summary style="cursor:pointer;font-weight:600;color:var(--blue);padding:4px 0">${escapeHtml(pageLabel)}</summary><div style="margin-top:8px">${rows}</div></details>`;
  }).join('');
  el.querySelectorAll('button[data-dir]').forEach(btn => {
    btn.addEventListener('click', () => {
      const pageKey = btn.dataset.page, id = btn.dataset.id, dir = btn.dataset.dir;
      const arr = SETTINGS.dashLayout[pageKey];
      const idx = arr.indexOf(id);
      if (idx < 0) return;
      if (dir === 'up' && idx > 0){ [arr[idx-1], arr[idx]] = [arr[idx], arr[idx-1]]; }
      else if (dir === 'down' && idx < arr.length - 1){ [arr[idx+1], arr[idx]] = [arr[idx], arr[idx+1]]; }
      saveJSON('ti_settings', SETTINGS);
      renderDashLayoutSettings();
      updatePortabilityInfo();
    });
  });
}

function renderImportsTable(){
  const el = $('#tblImports');
  if (!el) return;
  const all = [
    ...STATE.imports.map(i => ({ ...i, type: 'Interventions' })),
    ...STATE.diagImports.map(i => ({ ...i, type: 'Diagnostics' }))
  ].sort((a, b) => new Date(b.date) - new Date(a.date));
  if (!all.length){ el.innerHTML = emptyStateHTML('Aucun import', 'Importez un fichier Excel.'); return; }
  el.innerHTML = `<table class="data"><thead><tr>
    <th>Date</th><th>Type</th><th>Fichier</th><th>Feuille</th><th class="num">Lignes</th><th class="num">Doublons</th><th>Fusion</th>
  </tr></thead><tbody>${all.map(i => `<tr>
    <td>${new Date(i.date).toLocaleString('fr-FR')}</td>
    <td><span class="tag">${escapeHtml(i.type)}</span></td>
    <td>${escapeHtml(i.fichier || '')}</td>
    <td>${escapeHtml(i.feuille || '')}</td>
    <td class="num">${fmtNum(i.lignes)}</td>
    <td class="num">${fmtNum(i.doublons)}</td>
    <td>${i.fusion ? 'Oui' : 'Non'}</td>
  </tr>`).join('')}</tbody></table>`;
}
