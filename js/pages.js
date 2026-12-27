
function renderDiagnostics(){
  const rows = filteredDiag();
  const k = metricsDiag(rows);
  const box = $('#kpiDiag');
  if (!STATE.diagRecords.length){
    box.innerHTML = kpiCard('Diagnostics totaux','NA','Importez le fichier Diagnostic (onglet Import)');
    ['chDiagGarantie','chDiagMarque','chDiagProduit','chDiagTech','chDiagEvol'].forEach(destroyChart);
    $('#tblDiag').innerHTML = emptyStateHTML('Aucune donnée', 'Rendez-vous dans Importation > Diagnostics SAV pour charger le fichier.');
    const h = $('#tblDiagHint'); if (h) h.textContent = '';
    return;
  }
  box.innerHTML = [
    kpiCard('Diagnostics totaux', fmtNum(k.total), 'Sur la période filtrée'),
    kpiCard('En Garantie', fmtNum(k.enGarantie), k.tauxGarantie == null ? '' : `${fmtPct(k.tauxGarantie)} des cas`, 'green'),
    kpiCard('Hors Garantie', fmtNum(k.horsGarantie), 'Facturables', 'amber'),
    kpiCard('Techniciens actifs', fmtNum(k.techniciens), 'Distincts'),
    kpiCard('Produits concernés', fmtNum(k.produits), 'Références distinctes'),
    kpiCard('Marques', fmtNum(k.marques), ''),
    kpiCard('Sociétés', fmtNum(k.societes), 'Clients SAV'),
    kpiCard('Durée moyenne', k.dureeMoy == null ? 'NA' : fmtNum(k.dureeMoy, 1) + ' j', `${fmtNum(k.nDuree)} tickets traités`, '')
  ].join('');
  const gGroups = groupRows(rows, r => r.statutGarantie || 'Non renseigné');
  drawChart('chDiagGarantie', {
    type: 'doughnut',
    data: { labels: gGroups.map(g => g.label),
      datasets: [{ data: gGroups.map(g => g.count),
        backgroundColor: gGroups.map(g => /(hors|non|no)/i.test(g.label) ? '#FF9800' : '#4CAF50'),
        borderWidth: 2, borderColor: '#fff' }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '55%',
      plugins: { legend: { position: 'right', labels: { boxWidth: 11, padding: 10 } } },
      onClick: drilldownClickDiag(gGroups, 'Garantie') }
  });
  const mGroups = groupRows(rows, r => r.marque, 8);
  drawChart('chDiagMarque', {
    type: 'bar',
    data: { labels: mGroups.map(g => g.label), datasets: [{ data: mGroups.map(g => g.count), backgroundColor: '#2196F3', borderRadius: 4 }] },
    options: Object.assign(baseOptions(), { indexAxis: 'y',
      scales: { x: { beginAtZero: true, grid: { color: '#f5ecec' }, ticks: { precision: 0 } }, y: { grid: { display: false } } },
      onClick: drilldownClickDiag(mGroups, 'Marque') })
  });
  const pGroups = groupRows(rows, r => r.produit, 8);
  drawChart('chDiagProduit', {
    type: 'bar',
    data: { labels: pGroups.map(g => g.label), datasets: [{ data: pGroups.map(g => g.count), backgroundColor: '#9C27B0', borderRadius: 4 }] },
    options: Object.assign(baseOptions(), { indexAxis: 'y',
      scales: { x: { beginAtZero: true, grid: { color: '#f5ecec' }, ticks: { precision: 0 } }, y: { grid: { display: false } } },
      onClick: drilldownClickDiag(pGroups, 'Produit') })
  });
  const techGroups = groupRows(rows, r => r.technicien, 12);
  drawChart('chDiagTech', {
    type: 'bar',
    data: { labels: techGroups.map(g => g.label), datasets: [{ data: techGroups.map(g => g.count), backgroundColor: '#FF5722', borderRadius: 4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClickDiag(techGroups, 'Technicien') })
  });
  const mMap = new Map();
  rows.forEach(r => { if (r.mois){ if (!mMap.has(r.mois)) mMap.set(r.mois, []); mMap.get(r.mois).push(r); } });
  const monthKeys = [...mMap.keys()].sort();
  const monthGroups = monthKeys.map(m => ({ label: monthLabel(m), rows: mMap.get(m), count: mMap.get(m).length }));
  drawChart('chDiagEvol', {
    type: 'line',
    data: { labels: monthGroups.map(g => g.label),
      datasets: [{ label: 'Diagnostics', data: monthGroups.map(g => g.count),
        borderColor: '#E3000F', backgroundColor: 'rgba(227,0,15,.12)', fill: true, tension: .35, borderWidth: 2, pointRadius: 3 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClickDiag(monthGroups, 'Mois') })
  });
    setChartSummary('chDiagGarantie', `Taux de garantie : <b>${k.tauxGarantie != null ? fmtPct(k.tauxGarantie) : '—'}</b> des diagnostics.`);
  setChartSummary('chDiagMarque', `Marque la plus diagnostiquée : <b>${escapeHtml(mGroups[0].label)}</b>.`);
  setChartSummary('chDiagProduit', `Produit le plus fréquent : <b>${escapeHtml(pGroups[0].label)}</b>.`);
  setChartSummary('chDiagTech', `Technicien le plus sollicité : <b>${escapeHtml(techGroups[0].label)}</b> (${techGroups[0].count} diagnostics).`);
  setChartSummary('chDiagEvol', `Évolution du volume de diagnostics par mois.`);
  const visible = getVisibleFieldsDiag();
  const cols = visible.length ? visible : [FIELDS_DIAG.find(f => f.key === 'id')];
  const fullRows = rows.length;
  const shown = Math.min(300, fullRows);
    if (!rows.length){
    ['chDiagGarantie','chDiagMarque','chDiagProduit','chDiagTech','chDiagEvol'].forEach(destroyChart);
    $('#tblDiag').innerHTML = emptyStateHTML('Aucun diagnostic sur la période', '');
    const h = $('#tblDiagHint'); if (h) h.textContent = '';
    return;
  }
  const head = `<tr>${cols.map(f => `<th>${escapeHtml(f.label)}</th>`).join('')}</tr>`;
  const body = rows.slice(0, shown).map(r => `<tr>${cols.map(f => {
    const raw = r[f.key];
    if (f.key === 'statutGarantie'){
      const cls = /(hors|non|no)/i.test(raw || '') ? 'warn' : 'ok';
      return `<td><span class="tag ${cls}">${escapeHtml(raw || '—')}</span></td>`;
    }
    if (f.key === 'probleme' || f.key === 'diagnostic' || f.key === 'action'){
      return `<td><div class="cell-desc" title="${escapeAttr(raw || '')}">${escapeHtml(truncate(raw || '—', 60))}</div></td>`;
    }
    return `<td>${escapeHtml(fieldValue(r, f) || '—')}</td>`;
  }).join('')}</tr>`).join('');
  $('#tblDiag').innerHTML = `<table class="data"><thead>${head}</thead><tbody>${body}</tbody></table>`;
  const h = $('#tblDiagHint');
  if (h) h.textContent = shown < fullRows
    ? `Affichage de ${shown} lignes sur ${fullRows} — cliquez sur un graphique pour le détail complet`
    : `${fullRows} ligne(s)`;
}

function renderEquipes(){
  const rows = filtered();
  const k = metrics(rows);
  $('#kpiEquipes').innerHTML = [
    kpiCard('Services techniques', fmtNum(new Set(rows.map(r => r.equipe).filter(Boolean)).size), 'Sur la période'),
    kpiCard('Tickets terminés', fmtNum(k.termines), 'Tous statuts confondus', 'green'),
    kpiCard('Tickets en cours', fmtNum(k.enCours), '', ''),
    kpiCard('Tickets en retard', fmtNum(k.retards), '', 'red'),
    kpiCard('Durée moyenne', k.dureeMoy == null ? 'NA' : fmtNum(k.dureeMoy, 1) + ' j', '', '')
  ].join('');
  
  const groups = groupRows(rows, r => r.equipe);
  if (!groups.length){
    ['chEquipeVol','chEquipeTaux'].forEach(destroyChart);
    $('#tblEquipes').innerHTML = emptyStateHTML('Aucune donnée', 'Importez un fichier Excel.');
    return;
  }
  
  drawChart('chEquipeVol', {
    type:'bar',
    data:{ labels: groups.map(g => g.label), datasets:[{ data: groups.map(g => g.count), backgroundColor:'#2196F3', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(groups, 'Service') })
  });
  
  const rates = groups.map(g => ({ label: g.label, rows: g.rows, value: metrics(g.rows).tauxAch }));
  drawChart('chEquipeTaux', {
    type:'bar',
    data:{ labels: rates.map(r => r.label), datasets:[{ data: rates.map(r => r.value == null ? 0 : +r.value.toFixed(1)), backgroundColor:'#4CAF50', borderRadius:4 }] },
    options: Object.assign(baseOptions(), {
      scales:{ x:{ grid:{display:false} }, y:{ beginAtZero:true, max:100, grid:{ color:'#f5ecec' }, ticks:{ callback:v => v + ' %' } } },
      plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label: c => fmtPct(c.raw) } } },
      onClick: drilldownClick(rates, 'Service')
    })
  });

  // Synthèses
  const bestRate = rates.filter(r => r.value != null).sort((a,b) => b.value - a.value)[0];
  setChartSummary('chEquipeVol', `Le service <b>${escapeHtml(groups[0].label)}</b> concentre le plus grand volume avec ${groups[0].count} tickets.`);
  if (bestRate) setChartSummary('chEquipeTaux', `Le service <b>${escapeHtml(bestRate.label)}</b> affiche le meilleur taux d'achèvement (${fmtPct(bestRate.value)}).`);

  const body = groups.map(g => {
    const m = metrics(g.rows);
    return `<tr>
      <td>${escapeHtml(g.label)}</td>
      <td class="num">${fmtNum(m.total)}</td>
      <td class="num">${fmtNum(m.termines)}</td>
      <td class="num">${fmtNum(m.enCours)}</td>
      <td class="num">${fmtNum(m.attente)}</td>
      <td class="num">${fmtNum(m.retards)}</td>
      <td class="num">${m.tauxAch == null ? '—' : fmtPct(m.tauxAch)}</td>
      <td class="num">${m.dureeMoy == null ? '—' : fmtNum(m.dureeMoy, 1) + ' j'}</td>
    </tr>`;
  }).join('');
  
  $('#tblEquipes').innerHTML = `<table class="data"><thead><tr>
    <th>Service</th><th class="num">Total</th><th class="num">Terminés</th>
    <th class="num">En cours</th><th class="num">En attente</th><th class="num">En retard</th>
    <th class="num">Taux</th><th class="num">Durée moy.</th>
  </tr></thead><tbody>${body}</tbody></table>`;
}

function renderProductivite(){
  const rows = filtered();
  const k = metrics(rows);
  $('#kpiProd').innerHTML = [
    kpiCard('Tickets actifs', fmtNum(k.actifs), 'Hors tickets annulés'),
    kpiCard('Terminés', fmtNum(k.termines), k.tauxAch == null ? '' : fmtPct(k.tauxAch), 'green'),
    kpiCard('En retard', fmtNum(k.retards), '', 'red'),
    kpiCard('Durée moyenne', k.dureeMoy == null ? 'NA' : fmtNum(k.dureeMoy, 1) + ' j', `${fmtNum(k.nDuree)} mesurés`, ''),
    kpiCard('Objectif', SETTINGS.objectifAchevement + ' %', "Taux d'achèvement cible", 'amber')
  ].join('');
  
  const groups = groupRows(rows, r => r.equipe);
  if (!groups.length){
    ['chProdClassement','chProdTaux','chProdEvolution','chProdCharge'].forEach(destroyChart);
    $('#tblProd').innerHTML = emptyStateHTML('Aucune donnée', 'Importez un fichier Excel.');
    $('#prodAlerts').innerHTML = '—';
    return;
  }
  
  drawChart('chProdClassement', {
    type:'bar',
    data:{ labels: groups.map(g => g.label), datasets:[{ data: groups.map(g => g.count), backgroundColor:'#E3000F', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { indexAxis:'y',
      scales:{ x:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ precision:0 } }, y:{ grid:{display:false} } },
      onClick: drilldownClick(groups, 'Service') })
  });
  
  const rates = groups.map(g => ({ label: g.label, rows: g.rows, value: metrics(g.rows).tauxAch }));
  drawChart('chProdTaux', {
    type:'bar',
    data:{ labels: rates.map(r => r.label), datasets:[{ data: rates.map(r => r.value == null ? 0 : +r.value.toFixed(1)), backgroundColor:'#4CAF50', borderRadius:4 }] },
    options: Object.assign(baseOptions(), {
      scales:{ x:{ grid:{display:false} }, y:{ beginAtZero:true, max:100, grid:{ color:'#f5ecec' }, ticks:{ callback:v => v + ' %' } } },
      plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label: c => fmtPct(c.raw) } } },
      onClick: drilldownClick(rates, 'Service')
    })
  });
  
  const months = new Map();
  rows.forEach(r => { if (r.mois && r.statut === 'TERMINE'){ months.set(r.mois, (months.get(r.mois) || 0) + 1); } });
  const mk = [...months.keys()].sort();
  const mGroups = mk.map(m => ({ label: monthLabel(m), count: months.get(m) }));
  drawChart('chProdEvolution', {
    type:'line',
    data:{ labels: mGroups.map(g => g.label), datasets:[{ data: mGroups.map(g => g.count), borderColor:'#4CAF50', backgroundColor:'rgba(76,175,80,.12)', fill:true, tension:.35, borderWidth:2, pointRadius:3 }] },
    options: baseOptions()
  });
  
  drawChart('chProdCharge', {
    type:'doughnut',
    data:{ labels: groups.map(g => g.label), datasets:[{ data: groups.map(g => g.count),
      backgroundColor: groups.map((_,i) => PALETTE[i % PALETTE.length]), borderWidth:2, borderColor:'#fff' }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'55%',
      plugins:{ legend:{ position:'right', labels:{ boxWidth:11, padding:10, font:{ size:10.5 } } } } }
  });

  // Synthèses
  const bestRate = rates.filter(r => r.value != null).sort((a,b) => b.value - a.value)[0];
  setChartSummary('chProdClassement', `Le service <b>${escapeHtml(groups[0].label)}</b> est le plus productif en volume.`);
  if (bestRate) setChartSummary('chProdTaux', `Meilleur taux d'achèvement : <b>${escapeHtml(bestRate.label)}</b> (${fmtPct(bestRate.value)}).`);
  setChartSummary('chProdEvolution', `Évolution des tickets clôturés sur les derniers mois.`);
  setChartSummary('chProdCharge', `Répartition globale de la charge de travail entre les services.`);

  $('#tblProd').innerHTML = `<table class="data"><thead><tr>
    <th>Service</th><th class="num">Total</th><th class="num">Terminés</th>
    <th class="num">En cours</th><th class="num">En retard</th><th class="num">Taux</th>
    <th class="num">Durée moy.</th>
  </tr></thead><tbody>${groups.map(g => {
    const m = metrics(g.rows);
    return `<tr>
      <td>${escapeHtml(g.label)}</td>
      <td class="num">${fmtNum(m.total)}</td>
      <td class="num">${fmtNum(m.termines)}</td>
      <td class="num">${fmtNum(m.enCours)}</td>
      <td class="num">${fmtNum(m.retards)}</td>
      <td class="num">${m.tauxAch == null ? '—' : fmtPct(m.tauxAch)}</td>
      <td class="num">${m.dureeMoy == null ? '—' : fmtNum(m.dureeMoy, 1) + ' j'}</td>
    </tr>`;
  }).join('')}</tbody></table>`;
  
  const alertes = [];
  groups.forEach(g => {
    const m = metrics(g.rows);
    if (m.tauxAch != null && m.tauxAch < SETTINGS.objectifAchevement - 10){
      alertes.push(`<li><b>${escapeHtml(g.label)}</b> : taux d'achèvement faible (${fmtPct(m.tauxAch)} vs objectif ${SETTINGS.objectifAchevement} %).</li>`);
    }
    if (m.retards > 0) alertes.push(`<li><b>${escapeHtml(g.label)}</b> : ${m.retards} ticket(s) en retard.</li>`);
    if (m.dureeMoy != null && m.dureeMoy > 30) alertes.push(`<li><b>${escapeHtml(g.label)}</b> : durée moyenne élevée (${fmtNum(m.dureeMoy, 1)} j).</li>`);
  });
  $('#prodAlerts').innerHTML = alertes.length ? '<ul style="margin:0;padding-left:20px">' + alertes.join('') + '</ul>' : '<span class="muted">Aucun point d\'attention détecté.</span>';
}

function renderDemandeurs(){
  const rows = filtered();
  $('#kpiDemandeurs').innerHTML = [
    kpiCard('Demandeurs distincts', fmtNum(new Set(rows.map(r => r.demandeur).filter(Boolean)).size), ''),
    kpiCard('Services demandeurs', fmtNum(new Set(rows.map(r => r.serviceDemandeur).filter(Boolean)).size), ''),
    kpiCard('Natures de demande', fmtNum(new Set(rows.map(r => r.typeIntervention).filter(Boolean)).size), ''),
    kpiCard('Priorités distinctes', fmtNum(new Set(rows.map(r => r.priorite).filter(Boolean)).size), ''),
    kpiCard('Tickets en retard', fmtNum(rows.filter(r => r.enRetard).length), '', 'red')
  ].join('');
  if (!rows.length){
    ['chDemandeurTop','chServiceDemandeur','chNatureDemande','chPriorite','chDemandeurRetard','chNaturePriorite'].forEach(destroyChart);
    $('#tblDemandeurs').innerHTML = emptyStateHTML('Aucune donnée', '');
    $('#tblServicesDemandeur').innerHTML = emptyStateHTML('Aucune donnée', '');
    $('#txtDemAnalysis').innerHTML = '';
    return;
  }
  const demGroups = groupRows(rows, r => r.demandeur, 12);
  drawChart('chDemandeurTop', {
    type:'bar',
    data:{ labels: demGroups.map(g => g.label), datasets:[{ data: demGroups.map(g => g.count), backgroundColor:'#2196F3', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { indexAxis:'y',
      scales:{ x:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ precision:0 } }, y:{ grid:{display:false} } },
      onClick: drilldownClick(demGroups, 'Demandeur') })
  });
  const srvGroups = groupRows(rows, r => r.serviceDemandeur, 10);
  drawChart('chServiceDemandeur', {
    type:'bar',
    data:{ labels: srvGroups.map(g => g.label), datasets:[{ data: srvGroups.map(g => g.count), backgroundColor:'#4CAF50', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(srvGroups, 'Service demandeur') })
  });
  const natGroups = groupRows(rows, r => r.typeIntervention, 10);
  drawChart('chNatureDemande', {
    type:'doughnut',
    data:{ labels: natGroups.map(g => g.label), datasets:[{ data: natGroups.map(g => g.count),
      backgroundColor: natGroups.map((_,i) => PALETTE[i % PALETTE.length]), borderWidth:2, borderColor:'#fff' }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'55%',
      plugins:{ legend:{ position:'right', labels:{ boxWidth:11, padding:10, font:{ size:10.5 } } } },
      onClick: drilldownClick(natGroups, 'Nature') }
  });
  const prioGroups = groupRows(rows, r => r.priorite, 8);
  drawChart('chPriorite', {
    type:'doughnut',
    data:{ labels: prioGroups.map(g => g.label), datasets:[{ data: prioGroups.map(g => g.count),
      backgroundColor: prioGroups.map(g => priorityColor(g.label)), borderWidth:2, borderColor:'#fff' }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'55%',
      plugins:{ legend:{ position:'right', labels:{ boxWidth:11, padding:10, font:{ size:10.5 } } } },
      onClick: drilldownClick(prioGroups, 'Priorité') }
  });
  const retards = demGroups.map(g => {
    const m = metrics(g.rows);
    return { label: g.label, rows: g.rows, value: m.actifs ? m.retards / m.actifs * 100 : 0, count: g.count };
  });
  drawChart('chDemandeurRetard', {
    type:'bar',
    data:{ labels: retards.map(r => r.label), datasets:[{ data: retards.map(r => +r.value.toFixed(1)), backgroundColor:'#E3000F', borderRadius:4 }] },
    options: Object.assign(baseOptions(), {
      scales:{ x:{ grid:{display:false}, ticks:{ autoSkip:true, maxRotation:40 } }, y:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ callback:v => v + ' %' } } },
      plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label: c => fmtPct(c.raw) } } },
      onClick: drilldownClick(retards, 'Demandeur')
    })
  });
  const topNat = natGroups.slice(0, 5);
  const prioLabels = prioGroups.map(p => p.label);
  drawChart('chNaturePriorite', {
    type:'bar',
    data:{ labels: topNat.map(n => n.label),
      datasets: prioLabels.map((p, i) => ({
        label: p,
        data: topNat.map(n => n.rows.filter(r => (r.priorite || 'Non renseigné') === p).length),
        backgroundColor: PALETTE[i % PALETTE.length],
        borderRadius: 4
      }))
    },
    options: Object.assign(baseOptions(), {
      scales:{ x:{ stacked:true, grid:{display:false} }, y:{ stacked:true, beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ precision:0 } } },
      plugins:{ legend:{ position:'bottom', labels:{ boxWidth:11, padding:8 } } }
    })
  });
    setChartSummary('chDemandeurTop', `<b>${escapeHtml(demGroups[0].label)}</b> est le demandeur principal (${demGroups[0].count} tickets).`);
  setChartSummary('chServiceDemandeur', `Le service <b>${escapeHtml(srvGroups[0].label)}</b> émet le plus de demandes.`);
  setChartSummary('chNatureDemande', `La nature <b>${escapeHtml(natGroups[0].label)}</b> est la plus fréquente.`);
  setChartSummary('chPriorite', `La priorité <b>${escapeHtml(prioGroups[0].label)}</b> est dominante.`);
  const maxRetard = retards.sort((a,b) => b.value - a.value)[0];
  if (maxRetard && maxRetard.value > 0) setChartSummary('chDemandeurRetard', `<b>${escapeHtml(maxRetard.label)}</b> a le plus fort taux de retard (${fmtPct(maxRetard.value)}).`);
  setChartSummary('chNaturePriorite', `Croisement entre la nature de la demande et le niveau de priorité.`);
  const bodyDem = demGroups.map(g => {
    const m = metrics(g.rows);
    return `<tr>
      <td>${escapeHtml(g.label)}</td>
      <td class="num">${fmtNum(m.total)}</td>
      <td class="num">${fmtNum(m.termines)}</td>
      <td class="num">${fmtNum(m.retards)}</td>
      <td class="num">${m.tauxAch == null ? '—' : fmtPct(m.tauxAch)}</td>
      <td class="num">${m.dureeMoy == null ? '—' : fmtNum(m.dureeMoy, 1) + ' j'}</td>
    </tr>`;
  }).join('');
  $('#tblDemandeurs').innerHTML = `<table class="data"><thead><tr>
    <th>Demandeur</th><th class="num">Total</th><th class="num">Terminés</th>
    <th class="num">En retard</th><th class="num">Taux</th><th class="num">Durée moy.</th>
  </tr></thead><tbody>${bodyDem}</tbody></table>`;
  const bodySrv = srvGroups.map(g => {
    const m = metrics(g.rows);
    return `<tr>
      <td>${escapeHtml(g.label)}</td>
      <td class="num">${fmtNum(m.total)}</td>
      <td class="num">${fmtNum(m.termines)}</td>
      <td class="num">${fmtNum(m.retards)}</td>
      <td class="num">${m.tauxAch == null ? '—' : fmtPct(m.tauxAch)}</td>
    </tr>`;
  }).join('');
  $('#tblServicesDemandeur').innerHTML = `<table class="data"><thead><tr>
    <th>Service demandeur</th><th class="num">Total</th><th class="num">Terminés</th>
    <th class="num">En retard</th><th class="num">Taux</th>
  </tr></thead><tbody>${bodySrv}</tbody></table>`;
  const comments = rows.map(r => r.commentairesDemandeur).filter(c => c && c.length > 2).slice(0, 12);
  $('#txtDemHint').textContent = `${comments.length} commentaire(s) affiché(s)`;
  $('#txtDemAnalysis').innerHTML = comments.length
    ? comments.map(c => `<div class="text-block"><div class="content">${escapeHtml(c)}</div></div>`).join('')
    : '<div class="muted">Aucun commentaire disponible.</div>';
}

function renderMarques(){
  const rows = filtered();
  $('#kpiMarques').innerHTML = [
    kpiCard('Marques', fmtNum(new Set(rows.map(r => r.marque).filter(Boolean)).size), ''),
    kpiCard('Systèmes', fmtNum(new Set(rows.map(r => r.systeme).filter(Boolean)).size), ''),
    kpiCard('Combinaisons', fmtNum(new Set(rows.map(r => (r.marque || '') + '|' + (r.systeme || '')).filter(x => x !== '|')).size), 'Marque × système'),
    kpiCard('Tickets', fmtNum(rows.length), ''),
    kpiCard('En retard', fmtNum(rows.filter(r => r.enRetard).length), '', 'red')
  ].join('');
  if (!rows.length){
    ['chMarque','chSysteme','chMarqueTaux','chMarqueRetard','chCombo'].forEach(destroyChart);
    ['#tblMarques','#tblSystemes','#tblMatrice'].forEach(id => { const el = $(id); if (el) el.innerHTML = emptyStateHTML('Aucune donnée', ''); });
    $('#txtTechAnalysis').innerHTML = '';
    return;
  }
  const mGroups = groupRows(rows, r => r.marque, 10);
  drawChart('chMarque', {
    type:'bar',
    data:{ labels: mGroups.map(g => g.label), datasets:[{ data: mGroups.map(g => g.count), backgroundColor:'#E3000F', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { indexAxis:'y',
      scales:{ x:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ precision:0 } }, y:{ grid:{display:false} } },
      onClick: drilldownClick(mGroups, 'Marque') })
  });
  const sysGroups = groupRows(rows, r => r.systeme, 10);
  drawChart('chSysteme', {
    type:'bar',
    data:{ labels: sysGroups.map(g => g.label), datasets:[{ data: sysGroups.map(g => g.count), backgroundColor:'#2196F3', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(sysGroups, 'Système') })
  });
  const tauxM = mGroups.map(g => ({ label: g.label, rows: g.rows, value: metrics(g.rows).tauxAch }));
  drawChart('chMarqueTaux', {
    type:'bar',
    data:{ labels: tauxM.map(r => r.label), datasets:[{ data: tauxM.map(r => r.value == null ? 0 : +r.value.toFixed(1)), backgroundColor:'#4CAF50', borderRadius:4 }] },
    options: Object.assign(baseOptions(), {
      scales:{ x:{ grid:{display:false} }, y:{ beginAtZero:true, max:100, grid:{ color:'#f5ecec' }, ticks:{ callback:v => v + ' %' } } },
      plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label: c => fmtPct(c.raw) } } },
      onClick: drilldownClick(tauxM, 'Marque')
    })
  });
  const retardM = mGroups.map(g => {
    const m = metrics(g.rows);
    return { label: g.label, rows: g.rows, value: m.actifs ? m.retards / m.actifs * 100 : 0, count: g.count };
  });
  drawChart('chMarqueRetard', {
    type:'bar',
    data:{ labels: retardM.map(r => r.label), datasets:[{ data: retardM.map(r => +r.value.toFixed(1)), backgroundColor:'#FF9800', borderRadius:4 }] },
    options: Object.assign(baseOptions(), {
      scales:{ x:{ grid:{display:false} }, y:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ callback:v => v + ' %' } } },
      plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label: c => fmtPct(c.raw) } } },
      onClick: drilldownClick(retardM, 'Marque')
    })
  });
  const comboMap = new Map();
  rows.forEach(r => {
    const k = (r.marque || '—') + ' + ' + (r.systeme || '—');
    comboMap.set(k, (comboMap.get(k) || 0) + 1);
  });
  const combos = [...comboMap.entries()].map(([label, count]) => ({ label, count, rows: rows.filter(r => (r.marque || '—') + ' + ' + (r.systeme || '—') === label) }))
    .sort((a, b) => b.count - a.count).slice(0, 10);
  drawChart('chCombo', {
    type:'bar',
    data:{ labels: combos.map(g => g.label), datasets:[{ data: combos.map(g => g.count), backgroundColor:'#9C27B0', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { indexAxis:'y',
      scales:{ x:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ precision:0 } }, y:{ grid:{display:false} } },
      onClick: drilldownClick(combos, 'Combinaison') })
  });
    setChartSummary('chMarque', `La marque <b>${escapeHtml(mGroups[0].label)}</b> est la plus sollicitée.`);
  setChartSummary('chSysteme', `Le système <b>${escapeHtml(sysGroups[0].label)}</b> génère le plus de tickets.`);
  const bestM = tauxM.filter(m => m.value != null).sort((a,b) => b.value - a.value)[0];
  if(bestM) setChartSummary('chMarqueTaux', `Meilleur taux d'achèvement : <b>${escapeHtml(bestM.label)}</b> (${fmtPct(bestM.value)}).`);
  const worstM = retardM.sort((a,b) => b.value - a.value)[0];
  if(worstM && worstM.value > 0) setChartSummary('chMarqueRetard', `Marque avec le plus de retard : <b>${escapeHtml(worstM.label)}</b> (${fmtPct(worstM.value)}).`);
  setChartSummary('chCombo', `Combinaison la plus fréquente : <b>${escapeHtml(combos[0].label)}</b>.`);
  const bodyM = mGroups.map(g => {
    const m = metrics(g.rows);
    return `<tr>
      <td>${escapeHtml(g.label)}</td>
      <td class="num">${fmtNum(m.total)}</td>
      <td class="num">${fmtNum(m.termines)}</td>
      <td class="num">${fmtNum(m.retards)}</td>
      <td class="num">${m.tauxAch == null ? '—' : fmtPct(m.tauxAch)}</td>
    </tr>`;
  }).join('');
  $('#tblMarques').innerHTML = `<table class="data"><thead><tr>
    <th>Marque</th><th class="num">Total</th><th class="num">Terminés</th><th class="num">En retard</th><th class="num">Taux</th>
  </tr></thead><tbody>${bodyM}</tbody></table>`;
  const bodyS = sysGroups.map(g => {
    const m = metrics(g.rows);
    return `<tr>
      <td>${escapeHtml(g.label)}</td>
      <td class="num">${fmtNum(m.total)}</td>
      <td class="num">${fmtNum(m.termines)}</td>
      <td class="num">${fmtNum(m.retards)}</td>
      <td class="num">${m.tauxAch == null ? '—' : fmtPct(m.tauxAch)}</td>
    </tr>`;
  }).join('');
  $('#tblSystemes').innerHTML = `<table class="data"><thead><tr>
    <th>Système</th><th class="num">Total</th><th class="num">Terminés</th><th class="num">En retard</th><th class="num">Taux</th>
  </tr></thead><tbody>${bodyS}</tbody></table>`;
  const topM = mGroups.slice(0, 8).map(g => g.label);
  const topS = sysGroups.slice(0, 8).map(g => g.label);
  let html = '<table class="data"><thead><tr><th>Marque \\ Système</th>' + topS.map(s => `<th class="num">${escapeHtml(s)}</th>`).join('') + '<th class="num">Total</th></tr></thead><tbody>';
  topM.forEach(m => {
    let total = 0;
    html += `<tr><td>${escapeHtml(m)}</td>`;
    topS.forEach(s => {
      const n = rows.filter(r => (r.marque || 'Non renseigné') === m && (r.systeme || 'Non renseigné') === s).length;
      total += n;
      html += `<td class="num">${n || '—'}</td>`;
    });
    html += `<td class="num"><b>${total}</b></td></tr>`;
  });
  html += '</tbody></table>';
  $('#tblMatrice').innerHTML = html;
  const techs = rows.map(r => r.suiviTechnique).filter(c => c && c.length > 2).slice(0, 12);
  $('#txtTechHint').textContent = `${techs.length} commentaire(s) affiché(s)`;
  $('#txtTechAnalysis').innerHTML = techs.length
    ? techs.map(c => `<div class="text-block"><div class="content">${escapeHtml(c)}</div></div>`).join('')
    : '<div class="muted">Aucun suivi technique disponible.</div>';
}

function renderDelais(){
  const rows = filtered();
  const retards = rows.filter(r => r.enRetard);
  const attente = rows.filter(r => r.statut === 'ATTENTE');
  const attenteLongue = attente.filter(r => (r.joursAttente || 0) >= SETTINGS.seuilAttenteJours).sort((a, b) => (b.joursAttente || 0) - (a.joursAttente || 0));
  const critiques = rows.filter(r => r.enRetard).sort((a, b) => (b.joursRetard || 0) - (a.joursRetard || 0));
  $('#kpiDelais').innerHTML = [
    kpiCard('Tickets en retard', fmtNum(retards.length), 'Échéance dépassée', 'red'),
    kpiCard('En attente prolongée', fmtNum(attenteLongue.length), `Seuil : ${SETTINGS.seuilAttenteJours} j`, 'amber'),
    kpiCard('Tickets critiques', fmtNum(critiques.length), 'Retard le plus ancien', 'red'),
    kpiCard('Retard moyen', retards.length ? fmtNum(retards.reduce((a, b) => a + (b.joursRetard || 0), 0) / retards.length, 1) + ' j' : 'NA', '', '')
  ].join('');
  const retEq = groupRows(retards, r => r.equipe, 10);
  drawChart('chRetardsEquipe', {
    type:'bar',
    data:{ labels: retEq.map(g => g.label), datasets:[{ data: retEq.map(g => g.count), backgroundColor:'#E3000F', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(retEq, 'Service') })
  });
  const moyM = new Map();
  rows.forEach(r => { if (r.mois && r.dureeJours != null){ if (!moyM.has(r.mois)) moyM.set(r.mois, []); moyM.get(r.mois).push(r.dureeJours); } });
  const moyKeys = [...moyM.keys()].sort();
  drawChart('chDelaiMoyen', {
    type:'line',
    data:{ labels: moyKeys.map(monthLabel),
      datasets:[{ data: moyKeys.map(k => { const a = moyM.get(k); return +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1); }),
        borderColor:'#FF9800', backgroundColor:'rgba(255,152,0,.12)', fill:true, tension:.35, borderWidth:2, pointRadius:3 }] },
    options: Object.assign(baseOptions(), { scales:{ x:{ grid:{display:false} }, y:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ callback:v => v + ' j' } } } })
  });
  const retCli = groupRows(retards, r => r.client, 10);
  drawChart('chRetardsClient', {
    type:'bar',
    data:{ labels: retCli.map(g => g.label), datasets:[{ data: retCli.map(g => g.count), backgroundColor:'#D32F2F', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { indexAxis:'y',
      scales:{ x:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ precision:0 } }, y:{ grid:{display:false} } },
      onClick: drilldownClick(retCli, 'Client') })
  });
    if(retEq.length > 0) setChartSummary('chRetardsEquipe', `Le service <b>${escapeHtml(retEq[0].label)}</b> concentre le plus de retards (${retEq[0].count} tickets).`);
  if(moyKeys.length > 0) setChartSummary('chDelaiMoyen', `Évolution du temps de traitement moyen par mois (en jours).`);
  if(retCli.length > 0) setChartSummary('chRetardsClient', `<b>${escapeHtml(retCli[0].label)}</b> est le client avec le plus de retards.`);
  $('#attenteHint').textContent = `Seuil : ${SETTINGS.seuilAttenteJours} jours`;
  $('#tblAttenteLongue').innerHTML = attenteLongue.length ? `<table class="data"><thead><tr>
    <th>ID</th><th>Date</th><th>Demandeur</th><th>Client</th><th>Service</th><th class="num">Jours d'attente</th>
  </tr></thead><tbody>${attenteLongue.map(r => `<tr>
    <td>${escapeHtml(r.id || '—')}</td>
    <td>${fmtDate(r.dateDebut)}</td>
    <td>${escapeHtml(r.demandeur || '—')}</td>
    <td>${escapeHtml(r.client || '—')}</td>
    <td>${escapeHtml(r.equipe || '—')}</td>
    <td class="num"><span class="tag warn">${fmtNum(r.joursAttente)} j</span></td>
  </tr>`).join('')}</tbody></table>` : emptyStateHTML('Aucun ticket en attente prolongée', '');
  $('#tblCritiques').innerHTML = critiques.length ? `<table class="data"><thead><tr>
    <th>ID</th><th>Date</th><th>Demandeur</th><th>Client</th><th>Service</th><th>Statut</th><th>Échéance</th><th class="num">Retard</th>
  </tr></thead><tbody>${critiques.map(r => `<tr>
    <td>${escapeHtml(r.id || '—')}</td>
    <td>${fmtDate(r.dateDebut)}</td>
    <td>${escapeHtml(r.demandeur || '—')}</td>
    <td>${escapeHtml(r.client || '—')}</td>
    <td>${escapeHtml(r.equipe || '—')}</td>
    <td><span class="tag ${r.statut === 'EN_COURS' ? 'mid' : 'warn'}">${escapeHtml(r.statutLabel)}</span></td>
    <td>${fmtDate(r.datePrevue)}</td>
    <td class="num"><span class="tag crit">${fmtNum(r.joursRetard)} j</span></td>
  </tr>`).join('')}</tbody></table>` : emptyStateHTML('Aucun ticket critique', '');
}

function renderClients(){
  const rows = filtered();
  $('#kpiClients').innerHTML = [
    kpiCard('Clients', fmtNum(new Set(rows.map(r => r.client).filter(Boolean)).size), ''),
    kpiCard('Projets', fmtNum(new Set(rows.map(r => r.projet).filter(Boolean)).size), ''),
    kpiCard('Villes', fmtNum(new Set(rows.map(r => r.localisation).filter(Boolean)).size), ''),
    kpiCard('Tickets', fmtNum(rows.length), ''),
    kpiCard('Taux d\'achèvement', metrics(rows).tauxAch == null ? 'NA' : fmtPct(metrics(rows).tauxAch), '', 'green')
  ].join('');
  const cliGroups = groupRows(rows, r => r.client, 10);
  drawChart('chTopClients', {
    type:'bar',
    data:{ labels: cliGroups.map(g => g.label), datasets:[{ data: cliGroups.map(g => g.count), backgroundColor:'#2196F3', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { indexAxis:'y',
      scales:{ x:{ beginAtZero:true, grid:{ color:'#f5ecec' }, ticks:{ precision:0 } }, y:{ grid:{display:false} } },
      onClick: drilldownClick(cliGroups, 'Client') })
  });
  const projGroups = groupRows(rows, r => r.projet, 10);
  drawChart('chTopProjets', {
    type:'bar',
    data:{ labels: projGroups.map(g => g.label), datasets:[{ data: projGroups.map(g => g.count), backgroundColor:'#4CAF50', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(projGroups, 'Projet') })
  });
  const geoGroups = groupRows(rows, r => r.localisation, 10);
  drawChart('chGeo', {
    type:'doughnut',
    data:{ labels: geoGroups.map(g => g.label), datasets:[{ data: geoGroups.map(g => g.count),
      backgroundColor: geoGroups.map((_,i) => PALETTE[i % PALETTE.length]), borderWidth:2, borderColor:'#fff' }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'55%',
      plugins:{ legend:{ position:'right', labels:{ boxWidth:11, padding:10, font:{ size:10.5 } } } } }
  });
  const natGroups = groupRows(rows, r => r.typeIntervention, 10);
  drawChart('chPrestation', {
    type:'bar',
    data:{ labels: natGroups.map(g => g.label), datasets:[{ data: natGroups.map(g => g.count), backgroundColor:'#FF9800', borderRadius:4 }] },
    options: Object.assign(baseOptions(), { onClick: drilldownClick(natGroups, 'Nature') })
  });
    if(cliGroups.length > 0) setChartSummary('chTopClients', `Le client majeur est <b>${escapeHtml(cliGroups[0].label)}</b> (${cliGroups[0].count} tickets).`);
  if(projGroups.length > 0) setChartSummary('chTopProjets', `Le projet le plus actif est <b>${escapeHtml(projGroups[0].label)}</b>.`);
  if(geoGroups.length > 0) setChartSummary('chGeo', `La ville la plus représentée est <b>${escapeHtml(geoGroups[0].label)}</b>.`);
  setChartSummary('chPrestation', `Nature de demande dominante : <b>${escapeHtml(natGroups[0].label)}</b>.`);
  $('#tblClients').innerHTML = cliGroups.length ? `<table class="data"><thead><tr>
    <th>Client</th><th class="num">Total</th><th class="num">Terminés</th><th class="num">En retard</th><th class="num">Taux</th>
  </tr></thead><tbody>${cliGroups.map(g => {
    const m = metrics(g.rows);
    return `<tr>
      <td>${escapeHtml(g.label)}</td>
      <td class="num">${fmtNum(m.total)}</td>
      <td class="num">${fmtNum(m.termines)}</td>
      <td class="num">${fmtNum(m.retards)}</td>
      <td class="num">${m.tauxAch == null ? '—' : fmtPct(m.tauxAch)}</td>
    </tr>`;
  }).join('')}</tbody></table>` : emptyStateHTML('Aucune donnée', '');
  const sel = $('#clientDetailSelect');
  const allClients = [...new Set(rows.map(r => r.client).filter(Boolean))].sort();
  const cur = sel.value;
  sel.innerHTML = allClients.map(c => `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`).join('');
  if (allClients.includes(cur)) sel.value = cur;
  else if (allClients.length) sel.value = allClients[0];
  sel.onchange = () => renderClientHistory(rows);
  renderClientHistory(rows);
}

function renderClientHistory(rows){
  const client = $('#clientDetailSelect').value;
  const list = rows.filter(r => r.client === client).sort((a, b) => (b.dateDebut || 0) - (a.dateDebut || 0));
  $('#tblClientDetail').innerHTML = list.length ? `<table class="data"><thead><tr>
    <th>ID</th><th>Date</th><th>Projet</th><th>Nature</th><th>Service</th><th>Statut</th><th>Clôture</th>
  </tr></thead><tbody>${list.map(r => `<tr>
    <td>${escapeHtml(r.id || '—')}</td>
    <td>${fmtDate(r.dateDebut)}</td>
    <td>${escapeHtml(r.projet || '—')}</td>
    <td>${escapeHtml(r.typeIntervention || '—')}</td>
    <td>${escapeHtml(r.equipe || '—')}</td>
    <td><span class="tag ${r.enRetard ? 'crit' : (r.statut === 'TERMINE' ? 'ok' : 'mid')}">${escapeHtml(r.enRetard ? 'En retard' : r.statutLabel)}</span></td>
    <td>${fmtDate(r.dateFin)}</td>
  </tr>`).join('')}</tbody></table>` : emptyStateHTML('Aucun ticket pour ce client', '');
}

function renderComparaison(){ /* via wireComparaison + runComparaison */ }

function renderIA(){
  const rows = filtered();
  const k = metrics(rows);
  if (!rows.length){
    $('#iaContent').innerHTML = emptyStateHTML('Aucune donnée', 'Importez un fichier Excel.');
    return;
  }
  const eqGroups = groupRows(rows, r => r.equipe);
  const topEq = eqGroups[0];
  const bestEq = eqGroups.map(g => ({ label: g.label, taux: metrics(g.rows).tauxAch })).filter(x => x.taux != null).sort((a, b) => b.taux - a.taux)[0];
  const retards = rows.filter(r => r.enRetard);
  const clients = groupRows(rows, r => r.client).slice(0, 5);
  const diff = k.tauxAch == null ? null : k.tauxAch - SETTINGS.objectifAchevement;
  $('#iaContent').innerHTML = `
    <div class="ia-block">
      <h3>📊 Synthèse de l'activité</h3>
      <ul>
        <li>${fmtNum(k.total)} tickets enregistrés sur la période, dont ${fmtNum(k.termines)} terminés (${k.tauxAch == null ? '—' : fmtPct(k.tauxAch)}).</li>
        <li>${fmtNum(k.enCours)} en cours, ${fmtNum(k.attente)} en attente, ${fmtNum(k.retards)} en retard.</li>
        <li>Durée moyenne de traitement : ${k.dureeMoy == null ? '—' : fmtNum(k.dureeMoy, 1) + ' jours'}.</li>
        <li>${fmtNum(k.services)} services techniques, ${fmtNum(k.clients)} clients, ${fmtNum(k.projets)} projets.</li>
        ${k.tauxDelais != null ? `<li>Respect des délais : ${fmtPct(k.tauxDelais)} des tickets clôturés dans les temps.</li>` : ''}
      </ul>
    </div>
    <div class="ia-block positive">
      <h3>✓ Points forts</h3>
      <ul>
        ${topEq ? `<li>Service le plus actif : <b>${escapeHtml(topEq.label)}</b> avec ${topEq.count} tickets.</li>` : ''}
        ${bestEq ? `<li>Meilleur taux d'achèvement : <b>${escapeHtml(bestEq.label)}</b> (${fmtPct(bestEq.taux)}).</li>` : ''}
        ${diff != null && diff >= 0 ? `<li>Objectif de taux d'achèvement atteint (${fmtPct(k.tauxAch)} ≥ ${SETTINGS.objectifAchevement} %).</li>` : ''}
      </ul>
    </div>
    ${retards.length ? `
    <div class="ia-block warn">
      <h3>⚠ Points de vigilance</h3>
      <ul>
        <li>${fmtNum(retards.length)} tickets en retard (${fmtPct(retards.length / Math.max(k.actifs, 1) * 100)} des tickets actifs).</li>
        ${clients.length ? `<li>Clients les plus demandeurs : ${clients.map(c => escapeHtml(c.label)).join(', ')}.</li>` : ''}
        ${k.attente > 0 ? `<li>${fmtNum(k.attente)} tickets en attente de prise en charge.</li>` : ''}
      </ul>
    </div>` : ''}
    <div class="ia-block danger">
      <h3>→ Recommandations</h3>
      <ul>
        ${diff != null && diff < 0 ? `<li>Taux d'achèvement (${fmtPct(k.tauxAch)}) inférieur à l'objectif (${SETTINGS.objectifAchevement} %) — renforcer le suivi des tickets en cours.</li>` : ''}
        ${k.retards > 0 ? `<li>Traiter en priorité les ${fmtNum(k.retards)} tickets en retard, en commençant par les plus anciens.</li>` : ''}
        ${k.attente > 0 ? `<li>${fmtNum(k.attente)} tickets en attente — planifier les affectations aux services techniques.</li>` : ''}
        ${k.tauxDelais != null && k.tauxDelais < 80 ? `<li>Respect des délais à améliorer (${fmtPct(k.tauxDelais)} dans les temps).</li>` : ''}
      </ul>
    </div>`;
}

function renderParametres(){
  $('#setDureeUnite').value = SETTINGS.dureeUnite;
  $('#setObjectif').value = SETTINGS.objectifAchevement;
  $('#setAttente').value = SETTINGS.seuilAttenteJours;
  $('#setOrganisation').value = SETTINGS.organisation;
  $('#setOneDriveUrl').value = SETTINGS.oneDriveUrl || '';
  $('#settingsDataInfo').innerHTML = `
    <div class="stat-pill">Interventions : <b>${fmtNum(STATE.records.length)}</b></div>
    <div class="stat-pill">Diagnostics : <b>${fmtNum(STATE.diagRecords.length)}</b></div>
    <div class="stat-pill">Imports : <b>${STATE.imports.length + STATE.diagImports.length}</b></div>
  `;
  updatePortabilityInfo();
  renderColumnVisibility();
  renderMenuVisibility();
  renderDashLayoutSettings();
  renderImportsTable();
}
