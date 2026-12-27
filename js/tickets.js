
/* ════════════════════════════════════════════════════════════════════
   VUE TICKETS (V5) — Table paginée, triable, filtrable
   ════════════════════════════════════════════════════════════════════ */

function renderTickets(){
  // 1. KPIs calculés sur les filtres globaux (barre du haut)
  const baseRows = filtered();
  const k = metrics(baseRows);
  const kpiBox = $('#kpiTickets');
  if (kpiBox){
    kpiBox.innerHTML = [
      kpiCard('Tickets (filtres globaux)', fmtNum(k.total), 'Base de la vue'),
      kpiCard('Terminés', fmtNum(k.termines), k.tauxAch == null ? '' : fmtPct(k.tauxAch), 'green'),
      kpiCard('En cours', fmtNum(k.enCours), '', ''),
      kpiCard('En retard', fmtNum(k.retards), 'Échéance dépassée', 'red'),
      kpiCard('Durée moyenne', k.dureeMoy == null ? 'NA' : fmtNum(k.dureeMoy, 1) + ' j', '', '')
    ].join('');
  }

  // 2. Restaurer la taille de page
  const sizeEl = $('#ticketsPageSize');
  if (sizeEl) sizeEl.value = String(STATE.ticketsPageSize);

  // 3. Appliquer la vue
  applyTicketsView();
}

function sortTicketsBy(key){
  if (STATE.ticketsSort.key === key){
    STATE.ticketsSort.dir = STATE.ticketsSort.dir === 'asc' ? 'desc' : 'asc';
  } else {
    STATE.ticketsSort.key = key;
    STATE.ticketsSort.dir = 'asc';
  }
  STATE.ticketsPage = 1;
  applyTicketsView();
}

function changeTicketsPage(page){
  const total = getTicketsView().length;
  const maxPage = Math.max(1, Math.ceil(total / STATE.ticketsPageSize));
  STATE.ticketsPage = Math.max(1, Math.min(maxPage, page));
  applyTicketsView();
  const wrap = $('#tblTickets');
  if (wrap) wrap.scrollTop = 0;
}

function changeTicketsPageSize(size){
  STATE.ticketsPageSize = parseInt(size, 10) || 50;
  STATE.ticketsPage = 1;
  saveJSON('ti_tickets_pagesize', STATE.ticketsPageSize);
  applyTicketsView();
}

function getTicketsView(){
  let rows = filtered(); // Utilise uniquement les filtres globaux

  const key = STATE.ticketsSort.key;
  const dir = STATE.ticketsSort.dir === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    const va = a[key], vb = b[key];
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    if (va instanceof Date && vb instanceof Date) return (va - vb) * dir;
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return String(va).localeCompare(String(vb), 'fr') * dir;
  });

  return rows;
}

function applyTicketsView(){
  const all = getTicketsView();
  const total = all.length;
  const pageSize = STATE.ticketsPageSize;
  const maxPage = Math.max(1, Math.ceil(total / pageSize));
  STATE.ticketsPage = Math.max(1, Math.min(maxPage, STATE.ticketsPage));
  const start = (STATE.ticketsPage - 1) * pageSize;
  const end = Math.min(start + pageSize, total);
  const pageRows = all.slice(start, end);

  const info = $('#ticketsInfo');
  if (info){
    info.innerHTML = total
      ? `Affichage <b>${start + 1}–${end}</b> sur <b>${fmtNum(total)}</b> ticket(s)`
      : '<span class="muted">Aucun ticket ne correspond aux filtres globaux</span>';
  }

  const visible = getVisibleFieldsInterv();
  const cols = visible.length ? visible : FIELDS;
  const sortKey = STATE.ticketsSort.key;
  const arrow = (key) => sortKey !== key ? '<span style="opacity:.25;font-size:10px"> ⇅</span>'
    : (STATE.ticketsSort.dir === 'asc' ? ' <span style="font-size:10px">▲</span>' : ' <span style="font-size:10px">▼</span>');

  const head = `<tr>${cols.map(f =>
    `<th class="sortable-th" onclick="sortTicketsBy('${f.key}')" title="Cliquer pour trier">${escapeHtml(f.label)}${arrow(f.key)}</th>`
  ).join('')}<th style="width:60px;text-align:center">Note</th></tr>`;

  const body = pageRows.map(r => {
    const rowId = r.id || ('L' + r._row);
    const note = getNote(rowId);
    const noteIcon = note ? `<span title="${escapeAttr(note)}" style="font-size:13px;margin-right:2px">📝</span>` : '';

    const tds = cols.map(f => {
      if (f.key === 'statut'){
        const cls = r.enRetard ? 'crit' : (r.statut === 'TERMINE' ? 'ok' : r.statut === 'ANNULE' ? 'grey' : 'mid');
        return `<td><span class="tag ${cls}">${escapeHtml(r.enRetard ? 'En retard' : (r.statutLabel || '—'))}</span></td>`;
      }
      if (f.key === 'commentairesDemandeur' || f.key === 'suiviTechnique' || f.key === 'natureTravaux'){
        const raw = r[f.key] || '';
        return `<td><div class="cell-desc" title="${escapeAttr(raw)}">${escapeHtml(truncate(raw || '—', 50))}</div></td>`;
      }
      return `<td>${escapeHtml(fieldValue(r, f) || '—')}</td>`;
    }).join('');

    return `<tr style="cursor:pointer" onclick="openTicketFromTable('${escapeAttr(rowId)}')">
      ${tds}
      <td style="text-align:center;white-space:nowrap">
        <span onclick="event.stopPropagation(); editNote('${escapeAttr(rowId)}')" title="Modifier la note" style="cursor:pointer">${noteIcon}✏️</span>
      </td>
    </tr>`;
  }).join('');

  const tbody = body || `<tr><td colspan="${cols.length + 1}" style="text-align:center;color:var(--muted);padding:30px">Aucun ticket ne correspond aux critères</td></tr>`;
  $('#tblTickets').innerHTML = `<table class="data"><thead>${head}</thead><tbody>${tbody}</tbody></table>`;

  renderTicketsPagination(maxPage);
}

function openTicketFromTable(rowId){
  const all = getTicketsView();
  const row = all.find(r => (r.id || ('L' + r._row)) === rowId);
  if (row) openDrilldown('Ticket ' + (row.id || '—'), [row]);
}

function renderTicketsPagination(maxPage){
  const el = $('#ticketsPagination');
  if (!el) return;
  if (maxPage <= 1){ el.innerHTML = ''; return; }
  const cur = STATE.ticketsPage;

  const btn = (page, label, disabled, active) => {
    const style = active ? 'background:var(--blue);color:#fff;' : '';
    return `<button class="btn sm ghost" ${disabled ? 'disabled' : ''} onclick="changeTicketsPage(${page})" style="${style}">${label}</button>`;
  };

  let html = '';
  html += btn(1, '«', cur === 1, false);
  html += btn(cur - 1, '‹', cur === 1, false);

  const start = Math.max(1, cur - 2);
  const end = Math.min(maxPage, cur + 2);
  if (start > 1) html += `<span class="muted" style="padding:6px">…</span>`;
  for (let p = start; p <= end; p++) html += btn(p, p, false, p === cur);
  if (end < maxPage) html += `<span class="muted" style="padding:6px">…</span>`;

  html += btn(cur + 1, '›', cur === maxPage, false);
  html += btn(maxPage, '»', cur === maxPage, false);

  el.innerHTML = html;
}

function exportTicketsExcel(){
  const rows = getTicketsView();
  if (!rows.length){ toast('Aucun ticket à exporter.', 'err'); return; }
  showLoader('Génération du fichier Excel...');
  setTimeout(() => {
    try {
      const cols = getVisibleFieldsInterv();
      const usable = cols.length ? cols : FIELDS;
      const data = rows.map(r => {
        const obj = {};
        usable.forEach(f => { obj[f.label] = r[f.key] instanceof Date ? toISO(r[f.key]) : (r[f.key] ?? ''); });
        return obj;
      });
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Tickets filtrés');
      XLSX.writeFile(wb, 'tickets_' + toISO(new Date()) + '.xlsx');
      toast(`${fmtNum(rows.length)} ticket(s) exporté(s) en Excel.`, 'ok');
    } catch(err){
      toast('Erreur export Excel : ' + err.message, 'err');
    } finally { hideLoader(); }
  }, 100);
}

function exportTicketsCSV(){
  const rows = getTicketsView();
  if (!rows.length){ toast('Aucun ticket à exporter.', 'err'); return; }
  const cols = getVisibleFieldsInterv();
  const usable = cols.length ? cols : FIELDS;
  exportRowsCSV(rows, usable, 'tickets_');
  toast(`${fmtNum(rows.length)} ticket(s) exporté(s) en CSV.`, 'ok');
}
