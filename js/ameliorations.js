(function(){
  'use strict';
  if (window.__qwLoaded){ return; }
  window.__qwLoaded = true;

  const $id = id => document.getElementById(id);
  const el  = (tag, attrs, html) => {
    const e = document.createElement(tag);
    if (attrs) Object.entries(attrs).forEach(([k,v]) => e.setAttribute(k, v));
    if (html != null) e.innerHTML = html;
    return e;
  };
  const debounce = (fn, ms) => { let t; return function(...a){ clearTimeout(t); t = setTimeout(() => fn.apply(this,a), ms); }; };

  /* ═══════════════════════════════════════════════════════════
     1. THÈME SOMBRE
     ═══════════════════════════════════════════════════════════ */
  function initTheme(){
    const saved = localStorage.getItem('ti_theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    const btn = $id('qwThemeBtn');
    if (btn) btn.textContent = saved === 'dark' ? '☀️' : '🌙';
  }
  window.qwToggleTheme = function(){
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('ti_theme', next);
    const btn = $id('qwThemeBtn');
    if (btn) btn.textContent = next === 'dark' ? '☀️' : '🌙';
  };

  /* ═══════════════════════════════════════════════════════════
     2. RECHERCHE GLOBALE
     ═══════════════════════════════════════════════════════════ */
  function initSearch(){
    const inp = $id('qwSearch');
    if (!inp) return;
    inp.addEventListener('input', debounce(function(){
      const q = inp.value.trim();
      if (q.length < 2) return;
      const nq = (typeof norm === 'function') ? norm(q) : q.toLowerCase();
      const rows = (STATE.records || []).filter(r => {
        const hay = [r.id, r.client, r.demandeur, r.projet, r.marque,
                     r.typeIntervention, r.natureTravaux, r.commentairesDemandeur, r.suiviTechnique]
          .map(v => (typeof norm === 'function') ? norm(v) : String(v||'').toLowerCase())
          .join(' ');
        return hay.includes(nq);
      });
      if (!rows.length){
        if (typeof toast === 'function') toast('Aucun résultat pour « ' + q + ' »');
        return;
      }
      if (typeof openDrilldown === 'function') openDrilldown('Recherche : ' + q, rows);
    }, 320));
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') inp.value = ''; });
  }

  /* ═══════════════════════════════════════════════════════════
     3. PRESETS DE FILTRES
     ═══════════════════════════════════════════════════════════ */
  const PRESETS_KEY = 'ti_filter_presets';
  const FILTER_IDS = {
    from:'fFrom', to:'fTo', equipe:'fEquipe', demandeur:'fDemandeur',
    serviceDemandeur:'fServiceDemandeur', client:'fClient', projet:'fProjet',
    type:'fType', priorite:'fPriorite', marque:'fMarque',
    statut:'fStatut', ville:'fVille'
  };
  function loadPresets(){ try { return JSON.parse(localStorage.getItem(PRESETS_KEY) || '{}'); } catch(e){ return {}; } }
  function savePresets(p){ localStorage.setItem(PRESETS_KEY, JSON.stringify(p)); }

  function captureFilters(){
    const out = {};
    Object.entries(FILTER_IDS).forEach(([k, id]) => {
      const elm = $id(id);
      out[k] = elm ? elm.value : '';
    });
    return out;
  }
    function applyPreset(preset){
    Object.entries(FILTER_IDS).forEach(([k, id]) => {
      const elm = $id(id);
      const v = preset[k] != null ? preset[k] : '';
      if (elm) elm.value = v;
      if (typeof STATE !== 'undefined' && STATE.filters) {
        if (k === 'from') STATE.filters.from = v ? startOfDay(new Date(v)) : null;
        else if (k === 'to') STATE.filters.to = v ? endOfDay(new Date(v)) : null;
        else STATE.filters[k] = v || '';
      }
    });
    const p = $id('fPeriode');
    if (p) p.value = (preset.from || preset.to) ? 'custom' : 'all';
    if (typeof refreshCurrentPage === 'function') refreshCurrentPage();
    if (typeof toast === 'function') toast('Preset chargé', 'ok');
  }
  function refreshPresetDropdown(){
    const sel = $id('qwPresetSelect');
    if (!sel) return;
    const p = loadPresets();
    const names = Object.keys(p).sort();
    sel.innerHTML = '<option value="">— Presets (' + names.length + ') —</option>' +
      names.map(n => '<option value="' + n.replace(/"/g,'&quot;') + '">' +
                     n.replace(/</g,'&lt;') + '</option>').join('');
  }
  function initPresets(){
    refreshPresetDropdown();
    const saveBtn = $id('qwSavePreset');
    if (saveBtn) saveBtn.addEventListener('click', function(){
      const name = prompt('Nom du preset :');
      if (!name || !name.trim()) return;
      const p = loadPresets();
      p[name.trim()] = captureFilters();
      savePresets(p);
      refreshPresetDropdown();
      if (typeof toast === 'function') toast('Preset « ' + name.trim() + ' » sauvegardé', 'ok');
    });
    const sel = $id('qwPresetSelect');
    if (sel) sel.addEventListener('change', function(e){
      const name = e.target.value;
      if (!name) return;
      const p = loadPresets();
      if (p[name]) applyPreset(p[name]);
    });
    const delBtn = $id('qwDeletePreset');
    if (delBtn) delBtn.addEventListener('click', function(){
      const s = $id('qwPresetSelect');
      const name = s ? s.value : '';
      if (!name){ if (typeof toast === 'function') toast('Sélectionnez un preset', 'err'); return; }
      if (!confirm('Supprimer le preset « ' + name + ' » ?')) return;
      const p = loadPresets();
      delete p[name];
      savePresets(p);
      refreshPresetDropdown();
      if (typeof toast === 'function') toast('Preset supprimé', 'ok');
    });
  }

  /* ═══════════════════════════════════════════════════════════
     4. COMPARAISON N vs N-1
     ═══════════════════════════════════════════════════════════ */
  function comparePrevPeriod(){
    if (typeof filtered !== 'function' || typeof metrics !== 'function') return null;
    const f = STATE.filters;
    if (!f.from || !f.to) return null;
    const dur = Math.round((f.to - f.from) / 86400000);
    if (dur <= 0) return null;
    const prevFrom = new Date(f.from); prevFrom.setDate(prevFrom.getDate() - (dur + 1));
    const prevTo   = new Date(f.from); prevTo.setDate(prevTo.getDate() - 1);
    const savedFrom = f.from, savedTo = f.to;
    f.from = prevFrom; f.to = prevTo;
    const prevRows = filtered();
    f.from = savedFrom; f.to = savedTo;
    return prevRows;
  }

  function injectKpiDeltas(){
    const box = $id('kpiDashboard');
    if (!box || box.querySelector('.kpi-delta')) return;
    if (!STATE.records.length) return;
    const prevRows = comparePrevPeriod();
    if (!prevRows) return;
    let cur, prev;
    try { cur = metrics(filtered()); prev = metrics(prevRows); }
    catch(e){ return; }

    const config = {
      'Tickets totaux':               { c: cur.total,    p: prev.total,    up: false },
      'Tickets terminés':             { c: cur.termines, p: prev.termines, up: true  },
      'Tickets en cours':             { c: cur.enCours,  p: prev.enCours,  up: false },
      'Tickets en attente':           { c: cur.attente,  p: prev.attente,  up: false },
      'Tickets en retard':            { c: cur.retards,  p: prev.retards,  up: false },
      "Taux d'achèvement":            { c: cur.tauxAch,  p: prev.tauxAch,  up: true  },
      'Réalisation dans les délais':  { c: cur.tauxDelais,p: prev.tauxDelais,up: true },
      'Durée moyenne de traitement':  { c: cur.dureeMoy, p: prev.dureeMoy, up: false }
    };
    box.querySelectorAll('.kpi').forEach(card => {
      const label = card.querySelector('.kpi-label');
      if (!label) return;
      const cfg = config[label.textContent.trim()];
      if (!cfg || cfg.p == null || cfg.p === 0 || cfg.c == null) return;
      const pct = ((cfg.c - cfg.p) / cfg.p) * 100;
      const dir = Math.abs(pct) < 0.5 ? 'flat' : pct > 0 ? 'up' : 'down';
      const tone = dir === 'flat' ? 'flat' : ((dir === 'up') === cfg.up ? 'good' : 'bad');
      const arrow = dir === 'up' ? '▲' : dir === 'down' ? '▼' : '=';
      const span = el('div', { class: 'kpi-delta ' + tone });
      span.textContent = arrow + ' ' + Math.abs(pct).toFixed(1).replace('.', ',') + '% vs N-1';
      card.appendChild(span);
    });
  }

  /* ═══════════════════════════════════════════════════════════
     5. INJECTION UI
     ═══════════════════════════════════════════════════════════ */
  function injectTopbar(){
    const right = document.querySelector('.topbar-right');
    if (!right || $id('qwSearch')) return;

    const search = el('input', {
      type:'text', id:'qwSearch', placeholder:'🔍 Rechercher…',
      style:'min-width:180px;padding:7px 11px;border:1px solid var(--border);border-radius:8px;font-size:12.5px;font-family:inherit;outline:none'
    });

    const theme = el('button', {
      class:'btn ghost sm', id:'qwThemeBtn',
      title:'Basculer thème sombre/clair',
      onclick:'qwToggleTheme()'
    }, '🌙');

    right.insertBefore(search, right.firstChild);
    right.appendChild(theme);
  }

  function injectFilterbar(){
    const fb = document.querySelector('.filterbar');
    if (!fb || $id('qwPresetSelect')) return;
    const resetGroup = fb.querySelector('#resetFilters')?.closest('.fgroup');
    const group = el('div', { class:'fgroup' });
    group.innerHTML = `
      <label>Presets</label>
      <div style="display:flex;gap:4px">
        <select id="qwPresetSelect" style="border:1px solid var(--border);border-radius:8px;padding:7px 9px;font-size:12.5px;font-family:inherit;min-width:120px">
          <option value="">— Presets —</option>
        </select>
        <button class="btn ghost sm" id="qwSavePreset" title="Sauvegarder les filtres actuels">💾</button>
        <button class="btn ghost sm" id="qwDeletePreset" title="Supprimer le preset sélectionné">🗑</button>
      </div>`;
    if (resetGroup) fb.insertBefore(group, resetGroup);
    else fb.appendChild(group);
  }

  /* ═══════════════════════════════════════════════════════════
     6. MONKEY-PATCH renderDashboard
     ═══════════════════════════════════════════════════════════ */
  function patchRenderDashboard(){
    if (typeof window.renderDashboard !== 'function' || window.renderDashboard.__qw) return;
    const orig = window.renderDashboard;
    window.renderDashboard = function(){
      orig.apply(this, arguments);
      setTimeout(function(){
        try { injectKpiDeltas(); } catch(e){ console.warn('[QW]', e); }
      }, 0);
    };
    window.renderDashboard.__qw = true;
  }

  /* ═══════════════════════════════════════════════════════════
     INIT + OBSERVER (réinjection après login)
     ═══════════════════════════════════════════════════════════ */
  function setup(){
    try {
      initTheme();
      injectTopbar();
      injectFilterbar();
      initSearch();
      initPresets();
      patchRenderDashboard();
      console.log('[QUICK WINS] Addon v1.1 chargé ✓');
    } catch(e){ console.error('[QUICK WINS] Erreur init', e); }
  }

  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', setup);
  } else {
    setup();
  }

  // Réinjection quand l'app devient visible (après login)
  const app = document.getElementById('appContainer');
  if (app){
    const obs = new MutationObserver(function(){
      if (app.style.display !== 'none'){
        injectTopbar();
        injectFilterbar();
        patchRenderDashboard();
      }
    });
    obs.observe(app, { attributes:true, attributeFilter:['style'] });
  }
})();
