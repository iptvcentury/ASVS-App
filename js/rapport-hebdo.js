/* ============================================================
   Rapport Projet / SAV / Hospitalité
   Tickets terminés sur une période + planning de la semaine
   ============================================================ */
const RH_PLAN_KEY = 'ti_plan_hebdo';                 // { 'AAAA-MM-JJ (lundi)': [clés] }
const rhKey = r => r.equipe + '|' + (r.id || 'L' + r._row);
const rhEl = id => document.getElementById(id);
const rhDate = v => { if (!v) return null; const [y,m,d] = v.split('-').map(Number); return new Date(y, m-1, d); };
const rhServices = () => [...document.querySelectorAll('#rhServices input:checked')].map(c => c.value);
const rhWeek = () => toISO(weekStart(rhDate(rhEl('rhSemaine').value) || new Date()));
const rhPlan = () => new Set((loadJSON(RH_PLAN_KEY) || {})[rhWeek()] || []);

function initRapportServices(){
  const box = rhEl('rhServices');
  const already = box.querySelector('input') ? new Set(rhServices()) : null;
  const services = [...new Set(STATE.records.map(r => r.equipe).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'fr'));
  box.innerHTML = services.map(s => {
    const on = already ? already.has(s) : /projet|\bsav\b|hospital/.test(norm(s));
    return `<label style="display:inline-flex;gap:5px;margin-right:14px"><input type="checkbox" value="${escapeAttr(s)}" ${on ? 'checked' : ''}>${escapeHtml(s)}</label>`;
  }).join('') || '<span class="muted">Importez d’abord des interventions.</span>';
  if (!rhEl('rhSemaine').value) rhEl('rhSemaine').value = toISO(new Date());
  if (!rhEl('rhRef').value) rhEl('rhRef').value = toISO(new Date());
  rhUpdatePeriod();
  rhRenderList();
}

function rhUpdatePeriod(){
  const type = rhEl('rhType').value, from = rhEl('rhFrom'), to = rhEl('rhTo');
  const ref = rhDate(rhEl('rhRef').value) || new Date();
  rhEl('rhRefBox').style.display = type === 'jours' ? 'none' : '';
  from.disabled = to.disabled = type !== 'jours';
  if (type === 'semaine'){ from.value = toISO(weekStart(ref)); to.value = toISO(addDays(weekStart(ref), 6)); }
  else if (type === 'mois'){ from.value = toISO(new Date(ref.getFullYear(), ref.getMonth(), 1)); to.value = toISO(new Date(ref.getFullYear(), ref.getMonth()+1, 0)); }
  else if (!from.value){ from.value = toISO(addDays(new Date(), -32)); to.value = toISO(new Date()); }
}

function rhRenderList(){
  const services = new Set(rhServices()), plan = rhPlan(), q = norm(rhEl('rhSearch').value);
  const rows = STATE.records
    .filter(r => services.has(r.equipe))
    .filter(r => plan.has(rhKey(r)) || (r.statut !== 'TERMINE' && r.statut !== 'ANNULE'))
    .filter(r => !q || norm([r.id, r.client, r.localisation, r.projet, r.typeIntervention, r.natureTravaux, r.equipe].join(' ')).includes(q))
    .sort((a,b) => (plan.has(rhKey(b)) - plan.has(rhKey(a))) || ((a.datePrevue || 8e15) - (b.datePrevue || 8e15)));
  rhEl('rhCount').textContent = `${plan.size} ticket(s) planifié(s) — semaine du ${fmtDate(rhDate(rhWeek()))}`;
  rhEl('rhList').innerHTML = rows.length ? `<table><thead><tr><th></th><th>N°</th><th>Service</th><th>Client</th><th>Ville</th><th>Projet</th><th>Description</th><th>Date prévue</th><th>Statut</th></tr></thead><tbody>` +
    rows.map(r => `<tr><td><input type="checkbox" data-key="${escapeAttr(rhKey(r))}" ${plan.has(rhKey(r)) ? 'checked' : ''}></td>` +
      [r.id, r.equipe, r.client, r.localisation, r.projet, truncate(r.natureTravaux, 80), fmtDate(r.datePrevue), r.statutLabel].map(v => `<td>${escapeHtml(v || '—')}</td>`).join('') + '</tr>').join('') +
    '</tbody></table>' : '<p class="muted">Aucun ticket à afficher.</p>';
}

function rhTogglePlan(key, checked){
  const all = loadJSON(RH_PLAN_KEY) || {}, set = rhPlan();
  checked ? set.add(key) : set.delete(key);
  all[rhWeek()] = [...set];
  if (!saveJSON(RH_PLAN_KEY, all)) toast('Sélection non enregistrée : stockage saturé.', 'err');
  rhEl('rhCount').textContent = `${set.size} ticket(s) planifié(s) — semaine du ${fmtDate(rhDate(rhWeek()))}`;
}

/* ---- PDF : A4 paysage, Helvetica, titres et en-têtes de tableaux rouges ---- */
const RH_RED = [227, 0, 15], RH_BLACK = [0, 0, 0], RH_GREY = [100, 100, 100], RH_PALE = [245, 245, 245];
const rhGroup = equipe => { const n = norm(equipe); return /projet/.test(n) ? 'Projets' : /\bsav\b/.test(n) ? 'SAV' : /hospital/.test(n) ? 'Hospitalité' : equipe; };
const rhRank = g => { const i = ['Projets', 'SAV', 'Hospitalité'].indexOf(g); return i < 0 ? 9 : i; };

/* Même fond que la carte du tableau de bord (tuiles Esri). Retourne null sans Internet. */
async function rhTiles(ratio){
  const Z = 5, world = 256 * 2 ** Z, width = 640, height = Math.round(width * ratio);
  const px = lon => (lon + 180) / 360 * world;
  const py = lat => { const a = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + a) / (1 - a)) / (4 * Math.PI)) * world; };
  const left = px(-8) - width / 2, top = py(29.8) - height / 2;
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d'), jobs = [];
  for (let tx = Math.floor(left / 256); tx * 256 < left + width; tx++)
    for (let ty = Math.floor(top / 256); ty * 256 < top + height; ty++)
      jobs.push(new Promise((ok, ko) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => { ctx.drawImage(img, tx * 256 - left, ty * 256 - top); ok(); };
        img.onerror = ko;
        setTimeout(ko, 8000);
        img.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${Z}/${ty}/${tx}`;
      }));
  try {
    await Promise.all(jobs);
    return { data: canvas.toDataURL('image/jpeg', 0.92), pos: (lat, lon) => [(px(lon) - left) / width, (py(lat) - top) / height] };
  } catch (e) { return null; }
}

async function exportRapportServices(){
  const services = rhServices(), from = rhDate(rhEl('rhFrom').value), to = rhDate(rhEl('rhTo').value);
  if (!services.length) return toast('Cochez au moins un service.', 'err');
  if (!from || !to || from > to) return toast('Période invalide.', 'err');
  const jsPDF = ensureJsPDF(); if (!jsPDF) return;
  const doc = new jsPDF({ orientation:'landscape' });
  const withCity = rhEl('rhCity').checked, plan = rhPlan(), week = rhDate(rhWeek()), end = endOfDay(to);
  const all = rhEl('rhScope').value === 'tous';          // identique au tableau de bord
  const inPeriod = d => d && d >= from && d <= end;
  let undated = 0, unknown = 0;
  const tiles = await rhTiles(0.74);   // fond de carte (rapport hauteur / largeur)

  const groups = [...new Set(services.map(rhGroup))].sort((a,b) => rhRank(a) - rhRank(b)).map(name => {
    const rows = STATE.records.filter(r => services.includes(r.equipe) && rhGroup(r.equipe) === name);
    const open = st => rows.filter(r => r.statut === st && (all || !(r.dateDebut && r.dateDebut > end)))
      .sort((a,b) => (a.dateDebut || 0) - (b.dateDebut || 0));
    // Terminés : clôturés sur la période ; sans date de clôture, on retient la date de création
    const done = rows.filter(r => r.statut === 'TERMINE' && (all || inPeriod(r.dateFin || r.dateDebut)));
    undated += done.filter(r => !r.dateFin).length;
    unknown += rows.filter(r => r.statut === 'INCONNU').length;
    const autres = all ? rows.filter(r => ['ANNULE', 'INCONNU'].includes(r.statut)) : [];
    const g = { name, autres, cours: open('EN_COURS'), attente: open('ATTENTE'), neuf: open('NOUVEAU'), done,
                planned: rows.filter(r => plan.has(rhKey(r))) };
    g.counts = [g.cours.length + g.attente.length + g.neuf.length + done.length + autres.length, g.cours.length, g.attente.length, g.neuf.length, done.length, autres.length];
    return g;
  });
  const totals = [0,1,2,3,4,5].map(i => groups.reduce((n,g) => n + g.counts[i], 0));
  const KPI = ['TOTAL', 'EN COURS', 'EN ATTENTE', 'NOUVELLES', 'TERMINÉES', 'ANNULÉES / AUTRES'];
  const cut = a => totals[5] ? a : a.slice(0, 5);   // 6e colonne seulement si nécessaire

  let y = 15;
  const text = (t, size, color, x = 14, opt = {}) => {
    doc.setFont('helvetica', opt.bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color);
    doc.text(t, x, y, opt.align ? { align: opt.align } : undefined);
  };
  const table = opts => {
    doc.autoTable(Object.assign({
      startY: y, margin: { top: 15, bottom: 16, left: 14, right: 14 }, rowPageBreak: 'avoid',
      styles: { fontSize: 8, overflow: 'linebreak' },
      headStyles: { fillColor: RH_RED, textColor: 255, fontStyle: 'bold' }
    }, opts));
    y = doc.lastAutoTable.finalY;
  };
  const kpiBand = values => table({ head: [cut(KPI)], body: [cut(values)], bodyStyles: { fontSize: 12, fontStyle: 'bold' } });
  const title = t => {
    y = 15; text(t, 14, RH_RED);
    y = 21; text('Généré le ' + new Date().toLocaleString('fr-FR'), 9, RH_GREY);
    y = 30;
  };
  const section = (label, list, cols) => {
    y += 10; if (y > 175){ doc.addPage(); y = 20; }
    text(`${label} : ${list.length}`, 11, RH_BLACK); y += 3;
    if (withCity) cols = [...cols.slice(0, 2), ['VILLE', r => r.localisation, 26], ...cols.slice(2)];
    // tableaux courts : la colonne Projet s'élargit pour occuper toute la largeur
    if (cols.every(c => c[2])) cols = cols.map(c => c[0] === 'Projet' ? [c[0], c[1]] : c);
    table({
      head: [cols.map(c => c[0] === 'VILLE' ? 'Ville' : c[0])],
      body: list.length ? list.map(r => cols.map(c => c[1](r) || '—')) : [[{ content:'Aucun ticket', colSpan: cols.length }]],
      columnStyles: Object.fromEntries(cols.map((c,i) => [i, c[2] ? { cellWidth: c[2] } : {}]))
    });
  };

  // Page 1 : synthèse consolidée
  const names = groups.map(g => g.name);
  const scope = names.length > 1 ? names.slice(0,-1).join(', ') + ' et ' + names[names.length-1] : names[0];
  title('ASVS — Rapport consolidé de suivi des interventions');
  text(`Synthèse générale : ${scope}, date d’arrêté ${fmtDate(to)}`, 11, RH_BLACK); y += 3;
  kpiBand(totals);
  y += 8; text('Répartition par service', 11, RH_BLACK); y += 3;
  table({
    head: [['Service', ...cut(KPI)]],
    body: [...groups.map(g => [g.name, ...cut(g.counts)]), ['Total consolidé', ...cut(totals)]]
  });

  // Page 1 : carte, charge de travail, top 5 clients et marques
  function rhGlobalPage(){
    const rows = groups.flatMap(g => [...g.cours, ...g.attente, ...g.neuf, ...g.done]);
    const top = y + 10, COLORS = { cours:[21,101,192], attente:[230,124,0], neuf:[46,125,50] };
    const count = fn => {
      const map = new Map();
      rows.forEach(r => { const v = fn(r); if (!v) return; const k = norm(v) || v; const e = map.get(k) || [String(v).trim(), 0]; e[1]++; map.set(k, e); });
      return [...map.values()].sort((a,b) => b[1] - a[1]);
    };
    const short = (t, n) => String(t).length > n ? String(t).slice(0, n - 1) + '…' : String(t);
    const heading = (t, x, at) => { y = at; text(t, 11, RH_BLACK, x); };

    // Carte : fond Esri comme dans l'application (fond intégré si hors connexion)
    heading('Carte des interventions', 14, top);
    const box = { x:14, y:top + 3, w:128, h:tiles ? 128 * 0.74 : 196 - top - 9 };
    box.h = Math.min(box.h, 196 - top - 9);
    const cities = count(r => r.localisation);
    const points = [];
    cities.forEach(([name, n]) => {
      const c = findCityCoords(name); if (!c) return;
      const same = points.find(q => q.lat === c[0] && q.lon === c[1]);
      if (same) same.n += n; else points.push({ name, n, lat:c[0], lon:c[1] });
    });

    let pos;
    if (tiles){
      doc.saveGraphicsState();
      doc.rect(box.x, box.y, box.w, box.h, null); doc.clip(); doc.discardPath();
      doc.addImage(tiles.data, 'JPEG', box.x, box.y, box.w, box.w * 0.74);
      doc.restoreGraphicsState();
      pos = (lat, lon) => { const [u, v] = tiles.pos(lat, lon); return [box.x + u * box.w, box.y + v * box.w * 0.74]; };
      doc.setFillColor(255); doc.rect(box.x + box.w - 22, box.y + box.h - 3.5, 22, 3.5, 'F');
      y = box.y + box.h - 1; text('Tiles © Esri', 6, RH_GREY, box.x + box.w - 20);
    } else {
    const k = Math.cos(29 * Math.PI / 180), minLat = 20.6, maxLat = 36.2, minLon = -18.5, maxLon = -0.8;
    const scale = Math.min(box.w / ((maxLon - minLon) * k), box.h / (maxLat - minLat));
    const ox = box.x + (box.w - (maxLon - minLon) * k * scale) / 2, oy = box.y + (box.h - (maxLat - minLat) * scale) / 2;
    const pos2 = (lat, lon) => [ox + (lon - minLon) * k * scale, oy + (maxLat - lat) * scale];
    doc.saveGraphicsState();
    doc.rect(box.x, box.y, box.w, box.h, null); doc.clip(); doc.discardPath();
    doc.setFillColor(214, 233, 248); doc.rect(box.x, box.y, box.w, box.h, 'F');     // mer
    const land = (rings, fill, line, width) => {
      doc.setFillColor(...fill); doc.setDrawColor(...line); doc.setLineWidth(width);
      rings.forEach(ring => {
        const pts = ring.map(([lon, lat]) => pos2(lat, lon));
        doc.lines(pts.slice(1).map((q,i) => [q[0] - pts[i][0], q[1] - pts[i][1]]), pts[0][0], pts[0][1], [1,1], 'FD', true);
      });
    };
    land(FOND_CARTE.voisins, [232,232,232], [185,185,185], 0.15);
    land(FOND_CARTE.maroc, [255,246,222], [120,100,70], 0.3);
    doc.restoreGraphicsState();

      pos = pos2;
    }

    // Épingles : rouge = ville la plus active, orange = activité moyenne, bleu = faible
    const max = Math.max(0, ...points.map(q => q.n));
    points.sort((a,b) => b.lat - a.lat).forEach(q => {
      const [px, py] = pos(q.lat, q.lon);
      if (px < box.x || px > box.x + box.w || py < box.y + 7 || py > box.y + box.h) return;
      const color = q.n === max ? RH_RED : q.n / max > 0.4 ? [255,152,0] : [33,150,243];
      const pin = (r, tip, fill) => {
        doc.setFillColor(...fill);
        doc.triangle(px - r * 0.86, py - 4.6 + r * 0.5, px + r * 0.86, py - 4.6 + r * 0.5, px, py + tip, 'F');
        doc.circle(px, py - 4.6, r, 'F');
      };
      pin(2.8, 0.4, [255,255,255]);
      pin(2.4, 0, color);
      y = py - 3.7; text(String(q.n), 7, [255,255,255], px, { bold:true, align:'center' });
    });
    doc.setDrawColor(200); doc.setLineWidth(0.2); doc.rect(box.x, box.y, box.w, box.h, 'S');
    const located = points.reduce((t,q) => t + q.n, 0);
    // Récapitulatif posé sur la carte, en bas à droite (zone sans épingle)
    const list = cities.slice(0, 7);
    const rest = cities.slice(7).reduce((t,c) => t + c[1], 0);
    if (rest) list.push(['Autres villes', rest]);
    const noCity = rows.filter(r => !r.localisation).length;   // les villes inconnues sont déjà listées par leur nom
    if (noCity) list.push(['Ville non renseignée', noCity]);
    const h = list.length * 4 + 7, lx = box.x + box.w - 42, ly = box.y + box.h - h - 5;
    doc.setFillColor(255); doc.setDrawColor(200); doc.rect(lx, ly, 40, h, 'FD');
    y = ly + 4.2; text('Villes principales', 7.5, RH_RED, lx + 2, { bold:true });
    list.forEach(([name, n], i) => {
      y = ly + 8.7 + i * 4; text(short(name, 18), 7, RH_BLACK, lx + 2);
      text(String(n), 7, RH_BLACK, lx + 38, { align:'right', bold:true });
    });

    // Charge de travail par service (tickets ouverts)
    const X = 150, W = 133;
    heading('Charge de travail par service (tickets ouverts)', X, top);
    const maxOpen = Math.max(1, ...groups.map(g => g.open.length));
    let at = top + 4;
    groups.slice(0, 4).forEach(g => {
      y = at + 3.5; text(short(g.name, 18), 8, RH_BLACK, X);
      let x = X + 30;
      [['cours', g.cours], ['attente', g.attente], ['neuf', g.neuf]].forEach(([k, list]) => {
        const w = 90 * list.length / maxOpen;
        if (w){ doc.setFillColor(...COLORS[k]); doc.rect(x, at, w, 4.5, 'F'); x += w; }
      });
      y = at + 3.5; text(String(g.open.length), 8, RH_BLACK, x + 2, { bold:true });
      at += 6.5;
    });
    [['En cours', COLORS.cours], ['En attente', COLORS.attente], ['Nouveaux', COLORS.neuf]].forEach(([label, c], i) => {
      doc.setFillColor(...c); doc.rect(X + 30 + i * 28, at, 2.5, 2.5, 'F');
      y = at + 2.3; text(label, 7, RH_GREY, X + 34 + i * 28);
    });

    // Classements en barres
    const ranking = (label, list, color, start) => {
      heading(label, X, start);
      let line = start + 3;
      if (!list.length){ y = line + 3.5; text('Information non renseignée', 8, RH_GREY, X); }
      list.slice(0, 5).forEach(([name, n]) => {
        y = line + 3; text(short(name, 26), 8, RH_BLACK, X);
        const w = (W - 60) * n / list[0][1];
        doc.setFillColor(...color); doc.rect(X + 50, line, w, 3.8, 'F');
        y = line + 3; text(String(n), 8, RH_BLACK, X + 52 + w, { bold:true });
        line += 5.2;
      });
      return line;
    };
    const next = ranking('Top 5 des clients les plus demandeurs', count(r => r.client), [123,31,162], at + 11);
    ranking('Top 5 des marques d’intervention', count(r => r.marque), [0,121,107], next + 8);
  }

  // Indicateurs par service
  const today = startOfDay(new Date());
  groups.forEach(g => {
    const actifs = g.counts[0] - g.autres.filter(r => r.statut === 'ANNULE').length;
    g.open = [...g.cours, ...g.attente, ...g.neuf];
    g.late = g.open.filter(r => r.datePrevue && r.datePrevue < today);
    g.m = metrics(g.done);
    g.rate = actifs ? 100 * g.done.length / actifs : null;
  });
  const pct = v => v == null ? '—' : fmtPct(v);
  // Une ligne de cartes colorées (count = nombre d'indicateurs) ; retourne le bas de la ligne
  const drawCards = (g, top, count) => {
    const items = [
      ['Taux de réalisation', pct(g.rate), `${g.done.length} terminé(s)`, [46,125,50]],
      ['Reste à traiter', String(g.open.length), `dont ${g.attente.length} en attente`, [21,101,192]],
      ['En retard', String(g.late.length), 'échéance dépassée', [230,124,0]],
      ['Respect des délais', pct(g.m.tauxDelais), g.m.avecDelai ? `sur ${g.m.avecDelai} ticket(s)` : 'aucune échéance', [123,31,162]],
      ['Durée moyenne', g.m.dureeMoy == null ? '—' : fmtNum(g.m.dureeMoy, 1) + ' j', 'tickets terminés', [0,121,107]]
    ].slice(0, count);
    const width = (269 - (count - 1) * 2) / count;
    items.forEach(([label, value, note, color], i) => {
      const x = 14 + i * (width + 2);
      doc.setFillColor(...color.map(c => Math.round(c * 0.1 + 229.5))); doc.rect(x, top, width, 17, 'F');
      doc.setFillColor(...color); doc.rect(x, top, 1.2, 17, 'F');
      y = top + 4.5; text(label, 7.5, RH_GREY, x + 4);
      y = top + 11; text(value, 14, color, x + 4, { bold:true });
      y = top + 15; text(note, 7, RH_GREY, x + 4);
    });
    return top + 17;
  };
  rhGlobalPage();

  // Une section par service
  const num = ['N°', r => r.id, 22], client = ['Client', r => r.client, 36], projet = ['Projet', r => r.projet, 46];
  const status = ['Statut', r => r.statutLabel, 22];
  const created = ['Date de création', r => r.dateDebut && fmtDate(r.dateDebut), 24];
  const closed = ['Date de fin', r => r.dateFin && fmtDate(r.dateFin), 24];
  groups.forEach((g, i) => {
    const isProj = g.name === 'Projets';
    const detail = isProj ? ['Suivi de traitement technique', r => r.suiviTechnique] : ['Description de la demande', r => r.natureTravaux];
    const base = isProj ? [num, ['Client', client[1], 32], ['Projet', projet[1], 40], ['Marque', r => r.marque, 24], created]
                        : [num, client, projet, created];
    const cols = [...base, detail, status];
    doc.addPage(); title(`ASVS — Rapport du service ${isProj ? 'Projet' : g.name}`); y -= 4;
    y = drawCards(g, y, 5) + 5;
    kpiBand(g.counts);
    section('Tickets en cours', g.cours, cols);
    section('Tickets en attente', g.attente, cols);
    section('Nouveaux tickets', g.neuf, cols);
    section('Tickets terminés', g.done, isProj ? [...base.slice(0, -1), closed, detail, status] : [num, client, projet, closed, detail, status]);
    if (g.autres.length) section('Tickets annulés ou au statut non reconnu', g.autres, cols);
    const due = ['Date prévue', r => r.datePrevue && fmtDate(r.datePrevue), 24];
    section(`Tickets planifiés, semaine du ${fmtDate(week)} au ${fmtDate(addDays(week, 6))}`, g.planned,
      [...base.slice(0, -1), due, detail, status]);

    // Synthèse du service
    const topClients = groupRows(g.open, r => r.client).sort((a,b) => b.rows.length - a.rows.length).slice(0, 3)
      .map(c => `${c.label} (${c.rows.length})`).join(', ');
    const oldest = g.open.filter(r => r.dateDebut).sort((a,b) => a.dateDebut - b.dateDebut)[0];
    const lines = [
      `${g.done.length} ticket(s) terminé(s) sur ${g.counts[0]}, taux de réalisation : ${pct(g.rate)}.`,
      `Reste à traiter : ${g.open.length} (${g.cours.length} en cours, ${g.attente.length} en attente, ${g.neuf.length} nouveau(x)).`,
      g.late.length ? `${g.late.length} ticket(s) ouvert(s) ont dépassé leur échéance.` : 'Aucun ticket ouvert avec une échéance dépassée.',
      oldest && `Plus ancienne demande ouverte : ${oldest.client || '—'}, créée le ${fmtDate(oldest.dateDebut)}.`,
      topClients && `Clients avec le plus de tickets ouverts : ${topClients}.`,
      `${g.planned.length} ticket(s) planifié(s) pour la semaine du ${fmtDate(week)}.`
    ].filter(Boolean).flatMap(l => doc.setFontSize(9).splitTextToSize('• ' + l, 260));
    const h = 10 + lines.length * 4.6;
    y += 8; if (y + h > 194){ doc.addPage(); y = 15; }
    doc.setFillColor(...RH_PALE); doc.rect(14, y, 269, h, 'F');
    const top = y;
    y = top + 6; text(`Synthèse – ${g.name}`, 11, RH_RED, 18, { bold:true });
    y = top + 11.5; lines.forEach(l => { text(l, 9, [40,40,40], 18); y += 4.6; });
    y = top + h;
  });

  // En-tête et pied de page
  const longDate = to.toLocaleDateString('fr-FR', { day:'numeric', month:'long', year:'numeric' });
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++){
    doc.setPage(p);
    y = 203; text((all ? `Périmètre : tous les tickets importés au ${fmtDate(new Date())}` : `Période des interventions terminées : du ${fmtDate(from)} au ${fmtDate(to)}`) + `  |  Situation au ${longDate}`, 7.5, RH_GREY);
    text(`Page ${p} / ${pages}`, 7.5, RH_GREY, 283, { align:'right' });
  }

  doc.save(`ASVS_Rapport_Services_${toISO(from)}_${toISO(to)}.pdf`);
  const notes = [];
  if (undated) notes.push(`${undated} terminé(s) sans date de clôture, affiché(s) avec « — »`);
  if (unknown) notes.push(`${unknown} ticket(s) au statut non reconnu, non compté(s)`);
  if (!groups.some(g => g.planned.length)) notes.push('aucun ticket planifié coché pour cette semaine');
  if (!tiles) notes.push('carte simplifiée (fond en ligne indisponible)');
  toast('Rapport généré.' + (notes.length ? ' ' + notes.join(' ; ') + '.' : ''), unknown ? 'err' : 'ok');
}

rhEl('rhCard').addEventListener('change', e => {
  if (e.target.dataset.key) return rhTogglePlan(e.target.dataset.key, e.target.checked);
  if (e.target.id === 'rhType' || e.target.id === 'rhRef') rhUpdatePeriod();
  if (e.target.id === 'rhSemaine' || e.target.closest('#rhServices')) rhRenderList();
});
rhEl('rhSearch').addEventListener('input', rhRenderList);
