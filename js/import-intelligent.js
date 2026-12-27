
/* ============================================================
   IMPORT INTELLIGENT : Mémorisation des 2 fichiers Excel
   ============================================================ */
let fileHandleDB = null;

function initFileDB() {
  const req = indexedDB.open('ASVS_FileMemory', 1);
  req.onupgradeneeded = e => { e.target.result.createObjectStore('handles'); };
  req.onsuccess = e => { fileHandleDB = e.target.result; };
}

function saveFileHandle(handle, type) {
  if (!fileHandleDB) return;
  const tx = fileHandleDB.transaction('handles', 'readwrite');
  tx.objectStore('handles').put(handle, type + 'File');
}

function getFileHandle(type) {
  return new Promise(res => {
    if (!fileHandleDB) return res(null);
    const req = fileHandleDB.transaction('handles', 'readonly').objectStore('handles').get(type + 'File');
    req.onsuccess = () => res(req.result);
  });
}

async function verifyPermission(fileHandle) {
  const options = { mode: 'read' };
  if ((await fileHandle.queryPermission(options)) === 'granted') return true;
  if ((await fileHandle.requestPermission(options)) === 'granted') return true;
  return false;
}

async function openSmartImport() {
  if (!window.showOpenFilePicker) {
    showPage('import'); return;
  }

  // 1. Mémoriser la page où l'on se trouve pour y revenir après validation
  STATE.pageOrigineImport = STATE.page;

  // 2. Réduire la taille du modal pour cette occasion
  const modalEl = document.querySelector('.modal');
  if (modalEl) modalEl.style.maxWidth = '650px';

  $('#modalTitle').textContent = 'Mise à jour des fichiers Excel';
  const body = $('#modalBody');
  body.innerHTML = '<div style="text-align:center;padding:20px">Chargement de la mémoire...</div>';
  $('#modalBg').classList.add('open');

  const handleInterv = await getFileHandle('interventions');
  const handleDiag = await getFileHandle('diagnostics');

  body.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:15px;">
      
      <!-- INTERVENTIONS -->
      <div class="card" style="margin:0; padding:15px; border-left:3px solid var(--blue);">
        <h3 style="margin-bottom:10px; font-size:15px; color:var(--blue);">📋 Fichier Interventions</h3>
        <p class="muted" style="margin-bottom:15px; font-size:13px;">
          Mémorisé : <b>${handleInterv ? escapeHtml(handleInterv.name) : '<span style="color:var(--red)">Aucun</span>'}</b>
        </p>
        <div style="display:flex; gap:10px;" id="actions-interventions">
          <button class="btn sm" ${!handleInterv ? 'disabled' : ''} onclick="runSmartImport('interventions', false)">Mettre à jour</button>
          <button class="btn ghost sm" onclick="runSmartImport('interventions', true)">Changer de fichier...</button>
        </div>
      </div>

      <!-- DIAGNOSTICS -->
      <div class="card" style="margin:0; padding:15px; border-left:3px solid var(--green);">
        <h3 style="margin-bottom:10px; font-size:15px; color:var(--green);">🔧 Fichier Diagnostics SAV</h3>
        <p class="muted" style="margin-bottom:15px; font-size:13px;">
          Mémorisé : <b>${handleDiag ? escapeHtml(handleDiag.name) : '<span style="color:var(--red)">Aucun</span>'}</b>
        </p>
        <div style="display:flex; gap:10px;" id="actions-diagnostics">
          <button class="btn sm" style="background:var(--green)" ${!handleDiag ? 'disabled' : ''} onclick="runSmartImport('diagnostics', false)">Mettre à jour</button>
          <button class="btn ghost sm" onclick="runSmartImport('diagnostics', true)">Changer de fichier...</button>
        </div>
      </div>

    </div>
    
    <div style="margin-top:20px; text-align:right; border-top:1px solid var(--border); padding-top:15px;">
      <button class="btn ghost" onclick="closeModal()">Fermer</button>
    </div>
  `;
}

async function runSmartImport(type, forceChange) {
  const typeLabel = type === 'diagnostics' ? 'Diagnostics' : 'Interventions';
  const actionDiv = document.getElementById('actions-' + type);
  
  try {
    let handle = null;

    if (!forceChange) {
      handle = await getFileHandle(type);
      if (!handle) return;
      const hasPerm = await verifyPermission(handle);
      if (!hasPerm) forceChange = true;
    }

    if (forceChange || !handle) {
      const [newHandle] = await window.showOpenFilePicker({
        types: [{ description: 'Fichiers Excel', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'application/vnd.ms-excel': ['.xls'], 'text/csv': ['.csv'] } }]
      });
      handle = newHandle;
      saveFileHandle(handle, type);
    }

    if (actionDiv) actionDiv.innerHTML = '<span style="color:var(--blue); font-weight:bold; font-size:13px;">⏳ Lecture du fichier en cours...</span>';
    
    const file = await handle.getFile();
    const buffer = await file.arrayBuffer();
    const freshFile = new File([buffer], file.name, { type: file.type, lastModified: Date.now() });

    await handleFile(freshFile, type); 

    // --- NOUVEAU : Vérifier si les colonnes sont parfaitement reconnues ---
    const isDiag = type === 'diagnostics';
    const essentialKeys = isDiag ? ['id', 'dateCreation', 'technicien'] : ['id', 'dateDebut', 'statut'];
    const currentMapping = isDiag ? STATE.diagMapping : STATE.mapping;
    
    // On vérifie si les colonnes vitales sont associées
    const missing = essentialKeys.filter(k => currentMapping[k] === undefined || currentMapping[k] === null);

    if (actionDiv) {
      if (missing.length === 0) {
        // TOUT EST RECONNU : On propose le mode 1-Clic
        actionDiv.innerHTML = `
          <div style="background:#e5f5f2; padding:10px; border-radius:8px; width:100%;">
            <p style="color:#1d7a6d; font-weight:bold; margin:0 0 8px 0; font-size:13px;">✅ Fichier lu et colonnes reconnues !</p>
            <div style="display:flex; gap:8px;">
              <button class="btn sm" style="background:var(--green);" onclick="closeModal(); ${isDiag ? 'validateImportDiag()' : 'validateImport()'}">🚀 Mettre à jour directement</button>
              <button class="btn ghost sm" onclick="goToValidation('${type}')">Vérifier les colonnes</button>
            </div>
          </div>
        `;
      } else {
        // COLONNES MANQUANTES : On force la vérification
        actionDiv.innerHTML = `
          <div style="background:#fdece7; padding:10px; border-radius:8px; width:100%;">
            <p style="color:#c04a2c; font-weight:bold; margin:0 0 8px 0; font-size:13px;">⚠️ Attention : certaines colonnes n'ont pas été reconnues.</p>
            <button class="btn sm" onclick="goToValidation('${type}')">Continuer vers la validation</button>
          </div>
        `;
      }
    }

  } catch (err) {
    if (err.name !== 'AbortError') {
      console.error(err);
      if (actionDiv) actionDiv.innerHTML = `<span style="color:var(--red); font-size:13px;">❌ Erreur : ${err.message}</span>`;
    }
  }
}


function goToValidation(type) {
  closeModal();
  showPage('import');
  switchImportTab(type);
}
