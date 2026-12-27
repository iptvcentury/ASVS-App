/* ============================================================================
   v1.0 — Carte du Maroc des interventions (Leaflet + OpenStreetMap)
   ========================================================================== */

// Coordonnées [lat, lng] des villes marocaines (centre-ville)
const MOROCCO_CITIES = {
  'casablanca': [33.5731, -7.5898], 'casa': [33.5731, -7.5898],
  'rabat': [34.0209, -6.8416],
  'marrakech': [31.6295, -7.9811], 'marrakesh': [31.6295, -7.9811],
  'fes': [34.0181, -5.0078], 'fez': [34.0181, -5.0078],
  'tanger': [35.7595, -5.8340], 'tangier': [35.7595, -5.8340],
  'agadir': [30.4278, -9.5981],
  'meknes': [33.8935, -5.5473],
  'oujda': [34.6814, -1.9086],
  'kenitra': [34.2610, -6.5802],
  'tetouan': [35.5889, -5.3626],
  'safi': [32.2994, -9.2372],
  'el jadida': [33.2333, -8.5000], 'jadida': [33.2333, -8.5000],
  'mohammedia': [33.6861, -7.3830],
  'khouribga': [32.8811, -6.9063],
  'beni mellal': [32.3373, -6.3498], 'benimellal': [32.3373, -6.3498],
  'nador': [35.1681, -2.9335],
  'taza': [34.2100, -4.0100],
  'settat': [33.0013, -7.6166],
  'berrechid': [33.2655, -7.5872],
  'khemisset': [33.8242, -6.0658],
  'inezgane': [30.3553, -9.5364],
  'temara': [33.9287, -6.9067],
  'sale': [34.0531, -6.7985],
  'essaouira': [31.5085, -9.7595],
  'laayoune': [27.1253, -13.1625], 'laayoun': [27.1253, -13.1625],
  'dakhla': [23.6848, -15.9580],
  'errachidia': [31.9314, -4.4245],
  'ouarzazate': [30.9189, -6.8934],
  'al hoceima': [35.2517, -3.9372], 'hoceima': [35.2517, -3.9372],
  'larache': [35.1932, -6.1557],
  'khenifra': [32.9333, -5.6667],
  'guelmim': [28.9870, -10.0574],
  'tiznit': [29.6974, -9.7316],
  'taroudant': [30.4703, -8.8760],
  'oued zem': [32.8600, -6.5700],
  'sidi kacem': [34.2264, -5.7069],
  'sidi slimane': [34.2651, -5.9297],
  'youssoufia': [32.2506, -8.5294],
  'benguerir': [32.2352, -7.9536],
  'benslimane': [33.6167, -7.1167],
  'azrou': [33.4342, -5.2214],
  'ifrane': [33.5228, -5.1106],
  'sidi bennour': [32.6500, -8.4333],
  'azemmour': [33.2894, -8.3425],
  'martil': [35.6167, -5.2667],
  'mdiq': [35.6833, -5.3167],
  'fnideq': [35.8500, -5.3667],
  'asilah': [35.4667, -6.0333],
  'chefchaouen': [35.1688, -5.2636],
  'taounate': [34.5333, -4.6333],
  'berkane': [34.9167, -2.3167],
  'figuig': [32.1000, -1.2333],
  'bouarfa': [32.5333, -1.9500],
  'midelt': [32.6833, -4.7333],
  'tinghir': [31.5147, -5.5322],
  'zagora': [30.3325, -5.8381],
  'tata': [29.7500, -7.9833],
  'guercif': [34.2250, -3.3586],
  'jerada': [34.3167, -2.1667],
  'sidi ifni': [29.3797, -10.1728],
  'tan-tan': [28.4333, -11.1000], 'tantan': [28.4333, -11.1000],
  'boujdour': [26.1264, -14.4844],
  'es-semara': [26.7389, -11.6717], 'semara': [26.7389, -11.6717],
  'oued laou': [35.4500, -5.0833],
  'ksar el kebir': [35.0000, -5.9000],
  'souk el arbaa': [34.6833, -5.9833]
};

function findCityCoords(cityName){
  if (!cityName) return null;
  const n = norm(cityName);
  if (!n) return null;
  if (MOROCCO_CITIES[n]) return MOROCCO_CITIES[n];
  // Match par mot significatif (≥4 lettres)
  const words = n.split(' ');
  for (const w of words){
    if (w.length >= 4 && MOROCCO_CITIES[w]) return MOROCCO_CITIES[w];
  }
  // Sous-chaîne (dernier recours)
  for (const key in MOROCCO_CITIES){
    if (key.length >= 4 && n.includes(key)) return MOROCCO_CITIES[key];
  }
  return null;
}

let _mapInstance = null;
function initMapIfNeeded(){
  if (_mapInstance) return _mapInstance;
  if (typeof L === 'undefined') return null;
  
  const el = document.getElementById('chMap');
  if (!el) return null;
  
  _mapInstance = L.map('chMap', {
    center: [31.7917, -7.0926], // Centre géographique du Maroc
    zoom: 5, // Zoom fixe pour voir tout le pays
    minZoom: 4,
    maxZoom: 12,
    zoomControl: true,
    scrollWheelZoom: true,
    maxBounds: [[20, -18], [38, -0]], // Empêche de sortir du Maroc
    maxBoundsViscosity: 1.0
  });

  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri',
    maxZoom: 18,
  }).addTo(_mapInstance);
  
  return _mapInstance;
}

function renderDashboardMap(rows){
  if (typeof L === 'undefined') return;
  const map = initMapIfNeeded();
  if (!map) return;
  setTimeout(function(){ try { map.invalidateSize(); } catch(e){} }, 100);

  // Nettoyer les anciens marqueurs
  if (map._markerLayer){
    map.removeLayer(map._markerLayer);
  }
  map._markerLayer = L.layerGroup().addTo(map);

  // Agréger par ville
  const byCity = new Map();
  (rows || []).forEach(function(r){
    if (!r.localisation) return;
    const coords = findCityCoords(r.localisation);
    if (!coords) return;
    const key = norm(r.localisation);
    if (!byCity.has(key)) byCity.set(key, { name: r.localisation, coords: coords, rows: [] });
    byCity.get(key).rows.push(r);
  });

  if (!byCity.size){
    map.eachLayer(function(layer){
      if (layer instanceof L.TileLayer) return;
      map.removeLayer(layer);
    });
    return;
  }

  const maxCount = Math.max.apply(null, [...byCity.values()].map(function(v){ return v.rows.length; }));

  byCity.forEach(function(v){
    const n = v.rows.length;
    const ratio = maxCount > 1 ? n / maxCount : 1;
    
    // Couleur : Rouge pour le max, Orange pour moyen, Bleu pour faible
    const color = n === maxCount ? '#E3000F' : (ratio > 0.4 ? '#FF9800' : '#2196F3');
    
    // Création d'un marqueur SVG personnalisé (style épingle Google Maps)
    const svgPin = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 32" width="26" height="34" style="filter: drop-shadow(0px 2px 2px rgba(0,0,0,0.4));">
      <path fill="${color}" stroke="#fff" stroke-width="1.5" d="M12 0C5.373 0 0 5.373 0 12c0 9 12 20 12 20s12-11 12-20c0-6.627-5.373-12-12-12z"/>
      <text x="12" y="13" fill="#fff" font-size="11" font-weight="bold" font-family="sans-serif" text-anchor="middle" dominant-baseline="central">${n}</text>
    </svg>`;
    
    const customIcon = L.divIcon({
      className: 'custom-map-marker',
      html: svgPin,
      iconSize: [26, 34],
      iconAnchor: [13, 34], // La pointe du marqueur touche la ville
      tooltipAnchor: [0, -34]
    });

    const marker = L.marker(v.coords, { icon: customIcon }).addTo(map._markerLayer);
    
    marker.bindTooltip(
      '<b>' + escapeHtml(v.name) + '</b><br>' + n + ' intervention' + (n > 1 ? 's' : ''),
      { direction: 'top', offset: [0, -5] }
    );
    
    marker.on('click', function(){
      openDrilldown('Ville : ' + v.name, v.rows);
    });
  });
  map.setView([31.7917, -7.0926], 5);
}

/* Migration : injecte 'dashMap' dans le layout existant s'il n'y est pas */
(function ensureMapInLayout(){
  try {
    if (!SETTINGS.dashLayout) SETTINGS.dashLayout = {};
    let order = SETTINGS.dashLayout.dashboard;
    if (!Array.isArray(order)) order = ['kpiDashboard'];
    if (order.indexOf('dashMap') === -1){
      const idx = order.indexOf('kpiDashboard');
      if (idx < 0) order.unshift('dashMap');
      else order.splice(idx + 1, 0, 'dashMap');
      SETTINGS.dashLayout.dashboard = order;
      if (typeof saveJSON === 'function') saveJSON('ti_settings', SETTINGS);
    }
  } catch(e){ console.warn('[MAP] migration layout', e); }
})();
