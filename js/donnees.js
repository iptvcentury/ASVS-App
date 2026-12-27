


function buildDiagRecords(aoa, headerRowIndex, headers, mapping){
  const out = [];
  for (let i = headerRowIndex + 1; i < aoa.length; i++){
    const raw = aoa[i];
    if (!raw || raw.every(c => c == null || c === '')) continue;
    const get = f => { const idx = mapping[f]; return (idx == null || idx < 0) ? null : raw[idx]; };
    const txt = f => { const v = get(f); return (v == null || v === '') ? '' : String(v).trim(); };
    const dateCreation = parseDate(get('dateCreation'));
    const dateTraitement = parseDate(get('dateTraitement'));
    let dureeJours = null;
    if (dateCreation && dateTraitement) dureeJours = Math.max(0, daysBetween(dateCreation, dateTraitement));
    else dureeJours = convertDuration(get('duree'));
    let id = txt('id');
    if (id.startsWith('=')) id = '';
    out.push({
      _row: i, id, dateCreation, dateTraitement,
      societe: txt('societe'), demandeur: txt('demandeur'), tel: txt('tel'),
      produit: txt('produit'), marque: txt('marque'), reference: txt('reference'), numSerie: txt('numSerie'),
      statutGarantie: txt('statutGarantie'), probleme: txt('probleme'), technicien: txt('technicien'),
      diagnostic: txt('diagnostic'), action: txt('action'),
      duree: get('duree'), dureeJours,
      mois: dateCreation ? monthKey(dateCreation) : null,
      dateRef: dateCreation || dateTraitement || null
    });
  }
  return out;
}

const STATUT_LABELS = { TERMINE:'Terminé', EN_COURS:'En cours', ATTENTE:'En attente', NOUVEAU:'Nouveau', ANNULE:'Annulé', INCONNU:'Non renseigné' };

function categorizeStatut(raw){
  const n = norm(raw);
  if (!n) return 'INCONNU';
  // 1. Annulé
  if (/(annul|cancel|abandon|abort|rejet|refus)/.test(n)) return 'ANNULE';
  if (/(nouveau|new)/.test(n)) return 'NOUVEAU';
  // 2. Attente explicite (priorité haute)
  if (/(non demarr|pas demarr|a traiter|a planifier|en attente)/.test(n)) return 'ATTENTE';

  // 3. Négations : on retire « non terminé », « pas résolu », « inachevé »…
  const negation = /\b(?:(?:non|pas|not|jamais)(?: encore)? (?:ete )?(?:termine|cloture|clos|realise|acheve|complete|done|closed|livre|solde|fini|resolu|resolved|valide|traite)\w*|(?:inacheve|incomplet|incomplete|irresolu|unresolved|invalide)\w*|pas encore)\b/g;
  const reste = n.replace(negation, ' ');
  const estNegatif = reste !== n;

  // 4. « En cours de validation / clôture » n'est pas encore terminé
  if (/\b(en cours|encours|en traitement)\b/.test(reste)) return 'EN_COURS';
  // 5. Terminé (testé sur le texte sans les négations)
  if (/(termin|clotur|clos|realis|achev|complete|done|closed|livre|solde|fini|resolu|resolved|valid)/.test(reste)) return 'TERMINE';
  if (/\btraite\b/.test(reste)) return 'TERMINE';
  // 6. En cours
  if (/(cours|demarr|started|ongoing|affect|pris en charge|actif)/.test(reste)) return 'EN_COURS';
  // 7. Attente : négation seule ou libellé générique
  if (estNegatif || /(attente|pending|planifi|programm|prevu|todo|faire|ouvert|bloque|recu|enregistr|traiter)/.test(reste)) return 'ATTENTE';
  return 'INCONNU';
}
function convertDuration(v){
  const n = parseNumber(v);
  if (n == null) return null;
  if (SETTINGS.dureeUnite === 'minutes') return n / 1440;
  if (SETTINGS.dureeUnite === 'heures')  return n / 24;
  return n;
}
function buildRecords(aoa, headerRowIndex, headers, mapping){
  const today = startOfDay(new Date());
  const out = [];
  for (let i = headerRowIndex + 1; i < aoa.length; i++){
    const raw = aoa[i];
    if (!raw || raw.every(c => c == null || c === '')) continue;
    const get = f => { const idx = mapping[f]; return (idx == null || idx < 0) ? null : raw[idx]; };
    const txt = f => { const v = get(f); return (v == null || v === '') ? '' : String(v).trim(); };
    const dateDebut = parseDate(get('dateDebut'));
    const dateFin = parseDate(get('dateFin'));
    const datePrevue = parseDate(get('datePrevue'));
    const dateAffectation = parseDate(get('dateAffectation'));
    let statut = categorizeStatut(get('statut'));
    if (statut === 'INCONNU'){
      if (dateFin) statut = 'TERMINE';
      else if (dateAffectation) statut = 'EN_COURS';
      else if (dateDebut || datePrevue) statut = 'ATTENTE';
    }
    let dureeJours = null;
    if (dateAffectation && dateFin) dureeJours = Math.max(0, daysBetween(dateAffectation, dateFin));
    else if (dateDebut && dateFin) dureeJours = Math.max(0, daysBetween(dateDebut, dateFin));
    else { const dc = convertDuration(get('duree')); if (dc != null) dureeJours = Math.max(0, dc); }
    const enRetard = (statut === 'EN_COURS' || statut === 'ATTENTE') && datePrevue && datePrevue < today;
    const horsDelai = statut === 'TERMINE' && datePrevue && dateFin && dateFin > datePrevue;
    const joursRetard = enRetard ? Math.round(daysBetween(datePrevue, today)) : 0;
    const refAttente = dateDebut || datePrevue;
    const joursAttente = (statut === 'ATTENTE' && refAttente) ? Math.round(daysBetween(refAttente, today)) : null;
    let id = txt('id');
    if (id.startsWith('=')) id = '';
    out.push({
      _row: i, id, demandeur: txt('demandeur'), serviceDemandeur: txt('serviceDemandeur'),
      nomClient: txt('nomClient'), fonctionClient: txt('fonctionClient'),
      telClient: txt('telClient'), emailClient: txt('emailClient'),
      client: txt('client'), projet: txt('projet'), localisation: txt('localisation'),
      systeme: txt('systeme'), marque: txt('marque'),
      typeIntervention: txt('typeIntervention'), natureTravaux: txt('natureTravaux'),
      priorite: txt('priorite'), validationBU: txt('validationBU'), equipe: txt('equipe'),
      suiviTechnique: txt('suiviTechnique'), commentairesDemandeur: txt('commentairesDemandeur'),
      dateDebut, dateAffectation, dateFin, datePrevue,
      statut, statutLabel: STATUT_LABELS[statut], dureeJours,
      enRetard: !!enRetard, horsDelai: !!horsDelai, joursRetard, joursAttente,
      mois: dateDebut ? monthKey(dateDebut) : (dateFin ? monthKey(dateFin) : null),
      semaine: dateDebut ? toISO(weekStart(dateDebut)) : null,
      dateRef: dateDebut || dateFin || datePrevue || null
    });
  }
  return out;
}

function filtered(){
  const f = STATE.filters;
  return STATE.records.filter(r => {
    const d = r.dateRef;
    if (f.from && (!d || d < f.from)) return false;
    if (f.to && (!d || d > f.to)) return false;
    if (f.equipe && r.equipe !== f.equipe) return false;
    if (f.demandeur && r.demandeur !== f.demandeur) return false;
    if (f.serviceDemandeur && r.serviceDemandeur !== f.serviceDemandeur) return false;
    if (f.client && r.client !== f.client) return false;
    if (f.projet && r.projet !== f.projet) return false;
    if (f.type && r.typeIntervention !== f.type) return false;
    if (f.priorite && r.priorite !== f.priorite) return false;
    if (f.marque && r.marque !== f.marque) return false;
    if (f.ville && r.localisation !== f.ville) return false;
    
    // --- LOGIQUE DE VALIDATION ROBUSTE ---
    if (f.validationBU) {
      if (f.validationBU === '__EMPTY__') {
        if (r.validationBU && String(r.validationBU).trim() !== '') return false;
      } else {
        if (norm(r.validationBU) !== norm(f.validationBU)) return false; 
      }
    }

    if (f.statut){
      if (f.statut === 'RETARD'){ if (!r.enRetard) return false; }
      else if (r.statut !== f.statut) return false;
    }
    return true;
  });
}

function filteredDiag(){
  const f = STATE.filters;
  return STATE.diagRecords.filter(r => {
    const d = r.dateRef;
    if (f.from && (!d || d < f.from)) return false;
    if (f.to && (!d || d > f.to)) return false;
    if (f.client && r.societe !== f.client) return false;
    if (f.marque && r.marque !== f.marque) return false;
    if (f.demandeur && r.demandeur !== f.demandeur) return false;
    return true;
  });
}

function metrics(rows){
  const total = rows.length;
  const termines = rows.filter(r => r.statut === 'TERMINE');
  const enCours = rows.filter(r => r.statut === 'EN_COURS');
  const attente = rows.filter(r => r.statut === 'ATTENTE');
  const nouveaux = rows.filter(r => r.statut === 'NOUVEAU'); // <-- DÉCLARATION AJOUTÉE ICI
  const annules = rows.filter(r => r.statut === 'ANNULE');
  const retards = rows.filter(r => r.enRetard);
  const actifs = total - annules.length;
  const avecDelai = termines.filter(r => r.datePrevue && r.dateFin);
  const dansDelais = avecDelai.filter(r => r.dateFin <= r.datePrevue);
  const horsDelais = avecDelai.length - dansDelais.length;
  const durees = rows.map(r => r.dureeJours).filter(v => v != null && !isNaN(v) && v >= 0);
  return {
    total, termines: termines.length, enCours: enCours.length, attente: attente.length,
    nouveaux: nouveaux.length,
    annules: annules.length, retards: retards.length, actifs,
    tauxAch: actifs > 0 ? termines.length / actifs * 100 : null,
    avecDelai: avecDelai.length, dansDelais: dansDelais.length, horsDelais,
    tauxDelais: avecDelai.length ? dansDelais.length / avecDelai.length * 100 : null,
    dureeMoy: durees.length ? durees.reduce((a, b) => a + b, 0) / durees.length : null,
    nDuree: durees.length,
    services: new Set(rows.map(r => r.equipe).filter(Boolean)).size,
    demandeurs: new Set(rows.map(r => r.demandeur).filter(Boolean)).size,
    servicesDemandeurs: new Set(rows.map(r => r.serviceDemandeur).filter(Boolean)).size,
    clients: new Set(rows.map(r => r.client).filter(Boolean)).size,
    projets: new Set(rows.map(r => r.projet).filter(Boolean)).size,
    marques: new Set(rows.map(r => r.marque).filter(Boolean)).size,
    systemes: new Set(rows.map(r => r.systeme).filter(Boolean)).size
  };
}

function metricsDiag(rows){
  const total = rows.length;
  const enGarantie = rows.filter(r => /(garantie|oui|en garantie)/i.test(r.statutGarantie || '') && !/(hors|non)/i.test(r.statutGarantie || '')).length;
  const horsGarantie = rows.filter(r => /(hors|non|no)/i.test(r.statutGarantie || '')).length;
  const durees = rows.map(r => r.dureeJours).filter(v => v != null && !isNaN(v) && v >= 0);
  return {
    total, enGarantie, horsGarantie,
    tauxGarantie: total > 0 ? enGarantie / total * 100 : null,
    dureeMoy: durees.length ? durees.reduce((a, b) => a + b, 0) / durees.length : null,
    nDuree: durees.length,
    techniciens: new Set(rows.map(r => r.technicien).filter(Boolean)).size,
    produits: new Set(rows.map(r => r.produit).filter(Boolean)).size,
    marques: new Set(rows.map(r => r.marque).filter(Boolean)).size,
    societes: new Set(rows.map(r => r.societe).filter(Boolean)).size
  };
}
function groupRows(rows, keyFn, limit){
  const map = new Map();
  rows.forEach(r => {
    const k = keyFn(r) || 'Non renseigné';
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  });
  let arr = [...map.entries()].map(([label, rs]) => ({ label, rows: rs, count: rs.length }));
  arr.sort((a, b) => b.count - a.count);
  if (limit) arr = arr.slice(0, limit);
  return arr;
}

Chart.defaults.font.family = '"Inter","Segoe UI",system-ui,sans-serif';
Chart.defaults.font.size = 11.5;
Chart.defaults.color = '#7a6b6b';
