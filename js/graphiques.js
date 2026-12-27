
function drawChart(canvasId, config){
  const el = document.getElementById(canvasId);
  if (!el) return;
  if (STATE.charts[canvasId]){ STATE.charts[canvasId].destroy(); delete STATE.charts[canvasId]; }
  STATE.charts[canvasId] = new Chart(el, config);
}
function destroyChart(id){ if (STATE.charts[id]){ STATE.charts[id].destroy(); delete STATE.charts[id]; } }

function drilldownClick(groups, titlePrefix){
  return (evt, els) => {
    if (!els || !els.length) return;
    const g = groups[els[0].index];
    if (g) openDrilldown(`${titlePrefix} : ${g.label}`, g.rows);
  };
}
function drilldownClickDiag(groups, titlePrefix){
  return (evt, els) => {
    if (!els || !els.length) return;
    const g = groups[els[0].index];
    if (g) openDrilldownDiag(`${titlePrefix} : ${g.label}`, g.rows);
  };
}

/* Drilldown Diagnostics */
function openDrilldownDiag(title, rows){
  STATE.drillRows = rows.slice();
  STATE.drillFiltered = rows.slice();
  STATE.drillType = 'diagnostics';
  $('#modalTitle').textContent = `${title} — ${rows.length} diagnostic(s)`;
  renderDiagDrillTable();
  $('#modalBg').classList.add('open');
}

function renderInterventionDrillTable(){
  const all = STATE.drillRows;
  const rows = STATE.drillFiltered;
  const visible = getVisibleFieldsInterv();
  const cols = visible.length ? visible : [FIELDS.find(f => f.key === 'id')];
  
  const head = `<tr>${cols.map(f => `<th>${escapeHtml(f.label)}</th>`).join('')}<th style="width:40px; text-align:center;">Note</th></tr>`;
  
  const body = rows.map(r => {
    const rowId = r.id || ('L' + r._row);
    const note = getNote(rowId);
    const noteIcon = note ? `<span title="${escapeAttr(note)}" style="font-size:14px;margin-right:4px">📝</span>` : '';
    
    const trContent = cols.map(f => {
      if (f.key === 'statut'){
        const cls = r.enRetard ? 'crit' : (r.statut === 'TERMINE' ? 'ok' : r.statut === 'ANNULE' ? 'grey' : 'mid');
        return `<td><span class="tag ${cls}">${escapeHtml(r.enRetard ? 'En retard' : (r.statutLabel || '—'))}</span></td>`;
      }
      if (f.key === 'commentairesDemandeur' || f.key === 'suiviTechnique' || f.key === 'natureTravaux'){
        const raw = r[f.key] || '';
        return `<td><div class="cell-desc" title="${escapeAttr(raw)}">${escapeHtml(truncate(raw || '—', 55))}</div></td>`;
      }
      return `<td>${escapeHtml(fieldValue(r, f) || '—')}</td>`;
    }).join('');
    
            return `<tr>${trContent}<td style="text-align:center; cursor:pointer;" onclick="editNote('${escapeAttr(rowId)}')" title="Modifier la note">${noteIcon}✏️</td></tr>`;
  }).join('');
  
  $('#modalBody').innerHTML = `
    <div class="search-line">
      <input type="text" id="intDrillSearch" placeholder="Rechercher…">
      <button class="btn ghost sm" id="intDrillCsv">Exporter CSV</button>
    </div>
    <div class="table-wrap"><table class="data"><thead>${head}</thead>
    <tbody>${body || `<tr><td colspan="${cols.length + 1}" style="text-align:center;color:var(--muted);padding:18px">Aucune ligne</td></tr>`}</tbody></table></div>`;
    
  const inp = $('#intDrillSearch');
  if (inp){
    inp.addEventListener('input', e => {
      const q = norm(e.target.value);
      STATE.drillFiltered = !q ? all.slice() : all.filter(r => cols.map(f => norm(r[f.key])).join(' ').includes(q));
      renderInterventionDrillTable();
      const i2 = $('#intDrillSearch'); if (i2){ i2.value = e.target.value; i2.focus(); }
    });
  }
  const btn = $('#intDrillCsv');
  if (btn) btn.addEventListener('click', () => exportRowsCSV(STATE.drillFiltered, cols, 'interventions_'));
}

function renderDiagDrillTable(){
  const all = STATE.drillRows;
  const rows = STATE.drillFiltered;
  const visible = getVisibleFieldsDiag();
  const cols = visible.length ? visible : [FIELDS_DIAG.find(f => f.key === 'id')];
  
  const head = `<tr>${cols.map(f => `<th>${escapeHtml(f.label)}</th>`).join('')}<th style="width:40px; text-align:center;">Note</th></tr>`;
  
  const body = rows.map(r => {
    const rowId = r.id || ('L' + r._row);
    const note = getNote(rowId);
    const noteIcon = note ? `<span title="${escapeAttr(note)}" style="font-size:14px;margin-right:4px">📝</span>` : '';
    
    const trContent = cols.map(f => {
      const raw = r[f.key];
      if (f.key === 'statutGarantie'){
        const cls = /(hors|non|no)/i.test(raw || '') ? 'warn' : 'ok';
        return `<td><span class="tag ${cls}">${escapeHtml(raw || '—')}</span></td>`;
      }
      if (f.key === 'probleme' || f.key === 'diagnostic' || f.key === 'action'){
        return `<td><div class="cell-desc" title="${escapeAttr(raw || '')}">${escapeHtml(truncate(raw || '—', 55))}</div></td>`;
      }
      return `<td>${escapeHtml(fieldValue(r, f) || '—')}</td>`;
    }).join('');
    
           return `<tr>${trContent}<td style="text-align:center; cursor:pointer;" onclick="editNote('${escapeAttr(rowId)}')" title="Modifier la note">${noteIcon}✏️</td></tr>`;
  }).join('');
  
  $('#modalBody').innerHTML = `
    <div class="search-line">
      <input type="text" id="diagDrillSearch" placeholder="Rechercher…">
      <button class="btn ghost sm" id="diagDrillCsv">Exporter CSV</button>
    </div>
    <div class="table-wrap"><table class="data"><thead>${head}</thead>
    <tbody>${body || `<tr><td colspan="${cols.length + 1}" style="text-align:center;color:var(--muted);padding:18px">Aucune ligne</td></tr>`}</tbody></table></div>`;
    
  const inp = $('#diagDrillSearch');
  if (inp){
    inp.addEventListener('input', e => {
      const q = norm(e.target.value);
      STATE.drillFiltered = !q ? all.slice() : all.filter(r => cols.map(f => norm(r[f.key])).join(' ').includes(q));
      renderDiagDrillTable();
      const i2 = $('#diagDrillSearch'); if (i2){ i2.value = e.target.value; i2.focus(); }
    });
  }
  const btn = $('#diagDrillCsv');
  if (btn) btn.addEventListener('click', () => exportRowsCSV(STATE.drillFiltered, cols, 'diagnostics_'));
}

/* Drilldown Interventions */
function openDrilldown(title, rows){
  STATE.drillRows = rows.slice();
  STATE.drillFiltered = rows.slice();
  STATE.drillType = 'interventions';
  $('#modalTitle').textContent = `${title} — ${rows.length} ticket(s)`;
  renderInterventionDrillTable();
  $('#modalBg').classList.add('open');
}

function exportRowsCSV(rows, cols, prefix){
  const head = cols.map(f => f.label).join(';');
  const lines = rows.map(r => cols.map(f => {
    const v = r[f.key];
    if (v instanceof Date) return toISO(v);
    return v == null ? '' : String(v).replace(/[;\n\r]/g, ' ');
  }).join(';'));
  const csv = '\uFEFF' + [head, ...lines].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = prefix + toISO(new Date()) + '.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

function closeModal(){ 
  $('#modalBg').classList.remove('open');
  const modalEl = document.querySelector('.modal');
  if (modalEl) modalEl.style.maxWidth = ''; // Rétablit la taille par défaut
}

const baseOptions = (extra = {}) => Object.assign({
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip: { padding: 10, cornerRadius: 8 } },
  scales: {
    x: { grid: { display: false }, ticks: { maxRotation: 40, autoSkip: true } },
    y: { beginAtZero: true, grid: { color: '#f5ecec' }, ticks: { precision: 0 } }
  }
}, extra);

const PAGE_TITLES = {
  dashboard:'Vue générale', import:'Importation Excel', equipes:'Activité des services',
  tickets: 'Vue Tickets',
  productivite:'Productivité par service', demandeurs:'Demandes & priorités',
  marques:'Marques & systèmes', delais:'Suivi des délais',
  clients:'Clients & projets', diagnostics:'Diagnostics SAV', comparaison:'Comparaison des performances',
  ia:'Synthèse générale', rapports:'Rapports & exports', parametres:'Paramètres'
};

function kpiCard(label, value, sub, tone){
  const isNA = value === null || value === undefined || value === 'NA';
  return `<div class="kpi ${tone || ''}">
    <div class="kpi-label">${escapeHtml(label)}</div>
    ${isNA ? '<div class="kpi-value na">Donnée non disponible</div>' : `<div class="kpi-value">${value}</div>`}
    <div class="kpi-sub">${escapeHtml(sub || '')}</div>
  </div>`;
}
function emptyStateHTML(msg, sub){
  return `<div class="empty"><b>${escapeHtml(msg)}</b>${escapeHtml(sub || '')}</div>`;
}
