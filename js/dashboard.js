
/* ============================================================================
   Drag & Drop pour le tableau de bord
   ========================================================================== */
let sortableInstance = null;
let isEditMode = false;

// Restaurer l'état au chargement
document.addEventListener('DOMContentLoaded', function() {
  if (localStorage.getItem('ti_dash_3d') === 'true') {
    document.body.classList.add('dash-3d-active');
    const btn = document.getElementById('btnToggle3D');
    if (btn) { 
      btn.style.background = 'var(--blue)'; 
      btn.style.color = '#fff'; 
      btn.innerHTML = '📐 Désactiver la 3D'; 
    }
  }
});

window.toggleDashEditMode = function() {
  const btn = document.getElementById('btnEditLayout');
  const container = document.getElementById('dashWidgetsContainer');
  if (!container) return;
  
  isEditMode = !isEditMode;

  if (isEditMode) {
    if (btn) { btn.innerHTML = '✅ Terminer l\'édition'; btn.style.background = 'var(--blue)'; btn.style.color = '#fff'; }
    
    container.querySelectorAll('.card').forEach(card => {
      card.style.outline = '2px dashed var(--blue)';
      card.style.position = 'relative'; 
      
      if (!card.querySelector('.del-widget-btn')) {
        const delBtn = document.createElement('div');
        delBtn.className = 'del-widget-btn';
        delBtn.innerHTML = '✖';
        delBtn.title = 'Masquer ce graphique';
        delBtn.style.cssText = 'position:absolute;top:8px;right:8px;background:var(--red);color:#fff;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:12px;z-index:10;box-shadow:0 2px 4px rgba(0,0,0,0.2);';
        delBtn.onclick = (e) => {
          e.stopPropagation();
          card.style.display = 'none';
          const id = card.dataset.dashId;
          if (!SETTINGS.hiddenDashWidgets) SETTINGS.hiddenDashWidgets = [];
          if (!SETTINGS.hiddenDashWidgets.includes(id)) SETTINGS.hiddenDashWidgets.push(id);
          saveJSON('ti_settings', SETTINGS);
          updateRestoreButton();
        };
        card.appendChild(delBtn);
      }
    });

    let restoreBtn = document.getElementById('btnRestoreWidgets');
    if (!restoreBtn) {
      restoreBtn = document.createElement('button');
      restoreBtn.id = 'btnRestoreWidgets';
      restoreBtn.className = 'btn sm';
      restoreBtn.style.cssText = 'margin-bottom: 14px; background: var(--green); display: none;';
      restoreBtn.innerHTML = '➕ Restaurer les graphiques masqués';
      restoreBtn.onclick = () => {
        SETTINGS.hiddenDashWidgets = [];
        saveJSON('ti_settings', SETTINGS);
        container.querySelectorAll('.card').forEach(c => c.style.display = '');
        updateRestoreButton();
      };
      container.parentNode.insertBefore(restoreBtn, container);
    }
    updateRestoreButton();

    if (typeof Sortable !== 'undefined') {
      sortableInstance = new Sortable(container, {
        animation: 200,
        filter: 'canvas, button, input, select, a, .del-widget-btn',
        onEnd: function() {
          const newOrder = Array.from(container.querySelectorAll('.card')).map(el => el.dataset.dashId);
          SETTINGS.dashLayout.dashboard = ['kpiDashboard', ...newOrder];
          saveJSON('ti_settings', SETTINGS);
          
          if (typeof _mapInstance !== 'undefined' && _mapInstance) {
            setTimeout(() => { _mapInstance.invalidateSize(); }, 300);
          }
          Object.values(STATE.charts || {}).forEach(c => { try { c.resize(); } catch(e){} });
        }
      });
    }
  } else {
    if (btn) { btn.innerHTML = '✏️ Personnaliser l\'affichage'; btn.style.background = ''; btn.style.color = ''; }
    
    container.querySelectorAll('.card').forEach(card => {
      card.style.outline = '';
      const delBtn = card.querySelector('.del-widget-btn');
      if (delBtn) delBtn.remove();
    });
    
    const restoreBtn = document.getElementById('btnRestoreWidgets');
    if (restoreBtn) restoreBtn.style.display = 'none';

    if (sortableInstance) { sortableInstance.destroy(); sortableInstance = null; }
  }
};

function updateRestoreButton() {
  const restoreBtn = document.getElementById('btnRestoreWidgets');
  if (!restoreBtn) return;
  const hiddenCount = SETTINGS.hiddenDashWidgets ? SETTINGS.hiddenDashWidgets.length : 0;
  if (hiddenCount > 0) {
    restoreBtn.style.display = 'inline-block';
    restoreBtn.innerHTML = `➕ Restaurer les graphiques masqués (${hiddenCount})`;
  } else {
    restoreBtn.style.display = 'none';
  }
}

function renderDashboard(){
  const rows = filtered();
  const k = metrics(rows);
  const box = $('#kpiDashboard');
  
  if (!STATE.records.length){
    box.innerHTML = kpiCard('Tickets totaux','NA','Importez un fichier Excel');
    ['chStatut','chMensuel','chHebdo','chType','chEquipe','chClient','chTermVsCours','chPrioriteGlobal','chMarqueGlobal'].forEach(destroyChart);
    return;
  }
  
    box.innerHTML = [
    kpiCard('Tickets totaux', fmtNum(k.total), 'Sur la période filtrée'),
    kpiCard('Tickets terminés', fmtNum(k.termines), k.tauxAch == null ? '' : fmtPct(k.tauxAch) + " d'achèvement", 'green'),
    kpiCard('Tickets en cours', fmtNum(k.enCours), 'En cours de traitement', ''),
    kpiCard('Tickets en attente', fmtNum(k.attente), 'Non pris en charge / planifiés', 'amber'),
    kpiCard('Nouveaux tickets', fmtNum(k.nouveaux), 'Vient d\'être créé', 'grey'),
    kpiCard('Tickets en retard', fmtNum(k.retards), 'Échéance dépassée', 'red'),
    kpiCard("Taux d'achèvement", k.tauxAch == null ? 'NA' : fmtPct(k.tauxAch), `${fmtNum(k.actifs)} tickets actifs`, 'green'),
    kpiCard('Réalisation dans les délais', k.tauxDelais == null ? 'NA' : fmtPct(k.tauxDelais), `${fmtNum(k.avecDelai)} tickets avec échéance`, ''),
    kpiCard('Durée moyenne de traitement', k.dureeMoy == null ? 'NA' : fmtNum(k.dureeMoy, 1) + ' j', `${fmtNum(k.nDuree)} tickets mesurés`, ''),
    kpiCard('Clients concernés', fmtNum(k.clients), `${fmtNum(k.projets)} projets`)
  ].join('');
  
  // 1. Statut (Basé sur le vrai statut pour correspondre aux KPIs)
  const statGroups = groupRows(rows, r => r.statutLabel || 'Non renseigné');
  drawChart('chStatut', {
    type: 'doughnut',
    data: { labels: statGroups.map(g => g.label),
      datasets: [{ data: statGroups.map(g => g.count),
        backgroundColor: statGroups.map((g,i) => STATUT_COLORS[g.label] || PALETTE[i % PALETTE.length]),
        borderWidth: 2, borderColor: '#fff' }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '58%',
      plugins: { legend: { position: 'right', labels: { boxWidth: 12, padding: 12 } },
        tooltip: { callbacks: { label: c => `${c.label} : ${c.raw} (${fmtPct(c.raw / Math.max(rows.length,1) * 100)})` } } },
      onClick: drilldownClick(statGroups, 'Statut') }
  });

  // 2. Mensuel
  const byMonth = new Map();
  rows.forEach(r => { if (r.mois){ if (!byMonth.has(r.mois)) byMonth.set(r.mois, []); byMonth.get(r.mois).push(r); } });
  const monthKeys = [...byMonth.keys()].sort();
  const monthGroups = monthKeys.map(m => ({ label: monthLabel(m), rows: byMonth.get(m), count: byMonth.get(m).length }));
  drawChart('chMensuel', {
    type: 'line',
    data: { labels: monthGroups.map(g => g.label),
      datasets: [{ label: 'Tickets', data: monthGroups.map(g => g.count),
        borderColor: '#2196F3', backgroundColor: 'rgba(33,150,243,.12)',
        fill: true, tension: .35, pointRadius: 3, pointBackgroundColor: '#1976D2', borderWidth: 2 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(monthGroups, 'Mois') })
  });

  // 3. Hebdo
  const byWeek = new Map();
  rows.forEach(r => { if (r.semaine){ if (!byWeek.has(r.semaine)) byWeek.set(r.semaine, []); byWeek.get(r.semaine).push(r); } });
  const weekKeys = [...byWeek.keys()].sort().slice(-16);
  const parseISOLocal = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
  const weekGroups = weekKeys.map(w => ({ label: fmtDateShort(parseISOLocal(w)), rows: byWeek.get(w), count: byWeek.get(w).length }));
  drawChart('chHebdo', {
    type: 'bar',
    data: { labels: weekGroups.map(g => g.label), datasets: [{ data: weekGroups.map(g => g.count), backgroundColor: '#4CAF50', borderRadius: 4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(weekGroups, 'Semaine du') })
  });

  // 4. Type
  const typeGroups = groupRows(rows, r => r.typeIntervention, 10);
  drawChart('chType', {
    type: 'bar',
    data: { labels: typeGroups.map(g => g.label), datasets: [{ data: typeGroups.map(g => g.count), backgroundColor: '#FF9800', borderRadius: 4 }] },
    options: Object.assign(baseOptions(), { indexAxis: 'y',
      scales: { x: { beginAtZero: true, grid: { color: '#f5ecec' }, ticks: { precision: 0 } }, y: { grid: { display: false } } },
      onClick: drilldownClick(typeGroups, "Nature de demande") })
  });

  // 5. Equipe
  const eqGroups = groupRows(rows, r => r.equipe, 10);
  drawChart('chEquipe', {
    type: 'bar',
    data: { labels: eqGroups.map(g => g.label), datasets: [{ data: eqGroups.map(g => g.count), backgroundColor: '#9C27B0', borderRadius: 4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(eqGroups, 'Service') })
  });

  // 6. Client
  const cliGroups = groupRows(rows, r => r.client, 10);
  drawChart('chClient', {
    type: 'bar',
    data: { labels: cliGroups.map(g => g.label), datasets: [{ data: cliGroups.map(g => g.count), backgroundColor: '#00BCD4', borderRadius: 4 }] },
    options: Object.assign(baseOptions(), { indexAxis: 'y',
      scales: { x: { beginAtZero: true, grid: { color: '#f5ecec' }, ticks: { precision: 0 } }, y: { grid: { display: false } } },
      onClick: drilldownClick(cliGroups, 'Client') })
  });

  // 7. Priorité
  const prioGroups = groupRows(rows, r => r.priorite, 8);
  drawChart('chPrioriteGlobal', {
    type: 'doughnut',
    data: { labels: prioGroups.map(g => g.label),
      datasets: [{ data: prioGroups.map(g => g.count),
        backgroundColor: prioGroups.map(g => priorityColor(g.label)),
        borderWidth: 2, borderColor: '#fff' }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '55%',
      plugins: { legend: { position: 'right', labels: { boxWidth: 11, padding: 10, font: { size: 10.5 } } } },
      onClick: drilldownClick(prioGroups, 'Priorité') }
  });

  // 8. Marque
  const marqueGroups = groupRows(rows, r => r.marque, 8);
  drawChart('chMarqueGlobal', {
    type: 'bar',
    data: { labels: marqueGroups.map(g => g.label), datasets: [{ data: marqueGroups.map(g => g.count), backgroundColor: '#FF5722', borderRadius: 4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(marqueGroups, 'Marque') })
  });

  // 9. Term vs Cours
  drawChart('chTermVsCours', {
    type: 'bar',
    data: { labels: monthKeys.map(monthLabel),
      datasets: [
        { label:'Terminés', data: monthKeys.map(m => byMonth.get(m).filter(r => r.statut === 'TERMINE').length), backgroundColor:'#4CAF50', borderRadius:4 },
        { label:'En cours', data: monthKeys.map(m => byMonth.get(m).filter(r => r.statut === 'EN_COURS').length), backgroundColor:'#2196F3', borderRadius:4 },
        { label:'En attente', data: monthKeys.map(m => byMonth.get(m).filter(r => r.statut === 'ATTENTE').length), backgroundColor:'#FF9800', borderRadius:4 }
      ] },
    options: { responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ position:'bottom', labels:{ boxWidth:12, padding:14 } }, tooltip:{ padding:10, cornerRadius:8 } },
      scales:{ x:{ stacked:false, grid:{display:false} }, y:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ precision:0 } } } }
  });

  // --- SYNTHÈSES EXPLICATIVES ---
  const setSum = (id, html) => { const el = document.getElementById(id); if(el) el.innerHTML = html; };
  
    // Statut
  if (statGroups.length > 0) {
    const topStat = statGroups[0];
    const pct = Math.round(topStat.count / rows.length * 100);
    setSum('sumStatut', `Le statut dominant est <b>${escapeHtml(topStat.label)}</b> (${pct}% du total). ${k.retards > 0 ? `⚠️ Attention : <b>${k.retards}</b> tickets cumulent un retard (tous statuts actifs confondus).` : 'Aucun retard signalé.'}`);
  } else { setSum('sumStatut', 'Aucune donnée.'); }

  // Mensuel
  if (monthGroups.length > 0) {
    const topMonth = [...monthGroups].sort((a,b) => b.count - a.count)[0];
    setSum('sumMensuel', `Le pic d'activité a été enregistré en <b>${escapeHtml(topMonth.label)}</b> avec ${topMonth.count} tickets.`);
  } else { setSum('sumMensuel', 'Aucune donnée.'); }

  // Term vs Cours
  setSum('sumTermVsCours', `Sur les mois affichés, on dénombre <b>${k.termines}</b> tickets terminés contre <b>${k.enCours + k.attente}</b> tickets encore actifs (en cours ou en attente).`);

  // Hebdo
  if (weekGroups.length > 0) {
    const topWeek = [...weekGroups].sort((a,b) => b.count - a.count)[0];
    setSum('sumHebdo', `La semaine la plus chargée est celle du <b>${escapeHtml(topWeek.label)}</b> avec ${topWeek.count} interventions.`);
  } else { setSum('sumHebdo', 'Aucune donnée.'); }

  // Type
  if (typeGroups.length > 0) {
    const topType = typeGroups[0];
    setSum('sumType', `La nature de demande la plus fréquente est <b>${escapeHtml(topType.label)}</b>, représentant ${Math.round(topType.count/rows.length*100)}% du volume total.`);
  } else { setSum('sumType', 'Aucune donnée.'); }

  // Equipe
  if (eqGroups.length > 0) {
    const topEq = eqGroups[0];
    setSum('sumEquipe', `Le service <b>${escapeHtml(topEq.label)}</b> traite le plus grand volume d'interventions (${topEq.count} tickets).`);
  } else { setSum('sumEquipe', 'Aucune donnée.'); }

  // Client
  if (cliGroups.length > 0) {
    const topCli = cliGroups[0];
    setSum('sumClient', `Le client principal est <b>${escapeHtml(topCli.label)}</b> avec ${topCli.count} tickets enregistrés sur la période.`);
  } else { setSum('sumClient', 'Aucune donnée.'); }

  // Priorité
  if (prioGroups.length > 0) {
    const topPrio = prioGroups[0];
    setSum('sumPriorite', `La priorité dominante est <b>${escapeHtml(topPrio.label)}</b> (${Math.round(topPrio.count/rows.length*100)}% des demandes).`);
  } else { setSum('sumPriorite', 'Aucune donnée.'); }

  // Marque
  if (marqueGroups.length > 0) {
    const topMarque = marqueGroups[0];
    setSum('sumMarque', `La marque la plus concernée par les interventions est <b>${escapeHtml(topMarque.label)}</b> (${topMarque.count} tickets).`);
  } else { setSum('sumMarque', 'Aucune donnée.'); }

  // Carte
  setSum('sumMap', `Les interventions sont réparties sur <b>${new Set(rows.map(r=>r.localisation).filter(Boolean)).size}</b> villes distinctes. Cliquez sur une épingle pour voir le détail local.`);
  setTimeout(function(){ try { renderDashboardMap(rows); } catch(e){ console.warn('[MAP]', e); } }, 120);
}
