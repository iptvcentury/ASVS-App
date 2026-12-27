
/* ============================================================================
   v2.0 — Capture des graphiques pour les rapports PDF
   ========================================================================== */

// Convertit une canvas Chart.js (ou standard) en PNG, fond blanc
/* ============================================================================
   v2.1 — Capture des graphiques pour les rapports PDF (version corrigée)
   ========================================================================== */

function captureCanvas(canvasId, maxWidth){
  if (canvasId === 'chMap') {
    if (window._mapImage) {
      return { dataURL: window._mapImage, width: window._mapImageW, height: window._mapImageH };
    }
    return null;
  }
  const chart = (STATE.charts && STATE.charts[canvasId]) ? STATE.charts[canvasId] : null;
  const el = chart && chart.canvas ? chart.canvas : document.getElementById(canvasId);
  if (!el) return null;
  if (el.offsetWidth === 0 || el.offsetHeight === 0) return null;
  const w = el.width, h = el.height;
  if (!w || !h) return null;
  const targetW = Math.min(maxWidth || 800, w);
  const scale = targetW / w;
  const off = document.createElement('canvas');
  off.width = Math.round(w * scale);
  off.height = Math.round(h * scale);
  const ctx = off.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, off.width, off.height);
  ctx.drawImage(el, 0, 0, off.width, off.height);
  return { dataURL: off.toDataURL('image/png'), width: off.width, height: off.height };
}

function addChartRow(doc, y, charts){
  const chartW = 88, chartH = 52, gap = 6, titleH = 5, rowGap = 8;
  let maxTextHeight = 0;
  
  // Calculer la hauteur du texte le plus long pour cette ligne
  charts.forEach(spec => {
      if (spec.text) {
          const lines = doc.splitTextToSize(spec.text, chartW);
          maxTextHeight = Math.max(maxTextHeight, lines.length * 4);
      }
  });
  
  const rowH = titleH + chartH + maxTextHeight + rowGap + 4;
  if (y + rowH > 283){
    doc.addPage();
    y = 14;
  }
  const startX = 14;
  
  charts.forEach(function(spec, i){
    const cap = captureCanvas(spec.id);
    if (!cap) return;
    const x = startX + i * (chartW + gap);
    doc.setFontSize(9); doc.setTextColor(0); doc.setFont(undefined, 'bold');
    doc.text(spec.title, x + chartW / 2, y + 4, { align: 'center' });
    doc.setFont(undefined, 'normal');
    
    // Ratio image
    const aspect = cap.width / cap.height;
    let drawW = chartW; let drawH = chartW / aspect;
    if (drawH > chartH){ drawH = chartH; drawW = chartH * aspect; }
    const xOffset = (chartW - drawW) / 2;
    const yOffset = (chartH - drawH) / 2;
    
    doc.addImage(cap.dataURL, 'PNG', x + xOffset, y + titleH + yOffset, drawW, drawH);
    
    // Ajouter le texte de synthèse sous le graphique
    if (spec.text) {
        doc.setFontSize(8); doc.setTextColor(100); doc.setFont(undefined, 'italic');
        const lines = doc.splitTextToSize(spec.text, chartW);
        lines.forEach((l, idx) => doc.text(l, x, y + titleH + chartH + 4 + (idx * 4)));
        doc.setFont(undefined, 'normal'); doc.setTextColor(0);
    }
  });
  return y + rowH;
}

function prepareDashboardForCapture(){
  const wasPage = STATE.page;
  if (wasPage !== 'dashboard'){
    showPage('dashboard');
    if (STATE.charts){
      Object.values(STATE.charts).forEach(function(c){
        try { c.options.animation = false; c.update('none'); } catch(e){}
      });
    }
  }
  return wasPage;
}

/* ============================================================================
   Rapport Personnalisé par Service
   ========================================================================== */

function populateReportServices() {
  const container = document.getElementById('repServiceCheckboxes');
  if (!container) return;
  
  const uniqServices = [...new Set(STATE.records.map(r => r.equipe).filter(Boolean))].sort();
  
  let html = '';
  // Ajout de l'option spéciale Diagnostics SAV si des données existent
  if (STATE.diagRecords && STATE.diagRecords.length > 0) {
    html += `
      <label style="display:flex; gap:6px; align-items:center; cursor:pointer; color:var(--green); font-weight:bold; grid-column: span 2; margin-bottom:4px; border-bottom:1px solid var(--border); padding-bottom:4px;">
        <input type="checkbox" class="rep-service-cb" value="__DIAG__" checked>
        <span>🔧 Rapport Diagnostics SAV</span>
      </label>
    `;
  }
  
  if (uniqServices.length) {
    html += uniqServices.map(s => `
      <label style="display:flex; gap:6px; align-items:center; cursor:pointer;">
        <input type="checkbox" class="rep-service-cb" value="${escapeAttr(s)}" checked>
        <span>${escapeHtml(s)}</span>
      </label>
    `).join('');
  } else if (!html) {
    html = '<span class="muted" style="font-size:11px">Aucun service disponible</span>';
  }
  
  container.innerHTML = html;

  // Listes des filtres
  const fillSelect = (id, arr, allLabel) => {
    const el = document.getElementById(id);
    if (!el) return;
    const uniq = [...new Set(arr.filter(Boolean))].sort();
    el.innerHTML = `<option value="">${allLabel}</option>` + uniq.map(v => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('');
  };
  
  fillSelect('repClientSelect', STATE.records.map(r => r.client), 'Tous les clients');
  fillSelect('repProjetSelect', STATE.records.map(r => r.projet), 'Tous les projets');
  fillSelect('repPrioriteSelect', STATE.records.map(r => r.priorite), 'Toutes les priorités');

  // Activer/Désactiver les champs
  const toggleInput = (checkId, inputId) => {
    const cb = document.getElementById(checkId);
    const inp = document.getElementById(inputId);
    if (cb && inp) {
      if (!cb.dataset.bound) {
        cb.addEventListener('change', () => {
          inp.disabled = !cb.checked;
          if (!cb.checked) {
            if (inp.tagName === 'SELECT') inp.value = '';
            else inp.value = '';
          }
        });
        cb.dataset.bound = 'true';
      }
      inp.disabled = !cb.checked;
    }
  };

  toggleInput('repFilterPeriode', 'repDateFrom');
  toggleInput('repFilterPeriode', 'repDateTo');
  toggleInput('repFilterClient', 'repClientSelect');
  toggleInput('repFilterProjet', 'repProjetSelect');
  toggleInput('repFilterPriorite', 'repPrioriteSelect');
  toggleInput('repFilterStatut', 'repStatutSelect');
}

window.toggleAllReportServices = function(check) {
  document.querySelectorAll('.rep-service-cb').forEach(cb => cb.checked = check);
};

function populateDiagReportOptions() {
  const sel = document.getElementById('diagRepTechSelect');
  if (!sel) return;
  
  if (!STATE.diagRecords || !STATE.diagRecords.length) {
    sel.innerHTML = '<option value="">Aucun diagnostic importé</option>';
    return;
  }

  const techs = STATE.diagRecords.map(r => r.technicien || 'Non assigné');
  const uniqTechs = [...new Set(techs)].sort();
  sel.innerHTML = uniqTechs.map(t => `<option value="${escapeAttr(t)}">${escapeHtml(t)}</option>`).join('');
  
  const fillSelect = (id, arr, allLabel) => {
    const el = document.getElementById(id);
    if (!el) return;
    const uniq = [...new Set(arr.filter(Boolean))].sort();
    el.innerHTML = `<option value="">${allLabel}</option>` + uniq.map(v => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('');
  };
  
  fillSelect('diagRepClientSelect', STATE.diagRecords.map(r => r.societe), 'Toutes les sociétés');
  fillSelect('diagRepProduitSelect', STATE.diagRecords.map(r => r.produit), 'Tous les produits');
  fillSelect('diagRepMarqueSelect', STATE.diagRecords.map(r => r.marque), 'Toutes les marques');

  const toggleInput = (checkId, inputId) => {
    const cb = document.getElementById(checkId);
    const inp = document.getElementById(inputId);
    if (cb && inp) {
      if (!cb.dataset.bound) {
        cb.addEventListener('change', () => {
          inp.disabled = !cb.checked;
          if (!cb.checked) {
            if (inp.tagName === 'SELECT') inp.value = '';
            else inp.value = '';
          }
        });
        cb.dataset.bound = 'true';
      }
      inp.disabled = !cb.checked;
    }
  };

  toggleInput('diagRepFilterPeriode', 'diagRepDateFrom');
  toggleInput('diagRepFilterPeriode', 'diagRepDateTo');
  toggleInput('diagRepFilterClient', 'diagRepClientSelect');
  toggleInput('diagRepFilterProduit', 'diagRepProduitSelect');
  toggleInput('diagRepFilterMarque', 'diagRepMarqueSelect');
  toggleInput('diagRepFilterGarantie', 'diagRepGarantieSelect');
}
function renderTempChart(id, config) {
  const container = document.createElement('div');
  container.style.position = 'fixed'; container.style.left = '-9999px';
  container.style.width = '600px'; container.style.height = '300px';
  const canvas = document.createElement('canvas');
  canvas.id = id; container.appendChild(canvas);
  document.body.appendChild(container);
  
  const chart = new Chart(canvas, Object.assign({}, config, { 
    options: Object.assign({}, config.options, { animation: false, responsive: false }) 
  }));
  const dataURL = chart.toBase64Image();
  chart.destroy();
  document.body.removeChild(container);
  return dataURL;
}
function exportCustomServiceReport() {
  const ASVS_LOGO = "VOTRE_CODE_BASE64_ICI"; // Garde ton code Base64 ici s'il y était

  const cbs = Array.from(document.querySelectorAll('.rep-service-cb:checked'));
  const services = cbs.map(cb => cb.value);
  
  if (!services.length) { toast('Sélectionnez au moins un élément.', 'err'); return; }
  
  const incKpi = document.getElementById('repIncKpi').checked;
  const incCharts = document.getElementById('repIncCharts').checked;
  const incClients = document.getElementById('repIncClients').checked;
  const incDuree = document.getElementById('repIncDuree').checked;
  const incFin = document.getElementById('repIncFin').checked;
  const incCours = document.getElementById('repIncCours').checked;

  let JsPDF = null;
  try { JsPDF = (typeof ensureJsPDF === 'function' ? ensureJsPDF() : window.jspdf.jsPDF); } catch(e){}
  if (!JsPDF) return;

  showLoader('Génération du rapport PDF en cours...');
  const doc = new JsPDF('p', 'mm', 'a4');
  const sections = [];
  let hasData = false;

  // Récupération des filtres
  const filterPeriode = document.getElementById('repFilterPeriode').checked;
  const fromVal = document.getElementById('repDateFrom').value;
  const toVal = document.getElementById('repDateTo').value;
  const filterClient = document.getElementById('repFilterClient').checked;
  const valClient = document.getElementById('repClientSelect').value;
  const filterProjet = document.getElementById('repFilterProjet').checked;
  const valProjet = document.getElementById('repProjetSelect').value;
  const filterPriorite = document.getElementById('repFilterPriorite').checked;
  const valPriorite = document.getElementById('repPrioriteSelect').value;
  const filterStatut = document.getElementById('repFilterStatut').checked;
  const valStatut = document.getElementById('repStatutSelect').value;

  let filterTxt = [];
  if (filterPeriode) filterTxt.push('Période : ' + (fromVal || '...') + ' au ' + (toVal || '...'));
  if (filterClient && valClient) filterTxt.push('Client : ' + valClient);
  if (filterProjet && valProjet) filterTxt.push('Projet : ' + valProjet);
  if (filterPriorite && valPriorite) filterTxt.push('Priorité : ' + valPriorite);
  if (filterStatut && valStatut) filterTxt.push('Statut : ' + valStatut);

  // 1. PAGE DE GARDE
  doc.setFillColor(250, 250, 250);
  doc.rect(0, 0, 210, 297, 'F');
  if (ASVS_LOGO !== "VOTRE_CODE_BASE64_ICI" && ASVS_LOGO.startsWith("data:image")) {
    try { doc.addImage(ASVS_LOGO, 'PNG', 70, 40, 70, 40); } catch(e){}
  } else {
    doc.setFontSize(40); doc.setTextColor(227, 0, 15); doc.text('ASVS', 105, 60, { align: 'center' });
  }
  doc.setFontSize(26); doc.setTextColor(30, 30, 30);
  doc.text('RAPPORT D\'ACTIVITÉ', 105, 120, { align: 'center' });
  doc.setFontSize(16); doc.setTextColor(100, 100, 100);
  doc.text('Synthèse technique et opérationnelle', 105, 130, { align: 'center' });
  doc.setDrawColor(227, 0, 15); doc.setLineWidth(1); doc.line(70, 140, 140, 140);
  doc.setFontSize(12); doc.setTextColor(50, 50, 50);
  doc.text('Généré le : ' + new Date().toLocaleString('fr-FR'), 105, 220, { align: 'center' });
  doc.text('Technical Insight by Bennouna', 105, 270, { align: 'center' });

  // 2. SOMMAIRE
  doc.addPage();

  // 3. GÉNÉRATION DES SECTIONS
  services.forEach(function(service, index) {
    doc.addPage();
    let y = 30;
    let serviceTitle = "";

    if (service === '__DIAG__') {
      let rows = STATE.diagRecords || [];
      if (filterPeriode) {
        if (fromVal) { const d = startOfDay(new Date(fromVal)); rows = rows.filter(r => r.dateRef && r.dateRef >= d); }
        if (toVal) { const d = endOfDay(new Date(toVal)); rows = rows.filter(r => r.dateRef && r.dateRef <= d); }
      }
      if (!rows.length) return;
      
      serviceTitle = "Diagnostics SAV";
      sections.push({ title: serviceTitle, page: doc.getNumberOfPages() });
      hasData = true;
      
      doc.setFontSize(16); doc.setTextColor(42, 157, 143); doc.text('Rapport Diagnostics SAV', 14, y); y += 10;
      doc.setFontSize(10); doc.setTextColor(100);
      if (filterTxt.length) {
        const lines = doc.splitTextToSize('Filtres : ' + filterTxt.join(' | '), 180);
        lines.forEach(line => { doc.text(line, 14, y); y += 4; });
      }
      y += 4;
      
      const k = metricsDiag(rows);

      if (incKpi) {
        doc.setFontSize(11); doc.setTextColor(0); doc.text('Indicateurs clés', 14, y); y += 4;
        doc.autoTable({
          startY: y, margin: { top: 30 }, head: [['Indicateur', 'Valeur']],
          body: [['Diagnostics totaux', k.total], ['En Garantie', k.enGarantie], ['Hors Garantie', k.horsGarantie], ['Durée moyenne', k.dureeMoy == null ? '—' : fmtNum(k.dureeMoy, 1) + ' j']],
          styles: { fontSize: 9 }, headStyles: { fillColor: [42, 157, 143] }
        });
        y = doc.lastAutoTable.finalY + 8;
      }

      if (incCharts) {
        if (y + 50 > 270) { doc.addPage(); y = 30; }
        doc.setFontSize(11); doc.text('Graphiques', 14, y); y += 6;
        
        const gGroups = groupRows(rows, r => r.statutGarantie || 'Non renseigné');
        const chartGarantie = renderTempChart('tmpDiagG_' + index, {
          type: 'doughnut', data: { labels: gGroups.map(g => g.label), datasets: [{ data: gGroups.map(g => g.count), backgroundColor: gGroups.map(g => /(hors|non|no)/i.test(g.label) ? '#FF9800' : '#4CAF50') }] },
          options: { plugins: { legend: { position: 'right' } } }
        });
        const mGroups = groupRows(rows, r => r.marque, 6);
        const chartMarques = renderTempChart('tmpDiagM_' + index, {
          type: 'bar', data: { labels: mGroups.map(g => g.label), datasets: [{ data: mGroups.map(g => g.count), backgroundColor: '#2196F3' }] },
          options: { plugins: { legend: { display: false } } }
        });
        
        doc.addImage(chartGarantie, 'PNG', 14, y, 88, 44);
        doc.addImage(chartMarques, 'PNG', 108, y, 88, 44);
        y += 46;

        // Synthèse sous les graphiques
        doc.setFontSize(8); doc.setTextColor(100); doc.setFont(undefined, 'italic');
        const txtGarantie = `Synthèse : ${k.tauxGarantie != null ? fmtPct(k.tauxGarantie) : '—'} des cas sont sous garantie.`;
        const txtMarque = `Marque la plus fréquente : ${mGroups.length > 0 ? mGroups[0].label : 'N/A'}.`;
        doc.text(doc.splitTextToSize(txtGarantie, 85), 14, y);
        doc.text(doc.splitTextToSize(txtMarque, 85), 108, y);
        doc.setFont(undefined, 'normal'); doc.setTextColor(0);
        y += 10;
      }

      // Synthèse détaillée à la fin du service
            // Synthèse détaillée à la fin du service
      if (y + 40 > 270) { doc.addPage(); y = 14; }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11); doc.setTextColor(42, 157, 143); 
      doc.text('Synthèse détaillée du SAV', 14, y); y += 6;
      
      let syntheseDiag = `Au cours de la période, ${k.total} diagnostics SAV ont été enregistrés, dont ${k.enGarantie} sous garantie et ${k.horsGarantie} hors garantie. `;
      if (k.dureeMoy != null) syntheseDiag += `La durée moyenne d'intervention est de ${fmtNum(k.dureeMoy, 1)} jours. `;
      if (incClients && groupRows(rows, r=>r.societe).length > 0) syntheseDiag += `La société la plus concernée est "${groupRows(rows, r=>r.societe)[0].label}".`;
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9); doc.setTextColor(60);
      
      const linesDiag = doc.splitTextToSize(syntheseDiag, 180);
      linesDiag.forEach(line => {
        if (y > 280) { doc.addPage(); y = 14; }
        doc.text(line, 14, y);
        y += 5;
      });
      
      doc.setTextColor(0);
      return;
    }

    // CAS NORMAL
    let rows = STATE.records.filter(r => r.equipe === service);
    if (filterPeriode) {
      if (fromVal) { const d = startOfDay(new Date(fromVal)); rows = rows.filter(r => r.dateRef && r.dateRef >= d); }
      if (toVal) { const d = endOfDay(new Date(toVal)); rows = rows.filter(r => r.dateRef && r.dateRef <= d); }
    }
    if (filterClient && valClient) rows = rows.filter(r => r.client === valClient);
    if (filterProjet && valProjet) rows = rows.filter(r => r.projet === valProjet);
    if (filterPriorite && valPriorite) rows = rows.filter(r => r.priorite === valPriorite);
    if (filterStatut && valStatut) {
      if (valStatut === 'RETARD') rows = rows.filter(r => r.enRetard);
      else rows = rows.filter(r => r.statut === valStatut);
    }

    if (!rows.length) return; 
    serviceTitle = "Service : " + service;
    sections.push({ title: serviceTitle, page: doc.getNumberOfPages() });
    hasData = true;

    doc.setFontSize(16); doc.setTextColor(227, 0, 15); doc.text(serviceTitle, 14, y); y += 10;
    doc.setFontSize(10); doc.setTextColor(100);
    if (filterTxt.length) {
      const lines = doc.splitTextToSize('Filtres : ' + filterTxt.join(' | '), 180);
      lines.forEach(line => { doc.text(line, 14, y); y += 4; });
    }
    y += 4;
    
    const k = metrics(rows);
    const cliGroups = groupRows(rows, r => r.client);

    if (incKpi) {
      doc.setFontSize(11); doc.setTextColor(0); doc.text('Indicateurs clés', 14, y); y += 4;
      doc.autoTable({
        startY: y, margin: { top: 30 }, head: [['Indicateur', 'Valeur']],
        body: [['Tickets totaux', k.total], ['Terminés', k.termines], ['En cours', k.enCours], ['En attente', k.attente], ['En retard', k.retards], ["Taux d'achèvement", k.tauxAch == null ? '—' : fmtPct(k.tauxAch)], ['Durée moyenne', k.dureeMoy == null ? '—' : fmtNum(k.dureeMoy, 1) + ' j']],
        styles: { fontSize: 9 }, headStyles: { fillColor: [227, 0, 15] }
      });
      y = doc.lastAutoTable.finalY + 8;
    }

    if (incCharts) {
      if (y + 50 > 270) { doc.addPage(); y = 30; }
      doc.setFontSize(11); doc.text('Graphiques', 14, y); y += 6;
      
      const statGroups = groupRows(rows, r => r.enRetard ? 'En retard' : r.statutLabel);
      const chartStatut = renderTempChart('tmpStatut_' + index, {
        type: 'doughnut', data: { labels: statGroups.map(g => g.label), datasets: [{ data: statGroups.map(g => g.count), backgroundColor: statGroups.map((g,i) => STATUT_COLORS[g.label] || PALETTE[i % PALETTE.length]) }] },
        options: { plugins: { legend: { position: 'right' } } }
      });
      const byMonth = new Map();
      rows.forEach(r => { if (r.mois){ if (!byMonth.has(r.mois)) byMonth.set(r.mois, []); byMonth.get(r.mois).push(r); } });
      const monthKeys = [...byMonth.keys()].sort();
      const chartMensuel = renderTempChart('tmpMensuel_' + index, {
        type: 'line', data: { labels: monthKeys.map(monthLabel), datasets: [{ data: monthKeys.map(m => byMonth.get(m).length), borderColor: '#2196F3' }] },
        options: { plugins: { legend: { display: false } } }
      });
      
      doc.addImage(chartStatut, 'PNG', 14, y, 88, 44);
      doc.addImage(chartMensuel, 'PNG', 108, y, 88, 44);
      y += 46;

      // Synthèse sous les graphiques
      doc.setFontSize(8); doc.setTextColor(100); doc.setFont(undefined, 'italic');
      const topStat = statGroups.length > 0 ? statGroups[0] : {label:'N/A', count:0};
      const txtStat = `Synthèse : ${topStat.label} domine avec ${topStat.count} tickets (${Math.round(topStat.count/rows.length*100)}%).`;
      const topMonth = [...monthKeys.map(m => ({label: monthLabel(m), count: byMonth.get(m).length}))].sort((a,b)=>b.count-a.count)[0] || {label:'N/A', count:0};
      const txtMens = `Pic d'activité en ${topMonth.label} (${topMonth.count} tickets).`;
      
      doc.text(doc.splitTextToSize(txtStat, 85), 14, y);
      doc.text(doc.splitTextToSize(txtMens, 85), 108, y);
      doc.setFont(undefined, 'normal'); doc.setTextColor(0);
      y += 12;
    }

    // ... (Tableaux Clients, Durées, Terminés, En Cours - on garde la même logique) ...
    if (incClients && cliGroups.length > 0) {
      if (y + 30 > 270) { doc.addPage(); y = 30; }
      doc.setFontSize(11); doc.setTextColor(0); doc.text('Principaux Clients', 14, y); y += 4;
      doc.autoTable({
        startY: y, margin: { top: 30 }, head: [['Client', 'Total', 'Terminés', 'En retard']],
        body: cliGroups.slice(0, 10).map(g => { const m = metrics(g.rows); return [g.label, m.total, m.termines, m.retards]; }),
        styles: { fontSize: 8 }, headStyles: { fillColor: [227, 0, 15] }
      });
      y = doc.lastAutoTable.finalY + 8;
    }

    if (incDuree) {
      if (y + 30 > 270) { doc.addPage(); y = 30; }
      const durees = rows.map(r => r.dureeJours).filter(d => d != null && d >= 0).sort((a,b) => a-b);
      doc.setFontSize(11); doc.setTextColor(0); doc.text('Analyse des Durées', 14, y); y += 4;
      doc.autoTable({
        startY: y, margin: { top: 30 }, head: [['Métrique', 'Valeur (jours)']],
        body: [['Durée minimale', durees.length ? fmtNum(durees[0], 1) : '—'], ['Durée médiane', durees.length ? fmtNum(durees[Math.floor(durees.length/2)], 1) : '—'], ['Durée moyenne', k.dureeMoy != null ? fmtNum(k.dureeMoy, 1) : '—'], ['Durée maximale', durees.length ? fmtNum(durees[durees.length-1], 1) : '—']],
        styles: { fontSize: 8 }, headStyles: { fillColor: [227, 0, 15] }
      });
      y = doc.lastAutoTable.finalY + 8;
    }

    if (incFin) {
      const fins = rows.filter(r => r.statut === 'TERMINE');
      if (fins.length) {
        if (y + 30 > 270) { doc.addPage(); y = 30; }
        doc.setFontSize(11); doc.setTextColor(0); doc.text('Interventions Terminées', 14, y); y += 4;
        doc.autoTable({
          startY: y, margin: { top: 30 }, head: [['ID', 'Client', 'Projet', 'Date Fin', 'Durée']],
          body: fins.map(r => [r.id || '—', r.client || '—', r.projet || '—', fmtDate(r.dateFin), r.dureeJours != null ? fmtNum(r.dureeJours,1)+'j' : '—']),
          styles: { fontSize: 8 }, headStyles: { fillColor: [42, 157, 143] }
        });
        y = doc.lastAutoTable.finalY + 8;
      }
    }

    if (incCours) {
      const cours = rows.filter(r => r.statut === 'EN_COURS' || r.statut === 'ATTENTE');
      if (cours.length) {
        if (y + 30 > 270) { doc.addPage(); y = 30; }
        doc.setFontSize(11); doc.setTextColor(0); doc.text('Interventions En Cours / En Attente', 14, y); y += 4;
        doc.autoTable({
          startY: y, margin: { top: 30 }, head: [['ID', 'Client', 'Projet', 'Date Début', 'Statut']],
          body: cours.map(r => [r.id || '—', r.client || '—', r.projet || '—', fmtDate(r.dateDebut), r.statutLabel]),
          styles: { fontSize: 8 }, headStyles: { fillColor: [33, 150, 243] }
        });
        y = doc.lastAutoTable.finalY + 8;
      }
    }

    // --- SYNTHÈSE DÉTAILLÉE À LA FIN DU SERVICE ---
        // --- SYNTHÈSE DÉTAILLÉE À LA FIN DU SERVICE ---
    if (y + 40 > 270) { doc.addPage(); y = 14; }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11); doc.setTextColor(227, 0, 15); 
    doc.text('Synthèse détaillée du service', 14, y); y += 6;
    
    let syntheseTxt = `Au cours de la période, le service "${service}" a enregistré ${k.total} interventions. `;
    if (k.tauxAch != null) syntheseTxt += `Le taux d'achèvement s'élève à ${fmtPct(k.tauxAch)}, ${k.tauxAch >= SETTINGS.objectifAchevement ? "ce qui est en accord avec l'objectif" : "ce qui reste en dessous de l'objectif"} fixé à ${SETTINGS.objectifAchevement}%. `;
    if (k.retards > 0) syntheseTxt += `[ATTENTION] ${k.retards} ticket(s) sont actuellement en retard et nécessitent une vigilance particulière. `;
    if (incClients && cliGroups.length > 0) syntheseTxt += `Le client principal générant le plus de demandes est "${cliGroups[0].label}". `;
    if (k.dureeMoy != null) syntheseTxt += `La durée moyenne de traitement pour ce service est de ${fmtNum(k.dureeMoy, 1)} jours.`;

    doc.setFont('helvetica', 'normal'); // On remet la police normale
    doc.setFontSize(9); doc.setTextColor(60);
    
    // Gestion manuelle des lignes pour éviter les débordements
    const lines = doc.splitTextToSize(syntheseTxt, 180);
    lines.forEach(line => {
      if (y > 280) { doc.addPage(); y = 14; } // Sécurité anti-débordement page
      doc.text(line, 14, y);
      y += 5;
    });
    
    doc.setTextColor(0);
  });

  if (!hasData) { hideLoader(); toast('Aucune donnée pour ces critères.', 'err'); return; }

  // 4. SOMMAIRE
  doc.setPage(2);
  let tocY = 30;
  doc.setFontSize(18); doc.setTextColor(227, 0, 15); doc.text('Sommaire', 14, tocY); tocY += 15;
  doc.setFontSize(11); doc.setTextColor(50);
  sections.forEach((sec) => {
    doc.text(String(sec.page), 200, tocY, { align: 'right' });
    doc.text(sec.title, 14, tocY);
    const textWidth = doc.getTextWidth(sec.title);
    const numWidth = doc.getTextWidth(String(sec.page));
    doc.setDrawColor(200); doc.setLineDashPattern([1, 2], 0);
    doc.line(14 + textWidth + 2, tocY - 1, 200 - numWidth - 2, tocY - 1);
    doc.setLineDashPattern([], 0);
    tocY += 10;
  });

  // 5. EN-TÊTES ET PIEDS DE PAGE
  const totalPages = doc.getNumberOfPages();
  for (let i = 2; i <= totalPages; i++) {
    doc.setPage(i);
    if (ASVS_LOGO !== "VOTRE_CODE_BASE64_ICI" && ASVS_LOGO.startsWith("data:image")) {
      try { doc.addImage(ASVS_LOGO, 'PNG', 14, 10, 20, 10); } catch(e){}
    } else {
      doc.setFontSize(14); doc.setTextColor(227, 0, 15); doc.text('ASVS', 14, 18);
    }
    doc.setDrawColor(227, 0, 15); doc.setLineWidth(0.5); doc.line(14, 22, 196, 22);
    doc.line(14, 282, 196, 282);
    doc.setFontSize(8); doc.setTextColor(120);
    doc.text('Technical Insight by Bennouna', 14, 288);
    doc.text(`Page ${i} / ${totalPages}`, 196, 288, { align: 'right' });
  }

  hideLoader();
  doc.save('rapport_consolide_' + toISO(new Date()) + '.pdf');
  toast('Rapport multi-sections généré avec synthèses.', 'ok');
}
function exportCustomDiagReport() {
   const tech = document.getElementById('diagRepTechSelect').value;
  if (!tech) { toast('Sélectionnez un technicien.', 'err'); return; }
  
  // 1. Données du technicien (gère les techniciens vides en tant que "Non assigné")
  let rows = STATE.diagRecords.filter(r => (r.technicien || 'Non assigné') === tech);
  
  // 2. Filtres personnalisés
  if (document.getElementById('diagRepFilterPeriode').checked) {
    const fromVal = document.getElementById('diagRepDateFrom').value;
    const toVal = document.getElementById('diagRepDateTo').value;
    if (fromVal) { const d = startOfDay(new Date(fromVal)); rows = rows.filter(r => r.dateRef && r.dateRef >= d); }
    if (toVal) { const d = endOfDay(new Date(toVal)); rows = rows.filter(r => r.dateRef && r.dateRef <= d); }
  }
  
  if (document.getElementById('diagRepFilterClient').checked) {
    const val = document.getElementById('diagRepClientSelect').value;
    if (val) rows = rows.filter(r => r.societe === val);
  }
  
  if (document.getElementById('diagRepFilterProduit').checked) {
    const val = document.getElementById('diagRepProduitSelect').value;
    if (val) rows = rows.filter(r => r.produit === val);
  }
  
  if (document.getElementById('diagRepFilterMarque').checked) {
    const val = document.getElementById('diagRepMarqueSelect').value;
    if (val) rows = rows.filter(r => r.marque === val);
  }

  if (document.getElementById('diagRepFilterGarantie').checked) {
    const val = document.getElementById('diagRepGarantieSelect').value;
    if (val === 'en_cours') rows = rows.filter(r => /(garantie|oui|en garantie)/i.test(r.statutGarantie || '') && !/(hors|non)/i.test(r.statutGarantie || ''));
    if (val === 'hors') rows = rows.filter(r => /(hors|non|no)/i.test(r.statutGarantie || ''));
  }

  if (!rows.length) { toast('Aucune donnée pour ces critères.', 'err'); return; }
  
  // Sections
  const incKpi = document.getElementById('diagIncKpi').checked;
  const incCharts = document.getElementById('diagIncCharts').checked;
  const incClients = document.getElementById('diagIncClients').checked;
  const incDuree = document.getElementById('diagIncDuree').checked;
  const incFin = document.getElementById('diagIncFin').checked;
  const incCours = document.getElementById('diagIncCours').checked;

  let JsPDF = null;
  try { JsPDF = (typeof ensureJsPDF === 'function' ? ensureJsPDF() : window.jspdf.jsPDF); } catch(e){}
  if (!JsPDF) return;
  showLoader('Génération du rapport SAV en cours...');

  const doc = new JsPDF('p', 'mm', 'a4');
  
  // Titre
  doc.setFontSize(16); doc.setTextColor(42, 157, 143); // Vert pour le SAV
  doc.text('ASVS — Rapport Diagnostics SAV', 14, 15);
  doc.setFontSize(13); doc.setTextColor(0);
  doc.text('Technicien : ' + tech, 14, 25);
  
  // Métadonnées
  doc.setFontSize(8); doc.setTextColor(120);
  doc.text('Généré le ' + new Date().toLocaleString('fr-FR'), 14, 32);
  let filterTxt = [];
  if (document.getElementById('diagRepFilterPeriode').checked) filterTxt.push('Période : ' + (document.getElementById('diagRepDateFrom').value || '...') + ' au ' + (document.getElementById('diagRepDateTo').value || '...'));
  if (document.getElementById('diagRepFilterClient').checked) filterTxt.push('Société : ' + document.getElementById('diagRepClientSelect').value);
  if (document.getElementById('diagRepFilterProduit').checked) filterTxt.push('Produit : ' + document.getElementById('diagRepProduitSelect').value);
  if (document.getElementById('diagRepFilterMarque').checked) filterTxt.push('Marque : ' + document.getElementById('diagRepMarqueSelect').value);
  if (document.getElementById('diagRepFilterGarantie').checked) filterTxt.push('Garantie : ' + (document.getElementById('diagRepGarantieSelect').value === 'en_cours' ? 'Oui' : 'Hors Garantie'));
  
  if (filterTxt.length) doc.text('Filtres : ' + filterTxt.join(' | '), 14, 37);
  
  let y = 45;
  const k = metricsDiag(rows);

  // ── KPIs ──
  if (incKpi) {
    doc.setFontSize(11); doc.setTextColor(0); doc.text('Indicateurs clés', 14, y); y += 5;
    doc.autoTable({
      startY: y, head: [['Indicateur', 'Valeur']],
      body: [
        ['Diagnostics totaux', k.total], 
        ['En Garantie', k.enGarantie],
        ['Hors Garantie', k.horsGarantie],
        ['Durée moyenne', k.dureeMoy == null ? '—' : fmtNum(k.dureeMoy, 1) + ' j']
      ],
      styles: { fontSize: 9 }, headStyles: { fillColor: [42, 157, 143] }
    });
    y = doc.lastAutoTable.finalY + 8;
  }

  // ── Graphiques ──
  if (incCharts) {
    if (y + 50 > 280) { doc.addPage(); y = 14; }
    doc.setFontSize(11); doc.text('Graphiques d\'activité', 14, y); y += 6;
    
    const gGroups = groupRows(rows, r => r.statutGarantie || 'Non renseigné');
    const chartGarantie = renderTempChart('tmpDiagGarantie', {
      type: 'doughnut',
      data: { labels: gGroups.map(g => g.label),
        datasets: [{ data: gGroups.map(g => g.count),
          backgroundColor: gGroups.map(g => /(hors|non|no)/i.test(g.label) ? '#FF9800' : '#4CAF50') }] },
      options: { plugins: { legend: { position: 'right' } } }
    });

    const byMonth = new Map();
    rows.forEach(r => { if (r.mois){ if (!byMonth.has(r.mois)) byMonth.set(r.mois, []); byMonth.get(r.mois).push(r); } });
    const monthKeys = [...byMonth.keys()].sort();
    const chartMensuel = renderTempChart('tmpDiagMensuel', {
      type: 'line',
      data: { labels: monthKeys.map(monthLabel), datasets: [{ data: monthKeys.map(m => byMonth.get(m).length), borderColor: '#42A5F5' }] },
      options: { plugins: { legend: { display: false } } }
    });

    doc.addImage(chartGarantie, 'PNG', 14, y, 88, 44);
    doc.addImage(chartMensuel, 'PNG', 108, y, 88, 44);
    y += 52;
  }

  // ── Sociétés ──
  if (incClients) {
    if (y + 30 > 280) { doc.addPage(); y = 14; }
    const groups = groupRows(rows, r => r.societe, 10);
    doc.setFontSize(11); doc.text('Principales Sociétés', 14, y); y += 4;
    doc.autoTable({
      startY: y, head: [['Société', 'Total', 'En Garantie', 'Hors Garantie']],
      body: groups.map(g => {
        const total = g.rows.length;
        const enG = g.rows.filter(r => /(garantie|oui|en garantie)/i.test(r.statutGarantie || '') && !/(hors|non)/i.test(r.statutGarantie || '')).length;
        return [g.label, total, enG, total - enG];
      }),
      styles: { fontSize: 8 }, headStyles: { fillColor: [42, 157, 143] }
    });
    y = doc.lastAutoTable.finalY + 8;
  }

  // ── Durées ──
  if (incDuree) {
    if (y + 30 > 280) { doc.addPage(); y = 14; }
    const durees = rows.map(r => r.dureeJours).filter(d => d != null && d >= 0).sort((a,b) => a-b);
    doc.setFontSize(11); doc.text('Analyse des Durées', 14, y); y += 4;
    doc.autoTable({
      startY: y, head: [['Métrique', 'Valeur (jours)']],
      body: [
        ['Durée minimale', durees.length ? fmtNum(durees[0], 1) : '—'],
        ['Durée médiane', durees.length ? fmtNum(durees[Math.floor(durees.length/2)], 1) : '—'],
        ['Durée moyenne', k.dureeMoy != null ? fmtNum(k.dureeMoy, 1) : '—'],
        ['Durée maximale', durees.length ? fmtNum(durees[durees.length-1], 1) : '—']
      ],
      styles: { fontSize: 8 }, headStyles: { fillColor: [42, 157, 143] }
    });
    y = doc.lastAutoTable.finalY + 8;
  }

  // ── Terminés ──
  if (incFin) {
    const fins = rows.filter(r => r.dateTraitement); // Si dateTraitement existe, c'est terminé
    if (fins.length) {
      if (y + 30 > 280) { doc.addPage(); y = 14; }
      doc.setFontSize(11); doc.text('Diagnostics Terminés', 14, y); y += 4;
      doc.autoTable({
        startY: y, head: [['ID', 'Société', 'Produit', 'Date Trait.', 'Durée']],
        body: fins.map(r => [r.id || '—', r.societe || '—', r.produit || '—', fmtDate(r.dateTraitement), r.dureeJours != null ? fmtNum(r.dureeJours,1)+'j' : '—']),
        styles: { fontSize: 8 }, headStyles: { fillColor: [76, 175, 80] }
      });
      y = doc.lastAutoTable.finalY + 8;
    }
  }

  // ── En cours ──
  if (incCours) {
    const cours = rows.filter(r => !r.dateTraitement); // Pas de date de traitement = en cours
    if (cours.length) {
      if (y + 30 > 280) { doc.addPage(); y = 14; }
      doc.setFontSize(11); doc.text('Diagnostics En Cours', 14, y); y += 4;
      doc.autoTable({
        startY: y, head: [['ID', 'Société', 'Produit', 'Date Création', 'Technicien']],
        body: cours.map(r => [r.id || '—', r.societe || '—', r.produit || '—', fmtDate(r.dateCreation), r.technicien || '—']),
        styles: { fontSize: 8 }, headStyles: { fillColor: [33, 150, 243] }
      });
      y = doc.lastAutoTable.finalY + 8;
    }
  }
  hideLoader();
  doc.save('rapport_diag_' + tech.replace(/\s+/g, '_') + '_' + toISO(new Date()) + '.pdf');
  toast('Rapport Diagnostics généré.', 'ok');
}
async function exportPDFDashboard(){
  if (!STATE.records.length){ toast('Aucune donnée.', 'err'); return; }

  let JsPDF = null;
  try {
    if (typeof ensureJsPDF === 'function') JsPDF = ensureJsPDF();
    else if (window.jspdf && window.jspdf.jsPDF) JsPDF = window.jspdf.jsPDF;
  } catch(e){ console.error('[PDF]', e); }
  if (!JsPDF){
    toast('Bibliothèque PDF indisponible.', 'err');
    return;
  }
  showLoader('Préparation du tableau de bord PDF...');
  const wasPage = STATE.page;
  const needRestore = wasPage !== 'dashboard';

  const buildAndSave = function(){
    try {
      const doc = new JsPDF('p', 'mm', 'a4');
      let y = pdfHeader(doc, 'Tableau de bord');
      const k = metrics(filtered());
      doc.setFontSize(11);
      doc.text('Indicateurs clés', 14, y); y += 5;
      doc.autoTable({
        startY: y, head: [['Indicateur', 'Valeur']],
        body: [
          ['Tickets totaux', fmtNum(k.total)],['Terminés', fmtNum(k.termines)],
          ['En cours', fmtNum(k.enCours)],['En attente', fmtNum(k.attente)],
          ['En retard', fmtNum(k.retards)],
          ["Taux d'achèvement", k.tauxAch == null ? '—' : fmtPct(k.tauxAch)],
          ['Durée moyenne', k.dureeMoy == null ? '—' : fmtNum(k.dureeMoy, 1) + ' j']
        ],
        styles: { fontSize: 9 }, headStyles: { fillColor: [227, 0, 15] }
      });
      y = doc.lastAutoTable.finalY + 8;

      doc.setFontSize(11);
      doc.text('Graphiques', 14, y); y += 6;
      
      // -- Nouvel ordre d'affichage dans le PDF --
      y = addChartRow(doc, y, [
        { id: 'chMap', title: 'Carte des interventions par ville' },
        { id: 'chStatut', title: 'Répartition par statut' }
      ]);
      y = addChartRow(doc, y, [
        { id: 'chHebdo', title: 'Évolution hebdomadaire' },
        { id: 'chType', title: 'Nature de demande' }
      ]);
      y = addChartRow(doc, y, [
        { id: 'chEquipe', title: 'Par service technique' },
        { id: 'chClient', title: 'Top clients' }
      ]);
      y = addChartRow(doc, y, [
        { id: 'chPrioriteGlobal', title: 'Répartition par priorité' },
        { id: 'chMarqueGlobal', title: 'Répartition par marque' }
      ]);
      y = addChartRow(doc, y, [
        { id: 'chMensuel', title: 'Évolution mensuelle des tickets' },
        { id: 'chTermVsCours', title: 'Terminés vs En cours' }
      ]);

      const groups = groupRows(filtered(), r => r.equipe);
      if (groups.length){
        if (y + 40 > 283){ doc.addPage(); y = 14; }
        doc.setFontSize(11); doc.text('Répartition par service', 14, y); y += 4;
        doc.autoTable({
          startY: y, head: [['Service', 'Total', 'Terminés', 'Taux', 'Retards']],
          body: groups.map(function(g){
            const m = metrics(g.rows);
            return [g.label, m.total, m.termines, m.tauxAch == null ? '—' : fmtPct(m.tauxAch), m.retards];
          }),
          styles: { fontSize: 8 }, headStyles: { fillColor: [227, 0, 15] }
        });
      }
      doc.save('dashboard_' + toISO(new Date()) + '.pdf');
      console.log('[PDF] Dashboard généré.');
    } catch(err){
      console.error('[PDF] Erreur génération :', err);
      toast('Erreur génération PDF : ' + (err.message || 'inconnue'), 'err');
    } finally {
	hideLoader();
      if (needRestore) showPage(wasPage);
    }
  };

  const prepareCharts = function(){
    Object.values(STATE.charts || {}).forEach(function(c){
      try {
        if (typeof c.stop === 'function') c.stop();
        c.options.animation = false;
        c.update('none');
      } catch(e){}
    });
  };

    const captureMapThenBuild = function(){
    const mapEl = document.getElementById('chMap');
    if (typeof html2canvas === 'undefined' || !mapEl) {
      buildAndSave();
      return;
    }
    
    // On demande à html2canvas de prendre une photo de la carte
    html2canvas(mapEl, { useCORS: true, allowTaint: true, backgroundColor: '#ffffff' }).then(function(canvas) {
      window._mapImage = canvas.toDataURL('image/png');
      window._mapImageW = canvas.width;
      window._mapImageH = canvas.height;
      buildAndSave();
    }).catch(function(err) {
      console.warn('[MAP] Capture html2canvas échouée', err);
      window._mapImage = null;
      buildAndSave();
    });
  };

  if (needRestore){
    showPage('dashboard');
    setTimeout(function(){
      prepareCharts();
      requestAnimationFrame(captureMapThenBuild);
    }, 300);
  } else {
    prepareCharts();
    requestAnimationFrame(captureMapThenBuild);
  }
}
function exportPDFProductivite(){
  if (!STATE.records.length){ toast('Aucune donnée.', 'err'); return; }
  const JsPDF = ensureJsPDF(); if (!JsPDF) return;
  const doc = new JsPDF('p', 'mm', 'a4');
  const y = pdfHeader(doc, 'Productivité par service');
  const groups = groupRows(filtered(), r => r.equipe);
  doc.autoTable({
    startY: y, head: [['Service', 'Total', 'Terminés', 'En cours', 'En retard', 'Taux', 'Durée moy.']],
    body: groups.map(g => { const m = metrics(g.rows); return [g.label, m.total, m.termines, m.enCours, m.retards, m.tauxAch == null ? '—' : fmtPct(m.tauxAch), m.dureeMoy == null ? '—' : fmtNum(m.dureeMoy, 1) + ' j']; }),
    styles: { fontSize: 8 }, headStyles: { fillColor: [227, 0, 15] }
  });
  doc.save('productivite_' + toISO(new Date()) + '.pdf');
}
function exportPDFRetards(){
  if (!STATE.records.length){ toast('Aucune donnée.', 'err'); return; }
  const JsPDF = ensureJsPDF(); if (!JsPDF) return;
  const doc = new JsPDF('p', 'mm', 'a4');
  const y = pdfHeader(doc, 'Suivi des retards');
  const retards = filtered().filter(r => r.enRetard).sort((a, b) => (b.joursRetard || 0) - (a.joursRetard || 0));
  doc.autoTable({
    startY: y, head: [['ID', 'Client', 'Service', 'Statut', 'Échéance', 'Retard (j)']],
    body: retards.map(r => [r.id || '—', r.client || '—', r.equipe || '—', r.statutLabel, fmtDate(r.datePrevue), r.joursRetard || 0]),
    styles: { fontSize: 8 }, headStyles: { fillColor: [227, 0, 15] }
  });
  doc.save('retards_' + toISO(new Date()) + '.pdf');
}
function exportPDFClients(){
  if (!STATE.records.length){ toast('Aucune donnée.', 'err'); return; }
  const JsPDF = ensureJsPDF(); if (!JsPDF) return;
  const doc = new JsPDF('p', 'mm', 'a4');
  const y = pdfHeader(doc, 'Activité par client');
  const groups = groupRows(filtered(), r => r.client);
  doc.autoTable({
    startY: y, head: [['Client', 'Total', 'Terminés', 'En retard', 'Taux']],
    body: groups.map(g => { const m = metrics(g.rows); return [g.label, m.total, m.termines, m.retards, m.tauxAch == null ? '—' : fmtPct(m.tauxAch)]; }),
    styles: { fontSize: 8 }, headStyles: { fillColor: [227, 0, 15] }
  });
  doc.save('clients_' + toISO(new Date()) + '.pdf');
}
function exportPDFAnalyse(){
  if (!STATE.records.length){ toast('Aucune donnée.', 'err'); return; }
  const JsPDF = ensureJsPDF(); if (!JsPDF) return;
  const doc = new JsPDF('p', 'mm', 'a4');
  let y = pdfHeader(doc, 'Synthèse analytique');
  const k = metrics(filtered());
  doc.setFontSize(10);
  [
    `Tickets totaux : ${fmtNum(k.total)}`,
    `Terminés : ${fmtNum(k.termines)} (${k.tauxAch == null ? '—' : fmtPct(k.tauxAch)})`,
    `En cours : ${fmtNum(k.enCours)}`, `En attente : ${fmtNum(k.attente)}`, `En retard : ${fmtNum(k.retards)}`,
    `Durée moyenne : ${k.dureeMoy == null ? '—' : fmtNum(k.dureeMoy, 1) + ' j'}`,
    `Services : ${fmtNum(k.services)}`, `Clients : ${fmtNum(k.clients)}`, `Projets : ${fmtNum(k.projets)}`,
    ``,
    k.tauxAch != null && k.tauxAch < SETTINGS.objectifAchevement
      ? `⚠ Taux d'achèvement inférieur à l'objectif (${SETTINGS.objectifAchevement} %)`
      : `✓ Objectif de taux d'achèvement respecté`,
    k.retards > 0 ? `⚠ ${k.retards} tickets en retard à traiter en priorité` : ``,
    k.attente > 0 ? `⚠ ${k.attente} tickets en attente` : ``
  ].filter(Boolean).forEach(l => { doc.text(l, 14, y); y += 6; });
  doc.save('synthese_' + toISO(new Date()) + '.pdf');
}
