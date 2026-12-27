/* ============================================================================
   TECHNICAL INSIGHTS by A. Bennouna — ASVS — v1.9
   + Visibilité des colonnes paramétrable
   + Portabilité de la configuration (export/import JSON — config uniquement)
   ========================================================================== */

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

/* ============================================================================
   Mode Plein Écran & Rappel de Sauvegarde
   ========================================================================== */
function toggleFullScreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err => {
      toast(`Erreur plein écran : ${err.message}`, 'err');
    });
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }
}

function checkAutoBackupReminder() {
  const lastBackup = localStorage.getItem('ti_last_backup');
  const now = Date.now();
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  
  // Si jamais sauvegardé, ou si > 7 jours et qu'il y a des données
  if ((!lastBackup || (now - parseInt(lastBackup) > sevenDays)) && STATE.records.length > 0) {
    setTimeout(() => {
      toast("⚠️ Cela fait plus de 7 jours sans sauvegarde. Pensez à télécharger la base dans Paramètres.", 'err');
    }, 2000); // Attendre 2 secondes après le chargement pour ne pas surcharger
  }
}

async function hashPassword(password) {
  const msgBuffer = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function doLogin(){
  const btn = document.getElementById('loginBtn');
  const p = document.getElementById('loginPass').value;
  const errorEl = document.getElementById('loginError');
  
  if (!p) return;
  
  // Désactiver le bouton le temps de la vérification
  if (btn) { btn.disabled = true; btn.textContent = 'Vérification...'; }
  if (errorEl) errorEl.textContent = '';

  const savedHash = localStorage.getItem('ti_admin_hash');

  // Fonction de secours si le navigateur bloque crypto.subtle en local
  const getHash = async (str) => {
    try {
      if (window.crypto && window.crypto.subtle) {
        const msgBuffer = new TextEncoder().encode(str);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
        return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch(e) { console.warn('Crypto API bloquée, utilisation du fallback'); }
    
    // Fallback simple
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash = hash & hash;
    }
    return 'fb_' + hash.toString(16);
  };

  const currentHash = await getHash(p);

  if (!savedHash) {
    // Première connexion
    if (p.length < 4) { 
      if (errorEl) errorEl.textContent = 'Le mot de passe doit faire au moins 4 caractères.';
      if (btn) { btn.disabled = false; btn.textContent = 'Créer le mot de passe'; }
      return; 
    }
    localStorage.setItem('ti_admin_hash', currentHash);
    sessionStorage.setItem('asvs_logged', 'true');
    if (btn) { btn.disabled = false; btn.textContent = 'Se connecter'; }
    $('#loginScreen').style.display = 'none';
    $('#appContainer').style.display = 'flex';
    init();
    toast('Mot de passe administrateur créé.', 'ok');
  } else {
    // Connexions suivantes
    if (currentHash === savedHash) {
      sessionStorage.setItem('asvs_logged', 'true');
      if (btn) { btn.disabled = false; btn.textContent = 'Se connecter'; }
      $('#loginScreen').style.display = 'none';
      $('#appContainer').style.display = 'flex';
      init();
    } else {
      if (errorEl) errorEl.textContent = 'Mot de passe incorrect.';
      if (btn) { btn.disabled = false; btn.textContent = 'Se connecter'; }
      document.getElementById('loginPass').value = ''; // Vider le champ
    }
  }
}


function logout(){
  sessionStorage.removeItem('asvs_logged');
  location.reload();
}

/* Connexion via Entrée (sans <form>) */

window.forgotPassword = function() {
  if (confirm("Voulez-vous réinitialiser votre mot de passe ?\n\n⚠️ Attention : Vos données (Excel, notes) seront CONSERVÉES. Seul l'accès sera réinitialisé.")) {
    localStorage.removeItem('ti_admin_hash');
    location.reload();
  }
};


function initLoginScreen() {
  const savedHash = localStorage.getItem('ti_admin_hash');
  const title = document.getElementById('loginTitle');
  const sub = document.getElementById('loginSubtitle');
  const btn = document.getElementById('loginBtn');
  const forgotLink = document.getElementById('forgotPassLink');

  if (!savedHash) {
    if (title) title.textContent = "Première connexion";
    if (sub) sub.textContent = "Veuillez définir votre mot de passe administrateur.";
    if (btn) btn.textContent = "Créer le mot de passe";
    if (forgotLink) forgotLink.style.display = 'none';
  } else {
    if (forgotLink) forgotLink.style.display = 'inline-block'; // Afficher le lien
  }
}
document.addEventListener('DOMContentLoaded', initLoginScreen);

function wireLoginEnter(){
  ['loginUser','loginPass'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter'){ e.preventDefault(); doLogin(); }
    });
  });
  const err = document.getElementById('loginError');
  ['loginUser','loginPass'].forEach(id => {
    const el = document.getElementById(id);
    if (el && err) el.addEventListener('input', () => { err.textContent = ''; });
  });
  const pass = document.getElementById('loginPass');
  if (pass) setTimeout(() => pass.focus(), 50);
}
document.addEventListener('DOMContentLoaded', wireLoginEnter);
