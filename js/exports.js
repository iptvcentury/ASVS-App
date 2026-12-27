
function activeFilterLabel(){
  const parts = [];
  if (STATE.filters.from || STATE.filters.to){
    parts.push('Période : ' + (STATE.filters.from ? fmtDate(STATE.filters.from) : '…') + ' → ' + (STATE.filters.to ? fmtDate(STATE.filters.to) : '…'));
  }
  [['equipe','Service'],['demandeur','Demandeur'],['serviceDemandeur','Service demandeur'],['client','Client'],['projet','Projet'],['type','Nature'],['priorite','Priorité'],['marque','Marque'],['statut','Statut'],['ville','Ville']].forEach(([k, label]) => {
    if (STATE.filters[k]) parts.push(label + ' : ' + STATE.filters[k]);
  });
  return parts.join(' | ');
}
function exportExcel(){
  const rows = filtered();
  if (!rows.length){ toast('Aucune donnée à exporter.', 'err'); return; }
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
      XLSX.utils.book_append_sheet(wb, ws, 'Interventions');
      XLSX.writeFile(wb, 'interventions_' + toISO(new Date()) + '.xlsx');
      toast('Export Excel généré.', 'ok');
    } catch(err) {
      toast('Erreur export Excel : ' + err.message, 'err');
    } finally {
      hideLoader();
    }
  }, 100);
}

function exportExcelDiag(){
  const rows = filteredDiag();
  if (!rows.length){ toast('Aucune donnée à exporter.', 'err'); return; }
  showLoader('Génération du fichier Excel SAV...');
  
  setTimeout(() => {
    try {
      const cols = getVisibleFieldsDiag();
      const usable = cols.length ? cols : FIELDS_DIAG;
      const data = rows.map(r => {
        const obj = {};
        usable.forEach(f => { obj[f.label] = r[f.key] instanceof Date ? toISO(r[f.key]) : (r[f.key] ?? ''); });
        return obj;
      });
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, 'Diagnostics');
      XLSX.writeFile(wb, 'diagnostics_' + toISO(new Date()) + '.xlsx');
      toast('Export Excel généré.', 'ok');
    } catch(err) {
      toast('Erreur export Excel : ' + err.message, 'err');
    } finally {
      hideLoader();
    }
  }, 100);
}

function exportCSV(){
  const rows = filtered();
  if (!rows.length){ toast('Aucune donnée à exporter.', 'err'); return; }
  const cols = getVisibleFieldsInterv();
  const usable = cols.length ? cols : FIELDS;
  exportRowsCSV(rows, usable, 'interventions_');
  toast('Export CSV généré.', 'ok');
}

function pdfHeader(doc, title){
  doc.setFontSize(16); doc.setTextColor(227, 0, 15);
  doc.text('ASVS — Technical Insights', 14, 15);
  doc.setFontSize(9); doc.setTextColor(120);
  doc.text('by A. Bennouna', 14, 20);
  doc.setFontSize(13); doc.setTextColor(0);
  doc.text(title, 14, 30);
  doc.setFontSize(8); doc.setTextColor(120);
  doc.text('Généré le ' + new Date().toLocaleString('fr-FR'), 14, 36);
  const f = activeFilterLabel();
  let y = 41;
  if (f){
    const lines = doc.splitTextToSize(f, 180);
    lines.forEach(line => { doc.text(line, 14, y); y += 4; });
  }
  return y + 5;
}

function ensureJsPDF(){
  if (!window.jspdf || !window.jspdf.jsPDF){
    if (typeof toast === 'function') toast('Bibliothèque PDF indisponible — vérifiez votre connexion internet.', 'err');
    return null;
  }
  return window.jspdf.jsPDF;
}
