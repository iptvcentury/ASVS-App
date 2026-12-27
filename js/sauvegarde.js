
/* ============================================================
   Portabilité de la configuration (export/import JSON — config uniquement)
   ============================================================ */
function updatePortabilityInfo(){
  const info = $('#settingsPortabilityInfo');
  if (!info) return;
  const nI = (SETTINGS.visibleColumnsInterv || []).length;
  const nD = (SETTINGS.visibleColumnsDiag || []).length;
  const hasAny = !!localStorage.getItem('ti_settings');
  info.innerHTML = hasAny
    ? `Configuration enregistrée localement · <b>${nI}</b> colonne(s) Interventions · <b>${nD}</b> colonne(s) Diagnostics · <b>${SETTINGS.visiblePages.length}</b> page(s) · Objectif : <b>${SETTINGS.objectifAchevement} %</b> · Seuil d'attente : <b>${SETTINGS.seuilAttenteJours} j</b>`
    : `Aucune configuration personnalisée — les valeurs par défaut sont utilisées.`;
}

/* ============================================================================
   Sauvegarde et Restauration Complète (Données + Paramètres)
   ========================================================================== */
function exportFullBackup(){
  try {
    showLoader('Création de la sauvegarde...');
    setTimeout(() => {
      const backupData = {
        app: 'ASVS-TECHNICAL-INSIGHTS',
        type: 'full-backup',
        version: '1.0',
        date: new Date().toISOString(),
        data: {
          records: STATE.records.map(serializeRecord),
          diagRecords: STATE.diagRecords.map(serializeDiag),
          imports: STATE.imports,
          diagImports: STATE.diagImports,
          settings: SETTINGS,
          notes: TICKET_NOTES,
          plan: loadJSON('ti_plan_hebdo') || {}
        }
      };
      
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ASVS_Sauvegarde_' + toISO(new Date()) + '.json';
      a.click();
      URL.revokeObjectURL(a.href);
      
      hideLoader();
      toast('Sauvegarde complète générée avec succès.', 'ok');
	  localStorage.setItem('ti_last_backup', Date.now().toString());
    }, 100);
  } catch (err) {
    hideLoader();
    toast('Erreur lors de la sauvegarde : ' + err.message, 'err');
  }
}

function importFullBackup(file){
  if (!file) return;
  showLoader('Restauration de la sauvegarde...');
  
  const reader = new FileReader();
  reader.onload = e => {
    setTimeout(() => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.app !== 'ASVS-TECHNICAL-INSIGHTS' || !data.data) {
          throw new Error("Le fichier sélectionné n'est pas une sauvegarde ASVS valide.");
        }
        
        // Restauration des données
        if (data.data.records) STATE.records = data.data.records.map(deserializeRecord);
        if (data.data.diagRecords) STATE.diagRecords = data.data.diagRecords.map(deserializeDiag);
        if (data.data.imports) STATE.imports = data.data.imports;
        if (data.data.diagImports) STATE.diagImports = data.data.diagImports;
        if (data.data.notes) TICKET_NOTES = data.data.notes;
        
        if (data.data.settings) {
          Object.assign(SETTINGS, data.data.settings);
          initVisibleColumns();
        }

        // Sauvegarde locale et rafraîchissement
        saveJSON('ti_notes', TICKET_NOTES);
        if (data.data.plan) saveJSON('ti_plan_hebdo', data.data.plan);
        persist();
        populateFilters();
        
        hideLoader();
        toast('Sauvegarde restaurée avec succès.', 'ok');
        showPage('dashboard');
        
      } catch (err) {
        hideLoader();
        console.error(err);
        toast('Erreur de restauration : ' + err.message, 'err');
      }
    }, 100);
  };
  reader.readAsText(file);
}

function exportSettings(){
  const payload = {
    app: 'ASVS — Technical Insights by A. Bennouna',
    version: 1,
    type: 'configuration-only',
    exportedAt: new Date().toISOString(),
    note: 'Ce fichier contient UNIQUEMENT les paramètres. Les données Excel importées ne sont pas incluses.',
    settings: SETTINGS
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'asvs_config_' + toISO(new Date()) + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Configuration exportée (sans les données).', 'ok');
}

function importSettings(file){
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      // Accepte soit { settings: {...} }, soit directement un objet de paramètres
      const candidate = (data && typeof data === 'object' && data.settings && typeof data.settings === 'object')
        ? data.settings
        : data;
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)){
        throw new Error('Format JSON invalide');
      }
      // On n'importe QUE les clés de configuration connues (on ignore tout le reste,
      // y compris d'éventuels records/imports présents dans un ancien fichier).
      const allowedKeys = ['dureeUnite','objectifAchevement','seuilAttenteJours','organisation',
                           'visiblePages','dashLayout','visibleColumnsInterv','visibleColumnsDiag'];
      allowedKeys.forEach(k => {
        if (k in candidate) SETTINGS[k] = candidate[k];
      });
      // Réapplication des valeurs par défaut pour les clés absentes
      if (!Array.isArray(SETTINGS.visiblePages)) SETTINGS.visiblePages = PAGES_LIST.map(p => p.key);
      if (!SETTINGS.dashLayout || typeof SETTINGS.dashLayout !== 'object') SETTINGS.dashLayout = {};
      // Fusion layouts
      Object.keys(DASH_LABELS).forEach(pageKey => {
        const defaults = DASH_LABELS[pageKey].map(i => i.id);
        if (!Array.isArray(SETTINGS.dashLayout[pageKey]) || !SETTINGS.dashLayout[pageKey].length){
          SETTINGS.dashLayout[pageKey] = defaults.slice();
        }
      });
      // Colonnes visibles
      initVisibleColumns();
      // Persister + rafraîchir l'UI
      saveJSON('ti_settings', SETTINGS);
      applyMenuVisibility();
      renderParametres();
      refreshCurrentPage();
      toast('Configuration importée avec succès.', 'ok');
    } catch (err){
      console.error(err);
      toast('Fichier de configuration invalide : ' + err.message, 'err');
    }
  };
  reader.onerror = () => toast('Erreur de lecture du fichier.', 'err');
  reader.readAsText(file);
}

window.resetAdminPassword = function() {
  if (!confirm("Voulez-vous vraiment réinitialiser le mot de passe ? L'application se rechargera et vous devrez en créer un nouveau.")) return;
  localStorage.removeItem('ti_admin_hash');
  sessionStorage.removeItem('asvs_logged');
  location.reload();
};


function resetSettings(){
  if (!confirm('Réinitialiser tous les paramètres à leurs valeurs par défaut ?\n(Les données Excel importées et l\'historique des imports ne seront pas affectés.)')) return;
  localStorage.removeItem('ti_settings');
  // Reset en mémoire
  SETTINGS.dureeUnite = 'jours';
  SETTINGS.objectifAchevement = 80;
  SETTINGS.seuilAttenteJours = 15;
  SETTINGS.organisation = 'ASVS — Direction Technique';
  SETTINGS.visiblePages = PAGES_LIST.map(p => p.key);
  SETTINGS.dashLayout = {};
  SETTINGS.visibleColumnsInterv = FIELDS.map(f => f.key);
  SETTINGS.visibleColumnsDiag = FIELDS_DIAG.map(f => f.key);
  // Reconstruction des layouts par défaut
  Object.keys(DASH_LABELS).forEach(pageKey => {
    SETTINGS.dashLayout[pageKey] = DASH_LABELS[pageKey].map(i => i.id);
  });
  saveJSON('ti_settings', SETTINGS);
  applyMenuVisibility();
  renderParametres();
  refreshCurrentPage();
  toast('Paramètres réinitialisés.', 'ok');
}



function wireSettingsPortability(){
  const inp = $('#settingsFileInput');
  if (inp){
    inp.addEventListener('change', e => {
      if (e.target.files.length) importSettings(e.target.files[0]);
      e.target.value = '';
    });
  }
    const fullBackupInp = $('#fullBackupInput');
  if (fullBackupInp){
    fullBackupInp.addEventListener('change', e => {
      if (e.target.files.length) importFullBackup(e.target.files[0]);
      e.target.value = '';
    });
  }
}
