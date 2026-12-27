
const STOPWORDS = new Set(['de','du','des','d','la','le','les','l','a','au','aux','et','the','of']);
function norm(s){
  return String(s ?? '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim()
    .split(' ').filter(t => t && !STOPWORDS.has(t)).join(' ');
}
const fmtNum = (n, d = 0) => (n == null || isNaN(n)) ? '—'
  : Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (n, d = 1) => (n == null || isNaN(n)) ? '—' : Number(n).toFixed(d).replace('.', ',') + ' %';
const fmtDate = d => d ? d.toLocaleDateString('fr-FR') : '—';
const fmtDateShort = d => d ? d.toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit' }) : '—';
const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay   = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const addDays    = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const toISO      = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const daysBetween = (a, b) => (b - a) / 86400000;
const monthKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
const MOIS_FR = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const monthLabel = key => { const [y,m] = key.split('-'); return `${MOIS_FR[+m-1]} ${y}`; };
function weekStart(d){ const t = startOfDay(d); const wd = (t.getDay() + 6) % 7; return addDays(t, -wd); }

function parseDate(v){
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v) ? null : startOfDay(v);
  if (typeof v === 'number' && isFinite(v)){
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return isNaN(d) ? null : new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  const s = String(v).trim();
  if (!s || s.startsWith('=')) return null;
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return new Date(+m[1], +m[2]-1, +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m){ let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2]-1, +m[1]); }
  const d = new Date(s);
  return isNaN(d) ? null : startOfDay(d);
}
function parseNumber(v){
  if (v == null || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v);
  if (s.startsWith('=')) return null;
  const cleaned = s.replace(/\s/g, '').replace(',', '.').replace(/[^\d.\-]/g, '');
  const n = parseFloat(cleaned);
  return isNaN(n) ? null : n;
}

function showLoader(msg) {
  const loader = document.getElementById('global-loader');
  const text = document.getElementById('loader-text');
  if (loader && text) {
    text.textContent = msg || 'Traitement en cours...';
    loader.style.display = 'flex';
  }
}

function hideLoader() {
  const loader = document.getElementById('global-loader');
  if (loader) loader.style.display = 'none';
}

function getNote(id) {
  return TICKET_NOTES[id] || '';
}

window.editNote = function(id) {
  const current = getNote(id);
  const newNote = prompt("Note interne pour ce ticket :", current);
  if (newNote !== null) {
    if (newNote.trim() === '') {
      delete TICKET_NOTES[id];
    } else {
      TICKET_NOTES[id] = newNote.trim();
    }
    saveJSON('ti_notes', TICKET_NOTES);
    // Rafraîchir le tableau en cours
    if (STATE.drillType === 'diagnostics') renderDiagDrillTable();
    else renderInterventionDrillTable();
    toast('Note mise à jour.', 'ok');
  }
};

function setChartSummary(canvasId, html) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const card = canvas.closest('.card');
  if (!card) return;
  let summary = card.querySelector('.chart-summary');
  if (!summary) {
    summary = document.createElement('div');
    summary.className = 'chart-summary';
    card.appendChild(summary);
  }
  summary.innerHTML = html;
}

function toast(msg, type = ''){
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  $('#toast').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = '.3s'; setTimeout(() => el.remove(), 320); }, 3600);
}

function loadJSON(key){ try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch(e){ return null; } }
function saveJSON(key, val){
  try { localStorage.setItem(key, JSON.stringify(val)); return true; }
  catch(e){ console.warn('Stockage local saturé', e); return false; }
}
function escapeHtml(s){
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
function escapeAttr(s){ return escapeHtml(s).replace(/`/g, '&#96;'); }
function truncate(s, n){ const t = String(s ?? '').trim(); return t.length <= n ? t : t.slice(0, n - 1) + '…'; }
