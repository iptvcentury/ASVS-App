
const PAGES_LIST = [
  { key: 'dashboard', label: 'Vue générale' },
  { key: 'tickets', label: 'Vue Tickets' },
  { key: 'equipes', label: 'Activité des services' },
  { key: 'productivite', label: 'Productivité par service' },
  { key: 'demandeurs', label: 'Demandes & priorités' },
  { key: 'marques', label: 'Marques & systèmes' },
  { key: 'delais', label: 'Suivi des délais' },
  { key: 'clients', label: 'Clients & projets' },
  { key: 'diagnostics', label: 'Diagnostics SAV' },
  { key: 'comparaison', label: 'Comparaison' },
  { key: 'ia', label: 'Synthèse générale' },
  { key: 'rapports', label: 'Rapports & exports' },
  { key: 'import', label: 'Importation Excel' },
  { key: 'parametres', label: 'Paramètres' }
];

const DASH_LABELS = {
    dashboard: [
    { id:'kpiDashboard', label:'Indicateurs clés (KPIs)' },
    { id:'chMap', label:'Carte des interventions' },
    { id:'chStatut', label:'Répartition par statut' },
    { id:'chMensuel', label:'Évolution mensuelle' },
    { id:'chTermVsCours', label:'Terminés / En cours' },
    { id:'chHebdo', label:'Évolution hebdomadaire' },
    { id:'chType', label:'Nature de demande' },
    { id:'chEquipe', label:'Par service technique' },
    { id:'chClient', label:'Top clients' },
    { id:'chPrioriteGlobal', label:'Répartition par priorité' },
    { id:'chMarqueGlobal', label:'Répartition par marque' }
	],
	tickets: [
    { id: 'kpiTickets', label: 'Indicateurs clés' },
    { id: 'ticketsFilters', label: 'Barre de recherche & filtres' },
    { id: 'ticketsTable', label: 'Table des tickets' }
  
  ],
  diagnostics: [
    { id:'kpiDiag', label:'Indicateurs clés (Diagnostics)' },
    { id:'dashDiagGarantieMarque', label:'Statut Garantie & Marques' },
    { id:'dashDiagProduitTech', label:'Produits & Techniciens' },
    { id:'dashDiagEvol', label:'Évolution mensuelle' },
    { id:'dashDiagTable', label:'Liste détaillée des diagnostics' }
  ],
  equipes: [
    { id:'kpiEquipes', label:'Indicateurs clés' },
    { id:'dashEqVolTaux', label:'Volume & taux d\'achèvement' },
    { id:'dashEqTable', label:'Tableau de synthèse par service' }
  ],
  productivite: [
    { id:'kpiProd', label:'Indicateurs clés' },
    { id:'dashProdClassTaux', label:'Classement & taux d\'achèvement' },
    { id:'dashProdEvolCharge', label:'Évolution & charge de travail' },
    { id:'dashProdTable', label:'Détail par service' },
    { id:'dashProdAlerts', label:'Points d\'attention' }
  ],
  demandeurs: [
    { id:'kpiDemandeurs', label:'Indicateurs clés' },
    { id:'dashDemTopSrv', label:'Top demandeurs & services' },
    { id:'dashDemNatPrio', label:'Nature & priorité' },
    { id:'dashDemRetardNP', label:'Taux de retard & nature×priorité' },
    { id:'dashDemTable', label:'Synthèse par demandeur' },
    { id:'dashDemTableSrv', label:'Synthèse par service demandeur' },
    { id:'dashDemText', label:'Analyse textuelle des commentaires' }
  ],
  marques: [
    { id:'kpiMarques', label:'Indicateurs clés' },
    { id:'dashMarqRepart', label:'Répartition par marque & système' },
    { id:'dashMarqTauxRetard', label:'Taux d\'achèvement & retard' },
    { id:'dashMarqCombo', label:'Combinaisons marque × système' },
    { id:'dashMarqTable', label:'Synthèse par marque' },
    { id:'dashMarqTableSys', label:'Synthèse par système' },
    { id:'dashMarqMatrice', label:'Matrice marque × système' },
    { id:'dashMarqText', label:'Analyse textuelle du suivi technique' }
  ],
  delais: [
    { id:'kpiDelais', label:'Indicateurs clés' },
    { id:'dashDelEqMoy', label:'Retards par service & délai moyen' },
    { id:'dashDelClient', label:'Retards par client' },
    { id:'dashDelAttente', label:'Tickets en attente prolongée' },
    { id:'dashDelCritiques', label:'Tickets critiques' }
  ],
  clients: [
    { id:'kpiClients', label:'Indicateurs clés' },
    { id:'dashCliTop', label:'Top clients & projets' },
    { id:'dashCliGeoNat', label:'Répartition géographique & nature' },
    { id:'dashCliTable', label:'Synthèse par client' },
    { id:'dashCliHisto', label:'Historique détaillé' }
  ],
  comparaison: [
    { id:'dashCmpForm', label:'Formulaire de comparaison' },
    { id:'dashCmpRes', label:'Résultats comparés' },
    { id:'dashCmpCharts', label:'Graphiques comparés' }
  ],
  ia: [
    { id:'iaContent', label:'Synthèse générale (bloc unique)' }
  ]
};

const SETTINGS = Object.assign({
  dureeUnite: 'jours', objectifAchevement: 80, seuilAttenteJours: 15, organisation: 'ASVS — Direction Technique',
  visiblePages: PAGES_LIST.map(p => p.key),
  dashLayout: {},
  visibleColumnsInterv: null,
  visibleColumnsDiag: null
}, loadJSON('ti_settings') || {});

(function mergeSettings(){
  const allPageKeys = PAGES_LIST.map(p => p.key);
  const existing = Array.isArray(SETTINGS.visiblePages) ? SETTINGS.visiblePages : [];
  SETTINGS.visiblePages = [...new Set([...allPageKeys, ...existing])];
  if (!SETTINGS.visiblePages.includes('parametres')) SETTINGS.visiblePages.push('parametres');
  if (!SETTINGS.dashLayout || typeof SETTINGS.dashLayout !== 'object') SETTINGS.dashLayout = {};
  Object.keys(DASH_LABELS).forEach(pageKey => {
    const defaults = DASH_LABELS[pageKey].map(i => i.id);
    if (!Array.isArray(SETTINGS.dashLayout[pageKey]) || !SETTINGS.dashLayout[pageKey].length){
      SETTINGS.dashLayout[pageKey] = defaults.slice();
    }
  });
})();

(function migrateDashboardWidgets() {
  let order = SETTINGS.dashLayout.dashboard;
  if (!order) return;
  
  if (order.includes('dashMapStatut') || order.includes('dashMensuelTermVsCours')) {
    let newOrder = ['kpiDashboard'];
    order.forEach(id => {
      if (id === 'kpiDashboard') return;
      if (id === 'dashMapStatut') { newOrder.push('chMap', 'chStatut'); }
      else if (id === 'dashMensuelTermVsCours') { newOrder.push('chMensuel', 'chTermVsCours'); }
      else if (id === 'dashHebdoType') { newOrder.push('chHebdo', 'chType'); }
      else if (id === 'dashEquipeClient') { newOrder.push('chEquipe', 'chClient'); }
      else if (id === 'dashPrioMarque') { newOrder.push('chPrioriteGlobal', 'chMarqueGlobal'); }
      else { newOrder.push(id); }
    });
    SETTINGS.dashLayout.dashboard = newOrder;
    if (typeof saveJSON === 'function') saveJSON('ti_settings', SETTINGS);
  }
})();


/* ============================================================
   Colonnes visibles
   ============================================================ */
function initVisibleColumns(){
  if (!Array.isArray(SETTINGS.visibleColumnsInterv)){
    SETTINGS.visibleColumnsInterv = FIELDS.map(f => f.key);
  }
  if (!Array.isArray(SETTINGS.visibleColumnsDiag)){
    SETTINGS.visibleColumnsDiag = FIELDS_DIAG.map(f => f.key);
  }
}function getVisibleFieldsInterv(){
  const set = new Set(SETTINGS.visibleColumnsInterv || []);
  return FIELDS.filter(f => set.has(f.key));
}
function getVisibleFieldsDiag(){
  const set = new Set(SETTINGS.visibleColumnsDiag || []);
  return FIELDS_DIAG.filter(f => set.has(f.key));
}
function fieldValue(r, f){
  const v = r[f.key];
  if (v == null || v === '') return '';
  if (v instanceof Date) return fmtDate(v);
  return String(v);
}

// Stockage local des notes par ticket
let TICKET_NOTES = loadJSON('ti_notes') || {};

const STATE = {
  page: 'dashboard',
  records: [],
  diagRecords: [],
  imports: [],
  diagImports: [],
  filters: { from:null, to:null, equipe:'', demandeur:'', serviceDemandeur:'', client:'', projet:'', type:'', priorite:'', marque:'', statut:'', ville:'', validationBU:'' },
  charts: {},
  workbook: null, sheetNames: [], sheetName: null, aoa: [], headerRowIndex: 0, headers: [], mapping: {}, fileName: '',
  diagWorkbook: null, diagSheetNames: [], diagSheetName: null, diagAoa: [], diagHeaderRowIndex: 0, diagHeaders: [], diagMapping: {}, diagFileName: '',
  importTab: 'interventions',
  colsTab: 'interv',
  drillRows: [], drillFiltered: [], drillType: 'interventions',
  ticketsSort: { key: 'dateDebut', dir: 'desc' },
  ticketsPage: 1,
  ticketsPageSize: +(loadJSON('ti_tickets_pagesize') || 50),
};

const PALETTE = ['#E3000F', '#2196F3', '#4CAF50', '#FF9800', '#9C27B0', '#00BCD4', '#FF5722', '#8BC34A', '#FFC107', '#607D8B', '#795548', '#CDDC39'];
const STATUT_COLORS = { 'Terminé':'#4CAF50', 'En cours':'#2196F3', 'En attente':'#FF9800', 'Nouveau':'#9C27B0', 'En retard':'#E3000F', 'Annulé':'#9E9E9E', 'Non renseigné':'#BDBDBD' };
const PRIORITY_COLORS_MAP = [
  { test: /(criti|urgent|p1|tres haute)/, color: '#E3000F' },
  { test: /(haute|high|p2)/, color: '#FF9800' },
  { test: /(norm|moyen|medium|p3|standard)/, color: '#2196F3' },
  { test: /(bass|low|p4|faible)/, color: '#9E9E9E' }
];
function priorityColor(p){
  const n = norm(p);
  for (const k of PRIORITY_COLORS_MAP) if (k.test.test(n)) return k.color;
  return '#BDBDBD';
}

const FIELDS = [
  { key:'id', label:'N° ticket (TicketID)', synonyms:['id','reference','ref','code','numero','num','ticket','ticketid','n ticket','n intervention'] },
  { key:'dateDebut', label:'Date de création', synonyms:['datecreation','date creation','creation','date de creation','date demande','date debut','debut','date ouverture','date reception'] },
  { key:'demandeur', label:'Nom du demandeur', synonyms:['nomdemandeur','nom demandeur','demandeur'] },
  { key:'serviceDemandeur', label:'Service demandeur', synonyms:['servicedemandeur','service demandeur','service emetteur'] },
  { key:'client', label:'Client (société)', synonyms:['clientsociete','client societe','client','societe','entreprise','customer','compte'] },
  { key:'nomClient', label:'Contact client', synonyms:['nomclient','nom client','contact','contact client'] },
  { key:'fonctionClient', label:'Fonction du contact client', synonyms:['fonctionclient','fonction client','fonction'] },
  { key:'telClient', label:'Téléphone du contact', synonyms:['telclient','tel client','telephone','tel','phone'] },
  { key:'emailClient', label:'Email du contact', synonyms:['emailclient','email client','email','mail','courriel'] },
  { key:'projet', label:'Projet / Chantier', synonyms:['projet','chantier','affaire','project','dossier','site','operation'] },
  { key:'localisation', label:'Ville / Localisation', synonyms:['ville','localisation','region','zone','adresse','lieu','secteur','city','agence'] },
  { key:'systeme', label:'Système', synonyms:['systeme','system','plateforme'] },
  { key:'marque', label:'Marque', synonyms:['marque','brand','constructeur'] },
  { key:'typeIntervention', label:'Nature de la demande', synonyms:['naturedemande','nature demande','nature','type intervention','type','categorie','prestation','famille','objet'] },
  { key:'natureTravaux', label:'Description de la demande', synonyms:['descriptiondemande','description demande','description','libelle','tache','detail','designation','motif','travaux'] },
  { key:'datePrevue', label:'Date souhaitée / échéance', synonyms:['datesouhaitee','date souhaitee','echeance','date prevue','date planifiee','deadline','delai','date butoir','date limite','date cible'] },
  { key:'priorite', label:'Priorité', synonyms:['priorite','priority','urgence','criticite','niveau'] },
  { key:'validationBU', label:'Validation Chef BU', synonyms:['validation chef bu','validationchefbu','validation bu','validation'] },
  { key:'statut', label:'Statut (TECH Statut)', synonyms:['tech statut','statut technique','techstatut','statut tech','statut','status','etat','avancement','situation'] },
  { key:'equipe', label:'Service technique assigné', synonyms:['tech sevice assigne','tech service assigne','service assigne','sevice assigne','equipe technique','equipe','team','groupe','cellule','brigade','atelier','service technique','service'] },
  { key:'dateAffectation', label:"Date d'affectation", synonyms:['tech dateaffectation','dateaffectation','date affectation','affectation'] },
  { key:'dateFin', label:'Date de clôture', synonyms:['tech datecloture','datecloture','date cloture','date fin','fin','date realisation','date fin travaux','end','end date','cloture','date achevement'] },
  { key:'duree', label:'Durée de traitement (jours)', synonyms:['tech delaisjourtrait','delaisjourtrait','delais jour trait','delais de traitement','duree intervention','duree','temps','duration','nombre de jours'] },
  { key:'suiviTechnique', label:'Suivi traitement technique', synonyms:['tech suivi traitement technique','suivi traitement technique','suivi technique','tech suivi','suivi du traitement','suivi traitement','traitement technique'] },
  { key:'commentairesDemandeur', label:'Commentaires et retour demandeur', synonyms:['demandeur commentaires et retour demandeur','demandeur commentaires retour demandeur','commentaires et retour demandeur','commentaire demandeur','retour demandeur','commentaires demandeur','commentaires retour','retour du demandeur'] }
];

const FIELDS_DIAG = [
  { key:'id', label:'N° ticket (TicketID)', synonyms:['id','reference','ref','code','numero','num','ticket','ticketid','n ticket'] },
  { key:'dateCreation', label:'Date de création', synonyms:['datecreation','date creation','creation','date de creation','date demande'] },
  { key:'societe', label:'Société (Client)', synonyms:['societe','client','entreprise','customer','compte'] },
  { key:'demandeur', label:'Nom du demandeur', synonyms:['nomdemandeur','nom demandeur','demandeur'] },
  { key:'tel', label:'Téléphone', synonyms:['teldemandeur','tel demandeur','telephone','tel','phone'] },
  { key:'produit', label:'Produit', synonyms:['produit','article','materiel','equipement'] },
  { key:'marque', label:'Marque', synonyms:['marque','brand','constructeur'] },
  { key:'reference', label:'Référence', synonyms:['reference','ref','modele'] },
  { key:'numSerie', label:'N° de série', synonyms:['numserie','numero serie','n serie','serial','sn'] },
  { key:'statutGarantie', label:'Statut Garantie', synonyms:['statutgarantie','statut garantie','garantie','warranty'] },
  { key:'probleme', label:'Problème déclaré', synonyms:['problemedeclare','probleme declare','probleme','panne','defaut'] },
  { key:'technicien', label:'Technicien en charge', synonyms:['technicienencharge','technicien en charge','technicien','tech','assigned'] },
  { key:'diagnostic', label:'Diagnostic', synonyms:['diagnostic','analyse'] },
  { key:'action', label:'Action prise', synonyms:['actionprise','action prise','action','resolution'] },
  { key:'dateTraitement', label:'Date de traitement', synonyms:['datetraitement','date traitement','date resolution'] },
  { key:'duree', label:'Durée', synonyms:['duree','duration','temps','delai'] }
];
